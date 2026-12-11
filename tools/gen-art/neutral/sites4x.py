# sites4x.py [id ...]: the world's sites at 4x (public/gen/neutral/<id>.png, meta `d: 4`), run from the repo root.
#
# Each look is its 2x sheet's drawing, enlarged to 4x and redrawn by one Pro Flash edit (raw4/<id>.png, its crop of the
# canvas), put back at `at` on our canvas at 4x, so the footprint, anchor and every state's place stay ours. A state
# (a held stone, a heap's cracks, a Bright Seam, a market, a den's grade) is its `base` look inpainted where our own
# state differs: raw4/<id>.png is the inpainted `window`, laid over the base (built first: rocks-2 is rocks-1's cracks
# and more). A state of two (`from` laid on `base` wherever it differs from `over`: a shrine both holding its relic and
# held) costs no call. The calls are recorded in sites4x.json.
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = f'{HERE}/../../../public/gen/neutral'
spec = json.load(open(f'{HERE}/sites4x.json'))
only = sys.argv[1:]


def magenta(r, g, b):
    """spec.py's: saturated, hue 280 to 335."""
    mx, mn = max(r, g, b), min(r, g, b)
    if mx < 60 or (mx - mn) / mx < 0.45:
        return False
    h = ((g - b) / (mx - mn) * 60 + 360) % 360 if mx == r else (r - g) / (mx - mn) * 60 + 240 if mx == b else -1
    return 280 < h < 335


def key(im):
    """Opaque or clear, and the magenta keyed onto the team placeholder's six steps by value (genArt.ts TEAM_KEY)."""
    im = im.convert('RGBA')
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 128:
                px[x, y] = (0, 0, 0, 0)
            elif (r, g) == (255, 0) and 240 <= b <= 245:
                px[x, y] = (r, g, b, 255)
            elif magenta(r, g, b):
                px[x, y] = (255, 0, 240 + min(5, max(0, round((max(r, g, b) - 70) / 185 * 5))), 255)
            else:
                px[x, y] = (r, g, b, 255)
    return im


meta_path = f'{OUT}/meta.json'
meta = json.load(open(meta_path))
for sid, s in spec['sites'].items():
    if only and sid not in only:
        continue
    if 'over' in s:
        out = Image.open(f'{OUT}/{s["base"]}.png').convert('RGBA')
        a, b = Image.open(f'{OUT}/{s["from"]}.png').convert('RGBA'), Image.open(f'{OUT}/{s["over"]}.png').convert('RGBA')
        po, pa, pb = out.load(), a.load(), b.load()
        for y in range(out.height):
            for x in range(out.width):
                if pa[x, y] != pb[x, y]:
                    po[x, y] = pa[x, y]
    elif 'base' in s:
        im = key(Image.open(f'{HERE}/raw4/{sid}.png'))
        out = Image.open(f'{OUT}/{s["base"]}.png').convert('RGBA')
        out.paste(im, tuple(s['window'][:2]))
    else:
        im = key(Image.open(f'{HERE}/raw4/{sid}.png'))
        out = Image.new('RGBA', tuple(s['canvas']))
        out.paste(im, tuple(s['at']), im)
    w, h = out.size
    out.save(f'{OUT}/{sid}.png')
    meta['buildings'][sid] = {'w': w, 'h': h, 'd': 4}
    print(f'{sid}: {w}x{h} at 4x')
json.dump(meta, open(meta_path, 'w'), indent=1)
