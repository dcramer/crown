# proc2.py <ours dir> <out dir> <sheet>=<edit png>...: as proc.py, but a tree keeps OUR light: its value is ours' low
# frequency (our 2x art's ramp step, blurred) and the take's detail moves each texel at most one ramp step from it, so
# the 2x gain is the edge and the leaf breakup, not a re-lit crown (the art director's round-1 read, 2026-12-09:
# rank-matching kept the histogram but scattered where the light falls). A pine blurs less, to keep each tier's lit
# shelf and dark underside; a 3x3 mode then holds the steps in 2-texel clumps. Boulders are processed as proc.py does.
import json, os, sys, subprocess
from PIL import Image
T, OUT = sys.argv[1], sys.argv[2]
lay = json.load(open('layout.json'))
INK = (0x16, 0x16, 0x16)
BARK = {0x241c14, 0x3a2e22, 0x52422e, 0x66543a}
lum = lambda c: c[0] * 3 + c[1] * 6 + c[2]
hexv = lambda c: (c[0] << 16) | (c[1] << 8) | c[2]
R = {'broad': 3, 'edge': 3, 'smallBroad': 3, 'greatBroad': 3, 'olive': 3, 'pine': 1, 'smallPine': 1, 'bigPine': 1, 'olivePine': 1, 'edgePine': 1}
AMP = {1: 0.7, 3: 1.0}
meta = json.load(open(f'{OUT}/meta.json')) if os.path.exists(f'{OUT}/meta.json') else {'stamps': {}}
def blur(vals, w, h, r):
    """Weighted mean of a sparse field {(x,y): v} at every (x,y) within the box radius r (weights fall off linearly)."""
    out = {}
    for y in range(h):
        for x in range(w):
            s = n = 0.0
            for j in range(y - r - 1, y + r + 2):
                for i in range(x - r - 1, x + r + 2):
                    v = vals.get((i, j))
                    if v is None: continue
                    d = max(abs(i - x), abs(j - y)); wt = max(0.0, r + 1.0 - d)
                    s += v * wt; n += wt
            if n: out[(x, y)] = s / n
    return out
for arg in sys.argv[3:]:
    sh, path = arg.split('=')
    E = Image.open(path).convert('RGBA')
    for id, x0, y0, w, h in lay[sh]:
        fam = id.rsplit('-', 1)[0]
        if fam not in R: continue  # boulders: proc.py's
        r = R[fam]
        o = Image.open(f'{T}/{id}.png').convert('RGBA').resize((w, h), Image.NEAREST); op = o.load()
        g = E.crop((x0, y0, x0 + w, y0 + h)); gp = g.load()
        ours = {(x, y): op[x, y][:3] for y in range(h) for x in range(w) if op[x, y][3]}
        sil = {(x, y) for y in range(h) for x in range(w) if any((i, j) in ours for i in range(x - 2, x + 3) for j in range(y - 2, y + 3))}
        on = {(x, y) for (x, y) in sil if gp[x, y][3] >= 128}
        ramps = {}
        for c in set(ours.values()): ramps.setdefault('bark' if hexv(c) in BARK else 'leaf', []).append(c)
        for k in ramps: ramps[k].sort(key=lum)
        kind = {p: ('bark' if hexv(c) in BARK else 'leaf') for p, c in ours.items()}
        # a texel outside ours takes the class of the nearest of ours
        for p in on - set(ours):
            best = min(ours, key=lambda q: (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2); kind[p] = kind[best]
        # ours' step, blurred per class
        base = {}
        for k, ramp in ramps.items():
            idx = {p: ramp.index(c) for p, c in ours.items() if kind[p] == k}
            b = blur(idx, w, h, r if k == 'leaf' else 0)
            for p in on:
                if kind[p] == k:
                    base[p] = b.get(p, idx.get(p, 0))
                    if p not in b: base[p] = min(idx.values()) if idx else 0
        # the take's detail: its value against its own blur, scaled to about a step
        V = {p: lum(gp[p]) for p in on}
        Vm = {}
        for (x, y) in on:
            nb = sorted(V[q] for q in ((x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)) if q in V)
            Vm[(x, y)] = nb[len(nb) // 2]
        low = blur(Vm, w, h, 3)
        D = {p: Vm[p] - low[p] for p in on}
        s = sum(abs(v) for v in D.values()) / max(1, len(D)) or 1
        step = {}
        for p in on:
            ramp = ramps[kind[p]]; b = base[p]
            t = max(-1.0, min(1.0, AMP[r] * D[p] / (1.5 * s)))
            step[p] = max(0, min(len(ramp) - 1, round(b + t)))
        # 2-texel clumps: a 3x3 mode within the class, ties to the texel's own step
        clump = {}
        for (x, y) in on:
            cnt = {}
            for q in ((x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                if q in step and kind[q] == kind[(x, y)]: cnt[step[q]] = cnt.get(step[q], 0) + 1
            m = max(cnt.values()); own = step[(x, y)]
            clump[(x, y)] = own if cnt.get(own, 0) >= m - 1 else max(cnt, key=lambda k: (cnt[k], -abs(k - own)))
        # a pine's tiers: the take's own (they need not fall where ours do), so its shelves are lit from its own
        # shape: an upper edge (open above, or the open air two above) rises a step, a texel under it half that;
        # the dark underside is the outline's
        if r == 1:
            xs = [p[0] for p in on]; cx = (min(xs) + max(xs)) / 2
            for (x, y) in on:
                if kind[(x, y)] != 'leaf' or x > cx + 3: continue
                top = (x, y - 1) not in on
                if top or ((x, y - 2) not in on and (x - 1, y - 1) not in on):
                    clump[(x, y)] = min(len(ramps['leaf']) - 1, max(clump[(x, y)] + 1, round(base[(x, y)]) + 1))
        out = Image.new('RGBA', (w, h), (0, 0, 0, 0)); pp = out.load()
        for (x, y) in on:
            nx = (1 if (x + 1, y) not in on else 0) - (1 if (x - 1, y) not in on else 0)
            ny = (1 if (x, y + 1) not in on else 0) - (1 if (x, y - 1) not in on else 0)
            pp[x, y] = (INK if nx + ny > 0 else ramps[kind[(x, y)]][clump[(x, y)]]) + (255,)
        out.save(f'{OUT}/{id}.png'); meta['stamps'][id] = {'w': w, 'h': h}
        print(id, 'r', r)
json.dump(meta, open(f'{OUT}/meta.json', 'w'), indent=1)
