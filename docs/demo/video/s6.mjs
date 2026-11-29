// Scenes 6, 7 and the map: Ben's page, Ben's question, Karl's same question, the knowledge map. Real Gemini answers.
import { film, BASE, sleep } from "./rec.mjs";
const HIDE = `.whos-who,.whos-who-button{display:none!important}`;
const Q = "Why did we pick Hotel Marina over Hotel Orchid?";
const only = process.argv[2];

if (!only || only === "s6") await film("s6", async (v) => {
  const { page } = v;
  await page.goto(BASE + "/?as=successor&viewer=ben-ong&tab=home");
  await page.addStyleTag({ content: HIDE });
  await page.waitForSelector(".home-dashboard");
  await sleep(800);
  v.resume();
  await sleep(500);
  await v.say("s6a");
  await sleep(900);
  await v.click('nav[role="tablist"] button:has-text("Ask")');
  await page.waitForSelector(".ask-starters");
  await sleep(500);
  const b = await v.say("s6b", { wait: false });
  await sleep(1500);
  await v.click(`.ask-starters button:has-text("Hotel Marina")`);
  await v.badge("Gemini · grounded answer");
  await b.done;
  await page.waitForSelector(".ask-next", { timeout: 90000 });
  await sleep(1500);
  await page.locator(".ask-thread").screenshot({ path: "cards/ben-answer.png" });
  await v.badge(null);
  const c = await v.say("s6c", { wait: false });
  await sleep(500);
  const chip = page.locator('.source-chip:has-text("Marina")').first();
  await v.click((await chip.count()) ? '.source-chip:has-text("Marina")' : ".source-chip");
  await page.waitForSelector(".side .detail");
  await sleep(900);
  if (await page.locator(".why-card.told").count()) await v.spot(".why-card.told", { soft: true, pad: 4 });
  await c.done;
  await sleep(1200);
  await v.clear();
  await sleep(300);
});

if (!only || only === "s7") await film("s7", async (v) => {
  const { page } = v;
  await page.goto(BASE + "/?as=successor&viewer=karl-mendoza&tab=ask");
  // Karl types the question himself, so no suggestion may offer it; the box is lifted clear of the caption
  await page.addStyleTag({ content: HIDE + `.ask-starters button:nth-child(4){display:none!important} .ask-input{transform:translateY(-130px)} .ask-foot{visibility:hidden}` });
  await page.waitForSelector(".ask-starters");
  await sleep(800);
  v.resume();
  await sleep(500);
  const a = await v.say("s7a", { wait: false });
  await sleep(300);
  await v.click(".ask-input textarea", 500);
  await page.locator(".ask-input textarea").pressSequentially(Q, { delay: 26 });
  await sleep(350);
  await v.badge("Gemini · sees only Karl's share");
  await page.keyboard.press("Enter");
  await page.addStyleTag({ content: `.ask-input{transform:none!important}` });
  await page.waitForFunction(() => !document.querySelector(".bot-text.writing") && document.querySelector(".bot-text"), null, { timeout: 90000 });
  await a.done;
  await sleep(1500);
});

if (!only || only === "s8a") await film("s8a", async (v) => {
  const { page } = v;
  await page.goto(BASE + "/?as=successor&viewer=ben-ong&tab=map");
  await page.addStyleTag({ content: HIDE });
  await page.waitForSelector(".graph-wrap");
  await page.click('.map-switch button:has-text("Constellation")');
  await sleep(2500);
  v.resume();
  await sleep(400);
  await v.say("s8a", { after: 1.6 });
}, { W: 1920, H: 1080, SCALE: 1 });

// The app's own "Use in your AI tools" page, a short look before the terminal. The narration starts here and runs on.
if (!only || only === "s8m") await film("s8m", async (v) => {
  const { page } = v;
  await page.goto(BASE + "/?as=successor&viewer=ben-ong&tab=home");
  await page.addStyleTag({ content: HIDE });
  await page.waitForSelector(".home-dashboard");
  await page.click('nav[role="tablist"] button:has-text("Use in your AI")');
  await sleep(1200);
  // the page is filmed on a local copy: show the live server's address, and never show a real key
  await page.evaluate(() => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode())
      n.nodeValue = n.nodeValue.replaceAll("http://localhost:8090", "https://handover-239830814657.asia-southeast1.run.app").replace(/Bearer [\w-]+/, "Bearer ••••••••••••••••");
  });
  await sleep(300);
  v.resume();
  await sleep(300);
  await v.say("s8b", { wait: false });
  await sleep(1200);
  await v.point('button:has-text("Gemini CLI")');
  await sleep(1100);
});

// Ben's dashboard, toured the way the first video did: each part lights up as the narrator names it.
if (!only || only === "s6d") await film("s6d", async (v) => {
  const { page } = v;
  await page.goto(BASE + "/?as=successor&viewer=ben-ong&tab=home");
  await page.addStyleTag({ content: HIDE });
  await page.waitForSelector(".home-dashboard");
  await sleep(800);
  v.resume();
  await sleep(500);
  await v.say("s6a");
  await sleep(250);
  const light = async (selector, text, side = "bottom") => { await v.clear(); await v.spot(selector, { pad: 4 }); await v.pill(selector, text, { side }); };
  const a = await v.say("s6d1", { wait: false });
  await sleep(3200); await light(".home-metrics .home-metric:nth-child(2)", "Nine documents");
  await sleep(1500); await light(".home-metrics .home-metric:nth-child(3)", "Thirty-four things worth knowing");
  await sleep(2200); await light(".home-metrics .home-metric:nth-child(4)", "No open questions");
  await a.done;
  await sleep(250);
  const b = await v.say("s6d2", { wait: false });
  await light(".timeline-card", "What she was doing", "top-left");
  await sleep(1550); await light(".home-side-stack .home-card:nth-child(1)", "What comes next", "top-left");
  // the notes card sits below the fold: scroll to it first, and back up at the end
  const scrollTo = (selector, block) => page.evaluate(([s, b]) => document.querySelector(s).scrollIntoView({ behavior: "smooth", block: b }), [selector, block]);
  await sleep(1000); await v.clear(); await scrollTo(".home-side-stack .home-card:nth-child(2)", "center");
  await sleep(650); await light(".home-side-stack .home-card:nth-child(2)", "Notes she left", "top-left");
  await b.done;
  await sleep(600);
  await v.clear(); await v.caption(""); await scrollTo(".home-metrics", "end");
  await page.evaluate(() => document.querySelectorAll("*").forEach((e) => { if (e.scrollTop) e.scrollTo({ top: 0, behavior: "smooth" }); }));
  await sleep(800);
});
