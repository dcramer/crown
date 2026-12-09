# winter.py <forest 2x dir> <ours dir> <ours-winter dir> <out dir> [k=<bare trees' edit png>]: the Winterfold's trees from
# the forest's 2x art, no generation (the art director's winter spec): each forest colour turns to the colour ours'
# winter stamp draws in its place (the canopy dimmed, a pine's upper steps one colour, bark as it is), and snow lies
# exactly where ours' winter stamp, doubled, has it. Only the snow's edge gives: a dark leaf texel of ours' 2x art there
# breaks it by one texel, and a leaf tuft past our silhouette whose nearest texel of ours is snow is snow. The bare trees
# (ours-winter only) come from their own edit: its branches' form, our bark by rank of value, our snow laid as above.
import json, os, sys
from collections import Counter, defaultdict
from PIL import Image
F, O, W, OUT = sys.argv[1:5]
os.makedirs(OUT, exist_ok=True)
INK = (0x16, 0x16, 0x16)
SNOW = {(0xb8, 0xc0, 0xca), (0x8e, 0x98, 0xa6)}
lum = lambda c: c[0] * 3 + c[1] * 6 + c[2]
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
meta = {'stamps': {}}


def load(path, w=None, h=None):
    im = Image.open(path).convert('RGBA')
    if w: im = im.resize((w, h), Image.NEAREST)
    px = im.load()
    return im.size, {(x, y): px[x, y][:3] for y in range(im.height) for x in range(im.width) if px[x, y][3]}


def nearest(p, pts):
    return min(pts, key=lambda q: (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2)


def save(id, w, h, out):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); pp = im.load()
    for p, c in out.items(): pp[p] = c + (255,)
    im.save(f'{OUT}/{id}.png'); meta['stamps'][id] = {'w': w, 'h': h}


ids = sorted(f[:-4] for f in os.listdir(F) if f.endswith('.png') and not f.startswith('boulder') and f != 'tree-3.png')
for id in ids:
    (w, h), g = load(f'{F}/{id}.png')
    _, ours = load(f'{O}/{id}.png', w, h)
    _, wint = load(f'{W}/{id}.png', w, h)
    # each forest colour of ours -> what ours' winter draws there (snow aside); a colour only ever under snow dims as
    # the canopy does
    pairs = defaultdict(Counter)
    for p, c in ours.items():
        if p in wint and wint[p] not in SNOW: pairs[c][wint[p]] += 1
    cmap = {c: n.most_common(1)[0][0] for c, n in pairs.items()}
    turn = lambda c: cmap.get(c) or tuple(int(v * 0.72) for v in c)
    ramp = sorted(set(ours.values()), key=lum)
    snow = {p: c for p, c in wint.items() if c in SNOW}
    out = {}
    for p, c in g.items():
        if c == INK: out[p] = INK; continue
        if p in snow:
            # the snow's edge: where ours' 2x art has a dark leaf texel against the green, the leaf shows through
            edge = any((p[0] + i, p[1] + j) in g and (p[0] + i, p[1] + j) not in snow and g[(p[0] + i, p[1] + j)] != INK for i, j in N4)
            out[p] = turn(c) if edge and c in ramp and ramp.index(c) <= 1 else snow[p]
        elif p not in ours and snow and nearest(p, ours) in snow:
            out[p] = snow[nearest(p, ours)]
        else:
            out[p] = turn(c)
    save(id, w, h, out)

# the bare trees, from their edit (layout.json's sheet k)
for arg in sys.argv[5:]:
    sh, path = arg.split('=')
    E = Image.open(path).convert('RGBA'); ep = E.load()
    for id, x0, y0, w, h in json.load(open('layout.json'))[sh]:
        _, wint = load(f'{W}/{id}.png', w, h)
        sil = {(x, y) for y in range(h) for x in range(w) if any((x + i, y + j) in wint for i in range(-2, 3) for j in range(-2, 3))}
        on = {(x, y) for (x, y) in sil if ep[x0 + x, y0 + y][3] >= 128}
        V = {p: lum(ep[x0 + p[0], y0 + p[1]][:3]) for p in on}
        # the take's own snow flecks (pale and grey) are bark under our snow: they take the median of their bark neighbours
        pale = {p for p in on if V[p] > 1500}
        for p in pale:
            nb = sorted(V[q] for q in ((p[0] + i, p[1] + j) for i in (-1, 0, 1) for j in (-1, 0, 1)) if q in V and q not in pale)
            V[p] = nb[len(nb) // 2] if nb else 400
        bark = sorted((c for c in wint.values() if c not in SNOW), key=lum)
        snow = {p: c for p, c in wint.items() if c in SNOW}
        pts = sorted(on, key=lambda p: V[p])
        out = {p: bark[min(len(bark) - 1, r * len(bark) // len(pts))] for r, p in enumerate(pts)}
        for p in on:
            # ink only on the trunk and the thick forks (a twig two texels wide stays bark), on the side away from the light
            nx = ((p[0] + 1, p[1]) not in on) - ((p[0] - 1, p[1]) not in on)
            ny = ((p[0], p[1] + 1) not in on) - ((p[0], p[1] - 1) not in on)
            thick = (p[0] - 1, p[1]) in on and (p[0], p[1] - 1) in on and (p[0] - 2, p[1]) in on
            if nx + ny > 0 and thick: out[p] = INK
            if p in snow: out[p] = snow[p]
        # ours' flecks lie where ours has them, on the take's branches or not
        for p, c in snow.items(): out[p] = c
        save(id, w, h, out)
json.dump(meta, open(f'{OUT}/meta.json', 'w'), indent=1)
print(len(meta['stamps']), 'stamps')
