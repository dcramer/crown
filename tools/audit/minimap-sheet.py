#!/usr/bin/env python3
"""
Measure and lay out minimap.mjs captures, before beside after.

  python3 tools/audit/minimap-sheet.py BEFORE_DIR AFTER_DIR OUT_DIR [--maps vale,winter] [--de 12]

speckle: lone pixels per 1000 minimap px, a lone pixel being one whose colour differs from all four of its
neighbours by more than --de (CIE76 dE in L*a*b*). Measured on the canvas as the HUD draws it (`reveal`: the
whole map seen, so the fog's dimming doesn't hide it) and on `fog`. Writes `speckle.json` and per map a sheet:
rows reveal, fog, night; before left, after right; each at 1:1 and 3x nearest-neighbour.
"""
import json
import sys

from PIL import Image, ImageDraw

args = sys.argv[1:]


def opt(n, d):
    if n in args:
        i = args.index(n)
        v = args[i + 1]
        del args[i : i + 2]
        return v
    return d


de = float(opt("--de", "12"))
maps = opt("--maps", "vale,winter,march,waste,crown,ring,moot,longice,mire,tithe,wheel,hearth,sherds").split(",")
before, after, out = args[:3]


def lab(c, memo={}):
    if c in memo:
        return memo[c]
    v = [x / 255 for x in c]
    v = [((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in v]
    X = (0.4124 * v[0] + 0.3576 * v[1] + 0.1805 * v[2]) / 0.95047
    Y = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
    Z = (0.0193 * v[0] + 0.1192 * v[1] + 0.9505 * v[2]) / 1.08883
    f = [t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116 for t in (X, Y, Z)]
    memo[c] = r = (116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2]))
    return r


def speckle(path):
    im = Image.open(path).convert("RGB")
    w, h = im.size
    px = im.load()
    L = [[lab(px[x, y]) for x in range(w)] for y in range(h)]
    d2 = de * de
    far = lambda a, b: (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 > d2
    lone = 0
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            c = L[y][x]
            if far(c, L[y - 1][x]) and far(c, L[y + 1][x]) and far(c, L[y][x - 1]) and far(c, L[y][x + 1]):
                lone += 1
    return round(lone * 1000 / ((w - 2) * (h - 2)), 1)


res = {}
for m in maps:
    res[m] = {k: [speckle(f"{d}/{m}-{k}.png") for d in (before, after)] for k in ("reveal", "fog")}
    rows = []
    for k in ("reveal", "fog", "night"):
        ims = [Image.open(f"{d}/{m}-{k}.png").convert("RGB") for d in (before, after)]
        w, h = ims[0].size
        row = Image.new("RGB", (2 * (w + 3 * w) + 60, 3 * h + 20), (24, 22, 20))
        x = 0
        for im in ims:
            row.paste(im, (x, 20))
            row.paste(im.resize((3 * w, 3 * h), Image.NEAREST), (x + w + 10, 20))
            x += 4 * w + 40
        ImageDraw.Draw(row).text((4, 4), f"{m} {k}: before (1:1, 3x) | after (1:1, 3x)" + (f"   speckle {res[m][k][0]} -> {res[m][k][1]} /1000 px" if k in res[m] else ""), fill=(230, 220, 200))
        rows.append(row)
    sheet = Image.new("RGB", (rows[0].width, sum(r.height for r in rows)), (24, 22, 20))
    y = 0
    for r in rows:
        sheet.paste(r, (0, y))
        y += r.height
    sheet.save(f"{out}/{m}.png")
    print(m, json.dumps(res[m]))
json.dump(res, open(f"{out}/speckle.json", "w"), indent=1)
