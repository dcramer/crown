#!/usr/bin/env python3
"""Status strips (tools/audit/status-plate.mjs), one row of eight moments per status and capture folder.

    python3 tools/audit/status-sheet.py out.png <scale> label=dir [label=dir ...] [--only frozen,chill] [--zoom n]

Each status gets one strip per folder, in the order given (before first, then after), labelled on the left.
`--zoom` enlarges every crop by a whole factor, nearest-neighbour (a 1x crop is small to read).
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

args = sys.argv[1:]
only = None
zoom = 1
if '--only' in args:
    i = args.index('--only')
    only = args[i + 1].split(',')
    del args[i : i + 2]
if '--zoom' in args:
    i = args.index('--zoom')
    zoom = int(args[i + 1])
    del args[i : i + 2]
out, scale = args[0], args[1]
runs = [(a.split('=', 1)[0], Path(a.split('=', 1)[1])) for a in args[2:]]
STATUSES = ['frozen', 'chill', 'rooted', 'dazed', 'rout', 'stampede', 'bloodrage', 'drummed', 'ward', 'stride', 'slap']
MOMENTS = ['0.05', '0.4', '1.0', '1.6', '2.2', '2.8', '3.15', '3.6']
sts = [s for s in STATUSES if not only or s in only]
first = Image.open(runs[0][1] / f'{sts[0]}-{scale}x-0.png')
cw, ch = first.width * zoom, first.height * zoom
LW, TH, GAP = 150, 22, 4
W = LW + len(MOMENTS) * (cw + GAP)
H = TH + len(sts) * (len(runs) * (ch + GAP) + 10)
sheet = Image.new('RGB', (W, H), (20, 20, 24))
d = ImageDraw.Draw(sheet)
for i, m in enumerate(MOMENTS):
    d.text((LW + i * (cw + GAP) + 4, 5), f't = {m} s', fill=(230, 230, 230))
y = TH
for s in sts:
    for label, folder in runs:
        d.text((6, y + 4), s, fill=(240, 220, 160))
        d.text((6, y + 20), label, fill=(200, 200, 200))
        for i in range(len(MOMENTS)):
            p = folder / f'{s}-{scale}x-{i}.png'
            if p.exists():
                im = Image.open(p).convert('RGB')
                if zoom > 1:
                    im = im.resize((im.width * zoom, im.height * zoom), Image.NEAREST)
                sheet.paste(im, (LW + i * (cw + GAP), y))
        y += ch + GAP
    y += 10
sheet.save(out)
print(out, sheet.size)
