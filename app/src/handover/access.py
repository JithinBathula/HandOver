"""Who may see what. Everything a recipient reads (the chat, the map, the MCP tools) comes from share_for().

Three rules, all plain code:
1. Nothing is visible until the leaver has released the handover.
2. A recipient sees a record only if every file it came from was given to them.
3. A record the leaver (or Gemini, for personal items) marked hidden is visible to nobody.

A recipient who was given every file reads the merged knowledge. A recipient who was given only some files has
their own knowledge, which the sync merged from those files alone, so nothing from the other files can be mixed in.

There is no AI in this file. Gemini helps prepare the knowledge; these rules decide who reads it.
"""

from datetime import UTC, datetime

from pydantic import BaseModel

from handover.models import Document, Gap, Knowledge, Leaver, Recipient
from handover.store import Store


class NoAccess(Exception):
    """This person may not see this handover (yet)."""


class Share(BaseModel):
    """Everything one recipient is allowed to see."""

    leaver: Leaver
    recipient: Recipient
    documents: list[Document]
    knowledge: list[Knowledge]
    answers: list[Gap]  # the leaver's answers, as answered gaps
    files_total: int  # how many files the handover read, so the reader knows theirs is a part


def share_for(store: Store, recipient_id: str) -> Share:
    """What this person may see. Raises NoAccess if they are not a recipient or the handover is not released."""
    recipient = next((r for r in store.plan().recipients if r.id == recipient_id), None)
    if not recipient:
        raise NoAccess("This handover was not shared with you.")
    if not store.handover().released_at:
        raise NoAccess(f"{store.leaver().name} has not released this handover yet.")
    return _share(store, recipient)


def preview_shares(store: Store) -> list[Share]:
    """For the leaver only, before they release: what each recipient would see."""
    return [_share(store, recipient) for recipient in store.plan().recipients]


def _share(store: Store, recipient: Recipient) -> Share:
    plan = store.plan()
    mine = plan.files_for(recipient.id)
    has_every_file = mine == {f.document_id for f in plan.files}
    knowledge = store.knowledge() if has_every_file else store.shared_knowledge(recipient.id)
    # Hiding works on the evidence: a record is held back if any quote behind it belongs to a hidden record
    hidden = {s.raw_id for k in store.knowledge() if k.hidden for s in k.sources}
    return Share(
        leaver=store.leaver(),
        recipient=recipient,
        documents=[d for d in store.documents() if d.id in mine],
        knowledge=[k for k in knowledge if _all_from(k.sources, mine) and not any(s.raw_id in hidden for s in k.sources)],
        answers=[g for g in store.gaps() if g.status == "answered" and g.answer and not g.hidden and _all_from(g.sources, mine)],
        files_total=len(plan.files),
    )


def recipient_for_key(store: Store, access_key: str) -> Recipient | None:
    """The recipient an MCP access key belongs to."""
    return next((r for r in store.plan().recipients if access_key and r.access_key == access_key), None)


def release(store: Store) -> None:
    """The leaver approves the result. From now on each recipient can read their share."""
    handover = store.handover()
    handover.released_at = datetime.now(UTC)
    store.save_handover(handover)


def _all_from(sources: list, document_ids: set[str]) -> bool:
    """True if the record has evidence and every piece of it comes from these documents."""
    return bool(sources) and all(s.document_id in document_ids for s in sources)
