"""Personal items: flagged from the evidence, and hidden from the start."""

from pathlib import Path

from handover.consolidate import MergeResult, merge
from handover.models import Gap, HandoverAnswer, HandoverState, Knowledge, RawKnowledge, Source
from handover.review_handover import review_handover
from handover.store import Store


class MergesEverythingIntoOne:
    """Stands in for Gemini, and merges badly on purpose: every raw item of a type becomes one record."""

    def generate_structured(self, prompt, schema, system=None, **_):
        if schema is not MergeResult:
            return schema()
        ids = [line[1:line.index("]")] for line in prompt.splitlines() if line.startswith("[")]
        return MergeResult.model_validate({"items": [{"type": "background", "title": "Merged", "details": "...", "source_ids": ids}]})


def _raw(raw_id: str, title: str, personal: bool) -> RawKnowledge:
    return RawKnowledge(id=raw_id, document_id="calendar", quote="q", type="background", title=title, details="...", personal=personal)


def test_a_personal_item_starts_hidden():
    items, _ = merge([_raw("r1", "Dentist", True)], MergesEverythingIntoOne(), "Maya", "Events", "2026-10-09", "2026-11-06", log=lambda _: None)
    assert [(k.personal, k.hidden) for k in items] == [(True, True)]


def test_a_work_item_is_shared_by_default():
    items, _ = merge([_raw("r1", "Jun Wong", False)], MergesEverythingIntoOne(), "Maya", "Events", "2026-10-09", "2026-11-06", log=lambda _: None)
    assert [(k.personal, k.hidden) for k in items] == [(False, False)]


def test_one_personal_source_makes_the_whole_merged_item_personal():
    # Even if Gemini wrongly merges a personal item into a work item, the result is held back
    raw = [_raw("r1", "Jun Wong", False), _raw("r2", "Interview elsewhere", True)]
    items, _ = merge(raw, MergesEverythingIntoOne(), "Maya", "Events", "2026-10-09", "2026-11-06", log=lambda _: None)
    assert len(items) == 1 and items[0].personal and items[0].hidden


class FlagsOneAnswerAsPersonal:
    def generate_structured(self, prompt, schema, system=None, **_):
        return schema.model_validate({"remaining_gaps": [], "personal_answer_ids": ["g-leaving", "made-up"]})


def test_the_final_review_holds_back_a_personal_answer(tmp_path: Path):
    store = Store("maya-tan", tmp_path)
    source = Source(raw_id="raw-1", document_id="doc-1", quote="q")
    store.replace_knowledge([Knowledge(id="k-1", type="decision", title="Venue", details="...", sources=[source])])
    store.replace_gaps([
        Gap(id="g-venue", question="Why Marina?", why_it_matters="...", sources=[source], priority=5, status="answered", answer="Orchid double-booked."),
        Gap(id="g-leaving", question="Who owns this after you go?", why_it_matters="...", sources=[source], priority=3, status="answered",
            answer="Ben. I am leaving for a better paid job at Northwind."),
    ])
    store.save_handover(HandoverState(status="reviewing", answers=[
        HandoverAnswer(gap_id="g-venue", question="Why Marina?", answer="Orchid double-booked."),
        HandoverAnswer(gap_id="g-leaving", question="Who owns this after you go?", answer="Ben. I am leaving for a better paid job at Northwind."),
    ]))

    review_handover(store, FlagsOneAnswerAsPersonal(), log=lambda _: None)

    assert {g.id: g.hidden for g in store.gaps()} == {"g-venue": False, "g-leaving": True}
    assert store.handover().status == "complete"
