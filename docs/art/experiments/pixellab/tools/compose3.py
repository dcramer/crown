# The three finished units (units/*-keyed.png) against ours: side by side, team colour, GIFs, full sheets.
import sys, os, json, math
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont
from teamsim import bake_keyed
GROUND = (58, 70, 52, 255)
FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
META = json.load(open('units/sheets.json'))
OURS = {'hild': ('hild', 36), 'rimeling': ('rimeling', 22), 'pikeneer': ('pikeneer', 26)}
SIDE = {'hild': 0, 'rimeling': 0, 'pikeneer': 1}   # Rimeswarm blue, the Company red, as in the battle shots
COL = {'idle': (0, 1), 'walk': (1, 4), 'attack': (5, 4)}
DIRS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']
_cache = {}
def sheet_img(u, res, side):
    k = (u, res, side)
    if k not in _cache: _cache[k] = bake_keyed(Image.open(f'units/{u}-{res}-keyed.png'), side)
    return _cache[k]
def new(u, res, side, row, col):
    cw, ch = META[u]['cell_2x']
    if res == '1x': cw, ch = cw // 2, ch // 2
    return sheet_img(u, res, side).crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch))
def ours(u, side, row, col):
    n, fw = OURS[u]
    return Image.open(f'ours/{n}-t{side}-sheet.png').convert('RGBA').crop((col * fw, row * fw, (col + 1) * fw, (row + 1) * fw))
def clip(src, u, side, row, action, res=None):
    if action == 'die':
        start, n = 9, (3 if src == 'ours' else 4)
    else: start, n = COL[action]
    return [ours(u, side, row, start + i) if src == 'ours' else new(u, res, side, row, start + i) for i in range(n)]

def sheet(rows, out, label_w=250):
    """rows: [(label, [images], scale)], images bottom-aligned."""
    rh = [max(im.height for im in ims) * s + 10 for _, ims, s in rows]
    W = label_w + max(sum(im.width * s + 6 for im in ims) for _, ims, s in rows) + 8
    can = Image.new('RGBA', (W, sum(rh) + 8), GROUND); dr = ImageDraw.Draw(can); y = 4
    for (lab, ims, s), h in zip(rows, rh):
        if lab.startswith('—'): dr.line((8, y + 2, W - 8, y + 2), fill=(120, 130, 110, 255))
        dr.text((8, y + h // 2 - 8), lab.lstrip('— '), fill=(230, 226, 210, 255), font=FONT); x = label_w
        for im in ims:
            big = im.resize((im.width * s, im.height * s), Image.NEAREST)
            can.alpha_composite(big, (x, y + h - 5 - big.height)); x += big.width + 6
        y += h
    can.save(out); print(out, can.size)

# ---- outputs
# 1. Facings, same on-screen size: ours and the 1x downscale at 4x, the 2x art at 2x
rows = []
for u in OURS:
    s = SIDE[u]
    rows += [(f'— {u}: ours, drawn in code @4x', [ours(u, s, r, 0) for r in range(8)], 4),
             (f'{u}: PixelLab, 1x downscale @4x', [new(u, '1x', s, r, 0) for r in range(8)], 4),
             (f'{u}: PixelLab, 2x art @2x', [new(u, '2x', s, r, 0) for r in range(8)], 2)]
sheet(rows, 'sheets/units-facings.png')

# 2. Team colour: sides 0, 1, 3 (and 4 for ours where exported), south and east idle
rows = []
for u in OURS:
    rows += [(f'— {u}: ours (engine bake)', [ours(u, t, r, 0) for r in (0, 2) for t in (0, 1, 3)], 3),
             (f'{u}: PixelLab 1x, same bake', [new(u, '1x', t, r, 0) for r in (0, 2) for t in (0, 1, 3)], 3),
             (f'{u}: PixelLab 2x, same bake', [new(u, '2x', t, r, 0) for r in (0, 2) for t in (0, 1, 3)], 3 if u != 'hild' else 2)]
sheet(rows, 'sheets/units-team-colour.png')

# 3. Animations: every action, south and east, ours vs 1x vs 2x
for u in OURS:
    s = SIDE[u]; rows = []
    for a in ('walk', 'attack', 'die'):
        for r, d in ((0, 'S'), (2, 'E')):
            rows += [(f'— {a} {d}: ours @4x', clip('ours', u, s, r, a), 4),
                     (f'{a} {d}: 1x @4x', clip('new', u, s, r, a, '1x'), 4),
                     (f'{a} {d}: 2x @2x', clip('new', u, s, r, a, '2x'), 2)]
    sheet(rows, f'sheets/units-{u}-anims.png')

def gif(cols, out, ms):
    n = 1
    for _, fr, _ in cols: n = n * len(fr) // math.gcd(n, len(fr))
    cw = [max(f.width for f in fr) * s for _, fr, s in cols]; ch = max(max(f.height for f in fr) * s for _, fr, s in cols) + 22
    frames = []
    for k in range(n):
        can = Image.new('RGBA', (sum(cw) + 10 * len(cols), ch), GROUND); dr = ImageDraw.Draw(can); x = 0
        for (lab, fr, s), w in zip(cols, cw):
            f = fr[k % len(fr)]; big = f.resize((f.width * s, f.height * s), Image.NEAREST)
            can.alpha_composite(big, (x + (w - big.width) // 2, ch - 22 - big.height)); dr.text((x + 4, ch - 18), lab, fill=(230, 226, 210, 255), font=FONT); x += w + 10
        frames.append(can.convert('RGB'))
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=ms, loop=0)
for u in OURS:
    s = SIDE[u]
    for a, ms in (('walk', 150), ('attack', 150), ('die', 220)):
        cols = []
        for r, d in ((0, 'S'), (2, 'E')):
            cols += [(f'ours {d}', clip('ours', u, s, r, a), 4), (f'1x {d}', clip('new', u, s, r, a, '1x'), 4), (f'2x {d}', clip('new', u, s, r, a, '2x'), 2)]
        gif(cols, f'sheets/units-{u}-{a}.gif', ms)
print('gifs done')

# 4. The whole engine-format sheet at the unit's side, for the record
for u in OURS:
    for res, sc in (('2x', 2), ('1x', 4)):
        im = sheet_img(u, res, SIDE[u]); bg = Image.new('RGBA', im.size, GROUND); bg.alpha_composite(im)
        bg.resize((im.width * sc, im.height * sc), Image.NEAREST).save(f'units/{u}-{res}-preview.png')
