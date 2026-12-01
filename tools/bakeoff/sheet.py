#!/usr/bin/env python3
"""The bake-off sheet: each route's scene (tools/bakeoff/scene.mjs) at true size, 24 screen px per world unit,
and again at 2x nearest to inspect, plus the Tripo concepts and a close strip of the straight bake.

    python3 tools/bakeoff/sheet.py [--routeb NAME] -> docs/art-audit/bakeoff/bakeoff-sheet.png
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

S = Path('audit/tripo/scenes')
OUT = Path('docs/art-audit/bakeoff')
OUT.mkdir(parents=True, exist_ok=True)
routeb = sys.argv[sys.argv.index('--routeb') + 1] if '--routeb' in sys.argv else 'routeb'

ROWS = [
    ('today', "Today: pixel dolls, PPU 8 drawn 3x (the live game's own frame)"),
    (routeb, 'Route B: hand-drawn high-res pixel art (art session), 16 px/unit drawn 1.5x'),
    ('tripo-a32', 'Route A (a): Tripo, straight bake at 32 px/unit, shown at 24'),
    ('tripo-b24', 'Route A (b): Tripo, stylised: 24 px/unit, game palette, selective outline, rim'),
    ('tripo-b12', 'Route A (b): the same at 12 px/unit, drawn 2x'),
]

try:
    font = ImageFont.truetype('DejaVuSans.ttf', 15)
    small = ImageFont.truetype('DejaVuSans.ttf', 12)
except OSError:
    font = small = ImageFont.load_default()

today = Image.open(S / 'today.png').convert('RGB')
cw, ch = today.size
LABEL = 230
GAP = 16
W = LABEL + cw + GAP + cw * 2 + 16
rows = []
for key, label in ROWS:
    p = S / f'{key}.png'
    rows.append((label, Image.open(p).convert('RGB') if p.exists() else None))

concepts = [Path('audit/tripo') / n for n in ('halb-concept-2.png', 'mar2-concept-2.png')]
strip_h = 200
H = 40 + len(rows) * (ch * 2 + 14) + strip_h + 40
sheet = Image.new('RGB', (W, H), (24, 22, 20))
d = ImageDraw.Draw(sheet)
d.text((12, 10), 'Bake-off at 24 screen px per world unit (game scale 3), daylight, a meadow on the default skirmish map. Left: true size. Right: 2x to inspect.', fill=(225, 215, 190), font=font)
y = 40
for label, img in rows:
    words, line, lines = label.split(), '', []
    for w in words:
        if d.textlength(line + ' ' + w, font=small) > LABEL - 20:
            lines.append(line)
            line = w
        else:
            line = (line + ' ' + w).strip()
    lines.append(line)
    for i, l in enumerate(lines):
        d.text((12, y + 6 + i * 16), l, fill=(225, 215, 190), font=small)
    if img is None:
        d.rectangle((LABEL, y, LABEL + cw * 3 + GAP, y + ch * 2), outline=(90, 80, 70))
        d.text((LABEL + 20, y + ch - 8), 'pending: the art session has not published its capture yet', fill=(160, 150, 130), font=font)
    else:
        sheet.paste(img, (LABEL, y + ch // 2))
        sheet.paste(img.resize((cw * 2, ch * 2), Image.NEAREST), (LABEL + cw + GAP, y))
    y += ch * 2 + 14

# the concepts Tripo modelled, and a close strip of the straight bake (idle, walk, raise, strike; three-quarter)
x = 12
d.text((x, y + 4), 'Tripo concepts (free images) and the straight bake up close, 32 px/unit 1:1', fill=(225, 215, 190), font=small)
for c in concepts:
    if c.exists():
        im = Image.open(c).convert('RGB')
        im.thumbnail((strip_h - 24, strip_h - 24))
        sheet.paste(im, (x, y + 22))
        x += im.width + 8
for key, team in (('halb', 0), ('mar', 1)):
    a = Image.open(f'audit/tripo/bakes/{key}-a32-t{team}.png').convert('RGBA')
    cell = 128
    for col in (0, 2, 6, 8):
        c = a.crop((col * cell, 1 * cell, (col + 1) * cell, 2 * cell))
        bg = Image.new('RGBA', c.size, (78, 92, 66, 255))
        bg.alpha_composite(c)
        bg = bg.crop((16, 0, 112, 120))
        sheet.paste(bg.convert('RGB'), (x, y + 22 + (strip_h - 24 - 120) // 2))
        x += 96 + 4
    x += 10
sheet.save(OUT / 'bakeoff-sheet.png', optimize=True)
print(OUT / 'bakeoff-sheet.png', sheet.size)
