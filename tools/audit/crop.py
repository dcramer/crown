#!/usr/bin/env python3
"""Crop a region of a capture and enlarge it with nearest-neighbour, to inspect pixels.

    python3 tools/audit/crop.py shot.png x y w h [scale] [-o out.png]

Also splits a tall capture into viewport-sized pages:

    python3 tools/audit/crop.py shot.png --pages [height]
"""
import sys
from pathlib import Path
from PIL import Image

args = sys.argv[1:]
out = None
if '-o' in args:
    i = args.index('-o')
    out = args[i + 1]
    del args[i : i + 2]
src = Path(args[0])
im = Image.open(src)
if '--pages' in args:
    h = int(args[args.index('--pages') + 1]) if len(args) > args.index('--pages') + 1 else 1080
    for n, y in enumerate(range(0, im.height, h)):
        p = src.with_name(f'{src.stem}.p{n + 1}.png')
        im.crop((0, y, im.width, min(im.height, y + h))).save(p)
        print(p)
    sys.exit(0)
x, y, w, h = map(int, args[1:5])
s = int(args[5]) if len(args) > 5 else 2
c = im.crop((x, y, x + w, y + h))
c = c.resize((w * s, h * s), Image.NEAREST)
p = Path(out) if out else src.with_name(f'{src.stem}.crop-{x}-{y}.png')
c.save(p)
print(p)
