// Scene 4, the interview: Ari asks the venue question out loud, rejects a vague answer, accepts the real one.
// Everything Ari says is Gemini's own text and Gemini's own voice, recorded from the app as it played.
import { writeFileSync } from "node:fs";
import { film, BASE, API, HERE, sleep } from "./rec.mjs";
const gaps = await (await fetch(API + "/gaps")).json();
const marina = gaps.find((g) => g.status === "open");
const HIDE = `.memory,.memory-tag,.restart-link,.whos-who,.whos-who-button{display:none!important}.q-answer.with-notes{display:block!important}`;
const VAGUE = "Honestly, that's just how it was done.";

await film("s4", async (v) => {
  const { page } = v;
  // Keep each thing Ari says as a sound file, so it can be laid under the film
  const spoken = [];
  page.on("response", async (r) => {
    if (!r.url().endsWith("/interview/speak") || !r.ok()) return;
    const body = await r.body(), file = `audio/ari-${spoken.length + 1}.wav`;
    writeFileSync(HERE + file, body);
    spoken.push({ file, seconds: (body.length - 44) / 48000, text: JSON.parse(r.request().postData()).text });
  });
  // Ari goes straight to the question: the spoken lead-in before it is left out to save time
  const short = (state) => ({ ...state, timeline: state.timeline.map((c) => ({ ...c, narrative: "" })) });
  for (const path of ["/interview", "/interview/start", "/interview/advance"])
    await page.route("**/api/leavers/maya-tan" + path, async (route) => { const r = await route.fetch(); route.fulfill({ response: r, json: short(await r.json()) }); });
  const ariSpeaks = async () => {  // film from the moment Ari's voice starts until it ends
    const n = spoken.length;
    await page.waitForSelector(".ari-says", { timeout: 120000 });
    v.resume();
    const s = spoken[n] ?? spoken.at(-1);
    v.sound(s.file, s.seconds);
    console.log("Ari:", s.seconds.toFixed(1), s.text);
    await page.waitForSelector(".ari-says", { state: "detached", timeout: 120000 });
  };

  await page.goto(BASE + "/?as=leaver&mode=interview");
  await page.addStyleTag({ content: HIDE });
  await page.waitForSelector(".interview-start");
  await sleep(500);

  v.resume();
  await sleep(400);
  const b = await v.say("s4b", { wait: false });
  await sleep(2600);
  await v.click(".interview-start");
  await v.badge("Gemini · plans the interview");
  await b.done;
  v.pause();
  const first = ariSpeaks();
  await page.waitForSelector(".ari-says", { timeout: 120000 });
  await v.badge("Gemini TTS · Ari's voice");
  await first;

  // The vague answer
  await page.waitForSelector(".video-interview textarea");
  await v.badge(null);
  await sleep(300);
  const c = await v.say("s4c", { wait: false });
  await v.point(".video-interview textarea", 500);
  await v.type(".video-interview textarea", VAGUE, 30);
  await sleep(500);
  await v.click("text=Submit answer", 500);
  await v.badge("Gemini · judges the answer");
  await c.done;
  await sleep(300);
  v.pause();
  await ariSpeaks();

  // The real answer
  await page.waitForSelector(".video-interview textarea");
  await v.badge(null);
  await sleep(300);
  const d = await v.say("s4d", { wait: false });
  await v.point(".video-interview textarea", 500);
  await v.type(".video-interview textarea", marina.demo_answer, 7);
  await d.done;
  await v.click("text=Submit answer", 500);
  await v.badge("Gemini · judges the answer");
  await sleep(1000);
  v.pause();
  await ariSpeaks();
  await page.waitForSelector(".interview-finished", { timeout: 60000 });
  await v.badge(null);
  await sleep(1800);
  v.mark("end");
});
