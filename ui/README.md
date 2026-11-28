# Handover UI

A demo front end for the API in `../app`. React + Vite, one page, two personas:

- **Landing:** choose whether you are handing over or onboarding.
- **Maya (leaving):** decide which recipients get which Drive files, approve the plan before they are read, answer questions in writing or through an AI-led interview, then review and release each recipient's share.
- **Recipients (taking over):** each person stays locked out until Maya releases the handover and sees only their assigned files, knowledge, answers, and assistant. Their workspace includes an overview, evidence-backed assistant, knowledge map, and MCP connection.

Interview progress is persistent, and the same restart control clears both modes. The light/dark mode toggle is available throughout the app, and Ari uses the hand-and-folder mascot in the interview.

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
src/App.tsx          header, persona switch, sync, data loading
src/Successor.tsx    one recipient's page, built only from the share the server returns; the "Viewing as" demo switch
src/Graph.tsx        the force graph (react-force-graph-2d)
src/LeaverView.tsx   questions and answers
src/Plan.tsx         the leaver's first step: say who gets what, check Gemini's table, accept
src/Review.tsx       the leaver's last step: what each person gets, what is held back, release
src/VideoInterview.tsx  narrated timeline, animated avatar, voice recording, and adaptive follow-ups
src/api.ts           the API calls
src/theme.ts         colours per type
src/styles.css
```
