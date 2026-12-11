# pieces.py: every cliff piece at 1x, cut from our painted cliffs (src-*.png) or composed from cuts, packed into calls.
# python3 pieces.py preview | pack
import colorsys, json, random, sys
from PIL import Image

random.seed(5)
SRC = {'stone': 'src/src-vale.png', 'winter': 'src/src-winter.png'}


def is_rock(c, winter):
    r, g, b = c[:3]
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if winter:
        # (the snow's blue shadows are grey too: rock is darker and not blue)
        return s < 0.2 and 0.18 < v < 0.6 and b - r < 14
    return s < 0.22 and 0.18 < v < 0.75


def cut(set_, x0, y0, w, h, lip=2):
    """The rock in a window, with `lip` rows of whatever lies just above it (the plateau's grass or snow)."""
    im = Image.open(SRC[set_]).convert('RGBA')
    p = im.load()
    winter = set_ == 'winter'
    rock = [[is_rock(p[x0 + x, y0 + y], winter) for x in range(w)] for y in range(h)]
    out = Image.new('RGBA', (w, h))
    q = out.load()
    for y in range(h):
        for x in range(w):
            keep = rock[y][x] or any(rock[yy][x] for yy in range(y + 1, min(h, y + 1 + lip)))
            # fill pinholes: a pixel between rock left and right, or above and below
            if not keep and 0 < x < w - 1 and rock[y][x - 1] and rock[y][x + 1]:
                keep = True
            if not keep and 0 < y < h - 1 and rock[y - 1][x] and rock[y + 1][x]:
                keep = True
            if keep:
                q[x, y] = p[x0 + x, y0 + y]
    return out


def ragged(im, sides='lr', depth=4):
    """Eat an irregular few pixels off the ends, so neighbours overlap without a straight seam."""
    im = im.copy()
    q = im.load()
    w, h = im.size
    for y in range(h):
        for side in sides:
            n = random.randint(0, depth)
            for k in range(n):
                x = k if side == 'l' else w - 1 - k
                q[x, y] = (0, 0, 0, 0)
    return im


def taper(im, toward):
    """An end: the face dies out toward one side, each column a little shorter from the top."""
    im = im.copy()
    q = im.load()
    w, h = im.size
    for x in range(w):
        f = (x / (w - 1)) if toward == 'r' else (1 - x / (w - 1))
        ys = [y for y in range(h) if q[x, y][3]]
        if not ys:
            continue
        top, bot = min(ys), max(ys)
        cut_to = top + int((bot - top) * f * 0.85)
        for y in range(top, cut_to):
            q[x, y] = (0, 0, 0, 0)
    return im


def lighten(im, k=1.18):
    """A mirrored shade flank starts out lit: the rock's greys lifted (grass, snow and flowers keep their colour)."""
    out = im.copy()
    q = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = q[x, y]
            if a and max(r, g, b) - min(r, g, b) < 0.12 * max(r, g, b, 1) and max(r, g, b) < 190:
                q[x, y] = (min(255, int(r * k)), min(255, int(g * k)), min(255, int(b * k)), 255)
    return out


mirror = lambda im: im.transpose(Image.FLIP_LEFT_RIGHT)
flip = lambda im: im.transpose(Image.FLIP_TOP_BOTTOM)


def join(a, b):
    """Two pieces side by side in one, b's columns laid over a's where they meet (an inner corner)."""
    out = Image.new('RGBA', (a.width + b.width - 4, max(a.height, b.height)))
    out.alpha_composite(a, (0, 0))
    out.alpha_composite(b, (a.width - 4, 0))
    return out


def pieces(set_):
    """Name -> 1x image. Sizes are the spec's at 4x divided by 4."""
    if set_ == 'stone':
        faces = [(190, 89), (230, 90), (0, 76), (26, 78)]
        corner, flanks = (256, 86), [(268, 2), (268, 28)]
    else:
        faces = [(206, 88), (232, 89), (150, 86), (176, 87)]
        corner, flanks = (284, 72), [(300, 44), (296, 62)]
    P = {}
    for i, (x, y) in enumerate(faces):
        P[f'face-{i}'] = ragged(cut(set_, x, y, 24, 32))
    if set_ == 'stone':
        # (the Vale's own corner is mostly grass: a face meeting a flank that climbs north behind it, as a convex corner)
        fl0 = cut(set_, flanks[0][0], flanks[0][1], 16, 32, lip=0)
        ce = Image.new('RGBA', (32, 32))
        ce.alpha_composite(fl0, (16, 0))
        ce.alpha_composite(cut(set_, *faces[2], 24, 32).crop((0, 0, 20, 24)), (0, 8))
    else:
        ce = cut(set_, corner[0], corner[1], 32, 32)
    P['outer-e'] = ragged(ce, 'l')
    P['outer-w'] = ragged(lighten(mirror(ce)), 'r')
    for i, (x, y) in enumerate(flanks):
        f = cut(set_, x, y, 16, 32, lip=0)
        P[f'flank-e-{i}'] = ragged(f, 'tb' if False else 'l', 2)
        P[f'flank-w-{i}'] = ragged(lighten(mirror(f)), 'r', 2)
    face = cut(set_, *faces[0], 24, 32)
    # inner corners: a lit west-facing flank meeting a face (W), a face meeting a shaded east-facing flank (E)
    fl = cut(set_, flanks[0][0], flanks[0][1], 16, 32, lip=0)
    P['inner-w'] = ragged(join(lighten(mirror(fl)), face.crop((4, 0, 24, 32))), 'r').crop((0, 0, 32, 32))
    P['inner-e'] = ragged(join(face.crop((0, 0, 20, 32)), fl), 'l').crop((0, 0, 32, 32))
    # ends: a face's end columns dying out into the plain
    P['end-w'] = taper(cut(set_, *faces[1], 16, 32), 'l')
    P['end-e'] = taper(cut(set_, faces[1][0] + 8, faces[1][1], 16, 32), 'r')
    # north rims: the lip strip turned over, rock edge on top and the plateau below it
    for i, (x, y) in enumerate(faces[:3]):
        P[f'rim-{i}'] = ragged(flip(cut(set_, x, y + 2, 24, 12, lip=3)))
    P['rim-corner-e'] = ragged(flip(cut(set_, corner[0] + 4, corner[1] + 2, 24, 16, lip=3)), 'l')
    P['rim-corner-w'] = mirror(P['rim-corner-e'])
    return P


# calls: up to 52x52 at 1x (208 at 4x), 2 px between pieces
CALLS = [
    ('faces-a', [['face-0', 'face-1']]),
    ('faces-b', [['face-2', 'face-3']]),
    ('outer-e', [['outer-e', 'flank-e-0']]),
    ('outer-w', [['flank-w-0', 'outer-w']]),
    ('flanks', [['flank-e-1', 'flank-w-1', 'end-w']]),
    ('inner-w', [['inner-w', 'end-e']]),
    ('inner-e', [['inner-e']]),
    ('rims', [['rim-0', 'rim-1'], ['rim-2'], ['rim-corner-w', 'rim-corner-e']]),
]


def pack(P, rows):
    """Rows of pieces, each row left to right, rows top to bottom; returns the sheet and each piece's box."""
    W = max(sum(P[n].width for n in r) + 2 * (len(r) - 1) for r in rows)
    H = sum(max(P[n].height for n in r) for r in rows) + 2 * (len(rows) - 1)
    W, H = -(-W // 1), -(-H // 1)
    sheet = Image.new('RGBA', (W, H))
    boxes = {}
    y = 0
    for r in rows:
        x = 0
        for n in r:
            sheet.alpha_composite(P[n], (x, y))
            boxes[n] = [x, y, P[n].width, P[n].height]
            x += P[n].width + 2
        y += max(P[n].height for n in r) + 2
    return sheet, boxes


if __name__ == '__main__':
    mode = sys.argv[1]
    layout = {}
    for set_ in ['stone', 'winter']:
        P = pieces(set_)
        for cid, rows in CALLS:
            sheet, boxes = pack(P, rows)
            # 4x, the canvas padded to a multiple of 4 texels (it already is: 1x px * 4)
            sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(f'in/{set_}-{cid}.png')
            layout[f'{set_}-{cid}'] = boxes
        if mode == 'preview':
            sheet = Image.new('RGBA', (8 * 40, 3 * 40), (90, 110, 80, 255))
            for i, (n, im) in enumerate(P.items()):
                sheet.alpha_composite(im, ((i % 8) * 40 + 2, (i // 8) * 40 + 2))
            sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(f'preview-{set_}.png')
    json.dump(layout, open('layout.json', 'w'), indent=1)
