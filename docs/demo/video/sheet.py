"""Contact sheet of a filmed scene: python sheet.py <scene> t1 t2 ... (film seconds). Saves frames/<scene>-sheet.jpg"""
import json, bisect, sys
from PIL import Image, ImageDraw
name, times = sys.argv[1], [float(x) for x in sys.argv[2:]]
j = json.load(open(f"frames/{name}.json")); f = j["frames"]; ts = [x[0] for x in f]
cols = 2; rows = (len(times) + 1) // 2
out = Image.new("RGB", (cols * 960, rows * 540))
for i, t in enumerate(times):
    im = Image.open(f"frames/{name}/" + f[min(len(f) - 1, bisect.bisect(ts, t))][1]).resize((960, 540), Image.LANCZOS)
    ImageDraw.Draw(im).text((8, 6), f"{t:.1f}s", fill=(255, 80, 80))
    out.paste(im, ((i % cols) * 960, (i // cols) * 540))
out.save(f"frames/{name}-sheet.jpg", quality=88)
