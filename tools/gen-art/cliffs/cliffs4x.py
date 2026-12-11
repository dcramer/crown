# cliffs4x.py: public/gen/cliffs/{stone,winter}/ from raw4/ (cliffs4x.json, layout.json), run from the repo root.
#
# Each call's output is snapped pixel for pixel to the nearest of its input's colours (our painted cliff's), so a theme
# tones it as it tones ours, then cut into its pieces by layout.json (1x boxes, 4 texels a pixel). meta.json gives each
# piece's size and `top`, its first opaque row (a south face's lip stands at y 16).
import colorsys, json, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = f'{HERE}/../../../public/gen/cliffs'
layout = json.load(open(f'{HERE}/layout.json'))
NAMES = {'face-0': 'south-0', 'face-1': 'south-1', 'face-2': 'south-2', 'face-3': 'south-3'}


def snap(src, ref):
    pal = sorted({p[:3] for p in ref.getdata() if p[3] > 127})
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
                memo[k] = min(pal, key=lambda q: 3 * (q[0] - r) ** 2 + 6 * (q[1] - g) ** 2 + (q[2] - b) ** 2)
            px[x, y] = memo[k] + (255,)
    return im


for set_ in ['stone', 'winter']:
    os.makedirs(f'{OUT}/{set_}', exist_ok=True)
    meta = {}
    for cid, boxes in layout.items():
        if not cid.startswith(set_ + '-'):
            continue
        im = snap(Image.open(f'{HERE}/raw4/{cid}.png'), Image.open(f'{HERE}/in/{cid}.png').convert('RGBA'))
        # a tree trunk standing on the painted lip came with the cut: rock, grass and snow are never a saturated brown
        px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = px[x, y]
                h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                if a and s > 0.35 and 0.02 < h < 0.12:
                    px[x, y] = (0, 0, 0, 0)
        for name, (x, y, w, h) in boxes.items():
            pc = im.crop((x * 4, y * 4, (x + w) * 4, (y + h) * 4))
            name = NAMES.get(name, name)
            pc.save(f'{OUT}/{set_}/{name}.png')
            bb = pc.getbbox()
            meta[name] = {'w': pc.width, 'h': pc.height, 'top': bb[1] if bb else 0}
    json.dump({'pieces': dict(sorted(meta.items()))}, open(f'{OUT}/{set_}/meta.json', 'w'), indent=1)
    print(set_, len(meta), 'pieces')
