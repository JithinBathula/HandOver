// Scene 3 and the first shot of scene 4: who gets what, check the list, the files are read, the questions appear.
// The handover is put back to its first step in the browser only; the plan, files and questions are Maya's real ones.
import { film, BASE, API, sleep } from "./rec.mjs";
const get = async (p = "") => (await fetch(API + p)).json();
const leaver = await get(), plan = await get("/plan"), gaps = await get("/gaps");
const ids = plan.files.map((f) => f.document_id);
const WORDS = "Ben Ong takes over the Summit, so he gets everything in the Summit 2027 folder and my calendar. Karl Mendoza, a finance temp helping Farah, only needs the budget and the task timeline.";
const HIDE = `.plan-said{display:none!important}.memory-tag,.restart-link,.whos-who,.whos-who-button,.plan-words .composer-bar .btn:not(.primary),.q-bar .btn:not(.primary){display:none!important}`;

await film("s3", async (v) => {
  const { page } = v;
  let stage = "words", acceptedAt = 0;
  const L = "**/api/leavers/maya-tan";
  await page.route(L, (r) => {
    const t = (Date.now() - acceptedAt) / 1000;
    const draft = { ...leaver.handover, status: "draft", released_at: null, rounds: 0, remaining_gap_ids: [], answers: [] };
    let sync = { ...leaver.sync, state: "done", read: [], reading: null, error: null };
    if (stage === "reading") {
      const n = Math.max(0, Math.min(ids.length, Math.floor((t - 0.8) / 1.05)));
      sync = t < 11.2 ? { ...sync, state: "running", step: n ? "extracting" : "reading the approved files", read: ids.slice(0, n) } : sync;
    }
    r.fulfill({ json: { ...leaver, handover: draft, sync } });
  });
  await page.route(L + "/plan", (r) => r.fulfill({ json: stage === "words" ? { ...plan, instruction: "", accepted_at: null } : stage === "check" ? { ...plan, accepted_at: null } : plan }));
  await page.route(L + "/plan/draft", async (r) => { await sleep(2200); stage = "check"; r.fulfill({ json: { ...plan, accepted_at: null } }); });
  await page.route(L + "/plan/accept", (r) => { stage = "reading"; acceptedAt = Date.now(); r.fulfill({ status: 202, json: plan }); });
  // All ten first-round questions open, the venue question first
  const open = gaps.filter((g) => !g.id.startsWith("g-review-")).map((g) => ({ ...g, status: "open", answer: null, demo_answer: null, demo_hint: null, priority: /Marina/.test(g.question) && /Orchid/.test(g.question) ? 6 : g.priority }));
  await page.route(L + "/gaps", (r) => r.fulfill({ json: open }));

  await page.goto(BASE + "/?as=leaver");
  await page.addStyleTag({ content: HIDE });
  await page.waitForSelector(".plan-words textarea");
  await sleep(600);

  // A. her own words
  v.resume();
  await sleep(500);
  const a = await v.say("s3a", { wait: false });
  await v.point(".plan-words textarea", 600);
  await v.type(".plan-words textarea", WORDS, 16);
  await sleep(1300);
  await v.click("text=Draft the list");
  await v.badge("Gemini · drafts the sharing plan");
  await a.done;
  await page.waitForSelector(".plan-table");
  await page.addStyleTag({ content: HIDE });

  // B. check the list
  await sleep(300);
  const b = await v.say("s3b", { wait: false });
  await sleep(1300);
  await v.badge(null);
  await v.spot(".plan-table thead th:nth-child(2)", { soft: true, pad: 0 });
  await sleep(700);
  await v.spot(".plan-table thead th:nth-child(3)", { soft: true, pad: 0 });
  await sleep(1500);
  await v.spot(".plan-foot > span", { soft: true, pad: 6 });
  await sleep(1300);
  await v.clear();
  await b.done;
  await v.click(".plan-foot .btn.primary");

  // C. only then are the files read
  await page.waitForSelector(".reading-files");
  await sleep(300);
  const c = await v.say("s3c", { wait: false });
  await sleep(1200);
  await v.badge("Gemini · extract, connect, find gaps");
  await c.done;
  await page.waitForSelector(".qcard", { timeout: 20000 });
  await page.addStyleTag({ content: HIDE });
  await v.badge(null);

  // Scene 4 A. the questions
  await sleep(500);
  const d = await v.say("s4a", { wait: false });
  await sleep(1800);
  await v.click(".q-why summary", 600);
  await sleep(900);
  await v.spot(".q-why", { soft: true, pad: 6 });
  await sleep(1500);
  await v.pill(".q-from a", "The file that raised it", { side: "right" });
  await d.done;
  await sleep(600);
  await v.clear();
  await sleep(300);
});
