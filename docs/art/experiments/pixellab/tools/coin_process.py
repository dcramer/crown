# coin_process.py [look ...]: each Company look's PixelLab clips (coin/raw/<look>) -> an engine sheet in side 1's colours,
# public/pl/coin/<look>.png + meta.json, the layout unitSheet uses: 8 facing rows (S, SE, E, NE, N, then NW, W, SW
# mirrored from NE, E, SE) x idle 1 | walk 4 | attack 4 | die 3. The idle is ours as it is. Every clip is registered
# on its frame 0 (our own idle, imported at 2x): halved back to our grid (oursanim.phase/halve), snapped to the
# colours of our own sheet, placed by where frame 0 matches our idle, walk and attack held on our idle's foot line.
import sys, os, glob, json
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageOps
from oursanim import phase, halve
REPO = os.path.abspath('../../../..'); OUT = f'{REPO}/public/pl/coin'; os.makedirs(OUT, exist_ok=True)
META = json.load(open('coin/ours/meta.json'))
DIRS = ['south', 'south-east', 'east', 'north-east', 'north']
MX, MT = 3, 6  # the cell grows by 3 px a side and 6 on top
DIE = [2, 3, 4]

def clip_dir(raw, action, d):
    # (a re-rolled clip, coin/rerolls.json, lands in <look>/reroll/ and wins over the first take)
    for c in sorted(glob.glob(f'{raw}/*/animations/*/{d}'), key=lambda c: '/reroll/' not in c):
        if os.path.basename(os.path.dirname(c)).split('_')[0].split(' ')[0] == action: return c
    return None

def luma(p): return (.299 * p[0] + .587 * p[1] + .114 * p[2]) / 255

def strip_effects(im):
    """v3 draws smoke, swooshes and muzzle flashes whatever the prompt says: drop every 8-connected cluster apart
    from the figure that is mostly pale (an effect) or a speck under 4 px. The figure is the largest cluster."""
    im = im.copy(); P = im.load(); w, h = im.size; dropped = 0
    # a pale pixel the figure owns (a face, a highlight, a pike's point) touches a darker one; a puff or a swoosh doesn't
    for _ in range(2):
        kill = [(x, y) for y in range(h) for x in range(w) if P[x, y][3] and luma(P[x, y]) > .6
                and not any(0 <= x + dx < w and 0 <= y + dy < h and P[x + dx, y + dy][3] and luma(P[x + dx, y + dy]) <= .6
                            for dx in (-1, 0, 1) for dy in (-1, 0, 1))]
        for x, y in kill: P[x, y] = (0, 0, 0, 0)
        dropped += len(kill)
    seen = set(); comps = []
    for y in range(h):
        for x in range(w):
            if not P[x, y][3] or (x, y) in seen: continue
            st = [(x, y)]; seen.add((x, y)); comp = []
            while st:
                cx, cy = st.pop(); comp.append((cx, cy))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        X, Y = cx + dx, cy + dy
                        if 0 <= X < w and 0 <= Y < h and (X, Y) not in seen and P[X, Y][3]: seen.add((X, Y)); st.append((X, Y))
            comps.append(comp)
    if not comps: return im, 0
    comps.sort(key=len, reverse=True); out = im.copy(); O = out.load()
    for comp in comps[1:]:
        pale = sum(luma(P[x, y]) > .6 for x, y in comp) / len(comp)
        if len(comp) < 4 or pale > .5:
            for x, y in comp: O[x, y] = (0, 0, 0, 0)
            dropped += len(comp)
    return out, dropped

def register(f0, ours):
    """(dx, dy): where our idle cell sits in the halved frame 0 (most pixels equal)."""
    O = ours.load(); F = f0.load(); best = (-1, 0, 0)
    pts = [(x, y, O[x, y]) for y in range(ours.height) for x in range(ours.width) if O[x, y][3]]
    for dy in range(0, f0.height - ours.height + 1):
        for dx in range(0, f0.width - ours.width + 1):
            s = sum(1 for x, y, p in pts if F[x + dx, y + dy][:3] == p[:3] and F[x + dx, y + dy][3])
            if s > best[0]: best = (s, dx, dy)
    return best[1], best[2], best[0] / max(1, len(pts))

# clips where no take was good enough (coin/rerolls.json "ours"): the sheet keeps our posed frames
KEEP_OURS = {tuple(e[:3]) for e in json.load(open('coin/rerolls.json')).get('ours', [])} if os.path.exists('coin/rerolls.json') else set()

def build(look, report):
    m = META[f'{look}-t1']; fw, fh = m['fw'], m['fh']
    sheet = Image.open(f'coin/ours/{look}-t1.png').convert('RGBA')
    pal = sorted({p[:3] for p in sheet.getdata() if p[3]}); memo = {}
    W, H = fw + 2 * MX, fh + MT
    raw = f'coin/raw/{look}'; rows = []; info = {}
    for r, d in enumerate(DIRS):
        ours = sheet.crop((0, r * fh, fw, (r + 1) * fh)); foot = ours.getbbox()[3] + MT
        idle = Image.new('RGBA', (W, H)); idle.alpha_composite(ours, (MX, MT)); row = [idle]
        for action, take in (('walk', [1, 2, 3, 4]), ('attack', [1, 2, 3, 4]), ('die', DIE)):
            cd = clip_dir(raw, action, d)
            if not cd or (look, action, d) in KEEP_OURS:  # not generated, or no take worth keeping: our own frames
                c0 = {'walk': 1, 'attack': 5, 'die': 9}[action]
                for i in range(len(take)):
                    c = Image.new('RGBA', (W, H)); c.alpha_composite(sheet.crop(((c0 + i) * fw, r * fh, (c0 + i + 1) * fw, (r + 1) * fh)), (MX, MT)); row.append(c)
                info[f'{action} {d}'] = 'ours'; continue
            fr = [Image.open(f).convert('RGBA') for f in sorted(glob.glob(f'{cd}/*.png'))]
            ph = [phase(f) for f in fr]; sm = [halve(f, p[1], p[2], pal, memo) for f, p in zip(fr, ph)]
            dx, dy, fit = register(sm[0], ours)
            fx = 0
            for i in take:
                f, n = strip_effects(sm[i]); fx += n
                f = f.crop((dx - MX, dy - MT, dx - MX + W, dy - MT + H))
                if action != 'die' and f.getbbox():
                    g = Image.new('RGBA', (W, H)); g.alpha_composite(f, (0, foot - f.getbbox()[3])); f = g
                row.append(f)
            info[f'{action} {d}'] = dict(fit=round(fit, 2), grid=[round(p[0], 2) for p in ph], effects_px=fx)
        rows.append(row)
    rows += [[ImageOps.mirror(c) for c in rows[k]] for k in (3, 2, 1)]
    out = Image.new('RGBA', (W * 12, H * 8))
    for r, row in enumerate(rows):
        for c, im in enumerate(row): out.alpha_composite(im, (c * W, r * H))
    out.save(f'{OUT}/{look}.png')
    report[look] = dict(meta=dict(fw=W, fh=H, ax=m['ax'] + MX, ay=m['ay'] + MT, cols=12, rows=8), clips=info)

if __name__ == '__main__':
    looks = sys.argv[1:] or sorted(os.path.basename(p) for p in glob.glob('coin/raw/*') if os.path.isdir(p))
    rp = 'coin/report.json'; report = json.load(open(rp)) if os.path.exists(rp) else {}
    for look in looks: build(look, report); print(look, {k: v if v == 'ours' else v['fit'] for k, v in report[look]['clips'].items()})
    json.dump(report, open(rp, 'w'), indent=1)
    json.dump({k: v['meta'] for k, v in sorted(report.items())}, open(f'{OUT}/meta.json', 'w'), indent=1)
