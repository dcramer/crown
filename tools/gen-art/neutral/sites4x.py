# sites4x.py [id ...]: the world's sites at 4x (public/gen/neutral/<id>.png, meta `d: 4`), run from the repo root.
#
# Each look is its 2x sheet's drawing, enlarged to 4x and redrawn by one Pro Flash edit (raw4/<id>.png, its crop of the
# canvas), put back at `at` on our canvas at 4x, so the footprint, anchor and every state's place stay ours. A state
# (a held stone, a heap's cracks, a Bright Seam, a market, a den's grade) is its `base` look inpainted where our own
# state differs: raw4/<id>.png is the inpainted `window`, laid over the base (built first: rocks-2 is rocks-1's cracks
# and more). A state of two (`from` laid on `base` wherever it differs from `over`: a shrine both holding its relic and
# held) costs no call. The calls are recorded in sites4x.json. `ground` clears a take's own grass, and `cloth` shades
# its team cloth as hung cloth (cloth.py).
import colorsys, json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f'{HERE}/..')
from cloth import cloth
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


def clear_ground(im, rule):
    """`ground` [h0, h1, s]: the take's own ground cleared, so the site stands on the map's, snow included. Its grass
    (hue h0 to h1, saturation over s) goes wherever it reaches the drawing's edge; the yard inside and its tufts stay.
    Then the island's rim and stray blades left behind, thin dull dark lines, are worn away from their loose ends
    (a dark texel with two neighbours or fewer, again and again): a wall's shadowed foot has the wall over it and
    stays. Specks left floating (under 8 texels) go too."""
    h0, h1, s0 = rule
    px = im.load()
    w, h = im.size
    hsv = lambda p: colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    near = lambda x, y: [n for n in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)) if 0 <= n[0] < w and 0 <= n[1] < h]

    def grass(q):
        hh, s_, _ = hsv(px[q])
        return px[q][3] and h0 <= hh * 360 <= h1 and s_ > s0

    st = [(x, y) for y in range(h) for x in range(w) if not px[x, y][3]]
    seen = set(st)
    while st:
        for n in near(*st.pop()):
            if n not in seen and grass(n):
                seen.add(n)
                st.append(n)
                px[n] = (0, 0, 0, 0)
    for _ in range(40):
        loose = [(x, y) for y in range(h) for x in range(w) if px[x, y][3] and hsv(px[x, y])[2] < 0.36
                 and hsv(px[x, y])[1] < 0.5 and sum(1 for n in near(x, y) if px[n][3]) <= 2]
        if not loose:
            break
        for q in loose:
            px[q] = (0, 0, 0, 0)
    seen = set()
    for y in range(h):
        for x in range(w):
            if (x, y) in seen or not px[x, y][3]:
                continue
            comp, st = [], [(x, y)]
            seen.add((x, y))
            while st:
                q = st.pop()
                comp.append(q)
                for n in near(*q):
                    if n not in seen and px[n][3]:
                        seen.add(n)
                        st.append(n)
            if len(comp) < 8:
                for q in comp:
                    px[q] = (0, 0, 0, 0)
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
        if 'cloth' in s:
            im = cloth(im, s['cloth'])
        out = Image.open(f'{OUT}/{s["base"]}.png').convert('RGBA')
        out.paste(im, tuple(s['window'][:2]))
    else:
        im = key(Image.open(f'{HERE}/raw4/{sid}.png'))
        if 'ground' in s:
            im = clear_ground(im, s['ground'])
        if 'cloth' in s:
            im = cloth(im, s['cloth'])
        out = Image.new('RGBA', tuple(s['canvas']))
        out.paste(im, tuple(s['at']), im)
    w, h = out.size
    out.save(f'{OUT}/{sid}.png')
    meta['buildings'][sid] = {'w': w, 'h': h, 'd': 4}
    print(f'{sid}: {w}x{h} at 4x')
json.dump(meta, open(meta_path, 'w'), indent=1)
