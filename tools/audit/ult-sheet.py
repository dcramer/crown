#!/usr/bin/env python3
"""Before/after sheets of tools/audit/ultimate-plate.mjs runs: one per Ultimate.

    python3 tools/audit/ult-sheet.py before/ after/ out/ [id ...]

Rows, each eight frames left to right: 3x day before, after; 3x night before, after; 1x day before, after;
1x night before, after. A 3x frame is the middle 1440x810 of the screen, scaled to a quarter; a 1x frame is the
middle 320x180 at its own size (what a player sees at 1x, pixel for pixel). Saved as a 256-colour PNG.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

a, b, out = map(Path, sys.argv[1:4])
ids = sys.argv[4:] or sorted({p.name.split('-')[0] for p in a.glob('*-f0.png')})
out.mkdir(parents=True, exist_ok=True)
W, H, L = 320, 180, 150
ROWS = [(s, t, side) for s in (3, 1) for t in ('day', 'night') for side in ('before', 'after')]


def cell(path, scale):
    if not path.exists():
        return Image.new('RGB', (W, H), (40, 0, 0))
    im = Image.open(path).convert('RGB')
    if scale == 3:
        return im.crop((240, 135, 1680, 945)).resize((W, H), Image.LANCZOS)
    return im.crop((960 - W // 2, 540 - H // 2, 960 + W // 2, 540 + H // 2))


for i in ids:
    sheet = Image.new('RGB', (L + 8 * W, len(ROWS) * H), (16, 16, 16))
    d = ImageDraw.Draw(sheet)
    for r, (s, t, side) in enumerate(ROWS):
        d.text((8, r * H + H // 2 - 14), f'{i}\n{s}x {t}\n{side.upper()}', fill=(240, 220, 160) if side == 'after' else (200, 200, 200))
        src = b if side == 'after' else a
        for f in range(8):
            sheet.paste(cell(src / f'{i}-{s}x-{t}-f{f}.png', s), (L + f * W, r * H))
        if side == 'after':
            d.line((0, (r + 1) * H - 1, sheet.width, (r + 1) * H - 1), fill=(90, 80, 50), width=2)
    p = out / f'{i}.png'
    sheet.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(p, optimize=True)
    print(p, p.stat().st_size // 1024, 'KB')
