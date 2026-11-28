"""The sharing plan. The leaver says in their own words who gets what; Gemini turns that into a table of files and
people; the leaver corrects the table and accepts it. Only then is anything read.

Gemini only fills in the table. It sees file names, never file contents, and what it proposes has no effect until
the leaver accepts it. The accepted table is enforced by plain code in access.py."""

import secrets
from datetime import UTC, datetime

from pydantic import BaseModel, Field

from handover.llm.gemini import Gemini
from handover.models import Recipient, SharingPlan
from handover.sources.google_drive import list_files
from handover.store import Store

SYSTEM = """{leaver} ({role}) is leaving and is handing over their work. Below is what {leaver} said about who should \
receive what, and a numbered list of {leaver}'s files (names only). Turn the instruction into a sharing plan.

Return:
- recipients: every person the instruction says should receive something. `name` exactly as written; `role` is a few
  words from the instruction about what they are to {leaver}'s work ("Takes over the Summit"), or empty.
- shares: for each file that at least one person should receive, the file's number and the names of who gets it.
- question: one short question to {leaver}, only if part of the instruction cannot be matched to the files, or it is
  unclear whether a file is meant. Otherwise null.

Rules:
- Give a file to a person only if the instruction clearly covers it. "Takes over the Summit" or "everything in the
  Summit folder" covers every file under that folder. "The budget" covers the file whose name is the budget.
- "Only" is a limit: a person who "only gets the budget" gets that file and nothing else.
- A file nobody was clearly given is left out of `shares`. Never guess. When unsure, leave it out and ask.
- The calendar is a file like any other. Include it only if the instruction mentions the calendar or says everything.
  If the instruction does not mention it, leave it out and ask whether anyone should get it.
"""

PROMPT = """What {leaver} said:
{instruction}

{leaver}'s files:
{files}"""


class Person(BaseModel):
    name: str
    role: str = ""


class FileShare(BaseModel):
    file_number: int
    recipient_names: list[str]


class Proposal(BaseModel):
    recipients: list[Person] = Field(default_factory=list)
    shares: list[FileShare] = Field(default_factory=list)
    question: str | None = None


def draft_plan(store: Store, instruction: str, gemini: Gemini | None = None) -> SharingPlan:
    """List the leaver's files by name, ask Gemini who gets which, and save the result as a draft. Nothing is read."""
    leaver = store.leaver()
    files = list_files(store)
    listing = "\n".join(f"{i}. {f.path} ({f.kind})" for i, f in enumerate(files, 1))
    proposal = (gemini or Gemini()).generate_structured(
        PROMPT.format(leaver=leaver.name, instruction=instruction.strip(), files=listing), Proposal,
        system=SYSTEM.format(leaver=leaver.name, role=leaver.role),
    )

    old = store.plan()
    keys = {r.id: r.access_key for r in old.recipients}  # a person keeps their access key from one plan to the next
    recipients = []
    for person in proposal.recipients:
        recipient_id = Recipient.make_id(person.name)
        if recipient_id and recipient_id not in {r.id for r in recipients}:
            recipients.append(Recipient(id=recipient_id, name=person.name.strip(), role=person.role.strip(),
                                        access_key=keys.get(recipient_id) or secrets.token_urlsafe(16)))
    known = {r.id for r in recipients}
    for share in proposal.shares:
        if 1 <= share.file_number <= len(files):
            ids = [Recipient.make_id(name) for name in share.recipient_names]
            files[share.file_number - 1].recipient_ids = [i for i in dict.fromkeys(ids) if i in known]

    plan = SharingPlan(instruction=instruction.strip(), question=proposal.question, recipients=recipients, files=files,
                       built_for=old.built_for)
    store.save_plan(plan)
    return plan


def draft_everything(store: Store, name: str) -> SharingPlan:
    """The short way: one person takes over everything. Every file goes to them, with no Gemini involved.
    The leaver still checks the table, and can untick a file, before anything is read."""
    old = store.plan()
    keys = {r.id: r.access_key for r in old.recipients}
    recipient_id = Recipient.make_id(name)
    recipient = Recipient(id=recipient_id, name=name.strip(), role="Takes over everything",
                          access_key=keys.get(recipient_id) or secrets.token_urlsafe(16))
    files = list_files(store)
    for file in files:
        file.recipient_ids = [recipient.id]
    plan = SharingPlan(instruction=f"{recipient.name} takes over everything.", recipients=[recipient], files=files,
                       built_for=old.built_for)
    store.save_plan(plan)
    return plan


def accept_plan(store: Store, shares: dict[str, list[str]]) -> SharingPlan:
    """The leaver accepts the table, with any corrections: `shares` maps each file to the people who get it.
    A file given to nobody is dropped from the plan, so it will never be opened."""
    plan = store.plan()
    known = {r.id for r in plan.recipients}
    for file in plan.files:
        file.recipient_ids = [r for r in shares.get(file.document_id, []) if r in known]
    plan.files = [f for f in plan.files if f.recipient_ids]
    if not plan.files:
        raise ValueError("Give at least one file to someone.")
    plan.question, plan.accepted_at = None, datetime.now(UTC)
    store.save_plan(plan)

    # A new plan has to be released again before anyone can read under it
    handover = store.handover()
    handover.released_at = None
    store.save_handover(handover)
    return plan
