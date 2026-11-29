# Handover UI

A demo front end for the API in `../app`. React + Vite, one page, two sides:

- **Landing:** a short intro to the story, then choose whether you are handing over or taking over.
- **Maya (leaving):** three steps. *Who gets what*: she says who the handover is for, checks Gemini's table of files and people, and accepts. *Questions*: she answers in writing, or talks with Ari, a speaking interviewer that accepts microphone or typed answers and asks a follow-up when an answer is not enough. *Release*: she sees what each person will get, holds back anything she wants, and approves.
- **Ben and the other recipients (taking over):** locked until Maya releases. Then each person gets a home page, a chat that answers from their share only, a knowledge map, and the MCP setup for their own AI tools. The "Viewing as" switch shows another recipient's share.

Answers and interview progress are saved as you go. "Restart handover" clears both and reopens the plan.

## Run
```bash
# terminal 1: the API
cd app && uv run uvicorn handover.api:app --port 8080

# terminal 2: the UI
cd ui && npm install && npm run dev
open http://localhost:5173
```

In dev, `/api/*` is proxied to the API, so no CORS setup is needed. For a built UI served elsewhere, set `VITE_API_URL` to the API's URL at build time.

URL switches for demos: `?as=leaver` opens Maya's view, `?as=successor&viewer=<recipient id>` opens that person's share, `?node=<knowledge id>` opens the graph on that node.

## Files
```
src/App.tsx             which screen is showing, sync, data loading
src/Landing.tsx         the home page: hand over or take over
src/Intro.tsx           the slide story before Maya's side
src/BenIntro.tsx        the slide bridge from Maya's side to Ben's
src/Slides.tsx          the full-screen slide deck both intros use
src/Shell.tsx           the page frame: sidebar, header, content
src/LeaverView.tsx      the leaver's workspace: plan, questions, release
src/Plan.tsx            the leaver's first step: say who gets what, check Gemini's table, accept
src/VideoInterview.tsx  the spoken interview: narrated timeline, avatar, voice recording, follow-ups
src/Memory.tsx          demo help: what Maya remembers about a question
src/Review.tsx          the leaver's last step: what each person gets, what is held back, release
src/Successor.tsx       one recipient's workspace, built only from the share the server returns; the "Viewing as" switch
src/Ask.tsx             the recipient's chat, with sources and follow-up questions
src/Graph.tsx           the knowledge map, grouped by type
src/Constellation.tsx   the same map as a force graph (react-force-graph-2d)
src/Connect.tsx         the MCP setup page: "Use in your AI tools"
src/WhosWho.tsx         the panel that explains the demo story's people, places and dates
src/story.ts            the demo story's cast and starter questions
src/api.ts              the API calls
src/types.ts            the shapes the API returns
src/theme.ts            colours per type
src/styles.css
```
