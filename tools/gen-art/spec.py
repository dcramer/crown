#!/usr/bin/env python3
"""
Art drawn from a people's IDENTITY.md sheet -> the sheets the game loads (public/gen/<people>/, pixel/genArt.ts).

  PEOPLE=coin python3 tools/gen-art/spec.py [--still] [id ...]

Reads tools/gen-art/<people>/spec/spec.json and the PixelLab downloads beside it (raw/<id>/<state>/rotations/<dir>.png
for a unit, raw/<id>.png for a building). Unlike process.mjs, nothing is fitted to our old sprite: each look keeps its
own size and brings its own cell and anchor (`ax`, `ay` at 2x in meta.json; sprites.ts, stature.ts read them).

- Units: the eight facings in our row order (S, SE, E, NE, N, NW, W, SW), each standing on one foot row and centred on
  the canvas's middle (PixelLab turns a look about it), in one cell as tight as the widest and tallest facing allows.
  `--still` lays the idle into every action's columns (a look not yet animated, for the lineups and a still crowd).
  `clips` {walk, attack}: the PixelLab animations (raw/<id>/<state>/animations/<name>/<dir>/frame_NNN.png, frame 0 the
  rotation it was drawn from, which places the clip); a facing with none takes its mirror's, flipped (W, SW, NW from
  E, SE, NE). `strays` (the spec's or a unit's): loose bits clear of the figure dropped from clip frames. `nofx`: an attack's flash and smoke taken out (fx/gunsmoke.ts draws the Company's); a number also takes out colours the idle doesn't wear. `bob`: a walk that only rises and settles (the Balloon). Every look falls by `collapse` (`wreck`: sinks
  and scorches, for machines). `recoil`: a gun's attack drawn as its kick from the idle, not a clip.
- Buildings: the look cropped to its pixels, standing on its own bottom row; `ay` is that row less the footprint's
  depth, as sprites.ts anchors ours; `d` its texels per 1× pixel (2, or 4 to match the units at density 4); `tell` [x0, y0, x1, y1], shares of its box, frames its icon (ui/specIcon.ts).
- `rear` (a unit's): its back facings (NE, N, NW) with the cream cloth darkened and, with `cross`, the team's cross on
  the back (`rear()`), since cream from behind reads as bare skin at game size.
- `alias` {look: look}: a squad's other men, a gun's second look and the camp's loads wear the first look's sheet.
- A seat's tiers parted without a call (the Night Elms' three trees, which PixelLab drew as one): `raise` {box, by} a
  part above the rest (a dead fork over a crown) stretched upward; `crown` {seam, scale, blend} everything above the seam
  scaled about its middle, eased back to 1 over `blend` so the trunk doesn't kink; `fringe` {...} moss strands and
  lanterns hung from the crown's lower edge. Leaves are told by `hue` [h0, h1] (the night leaf's blue-grey).
- Team paint: the prompts' magenta keyed to the six-step placeholder (#ff00f0..f5, darkest first), by value. `sat` (the
  spec's) the least saturation that counts as magenta: 0.45, or higher where a people's dull maroon outline is caught.
- `chroma` (the spec's, or a unit's own): the units' saturation scaled to the people's muted palette; `chroma_hues`
  [[h0, h1, k]] another scale for a band of hue (the ochre the night grade's saturation push turns orange).
- `team` (the spec's, merged with a unit's own): the team paint grown into the cloth round it (`grow`).
- `lift` (the spec's, merged with a unit's own): a dark people's darkest ramp raised a step and a cool rim inside its
  outline on the sun's side (`lift()`), so soot and black hide stay apart from forest floor and night.
- `slump` (the spec's or a unit's): the fall for low beasts, a sag flat instead of the knees-and-lie.
- `deepen` (the spec's, merged with a unit's own): `lift` the other way, for pale looks on snow and rime: the shading
  under `shade` sunk `sink` in value, and a one-texel `line` laid outside the outline on the shadow side (down and right).
"""
import colorsys, json, os, shutil, sys
from PIL import Image
from cloth import cloth

HERE = os.path.dirname(os.path.abspath(__file__))
PEOPLE = os.environ.get('PEOPLE', 'coin')
SPEC = f'{HERE}/{PEOPLE}/spec'
OUT = os.environ.get('OUT', f'{HERE}/../../public/gen/{PEOPLE}')
DIRS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']
STILL_SETS = [{'action': 'idle', 'n': 1}, {'action': 'walk', 'n': 4}, {'action': 'attack', 'n': 4}, {'action': 'die', 'n': 3}]

args = sys.argv[1:]
still = '--still' in args
only = [a for a in args if not a.startswith('--')]
spec = json.load(open(f'{SPEC}/spec.json'))


def magenta(r, g, b, floor=0.45):
    mx, mn = max(r, g, b), min(r, g, b)
    if mx < 60 or (mx - mn) / mx < floor:
        return False
    if mx == r:
        h = ((g - b) / (mx - mn) * 60 + 360) % 360
    elif mx == b:
        h = (r - g) / (mx - mn) * 60 + 240
    else:
        return False
    return 280 < h < 335


def key(im, chroma=1.0, hues=(), floor=0.45):
    """Opaque or clear (no half alpha), the magenta onto the team placeholder's steps by value, the rest's saturation
    times `chroma` (PixelLab paints a step brighter than ART-DIRECTION's muted palette; the night grade then lifts it)."""
    im = im.convert('RGBA')
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 128:
                px[x, y] = (0, 0, 0, 0)
            elif magenta(r, g, b, floor):
                v = max(r, g, b)
                px[x, y] = (255, 0, 240 + min(5, max(0, round((v - 70) / 185 * 5))), 255)
            elif chroma != 1.0 or hues:
                h, sat, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                k = next((c for h0, h1, c in hues if h0 <= h * 360 <= h1), chroma)
                px[x, y] = tuple(round(c * 255) for c in colorsys.hsv_to_rgb(h, sat * k, v)) + (255,)
            else:
                px[x, y] = (r, g, b, 255)
    return im


def team(im):
    px = im.load()
    return {(x, y) for y in range(im.height) for x in range(im.width) if px[x, y][3] and px[x, y][:3] == (255, 0, px[x, y][2]) and px[x, y][2] >= 240}


def grow(im, rule):
    """Team paint spread from where the prompt put it into the cloth round it, a texel at a time, until it covers
    `share` of the figure (IDENTITY.md: about 12%, AoE2's generous share) or `steps` run out: a 1-texel sash becomes
    a band, a hat crown takes its brim. Outline and highlights stay (luminance outside `lum`), and so does anything
    `keep` names by hue (skin, gilt). `cloth` [h0, h1, s0, s1, v0, v1] also seeds every pixel of that colour, and
    `band` [y0, y1, v0, v1, s1] a stripe across the figure (a canvas's, a cloak's hem)."""
    px = im.load()
    W, H = im.size
    body = sum(1 for y in range(H) for x in range(W) if px[x, y][3])
    paint = team(im)
    lum = rule.get('lum', [0.16, 0.86])
    keep = rule.get('keep', [])

    def hsv(c):
        return colorsys.rgb_to_hsv(c[0] / 255, c[1] / 255, c[2] / 255)

    def ok(x, y):
        c = px[x, y]
        if not c[3] or (x, y) in paint:
            return False
        h, s, v = hsv(c)
        l = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255
        if not lum[0] <= l <= lum[1]:
            return False
        return not any(k[0] <= h * 360 <= k[1] and s >= k[2] for k in keep)

    def put(x, y):
        c = px[x, y]
        v = max(c[:3])
        px[x, y] = (255, 0, 240 + min(5, max(0, round((v - 50) / 170 * 5))), 255)
        paint.add((x, y))

    if 'cloth' in rule:
        h0, h1, s0, s1, v0, v1 = rule['cloth']
        for y in range(H):
            for x in range(W):
                if px[x, y][3] and (x, y) not in paint:
                    h, s, v = hsv(px[x, y])
                    if h0 <= h * 360 <= h1 and s0 <= s <= s1 and v0 <= v <= v1:
                        put(x, y)
    if 'band' in rule:
        # a stripe across the figure: rows y0..y1 (shares of its height) of value v0..v1 and saturation under s1
        y0, y1, v0, v1, s1 = rule['band']
        b = im.getbbox()
        for y in range(b[1] + round(y0 * (b[3] - b[1])), b[1] + round(y1 * (b[3] - b[1]))):
            for x in range(W):
                if px[x, y][3] and (x, y) not in paint:
                    h, s, v = hsv(px[x, y])
                    if v0 <= v <= v1 and s <= s1:
                        put(x, y)
    for _ in range(rule.get('steps', 3)):
        if len(paint) >= rule.get('share', 0.12) * body:
            break
        edge = {(x + dx, y + dy) for x, y in paint for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + dx < W and 0 <= y + dy < H}
        for x, y in edge:
            if ok(x, y):
                put(x, y)
    return im


def rear(im, rule):
    """A back facing's cream cloth (it reads as bare skin from behind at game size) darkened into `cloth`
    [hue, sat, v0, v1] by its own shading, and with `cross` the team's cross painted on the back of the torso."""
    px = im.load()
    W, H = im.size
    h0, s0, v0, v1 = rule['cloth']
    cream = set()
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if not a or (r, g) == (255, 0):
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if 15 <= h * 360 <= 48 and 0.05 <= s <= 0.27 and v >= 0.56:
                cream.add((x, y))
                k = min(1, (v - 0.56) / 0.34)
                px[x, y] = tuple(round(c * 255) for c in colorsys.hsv_to_rgb(h0 / 360, s0, v0 + (v1 - v0) * k)) + (255,)
    if not rule.get('cross') or not cream:
        return im
    # the back: the cloth within `torso` [top, bottom], shares of the figure's height (a rider's sits high)
    fb = im.getbbox()
    t0, t1 = rule.get('torso', [0.22, 0.62])
    best = {(x, y) for x, y in cream if fb[1] + t0 * (fb[3] - fb[1]) <= y <= fb[1] + t1 * (fb[3] - fb[1])}
    if not best:
        return im
    xs, ys = sorted(p[0] for p in best), [p[1] for p in best]
    x0, x1, y0, y1 = xs[len(xs) // 10], xs[-1 - len(xs) // 10], min(ys), max(ys)
    if x1 - x0 < 4 or y1 - y0 < 5:
        return im
    cx = (x0 + x1) // 2
    bar = rule.get('bar', 2)
    arm = y0 + round((y1 - y0) * rule.get('arm', 0.3))
    paint = {(x, y) for x, y in best if cx - bar // 2 <= x < cx - bar // 2 + bar and y0 + 1 <= y <= y1 - 1}
    paint |= {(x, y) for x, y in best if arm <= y < arm + bar and x0 + 1 <= x <= x1 - 1}
    for x, y in paint:
        v = max(px[x, y][:3]) / 255
        px[x, y] = (255, 0, 240 + min(5, max(0, round((v - v0) / max(0.01, v1 - v0) * 4) + 1)), 255)
    return im


def lift(im, rule):
    """Soot-black figures off a dark ground: the darkest ramp (value under `dark`, the outline kept) raised `step`, and
    a one-texel `rim` colour laid inside the outline on the sun's side (up and left) at `k`. Team paint and glow kept."""
    px = im.load()
    W, H = im.size
    dark, step = rule.get('dark', 0.24), rule.get('step', 0.07)
    rim, k = rule.get('rim', [176, 196, 214]), rule.get('k', 0.45)
    clear = lambda x, y: not (0 <= x < W and 0 <= y < H) or not px[x, y][3]
    edge = {(x, y) for y in range(H) for x in range(W) if px[x, y][3] and any(clear(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
    out = im.copy()
    po = out.load()
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if not a or (x, y) in edge or (r, g) == (255, 0):
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if s > 0.5 and v > 0.4:
                continue
            if ((x - 1, y) in edge and clear(x - 2, y)) or ((x, y - 1) in edge and clear(x, y - 2)):
                po[x, y] = tuple(round(c + (t - c) * k) for c, t in zip((r, g, b), rim)) + (255,)
            elif v < dark:
                rr, gg, bb = colorsys.hsv_to_rgb(h, s, v + step)
                po[x, y] = (round(rr * 255), round(gg * 255), round(bb * 255), 255)
    return out


def deepen(im, rule, mirror=False):
    """Pale figures off pale ground: the shading (value under `shade`) a step darker by `sink`, and a one-texel `line`
    outside the outline on the shadow side (right and below), so bone and ice keep an edge on rime and snow. Team
    paint and glow kept. `mirror`: a frame to be flipped after, so its line goes on the left."""
    px = im.load()
    W, H = im.size
    shade, sink, line = rule.get('shade', 0.6), rule.get('sink', 0.1), tuple(rule.get('line', [24, 22, 30])) + (255,)
    solid = lambda x, y: 0 <= x < W and 0 <= y < H and px[x, y][3] > 127
    out = im.copy()
    po = out.load()
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if not a:
                if solid(x + (1 if mirror else -1), y) or solid(x, y - 1):
                    po[x, y] = line
                continue
            if (r, g) == (255, 0):
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if (s > 0.5 and v > 0.4) or v >= shade:
                continue
            rr, gg, bb = colorsys.hsv_to_rgb(h, s, max(0.04, v - sink))
            po[x, y] = (round(rr * 255), round(gg * 255), round(bb * 255), a)
    return out

def even(n):
    return n + (n & 1)


meta_path = f'{OUT}/meta.json'
meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {'units': {}, 'buildings': {}}

def offset(frame, rot):
    """Where a clip's canvas puts the rotation it was drawn from: its frame 0 is that rotation, padded."""
    fa, ra = frame.getchannel('A').load(), rot.getchannel('A').load()
    pts = [(x, y) for y in range(rot.height) for x in range(rot.width) if ra[x, y] >= 128]
    best = (-1, 0, 0)
    for dy in range(-8, frame.height - rot.height + 9):
        for dx in range(-8, frame.width - rot.width + 9):
            n = sum(1 for x, y in pts if 0 <= x + dx < frame.width and 0 <= y + dy < frame.height and fa[x + dx, y + dy] >= 128)
            if n > best[0]:
                best = (n, dx, dy)
    return best[1], best[2]


def strays(f, near=3, small=24):
    """A clip frame without the loose bits PixelLab drew clear of the figure (an arrow in flight, a spark): they would
    widen the cell, and the game draws its own missiles. Kept: the biggest piece, and anything large or touching its box."""
    a = f.getchannel('A').load()
    w, h = f.size
    seen, parts = set(), []
    for y in range(h):
        for x in range(w):
            if a[x, y] == 0 or (x, y) in seen:
                continue
            seen.add((x, y))
            todo, part = [(x, y)], []
            while todo:
                px, py = todo.pop()
                part.append((px, py))
                for nx in (px - 1, px, px + 1):
                    for ny in (py - 1, py, py + 1):
                        if 0 <= nx < w and 0 <= ny < h and a[nx, ny] and (nx, ny) not in seen:
                            seen.add((nx, ny))
                            todo.append((nx, ny))
            parts.append(part)
    if len(parts) < 2:
        return f
    big = max(parts, key=len)
    x0, y0 = min(p[0] for p in big) - near, min(p[1] for p in big) - near
    x1, y1 = max(p[0] for p in big) + near, max(p[1] for p in big) + near
    out = f.copy()
    px = out.load()
    for part in parts:
        if part is big or len(part) >= small or any(x0 <= x <= x1 and y0 <= y <= y1 for x, y in part):
            continue
        for x, y in part:
            px[x, y] = (0, 0, 0, 0)
    return out


def nofx(f, idle, dx, dy, far=None):
    """A clip frame without the flash and smoke PixelLab drew into it (the game draws its own: fx/gunsmoke.ts): a fire-hot
    texel takes the idle's texel under it, or none, and only the figure's largest piece is kept (a puff that broke off).
    `far` (a number): so does any texel further than that (summed RGB) from every colour the idle wears, which takes
    out swooshes, starbursts and props drawn in colours the figure doesn't have (the Gnash)."""
    f = f.copy()
    px, ip = f.load(), idle.load()
    W, H = f.size
    wears = {ip[x, y][:3] for y in range(idle.height) for x in range(idle.width) if ip[x, y][3]} if far else ()
    gap = {}
    for y in range(H):
        for x in range(W):
            c = px[x, y]
            if not c[3] or (c[0] == 255 and c[1] == 0 and c[2] >= 240):
                continue
            if far and c[:3] not in gap:
                gap[c[:3]] = min(sum(abs(a - b) for a, b in zip(c, w)) for w in wears)
            h, s, v = colorsys.rgb_to_hsv(c[0] / 255, c[1] / 255, c[2] / 255)
            if (0.01 <= h <= 0.18 and s > 0.3 and v > 0.7) or (v > 0.93 and s < 0.25) or (far and gap[c[:3]] > far):
                ix, iy = x - dx, y - dy
                i = ip[ix, iy] if 0 <= ix < idle.width and 0 <= iy < idle.height else (0, 0, 0, 0)
                if not i[3] or sum(abs(i[k] - c[k]) for k in range(3)) > 60:
                    px[x, y] = i if i[3] else (0, 0, 0, 0)
    seen, best = set(), []
    for y in range(H):
        for x in range(W):
            if px[x, y][3] and (x, y) not in seen:
                part, todo = [], [(x, y)]
                seen.add((x, y))
                while todo:
                    a, b = todo.pop()
                    part.append((a, b))
                    for na in (a - 1, a, a + 1):
                        for nb in (b - 1, b, b + 1):
                            if 0 <= na < W and 0 <= nb < H and (na, nb) not in seen and px[na, nb][3]:
                                seen.add((na, nb))
                                todo.append((na, nb))
                if len(part) > len(best):
                    best = part
    keep = set(best)
    for y in range(H):
        for x in range(W):
            if px[x, y][3] and (x, y) not in keep:
                px[x, y] = (0, 0, 0, 0)
    return f


def collapse(fig, wreck, slump=False):
    """A short shared fall from the idle (the coordinator: falls may share one): a living thing drops to its knees,
    leans and lies; a machine or a balloon only sinks and scorches; a `slump`ing beast (low, long: lying it down would
    stand it on end) sags flat, spreading and darkening. Team paint keeps its placeholder."""
    W, H = fig.size
    out = []
    for n in range(3):
        if slump:
            w, h = round(W * (1.04, 1.1, 1.16)[n]), max(1, round(H * (0.72, 0.48, 0.28)[n]))
            f = fig.resize((w, h), Image.NEAREST)
            px = f.load()
            k = 0.86 - 0.12 * n
            for y in range(h):
                for x in range(w):
                    r, g, b, a = px[x, y]
                    if a and not (r == 255 and g == 0 and b >= 240):
                        px[x, y] = (round(r * k), round(g * k), round(b * k), a)
            out.append((f, (W - w) // 2, 0))
        elif wreck:
            f = fig.copy()
            px = f.load()
            k = 0.82 - 0.14 * n
            for y in range(H):
                for x in range(W):
                    r, g, b, a = px[x, y]
                    if a and not (r == 255 and g == 0 and b >= 240):
                        px[x, y] = (round(r * k), round(g * k * 0.95), round(b * k * 0.9), a)
            out.append((f, 0, 1 + n))
        elif n < 2:
            # knees, then a lean: everything above the knee let down, then sheared toward the fall
            f = Image.new('RGBA', (W + H // 2, H))
            src = fig.load()
            px = f.load()
            knee = H - max(2, H // 5)
            drop = H // 6 * (n + 1)
            for y in range(H):
                for x in range(W):
                    if not src[x, y][3]:
                        continue
                    ny = y if y >= knee else min(knee - 1, y + drop)
                    nx = x + (round((knee - y) * 0.45) if n == 1 and y < knee else 0)
                    if 0 <= nx < f.width and 0 <= ny < H and not px[nx, ny][3]:
                        px[nx, ny] = src[x, y]
            out.append((f, 0, 0))
        else:
            f = fig.transpose(Image.Transpose.ROTATE_270)
            out.append((f, (W - f.width) // 2 + W // 4, 0))
    return out


for uid, u in spec['units'].items():
    if only and uid not in only:
        continue
    raw = f'{SPEC}/raw/{uid}'
    state = next(d for d in os.listdir(raw) if os.path.isdir(f'{raw}/{d}'))
    shift = u.get('shift', 0)
    chroma = u.get('chroma', spec.get('chroma', 1.0))
    hues = spec.get('chroma_hues', [])
    rule = {**spec.get('team', {}), **u.get('team', {})} if 'team' in u or 'team' in spec else None

    def prep(path, r, mirror=False):
        im = key(Image.open(path), chroma, hues, spec.get('sat', 0.45))
        im = grow(im, rule) if rule else im
        im = rear(im, u['rear']) if 'rear' in u and r in (3, 4, 5) else im
        lf = {**spec.get('lift', {}), **u.get('lift', {})} if 'lift' in u or 'lift' in spec else None
        im = lift(im, lf) if lf else im
        dp = {**spec.get('deepen', {}), **u.get('deepen', {})} if 'deepen' in u or 'deepen' in spec else None
        return deepen(im, dp, mirror) if dp else im

    # our facing i is PixelLab's facing i - shift (a look drawn three-quarter turned the whole set one step round)
    src = [DIRS[(i - shift) % 8] for i in range(8)]
    raws = [Image.open(f'{raw}/{state}/rotations/{d}.png').convert('RGBA') for d in src]
    ims = [prep(f'{raw}/{state}/rotations/{d}.png', i) for i, d in enumerate(src)]
    clips = u.get('clips', {})
    animated = bool(clips) or u.get('bob')
    # every frame as (image, its canvas's origin from the anchor): rel x from the anchor column, rel y from the feet row
    cells = []  # per facing: {action: [(im, rx, ry)]}
    for r in range(8):
        im, b = ims[r], ims[r].getbbox()
        cx, foot = im.width / 2, b[3]
        base = (-cx, -foot)
        row = {'idle': [(im, *base)]}
        for act in ('walk', 'attack'):
            name = clips.get(act)
            far = u.get('nofx') if type(u.get('nofx')) in (int, float) else None
            fx = (lambda f, i, dx, dy: nofx(f, i, dx, dy, far)) if act == 'attack' and u.get('nofx') else (lambda f, i, dx, dy: f)
            clean = (lambda f, i, dx, dy: strays(fx(f, i, dx, dy))) if u.get('strays', spec.get('strays')) else fx
            frames = None
            if name:
                d = f'{raw}/{state}/animations/{name}'
                mine, partner = src[r], src[(8 - r) % 8]
                if os.path.isdir(f'{d}/{mine}'):
                    dx, dy = offset(Image.open(f'{d}/{mine}/frame_000.png').convert('RGBA'), raws[r])
                    frames = [(clean(prep(f'{d}/{mine}/frame_{k:03d}.png', r), ims[r], dx, dy), base[0] - dx, base[1] - dy) for k in range(1, 5)]
                elif os.path.isdir(f'{d}/{partner}'):
                    # the other side's clip, mirrored about the anchor (W, SW, NW from E, SE, NE)
                    m = (8 - r) % 8
                    mb = ims[m].getbbox()
                    dx, dy = offset(Image.open(f'{d}/{partner}/frame_000.png').convert('RGBA'), raws[m])
                    frames = []
                    for k in range(1, 5):
                        f = clean(prep(f'{d}/{partner}/frame_{k:03d}.png', r, True), ims[m], dx, dy)
                        rx = -ims[m].width / 2 - dx
                        frames.append((f.transpose(Image.Transpose.FLIP_LEFT_RIGHT), -rx - f.width, -mb[3] - dy))
            if frames is None and act == 'attack' and u.get('recoil'):
                # a gun's kick: thrown back along its line, then run up again (its flash and smoke are fx/gunsmoke.ts's)
                fx, fy = [(0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1)][r]
                frames = [(im, base[0] - fx * k, base[1] - fy * k * 0.5) for k in (0, 4, 2, 1)]
            if frames is None and act == 'walk' and u.get('bob'):
                frames = [(im, base[0], base[1] - (k % 2)) for k in range(4)]
            row[act] = frames or [(im, *base)] * 4
        fig = im.crop(b)
        row['die'] = [(f, -cx + b[0] + ox, -f.height + oy) for f, ox, oy in collapse(fig, u.get('wreck', False), u.get('slump', spec.get('slump', False)))]
        cells.append(row)
    sets = [{'action': a, 'n': len(cells[0][a])} for a in ('idle', 'walk', 'attack', 'die')] if animated or still else [{'action': 'idle', 'n': 1}]
    order = [a['action'] for a in sets]
    # the cell: as tight as every frame allows, the anchor on the feet's row and the middle column
    ext = [(rx + f.getbbox()[0], ry + f.getbbox()[1], rx + f.getbbox()[2], ry + f.getbbox()[3]) for row in cells for a in order for f, rx, ry in row[a] if f.getbbox()]
    half = max(max(-e[0], e[2]) for e in ext)
    top, below = -min(e[1] for e in ext), max(0, max(e[3] for e in ext))
    fw = even(int(half * 2 + 0.999) + 2)
    ax, ay = fw // 2, int(top + 0.999) + 2
    fh = even(ay + int(below + 0.999) + 2)
    cols = sum(a['n'] for a in sets)
    sheet = Image.new('RGBA', (fw * cols, fh * 8))
    for r, row in enumerate(cells):
        c = 0
        for a in order:
            for f, rx, ry in row[a]:
                sheet.paste(f, (c * fw + ax + round(rx), r * fh + ay + round(ry)), f)
                c += 1
    sheet.save(f'{OUT}/{uid}.png')
    k, _, v = uid.partition('-')
    meta['units'][uid] = {'key': k, 'variant': v, 'fw': fw, 'fh': fh, 'cols': cols, 'rows': 8, 'sets': sets, 'ax': ax, 'ay': ay}
    print(f'{uid}: cell {fw}x{fh}, anchor {ax},{ay}; at 1x {top / 2:g} tall; ' + ', '.join(f"{a['action']} {a['n']}" for a in sets) + (' (animated)' if animated else ''))

def leafy(c, hue):
    r, g, b, a = c
    h, s_, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    # (a leaf's dark outline is barely saturated, but still blue)
    return a > 127 and hue[0] - 0.05 < h < hue[1] + 0.05 and (s_ > 0.12 or v < 0.35)


def raise_part(im, rule, hue):
    """`raise`: the largest piece in `box` (shares of the look) that isn't leaf, stretched upward `by` about the
    box's foot, drawn behind the rest so the leaves still cover its roots."""
    w, h = im.size
    x0, y0, x1, y1 = (round(v * (w if i % 2 == 0 else h)) for i, v in enumerate(rule['box']))
    by = rule['by']
    src = im.load()
    bare = {(x, y) for y in range(y0, y1) for x in range(x0, x1) if src[x, y][3] > 127 and not leafy(src[x, y], hue)}
    # its largest connected piece (8-way): stray texels round the leaves stay put
    best, seen = set(), set()
    for p0 in bare:
        if p0 in seen:
            continue
        piece, todo = set(), [p0]
        while todo:
            q = todo.pop()
            if q in seen or q not in bare:
                continue
            seen.add(q)
            piece.add(q)
            todo += [(q[0] + dx, q[1] + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
        best = max(best, piece, key=len)
    # and its dark outline, which reads as leaf by hue
    dim = lambda c: c[3] > 127 and max(c[:3]) < 90
    for _ in range(2):
        best |= {(x + dx, y + dy) for x, y in best for dx in (-1, 0, 1) for dy in (-1, 0, 1)
                 if x0 <= x + dx < x1 and y0 <= y + dy < y1 and dim(src[x + dx, y + dy])}
    pad = round((y1 - y0) * (by - 1))
    out = Image.new('RGBA', (w, h + pad))
    part = out.load()
    for y in range(y0 - pad, y1):
        sy = int(y1 - (y1 - y) / by)
        for x in range(x0, x1):
            if (x, sy) in best:
                part[x, y + pad] = src[x, sy]
    rest = im.copy()
    rp = rest.load()
    for q in best:
        rp[q] = (0, 0, 0, 0)
    out.alpha_composite(rest, (0, pad))
    return out


def crown(im, rule):
    """`crown`: above `seam` (a share of the height) the look scaled by `scale` about its middle column, easing from
    the full scale to 1 over the `blend` share above the seam."""
    w, h = im.size
    ys, yb, k = rule['seam'] * h, (rule['seam'] - rule['blend']) * h, rule['scale']
    sc = lambda y: k if y <= yb else (1 + (k - 1) * (ys - y) / (ys - yb) if y < ys else 1)
    # each source row's height out, summed upward from the seam
    pos, at = {}, ys
    for y in range(int(ys), -1, -1):
        pos[y] = at
        at -= sc(y)
    top = min(0, at)
    W = max(w, int(w * max(k, 1)) + 2)
    out = Image.new('RGBA', (W, round(h - top)))
    src, dst = im.load(), out.load()
    cx, ox, oy = w / 2, (W - w) // 2, -top
    ys_i = int(ys)
    for y in range(ys_i + 1, h):
        for x in range(w):
            dst[x + ox, y + oy] = src[x, y]
    rows = sorted(pos)
    j = 0
    for yo in range(int(at + 1), ys_i + 1):
        while j + 1 < len(rows) and pos[rows[j + 1]] <= yo:
            j += 1
        y = rows[j]
        s_ = sc(y)
        for xo in range(W):
            x = cx + (xo - ox - cx) / s_
            if 0 <= x < w:
                dst[xo, round(yo + oy)] = src[int(x), y]
    return out


def fringe(im, rule, hue):
    """`fringe`: moss strands hung every `every` texels from the crown's lower edge (above `seam`), `len` [a, b] long,
    swaying and thinning to a point; `lanterns` of the longest end in a moonlit lantern with a glow."""
    import math
    w, h = im.size
    px = im.load()
    ys, (a, b), ev = int(rule['seam'] * h), rule['len'], rule['every']
    light, mid, dark, line = [tuple(c) + (255,) for c in rule['moss']]
    edge = []
    for x in range(4, w - 8, ev):
        x += (x * 7919) % 3
        for y in range(ys, 0, -1):
            if leafy(px[x, y], hue) and leafy(px[x, y - 2], hue):
                edge.append((x, y))
                break
    hang = []
    for x, y in edge:
        n = a + (x * 2654435761) % (b - a + 1)
        ph = (x * 37 % 11) / 2
        for i in range(n):
            wd = max(1, round(5 * (1 - i / n) + 0.5))
            sx = x + round(1.6 * math.sin(i / 7 + ph) * i / n)
            for dx in range(wd):
                px[sx + dx, y + i] = (light, mid, mid, dark, dark)[min(4, dx * 5 // wd)]
            for ex in (sx - 1, sx + wd):
                if px[ex, y + i][3] < 128:
                    px[ex, y + i] = line
        hang.append((n, sx, y + n))
    lit, core, frame = [tuple(c) + (255,) for c in rule['lantern']]
    glow = lit[:3] + (90,)
    picks = sorted(sorted(hang, reverse=True)[: rule['lanterns'] * 3], key=lambda t: t[1])[1::3][: rule['lanterns']]
    for _, x, y in picks:
        for dy in range(-4, 24):
            for dx in range(-8, 12):
                if (dx - 2) ** 2 / 100 + (dy - 10) ** 2 / 196 <= 1 and px[x + dx, y + dy][3] < 200:
                    px[x + dx, y + dy] = glow
        for dy in range(2, 20):
            for dx in range(-3, 8):
                edge_ = dy in (2, 19) or dx in (-3, 7)
                px[x + dx, y + dy] = frame if edge_ else (core if 1 <= dx <= 3 and 6 <= dy <= 15 else lit)
        for dx in range(-1, 6):
            px[x + dx, y + 1] = frame
    return im


for bid, b in spec['buildings'].items():
    if only and bid not in only:
        continue
    im = key(Image.open(f'{SPEC}/raw/{bid}.png'))
    im = im.crop(im.getbbox())
    if 'cloth' in spec or 'cloth' in b:
        im = cloth(im, {**spec.get('cloth', {}), **b.get('cloth', {})})
    hue = spec.get('hue', (0.5, 0.7))
    if 'raise' in b:
        im = raise_part(im, b['raise'], hue)
    if 'fringe' in b:
        im = fringe(im, b['fringe'], hue)
    if 'crown' in b:
        im = crown(im, b['crown'])
    im = im.crop(im.getbbox())
    d = b.get('d', 2)
    w, h = -(-im.width // d) * d, -(-im.height // d) * d
    out = Image.new('RGBA', (w, h))
    out.paste(im, ((w - im.width) // 2, h - im.height), im)
    out.save(f'{OUT}/{bid}.png')
    meta['buildings'][bid] = {'w': w, 'h': h, 'ay': h - b['size'] * 8 * d, **({'d': d} if d != 2 else {}), **({'tell': b['tell']} if 'tell' in b else {})}
    print(f'{bid}: {w}x{h} at {d}x ({w / d:g} x {h / d:g})')

# `ages` (the Empire's): genArt finds a building by its key and the side's Age, so each later Age gets the last look drawn
for k in sorted({bid.rpartition('-')[0] for bid in spec['buildings']}) if spec.get('ages') else []:
    drawn = sorted(int(bid.rpartition('-')[2]) for bid in spec['buildings'] if bid.rpartition('-')[0] == k)
    for n in range(drawn[0] + 1, spec['ages']):
        if n in drawn or (only and f'{k}-{max(a for a in drawn if a < n)}' not in only):
            continue
        src = f'{k}-{max(a for a in drawn if a < n)}'
        shutil.copy(f'{OUT}/{src}.png', f'{OUT}/{k}-{n}.png')
        meta['buildings'][f'{k}-{n}'] = meta['buildings'][src]

# `alias`: a look not yet drawn from the spec wears another's sheet (one look per squad), so none of the old art shows
for a, src in spec.get('alias', {}).items():
    if a.startswith('_') or (only and src not in only and a not in only):
        continue
    shutil.copy(f'{OUT}/{src}.png', f'{OUT}/{a}.png')
    k, _, v = a.partition('-')
    meta['units'][a] = {**meta['units'][src], 'key': k, 'variant': v}

json.dump(meta, open(meta_path, 'w'), indent=1)
