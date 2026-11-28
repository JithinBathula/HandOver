from pathlib import Path

from handover.models import Gap, HandoverAnswer, HandoverState, InterviewState, Knowledge, Leaver, Source
from handover.review_handover import review_handover
from handover.store import Store


class FakeGemini:
    def __init__(self, remaining_gaps: list[dict]):
        self.remaining_gaps = remaining_gaps

    def generate_structured(self, prompt, schema, system=None):
        return schema.model_validate({"remaining_gaps": self.remaining_gaps})


def _store(tmp_path: Path) -> Store:
    store = Store("maya-tan", tmp_path)
    source = Source(raw_id="raw-1", document_id="doc-1", quote="Marina. Jun agreed.")
    store.replace_knowledge([
        Knowledge(
            id="k-venue", type="decision", title="Hotel Marina selected", details="Marina was selected.",
            sources=[source],
        )
    ])
    store.replace_gaps([
        Gap(
            id="g-venue", question="Why Marina?", why_it_matters="The comparison favored Orchid.",
            sources=[source], knowledge_ids=["k-venue"], priority=5, status="answered", answer="Jun preferred it.",
        )
    ])
    store.save_handover(HandoverState(
        status="reviewing",
        answers=[HandoverAnswer(gap_id="g-venue", question="Why Marina?", answer="Jun preferred it.")],
    ))
    return store


def test_review_marks_complete_when_nothing_is_missing(tmp_path: Path):
    store = _store(tmp_path)

    follow_ups = review_handover(store, FakeGemini([]))

    assert follow_ups == []
    assert store.handover().status == "complete"
    assert store.handover().completed_at is not None


def test_review_saves_follow_up_and_keeps_original_answer(tmp_path: Path):
    store = _store(tmp_path)
    gemini = FakeGemini([{
        "question": "What specifically made Marina safer than Orchid?",
        "why_it_matters": "The successor needs the actual decision rationale.",
        "source_gap_ids": ["g-venue"],
        "knowledge_ids": ["k-venue"],
        "priority": 5,
    }])

    follow_ups = review_handover(store, gemini)

    assert len(follow_ups) == 1
    assert store.handover().status == "needs_answers"
    assert store.handover().remaining_gap_ids == [follow_ups[0].id]
    assert {gap.status for gap in store.gaps()} == {"answered", "open"}


def test_restart_deletes_submission_clears_answers_and_drops_review_questions(tmp_path: Path):
    store = _store(tmp_path)
    store.save_interview(InterviewState(status="in_progress", phase="narrating"))
    review_handover(store, FakeGemini([{
        "question": "What specifically made Marina safer than Orchid?",
        "why_it_matters": "The successor needs the actual decision rationale.",
        "source_gap_ids": ["g-venue"],
        "knowledge_ids": ["k-venue"],
        "priority": 5,
    }]))

    store.restart_handover()

    assert not (store.dir / "handover.json").exists()
    assert not (store.dir / "interview.json").exists()
    assert [gap.id for gap in store.gaps()] == ["g-venue"]
    assert store.gaps()[0].status == "open"
    assert store.gaps()[0].answer is None


def _follow_up(source_gap_id: str, question: str) -> dict:
    return {"question": question, "why_it_matters": "Needed to act.", "source_gap_ids": [source_gap_id],
            "knowledge_ids": ["k-venue"], "priority": 4}


def _answer_open_and_resubmit(store: Store) -> None:
    """What the API does: answer the open follow-ups, then snapshot every answer with the last round's state."""
    gaps = store.gaps()
    for gap in gaps:
        if gap.status == "open":
            gap.status, gap.answer = "answered", "Orchid double-booked us in 2025."
    store.replace_gaps(gaps)
    previous = store.handover()
    store.save_handover(HandoverState(
        status="reviewing", remaining_gap_ids=previous.remaining_gap_ids, rounds=previous.rounds,
        answers=[HandoverAnswer(gap_id=g.id, question=g.question, answer=g.answer) for g in gaps],
    ))


class RecordingGemini(FakeGemini):
    def generate_structured(self, prompt, schema, system=None):
        self.prompt = prompt
        return super().generate_structured(prompt, schema, system)


def test_follow_up_on_a_topic_that_was_not_checked_is_dropped(tmp_path: Path):
    store = _store(tmp_path)

    follow_ups = review_handover(store, FakeGemini([_follow_up("g-unknown", "What about the tote bags?")]))

    assert follow_ups == []
    assert store.handover().status == "complete"


def test_second_round_checks_only_follow_up_answers_and_third_submit_completes(tmp_path: Path):
    store = _store(tmp_path)
    first = review_handover(store, FakeGemini([_follow_up("g-venue", "What made Marina safer?")]))
    _answer_open_and_resubmit(store)

    gemini = RecordingGemini([_follow_up(first[0].id, "Who found out about the double booking?")])
    second = review_handover(store, gemini)
    assert "[g-venue]" not in gemini.prompt and f"[{first[0].id}]" in gemini.prompt
    assert len(second) == 1 and store.handover().status == "needs_answers"
    _answer_open_and_resubmit(store)

    assert review_handover(store, FakeGemini([_follow_up(second[0].id, "And then?")])) == []
    assert store.handover().status == "complete"
    assert store.handover().rounds == 3


def test_prefilled_demo_answers_are_not_reviewed_and_survive_restart(tmp_path: Path):
    store = _store(tmp_path)
    gaps = store.gaps()
    gaps[0].demo_answer = "Orchid double-booked us in 2025."
    store.replace_gaps(gaps)

    gemini = RecordingGemini([_follow_up("g-venue", "Why Marina?")])
    assert review_handover(store, gemini) == []
    assert not hasattr(gemini, "prompt")  # nothing left to check, so Gemini is not called

    store.restart_handover()
    assert store.gaps()[0].status == "answered"
    assert store.gaps()[0].answer == "Orchid double-booked us in 2025."


def test_follow_up_on_a_demo_question_keeps_its_memories(tmp_path: Path):
    store = _store(tmp_path)
    gaps = store.gaps()
    gaps[0].demo_hint, gaps[0].demo_answer = "Orchid double-booked us", "Orchid double-booked us in 2025."
    store.replace_gaps(gaps)

    follow_ups = review_handover(store, FakeGemini([_follow_up("g-venue", "Who found out?")]))

    assert follow_ups[0].demo_hint == "Orchid double-booked us"
    store.restart_handover()
    assert store.gaps()[0].status == "open"


class DemoGemini:
    """Answers the review with one follow-up, then the demo's request for a prepared answer to it."""

    def __init__(self):
        self.reviews = 0

    def generate_structured(self, prompt, schema, system=None, quick=False):
        if "answers" in schema.model_fields:
            gap_id = prompt.rsplit("[", 1)[1].split("]")[0]
            return schema.model_validate({"answers": [
                {"gap_id": gap_id, "answer": "Jun found out, ten days before.", "notes": ["Jun found out", "Ten days before"]}]})
        self.reviews += 1
        return schema.model_validate({"remaining_gaps": [_follow_up("g-venue", "Who found out?")]})


def test_demo_follow_up_gets_notes_and_an_answer_and_using_it_completes_the_handover(tmp_path: Path):
    store = _store(tmp_path)
    store.save_leaver(Leaver(id="maya-tan", name="Maya Tan", role="Events lead", last_day="2026-11-06"))
    gaps = store.gaps()
    gaps[0].demo_hint, gaps[0].demo_answer = "Orchid double-booked us", "Orchid double-booked us in 2025."
    store.replace_gaps(gaps)
    gemini = DemoGemini()

    follow_up = review_handover(store, gemini)[0]
    assert follow_up.demo_answer == "Jun found out, ten days before."
    assert follow_up.demo_hint == "Jun found out\nTen days before"

    # The visitor clicks "Fill in": the prepared answer is not sent back for another check
    follow_up.status, follow_up.answer = "answered", follow_up.demo_answer
    store.save_gap(follow_up)
    _answer_open_and_resubmit(store)
    assert review_handover(store, gemini) == []
    assert store.handover().status == "complete" and gemini.reviews == 1


def test_a_review_cut_off_by_a_server_restart_is_reported_not_left_spinning(tmp_path: Path, monkeypatch):
    from handover import api

    store = _store(tmp_path)  # its handover is "reviewing", as if the server stopped mid-review
    leaver = Leaver(id="maya-tan", name="Maya Tan", role="Events lead", last_day="2026-11-06")
    leaver.sync.state = "running"
    store.save_leaver(leaver)
    monkeypatch.setattr(api, "stored_leavers", lambda: [store.leaver()])
    monkeypatch.setattr(api, "open_store", lambda leaver_id: store)

    api.stop_interrupted_work()

    assert store.handover().status == "error" and "Submit again" in store.handover().error
    assert store.leaver().sync.state == "error"
