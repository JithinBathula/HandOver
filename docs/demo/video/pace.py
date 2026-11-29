"""Tighten the narrator's pace: python pace.py
Long pauses inside each narration line are shortened, then the line is sped up a little (pitch kept).
Reads audio/<line>.wav, writes audio/fast/<line>.wav. Ari's recordings are left alone."""
import json, os, subprocess, wave
import numpy as np

RATE, TEMPO = 24000, 1.06
KEEP, SHARE, MOST = 0.18, 0.3, 0.34      # a pause keeps 0.18 s plus 30% of the rest, and never more than 0.34 s
GENTLE = {"s5b": (0.5, 0.6, 0.75)}        # lines that need room to breathe between sentences

def load(path):
    w = wave.open(path); assert w.getframerate() == RATE and w.getnchannels() == 1, path
    return np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768

def save(path, a):
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE); w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())

def tighten(a, KEEP=KEEP, SHARE=SHARE, MOST=MOST):
    """Cut the middle out of every long pause."""
    hop = RATE // 100
    loud = np.array([np.sqrt(np.mean(a[i:i + hop] ** 2)) for i in range(0, len(a) - hop, hop)]) > 0.012
    out, i, cut = [], 0, 0.0
    pos = 0
    while i < len(loud):
        if loud[i]: i += 1; continue
        j = i
        while j < len(loud) and not loud[j]: j += 1
        pause = (j - i) / 100
        if pause > KEEP + 0.04 and i > 0 and j < len(loud):
            new = min(MOST, KEEP + SHARE * (pause - KEEP))
            a0, b0 = i * hop + int(new / 2 * RATE), j * hop - int(new / 2 * RATE)
            seg = a[pos:a0].copy(); k = min(240, len(seg)); seg[-k:] *= np.linspace(1, 0, k); out.append(seg)
            head = a[b0:b0 + 240].copy(); head *= np.linspace(0, 1, len(head)); out.append(head)
            pos = b0 + 240; cut += pause - new
        i = j
    out.append(a[pos:])
    return np.concatenate(out), cut

os.makedirs("audio/fast", exist_ok=True)
lines = json.load(open("lines.json")); total_old = total_new = 0
for name in lines:
    a = load(f"audio/{name}.wav"); b, cut = tighten(a, *GENTLE.get(name, ()))
    save("audio/fast/_t.wav", b)
    subprocess.run(["./ffmpeg", "-loglevel", "error", "-y", "-i", "audio/fast/_t.wav", "-af", f"atempo={TEMPO}", "-ar", str(RATE), "-ac", "1", f"audio/fast/{name}.wav"], check=True)
    new = len(load(f"audio/fast/{name}.wav")) / RATE; old = len(a) / RATE
    total_old += old; total_new += new
    print(f"{name:7} {old:5.2f} -> {new:5.2f} s   pauses cut {cut:4.2f} s   x{old / new:.2f}")
os.remove("audio/fast/_t.wav")
print(f"narration {total_old:.1f} -> {total_new:.1f} s")
