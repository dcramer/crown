#!/usr/bin/env python3
"""
walk-seq.mjs's shots as one sheet per people (Python 3 + Pillow), pixels 1:1: each unit's row is its march, cut from
the same patch of ground in every shot (the camera held still), before on the left and after on the right. A planted
foot keeps its place on the ground from shot to shot; a sliding one drifts.

  python3 tools/audit/walk-sheet.py before/ after/ sheets/ [--f crown,horn] [--label "a tenth of a second"]
"""
import json
import os
import sys
from PIL import Image, ImageDraw, ImageFont

args = sys.argv[1:]
only = None
if '--f' in args:
    i = args.index('--f')
    only = args[i + 1].split(',')
    del args[i:i + 2]
label = 'a fifteenth of a second a frame'
if '--label' in args:
    i = args.index('--label')
    label = args[i + 1]
    del args[i:i + 2]
before, after, dst = args
os.makedirs(dst, exist_ok=True)


def font(n):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', '/usr/share/fonts/TTF/DejaVuSansMono.ttf']:
        if os.path.exists(p):
            return ImageFont.truetype(p, n)
    return ImageFont.load_default()


F = font(14)
CW, CH, LAB, GAP = 168, 150, 110, 24
for f in only or ['crown', 'horn', 'wild', 'well', 'coin', 'rime']:
    sides = []
    for d in (before, after):
        at = json.load(open(f'{d}/{f}-walk.json'))
        shots = {}
        for x in sorted(os.listdir(d)):
            if x.startswith(f'{f}-walk-') and x.endswith('.png'):
                shots.setdefault(int(x.split('-')[2]), []).append(Image.open(f'{d}/{x}').convert('RGB'))
        sides.append((at, shots))
    n = len(sides[0][1][0])
    units = sides[0][0]
    W = LAB + 2 * n * CW + GAP
    H = 30 + len(units) * CH
    sheet = Image.new('RGB', (W, H), (38, 40, 31))
    dr = ImageDraw.Draw(sheet)
    dr.text((6, 8), f'{f}: each unit marching east, {label}, the camera still. Before (left) | after (right).', fill=(232, 224, 200), font=F)
    for r, u in enumerate(units):
        y = 30 + r * CH
        dr.text((6, y + CH // 2 - 8), u['key'], fill=(240, 216, 144), font=F)
        for s, (at, shots) in enumerate(sides):
            v = at[r]
            box = (v['x'] - 50, v['y'] - CH + 20, v['x'] - 50 + CW, v['y'] + 20)
            for j, im in enumerate(shots[v['shot']]):
                x = LAB + s * (n * CW + GAP) + j * CW
                sheet.paste(im.crop(box), (x, y))
                dr.line([(x, y), (x, y + CH - 1)], fill=(38, 40, 31))
    sheet.save(f'{dst}/{f}-walk.png')
    print(f'{dst}/{f}-walk.png')
