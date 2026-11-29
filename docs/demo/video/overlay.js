// Drawn over the app while filming: captions, callout pills, the Gemini badge, a cursor, zooms and fades.
(() => {
  if (window.__v) return;
  const css = `
  #v-layer{position:fixed;inset:0;z-index:99999;pointer-events:none;font-family:Inter,system-ui,sans-serif}
  #v-caption{position:absolute;left:50%;bottom:28px;transform:translateX(-50%);max-width:900px;padding:9px 18px;border-radius:10px;background:rgba(8,8,11,.86);color:#f3f0e8;font-size:17px;line-height:1.4;text-align:center;opacity:0;transition:opacity .2s;border:1px solid rgba(255,255,255,.08)}
  #v-badge{position:absolute;top:18px;right:22px;display:flex;align-items:center;gap:8px;padding:7px 14px 7px 11px;border-radius:999px;background:rgba(18,18,24,.92);border:1px solid rgba(233,180,76,.55);color:#f3f0e8;font-size:13px;font-weight:500;opacity:0;transform:translateY(-6px);transition:opacity .25s,transform .25s;box-shadow:0 6px 24px rgba(0,0,0,.45)}
  #v-badge i{color:#e9b44c;font-style:normal;font-size:15px}
  .v-pill{position:absolute;padding:6px 13px;border-radius:999px;background:#e9b44c;color:#15120a;font-size:14px;font-weight:600;white-space:nowrap;opacity:0;transform:translateY(8px);transition:opacity .22s,transform .22s;box-shadow:0 6px 22px rgba(0,0,0,.5)}
  .v-spot{position:absolute;border-radius:12px;border:2px solid #e9b44c;box-shadow:0 0 0 4000px rgba(6,6,9,.55),0 0 26px rgba(233,180,76,.35);opacity:0;transition:opacity .3s}
  .v-spot.soft{box-shadow:0 0 26px rgba(233,180,76,.35)}
  #v-cursor{position:absolute;left:0;top:0;width:26px;height:26px;margin:-3px 0 0 -4px;opacity:0;transition:transform .7s cubic-bezier(.3,.1,.2,1),opacity .2s;filter:drop-shadow(0 2px 5px rgba(0,0,0,.6))}
  #v-ripple{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:2px solid #e9b44c;opacity:0}
  #v-ripple.go{animation:v-rip .45s ease-out}
  @keyframes v-rip{from{opacity:.9;scale:.3}to{opacity:0;scale:1.25}}
  #v-fade{position:absolute;inset:0;background:#0c0c10;opacity:0}
  `;
  let layer, cap, badge, cursor, ripple, fadeEl, cx = 720, cy = 470, capTimer = [];
  const ready = () => {
    if (layer && layer.isConnected) return;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    layer = document.createElement("div"); layer.id = "v-layer";
    layer.innerHTML = `<div id="v-fade"></div><div id="v-badge"><i>✦</i><span></span></div><div id="v-caption"></div>
      <div id="v-ripple"></div><svg id="v-cursor" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.6 1.5L9.8 20z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    document.documentElement.appendChild(layer);
    cap = layer.querySelector("#v-caption"); badge = layer.querySelector("#v-badge"); cursor = layer.querySelector("#v-cursor");
    ripple = layer.querySelector("#v-ripple"); fadeEl = layer.querySelector("#v-fade");
    cursor.style.transform = `translate(${cx}px,${cy}px)`;
  };
  const rect = (sel) => { const el = typeof sel === "string" ? document.querySelector(sel) : sel; return el ? el.getBoundingClientRect() : null; };
  window.__v = {
    caption(text) { ready(); capTimer.forEach(clearTimeout); capTimer = []; if (!text) { cap.style.opacity = 0; return; } cap.textContent = text; cap.style.opacity = 1; },
    // A narration line as captions: one sentence group at a time, each for its share of the line's length
    say(text, seconds) {
      ready(); capTimer.forEach(clearTimeout); capTimer = [];
      const parts = []; let cur = "";
      for (const s of text.match(/[^.?!]+[.?!]+\s*/g) || [text]) { if (cur && (cur + s).length > 95) { parts.push(cur.trim()); cur = s; } else cur += s; }
      if (cur.trim()) parts.push(cur.trim());
      let t = 0;
      for (const p of parts) { capTimer.push(setTimeout(() => { cap.textContent = p; cap.style.opacity = 1; }, t * 1000)); t += seconds * p.length / text.length; }
      capTimer.push(setTimeout(() => { cap.style.opacity = 0; }, (seconds + 0.25) * 1000));
    },
    badge(text) { ready(); if (!text) { badge.style.opacity = 0; badge.style.transform = "translateY(-6px)"; return; } badge.querySelector("span").textContent = text; badge.style.opacity = 1; badge.style.transform = "none"; },
    pill(sel, text, o = {}) {
      ready(); const r = rect(sel); if (!r) return false;
      const p = document.createElement("div"); p.className = "v-pill"; p.textContent = text; layer.appendChild(p);
      const w = p.offsetWidth, h = p.offsetHeight, side = o.side || "top", gap = 10;
      let x = r.left + r.width / 2 - w / 2, y = r.top - h - gap;
      if (side === "bottom") y = r.bottom + gap;
      if (side === "left") { x = r.left - w - gap; y = r.top + r.height / 2 - h / 2; }
      if (side === "right") { x = r.right + gap; y = r.top + r.height / 2 - h / 2; }
      if (side === "top-left") x = r.left;
      if (side === "top-right") x = r.right - w;
      p.style.left = Math.max(8, x + (o.dx || 0)) + "px"; p.style.top = Math.max(8, y + (o.dy || 0)) + "px";
      requestAnimationFrame(() => { p.style.opacity = 1; p.style.transform = "none"; });
      return true;
    },
    spot(sel, o = {}) {
      ready(); const r = rect(sel); if (!r) return false;
      const pad = o.pad ?? 8, s = document.createElement("div"); s.className = "v-spot" + (o.soft ? " soft" : ""); layer.insertBefore(s, layer.firstChild.nextSibling);
      Object.assign(s.style, { left: r.left - pad + "px", top: r.top - pad + "px", width: r.width + pad * 2 + "px", height: r.height + pad * 2 + "px" });
      requestAnimationFrame(() => { s.style.opacity = 1; });
      return true;
    },
    clear() { ready(); layer.querySelectorAll(".v-pill,.v-spot").forEach((e) => { e.style.opacity = 0; setTimeout(() => e.remove(), 300); }); },
    cursor(x, y, ms = 700) { ready(); cx = x; cy = y; cursor.style.transitionDuration = ms + "ms, .2s"; cursor.style.opacity = 1; cursor.style.transform = `translate(${x}px,${y}px)`; },
    hideCursor() { ready(); cursor.style.opacity = 0; },
    ripple() { ready(); ripple.style.transform = `translate(${cx}px,${cy}px)`; ripple.classList.remove("go"); void ripple.offsetWidth; ripple.classList.add("go"); },
    zoom(scale, x = 50, y = 50, ms = 900) { const root = document.getElementById("root") || document.body; root.style.transformOrigin = `${x}% ${y}%`; root.style.transition = `transform ${ms}ms cubic-bezier(.4,0,.2,1)`; root.style.transform = scale === 1 ? "none" : `scale(${scale})`; },
    fade(to, ms = 400) { ready(); fadeEl.style.transition = `opacity ${ms}ms`; fadeEl.style.opacity = to; },
  };
  const boot = () => { ready(); if (sessionStorage.getItem("v-black")) { fadeEl.style.opacity = 1; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
