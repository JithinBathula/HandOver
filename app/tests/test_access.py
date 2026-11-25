"""The access rules: who sees which records, and when."""

from datetime import UTC, datetime
from pathlib import Path

import pytest

from handover.access import NoAccess, release, share_for
from handover.models import (
    Document,
    Gap,
    HandoverState,
    Knowledge,
    Leaver,
    PlannedFile,
    RawKnowledge,
    Recipient,
    SharingPlan,
    Source,
)
from handover.store import Store


def _doc(doc_id: str) -> Document:
    return Document(id=doc_id, title=doc_id, path=doc_id, kind="doc", text="...", content_hash=doc_id)


def _raw(raw_id: str, doc_id: str, title: str) -> RawKnowledge:
    return RawKnowledge(id=raw_id, document_id=doc_id, quote="q", type="decision", title=title, details="...")


def _source(raw_id: str, doc_id: str) -> Source:
    return Source(raw_id=raw_id, document_id=doc_id, quote="q")


def _store(tmp_path: Path) -> Store:
    """Two files. Ben gets both, Karl gets only the budget."""
    store = Store("maya-tan", tmp_path)
    store.save_leaver(Leaver(id="maya-tan", name="Maya Tan", role="Events lead", last_day="2026-11-06"))
    store.save_plan(SharingPlan(
        recipients=[Recipient(id="ben", name="Ben", access_key="ben-key"), Recipient(id="karl", name="Karl", access_key="karl-key")],
        files=[PlannedFile(document_id="budget", title="Budget", path="Budget", kind="sheet", recipient_ids=["ben", "karl"]),
               PlannedFile(document_id="venue", title="Venue", path="Venue", kind="doc", recipient_ids=["ben"])],
        accepted_at=datetime.now(UTC),
    ))
    store.save_document(_doc("budget"))
    store.save_document(_doc("venue"))
    store.replace_for_document("budget", [_raw("r-av", "budget", "AV line"), _raw("r-pay", "budget", "Maya's pay")], [])
    store.replace_for_document("venue", [_raw("r-venue", "venue", "Hotel Marina")], [])
    store.replace_knowledge([
        Knowledge(id="k-av", type="decision", title="AV line", details="...", sources=[_source("r-av", "budget")]),
        Knowledge(id="k-venue", type="decision", title="Hotel Marina", details="...",
                  sources=[_source("r-venue", "venue"), _source("r-av", "budget")]),
        Knowledge(id="k-pay", type="decision", title="Maya's pay", details="...", sources=[_source("r-pay", "budget")],
                  personal=True, hidden=True),
    ])
    store.replace_gaps([
        Gap(id="g-av", question="Why AV?", why_it_matters="...", sources=[_source("r-av", "budget")], priority=5,
            status="answered", answer="Farah waits for a sponsor."),
        Gap(id="g-venue", question="Why Marina?", why_it_matters="...", sources=[_source("r-venue", "venue")], priority=5,
            status="answered", answer="Orchid double-booked."),
    ])
    # what the sync prepared for Karl from the budget alone
    store.save_shared_knowledge("karl", [
        Knowledge(id="k-av-karl", type="decision", title="AV line", details="...", sources=[_source("r-av", "budget")]),
        Knowledge(id="k-pay-karl", type="decision", title="Maya's pay", details="...", sources=[_source("r-pay", "budget")]),
    ])
    store.save_handover(HandoverState(status="complete"))
    return store


def test_nobody_sees_anything_before_release(tmp_path: Path):
    with pytest.raises(NoAccess):
        share_for(_store(tmp_path), "ben")


def test_someone_who_is_not_a_recipient_sees_nothing(tmp_path: Path):
    store = _store(tmp_path)
    release(store)
    with pytest.raises(NoAccess):
        share_for(store, "stranger")


def test_each_recipient_sees_only_their_files(tmp_path: Path):
    store = _store(tmp_path)
    release(store)

    ben, karl = share_for(store, "ben"), share_for(store, "karl")

    assert {k.title for k in ben.knowledge} == {"AV line", "Hotel Marina"}
    assert {g.id for g in ben.answers} == {"g-av", "g-venue"}
    # Karl's knowledge is built from the budget alone: nothing from the venue file, and no answer about it
    assert {k.title for k in karl.knowledge} == {"AV line"}
    assert {d.id for d in karl.documents} == {"budget"}
    assert {g.id for g in karl.answers} == {"g-av"}


def test_hidden_items_reach_nobody(tmp_path: Path):
    store = _store(tmp_path)
    release(store)
    for recipient in ("ben", "karl"):
        assert "Maya's pay" not in {k.title for k in share_for(store, recipient).knowledge}


def test_a_held_back_answer_reaches_nobody(tmp_path: Path):
    store = _store(tmp_path)
    answer = store.get_gap("g-av")
    answer.hidden = True
    store.save_gap(answer)
    release(store)
    assert "g-av" not in {g.id for g in share_for(store, "ben").answers}
    assert "g-av" not in {g.id for g in share_for(store, "karl").answers}


def test_sharing_a_held_back_item_after_all_takes_effect_at_once(tmp_path: Path):
    store = _store(tmp_path)
    release(store)
    knowledge = store.knowledge()
    next(k for k in knowledge if k.id == "k-pay").hidden = False
    store.replace_knowledge(knowledge)
    # Ben and Karl both hold the budget, where the item came from, so both see it now
    assert "Maya's pay" in {k.title for k in share_for(store, "ben").knowledge}
    assert "Maya's pay" in {k.title for k in share_for(store, "karl").knowledge}
