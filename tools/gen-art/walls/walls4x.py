# walls4x.py: the four peoples' walls at 4x (public/gen/<people>/wall-<mask>.png), run from the repo root.
#   python3 tools/gen-art/walls/walls4x.py pack      src/ (our 1x tile per mask, render.mjs) -> in/<call>.png, layout.json
#   python3 tools/gen-art/walls/walls4x.py install   raw4/<call>.png -> public/gen/<people>/, merged into its meta.json
# Masks drawn alike share one tile, and each call takes six tiles at 4x, 2 px apart at 1x.
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PUB = f'{HERE}/../../../public/gen'
PEOPLES = ['wild', 'rime', 'well', 'coin']
EDGE = 2  # texels of ours at a run's joint


def tiles(f):
    """Distinct tiles: [(masks, image)]."""
    seen = {}
    for m in range(16):
        im = Image.open(f'{HERE}/src/{f}-{m}.png').convert('RGBA')
        seen.setdefault(im.tobytes(), (im, []))[1].append(m)
    return [(ms, im) for im, ms in seen.values()]


def calls():
    out = []
    for f in PEOPLES:
        t = tiles(f)
        for i in range(0, len(t), 6):
            out.append((f'{f}-{i // 6}', t[i:i + 6]))
    return out


team = lambda c: c[0] == 255 and c[1] == 0 and 0xf0 <= c[2] <= 0xf5


def snap(src, ref):
    """Each opaque texel to the nearest colour our 1x piece has within a pixel of it (so the Coping Wall's glow stays
    on its seam and a Pavise's stripe on its shield), any of ours where none is near."""
    one = ref.resize((ref.width // 4, ref.height // 4), Image.NEAREST).convert('RGBA')
    op = one.load()
    every = sorted({p[:3] for p in one.getdata() if p[3] > 127 and not team(p)})
    im = src.convert('RGBA')
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 128:
                px[x, y] = (0, 0, 0, 0)
                continue
            cx, cy = x // 4, y // 4
            # team paint (the placeholder ramp, #ff00f0-f5) stays exactly where ours has it, and nowhere else
            if op[cx, cy][3] > 127 and team(op[cx, cy]):
                px[x, y] = op[cx, cy]
                continue
            near = {op[i, j][:3] for i in range(max(0, cx - 1), min(one.width, cx + 2)) for j in range(max(0, cy - 1), min(one.height, cy + 2)) if op[i, j][3] > 127 and not team(op[i, j])}
            pal = near or every
            px[x, y] = min(pal, key=lambda q: 3 * (q[0] - r) ** 2 + 6 * (q[1] - g) ** 2 + (q[2] - b) ** 2) + (255,)
    return im


# The hedge's palest steps (the blossoms' near-white, the thorn tips' pale lilac, the leaves' sage) glittered all over it
# at 6x and under the grade: each takes the step below it, so the hedge reads as bramble mass with lilac blossom in it
# (as the swarm's `deepen` does for snow). The dark ramp keeps its own.
CALM = {'wild': {(230, 224, 250): (180, 166, 234), (200, 194, 208): (140, 138, 150), (152, 168, 162): (120, 138, 138)}}


def calm(im, swap):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            c = px[x, y]
            if c[3] and c[:3] in swap:
                px[x, y] = swap[c[:3]] + (c[3],)
    return im


if sys.argv[1] == 'pack':
    layout = {}
    for cid, ts in calls():
        w, h = ts[0][1].size
        cols = min(3, len(ts))
        rows = -(-len(ts) // 3)
        sheet = Image.new('RGBA', (cols * w + 2 * (cols - 1), rows * h + 2 * (rows - 1)))
        boxes = []
        for i, (ms, im) in enumerate(ts):
            x, y = (i % 3) * (w + 2), (i // 3) * (h + 2)
            sheet.alpha_composite(im, (x, y))
            boxes.append({'masks': ms, 'box': [x, y, w, h]})
        sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(f'{HERE}/in/{cid}.png')
        layout[cid] = boxes
    json.dump(layout, open(f'{HERE}/layout.json', 'w'), indent=1)
    print({k: Image.open(f'{HERE}/in/{k}.png').size for k in layout})
else:
    layout = json.load(open(f'{HERE}/layout.json'))
    for f in PEOPLES:
        mp = f'{PUB}/{f}/meta.json'
        meta = json.load(open(mp))
        for cid, boxes in layout.items():
            if not cid.startswith(f + '-'):
                continue
            im = snap(Image.open(f'{HERE}/raw4/{cid}.png'), Image.open(f'{HERE}/in/{cid}.png'))
            im = calm(im, CALM[f]) if f in CALM else im
            for b in boxes:
                x, y, w, h = b['box']
                pc = im.crop((x * 4, y * 4, (x + w) * 4, (y + h) * 4))
                ours = Image.open(f'{HERE}/in/{cid}.png').convert('RGBA').crop((x * 4, y * 4, (x + w) * 4, (y + h) * 4))
                for m in b['masks']:
                    pc.save(f'{PUB}/{f}/wall-{m}.png')
                    # where a run leaves the tile east or west, its outer texels are ours: our pieces join seamlessly,
                    # and two redrawn edges side by side stepped (the Coping Wall's coping notched at every join)
                    t = Image.open(f'{PUB}/{f}/wall-{m}.png')
                    for side, on in (('e', m & 2), ('w', m & 8)):
                        if on:
                            x0 = pc.width - EDGE if side == 'e' else 0
                            t.paste(ours.crop((x0, 0, x0 + EDGE, pc.height)), (x0, 0))
                    t.save(f'{PUB}/{f}/wall-{m}.png')
                    meta['buildings'][f'wall-{m}'] = {'w': pc.width, 'h': pc.height, 'd': 4}
        json.dump(meta, open(mp, 'w'), indent=1)
        print(f, 'installed')
