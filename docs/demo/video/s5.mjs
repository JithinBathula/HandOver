// Scene 5: submit, Gemini's final check, then the release screen and the approval. All real calls on the film's own
// copy of the data. The wait for the check, and any follow-up questions it asks, are cut out.
import { film, BASE, API, sleep } from "./rec.mjs";
const HIDE = `.memory-tag,.restart-link,.whos-who,.whos-who-button,.q-bar .btn:not(.primary){display:none!important}`;
const json = { "Content-Type": "application/json" };

await film("s5", async (v) => {
  const { page } = v;
  await page.goto(BASE + "/?as=leaver");
  await page.addStyleTag({ content: HIDE });
  await page.waitForSelector(".submit-wrap .btn.primary:not([disabled])");
  await sleep(500);

  v.resume();
  await sleep(500);
  const a = await v.say("s5a", { wait: false });
  await sleep(900);
  await v.click(".submit-wrap .btn.primary");
  await v.badge("Gemini · final review");
  await a.done;
  await sleep(300);
  v.pause();

  // Off camera: wait for the check; answer any follow-ups with the prepared answers and submit again
  for (let round = 0; round < 4; round++) {
    let h;
    do { await sleep(1500); h = (await (await fetch(API)).json()).handover; } while (h.status === "reviewing");
    console.log("check round", round + 1, h.status, h.remaining_gap_ids.length, "follow-ups");
    if (h.status === "complete") break;
    if (h.status !== "needs_answers") throw new Error("final check: " + h.status + " " + h.error);
    for (const g of (await (await fetch(API + "/gaps")).json()).filter((g) => g.status === "open")) {
      console.log("  follow-up:", g.question, "| prepared answer:", !!g.demo_answer);
      await fetch(`${API}/gaps/${g.id}`, { method: "PATCH", headers: json, body: JSON.stringify({ status: "answered", answer: g.demo_answer ?? "Nothing more to add beyond my earlier answers." }) });
    }
    await fetch(API + "/submit", { method: "POST" });
  }
  await page.reload();
  await page.addStyleTag({ content: HIDE });
  await page.waitForSelector(".release-person");
  await page.waitForSelector(".release-row");
  await sleep(800);

  // B. what each person will get
  await v.badge(null);
  v.resume();
  await sleep(500);
  const b = await v.say("s5b", { wait: false });
  await sleep(700);
  await v.spot(".release-person:nth-child(1)", { soft: true, pad: 0 });
  await sleep(1300);
  await v.clear();
  await v.spot(".release-person:nth-child(2)", { soft: true, pad: 0 });
  await sleep(2000);
  await v.clear();
  await sleep(300);
  await v.spot(".plan.release > .plan-card:not(.plan-foot)", { soft: true, pad: 0 });
  await v.badge("Gemini · flags personal items");
  await b.done;
  await v.clear();
  await v.badge(null);

  // C. the approval
  const c = await v.say("s5c", { wait: false });
  await v.point(".plan-foot .btn.primary", 800);
  await c.done;
  await v.click(".plan-foot .btn.primary", 200);
  await page.waitForSelector(".plan.released", { timeout: 60000 });
  await page.evaluate(() => window.__v.hideCursor());
  await sleep(3200);
});
