"""Join the filmed clips into the final video: python compose.py [out.mp4]
Each clip is a folder of timed frames plus the sounds that start in it. Cuts remove waits (and the sound over them).
The narrator's lines come from audio/fast/ (pace.py), which are shorter than the ones the clips were filmed to.
So the picture under each line is played faster by the same amount, and the two stay in step."""
import json, subprocess, sys, wave, os
import numpy as np

FPS, RATE, FADE = 30, 24000, 0.3
JOINED = {"s6d"}     # clips that run straight into the next one, with no fade between them
END = 1e9
# (clip, [(cut from, cut to), ...]) in running order
CLIPS = [
    ("c1", [(28.9, END)]), ("c2", []),
    ("sec-maya", []),
    ("s3", [(21.9, END)]),                     # the reading screen
    ("c3", []),                                # the three agents
    ("s3", [(0, 31.27)]),                      # back in the app: the questions
    ("s4", [(10.4, 19.2), (30.55, 47.95), (63.9, END)]),   # Ari's first two speeches are kept to the first sentence; the last one plays in full
    ("s5", [(19.25, 19.75), (22.6, END)]),                         # still moments around the approve click
    ("sec-ben", []),
    ("s6d", []),                                                     # the dashboard tour; it runs straight into the next clip
    ("s6", [(0, 4.9), (6.15, 6.4), (14.95, 15.85), (20.4, END)]),  # still moments between the narrator's lines
    ("sec-karl", []), ("s7", []),
    ("c7b", []),
    ("s8a", []), ("s8m", []), ("c8b", [], "", "s8b"), ("c9", []), ("c10", []),
]

def shift(t, cuts):
    """Film time -> time after the cuts; None if t falls inside a cut."""
    out = t
    for a, b in cuts:
        if a <= t < b: return None
        if t >= b: out -= b - a
    return out

def pace(name):
    """How much faster the paced recording of a narration line is (1 for Ari, who is left alone)."""
    fast = f"audio/fast/{name}.wav"
    if not os.path.exists(fast): return 1.0
    return wave.open(f"audio/{name}.wav").getnframes() / wave.open(fast).getnframes()

def warp(t, spans):
    """Clip time -> time once every (from, to, speed) span is played faster."""
    return t - sum((min(t, b) - a) * (1 - 1 / k) for a, b, k in spans if t > a)

def load(path):
    w = wave.open(path); a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    if w.getnchannels() == 2: a = a.reshape(-1, 2).mean(axis=1)
    assert w.getframerate() == RATE, path
    return a

os.makedirs("clips", exist_ok=True)
audio = np.zeros(RATE * 400, dtype=np.float32)
at, parts, report = 0.0, [], []
for n_clip, (name, cuts, *more) in enumerate(CLIPS):
    keep, follow = (more + ["", ""])[:2]
    out_name = f"{n_clip:02d}-{name}"
    j = json.load(open(f"frames/{name}.json"))
    length = shift(min(j["seconds"], max((a for a, b in cuts if b == END), default=END)) - 1e-6, [c for c in cuts if c[1] != END])
    # the stretches of this clip that sit under a narration line, and how much faster each plays
    spans = [(0, length, pace(follow))] if follow else []
    for s in j["sounds"]:
        name_s = os.path.basename(s["file"])[:-4]; a = shift(s["at"], cuts)
        if a is not None and pace(name_s) > 1: spans.append((a, min(length, a + s["seconds"]), pace(name_s)))
    frames = [(shift(t, cuts), f) for t, f in j["frames"]]
    frames = [(warp(t, spans), f) for t, f in frames if t is not None]
    length = warp(length, spans)
    # the frame on screen at each 1/30 s tick
    with open(f"clips/{out_name}.txt", "w") as out:
        i = 0
        for k in range(int(length * FPS)):
            while i + 1 < len(frames) and frames[i + 1][0] <= k / FPS: i += 1
            out.write(f"file '../frames/{name}/{frames[i][1]}'\nduration {1 / FPS:.6f}\n")
    n = int(length * FPS); length = n / FPS
    fade = ",".join(x for x in [
        "" if n_clip == 0 or CLIPS[n_clip - 1][0] in JOINED else f"fade=t=in:st=0:d={FADE}",
        "" if name in JOINED else f"fade=t=out:st={length - FADE:.3f}:d={FADE}"] if x) or "null"
    subprocess.run(["./ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", f"clips/{out_name}.txt", "-vf", f"scale=1920:1080:flags=lanczos,{fade}",
                    "-r", str(FPS), "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", f"clips/{out_name}.mp4"], check=True)
    for s in j["sounds"]:
        start = shift(s["at"], cuts)
        if start is None: continue
        fast = s["file"].replace("audio/", "audio/fast/")
        a = load(fast if os.path.exists(fast) else s["file"]) * s.get("gain", 1)
        ends = [c[0] for c in cuts if s["at"] < c[0] < s["at"] + s["seconds"]]  # a cut during the sound ends it there
        if ends and not keep:
            a = a[: int((ends[0] - s["at"]) * RATE)].copy()
            k = int(0.18 * RATE); a[-k:] *= np.linspace(1, 0, k)
        start = warp(start, spans)
        p = int((at + start) * RATE)
        audio[p: p + len(a)] += a
        report.append((round(at + start, 1), s["file"]))
    parts.append(out_name); report.append((round(at, 1), f"== {name} ({length:.1f}s)"))
    at += length

total = at
audio = audio[: int(total * RATE)]
audio = np.clip(audio / max(1.0, np.abs(audio).max()) * 0.97, -1, 1)
with wave.open("clips/audio.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes((audio * 32767).astype(np.int16).tobytes())
open("clips/all.txt", "w").write("".join(f"file '{p}.mp4'\n" for p in parts))
out = sys.argv[1] if len(sys.argv) > 1 else "handover-demo-v3.mp4"
subprocess.run(["./ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", "clips/all.txt", "-i", "clips/audio.wav", "-c:v", "copy",
                "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", "-shortest", out], check=True)
for t, what in sorted(report): print(f"{int(t // 60)}:{t % 60:04.1f}  {what}")
print(f"total {int(total // 60)}:{total % 60:04.1f} -> {out}")
