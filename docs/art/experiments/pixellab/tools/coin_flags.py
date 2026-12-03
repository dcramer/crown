# coin_flags.py: clips to look at (and likely re-roll) in the processed PixelLab sheets, by two numbers per frame against
# the idle cell: how many pixels it has (a smoke puff or a ring grows it) and how much of it is pale (a washed-out man).
#   python3 tools/coin_flags.py [looks]
import sys, json, os
from PIL import Image
REPO = os.path.abspath('../../../..'); PL = f'{REPO}/public/pl/coin'; M = json.load(open(f'{PL}/meta.json'))
SETS = {'walk': (1, 4), 'attack': (5, 4), 'die': (9, 3)}; DIRS = {0: 'south', 1: 'south-east', 2: 'east', 3: 'north-east', 4: 'north'}
def stats(im):
    px = [p for p in im.getdata() if p[3]]
    pale = sum(1 for p in px if (0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]) / 255 > 0.6)
    return len(px), pale / max(1, len(px))
for look in (sys.argv[1:] or sorted(M)):
    m = M[look]; s = Image.open(f'{PL}/{look}.png').convert('RGBA'); w, h = m['fw'], m['fh']
    cell = lambda r, c: s.crop((c * w, r * h, (c + 1) * w, (r + 1) * h))
    for r, dn in DIRS.items():
        n0, p0 = stats(cell(r, 0))
        for act, (c0, n) in SETS.items():
            worst = []
            for i in range(n):
                k, p = stats(cell(r, c0 + i))
                grow = k / max(1, n0)
                if (act != 'die' and grow > 1.6) or (act == 'die' and grow > 2.2) or p > p0 + 0.15: worst.append(f'f{i} px x{grow:.2f} pale {p:.2f}/{p0:.2f}')
            if worst: print(f'{look:11s} {act:6s} {dn:10s}', '; '.join(worst))
