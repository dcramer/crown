# value.py [id ...]: each generated building's mean value against ours (tools/gen-art/<PEOPLE>/ours, PEOPLE defaults to crown), over the greys and
# creams (stone, plaster, slate: not dye, gold or wood), and the share of the broad surface above our second-lightest
# grey. The art director's bar: within about 15% of ours. Run from the repo root.
import sys, json
from PIL import Image
import os
F = os.environ.get('PEOPLE', 'crown'); G = f'public/gen/{F}'; O = f'tools/gen-art/{F}/ours'
meta = json.load(open(G + '/meta.json'))['buildings']
def stats(path):
    im = Image.open(path).convert('RGBA'); px = im.getdata()
    L = []
    for r, g, b, a in px:
        if a < 128 or (r == 255 and g == 0 and 240 <= b <= 245): continue
        mx, mn = max(r, g, b), min(r, g, b)
        if mx and (mx - mn) / mx >= 0.3: continue
        L.append((0.299 * r + 0.587 * g + 0.114 * b) / 255)
    return L
rows = []
for id in (sys.argv[1:] or sorted(meta)):
    g, o = stats(f'{G}/{id}.png'), stats(f'{O}/{id}.png')
    if not g or not o: continue
    mg, mo = sum(g) / len(g), sum(o) / len(o)
    top = sorted(set(round(v, 3) for v in o))
    cap = top[-2] if len(top) > 1 else top[-1]
    over = sum(v > cap + 0.01 for v in g) / len(g)
    rows.append((mg / mo, id, mo, mg, over))
for r, id, mo, mg, over in sorted(rows, reverse=True):
    print(f'{id:16} ours {mo:.3f} gen {mg:.3f} ratio {r:.2f} above-cap {over:.0%}' + ('  <-- pale' if r > 1.15 else ''))
