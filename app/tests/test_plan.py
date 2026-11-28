"""The sharing plan: what the leaver accepts is the only thing that gets read."""

from datetime import UTC, datetime
from pathlib import Path

import pytest

from handover import pipeline
from handover.models import Document, Leaver, PlannedFile, Recipient, SharingPlan
from handover.plan import accept_plan, draft_everything
from handover.sources import google_drive
from handover.store import Store


class NothingToSay:
    """Stands in for Gemini: every answer is empty, so no knowledge or gaps come out."""

    def generate_structured(self, prompt, schema, system=None, **_):
        return schema()


def _doc(doc_id: str) -> Document:
    return Document(id=doc_id, title=doc_id, path=doc_id, kind="doc", text="...", content_hash=doc_id)


def _store(tmp_path: Path) -> Store:
    """A draft plan over three files: Ben gets the budget and the venue, nobody gets the diary."""
    store = Store("maya-tan", tmp_path)
    store.save_leaver(Leaver(id="maya-tan", name="Maya Tan", role="Events lead", last_day="2026-11-06"))
    store.save_plan(SharingPlan(
        instruction="Ben gets the budget and the venue",
        recipients=[Recipient(id="ben", name="Ben", access_key="ben-key")],
        files=[PlannedFile(document_id=d, title=d, path=d, kind="doc") for d in ("budget", "venue", "diary")],
    ))
    return store


def _fake_drive(monkeypatch) -> list[str]:
    """A Drive holding the three files. Returns the list of files that get opened."""
    opened = []

    def read_drive(store, only):
        for doc_id in ("budget", "venue", "diary"):
            if doc_id in only:
                opened.append(doc_id)
                yield _doc(doc_id)

    monkeypatch.setattr(google_drive, "read_drive", read_drive)
    monkeypatch.setattr(pipeline, "Gemini", NothingToSay)
    return opened


def test_a_file_given_to_nobody_is_dropped_from_the_plan(tmp_path: Path):
    store = _store(tmp_path)
    plan = accept_plan(store, {"budget": ["ben"], "venue": ["ben", "someone-else"], "diary": []})
    assert [f.document_id for f in plan.files] == ["budget", "venue"]
    assert plan.files[1].recipient_ids == ["ben"]  # an unknown person is ignored
    assert plan.accepted_at is not None


def test_a_plan_that_shares_nothing_is_refused(tmp_path: Path):
    with pytest.raises(ValueError):
        accept_plan(_store(tmp_path), {})


def test_nothing_is_read_before_the_plan_is_accepted(tmp_path: Path, monkeypatch):
    store, opened = _store(tmp_path), _fake_drive(monkeypatch)
    pipeline.sync(store, log=lambda _: None)
    assert opened == []
    assert store.leaver().sync.state == "error"


def test_only_the_accepted_files_are_read(tmp_path: Path, monkeypatch):
    store, opened = _store(tmp_path), _fake_drive(monkeypatch)
    accept_plan(store, {"budget": ["ben"], "venue": ["ben"]})
    pipeline.sync(store, log=lambda _: None)
    assert opened == ["budget", "venue"]
    assert {d.id for d in store.documents()} == {"budget", "venue"}


def test_a_file_taken_out_of_the_plan_is_forgotten(tmp_path: Path, monkeypatch):
    store, _ = _store(tmp_path), _fake_drive(monkeypatch)
    accept_plan(store, {"budget": ["ben"], "venue": ["ben"]})
    pipeline.sync(store, log=lambda _: None)

    plan = store.plan()
    plan.files = [f for f in plan.files if f.document_id == "budget"]
    plan.accepted_at = datetime.now(UTC)
    store.save_plan(plan)
    pipeline.sync(store, log=lambda _: None)

    assert {d.id for d in store.documents()} == {"budget"}


def test_handing_over_everything_gives_every_file_to_one_person_without_gemini(tmp_path: Path, monkeypatch):
    store = _store(tmp_path)
    files = [PlannedFile(document_id=d, title=d, path=d, kind="doc") for d in ("budget", "venue", "diary")]
    monkeypatch.setattr("handover.plan.list_files", lambda store: files)

    plan = draft_everything(store)
    assert [r.name for r in plan.recipients] == ["Everyone"]  # nobody has to be named
    assert all(f.recipient_ids == ["everyone"] for f in plan.files) and len(plan.files) == 3
    assert draft_everything(store).recipients[0].access_key == plan.recipients[0].access_key  # the key is kept
    assert plan.accepted_at is None  # still a draft: nothing is read until the leaver accepts
