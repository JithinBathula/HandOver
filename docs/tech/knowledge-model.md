# Knowledge model

> Our design, revised 2026-10-08 to match the staged build in [app/README.md](../../app/README.md).

## Stage 1: what Gemini extracts from each document
Two things are stored, both pointing back at the document they came from.

**Knowledge item.** One per thing worth knowing, with a fixed `type`:
| type | meaning | example from the demo data (Maya's Drive) |
|---|---|---|
| decision | something that was chosen | "Hotel Marina chosen as the Summit 2027 venue" |
| unfinished | work still pending | "AV and livestream budget line waiting on Farah" |
| rule | how things are done here | "Do not send invitations until the keynote is confirmed in writing" |
| background | who or what something is | "Mr Lim is the events manager at Hotel Marina" |

Every item has a title, details, `who`, `when`, a verbatim quote, and `why`. **`why` is only filled when the document states the reason.** An empty `why` on a decision or rule is the signal that drives the next stage.

**Gap.** A question only the leaver can answer: a decision or rule with no reason, an open item with no owner, a contradiction, something important that is named but never explained. Each has why it matters and the quote that raised it.

## Who may read it (added 2026-11-25)
Three more things are stored per leaver. The reasons are in the [decision log](../decisions/log.md); the rules are in `app/src/handover/access.py`.

| Stored | What it is |
|---|---|
| `plan` | The sharing plan: the leaver's words, the recipients (each with an MCP access key), and which recipient gets which file. Only files in an accepted plan are read. |
| `personal` and `hidden` on a knowledge item, `hidden` on an answer | `personal` is set by Gemini during extraction for items about the leaver's private life. `hidden` means no recipient sees it. Personal items start hidden; the leaver can change `hidden` on anything. |
| `shared-<recipient id>` | For a recipient given only some files: knowledge merged from those files alone. A recipient given every file reads `knowledge` directly. |
| `released_at` on the handover | Set when the leaver approves. Before that, no recipient can read anything. |

A recipient reads a record only if every quote behind it comes from a file they were given, and no quote behind it belongs to a hidden record.

## Later stages (not built yet)
- **Stage 2, Ask:** gaps become questions to the leaver, answers are stored and attached to the item they explain. Items mentioned in several documents get merged so the same question isn't asked twice.
- **Stage 3, Answer:** the successor asks questions. Items and documents get embeddings so the relevant ones can be found and cited. This is the only place vector search is used.
- **Deploy:** the JSON files move to Firestore, which has vector search built in. The API is already in `app/src/handover/api.py`.
