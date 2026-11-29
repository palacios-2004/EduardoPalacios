"""Analyse frames produced by tests/contrast-pixels.cjs: WCAG contrast of each text element against the
rendered pixels behind it (worst case among the background samples). Exits 1 if any element fails."""
import json, re, sys
from pathlib import Path
from PIL import Image

OUT = Path(sys.argv[1])
index = json.loads((OUT / 'index.json').read_text())


def lin(v):
    v /= 255
    return v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4


def lum(c):
    return .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2])


def parse(css):
    n = [float(x) for x in re.findall(r'[\d.]+', css)]
    return n[:3], (n[3] if len(n) > 3 else 1.0)


fails, checked = [], 0
for frame in index:
    im = Image.open(OUT / frame['file']).convert('RGB')
    sx, sy = im.width / frame['w'], im.height / frame['h']
    for it in frame['items']:
        if it['disabled']:
            continue  # WCAG exempts inactive controls
        box = (int(it['x'] * sx), int(it['y'] * sy), int((it['x'] + it['w']) * sx), int((it['y'] + it['h']) * sy))
        crop = im.crop(box)
        px = list(crop.resize((max(1, min(24, crop.width)), max(1, min(12, crop.height)))).get_flattened_data() if hasattr(Image.Image, "get_flattened_data") else crop.resize((max(1, min(24, crop.width)), max(1, min(12, crop.height)))).getdata())
        if not px:
            continue
        fg_rgb, alpha = parse(it['color'])
        ls = sorted(px, key=lum)
        # 10th and 90th percentile backgrounds: the worst of the two decides
        samples = [ls[int(len(ls) * .1)], ls[int(len(ls) * .9)]]
        big = it['size'] >= 24 or (it['size'] >= 18.66 and it['weight'] >= 700)
        need = 3.0 if big else 4.5
        worst = 99
        for bg in samples:
            fg = [fg_rgb[k] * alpha + bg[k] * (1 - alpha) for k in range(3)]
            L1, L2 = lum(fg), lum(bg)
            worst = min(worst, (max(L1, L2) + .05) / (min(L1, L2) + .05))
        checked += 1
        if worst < need:
            fails.append(f"{frame['file']} {it['t']} {worst:.2f} < {need} (fg {it['color']}, {it['size']}px)")
print(f'pixel contrast: {checked} text elements checked, {len(fails)} below WCAG AA')
for f in fails[:60]:
    print('  LOW', f)
sys.exit(1 if fails else 0)
