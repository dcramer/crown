# trees4x.py: public/gen/trees/winter4 (the Winterfold's bare trees), from raw4/ (trees4x.json), run from the repo root.
# (Its boulders, and stone4/, retired when r29 drew the boulders in code: trees4x.json 'retired'.)
#
# Each output is snapped pixel for pixel to the nearest of its input's colours (our stamp palette), so the theme's tone
# (PixelTerrain.spriteColour) maps it exactly as it maps ours, then unpacked into 4x cells: a boulder 64x64, a tree 112x128.
import json, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = f'{HERE}/../../../public/gen/trees'
spec = json.load(open(f'{HERE}/trees4x.json'))


def snap(src, ref):
    pal = sorted({p[:3] for p in ref.convert('RGBA').getdata() if p[3] > 127})
    im = src.convert('RGBA')
    px, memo = im.load(), {}
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 128:
                px[x, y] = (0, 0, 0, 0)
                continue
            k = (r, g, b)
            if k not in memo:
                # luma-weighted, so a lit cap stays a lit cap
                memo[k] = min(pal, key=lambda q: 3 * (q[0] - r) ** 2 + 6 * (q[1] - g) ** 2 + (q[2] - b) ** 2)
            px[x, y] = memo[k] + (255,)
    return im


for folder, calls in spec['sets'].items():
    os.makedirs(f'{OUT}/{folder}', exist_ok=True)
    # (a set laid over a folder that has art of its own keeps the rest of it: the forest's 2x trees)
    meta = f'{OUT}/{folder}/meta.json'
    stamps = json.load(open(meta))['stamps'] if os.path.exists(meta) else {}
    for cid in calls:
        c = spec['calls'][cid]
        im = snap(Image.open(f'{HERE}/raw4/{cid}.png'), Image.open(f'{HERE}/raw4/{cid}-in.png'))
        if 'grid' in c:
            n, cell = c['grid']
            pieces = {s: im.crop(((i % n) * cell + 2, (i // n) * cell + 2, (i % n) * cell + 66, (i // n) * cell + 66)) for i, s in enumerate(c['stamps'])}
        elif 'split' in c:
            # two trees packed side by side, each put back in its own 112x128 cell 4 texels in (where its crop began)
            cut = c['split']
            pieces = {}
            for s, box in zip(c['stamps'], [(0, 0, cut, 128), (cut, 0, im.width, 128)]):
                cellim = Image.new('RGBA', (112, 128))
                cellim.paste(im.crop(box), (4, 0))
                pieces[s] = cellim
        else:
            pieces = {c['stamps'][0]: im}
        for s, p in pieces.items():
            p.save(f'{OUT}/{folder}/{s}.png')
            stamps[s] = {'w': p.width, 'h': p.height}
    json.dump({'stamps': stamps}, open(meta, 'w'), indent=1)
    print(folder, len(stamps), 'stamps')
