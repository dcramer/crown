# coin_sheets.py: the pilot's comparison sheets and GIFs, ours (side 0's engine sheet, i.e. blue) against the PixelLab
# sheet recoloured the way the loader does it (side 1 -> side 0 by our own two sheets). Writes coin/sheets/.
import sys, os, json, math
from PIL import Image, ImageDraw, ImageFont
REPO = os.path.abspath('../../../..'); PL = f'{REPO}/public/pl/coin'
OURS = json.load(open('coin/ours/meta.json')); PLM = json.load(open(f'{PL}/meta.json'))
os.makedirs('coin/sheets', exist_ok=True)
GROUND = (58, 70, 52, 255); F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
SETS = {'idle': (0, 1), 'walk': (1, 4), 'attack': (5, 4), 'die': (9, 3)}
TEAM = 0
def lut(look):
    a = Image.open(f'coin/ours/{look}-t1.png').convert('RGBA').getdata(); b = Image.open(f'coin/ours/{look}-t{TEAM}.png').convert('RGBA').getdata()
    votes = {}
    for p, q in zip(a, b):
        if p[3] and q[3]: votes.setdefault(p[:3], {}).setdefault(q[:3], 0); votes[p[:3]][q[:3]] += 1
    return {k: max(v, key=v.get) for k, v in votes.items()}
_pl = {}
def pl_sheet(look):
    if look not in _pl:
        im = Image.open(f'{PL}/{look}.png').convert('RGBA'); m = lut(look); P = im.load()
        for y in range(im.height):
            for x in range(im.width):
                p = P[x, y]
                if p[3] and p[:3] in m: P[x, y] = m[p[:3]] + (255,)
        _pl[look] = im
    return _pl[look]
def frames(look, src, row, action):
    c0, n = SETS[action]
    if src == 'ours':
        m = OURS[f'{look}-t{TEAM}']; s = Image.open(f'coin/ours/{look}-t{TEAM}.png').convert('RGBA'); w, h = m['fw'], m['fh']
        # (on the PixelLab cell, so both line up on the same anchor)
        pm = PLM[look]; out = []
        for i in range(n):
            c = Image.new('RGBA', (pm['fw'], pm['fh'])); c.alpha_composite(s.crop(((c0 + i) * w, row * h, (c0 + i + 1) * w, (row + 1) * h)), (pm['ax'] - m['ax'], pm['ay'] - m['ay'])); out.append(c)
        return out
    m = PLM[look]; s = pl_sheet(look)
    return [s.crop(((c0 + i) * m['fw'], row * m['fh'], (c0 + i + 1) * m['fw'], (row + 1) * m['fh'])) for i in range(n)]

def sheet(rows, out, S):
    rh = [max(f.height for f in fr) * S + 6 for _, fr in rows]; lw = 200
    W = lw + max(sum(f.width * S + 4 for f in fr) for _, fr in rows)
    can = Image.new('RGBA', (W, sum(rh) + 8), GROUND); d = ImageDraw.Draw(can); y = 4
    for (lab, fr), h in zip(rows, rh):
        d.text((6, y + h // 2 - 8), lab, fill=(230, 226, 210, 255), font=F); x = lw
        for f in fr: b = f.resize((f.width * S, f.height * S), Image.NEAREST); can.alpha_composite(b, (x, y + h - 3 - b.height)); x += b.width + 4
        y += h
    can.save(out); print(out, can.size)

def gif(look, out, S=4):
    """ours | PixelLab, walk, attack and death, facing south and east, all looping together."""
    cols = []
    for action in ('walk', 'attack', 'die'):
        for row, dn in ((0, 'S'), (2, 'E')):
            cols.append((f'{action} {dn}', frames(look, 'ours', row, action), frames(look, 'pl', row, action)))
    n = 12; cw = max(f.width for _, a, b in cols for f in a + b) * S; ch = max(f.height for _, a, b in cols for f in a + b) * S
    W = (cw + 6) * len(cols); H = ch * 2 + 40; out_fr = []
    for k in range(n):
        c = Image.new('RGBA', (W + 70, H), GROUND); d = ImageDraw.Draw(c)
        d.text((4, ch // 2), 'ours', fill=(230, 226, 210, 255), font=F); d.text((4, ch + 6 + ch // 2), 'PixelLab', fill=(230, 226, 210, 255), font=F)
        for j, (lab, a, b) in enumerate(cols):
            x = 70 + j * (cw + 6)
            for r, seq in enumerate((a, b)):
                f = seq[min(k, len(seq) - 1)] if lab.startswith('die') else seq[k % len(seq)]
                g = f.resize((f.width * S, f.height * S), Image.NEAREST); c.alpha_composite(g, (x + (cw - g.width) // 2, r * (ch + 6)))
            d.text((x + 4, H - 18), lab, fill=(230, 226, 210, 255), font=F)
        out_fr.append(c.convert('RGB'))
    out_fr[0].save(out, save_all=True, append_images=out_fr[1:], duration=170, loop=0)

if __name__ == '__main__':
    looks = sys.argv[1:] or list(PLM)
    for look in looks: gif(look, f'coin/sheets/{look}.gif')
    # per look: every drawn facing, walk + attack + death, ours over PixelLab, 3x (rows 5-7 are 3-1 mirrored)
    for look in looks:
        rows = [(f'{dn} {src}', [f for a in ('walk', 'attack', 'die') for f in frames(look, src, r, a)])
                for r, dn in enumerate(('S', 'SE', 'E', 'NE', 'N')) for src in ('ours', 'pl')]
        sheet(rows, f'coin/sheets/{look}-3x.png', 3)
    # the roster, facing south and east, in parts of seven looks
    for dn, r in (('south', 0), ('east', 2)):
        for part in range(0, len(looks), 7):
            rows = [(f'{look} {src}', [f for a in ('walk', 'attack', 'die') for f in frames(look, src, r, a)]) for look in looks[part:part + 7] for src in ('ours', 'pl')]
            sheet(rows, f'coin/sheets/roster-{dn}-3x-{part // 7 + 1}.png', 3)
