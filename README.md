# Handover

**When a teammate leaves, their documents say what they did, almost never why. Handover reads a departing employee's Google Drive and Calendar, finds where the documents go quiet, interviews them for the missing reasons before their last day, and leaves a knowledge base their successor can ask, browse, or plug into any AI tool.**

Entry for the [Google Cloud AI Builder Cup 2026](https://aibuildercup.com), theme **Future of Work & Enterprise Productivity**.

| | |
|---|---|
| **Live app** | https://handover-239830814657.asia-southeast1.run.app |
| **Demo video** | https://www.youtube.com/watch?v=F4zcEcc87JI |
| **Team** | Team STUDS: Jithin Bathula, Priyanshi Saraogi, Sahitya Pettugani |

![The successor's chat: a question about a past decision, answered from the handover with the reason the leaver gave in person, and the two records it drew on shown as sources](docs/deck/screenshots/08-ben-asks.png)

## The problem

Handover documents are written in the last week by someone who is already leaving. They list tasks, not reasons: why a supplier was chosen, which rule exists because of a past failure, who really decides, what is half-finished. The successor re-learns those lessons the expensive way. One survey put the share of institutional knowledge that is unique to the person in the role, and shared with nobody, at [42%](https://www.hrdive.com/news/inefficient-knowledge-sharing-costs-large-us-businesses-47m-a-year/527892/).

## What it does

1. **The leaver decides who gets what.** Before anything is read, the leaver says in their own words who the handover is for and what each person gets. Gemini turns that into a table of files and people from the file names alone; the leaver corrects it and accepts. A file that is not in the table is never opened.
2. **Reads the work footprint.** With the leaver's consent (Google OAuth, read-only), Gemini extracts typed knowledge from the approved Drive documents and the calendar: decisions, rules, unfinished work, background, lessons, each with a verbatim quote as evidence.
3. **Finds the gaps.** A second pass merges the extractions into one record per real thing, links them, spots contradictions, and raises a question for every decision or rule whose reason is written nowhere.
4. **Interviews the leaver.** In writing, or in a spoken interview with "Ari", an AI interviewer who narrates the context, asks each question, judges the spoken answer, and asks a sharper follow-up when a successor could not act on it. A final review signs the handover off.
5. **The leaver releases it.** Items about the leaver's private life are flagged by Gemini and held back. The leaver reviews once, can hold back anything else, and approves. Until then nobody else sees anything.
6. **Serves each recipient their share.** A chat that answers only from what that person was given and cites sources, a knowledge map, and an MCP server so the same knowledge works inside Gemini CLI, Claude or Cursor.

The live app ships with a sample workspace: a fictional events coordinator handing over to a colleague, built from nine synthetic documents and a calendar. Every name in it is invented.

## Who sees what

Enterprise knowledge is only useful if it is safe to share, so access is decided by a person and enforced by plain code.

| Principle | How |
|---|---|
| **Gemini proposes, the leaver approves** | Gemini drafts the who-gets-what table and flags personal items. Neither has any effect until the leaver accepts. |
| **Code enforces, with no AI** | One function, `access.share_for()`, is the only way a recipient reads anything. Nothing before release; only records whose evidence comes from files that person was given; nothing held back. |
| **Filtered before the prompt** | The chat sends Gemini only the reader's share, so a record they may not see cannot leak through a clever question. |
| **Separate knowledge for a partial share** | Someone given two of nine files gets knowledge merged from those two files alone, not a filtered copy of everyone's. |
| **Scoped tools** | Each recipient has their own MCP access key. Without one the server lists nothing. |

In the demo, Ben (the successor) and Karl (a finance temp given only the budget and the timeline) ask the same question and get different answers. Sign-in is the part the prototype leaves out: the "Viewing as" switch stands in for Google sign-in.

| | |
|---|---|
| ![The leaver's questions, each raised by Gemini from a gap in the documents, answered in writing or by talking with Ari](docs/deck/screenshots/04-question.png) | ![Check and release: what each person will get, the personal items Gemini held back, and the approve button](docs/deck/screenshots/05-check-and-release.png) |
| ![The successor's overview: readiness, documents, knowledge and upcoming work](docs/deck/screenshots/07-ben-dashboard.png) | ![The knowledge map, grouped by type, with the items the leaver explained in person ticked](docs/deck/screenshots/10-knowledge-map.png) |

Screenshots are taken from the live app. The full walkthrough, in order, is in [docs/deck/screenshots](docs/deck/screenshots).

## How Gemini is used

Every call is tied to something the user sees.

| Step | Gemini does | Technique |
|---|---|---|
| Extract | Typed knowledge and gaps from one document, with quotes | Structured output, one call per document |
| Consolidate | Merge across documents, add typed links, flag contradictions | Structured output |
| Audit gaps | Drop answered gaps, merge duplicates, ask "why?" for every unexplained decision, rank | Structured output |
| Interview | Plan a chronological conversation, speak it, transcribe and judge the spoken answer, write follow-ups | Text-to-speech, audio input, structured output |
| Final review | Check all answers against the knowledge base; at most two rounds of follow-ups | Structured output |
| Plan the sharing | Turn the leaver's words into a table of files and people, from file names only; ask when unclear | Structured output |
| Flag personal items | Mark items and answers about the leaver's private life, so they start held back | Structured output, in the extract and review calls |
| Answer each recipient | Grounded answer from that person's share only, cited ids validated server-side | Streaming, grounding on the store |

Models: `gemini-4-hydrogen` and `gemini-3.8-flash-tts`, called through Vertex AI with a service account. The deployed app holds no API key.

## Architecture

![How Handover works: read the leaver's work, find the gaps, ask them why in a voice interview, hand it to the successor as a chat, a map and MCP tools. Runs on Cloud Run, Vertex AI, Firestore and Secret Manager](docs/architecture.svg)

| Service | Role |
|---|---|
| **Cloud Run** | UI, API and MCP server in one service, deployed with one command |
| **Vertex AI** | Gemini 4 Hydrogen and Gemini 3.8 Flash TTS, authenticated as the service account |
| **Firestore** | Documents, the evidence and merged knowledge layers, gaps, answers, interview and handover state |
| **Secret Manager** | The OAuth client secret |
| **Cloud Build, Drive API, Calendar API** | Container build; the leaver's work footprint |

Two storage layers keep every merged fact traceable to a quote: raw per-document extractions are never edited, and the merged layer everything reads is rebuilt from them. Details: [docs/tech/knowledge-model.md](docs/tech/knowledge-model.md).

## Differentiators and Future Improvements

**What is different:** existing tools summarise or search documents. Handover starts from what the documents *should* say but do not, and takes those questions to the one person who can answer them before they are gone.

**Beyond the prototype:** more sources (Slack, Gmail, Jira) each need one reader function; the store is already per leaver, so org-wide is a query across them; Vertex AI Vector Search when a knowledge base outgrows one context window; Google sign-in or IAP as the source of identity (the prototype names the reader in the URL, and only the MCP endpoint checks a key); inheriting Google Drive's own sharing as the starting point for the plan.

## Run and deploy

```bash
cd app && uv sync --extra dev && cp .env.example .env    # GEMINI_API_KEY, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
uv run uvicorn handover.api:app --port 8080 --reload     # API
cd ../ui && npm install && npm run dev                    # UI at http://localhost:5173
cd ../app && uv run pytest                                # tests
./deploy.sh                                               # from the repo root: Cloud Build, then Cloud Run
```

Every API route, CLI command and the one-time Cloud project setup: [app/README.md](app/README.md). Front end: [ui/README.md](ui/README.md). MCP from Claude Code: `claude mcp add --transport http handover <live url>/mcp`.

No secrets are committed: the OAuth secret lives in Secret Manager, local keys in a gitignored `.env`. All demo data is synthetic and every person and company in it is fictional.

## Licence

[MIT](LICENSE).
