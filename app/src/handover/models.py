"""What we store, in two layers.

Raw layer, one record per document: `RawKnowledge` and `RawGap`, exactly what Gemini found in that one
document, with a verbatim quote. Written by the extractor. Never shown directly; it is the evidence.

Merged layer, one record per real thing: `Knowledge` and `Gap`. Written by the consolidator and the gap
auditor from the raw layer. Everything downstream (UI, stages 2 and 3) reads this layer."""

from datetime import datetime
from hashlib import sha256
from typing import Literal

from pydantic import BaseModel, Field


class SyncState(BaseModel):
    """Progress of the last sync, written on the leaver while it runs."""

    state: Literal["idle", "running", "done", "error"] = "idle"
    step: str | None = None
    read: list[str] = Field(default_factory=list)  # ids of the documents read so far in this sync
    reading: str | None = None  # the document being read right now
    started_at: datetime | None = None
    finished_at: datetime | None = None
    error: str | None = None


class HandoverAnswer(BaseModel):
    """One answer included in the submitted handover snapshot."""

    gap_id: str
    question: str
    answer: str


class HandoverState(BaseModel):
    """The leaver's quiz submission and Gemini's final completeness review."""

    status: Literal["draft", "reviewing", "needs_answers", "complete", "error"] = "draft"
    submitted_at: datetime | None = None
    reviewed_at: datetime | None = None
    completed_at: datetime | None = None
    answers: list[HandoverAnswer] = Field(default_factory=list)
    remaining_gap_ids: list[str] = Field(default_factory=list)
    rounds: int = 0  # reviews run since the last restart or sync
    error: str | None = None
    # Set when the leaver approves the result. Until then no recipient can see anything.
    released_at: datetime | None = None


class InterviewChapter(BaseModel):
    """One chronological beat in the AI-led offboarding interview."""

    id: str
    date: str | None = None
    title: str
    narrative: str
    knowledge_ids: list[str] = Field(default_factory=list)
    gap_ids: list[str] = Field(default_factory=list)


class InterviewTurn(BaseModel):
    """One answer attempt, including attempts that needed a follow-up."""

    gap_id: str
    question: str
    transcript: str
    captured_answer: str | None = None
    sufficient: bool
    assistant_message: str
    created_at: datetime


class InterviewState(BaseModel):
    """Persistent progress through the AI avatar interview."""

    status: Literal["not_started", "in_progress", "complete", "error"] = "not_started"
    phase: Literal["ready", "narrating", "asking", "complete", "error"] = "ready"
    timeline: list[InterviewChapter] = Field(default_factory=list)
    current_item: int = 0
    current_gap_id: str | None = None
    current_question: str | None = None
    turns: list[InterviewTurn] = Field(default_factory=list)
    started_at: datetime | None = None
    completed_at: datetime | None = None
    error: str | None = None


class Leaver(BaseModel):
    """The person leaving. One workspace each: leavers/{id}/..."""

    id: str
    name: str
    role: str
    last_day: str
    email: str | None = None  # the Google account connected, once it is
    sync: SyncState = Field(default_factory=SyncState)

    @staticmethod
    def make_id(name: str) -> str:
        return "-".join("".join(c if c.isalnum() else " " for c in name.lower()).split())


class Recipient(BaseModel):
    """Someone the leaver hands knowledge to."""

    id: str
    name: str
    role: str = ""  # in the leaver's words, such as "takes over the Summit"
    access_key: str  # what this person's AI tools send to the MCP server

    @staticmethod
    def make_id(name: str) -> str:
        return Leaver.make_id(name)


class PlannedFile(BaseModel):
    """One file the app may read, and who gets the knowledge that comes from it."""

    document_id: str  # the id the Document gets once the file is read
    title: str
    path: str
    kind: str
    recipient_ids: list[str] = Field(default_factory=list)


class SharingPlan(BaseModel):
    """What the leaver agreed to: which files are read and who gets each one. Nothing is read before
    `accepted_at` is set, and a file that is not listed here is never opened."""

    instruction: str = ""  # the leaver's own words
    question: str | None = None  # what Gemini could not work out from the instruction, if anything
    recipients: list[Recipient] = Field(default_factory=list)
    files: list[PlannedFile] = Field(default_factory=list)
    accepted_at: datetime | None = None
    # recipient id -> the files their own knowledge was last built from, so it is rebuilt only when that changes
    built_for: dict[str, list[str]] = Field(default_factory=dict)

    def files_for(self, recipient_id: str) -> set[str]:
        """The document ids this recipient was given."""
        return {f.document_id for f in self.files if recipient_id in f.recipient_ids}


class Document(BaseModel):
    """One file from the leaver's Drive, or one calendar, as plain text."""

    id: str
    title: str
    path: str
    kind: Literal["doc", "sheet", "slides", "transcript", "calendar", "other"]
    author: str | None = None
    modified_at: datetime | None = None
    text: str
    content_hash: str
    url: str | None = None  # link back to the file in Drive, when it came from there
    extracted: bool = False

    @staticmethod
    def make_id(path: str) -> str:
        return sha256(path.encode()).hexdigest()[:12]


KnowledgeType = Literal["decision", "unfinished", "rule", "background", "lesson"]
BackgroundKind = Literal["person", "organisation", "thing"]
LinkType = Literal["decided_by", "owned_by", "about", "blocks", "follows", "supersedes"]


class KnowledgeFields(BaseModel):
    """The fields a knowledge item has in both layers.

    type:          decision   = something that was chosen
                   unfinished = work still pending
                   rule       = how things are done here
                   background = who or what something is: a person, organisation or thing
                   lesson     = something that went wrong before and shaped how things are done now
    why:           the reason, only if a document states it. None means "the documents don't say".
    kind:          background only: person, organisation or thing.
    working_notes: people only: how to work with them ("call, don't email").
    due, owner:    unfinished only. None means the documents don't say, which is itself a gap.
    """

    type: KnowledgeType
    title: str
    details: str
    why: str | None = None
    who: list[str] = Field(default_factory=list)
    when: str | None = None
    kind: BackgroundKind | None = None
    working_notes: str | None = None
    due: str | None = None
    owner: str | None = None
    # About the leaver's private life (health, family, pay, job search), not the work being handed over
    personal: bool = False


class RawKnowledge(KnowledgeFields):
    """One document's view of one thing, with the quote that supports it."""

    id: str
    document_id: str
    quote: str


class RawGap(BaseModel):
    """A question one document left open."""

    id: str
    document_id: str
    question: str
    why_it_matters: str
    quote: str


class Source(BaseModel):
    """Where a merged record came from: one raw record, its document, and its quote."""

    raw_id: str
    document_id: str
    quote: str


class Link(BaseModel):
    """A typed edge from one merged knowledge item to another: decided_by a person, about an organisation,
    blocks an unfinished item, follows a rule, supersedes an older item, owned_by a person."""

    type: LinkType
    target_id: str


class Knowledge(KnowledgeFields):
    """One real thing, merged from every document that mentions it."""

    id: str
    sources: list[Source]
    links: list[Link] = Field(default_factory=list)
    hidden: bool = False  # held back from every recipient. Personal items start hidden; the leaver can change it.


class Gap(BaseModel):
    """A question only the leaver can answer, merged from every document that raised it.
    Stage 2 fills in status and answer."""

    id: str
    question: str
    why_it_matters: str
    sources: list[Source]
    knowledge_ids: list[str] = Field(default_factory=list)
    priority: int = Field(ge=1, le=5, description="5 = ask this first")
    status: Literal["open", "answered", "dropped"] = "open"
    answer: str | None = None
    hidden: bool = False  # the answer is held back from every recipient
    # Demo only (handover demo-prep): what the leaver remembers, shown to a visitor playing them, and their answer.
    # A gap with an answer but no hint is answered for the visitor, so the demo asks only the few that matter.
    demo_hint: str | None = None
    demo_answer: str | None = None
