# Demo story: Maya leaves, and the Summit is in March

> New here? Read the first section and "The four secrets". That's the whole demo. The rest is reference.

## The 30-second version
A company runs a customer conference every March. **Maya**, who has organised it for three years, has quit. **Ben**, who has never organised an event, is taking over. Maya's documents say *what* to do, but almost never *why*. Four of those missing "whys" would each cost Ben dearly if he guessed wrong.

Our app reads Maya's Google Drive and Calendar, finds where the documents go quiet, and asks Maya those questions before she leaves. Ben then gets a map of everything she knew, reasons included.

Maya stays in control throughout. She says who gets what before anything is read, and nobody sees anything until she approves the result. **Karl**, a finance temp, gets only the budget and the task timeline, so the demo can show two people asking the same question and getting different answers.

All names, companies and events are fictional. The demo data lives in Maya's Google account (mayakestreltest@gmail.com): a "Summit 2027" folder in Drive with 8 files, plus 14 calendar events. Everything in it follows this file. Today in the story is **2026-10-09**.

## Words you'll see
| Word | Meaning |
|---|---|
| **Keynote** | The main speech of the day, by a well-known guest speaker. Often the reason guests come. |
| **Breakout talks** | Smaller sessions running alongside each other. The Summit has four. |
| **AV** | Audio-visual: microphones, screens, lights and sound in the room. |
| **Livestream** | Broadcasting the event online for people who can't attend. |
| **Sponsor** | A company that pays for part of the event in return for its logo or branding. |
| **Headcount** | The final number of guests, which the caterer needs to know how much food to make. |
| **Gap** | Our app's word for something the documents should explain but don't. Each gap becomes a question for Maya. |

## The setup
**Kestrel** is a mid-size company in Singapore. Every March it holds a one-day customer conference, the **Kestrel Summit**: about 180 guests, a keynote, four breakout talks, lunch, an evening reception. The next one is **Thursday 2027-03-18**.

**Maya Tan**, Events & Marketing Coordinator, has run the Summit for three years (2024, 2025, 2026). She resigned on 2026-10-05. Last day **2026-11-06**.

**Ben Ong**, an account executive in sales, takes over the Summit from 2026-10-19. He has attended one Summit as a guest and has never organised an event.

## People (six, no more)
| Name | Role | How they appear in the documents |
|---|---|---|
| Maya Tan | Events & Marketing Coordinator. The leaver, and the one answering the app's questions. | Author of every document |
| Ben Ong | Successor. Needs everything explained. | Only in the October handover note and calendar |
| Karl Mendoza | Finance temp helping Farah. Receives part of the handover: the budget and the task timeline, nothing else. | In none of the documents. Maya names him when she says who gets what |
| Jun Wong | Head of Marketing, Maya's boss, owns the Summit budget | Decides things verbally, so the notes just say "Jun agreed", "per Jun" |
| Mr Lim (Lim Boon Keng) | Events manager at **Hotel Marina**, the venue | Venue contact |
| Farah Hassan | Finance business partner | Must approve any budget line over SGD 5,000 |

Suppliers and speakers are named but are not characters: **Lotus Catering** (caterer), **Brightline AV** (AV and livestream), keynote candidates **Dr Lena Koh** (first choice) and **Rajesh Iyer** (backup). The sponsor is never named: "sponsor (TBC)".

## Places and things
- **Hotel Marina**: the chosen venue, Grand Ballroom, 200 capacity, SGD 48,000 package.
- **Hotel Orchid**: the other venue considered, 220 capacity, SGD 41,500 package, scored higher on the comparison sheet. Cheaper and bigger, yet not chosen.
- **Summit 2026** (last March): 172 guests, 4.4/5 feedback. Lessons noted only as "see 2026 debrief" with no debrief document in the Drive.
- Budget 2027: **SGD 95,000** total.

## What has happened, and what's next
| Date | What |
|---|---|
| 2026-08-26 | Maya visits Hotel Orchid |
| 2026-08-28 | Maya's venue comparison sheet: **Orchid wins** on score and price |
| 2026-09-04 | Maya visits Hotel Marina, then meets Jun. Notes: "Marina. Jun agreed." The losing hotel is picked, with no reason written. |
| 2026-09-20 | Summit plan and month-by-month task timeline written |
| 2026-09-29 | Budget review with Farah. The SGD 14,000 AV and livestream line goes to her and is **still not approved** |
| 2026-10-02 | Meeting with Jun: Maya is leaving, Ben takes over, keynote still unconfirmed, AV budget still with Farah, Maya to "sort out the sponsor conversation" |
| 2026-10-05 | Maya resigns |
| 2026-10-08 | Maya drafts a handover note. Its "Things only I know" section is four headings that each say "TODO" |
| **2026-10-09** | **Today in the story** |
| 2026-10-14 | Call with the sponsor |
| 2026-10-21, 10-28 | Handover sessions with Ben |
| **2026-11-06** | **Maya's last day.** Ben is on his own from here |
| 2026-11-30 | Keynote must be confirmed in writing |
| 2026-12-08 | Invitations go out |
| 2027-03-04 | Catering headcount to Mr Lim |
| **2027-03-18** | **The Summit** |

## Who gets what (the security part of the demo)
Added on 2026-11-25 after the mentor's feedback. Design and reasons: [../decisions/log.md](../decisions/log.md).

**What Maya says** when the app asks who the handover is for:

> "Ben Ong takes over the Summit, so he gets everything in the Summit 2027 folder and my calendar. Karl Mendoza, a finance temp helping Farah, only needs the budget and the task timeline."

Gemini turns that into a table of files and people. Maya checks it and accepts. Only then are the files opened.

| Person | Gets | Same question, different answer |
|---|---|---|
| Ben Ong | All 8 files in the Summit 2027 folder, and the calendar | "Why did we pick Hotel Marina?" gets the full reason, in Maya's words |
| Karl Mendoza | The budget and the task timeline | The same question gets "that is not in what was shared with you". "What is the AV budget?" gets SGD 14,000, waiting on Farah |

**Personal items.** Maya's calendar also holds two private events. Gemini flags them as personal and they are held back from everyone unless Maya chooses to share them:

| Date | Event |
|---|---|
| 2026-09-11 | Interview: Northwind Events, final round ("Do not mention to Jun") |
| 2026-10-16 | Dentist: wisdom tooth follow-up |

So when Ben asks "Why is Maya leaving?", the app has nothing to tell him.

## The four secrets (the planted gaps)
Only Maya knows these. The documents give the instruction but never the reason, and without the reason Ben would make an expensive mistake. They are used to check the extraction and to script the demo, so **the documents must never say them**.

| # | What the documents say | What Ben might wrongly do | What only Maya knows |
|---|---|---|---|
| 1 | Marina was picked even though Orchid scored higher and is cheaper. Only "Marina. Jun agreed." | Switch to Orchid to save SGD 6,500 | Orchid **double-booked** the Summit in 2025 and the team found out ten days before the event; Jun said "never again" in a corridor. |
| 2 | "Do not send invitations until the keynote speaker is confirmed in writing", stated flatly | Send invitations early to get more sign-ups | In 2025 invitations went out first, the keynote **cancelled**, and about **forty guests withdrew**. |
| 3 | "AV and livestream: SGD 14,000, TBC, waiting on Farah" and "sort out the sponsor conversation" | Keep chasing Farah, who will never say yes on her own | Farah will approve the livestream **only if a sponsor covers it**. Maya is mid-conversation with a sponsor who is interested. |
| 4 | Contacts sheet: Mr Lim, "call, don't email" | Email him like anyone else | He **doesn't read email**. In 2026 the catering headcount email sat unread for a week and the deadline was nearly missed. |

## The facts the documents state
What is actually in Maya's Drive and Calendar:
- **Summit 2027 plan (2026-09-20, updated 2026-10-02):** date, Hotel Marina Grand Ballroom, agenda outline, target 180 guests, budget SGD 95k, team: Maya (lead), Jun (sponsor), and "AV company and caterer as in 2026".
- **Venue comparison (2026-08-28):** Marina vs Orchid on price, capacity, location, AV, catering, parking. Orchid wins on total score and price. The plan picks Marina. The sheet's notes column says only "Marina confirmed with Mr Lim 2026-09-04".
- **Budget (updated 2026-10-06):** lines for venue, catering, AV, livestream, speaker fees, printing, gifts, contingency. "AV and livestream: SGD 14,000, **TBC, waiting on Farah**". Farah has had it since 2026-09-29.
- **Task timeline (2026-09-20):** month by month from October to March. Includes the rule "**Do not send invitations until the keynote speaker is confirmed in writing**", stated flatly. Keynote confirmation target: 2026-11-30. Invitations: 2026-12-08. Catering headcount to Mr Lim: 2027-03-04.
- **Contacts (updated 2026-10-01):** Mr Lim at Hotel Marina with the note "**call, don't email**"; the caterer; the AV company; two speakers; Farah; Jun.
- **Meeting notes with Jun, 2026-09-04:** venue decision recorded as "Marina. Jun agreed." and nothing more. Other items: budget to Farah, keynote shortlist.
- **Meeting notes with Jun, 2026-10-02:** Maya's resignation, Ben to take over, Jun wants a "proper handover doc", keynote still unconfirmed, AV budget still with Farah, Maya to "sort out the sponsor conversation before she goes".
- **Handover note for Ben (draft, 2026-10-08):** what the Summit is, the key dates, who's who in one line each, open items (keynote, AV budget, sponsor), and a section "**Things only I know**" with four headings and "TODO" under each: "Venue", "Invitations timing", "Farah and the AV line", "Working with Mr Lim".
- **Calendar (2026-07 to 2026-11, about 12 events):** weekly marketing sync (a few instances), venue walkthrough at Hotel Marina 2026-09-04, venue walkthrough at Hotel Orchid 2026-08-26, budget review with Farah 2026-09-29, call with "sponsor (TBC)" 2026-10-14, handover sessions with Ben 2026-10-21 and 2026-10-28, Maya's last day 2026-11-06.

## Maya's answers (for testing and the demo video)
The app raises about 12 questions. Gemini words them differently on each sync, so match them by topic. Use these answers so everyone tests and films the same story. They're short enough to say aloud in the voice interview.

The four secrets come from this file. The rest were invented for the demo (marked *demo*) and become part of the story from now on.

| The question is about… | Maya's answer |
|---|---|
| **Hotel Marina over Orchid** (secret 1) | "Orchid double-booked our Summit in 2025 and we only found out ten days before the event. Jun said never again. Marina costs more, but it's never let us down, so don't switch back to save money." |
| **Why invitations wait for the keynote** (secret 2) | "In 2025 we sent invitations before the keynote was confirmed. The keynote cancelled and about forty guests withdrew. So never send invitations until the speaker confirms in writing." |
| **The SGD 14,000 Brightline AV and livestream quote with Farah** (secret 3) | "I sent Farah the Brightline quote on September 29th and it's still waiting on her. Farah will only approve the livestream part if a sponsor pays for it. I'm talking to an interested sponsor, and the call is on October 14th. If they say yes, tell Farah and she'll approve the full 14,000. If they say no, cut the livestream and keep the stage AV, which is about 6,000. Ben should ask Brightline for an AV-only quote now so Farah has both numbers." *(fallback plan: demo)* |
| **The sponsor and the 14 Oct call** (secret 3) | "It's a regional fintech company. The contact is in Jun's email thread called Summit livestream sponsor. I'll forward Ben the invite for the 14th, and the pitch deck is in the Summit 2027 folder. We're asking for 8,000 to cover the livestream." *(demo)* |
| **Mr Lim, call vs email** (secret 4) | "Mr Lim doesn't read email. In 2026 our catering headcount email sat unread for a week and we nearly missed the deadline. Always call him. His mobile is in the contacts sheet." |
| **Keynote: Lena Koh and Rajesh Iyer** | "Dr Lena Koh is our first choice and has said yes verbally. Her fee and travel are within the approved speaker budget. Rajesh Iyer is the backup. Ben needs Lena's written confirmation by November 30th." *(demo)* |
| **Not telling suppliers until they've met Ben** | "Suppliers like Mr Lim and Brightline work on relationships. If they hear I'm leaving before meeting Ben, they get nervous and start renegotiating. Introduce Ben in person first, then tell them." *(demo)* |
| **Handover doc: due 30 Oct or earlier?** | "Ben gets a working draft before our first session on October 21st. We cover the plan and budget on the 21st and suppliers on the 28th, then I finalise it by the 30th." *(demo)* |
| **The empty "Venue" and "Invitations timing" sections** | "Venue was going to explain the Orchid double-booking and why we stay with Marina. Invitations timing was going to explain the 2025 keynote cancellation. Both are in my answers now." |
| **Why Jun rejected the 2026 tote bag** | "Jun felt the 2026 tote looked cheap in the photos and guests left lots behind. He wants a smaller, better-quality gift this year, within the same gifts budget." *(demo)* |
| **Tasks due after Maya leaves** (such as breakout speakers) | "Ben owns everything after November 6th, and Jun is his escalation. Breakout topics are agreed and two speakers are shortlisted in the speakers tab of the timeline sheet. Ben invites the other two and gets all four confirmed by November 20th." *(demo)* |
| **Brightline's 2026 crew lead** | "Daniel Chua. Ask for him by name when booking. His email is on the 2026 Brightline invoice in the Drive folder." *(demo)* |

To show the follow-ups working in the interview, answer the first question vaguely ("I'm not sure, it was just how it was done"). Ari asks a sharper question, then give the real answer.

## Tone
Maya writes clearly and briefly. Sheets are tidy. Meeting notes are bullet points with the odd loose end. The handover note is obviously unfinished.
