# The pipeline a real adoption would run (build-time or a one-off bake), on the raw PixelLab download in full/<unit>-raw:
#  1. snap every pixel to the people's palette (ref/*-palette.png), the magenta key to TEAM_KEY[0..5] by value;
#  2. lay the clips out as our engine's sheet: 8 facing rows (S, SE, E, NE, N, NW, W, SW) x idle 1 | walk 4 | attack 4 | die 4,
#     the west half mirrored from the east where it wasn't generated, every frame centred on PixelLab's cell centre;
#  3. a 1x version: 2x2 blocks -> the commonest colour, ties to the darkest (keeps the outline), empty under 2 opaque px.
import os, glob, colorsys, json, sys
from PIL import Image, ImageOps
OUT = 'units'
DIRS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']
MIRROR = {'north-west': 'north-east', 'west': 'east', 'south-west': 'south-east'}
UNITS = {
    'hild': dict(pal='ref/rime-palette.png', walk='walk_v3', attack='attack', die='die'),
    'rimeling': dict(pal='ref/rime-palette.png', walk='walk_v3', attack='attack', die='die'),
    'pikeneer': dict(pal='ref/company-palette.png', walk='walk', attack='attack', die='die'),
}
KEY0 = 0xff00f0

def palette(path):
    im = Image.open(path).convert('RGB')
    cols = [im.getpixel((i, 0)) for i in range(im.width)]
    return [c for c in cols if not is_key(*c)]

def is_key(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return 280 <= h * 360 <= 335 and s >= .5 and v > .25

def nearest(c, pal, memo):
    if c in memo: return memo[c]
    r, g, b = c
    def d(p):  # 'redmean' colour distance: cheap and much closer to the eye than plain RGB
        rm = (r + p[0]) / 2
        return (2 + rm / 256) * (r - p[0]) ** 2 + 4 * (g - p[1]) ** 2 + (2 + (255 - rm) / 256) * (b - p[2]) ** 2
    memo[c] = min(pal, key=d); return memo[c]

def snap(im, pal, memo):
    im = im.convert('RGBA'); P = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = P[x, y]
            if not a: continue
            if is_key(r, g, b):
                v = max(r, g, b) / 255; i = max(0, min(5, round((v - .3) / .7 * 5)))
                P[x, y] = (0xff, 0, 0xf0 + i, 255)
            else:
                P[x, y] = nearest((r, g, b), pal, memo) + (255,)
    return im

def frames(root, clip, d, n=4):
    """A clip's frames for a facing: v3 clips store the start pose as frame 0 (dropped); long clips are sampled to n."""
    src_d, flip = (MIRROR[d], True) if d in MIRROR and not os.path.isdir(f'{root}/animations/{clip}/{d}') else (d, False)
    fs = sorted(glob.glob(f'{root}/animations/{clip}/{src_d}/*.png'))
    if len(fs) == 5: fs = fs[1:]
    if len(fs) > n: fs = [fs[round(i * (len(fs) - 1) / (n - 1))] for i in range(n)]
    ims = [Image.open(f).convert('RGBA') for f in fs]
    return [ImageOps.mirror(i) for i in ims] if flip else ims

def idle(root, d):
    return Image.open(f'{root}/rotations/{d}.png').convert('RGBA')

def downscale(im):
    w, h = im.width // 2, im.height // 2; out = Image.new('RGBA', (w, h)); P = im.load(); O = out.load()
    for y in range(h):
        for x in range(w):
            px = [P[2 * x + i, 2 * y + j] for i in (0, 1) for j in (0, 1)]
            op = [p for p in px if p[3]]
            if len(op) < 2: continue
            best = max(set(op), key=lambda c: (op.count(c), -sum(c[:3])))
            O[x, y] = best
    return out

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    report = {}
    for unit, cfg in UNITS.items():
        root = f'full/{unit}-raw'; pal = palette(cfg['pal']); memo = {}
        rows = []
        for d in DIRS:
            idl = idle(root, d) if os.path.exists(f'{root}/rotations/{d}.png') else ImageOps.mirror(idle(root, MIRROR[d]))
            rows.append([idl] + frames(root, cfg['walk'], d) + frames(root, cfg['attack'], d) + frames(root, cfg['die'], d))
        cw = max(f.width for r in rows for f in r); ch = max(f.height for r in rows for f in r)
        cells = []
        for r in rows:
            row = []
            for f in r:
                c = Image.new('RGBA', (cw, ch)); c.alpha_composite(f, ((cw - f.width) // 2, (ch - f.height) // 2)); row.append(c)
            cells.append(row)
        # crop every cell to the union of what's drawn, so the sheet's cell is as tight as the art; even size for the 1x halving
        bb = [None] * 4
        for r in cells:
            for c in r:
                b = c.getbbox()
                if b: bb = [b[0] if bb[0] is None else min(bb[0], b[0]), b[1] if bb[1] is None else min(bb[1], b[1]), max(bb[2] or 0, b[2]), max(bb[3] or 0, b[3])]
        bb[2] += (bb[2] - bb[0]) % 2; bb[3] += (bb[3] - bb[1]) % 2
        fw, fh = bb[2] - bb[0], bb[3] - bb[1]
        sheet = Image.new('RGBA', (fw * 13, fh * 8))
        for y, r in enumerate(cells):
            for x, c in enumerate(r): sheet.alpha_composite(snap(c.crop(bb), pal, memo), (x * fw, y * fh))
        sheet.save(f'{OUT}/{unit}-2x-keyed.png')
        small = downscale(sheet); small.save(f'{OUT}/{unit}-1x-keyed.png')
        # the foot: the lowest drawn row of the south idle, which the engine's `ay` would be
        s_idle = sheet.crop((0, 0, fw, fh)); foot = s_idle.getbbox()[3] - 1
        report[unit] = dict(cell_2x=[fw, fh], cell_1x=[fw // 2, fh // 2], foot_2x=foot, colours=len(set(p for p in sheet.getdata() if p[3])),
                            figure_2x=list(s_idle.getbbox()), cols='idle 1 | walk 4 | attack 4 | die 4', rows=DIRS)
        print(unit, report[unit])
    json.dump(report, open(f'{OUT}/sheets.json', 'w'), indent=1)
