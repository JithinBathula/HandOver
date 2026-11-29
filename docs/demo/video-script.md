# Demo video: script and shot plan

> **Revision 3 (2026-11-28), for the finale.** Target length **3:40**; the rule is 3 to 4 minutes
> ([finale-guide.md](../hackathon/finale-guide.md)). Screen only, no talking heads. The narrator is a Gemini TTS
> voice and Ari speaks with the app's own Gemini TTS voice. No music. The story is [story.md](story.md).
> Status: **cut built, 3:50** (`handover-demo-v3.mp4`), awaiting review. Build scripts: [video/](video/). Revisions 1 and 2 (the prototype-round video) are in git history.

## What changed from revision 2
The app now starts with Maya saying who gets what, and ends with her approving the release. The video follows that
flow and adds a second recipient, Karl, to answer the mentors' two points: **security** (each person gets only what
they are allowed) and **scale**. To pay for the new scenes, the product intro, the map and the MCP scene are shorter,
and the montage of the other three secrets is cut.

## The idea in one line
Follow one secret (Hotel Marina vs Hotel Orchid) from the sheet that hides it, to Ben getting the answer with its
source, and to Karl asking the same question and getting nothing.

## Running order
| # | Time | Scene | Seconds | Criterion it serves |
|---|---|---|---|---|
| 1 | 0:00 | The problem | 25 | Problem and impact |
| 2 | 0:25 | Meet Handover | 8 | Problem and impact |
| 3 | 0:33 | Maya says who gets what | 30 | Technical merit, security |
| 4 | 1:03 | The questions, and Ari | 37 | GenAI, innovation |
| 5 | 1:40 | Final check and release | 26 | Security, UX |
| 6 | 2:06 | Ben asks | 30 | GenAI, UX |
| 7 | 2:36 | Karl asks the same | 20 | Security |
| 8 | 2:56 | The map, and MCP | 15 | Innovation |
| 9 | 3:11 | Architecture and scale | 24 | Technical merit, scale |
| 10 | 3:35 | Close | 6 | |

The built cut runs 3:50; the times above are the plan, and the real ones are a few seconds later. Narration is about 430 words, plus Ari's spoken lines.

## Scene 1 · The problem (0:00–0:25)
**On screen.** As in revision 2: the card *Every company has a Maya.*, the two person chips, the venue sheet with
the Orchid and Marina rows, the pill **No reason given**, then the card *Documents keep the what. The why leaves with
the person.*

> Every company has a Maya. She has run the customer conference for three years. In three weeks she leaves, and Ben takes over.
> For next year's summit, her sheet says Hotel Orchid is cheaper, bigger, and scored higher. She booked Hotel Marina anyway, and never wrote down why.
> Ben would switch to Orchid. He'd be wrong. Documents keep the what. The why leaves with the person.

## Scene 2 · Meet Handover (0:25–0:33)
**On screen.** The landing page, slow drift. The cursor clicks *I'm handing over*.

> Handover captures the why before someone leaves, and gives each person who comes next only the part meant for them.

## Scene 3 · Maya says who gets what (0:33–1:03)
**Section card** `01 · Maya` *Three weeks before she leaves.*

**A.** *Who is this handover for?* Maya's sentence types in: Ben gets everything in the Summit folder and the
calendar; Karl, a finance temp, only the budget and the task timeline. Click *Draft the list*. Badge
*Gemini · drafts the sharing plan*.
> Maya starts in her own words: Ben takes over, so he gets everything. Karl, a finance temp, needs only the budget and the timeline.

**B.** *Check the list.* The table with Ben's and Karl's columns. Pills **Ben · 9 of 9** and **Karl · 2 of 9**.
Spotlight the footer line *Nothing is opened until you accept the list.*
> Gemini turns that into a list of who gets which file. Maya checks it, and accepts.

**C.** *Reading your 9 files.* The files tick one by one. Then the three-agent card, under the same narration:
**Extract** 111 raw items → **Connect** 36 things worth knowing → **Find gaps** 10 questions. Badge *Gemini · 3 agents*.
> Only then does Gemini read her nine files. It uses three agents. One pulls out decisions, rules, people and open tasks. One links them across documents. One finds the gaps her documents never explain.

## Scene 4 · The questions, and Ari (1:03–1:40)
**A.** The Marina question, with *Why it matters* open and the source chip. Hold.
> Ten questions only Maya can answer. Each one shows why it matters, and the documents that raised it.

**B.** Switch to *Talk with Ari*. Ari asks the venue question out loud (real Gemini TTS). Badge *Gemini TTS · Ari's voice*.
> Or she can talk it through with Ari, Handover's AI interviewer.

**C.** She types *"Honestly, that's just how it was done."* Badge *Gemini · judges the answer*. Ari pushes back out loud.
> She gives a vague answer. Ari doesn't accept it.

**D.** The real answer: Orchid double-booked the 2025 Summit, and Jun said never again. Ari accepts it.
> It pushes back until a successor could act on the answer.

Each thing Ari says is cut to its first sentence, to keep the scene short.

## Scene 5 · Final check and release (1:40–2:06)
**A.** The last question with *Submit handover →*. Click. *Checking your answers.* Badge *Gemini · final review*.
Trimmed to about two seconds.
> When she submits, Gemini checks every answer against the documents, and asks again if something essential is missing.

**B.** *Check and release.* The two cards: Ben **Everything**, Karl **Part only · 2 of 9 files, and nothing from the
other 7**. Then the *Held back from everyone* card: her job interview and a dentist appointment, tagged *Personal ·
flagged by Gemini*.
> Then she sees exactly what each person will get. Two personal items from her calendar are held back from everyone.

**C.** Click *Approve and release →*. The released screen animates in: *Handover released.*
> Nothing is shared until she approves.

## Scene 6 · Ben asks (2:06–2:36)
**Section card** `02 · Ben` *His first week. Maya has left.*

**A.** Ben's dashboard, full page, two seconds. Then *Ask*.
> Ben's first week. Maya is gone.
> His workspace opens on what she left behind. Nine documents, thirty-four things worth knowing, and no open questions.
> What she was doing, what comes next, and the notes she left for him.

Each part of the dashboard lights up with a pill as the narrator names it, as in the prototype-round video.

**B.** He asks *Why did we pick Hotel Marina over Hotel Orchid?* The answer streams. Badge *Gemini · grounded
answer*. Open the source: **Why · in Maya's words**, and the line in the Drive file.
> He asks the question he would have got wrong. Gemini answers only from Maya's files and what she said: Orchid double-booked them in 2025.
> Every claim carries its source. Nothing invented.

## Scene 7 · Karl asks the same (2:36–2:56)
**Section card** `03 · Karl` *Finance temp. Budget and timeline only.*

**On screen.** Karl's *Ask* page, the same question. The answer: it is not in what was shared with him. Then the two
answers stacked, Ben's above Karl's, and the gate below them: Question → **Access check through code** → Gemini
sees only that person's share.
> Karl asks the same question. He gets no story, because the venue files were never his.
> Same question, two different answers. An access check in code decides what Gemini gets to read, so it cannot leak what it never saw.

## Scene 8 · The map, and MCP
**On screen.** Ben's knowledge map, hover Hotel Marina (5 s). Then the app's *Use in your AI tools* page for three
seconds (live server address shown, key hidden). Then one terminal in the style of the prototype-round video:
Gemini CLI with Ben's key, the question *what's still open on the Summit and who owns it?* types in, three tool calls
(`list_handovers`, `open_work`, `ask_handover`) spin and tick inside a highlighted box with the pill **MCP server ·
same Cloud Run service**, and the list of open work streams in. Badge *Gemini CLI · over MCP*. The terminal is a drawn
card, not a screen recording.
> Ben can also see everything as one map.
> And it isn't locked in our app. It is an MCP server too, so Gemini CLI, Claude or Cursor can answer from it, each with its own key.

## Scene 9 · Architecture and numbers
**On screen.** The three-lane diagram from the prototype-round video, building box by box, updated for the new flow:
*When Maya connects* (now with **Draft who gets what**), *Maya with Ari* (ending in **Maya approves**), and *Ben and
Karl, after* (with **Access check through code** between Firestore and the grounded answer). Badge *Gemini + Gemini
TTS · every ✦ step*. Footer: Cloud Run · Firestore · Gemini on Vertex AI · Secret Manager · Drive & Calendar APIs.
Then the numbers count up: 9 documents → 34 things worth knowing → 10 questions only Maya could answer → 2 people,
each with only their share. Under them, on screen only: *One leaver or a thousand: each handover is its own set of
records.*
> Under the hood, Gemini does the work at every step. It drafts the sharing list, reads Maya's files, and finds the gaps. With Ari, it speaks and judges every answer. For Ben and Karl, an access check in code comes first, then Gemini answers.
> Nine documents. Thirty-four things worth knowing. Ten questions only Maya could answer. Two people, each with only their share.

## Scene 10 · Close
Wordmark, *The why stays.*, URL, repo, and the row of pills (theme, Built on Google Cloud, stack, Team STUDS).
> Handover. The why stays.

---

## Style guide for the edit
- **Frame.** Wide shots: the browser in a rounded frame with a soft shadow on a solid background. Clicks: cut to a 2x zoom, full bleed. Never show the browser chrome.
- **Cursor.** Large, smooth, with a ripple on click, drawn in the edit.
- **Pills.** One to three words, rounded, same font as the app. Slide in 8px, 200 ms after the element appears. Never more than two on screen.
- **Gemini badge.** Fixed top right. A sparkle plus the job name. It is on screen for every model call and nowhere else. This is how the 30-point GenAI criterion gets counted.
- **Section cards.** 1.2 s, big type on a plain background, number and name.
- **Narrator.** A Gemini TTS voice, calm, present tense, no hype words. Different from Ari's voice.
- **Ari.** Use the real Gemini TTS audio from the recording. Captions on, always: judges may watch muted.
- **Waits.** Show every spinner for about one second, then cut. Honest, but no dead air.
- **Music.** None.
- **Typing.** Real, sped to 1.5x.
- **Export.** Capture at 2x on a 1440×900 window, deliver 1920×1080 at 30 fps.

## How it is built
Everything is scripted, with no hand editing: a script drives Chrome through the local app with Maya's real data and
saves the frames; the cards, pills, badges, captions and zooms are drawn in code; the narrator and Ari are Gemini TTS;
ffmpeg joins it. To rebuild: `narrate.py` (voice), `pace.py` (shortens the narrator's pauses and speeds him up about 6%; the picture under each line is sped up to match), then `s3`–`s6.mjs` and `cards.mjs` (film), then `compose.py` (join), run against a private copy of the demo data. Screens that need an earlier step of the handover are put back to that step in the browser only, so
no on-screen text is invented.
