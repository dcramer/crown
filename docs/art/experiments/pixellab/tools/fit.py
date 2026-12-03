# fit.py dir... : engine-fit numbers per sprite set (all PNGs under each dir, frames included)
# - alpha: only 0/255 is clean (our batch draws hard cut-outs)
# - team key: magenta pixels (hue 280-330, sat>=.5) we could key to TEAM_KEY
# - team-band: pixels at hue 165-245 sat>=.3 — mw.ts toTeamHue repaints these for sides 2-7 (would recolour non-team art)
# - red: r>1.45g,1.45b,90 — mw.ts toCyan turns these cyan for side 0
# - colours, and isolated pixels (opaque, no 4-neighbour of the same colour: noise/AA proxy)
import sys, glob, colorsys, os, json
from PIL import Image
res = {}
for d in sys.argv[1:]:
    files = sorted(glob.glob(os.path.join(d, '**', '*.png'), recursive=True))
    tot = dict(files=len(files), px=0, semi=0, key=0, band=0, red=0, iso=0)
    cols = set()
    for f in files:
        im = Image.open(f).convert('RGBA'); w, h = im.size; P = im.load()
        for y in range(h):
            for x in range(w):
                r, g, b, a = P[x, y]
                if a == 0: continue
                if a < 255: tot['semi'] += 1
                tot['px'] += 1; cols.add((r, g, b))
                hh, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255); hd = hh * 360
                if 280 <= hd <= 335 and s >= .5 and v > .25: tot['key'] += 1
                elif 165 <= hd <= 245 and s >= .3 and v >= .12: tot['band'] += 1
                if r > 1.45 * g and r > 1.45 * b and r > 90 and not (280 <= hd <= 335): tot['red'] += 1
                same = sum(1 for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)) if 0 <= x+dx < w and 0 <= y+dy < h and P[x+dx, y+dy] == P[x, y])
                if same == 0: tot['iso'] += 1
    tot['colours'] = len(cols)
    for k in ('key', 'band', 'red', 'iso', 'semi'): tot[k + '%'] = round(100 * tot[k] / max(1, tot['px']), 1)
    res[d] = tot
    print(d, {k: tot[k] for k in ('files', 'colours', 'semi%', 'key%', 'band%', 'red%', 'iso%')})
