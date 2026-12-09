# A look derived from a generated one by processing only, no PixelLab call (the coordinator's budget rule, 2026-12-08:
# a look is generated where it differs in silhouette or kit seen at play size, derived where it differs by colour or a
# detail too small to see). The Company's squad men are each the squad's first man in another coat.
#   PEOPLE=coin python3 tools/gen-art/derive.py [id...]   ->  public/gen/<people>/<id>.png + its meta.json entry
# For each look with `derive` (the base look's id) in <people>/prompts.json units:
# - `"how": "coat"`: the base's generated sheet recoloured. Our two men are the same doll, so where their poses match
#   each of the base man's colours maps to one of the other's (his coat, sleeves, patch, legs); the generated idle,
#   drawn over our doubled idle, says which of its colours stands for which of ours. Every generated texel of a colour
#   that changes is shifted by our two colours' difference, so its shading stays and the cloth turns. A frame of a walk
#   is the base's frame that ours matches in shape: a man a beat on in his stride (companyLook.ts) is a beat on in his.
# - `"how": "over"`: the base's generated sheet with what our look changes from our base laid over it, doubled (a gun
#   set up from its limber, a camp wagon's load), as genArt.ts genWork does for a working building.
import colorsys, json, os, sys
from collections import Counter, defaultdict
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
people = os.environ.get('PEOPLE', 'crown')
OURS = os.path.join(here, people, 'ours')
OUT = os.path.join(here, '..', '..', 'public', 'gen', people)
prompts = json.load(open(os.path.join(here, people, 'prompts.json')))
ours = json.load(open(os.path.join(OURS, 'meta.json')))['units']
meta_path = os.path.join(OUT, 'meta.json')
meta = json.load(open(meta_path))


def cols(sets):
    at, out = 0, {}
    for s in sets:
        out[s['action']] = (at, s['n'])
        at += s['n']
    return out


def frames(id):
    """Our frames [row][col] as pixel lists, and which texels are team paint (side 1's sheet against side 0's)."""
    m = ours[id]
    a = Image.open(os.path.join(OURS, f'{id}.png')).convert('RGBA')
    b = Image.open(os.path.join(OURS, f'{id}-t0.png')).convert('RGBA')
    w, h = m['w'], m['h']
    grid, team = [], []
    for r in range(a.height // h):
        row, trow = [], []
        for c in range(a.width // w):
            box = (c * w, r * h, (c + 1) * w, (r + 1) * h)
            fa, fb = list(a.crop(box).getdata()), list(b.crop(box).getdata())
            row.append(fa)
            trow.append([pa[3] > 0 and pa != pb for pa, pb in zip(fa, fb)])
        grid.append(row)
        team.append(trow)
    return grid, team, w, h


def key(p):
    return p[3] and p[0] == 255 and p[1] == 0 and 0xf0 <= p[2] <= 0xf5


def shift(p, o, q):
    """p turned as our o turns to q: hue moved by theirs, chroma scaled by theirs, value kept near its own (the take
    is darker than ours, and a pale texel misread at an edge, a brim over our coat, stays pale)."""
    h, s, v = colorsys.rgb_to_hsv(*(c / 255 for c in p[:3]))
    ho, so, vo = colorsys.rgb_to_hsv(*(c / 255 for c in o))
    hq, sq, vq = colorsys.rgb_to_hsv(*(c / 255 for c in q))
    if so < 0.08:
        s2, h2 = min(1, s + (sq - so) * (1 - v)), hq
    else:
        # (the take's cloth is darker and duller than ours: it takes our new colour's hue outright, and half of its chroma)
        s2, h2 = min(1, 0.5 * s + 0.5 * sq), hq
    v2 = min(1, v * max(0.85, min(1.15, (vq / vo) ** 0.5 if vo else 1)))
    return tuple(round(c * 255) for c in colorsys.hsv_to_rgb(h2, s2, v2)) + (255,)


def shape(p, q):
    return sum((a[3] > 0) != (b[3] > 0) for a, b in zip(p, q))


only = sys.argv[1:]
for id, u in prompts['units'].items():
    base = u.get('derive')
    if not base or (only and id not in only):
        continue
    how = u.get('how', 'coat')
    gm = meta['units'][base]
    G = Image.open(os.path.join(OUT, f'{base}.png')).convert('RGBA')
    W, H = gm['fw'], gm['fh']
    B, BT, w, h = frames(base)
    V, VT, _, _ = frames(id)
    gc, oc = cols(gm['sets']), cols(ours[base]['sets'])
    rows = gm['rows']

    if how == 'coat':
        # the generated colours, from the idles (drawn over our doubled idle): one is cloth that turns where, under
        # most of its texels, our two men differ, and it turns as ours does there (our base colour -> this man's)
        chg, same = defaultdict(Counter), Counter()
        i0 = oc['idle'][0]
        for r in range(5):
            f = G.crop((0, r * H, W, (r + 1) * H)).load()
            b, v = B[r][i0], V[r][i0]
            for y in range(H):
                for x in range(W):
                    p = f[x, y]
                    if not p[3] or key(p):
                        continue
                    i = (y >> 1) * w + (x >> 1)
                    if i >= len(b) or not b[i][3] or not v[i][3] or BT[r][i0][i] or VT[r][i0][i]:
                        continue
                    if b[i] != v[i]:
                        chg[p[:3]][(b[i][:3], v[i][:3])] += 1
                    else:
                        same[p[:3]] += 1
        cls = {}
        for g in set(chg) | set(same):
            n = sum(chg[g].values())
            cls[g] = chg[g].most_common(1)[0][0] if n > same[g] else None
        known = list(cls)

        def classify(g):
            if g not in cls:
                near = min(known, key=lambda k: sum((a - b) ** 2 for a, b in zip(k, g)))
                cls[g] = cls[near] if sum((a - b) ** 2 for a, b in zip(near, g)) < 24 * 24 else None
            return cls[g]

    out = Image.new('RGBA', G.size, (0, 0, 0, 0))
    changed = 0
    for r in range(rows):
        for action, (g0, gn) in gc.items():
            o0, on = oc[action]
            for j in range(gn):
                v = V[r][o0 + min(j, on - 1)]
                # the base frame closest in shape, this one on a tie: the same pose, a beat on or not
                src = min(range(min(gn, on)), key=lambda k: (shape(B[r][o0 + k], v), k != j)) if gn > 1 else 0
                f = G.crop(((g0 + src) * W, r * H, (g0 + src + 1) * W, (r + 1) * H))
                px = f.load()
                b = B[r][o0 + min(src, on - 1)]
                for y in range(H):
                    for x in range(W):
                        if how == 'over':
                            i = (y >> 1) * w + (x >> 1)
                            if i < len(v) and v[i] != b[i]:
                                px[x, y] = v[i] if v[i][3] else (0, 0, 0, 0)
                                changed += 1
                            continue
                        p = px[x, y]
                        if not p[3] or key(p):
                            continue
                        t = classify(p[:3])
                        if t:
                            px[x, y] = shift(p, *t)
                            changed += 1
                out.paste(f, ((g0 + j) * W, r * H))
    out.save(os.path.join(OUT, f'{id}.png'))
    meta['units'][id] = {**gm, 'key': ours[id].get('key', id), 'variant': ours[id].get('variant', '')}
    print(id, how, 'from', base, 'texels', changed, 'colours turned', sum(1 for t in cls.values() if t) if how == 'coat' else '-')
json.dump(meta, open(meta_path, 'w'), indent=1)
