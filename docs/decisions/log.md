# Decision log

Newest first. Each entry records what we decided, why, and the alternatives we considered. Keep entries short.

## Template
```markdown
### YYYY-MM-DD: <decision title>
- **Decision:** …
- **Why:** …
- **Alternatives considered:** …
- **Revisit if:** …
```

---

### 2026-11-28: One thing per screen on the leaver's side
- **Decision:** The leaver's flow is now a row of single-purpose screens: say who the handover is for, check the list, watch the files being read, answer the questions (Write or Talk with Ari), the final check, check and release, released. "Extract everything" needs no name: it makes one share, "Everyone", that holds every file. The reading screen ticks files off from progress the server reports; the final check shows no count, because it is one Gemini call. The dashboard counts from the story's date, which the server sends.
- **Why:** The earlier screens mixed several steps and looked different from each other, so the flow was hard to follow in a ten-minute demo. Progress shown on screen must be real, because judges ask how it works.
- **Alternatives considered:** a first-day brief in place of the recipient's dashboard (built, then reverted: we preferred the existing dashboard).
- **Revisit if:** a real deployment needs named people under "Extract everything".

### 2026-11-28: Two ways to start the sharing plan, and prepared answers for demo follow-ups
- **Decision:** The plan step offers two choices: "Extract everything" (all files and the calendar are read, as before; the leaver only names who it is for, in plain code with no Gemini) or "Choose who gets what" (the leaver's own words; Gemini drafts the table). Both end in the same table, which the leaver checks before anything is opened. In demo mode, each follow-up question from the final review gets the leaver's notes and a ready answer written by Gemini from the demo answer key.
- **Why:** A leaver may not know how to describe what to hand over, so the simple case needs no description. A follow-up question with no prepared answer would stall a 10-minute demo.
- **Alternatives considered:** sending "X gets everything" through Gemini (less code, but an AI call the simple case does not need).
- **Revisit if:** the invented details in prepared follow-up answers (for example the Hotel Marina deposit) need to be fixed in the story.

### 2026-11-25: The leaver decides who gets what, and plain code enforces it
- **Decision:** After reaching the top 50, the mentor's main feedback was to show enterprise security: one employee's data must not spill over, and the person joining must only get what they are allowed to see. The flow is now: (1) the leaver says in their own words who the handover is for and what each person gets; (2) Gemini turns that into a table of files and people from file names only, and the leaver corrects and accepts it; (3) the sync opens only the accepted files; (4) Gemini flags items about the leaver's private life, and they start held back; (5) after the interview the leaver reviews once and releases; (6) each recipient sees only their share, in the chat, the pages and the MCP server. The rules live in `app/src/handover/access.py` and contain no AI: nothing before release, only records whose evidence comes from files that person was given, nothing marked hidden. A recipient with part of the files gets their own knowledge, merged from those files alone. Each recipient has their own MCP access key. A second recipient, Karl Mendoza (finance temp), was added to the demo story to show two people getting different answers.
- **Why:** Gemini proposes, a person approves, code enforces. The AI never decides access on its own, so a wrong guess is caught by the leaver before anyone is given anything, and a judge's "what if the model gets it wrong?" has a direct answer. Filtering before the prompt means a record a reader may not see never reaches Gemini, so no question can make it leak.
- **Alternatives considered:** Gemini labelling every record work / restricted / personal and filtering on the label (rejected: the model becomes the access control, and a wrong label is a leak). Copying Google Drive's own sharing (rejected for the prototype: a successor is usually not on the leaver's private files, so they would get almost nothing). File-by-file tick boxes with no AI (rejected: tedious). A keyword list on top of the personal flag (dropped to keep the prototype simple). Filtering one merged knowledge base per reader (rejected: most merged records draw on several files, so a partial reader would lose almost everything or see facts from files they were not given).
- **Revisit if:** this goes beyond a prototype. The "Viewing as" switch stands in for Google sign-in, and the leaver's own routes are not behind a login. Both need real identity (Google sign-in or IAP) before any real data is used.

### 2026-10-13: Successor gets a chat first, the map second, and an MCP server
- **Decision:** The successor's page opens on a Gemini chat grounded in the handover (`POST /ask`, cited records shown as sources). The knowledge map moves to a second tab with two views the reader can switch between: Groups (one labelled island per knowledge type, pills that can't overlap) and Constellation (a live star map: the leaver at the centre, a glowing hub per knowledge type, every item a labelled star in its cluster's nebula, gently drifting). Both animate sparks along the links. A third tab explains that the knowledge lives in Firestore and is served as an MCP server at `/mcp` (open-source `mcp` SDK, mounted in the same Cloud Run service), with setup snippets for Gemini CLI, Claude and Cursor.
- **Why:** The force-directed graph was unreadable and gave the successor nothing to do. A chat answers "what do I do now", and the MCP server lets the knowledge travel into the tools people already use, which is a stronger Gen AI and innovation story.
- **Alternatives considered:** keeping the force layout with better styling (labels still collide); a radial layout with labels on the spokes (tried, looked cluttered); a separate Cloud Run service for MCP (two deploys).
- **Revisit if:** the MCP endpoint needs auth beyond the demo; put it behind Google sign-in or IAP.

### 2026-10-12: Deploy as one Cloud Run container with Firestore and Vertex AI
- **Decision:** One Cloud Run service in `asia-southeast1` serves the built UI at `/` and the API at `/api`. Data lives in Firestore behind the existing `Store` methods (`STORE=firestore`). Gemini is called through Vertex AI as a service account, from the `global` location, because `gemini-3.8-flash` isn't served in `asia-southeast1`. The OAuth client secret is in Secret Manager. Single instance, CPU always on.
- **Why:** One URL for judges and no CORS. One instance with CPU always on is the simplest way to keep background syncs running and the in-memory OAuth state valid, with no task queue.
- **Alternatives considered:** Firebase Hosting for the UI plus Cloud Run for the API (two deploys); Cloud Tasks or Cloud Run Jobs for sync (more moving parts).
- **Revisit if:** we need more than one instance. The OAuth state and sync would then have to move out of process memory.

### 2026-10-10: Demo data lives only in the demo Google account
- **Decision:** The demo persona is Maya Tan, Events & Marketing Coordinator at Kestrel, handing the Summit 2027 to Ben Ong ([../demo/story.md](../demo/story.md)). Her 8 documents and 14 calendar events live only in the demo account's Drive and Calendar. The local fixture copy was deleted; the pipeline reads from Drive by default.
- **Why:** One source of truth, and the demo shows the real connector rather than a folder on disk. The earlier project-manager persona had too many documents and people for a hackathon demo.
- **Alternatives considered:** keeping a local copy alongside Drive (rejected: two copies drift).
- **Revisit if:** the demo account is lost. The seed command can rebuild it from any folder with `_manifest.json` files.

### 2026-10-08: MVP scope for the knowledge-handover agent
- **Decision:** Live Google Drive and Calendar connectors via OAuth; Slack deferred. One synthetic persona (a departing project manager). Typed knowledge records in Firestore (Decisions, Entities, Open threads, Gaps, Answers). Org-wide scope deferred. Questioning is event-driven per ingestion batch. Text interview first, voice later. Python + ADK on Cloud Run.
- **Why:** The Drive connector is low-risk given prior experience, so live data beats a seeded demo. Everything else is cut to fit the Oct 18 deadline.
- **Alternatives considered:** fully seeded corpus with no live connectors (rejected: weaker demo); Slack in the MVP (deferred: non-Google OAuth app, judges can't test it).
- **Revisit if:** the Drive connector isn't working by Oct 11.

### 2026-10-08: Idea chosen: knowledge handover for departing workers
- **Decision:** Build the knowledge-handover agent under the Future of Work & Enterprise Productivity theme, in three stages: passive collection, active questioning, offboarding interview, plus a successor-facing knowledge base. See [../ideas/knowledge-handover.md](../ideas/knowledge-handover.md).
- **Why:** Gen AI is the engine (extraction, gap detection, interviewing, grounded Q&A), the problem is universal with a JAPAC angle, and the interrogation loop is the novelty.
- **Alternatives considered:** none written up; this was the only candidate.
- **Revisit if:** the MVP scope decisions in the idea doc prove infeasible by about Oct 12.

### 2026-09-26: Repo holds both knowledge docs and code
- **Decision:** Keep the markdown knowledge base in `docs/`, and put the prototype code in `app/` once the stack is chosen. `CLAUDE.md` is the entry point for AI tools.
- **Why:** One place for the rules, strategy and code, so AI assistants have full context.
- **Revisit if:** we'd rather keep strategy notes out of the public GitHub repo. The submission requires a public repo, so we might split out a separate code-only repo.
