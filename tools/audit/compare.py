#!/usr/bin/env python3
"""Before/after sheets: pairs captures with the same name from two folders.

    python3 tools/audit/compare.py before/ after/ out/ [name ...] [--crop x,y,w,h] [--scale n]

Each output is `out/<name>.png`: before on the left (or top, for wide shots), after on the other
side, labelled. Without names, every capture present in both folders is paired.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

args = sys.argv[1:]
crop = None
scale = 1
if '--crop' in args:
    i = args.index('--crop')
    crop = tuple(int(v) for v in args[i + 1].split(','))
    del args[i : i + 2]
if '--scale' in args:
    i = args.index('--scale')
    scale = int(args[i + 1])
    del args[i : i + 2]
a, b, out = map(Path, args[:3])
names = args[3:] or sorted(p.stem for p in a.glob('*.png') if (b / p.name).exists())
out.mkdir(parents=True, exist_ok=True)
for n in names:
    ia, ib = Image.open(a / f'{n}.png').convert('RGB'), Image.open(b / f'{n}.png').convert('RGB')
    if crop:
        x, y, w, h = crop
        ia, ib = ia.crop((x, y, x + w, y + h)), ib.crop((x, y, x + w, y + h))
    if scale != 1:
        ia = ia.resize((ia.width * scale, ia.height * scale), Image.NEAREST)
        ib = ib.resize((ib.width * scale, ib.height * scale), Image.NEAREST)
    wide = ia.width > ia.height * 1.2
    W = max(ia.width, ib.width) if wide else ia.width + ib.width + 8
    H = ia.height + ib.height + 8 if wide else max(ia.height, ib.height)
    sheet = Image.new('RGB', (W, H + 24), (20, 20, 20))
    d = ImageDraw.Draw(sheet)
    sheet.paste(ia, (0, 24))
    pos = (0, 24 + ia.height + 8) if wide else (ia.width + 8, 24)
    sheet.paste(ib, pos)
    d.text((4, 4), f'{n}: before', fill=(255, 220, 120))
    d.text((pos[0] + 4, pos[1] - 18 if wide else 4), 'after', fill=(140, 255, 160))
    sheet.save(out / f'{n}.png')
    print(out / f'{n}.png')
