"""One sync: read the leaver's Drive and Calendar, extract what changed, consolidate, audit the gaps.
The CLI and the API both call this."""

from collections.abc import Callable, Iterable
from datetime import UTC, datetime

from handover.audit_gaps import audit_gaps
from handover.config import settings
from handover.consolidate import consolidate, consolidate_shares
from handover.extract import extract_document
from handover.llm.gemini import Gemini
from handover.models import Document, Leaver
from handover.store import Store

Log = Callable[[str], None]


def today() -> str:
    return settings().story_today or datetime.now(UTC).date().isoformat()


def ingest(store: Store, docs: Iterable[Document], log: Log = print) -> tuple[int, int]:
    """Save new or changed documents. Returns (changed, unchanged)."""
    changed = unchanged = 0
    for doc in docs:
        old = store.get_document(doc.id)
        if old and old.content_hash == doc.content_hash:
            unchanged += 1
            continue
        store.save_document(doc)
        changed += 1
        log(f"  + {doc.path}")
    return changed, unchanged


def extract(store: Store, leaver: Leaver, gemini: Gemini, force: bool = False, log: Log = print) -> int:
    """Agent 1 over every document not yet extracted (or all, with force). Returns how many ran."""
    todo = sorted((d for d in store.documents() if force or not d.extracted), key=lambda d: d.path)
    for i, doc in enumerate(todo, 1):
        leaver.sync.reading = doc.id  # shown on the leaver's page while it runs
        store.save_leaver(leaver)
        r = extract_document(doc, gemini, store, leaver.name, leaver.role, today(), leaver.last_day)
        leaver.sync.read.append(doc.id)
        log(f"  [{i}/{len(todo)}] {doc.path}: {len(r.items)} items, {len(r.gaps)} gaps")
    return len(todo)


def consolidate_all(store: Store, leaver: Leaver, gemini: Gemini, log: Log = print) -> None:
    """Agents 2 and 3."""
    knowledge, contradictions = consolidate(store, gemini, leaver.name, leaver.role, today(), leaver.last_day, log=log)
    audit_gaps(store, gemini, knowledge, contradictions, leaver.name, leaver.role, today(), leaver.last_day, log=log)


def prepare_shares(store: Store, leaver: Leaver, gemini: Gemini, rebuild_all: bool, log: Log = print) -> None:
    """Build the knowledge of each recipient who gets only part of the files (see access.py)."""
    consolidate_shares(store, gemini, leaver.name, leaver.role, today(), leaver.last_day, rebuild_all, log=log)


def sync(store: Store, log: Log = print) -> None:
    """The whole pipeline, recording progress on the leaver. It reads only the files in the sharing plan the leaver
    accepted, and forgets any document that is no longer in it. Consolidation only runs if something changed."""
    from handover.sources.google_drive import read_drive

    leaver = store.leaver()
    if not leaver:
        raise RuntimeError("no leaver in this store")

    def step(name: str) -> None:
        leaver.sync.step = name
        store.save_leaver(leaver)
        log(f"[{name}]")

    leaver.sync.state, leaver.sync.started_at, leaver.sync.finished_at, leaver.sync.error = "running", datetime.now(UTC), None, None
    leaver.sync.read, leaver.sync.reading = [], None
    try:
        plan = store.plan()
        if not plan.accepted_at:
            raise RuntimeError("Nothing may be read until the leaver accepts a sharing plan.")
        approved = {f.document_id for f in plan.files}
        gemini = Gemini()
        step("reading the approved files")
        changed, unchanged = ingest(store, read_drive(store, only=approved), log)
        removed = [d for d in store.documents() if d.id not in approved]
        for doc in removed:
            store.remove_document(doc.id)
        log(f"  {changed} documents changed, {unchanged} unchanged, {len(removed)} no longer shared")
        leaver.sync.read = [d.id for d in store.documents() if d.extracted]  # unchanged since the last sync
        step("extracting")
        ran = extract(store, leaver, gemini, log=log)
        if ran or removed:
            step("consolidating")
            consolidate_all(store, leaver, gemini, log)
            handover = store.handover()
            handover.status, handover.completed_at, handover.released_at = "draft", None, None
            handover.remaining_gap_ids = [g.id for g in store.gaps() if g.status == "open"]
            handover.rounds = 0
            store.save_handover(handover)
        step("preparing each person's share")
        prepare_shares(store, leaver, gemini, rebuild_all=bool(ran or removed), log=log)
        leaver.sync.state = "done"
    except Exception as e:
        leaver.sync.state, leaver.sync.error = "error", str(e)
        log(f"[error] {e}")
    finally:
        leaver.sync.step, leaver.sync.reading, leaver.sync.finished_at = None, None, datetime.now(UTC)
        store.save_leaver(leaver)
