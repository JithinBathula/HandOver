"""The HTTP API: one leaver's workspace, Google connect, sync, and the merged knowledge and gaps.
Run locally with `uv run uvicorn handover.api:app --port 8080`. OpenAPI page at /docs."""

import base64
import binascii
import json
import secrets
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Literal

from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse, Response, StreamingResponse
from pydantic import BaseModel

from handover.access import NoAccess, preview_shares, release, share_for
from handover.ask import Turn, ask_stream
from handover.interview import (
    advance_interview,
    answer_interview,
    check_written_answer,
    skip_interview_question,
    start_interview,
)
from handover.llm.gemini import Gemini
from handover.models import (
    Document,
    Gap,
    HandoverAnswer,
    HandoverState,
    InterviewState,
    Knowledge,
    KnowledgeType,
    Leaver,
    PlannedFile,
    Recipient,
)
from handover.pipeline import sync, today
from handover.plan import accept_plan, draft_everything, draft_plan
from handover.review_handover import review_handover
from handover.sources import google_auth
from handover.store import Store, open_store
from handover.store import list_leavers as stored_leavers


def stop_interrupted_work() -> None:
    """Run when the server starts. A sync or a review runs in the background of one server process, so a restart
    ends it. Say so in the record; otherwise the screen would wait forever for work that is no longer running."""
    for leaver in stored_leavers():
        store = open_store(leaver.id)
        if leaver.sync.state == "running":
            leaver.sync.state, leaver.sync.error = "error", "Reading was interrupted by a restart. Restart the handover."
            store.save_leaver(leaver)
        handover = store.handover()
        if handover.status == "reviewing":
            handover.status, handover.error = "error", "The review was interrupted by a restart. Submit again."
            store.save_handover(handover)


@asynccontextmanager
async def _lifespan(_: FastAPI):
    stop_interrupted_work()
    yield


app = FastAPI(title="Handover", description="Knowledge handover for a departing teammate.", lifespan=_lifespan)


# ---- leavers ----
class NewLeaver(BaseModel):
    name: str
    role: str
    last_day: str


class LeaverView(Leaver):
    connected: bool
    today: str  # the date the app counts from: the story's date in the demo, otherwise the real one
    documents: int
    knowledge: int
    gaps: int
    handover: HandoverState


def _store(leaver_id: str) -> Store:
    store = open_store(leaver_id)
    if not store.leaver():
        raise HTTPException(404, f"no leaver {leaver_id}")
    return store


def _view(store: Store) -> LeaverView:
    leaver = store.leaver()
    return LeaverView(**leaver.model_dump(), connected=store.token() is not None, today=today(), documents=len(store.documents()),
                      knowledge=len(store.knowledge()), gaps=len(store.gaps()), handover=store.handover())


@app.post("/leavers", response_model=LeaverView)
def create_leaver(body: NewLeaver) -> LeaverView:
    store = open_store(Leaver.make_id(body.name))
    if not store.leaver():
        store.save_leaver(Leaver(id=Leaver.make_id(body.name), **body.model_dump()))
    return _view(store)


@app.get("/leavers", response_model=list[LeaverView])
def list_leavers() -> list[LeaverView]:
    return [_view(open_store(x.id)) for x in stored_leavers()]


@app.get("/leavers/{leaver_id}", response_model=LeaverView)
def get_leaver(leaver_id: str) -> LeaverView:
    return _view(_store(leaver_id))


# ---- Google connect ----
_oauth_states: dict[str, tuple[str, str]] = {}  # state -> (leaver id, PKCE verifier) while a consent screen is open


@app.get("/auth/google/start")
def google_start(leaver: str) -> RedirectResponse:
    """Send the leaver to Google's consent screen."""
    _store(leaver)
    state = secrets.token_urlsafe(16)
    url, verifier = google_auth.authorization_url(state)
    _oauth_states[state] = (leaver, verifier)
    return RedirectResponse(url)


@app.get("/auth/google/callback", response_class=HTMLResponse)
def google_callback(state: str = "", code: str = "", error: str = "") -> str:
    """Google sends the user back here. Keep the token, remember the email, show a plain confirmation."""
    leaver_id, verifier = _oauth_states.pop(state, (None, None))
    if not leaver_id or not code:
        raise HTTPException(400, error or "This sign-in came from an old link. Start again.")
    store = _store(leaver_id)
    leaver = store.leaver()
    leaver.email = google_auth.exchange_code(code, verifier, store)
    store.save_leaver(leaver)
    return f"<p style='font:16px system-ui;margin:40px'>Connected {leaver.email} for {leaver.name}. You can close this tab.</p>"


# ---- the sharing plan: who gets what, decided by the leaver before anything is read ----
class RecipientView(BaseModel):
    id: str
    name: str
    role: str


class PlanView(BaseModel):
    """The plan without the recipients' access keys."""

    instruction: str
    question: str | None
    recipients: list[RecipientView]
    files: list[PlannedFile]
    accepted_at: datetime | None


class Instruction(BaseModel):
    instruction: str


class AcceptedPlan(BaseModel):
    shares: dict[str, list[str]]  # document id -> the recipient ids who get it


@app.get("/leavers/{leaver_id}/plan", response_model=PlanView)
def get_plan(leaver_id: str):
    return _store(leaver_id).plan()


@app.post("/leavers/{leaver_id}/plan/draft", response_model=PlanView)
def draft_sharing_plan(leaver_id: str, body: Instruction):
    """Gemini turns the leaver's words into a table of files and people. Only file names are listed; nothing is read."""
    store = _store(leaver_id)
    if not store.token():
        raise HTTPException(409, "Google account not connected")
    if not body.instruction.strip():
        raise HTTPException(400, "say who should get what first")
    try:
        return draft_plan(store, body.instruction)
    except Exception as error:
        raise HTTPException(502, f"Gemini could not draft the plan: {error}") from error


@app.post("/leavers/{leaver_id}/plan/everything", response_model=PlanView)
def draft_everything_plan(leaver_id: str):
    """The short way: every file, in one share for everyone. Lists every file by name for the leaver to check."""
    store = _store(leaver_id)
    if not store.token():
        raise HTTPException(409, "Google account not connected")
    return draft_everything(store)


@app.post("/leavers/{leaver_id}/plan/accept", response_model=PlanView, status_code=202)
def accept_sharing_plan(leaver_id: str, body: AcceptedPlan, background: BackgroundTasks):
    """The leaver accepts the table. Reading starts now, and only for the files in it."""
    store = _store(leaver_id)
    if store.leaver().sync.state == "running":
        raise HTTPException(409, "sync already running")
    try:
        plan = accept_plan(store, body.shares)
    except ValueError as error:
        raise HTTPException(400, str(error)) from error
    _mark_sync_started(store)
    background.add_task(sync, store)
    return plan


def _mark_sync_started(store: Store) -> None:
    """Record that a sync is running before the request returns, so the UI's next read already sees it."""
    leaver = store.leaver()
    leaver.sync.state, leaver.sync.step, leaver.sync.error = "running", "starting", None
    leaver.sync.read, leaver.sync.reading = [], None  # the last sync's progress must not show as this one's
    store.save_leaver(leaver)


# ---- sync ----
@app.post("/leavers/{leaver_id}/sync", status_code=202)
def start_sync(leaver_id: str, background: BackgroundTasks) -> dict:
    """Read the approved files, extract what changed, consolidate. Runs in the background; poll GET /leavers/{id}."""
    store = _store(leaver_id)
    if not store.token():
        raise HTTPException(409, "Google account not connected")
    if not store.plan().accepted_at:
        raise HTTPException(409, "nothing may be read until the leaver accepts a sharing plan")
    if store.leaver().sync.state == "running":
        raise HTTPException(409, "sync already running")
    _mark_sync_started(store)
    background.add_task(sync, store)
    return {"status": "started"}


@app.post("/leavers/{leaver_id}/submit", response_model=HandoverState, status_code=202)
def submit_handover(leaver_id: str, background: BackgroundTasks) -> HandoverState:
    """Snapshot all answers and ask Gemini whether anything essential is still missing."""
    store = _store(leaver_id)
    if store.handover().status == "reviewing":
        raise HTTPException(409, "handover review already running")
    gaps = [g for g in store.gaps() if g.status != "dropped"]
    unanswered = [g for g in gaps if g.status != "answered" or not (g.answer or "").strip()]
    if unanswered:
        raise HTTPException(409, f"answer all questions before submitting ({len(unanswered)} remaining)")
    if not store.knowledge():
        raise HTTPException(409, "sync and consolidate the knowledge before submitting")

    previous = store.handover()
    state = HandoverState(
        status="reviewing",
        submitted_at=datetime.now(UTC),
        answers=[HandoverAnswer(gap_id=g.id, question=g.question, answer=g.answer or "") for g in gaps],
        remaining_gap_ids=previous.remaining_gap_ids,  # the last review's follow-ups, which the next one re-checks
        rounds=previous.rounds,
    )
    store.save_handover(state)
    background.add_task(review_handover, store)
    return state


@app.delete("/leavers/{leaver_id}/handover", response_model=HandoverState)
def restart_handover(leaver_id: str) -> HandoverState:
    """Start again from the top: the leaver says who gets what, then answers the original questions."""
    store = _store(leaver_id)
    if store.handover().status == "reviewing":
        raise HTTPException(409, "wait for the current review to finish before restarting")

    store.restart_handover()
    store.reopen_plan()
    return HandoverState()


# ---- conversational offboarding interview ----
class InterviewAnswerBody(BaseModel):
    text: str = ""
    audio_base64: str | None = None
    mime_type: str = "audio/webm"


class InterviewAnswerResponse(BaseModel):
    interview: InterviewState
    assistant_message: str
    gap: Gap | None = None


class SpeakBody(BaseModel):
    text: str


@app.get("/leavers/{leaver_id}/interview", response_model=InterviewState)
def get_interview(leaver_id: str) -> InterviewState:
    return _store(leaver_id).interview()


@app.post("/leavers/{leaver_id}/interview/start", response_model=InterviewState)
def begin_interview(leaver_id: str) -> InterviewState:
    try:
        return start_interview(_store(leaver_id))
    except RuntimeError as error:
        raise HTTPException(409, str(error)) from error
    except Exception as error:
        raise HTTPException(502, f"Gemini could not prepare the interview: {error}") from error


@app.post("/leavers/{leaver_id}/interview/advance", response_model=InterviewState)
def advance_interview_chapter(leaver_id: str) -> InterviewState:
    return advance_interview(_store(leaver_id))


@app.post("/leavers/{leaver_id}/interview/skip", response_model=InterviewState)
def skip_interview_chapter_question(leaver_id: str) -> InterviewState:
    try:
        return skip_interview_question(_store(leaver_id))
    except RuntimeError as error:
        raise HTTPException(409, str(error)) from error


@app.post("/leavers/{leaver_id}/interview/answer", response_model=InterviewAnswerResponse)
def submit_interview_answer(leaver_id: str, body: InterviewAnswerBody) -> InterviewAnswerResponse:
    audio = None
    if body.audio_base64:
        try:
            audio = base64.b64decode(body.audio_base64, validate=True)
        except (ValueError, binascii.Error) as error:
            raise HTTPException(400, "audio is not valid base64") from error
        if len(audio) > 12 * 1024 * 1024:
            raise HTTPException(413, "audio recording is larger than 12 MB")
    try:
        interview, gap, message = answer_interview(
            _store(leaver_id), text_answer=body.text, audio=audio, mime_type=body.mime_type
        )
        return InterviewAnswerResponse(interview=interview, gap=gap, assistant_message=message)
    except RuntimeError as error:
        raise HTTPException(409, str(error)) from error
    except Exception as error:
        raise HTTPException(502, f"Gemini could not review that answer: {error}") from error


class Attempt(BaseModel):
    question: str
    answer: str


class CheckBody(BaseModel):
    text: str
    question: str | None = None  # the follow-up being answered, if any
    attempts: list[Attempt] = []  # earlier tries at this question, oldest first


class CheckResponse(BaseModel):
    sufficient: bool
    message: str
    follow_up: str | None = None
    gap: Gap


@app.post("/leavers/{leaver_id}/gaps/{gap_id}/check", response_model=CheckResponse)
def check_answer(leaver_id: str, gap_id: str, body: CheckBody) -> CheckResponse:
    """A written answer, checked by Gemini like an interview answer: saved if it is enough, else a follow-up."""
    store = _store(leaver_id)
    try:
        result, gap = check_written_answer(store, gap_id, body.text, body.question, [(a.question, a.answer) for a in body.attempts])
    except RuntimeError as error:
        raise HTTPException(409, str(error)) from error
    except Exception as error:
        raise HTTPException(502, f"Gemini could not check that answer: {error}") from error
    return CheckResponse(sufficient=result.sufficient, message=result.assistant_message,
                         follow_up=None if result.sufficient else result.follow_up or gap.question, gap=gap)


@app.post("/leavers/{leaver_id}/interview/speak")
def speak_interview_text(leaver_id: str, body: SpeakBody) -> Response:
    _store(leaver_id)
    text = body.text.strip()
    if not text:
        raise HTTPException(400, "text is required")
    if len(text) > 5_000:
        raise HTTPException(413, "spoken text is too long")
    try:
        return Response(content=Gemini().synthesize_speech(text), media_type="audio/wav")
    except Exception as error:
        raise HTTPException(502, f"Gemini could not generate the voice: {error}") from error


# ---- what was found ----
class DocumentView(BaseModel):
    """A document without its text."""

    id: str
    title: str
    path: str
    kind: str
    author: str | None
    modified_at: str | None
    url: str | None
    extracted: bool


@app.get("/leavers/{leaver_id}/documents", response_model=list[DocumentView])
def list_documents(leaver_id: str) -> list[DocumentView]:
    return [DocumentView(**d.model_dump(mode="json")) for d in sorted(_store(leaver_id).documents(), key=lambda d: d.path)]


@app.get("/leavers/{leaver_id}/documents/{document_id}", response_model=Document)
def get_document(leaver_id: str, document_id: str) -> Document:
    doc = _store(leaver_id).get_document(document_id)
    if not doc:
        raise HTTPException(404, "no such document")
    return doc


@app.get("/leavers/{leaver_id}/knowledge", response_model=list[Knowledge])
def list_knowledge(leaver_id: str, type: KnowledgeType | None = None) -> list[Knowledge]:
    items = _store(leaver_id).knowledge()
    return sorted((k for k in items if not type or k.type == type), key=lambda k: -len(k.sources))


@app.get("/leavers/{leaver_id}/gaps", response_model=list[Gap])
def list_gaps(leaver_id: str, status: Literal["open", "answered", "dropped"] | None = None) -> list[Gap]:
    gaps = _store(leaver_id).gaps()
    return sorted((g for g in gaps if not status or g.status == status), key=lambda g: -g.priority)


# ---- what each recipient sees ----
# Every route below reads through share_for(), which is where the access rules live (access.py). In this demo the
# recipient is named in the URL; a real deployment takes it from Google sign-in instead.
class ShareView(BaseModel):
    recipient: RecipientView
    documents: list[DocumentView]
    knowledge: list[Knowledge]
    answers: list[Gap]
    files_total: int
    access_key: str  # for this person's own AI tools (the MCP server)


class AskBody(BaseModel):
    question: str
    history: list[Turn] = []


def _share(leaver_id: str, recipient_id: str):
    try:
        return share_for(_store(leaver_id), recipient_id)
    except NoAccess as error:
        raise HTTPException(403, str(error)) from error


@app.get("/leavers/{leaver_id}/recipients", response_model=list[RecipientView])
def list_recipients(leaver_id: str) -> list[Recipient]:
    """The people this handover is for. Names only: what each one may see is behind /shares."""
    return _store(leaver_id).plan().recipients


class SharePreview(BaseModel):
    """What one recipient would get, as counts and ids, for the leaver's review."""

    recipient: RecipientView
    documents: int
    knowledge: int
    answers: int
    answer_ids: list[str]


class Hidden(BaseModel):
    hidden: bool


@app.get("/leavers/{leaver_id}/review", response_model=list[SharePreview])
def review_shares(leaver_id: str) -> list[SharePreview]:
    """For the leaver, before releasing: how much each person would get. Held-back items are in /knowledge and /gaps."""
    return [SharePreview(recipient=RecipientView(**share.recipient.model_dump()), documents=len(share.documents),
                         knowledge=len(share.knowledge), answers=len(share.answers), answer_ids=[g.id for g in share.answers])
            for share in preview_shares(_store(leaver_id))]


@app.put("/leavers/{leaver_id}/hidden/{item_id}")
def set_hidden(leaver_id: str, item_id: str, body: Hidden) -> dict:
    """The leaver holds one item back from everyone, or shares one that was held back. `item_id` is a knowledge
    record or one of the leaver's answers. It takes effect on the next read, with no AI involved."""
    store = _store(leaver_id)
    knowledge = store.knowledge()
    item = next((k for k in knowledge if k.id == item_id), None)
    if item:
        item.hidden = body.hidden
        store.replace_knowledge(knowledge)
        return {"id": item_id, "hidden": body.hidden}
    gap = store.get_gap(item_id)
    if not gap:
        raise HTTPException(404, "no such item")
    gap.hidden = body.hidden
    store.save_gap(gap)
    return {"id": item_id, "hidden": body.hidden}


@app.post("/leavers/{leaver_id}/release", response_model=HandoverState)
def release_handover(leaver_id: str) -> HandoverState:
    """The leaver approves the result. Only now can the recipients see their share."""
    store = _store(leaver_id)
    if store.handover().status != "complete":
        raise HTTPException(409, "finish the final review before releasing the handover")
    release(store)
    return store.handover()


@app.get("/leavers/{leaver_id}/shares/{recipient_id}", response_model=ShareView)
def get_share(leaver_id: str, recipient_id: str) -> ShareView:
    share = _share(leaver_id, recipient_id)
    return ShareView(
        recipient=RecipientView(**share.recipient.model_dump()),
        documents=[DocumentView(**d.model_dump(mode="json")) for d in sorted(share.documents, key=lambda d: d.path)],
        knowledge=sorted(share.knowledge, key=lambda k: -len(k.sources)),
        answers=sorted(share.answers, key=lambda g: -g.priority),
        files_total=share.files_total,
        access_key=share.recipient.access_key,
    )


@app.post("/leavers/{leaver_id}/shares/{recipient_id}/ask/stream")
def ask_question_stream(leaver_id: str, recipient_id: str, body: AskBody) -> StreamingResponse:
    """The chat's answer as it is written: one JSON object per line, text pieces first, then the sources.
    Gemini is given only this recipient's share."""
    share = _share(leaver_id, recipient_id)
    if not body.question.strip():
        raise HTTPException(400, "ask a question first")

    def lines():
        try:
            for event in ask_stream(share, body.question, body.history):
                yield json.dumps(event) + "\n"
        except Exception as error:
            yield json.dumps({"error": f"Gemini could not answer: {error}"}) + "\n"

    return StreamingResponse(lines(), media_type="application/x-ndjson")


class GapUpdate(BaseModel):
    status: Literal["open", "answered", "dropped"]
    answer: str | None = None


@app.patch("/leavers/{leaver_id}/gaps/{gap_id}", response_model=Gap)
def update_gap(leaver_id: str, gap_id: str, body: GapUpdate) -> Gap:
    """Stage 2 writes the leaver's answer here."""
    store = _store(leaver_id)
    gap = store.get_gap(gap_id)
    if not gap:
        raise HTTPException(404, "no such gap")
    gap.status, gap.answer = body.status, body.answer
    store.save_gap(gap)
    handover = store.handover()
    if handover.status == "complete":
        handover.status, handover.completed_at, handover.released_at = "draft", None, None
        store.save_handover(handover)
    return gap
