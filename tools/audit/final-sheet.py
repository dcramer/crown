"""The final 2x3 sheet: the strongest 3x shot per scene, cropped 1:1 round the fight and labelled.

  python3 tools/audit/final-sheet.py <captures dir> out.png [--1x]   (captures from tools/audit/director.mjs)
"""
import sys
from PIL import Image, ImageDraw

src, out = sys.argv[1], sys.argv[2]
one = '--1x' in sys.argv  # the 1x shots instead, cropped from their middle
# (file, label, crop centre x, y in the 1920x1080 shot)
scenes = [
    ('a-vale-day-3x-1.png', 'Sundered Vale, day: Empire v Gnash (Empire selected)', 960, 560),
    ('b-vale-night-3x-1.png', 'Sundered Vale, night: Night Elms v Rimeswarm', 960, 540),
    ('c-winterfold-3x-2.png', 'Winterfold: Council v Company', 960, 560),
    ('d-cinderwaste-3x-1.png', 'Cinderwaste: Company v Rimeswarm', 960, 520),
    ('e-moot-teams-3x-1.png', 'The Moot (teams): Gnash v Council (yellow)', 960, 560),
    ('f-late-3x-3.png', 'Late fight, three times the armies: Rimeswarm v Council (selected)', 1120, 500),
]
# (the 1x shots cropped to their middle quarter: the fight is there, and a whole field of ground at 1x was 7 MB lossless)
W, H, L = (960, 540, 22) if one else (1600, 900, 22)
sheet = Image.new('RGB', (W * 2 + 8, (H + L) * 3 + 16), (12, 10, 8))
d = ImageDraw.Draw(sheet)
for i, (f, label, mx, my) in enumerate(scenes):
    if one:
        f, mx, my = f.rsplit('-3x-', 1)[0] + '-1x.png', 960, 540
    im = Image.open(f'{src}/{f}').convert('RGB')
    x0 = max(0, min(im.width - W, mx - W // 2))
    y0 = max(0, min(im.height - H, my - H // 2))
    im = im.crop((x0, y0, x0 + W, y0 + H))
    cx, cy = (i % 2) * (W + 8), (i // 2) * (H + L + 8)
    sheet.paste(im, (cx, cy + L))
    d.text((cx + 6, cy + 5), label, fill=(214, 190, 130))
# (lossless, no palette: a 256-colour median cut merged the Moot's lemon Council into its brass, round 5)
sheet.save(out, optimize=True)
print(out)
