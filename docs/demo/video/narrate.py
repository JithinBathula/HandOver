"""Generate every narration line that is missing or whose text changed. Trims silence at both ends.
Run from run/: uv run --project <app> python ../narrate.py [voice]"""
import json, sys, time, wave, hashlib, os
from concurrent.futures import ThreadPoolExecutor
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from tts import speak

VOICE = sys.argv[1] if len(sys.argv) > 1 else "Charon"
HERE = os.path.dirname(os.path.abspath(__file__))
lines = json.load(open(f"{HERE}/lines.json"))
meta_path = f"{HERE}/audio/meta.json"
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}

def trim(wav: bytes) -> tuple[np.ndarray, int]:
    import io
    w = wave.open(io.BytesIO(wav)); rate = w.getframerate()
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    loud = np.where(np.abs(a) > 500)[0]
    pad = int(0.06 * rate)
    return a[max(0, loud[0] - pad): loud[-1] + pad], rate

def one(item):
    key, text = item
    h = hashlib.sha1((VOICE + text).encode()).hexdigest()[:10]
    if meta.get(key, {}).get("hash") == h and os.path.exists(f"{HERE}/audio/{key}.wav"):
        return key, meta[key]
    for attempt in range(6):
        try:
            a, rate = trim(speak(text, VOICE)); break
        except Exception as e:
            if attempt == 5: raise
            time.sleep(40 if "429" in str(e) else 3)
    with wave.open(f"{HERE}/audio/{key}.wav", "wb") as out:
        out.setnchannels(1); out.setsampwidth(2); out.setframerate(rate); out.writeframes(a.tobytes())
    return key, {"hash": h, "seconds": round(len(a) / rate, 2), "text": text}

for item in lines.items():
    key, m = one(item)
    meta[key] = m; print(key, m["seconds"], flush=True)
    json.dump(meta, open(meta_path, "w"), indent=1)
print("total", round(sum(m["seconds"] for k, m in meta.items() if k in lines), 1))
