#!/usr/bin/env python3
"""
roster-fight.mjs's shots as one sheet per people (Python 3 + Pillow), pixels 1:1:

  <f>-fight.png  by day, then at night: the armies drawn up at 3x with every unit's key written under its feet,
                 contact and the melee at 3x; then the melee at 1x by day and at night, as shot and enlarged 3x
                 (nearest) so the 1x pixels can be read
  <f>-seq.png    the day melee at 3x, a tenth of a second a frame (when roster-fight ran with --seq)

  python3 tools/audit/roster-sheet.py shots/ sheets/ [--f crown,horn]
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
src, dst = args[0], args[1]
os.makedirs(dst, exist_ok=True)


def font(n):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', '/usr/share/fonts/TTF/DejaVuSansMono.ttf']:
        if os.path.exists(p):
            return ImageFont.truetype(p, n)
    return ImageFont.load_default()


F12, F20 = font(12), font(20)
CW, CH = 1200, 720  # a 3x crop round the field's middle
BG = (30, 32, 26)


def crop(path, mid, w, h):
    im = Image.open(path).convert('RGB')
    x, y = mid['x'], mid['y']
    x0 = max(0, min(im.width - w, x - w // 2))
    y0 = max(0, min(im.height - h, y - h // 2))
    return im.crop((x0, y0, x0 + w, y0 + h)), (x0, y0)


def labelled(path, mid, units):
    im, (x0, y0) = crop(path, mid, CW, CH)
    d = ImageDraw.Draw(im)
    for u in units:
        x, y = u['x'] - x0, u['y'] - y0 + 6
        t = u['key']
        w = d.textlength(t, font=F12)
        col = (200, 220, 255) if u['team'] == 0 else (255, 200, 190)
        d.text((x - w / 2, y), t, font=F12, fill=col, stroke_width=2, stroke_fill=(0, 0, 0))
    return im


def head(im, t):
    d = ImageDraw.Draw(im)
    d.text((8, 6), t, font=F20, fill=(232, 224, 200), stroke_width=2, stroke_fill=(0, 0, 0))
    return im


names = sorted({n.split('-lineup.json')[0] for n in os.listdir(src) if n.endswith('-lineup.json') and '-night' not in n})
for name in names:
    f, e = name.split('-')[:2]
    if only and f not in only:
        continue
    rows = []
    for tag in ['', '-night']:
        n = name + tag
        if not os.path.exists(f'{src}/{n}-mid.json'):
            continue
        mid = json.load(open(f'{src}/{n}-mid.json'))
        units = json.load(open(f'{src}/{n}-lineup.json'))
        when = 'night' if tag else 'day'
        rows.append([
            head(labelled(f'{src}/{n}-lineup-3x.png', mid['lineup-3x'], units), f'{f} (blue) v {e} (red), {when}: drawn up, 3x'),
            head(crop(f'{src}/{n}-contact-3x.png', mid['contact-3x'], CW, CH)[0], f'{when}: contact, 3x'),
            head(crop(f'{src}/{n}-melee-3x.png', mid['melee-3x'], CW, CH)[0], f'{when}: the melee, 3x'),
        ])
    # the 1x melee: as shot (600x360), and its middle enlarged 3x
    ones = []
    for tag in ['', '-night']:
        n = name + tag
        if not os.path.exists(f'{src}/{n}-mid.json'):
            continue
        m = json.load(open(f'{src}/{n}-mid.json'))['melee-1x']
        shot, _ = crop(f'{src}/{n}-melee-1x.png', m, 600, 360)
        big, _ = crop(f'{src}/{n}-melee-1x.png', m, 200, 120)
        ones.append(head(shot, f"{'night' if tag else 'day'}: 1x"))
        ones.append(head(big.resize((600, 360), Image.NEAREST), f"{'night' if tag else 'day'}: 1x, enlarged 3x"))
    W = 3 * CW + 4 * 8
    H = len(rows) * (CH + 8) + 8 + 360 + 8
    sheet = Image.new('RGB', (W, H), BG)
    for r, row in enumerate(rows):
        for c, im in enumerate(row):
            sheet.paste(im, (8 + c * (CW + 8), 8 + r * (CH + 8)))
    for i, im in enumerate(ones):
        sheet.paste(im, (8 + i * (600 + 8), 8 + len(rows) * (CH + 8)))
    sheet.save(f'{dst}/{f}-fight.png', optimize=True)
    print(f'{dst}/{f}-fight.png')
    seq = sorted(x for x in os.listdir(src) if x.startswith(f'{name}-seq-day-'))
    if seq:
        mid = json.load(open(f'{src}/{name}-mid.json'))['melee-3x']
        SW, SH = 720, 450
        cols = 4
        s = Image.new('RGB', (cols * (SW + 6) + 6, ((len(seq) + cols - 1) // cols) * (SH + 6) + 6), BG)
        for i, x in enumerate(seq):
            im = head(crop(f'{src}/{x}', mid, SW, SH)[0], f'{f} v {e}, melee +{(i + 1) / 10:.1f}s')
            s.paste(im, (6 + (i % cols) * (SW + 6), 6 + (i // cols) * (SH + 6)))
        s.save(f'{dst}/{f}-seq.png', optimize=True)
        print(f'{dst}/{f}-seq.png')
