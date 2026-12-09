# proc.py <ours dir> <out dir> <sheet>=<edit png>...: split each edit back into its stamps at 2x and snap them to ours.
# Each texel is classed by its nearest colour of ours (bark, leaf or stone; the boulders' moss), then rank-matched by
# value to ours' own histogram for that class (so a stamp keeps ours' value balance, the take only its structure);
# a 3x3 value median first clusters one-texel speckle into clumps; edges facing the lower right take neutral ink; clipped to ours' silhouette doubled and grown 2; hard alpha.
import colorsys, json, os, sys
from PIL import Image
T, OUT = sys.argv[1], sys.argv[2]
lay = json.load(open('layout.json'))
INK = (0x16, 0x16, 0x16)
BARK = {0x241c14, 0x3a2e22, 0x52422e, 0x66543a}
lum = lambda c: c[0] * 3 + c[1] * 6 + c[2]
def cls(c):
    v = (c[0] << 16) | (c[1] << 8) | c[2]
    if v in BARK: return 'bark'
    h, s, _ = colorsys.rgb_to_hsv(*(x / 255 for x in c))
    return 'leaf' if s > 0.2 and 0.12 < h < 0.5 else 'stone'
meta = {}
os.makedirs(OUT, exist_ok=True)
for arg in sys.argv[3:]:
    sh, path = arg.split('=')
    E = Image.open(path).convert('RGBA')
    for id, x0, y0, w, h in lay[sh]:
        o = Image.open(f'{T}/{id}.png').convert('RGBA').resize((w, h), Image.NEAREST)
        op = o.load(); g = E.crop((x0, y0, x0 + w, y0 + h)); gp = g.load()
        # ours' silhouette grown 2
        sil = [[False] * w for _ in range(h)]
        for y in range(h):
            for x in range(w):
                if any(op[i, j][3] for i in range(max(0, x - 2), min(w, x + 3)) for j in range(max(0, y - 2), min(h, y + 3))): sil[y][x] = True
        on = [[bool(gp[x, y][3] >= 128 and sil[y][x]) for x in range(w)] for y in range(h)]
        pal = sorted({op[x, y][:3] for y in range(h) for x in range(w) if op[x, y][3]}, key=lum)
        # ours' histogram per class
        hist = {}
        for y in range(h):
            for x in range(w):
                if op[x, y][3]: hist.setdefault(cls(op[x, y][:3]), []).append(op[x, y][:3])
        for k in hist: hist[k].sort(key=lum)
        near = lambda c: min(pal, key=lambda p: sum((a - b) ** 2 for a, b in zip(p, c)))
        L = {(x, y): lum(gp[x, y]) for y in range(h) for x in range(w) if on[y][x]}
        # median of value over the 3x3 within the shape (speckle into clumps)
        M = {}
        for (x, y), l in L.items():
            nb = sorted(L[(i, j)] for i in range(x - 1, x + 2) for j in range(y - 1, y + 2) if (i, j) in L)
            M[(x, y)] = nb[len(nb) // 2] if len(nb) >= 5 else l
        edge = lambda x, y: any(not (0 <= i < w and 0 <= j < h and on[j][i]) for i, j in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
        dark = lum(pal[0]) * 0.8
        out = Image.new('RGBA', (w, h), (0, 0, 0, 0)); pp = out.load()
        groups = {}
        for (x, y) in L:
            c = gp[x, y][:3]
            # a selective outline: ink where the edge faces the shadow side (empty below or to the right), the lit
            # upper-left edge left open (a take's own dark outline came back broken, stippled where it was snapped)
            nx = sum(d for d, (i, j) in ((1, (x + 1, y)), (-1, (x - 1, y))) if not (0 <= i < w and 0 <= j < h and on[j][i]))
            ny = sum(d for d, (i, j) in ((1, (x, y + 1)), (-1, (x, y - 1))) if not (0 <= i < w and 0 <= j < h and on[j][i]))
            if nx + ny > 0: pp[x, y] = INK + (255,); continue
            k = cls(near(c))
            if k not in hist: k = max(hist, key=lambda q: len(hist[q]))
            groups.setdefault(k, []).append((x, y))
        for k, pts in groups.items():
            pts.sort(key=lambda p: (M[p], L[p]))
            ref = hist[k]
            for r, p in enumerate(pts): pp[p] = ref[min(len(ref) - 1, r * len(ref) // len(pts))] + (255,)
        out.save(f'{OUT}/{id}.png'); meta[id] = {'w': w, 'h': h}
        print(id, w, h, 'texels', len(L), 'ours', sum(len(v) for v in hist.values()) * 1)
json.dump({'stamps': meta}, open(f'{OUT}/meta.json', 'w'), indent=1)
