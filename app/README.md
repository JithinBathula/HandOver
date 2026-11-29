# Handover app

Built in stages. Each stage is small enough to read in one sitting.

| Stage | What it does | Status |
|---|---|---|
| 1. Extract | Read the leaver's documents. Gemini pulls out knowledge items and gaps. Save them. | built; tested on the demo Drive |
| 2. Ask | Turn gaps into questions for the leaver, in writing or in a spoken interview; check each answer and save it | built |
| 3. Answer | Each recipient asks questions; Gemini answers from that person's share only and cites its sources | built |
| 4. Connect | Google Drive and Calendar via OAuth instead of a local folder | built: `connect`, `seed-google`, `ingest --from google` |
| 5. Deploy | Firestore + Cloud Run, UI and API in one container | built: `./deploy.sh` |
| 6. Share | The leaver decides who gets what before anything is read, and releases the result. Each recipient sees only their share. | built; see below |

## Stage 1: three agents

```
Drive + Calendar ──> documents ──> [1 extractor] ──> raw items, raw gaps ──> [2 consolidator] ──> knowledge (merged, linked)
                                   one call per doc                          one call per type + one linking call
                                                                                       │
                                                        raw gaps + knowledge ──> [3 gap auditor] ──> gaps (merged, ranked)
```

1. **Extractor** reads one document and pulls out knowledge items (decision, unfinished, rule, background, lesson) and gaps, each with a verbatim quote. Never sees other documents.
2. **Consolidator** merges the raw items of each type into one item per real thing, keeping every raw item as a source. Then one call over all merged items adds typed links (decided_by, owned_by, about, blocks, follows, supersedes) and raises a gap for any contradiction.
3. **Gap auditor** takes the raw gaps plus the merged knowledge: drops gaps the knowledge answers, merges duplicates, adds a question for every decision or rule with no stated reason, links each gap to the knowledge it is about, and ranks by priority.

Stored in `.data/<name>/`: `documents`, `raw_knowledge`, `raw_gaps` (the evidence layer), `knowledge` and `gaps` (the merged layer everything downstream reads). The written submission is saved in `handover.json`; progress through the conversational flow is saved in `interview.json`. On Maya's nine documents: 108 raw items and 23 raw gaps become 37 knowledge items with 49 links and 13 questions.

## Who sees what

```
leaver's words ──> [Gemini drafts a table from file names] ──> leaver corrects and accepts ──> only those files are read
                                                                                                        │
            recipients see nothing  <── leaver reviews, holds items back, releases <── extract, merge, interview
                                                        │
                              each recipient ──> access.share_for() ──> their share only (chat, pages, MCP)
```

- **The plan** (`plan.py`). The leaver says who the handover is for and what each person gets. Gemini sees the file names, never the contents, and returns a table of files and people, with a question if something is unclear. The leaver can change any cell. A file given to nobody is dropped from the plan and never opened.
- **The rules** (`access.py`). No AI. Nothing is visible before the leaver releases. A recipient sees a record only if every quote behind it comes from a file they were given. A hidden record is visible to nobody.
- **Partial shares.** Most merged records draw on several files. So a recipient who gets only some files has their own knowledge, merged by the sync from those files alone (`consolidate_shares`), stored as `shared-<recipient id>`.
- **Personal items.** The extractor marks items about the leaver's private life as `personal`. They start hidden. The final review does the same for answers. The leaver can share one after all, or hold back anything else, at any time.
- **Identity.** In this prototype the recipient is named in the URL (the UI's "Viewing as" switch) and the leaver's routes are open. A real deployment takes both from Google sign-in. The MCP server does check a per-recipient access key.

Files:
```
src/handover/
  models.py         Leaver, Document, RawKnowledge, RawGap, Knowledge, Gap
  store.py          JSON files under .data/<leaver_id>/ locally, Firestore on Cloud Run (STORE=firestore)
  pipeline.py       sync = read the approved files, extract what changed, consolidate, audit gaps, build partial shares
  plan.py           the sharing plan: Gemini drafts who gets which file, the leaver accepts
  access.py         who may see what: the only way a recipient reads anything
  api.py            the HTTP API (FastAPI); OpenAPI page at /docs
  server.py         what Cloud Run runs: the API under /api, the built UI at /
  cli.py            the same steps by hand: init / connect / sync / ingest / extract / consolidate / show / trace / status
  extract.py        agent 1: per-document extraction into the raw layer
  consolidate.py    agent 2: merge across documents, link, spot contradictions
  audit_gaps.py     agent 3: merge, filter and rank the gaps
  interview.py      chronological interview plan, answer checks, and adaptive follow-up questions
  llm/gemini.py     Gemini structured-output and text-to-speech client
  ingest/text.py    cleans Drive's Markdown export
  sources/google_auth.py   OAuth: consent URL, code exchange, token refresh; token stored per leaver
  sources/google_drive.py  reads the leaver's Drive (Docs, Sheets, Slides) and Calendar
  sources/local.py         reads a local folder, for tests without Google; the calendar formatter lives here too
  sources/seed_google.py   copies a local folder into a test account (only needed to set up a new one)
```

The demo data lives in the Drive of a demo Google account. The story behind it is in [docs/demo/story.md](../docs/demo/story.md).

## Run the API
```bash
cd app
uv sync --extra dev
cp .env.example .env                 # GEMINI_API_KEY, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
uv run uvicorn handover.api:app --port 8080 --reload
open http://localhost:8080/docs
```

| Method and path | Does |
|---|---|
| `POST /leavers` `{name, role, last_day}` | Create the leaver; id is made from the name (`maya-tan`) |
| `GET /leavers`, `GET /leavers/{id}` | Name, role, last day, connected email, counts, sync state |
| `GET /auth/google/start?leaver={id}` | Redirect to Google's consent screen; the callback stores the token |
| `GET /leavers/{id}/plan` | The sharing plan: the leaver's words, the people, and who gets which file |
| `POST /leavers/{id}/plan/draft` `{instruction}` | Gemini turns the leaver's words into the table, from file names only. Nothing is read |
| `POST /leavers/{id}/plan/accept` `{shares}` | The leaver accepts the table (file id to recipient ids). Starts the sync for those files |
| `POST /leavers/{id}/sync` | Read the approved files, extract what changed, consolidate. Refused without an accepted plan. Background; poll `GET /leavers/{id}` for `sync.state` |
| `POST /leavers/{id}/submit` | Snapshot all quiz answers and review them with Gemini. Marks the handover complete if no essential gaps remain; it is still not shared |
| `GET /leavers/{id}/review` | For the leaver before releasing: how many files, items and answers each recipient would get |
| `PUT /leavers/{id}/hidden/{item_id}` `{hidden}` | Hold one record or answer back from everyone, or share one that was held back |
| `POST /leavers/{id}/release` | The leaver approves. Only now can recipients read their share |
| `DELETE /leavers/{id}/handover` | Restart: delete the submission and interview progress, clear answers, remove review-generated follow-ups, and reopen the sharing plan |
| `GET /leavers/{id}/interview` | Read persistent progress through the conversational interview |
| `POST /leavers/{id}/interview/start` | Ask Gemini to arrange the known context and open gaps into a flexible chronological conversation |
| `POST /leavers/{id}/interview/advance` | Move from one narrated chapter to its embedded question or the next chapter |
| `POST /leavers/{id}/interview/answer` | Accept text or base64 audio; Gemini transcribes/evaluates it and asks a focused follow-up when needed |
| `POST /leavers/{id}/interview/speak` | Turn an interview passage into WAV audio with Gemini text-to-speech |
| `GET /leavers/{id}/documents`, `/documents/{doc_id}` | Documents without text; one document with text and Drive link |
| `GET /leavers/{id}/knowledge?type=decision` | The leaver's view: all merged knowledge, most sources first |
| `GET /leavers/{id}/gaps?status=open` | The leaver's view: all merged gaps |
| `PATCH /leavers/{id}/gaps/{gap_id}` `{status, answer}` | Stage 2 writes the leaver's answer |
| `GET /leavers/{id}/shares/{recipient_id}` | Everything one recipient may see: their files, knowledge and the leaver's answers. 403 before release or for anyone else |
| `POST /leavers/{id}/shares/{recipient_id}/ask/stream` `{question, history}` | The recipient's chat. Gemini is given only that share. Streamed: one JSON object per line, text pieces then `{cited_ids, follow_ups}` |
| `POST /leavers/{id}/gaps/{gap_id}/check` `{text, question?, attempts}` | A written answer checked by Gemini like an interview answer: saved if enough, else a follow-up |

Sync only re-extracts documents whose content changed, and only consolidates if something was extracted.

### MCP server
`handover.server:app` (what Cloud Run runs) also serves the knowledge base as an MCP server at `/mcp` (streamable HTTP,
stateless), reading the same store (Firestore on Cloud Run). Tools: `list_handovers`, `ask_handover`,
`search_knowledge`, `get_item`, `open_work`. Try it locally with `uv run uvicorn handover.server:app --port 8080`, then
`claude mcp add --transport http handover http://localhost:8080/mcp` or the snippets on the successor's
"Use in your AI tools" tab. Each recipient has their own access key, sent as `Authorization: Bearer <key>`
(add `--header "Authorization: Bearer <key>"` to the command above). Without a key the server lists nothing; with one
it returns only that person's share.

## The same from the terminal
```bash
uv run handover init                         # Maya Tan by default; --name/--role/--last-day for someone else
uv run handover connect maya-tan             # browser sign-in as the leaver, once
uv run handover plan maya-tan "Ben takes over the Summit. Karl only needs the budget." --accept   # who gets what
uv run handover sync maya-tan                # the whole pipeline, over the files in the accepted plan
uv run handover show maya-tan                # merged knowledge and questions
uv run handover show maya-tan --raw --doc handover-note   # what one document contributed
uv run handover extract maya-tan --force     # re-run agent 1 on everything (after a prompt change), then `consolidate`
```

`ingest maya-tan --path <folder>` reads a local folder instead of Drive, for tests without Google.

`demo-prep maya-tan` puts a workspace in demo mode for visitors who don't know the story: Gemini matches each question to the answer key in `demo.py`, the four secrets stay open with Maya's memories shown next to them, and the rest are answered. Restart keeps this setup. Run it again after a sync, which replaces the questions.

Secrets: `.env` holds the API key and OAuth client; the leaver's Google token is written to `.data/<id>/google-token.json`. Both are gitignored. Testing-mode refresh tokens expire after 7 days, so reconnect before a demo.

Quiz and interview answers are saved incrementally in `gaps`. The video-style interview also keeps its timeline and transcript in `interview`. Submitting creates `handover`; Gemini compares the answers with the merged knowledge and either marks it `complete` or appends focused follow-up questions to `gaps`. Locally these are JSON files under `.data/<id>/`; on Cloud Run they are Firestore documents.

## Deploy (Cloud Run)

```bash
./deploy.sh        # from the repo root: builds the Dockerfile on Cloud Build, deploys the service, prints the URL
```

The live app is `https://handover-239830814657.asia-southeast1.run.app` (project `gen-lang-client-0288239915`,
region `asia-southeast1`). One container: the UI at `/`, the API at `/api` (OpenAPI at `/api/docs`). On Cloud Run it
stores everything in Firestore, calls Gemini through Vertex AI as the `handover-app` service account (no API key;
Gemini is called from the `global` location), and reads the OAuth client secret from Secret Manager.
It runs one instance with CPU always on, because a sync keeps working after its request returns.

One-time setup, already done for the project above:
1. Enable the APIs: run, cloudbuild, artifactregistry, firestore, secretmanager, aiplatform, drive, calendar-json.
2. `gcloud firestore databases create --location=asia-southeast1`
3. Service account `handover-app` with `roles/datastore.user`, `roles/aiplatform.user`, `roles/secretmanager.secretAccessor`.
4. Secret `google-client-secret` holding the OAuth client secret.
5. In Google Auth Platform → Clients, add the redirect URI `https://<service url>/api/auth/google/callback`.

`uv run handover push-firestore maya-tan` copies a local `.data/` workspace (Google token included) into Firestore,
so the deployed app starts with data without re-running Gemini.
