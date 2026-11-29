// Films one scene: drives Chrome through the app, saves every screen frame with its time, and notes when each
// narration line starts. Overlays (captions, pills, badge, cursor, zoom) are drawn in the page itself.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";

export const HERE = new URL(".", import.meta.url).pathname;
export const BASE = "http://localhost:8090";
export const API = BASE + "/api/leavers/maya-tan";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const audio = () => JSON.parse(readFileSync(HERE + "audio/meta.json", "utf8"));

const OVERLAY = readFileSync(HERE + "overlay.js", "utf8");

export async function film(name, run, { captions = true, W = 1440, H = 810, SCALE = 4 / 3 } = {}) {
  const dir = `${HERE}frames/${name}/`;
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--force-color-profile=srgb"] });
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });
  await context.addInitScript(() => { localStorage.setItem("handover.introSeen", "1"); localStorage.setItem("handover.benIntroSeen", "1"); });
  await context.addInitScript(OVERLAY);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  // The film's own clock: it stops while filming is paused, so waits can be cut out
  let on = false, base = 0, startedAt = 0, n = 0, last = null;
  const frames = [], sounds = [], marks = {};
  const now = () => base + (on ? performance.now() / 1000 - startedAt : 0);
  // One screenshot after another, about 30 a second, each saved with the film time it was taken at
  let filming = true;
  const save = (data, t) => { const file = `${String(n++).padStart(6, "0")}.jpg`; writeFileSync(dir + file, Buffer.from(data, "base64")); frames.push([+t.toFixed(3), file]); };
  const loop = (async () => {
    while (filming) {
      if (!on) { await sleep(25); continue; }
      const t = now(), was = on, tick = performance.now();
      try {
        const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 90, optimizeForSpeed: true, clip: { x: 0, y: 0, width: W, height: H, scale: SCALE } });
        if (was && on) save(data, t);
      } catch { await sleep(50); }
      const spent = performance.now() - tick;
      if (spent < 30) await sleep(30 - spent);
    }
  })();

  const v = {
    page, now,
    resume() { if (on) return; startedAt = performance.now() / 1000; on = true; },
    pause() { if (!on) return; base = now(); on = false; },
    mark(label) { marks[label] = +now().toFixed(3); },
    wait: sleep,
    js: (code, arg) => page.evaluate(code, arg),
    // Overlay helpers, all run inside the page
    caption: (text) => page.evaluate((t) => window.__v.caption(t), text),
    badge: (text) => page.evaluate((t) => window.__v.badge(t), text),
    pill: (selector, text, opts = {}) => page.evaluate(([s, t, o]) => window.__v.pill(s, t, o), [selector, text, opts]),
    spot: (selector, opts = {}) => page.evaluate(([s, o]) => window.__v.spot(s, o), [selector, opts]),
    clear: () => page.evaluate(() => window.__v.clear()),
    zoom: (scale, x = 50, y = 50, ms = 900) => page.evaluate(([s, x, y, ms]) => window.__v.zoom(s, x, y, ms), [scale, x, y, ms]),
    fade: (to, ms = 400) => page.evaluate(([to, ms]) => window.__v.fade(to, ms), [to, ms]).then(() => sleep(ms + 60)),
    // Say one narration line: the caption shows, and the film remembers when the line starts
    async say(id, { wait = true, after = 0.35 } = {}) {
      const line = audio()[id]; if (!line) throw new Error("no narration " + id);
      sounds.push({ at: +now().toFixed(3), file: `audio/${id}.wav`, seconds: line.seconds });
      if (captions) page.evaluate(([t, s]) => window.__v.say(t, s), [line.text, line.seconds]).catch(() => {});
      const done = sleep((line.seconds + after) * 1000);
      return wait ? done : { done };
    },
    sound(file, seconds, gain = 1) { sounds.push({ at: +now().toFixed(3), file, seconds, gain }); },
    // Move the drawn cursor to an element, then click it for real
    async point(selector, ms = 700) {
      const box = await page.locator(selector).first().boundingBox();
      if (!box) throw new Error("nothing to point at: " + selector);
      await page.evaluate(([x, y, ms]) => window.__v.cursor(x, y, ms), [box.x + box.width / 2, box.y + box.height / 2, ms]);
      await sleep(ms + 120);
    },
    async click(selector, ms = 700) {
      await v.point(selector, ms);
      await page.evaluate(() => window.__v.ripple());
      await sleep(140);
      await page.locator(selector).first().click();
    },
    async type(selector, text, perChar = 22) {
      const el = page.locator(selector).first();
      await el.click();
      await el.pressSequentially(text, { delay: perChar });
    },
  };
  try { await run(v); }
  finally {
    v.pause();
    filming = false; await loop;
    writeFileSync(`${HERE}frames/${name}.json`, JSON.stringify({ name, seconds: +base.toFixed(3), frames, sounds, marks }));
    await browser.close();
  }
  console.log(name, base.toFixed(1) + " s", frames.length, "frames", (frames.length / Math.max(base, 0.1)).toFixed(1), "fps");
}
