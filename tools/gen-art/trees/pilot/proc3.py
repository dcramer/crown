# proc2.py <ours dir> <out dir> <sheet>=<edit png>...: as proc.py, but a tree keeps OUR light: its value is ours' low
# frequency (our 2x art's ramp step, blurred) and the take's detail moves each texel at most one ramp step from it, so
# the 2x gain is the edge and the leaf breakup, not a re-lit crown (the art director's round-1 read, 2026-12-09:
# rank-matching kept the histogram but scattered where the light falls). A pine blurs less, and its lit shelves and
# dark undersides stand as ours drew them; a 3x3 mode then holds the steps in 2-texel clumps. Boulders are processed as proc.py does.
import json, os, sys, subprocess
from PIL import Image
T, OUT = sys.argv[1], sys.argv[2]
lay = json.load(open('layout.json'))
INK = (0x16, 0x16, 0x16)
BARK = {0x241c14, 0x3a2e22, 0x52422e, 0x66543a}
lum = lambda c: c[0] * 3 + c[1] * 6 + c[2]
hexv = lambda c: (c[0] << 16) | (c[1] << 8) | c[2]
import os as _os
RB = int(_os.environ.get('RB', 3))
R = {'broad': RB, 'edge': RB, 'smallBroad': RB, 'greatBroad': RB, 'olive': RB, 'rust': RB, 'tree': RB, 'pine': 1, 'smallPine': 1, 'bigPine': 1, 'olivePine': 1, 'edgePine': 1}
PINES = {'pine', 'smallPine', 'bigPine', 'olivePine', 'edgePine', 'tree-4', 'tree-5'}  # (the lone pines are 'tree's)
IN, RIM = float(_os.environ.get('IN', 1.0)), float(_os.environ.get('RIM', 1.0))
SEP = int(_os.environ.get('SEP', 1))
FT, ST = float(_os.environ.get('FT', -0.5)), float(_os.environ.get('ST', 1.1))
# THEME (the theme's tone maps our raw palette in-game; a folder per theme, render/TreeSprites.ts):
# autumn: its ramp takes a pine's darkest step to near black, so a pine never goes below ours and keeps no darker row
#   inside its ink (they showed as black dots); swamp: its tone maps by value alone, so the take's detail is kept to the
#   2-texel rim and every crown is our planes inside, or the wood flattens into one mat
THEME = _os.environ.get('THEME', 'forest')
# CLEAN (a theme whose tone takes the darkest step to near black, now that ink stays black between crowns, main f45a5718):
# every crown as an autumn pine, never below our step, its tufts no darker than our second, no lone ink texel
# GROW: how far a crown may grow past our silhouette (2; 0 on a theme whose seams the tufts broke)
GROW = int(_os.environ.get('GROW', 2))
CLEAN = int(_os.environ.get('CLEAN', 0))
SWLIFT = int(_os.environ.get('SWLIFT', 1))  # swamp: our lit face a step up inside, as the forest's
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
        r = 1 if id in PINES else R[fam]
        o = Image.open(f'{T}/{id}.png').convert('RGBA').resize((w, h), Image.NEAREST); op = o.load()
        g = E.crop((x0, y0, x0 + w, y0 + h)); gp = g.load()
        ours = {(x, y): op[x, y][:3] for y in range(h) for x in range(w) if op[x, y][3]}
        sil = {(x, y) for y in range(h) for x in range(w) if any((i, j) in ours for i in range(x - GROW, x + GROW + 1) for j in range(y - GROW, y + GROW + 1))}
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
        def ostep(p):
            q = p if p in ours else min(ours, key=lambda q: (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2)
            return ramps[kind[q]].index(ours[q]) if kind[q] == kind[p] else round(base[p])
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
            # the take's detail: full at the crown's rim (its leaf breakup is the 2x gain), half inside, where our flat
            # lit and shadowed planes are what a wood reads by
            rim = any((p[0] + i, p[1] + j) not in on for i in range(-2, 3) for j in range(-2, 3))
            t = max(-1.0, min(1.0, (RIM if rim else IN) * D[p] / (1.5 * s)))
            # asymmetric (the art director and the coordinator, round 3): on our lit face (our top two steps) the
            # take may only hold or lift a step, in our shade (bottom two) only hold or drop one, and nothing reaches
            # the top step off the face, so each crown keeps one clear lit face against its shaded side
            n = len(ramp); o = ostep(p); pine = fam in PINES or id in PINES
            if THEME == 'swamp' and not rim: v = min(n - 1, o + 1) if SWLIFT and o >= n - 2 and not pine else o
            elif pine: v = max(0, min(n - 1, round(b + t)))
            # on the face the step is ours or one above, by the take's detail alone (our blur would only pull its
            # edges down); in shade ours or one below, and only where the take is clearly darker
            elif o >= n - 2: v = min(n - 1, o + (1 if t > FT else 0))
            elif o <= 1: v = max(0, o - (1 if t < -ST else 0))
            else: v = min(n - 2, max(0, min(n - 1, round(b + t))))
            step[p] = max(v, o) if (THEME == 'autumn' and pine) or CLEAN else v
        # 2-texel clumps: a 3x3 mode within the class, ties to the texel's own step
        clump = {}
        for (x, y) in on:
            cnt = {}
            for q in ((x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                if q in step and kind[q] == kind[(x, y)]: cnt[step[q]] = cnt.get(step[q], 0) + 1
            m = max(cnt.values()); own = step[(x, y)]
            c = own if cnt.get(own, 0) >= m - 1 else max(cnt, key=lambda k: (cnt[k], -abs(k - own)))
            n = len(ramps[kind[(x, y)]]); o = ostep((x, y))
            if THEME == 'swamp' and not any((x + i, y + j) not in on for i in range(-2, 3) for j in range(-2, 3)): c = step[(x, y)]
            elif fam in PINES or id in PINES: c = max(c, o) if THEME == 'autumn' else c
            elif o >= n - 2: c = max(c, o)
            elif o <= 1: c = min(c, o)
            if o < n - 2: c = min(c, n - 2)
            if CLEAN: c = max(c, o)
            clump[(x, y)] = c
        # a pine's tiers are ours, whatever the take says (the art director, round 3): where our step is the ramp's
        # top (a tier's lit shelf) or its bottom (the dark underside), ours stands as drawn
        if fam in PINES or id in PINES:
            for p in on:
                if p in ours and kind[p] == 'leaf':
                    i = ramps['leaf'].index(ours[p])
                    if i in (0, len(ramps['leaf']) - 1): clump[p] = i
        out = Image.new('RGBA', (w, h), (0, 0, 0, 0)); pp = out.load()
        inked = {(x, y) for (x, y) in on if ((1 if (x + 1, y) not in on else 0) - (1 if (x - 1, y) not in on else 0) + (1 if (x, y + 1) not in on else 0) - (1 if (x, y - 1) not in on else 0)) > 0}
        # crowns apart: the row inside the shaded side's ink a step darker, so where crown meets crown in a wood the gap
        # still reads (the art director's round-2 note: the leafy edges blurred into each other)
        if SEP and not (THEME == 'autumn' and (fam in PINES or id in PINES)):
            for (x, y) in on:
                if (x, y) not in inked and kind[(x, y)] == 'leaf' and ((x + 1, y) in inked or (x, y + 1) in inked):
                    clump[(x, y)] = max(0, clump[(x, y)] - 1)
        # an autumn pine: its leaf tufts past our tiers no darker than our second step, and no lone ink texel (each read
        # as a black dot under the autumn ramp)
        ap = (THEME == 'autumn' and (fam in PINES or id in PINES)) or CLEAN
        if ap:
            for p in on - set(ours):
                if kind[p] == 'leaf': clump[p] = max(clump[p], 1)
            inked -= {(x, y) for (x, y) in inked if sum((x + i, y + j) in inked for i in (-1, 0, 1) for j in (-1, 0, 1)) < 3}
        for (x, y) in on:
            if ap:
                pp[x, y] = (INK if (x, y) in inked else ramps[kind[(x, y)]][max(clump[(x, y)], 1 if kind[(x, y)] == 'leaf' and (x, y) not in ours else 0)]) + (255,)
                continue
            nx = (1 if (x + 1, y) not in on else 0) - (1 if (x - 1, y) not in on else 0)
            ny = (1 if (x, y + 1) not in on else 0) - (1 if (x, y - 1) not in on else 0)
            pp[x, y] = (INK if nx + ny > 0 else ramps[kind[(x, y)]][clump[(x, y)]]) + (255,)
        out.save(f'{OUT}/{id}.png'); meta['stamps'][id] = {'w': w, 'h': h}
        print(id, 'r', r)
json.dump(meta, open(f'{OUT}/meta.json', 'w'), indent=1)
