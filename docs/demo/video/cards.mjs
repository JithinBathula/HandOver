// The cards: the problem, the section titles, the side-by-side answers, the MCP terminals, the architecture, the close.
import { film, BASE, HERE, sleep } from "./rec.mjs";
const URL_ = "file://" + HERE + "cards/cards.html";
const only = process.argv[2];
const card = (v, fn, ...args) => v.page.evaluate(([fn, args]) => window.card[fn](...args), [fn, args]);
const open = async (v, id) => { await v.page.goto(URL_); await v.page.evaluate(() => document.fonts.ready); await card(v, "show", id); await sleep(900); };
const LANE2 = 0.8, LANE3 = 0.4;   // set from the narration timings
const clip = (name, run, opts) => (!only || only === name) ? film(name, run, opts) : null;

await clip("c1", async (v) => {
  await open(v, "maya");
  v.resume();
  await sleep(500);
  const a = await v.say("s1a", { wait: false });
  await sleep(1700); await card(v, "show", "people");      // the title alone, then the two people on their own screen
  await sleep(600); await card(v, "reveal", "people");
  await sleep(3700); await card(v, "reveal", "people");
  await a.done;
  await card(v, "show", "sheet");
  await sleep(700);
  const b = await v.say("s1b", { wait: false });
  await sleep(2400); await card(v, "cls", "#orchid", "hl"); await card(v, "tag", "#orchid td:nth-child(2)", "Cheaper · bigger · higher score");
  await sleep(4300); await card(v, "untag"); await card(v, "cls", "#orchid", "hl", false); await card(v, "cls", "#marina", "hl"); await card(v, "tag", "#marina td:nth-child(5)", "Booked anyway", -10, 52);
  await sleep(2300); await card(v, "untag"); await card(v, "cls", "#why", "hole"); await card(v, "tag", "#why", "No reason given", 0, 52);
  await b.done;
  const c = await v.say("s1c", { wait: false });
  await card(v, "untag"); await card(v, "cls", "#why", "hole", false); await card(v, "cls", "#marina", "hl", false); await card(v, "cls", "#orchid", "hl");
  await card(v, "tag", "#orchid td:nth-child(4)", "Ben's pick");
  await sleep(3000);
  await card(v, "untag"); await card(v, "show", "statement");
  await sleep(1500); await card(v, "reveal", "statement");
  await c.done;
  await sleep(900);
});

await clip("c2", async (v) => {
  // the whole landing page in a rounded frame, slowly zooming in, as in the first video
  await v.page.goto(BASE + "/");
  await v.page.addStyleTag({ content: `.whos-who,.whos-who-button,.intro-replay{display:none!important}
    html{background:#060609!important} body{background:transparent!important;overflow:hidden}
    #root{transform:scale(.86);transform-origin:50% 46%;border-radius:22px;overflow:hidden;height:100vh;
      box-shadow:0 40px 120px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.07)}` });
  await v.page.waitForSelector(".role-card");
  await sleep(900);
  v.resume();
  await v.page.evaluate(() => document.getElementById("root").animate([{ transform: "scale(.86)" }, { transform: "scale(.97)" }], { duration: 9000, fill: "forwards", easing: "cubic-bezier(.2,.5,.3,1)" }));
  await sleep(500);
  const a = await v.say("s2", { wait: false });
  await a.done;
  await sleep(700);
}, { W: 1920, H: 1080, SCALE: 1 });

await clip("c3", async (v) => {
  await open(v, "pipe");
  await v.badge("Gemini · 3 agents");
  v.resume();
  await sleep(250);
  const a = await v.say("s3d", { wait: false });
  await sleep(2000);
  await card(v, "agent", "a1");                                   // "One pulls out decisions, rules, people and open tasks."
  for (const gap of [600, 1000, 1000, 800]) { await sleep(gap); await card(v, "reveal", "a1"); }
  await sleep(1450);
  await card(v, "agent", "a2"); await sleep(700); await card(v, "reveal", "a2", 2);   // "One links them across documents."
  await sleep(1750);
  await card(v, "agent", "a3"); await sleep(800); await card(v, "reveal", "a3"); await sleep(1100); await card(v, "reveal", "a3");   // "One finds the gaps..."
  await a.done;
  await sleep(600);
});

for (const who of ["maya", "ben", "karl"]) await clip("sec-" + who, async (v) => { await open(v, "sec-" + who); v.resume(); await sleep(250); await v.say("t-" + who); await sleep(450); });   // the narrator hands over to each person

await clip("c7b", async (v) => {
  await open(v, "versus");
  v.resume();
  await sleep(500);
  const a = await v.say("s7b", { wait: false });
  await sleep(3200);
  for (let i = 0; i < 5; i++) { await card(v, "reveal", "versus"); await sleep(i === 2 ? 900 : 350); }
  await a.done;
  await sleep(900);
});

await clip("c8b", async (v) => {
  await open(v, "mcp");
  await v.badge("Gemini CLI · over MCP");
  await v.caption("It is an MCP server too, so Gemini CLI, Claude or Cursor can answer from it, each with its own key.");   // the narration started on the app page
  v.resume();
  await sleep(200);
  await card(v, "term");
  await sleep(1000);
  await v.caption("");
  await sleep(300);
}, { W: 1920, H: 1080, SCALE: 1 });

await clip("c9", async (v) => {
  await open(v, "arch");
  v.resume();
  await sleep(300);
  await v.badge("Gemini + Gemini TTS · every ✦ step");
  const a = await v.say("s9a", { wait: false });
  const lane = async (n, gap) => { for (let i = 0; i < n; i++) { await card(v, "reveal", "arch"); await sleep(gap); } };
  await sleep(200);
  await lane(1, 800); await lane(11, 590);        // when Maya connects: label, six boxes, five arrows
  await sleep(LANE2 * 1000);
  await lane(10, 270);        // Maya with Ari
  await sleep(LANE3 * 1000);
  await lane(12, 310);        // Ben and Karl
  await sleep(300); await card(v, "reveal", "arch");
  await a.done;
  await sleep(350);
  await v.badge("");
  await card(v, "show", "counts");
  await sleep(350);
  const b = await v.say("s9b", { wait: false });
  await sleep(150); await card(v, "countNext");                                     // 9
  await sleep(1150); await card(v, "countNext"); await sleep(200); await card(v, "countNext");   // 34
  await sleep(2450); await card(v, "countNext"); await sleep(200); await card(v, "countNext");   // 10
  await sleep(3350); await card(v, "countNext"); await sleep(200); await card(v, "countNext");   // 2
  await sleep(1500); await card(v, "reveal", "counts");
  await b.done;
  await sleep(500);
}, { W: 1920, H: 1080, SCALE: 1 });

await clip("c10", async (v) => {
  await open(v, "close");
  v.resume();
  await sleep(600);
  const a = await v.say("s10", { wait: false });
  await sleep(1100); await card(v, "reveal", "close");
  await sleep(1300); await card(v, "reveal", "close");
  await sleep(500); await card(v, "reveal", "close");
  await a.done;
  await sleep(1900);
}, { captions: false });
