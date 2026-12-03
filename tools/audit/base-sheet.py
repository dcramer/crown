#!/usr/bin/env python3
"""Sheets and numbers from tools/audit/base-plate.mjs's shots.

  python3 tools/audit/base-sheet.py <shots dir> <out dir> [--compare <before shots dir>]

numbers.json: for each map, people, scene and light (the 3x shots), the base's mean L* over the whole view, its
buildings' mean L* (the pixels that change when the buildings are lifted off), the ground's (the rest), the
buildings' contrast (buildings minus ground), their pop (the mean |L*| step from the ground each building pixel
covers) and their area in art px. Sheets: the six peoples side by side, one
per map, scene, scale and light. With --compare, a before/after sheet of the Company alone (before on top).
"""
import json
import os
import sys

from PIL import Image, ImageDraw

PEOPLES = ['crown', 'horn', 'wild', 'well', 'rime', 'coin']
NAMES = {'crown': 'Empire', 'horn': 'Gnash', 'wild': 'Night Elms', 'well': 'Council', 'rime': 'Rimeswarm', 'coin': 'Company'}


def lstar(rgb):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    r, g, b = rgb
    y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
    return 116 * (y ** (1 / 3) if y > 0.008856 else 7.787 * y + 16 / 116) - 16


LUT = {}


def L(px):
    v = LUT.get(px)
    if v is None:
        v = LUT[px] = lstar(px)
    return v


def measure(full, bare, scale):
    a = Image.open(full).convert('RGB')
    b = Image.open(bare).convert('RGB')
    pa, pb = a.load(), b.load()
    bl = gl = al = dl = 0.0
    bn = gn = 0
    for y in range(a.height):
        for x in range(a.width):
            p, q = pa[x, y], pb[x, y]
            v = L(p)
            al += v
            if max(abs(p[0] - q[0]), abs(p[1] - q[1]), abs(p[2] - q[2])) > 10:
                bl += v
                dl += abs(v - L(q))
                bn += 1
            else:
                gl += v
                gn += 1
    n = a.width * a.height
    return {
        'mean': round(al / n, 1),
        'buildings': round(bl / max(1, bn), 1),
        'ground': round(gl / max(1, gn), 1),
        'contrast': round(bl / max(1, bn) - gl / max(1, gn), 1),
        # how far each building pixel stands from the ground it covers, either way: what makes it pop
        'pop': round(dl / max(1, bn), 1),
        'area': round(bn / scale / scale),
    }


def label(img, text):
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 8 * len(text) + 8, 16], fill=(0, 0, 0))
    d.text((4, 2), text, fill=(255, 255, 255))


def grid(tiles, cols, pad=4, bg=(24, 24, 24)):
    w = max(t.width for t in tiles)
    h = max(t.height for t in tiles)
    rows = (len(tiles) + cols - 1) // cols
    out = Image.new('RGB', (cols * w + (cols + 1) * pad, rows * h + (rows + 1) * pad), bg)
    for i, t in enumerate(tiles):
        out.paste(t, (pad + (i % cols) * (w + pad), pad + (i // cols) * (h + pad)))
    return out


def main():
    args = sys.argv[1:]
    cmp = None
    if '--compare' in args:
        i = args.index('--compare')
        cmp = args[i + 1]
        del args[i : i + 2]
    src, out = args
    os.makedirs(out, exist_ok=True)
    nums = {}
    for name in sorted(os.listdir(src)):
        if not name.endswith('-bare.png'):
            continue
        tag = name[: -len('-bare.png')]
        m, f, scene, s, light = tag.split('-')
        nums[tag] = measure(os.path.join(src, tag + '.png'), os.path.join(src, name), int(s[:-1]))
    with open(os.path.join(out, 'numbers.json'), 'w') as fh:
        json.dump(nums, fh, indent=1)
    for tag, v in nums.items():
        print(f'{tag:32} mean {v["mean"]:5}  buildings {v["buildings"]:5}  ground {v["ground"]:5}  contrast {v["contrast"]:6}  pop {v["pop"]:5}  area {v["area"]}')
    # the six peoples side by side
    shots = set(os.listdir(src))
    for m in ['vale', 'mire']:
        for scene in ['start', 'mid']:
            for s in ['1x', '3x', '4x']:
                for light in ['day', 'night']:
                    tiles = []
                    for f in PEOPLES:
                        n = f'{m}-{f}-{scene}-{s}-{light}.png'
                        if n in shots:
                            t = Image.open(os.path.join(src, n)).convert('RGB')
                            label(t, NAMES[f])
                            tiles.append(t)
                    if len(tiles) == 6:
                        grid(tiles, 6 if s == '1x' or scene == 'start' and s == '3x' else 3).save(os.path.join(out, f'six-{m}-{scene}-{s}-{light}.png'))
    if cmp:
        for m in ['vale', 'mire']:
            for scene in ['start', 'mid']:
                for s in ['1x', '3x', '4x']:
                    for light in ['day', 'night']:
                        n = f'{m}-coin-{scene}-{s}-{light}.png'
                        if os.path.exists(os.path.join(cmp, n)) and n in shots:
                            a = Image.open(os.path.join(cmp, n)).convert('RGB')
                            b = Image.open(os.path.join(src, n)).convert('RGB')
                            label(a, 'before')
                            label(b, 'after')
                            grid([a, b], 1 if a.width > a.height else 2).save(os.path.join(out, f'coin-{m}-{scene}-{s}-{light}.png'))


main()
