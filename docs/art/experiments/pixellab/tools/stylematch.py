# stylematch.py: measure a sprite sheet's style against ours, and pull PixelLab's sheets toward ours.
#   python3 tools/stylematch.py measure            # the table: ours vs PixelLab, per unit
#   python3 tools/stylematch.py match              # writes units/<unit>-{2x,1x}-matched.png (TEAM_KEY kept)
# Run from docs/art/experiments/pixellab. Team pixels (our team ramp, PixelLab's TEAM_KEY) are left out of every number.
import sys, os, colorsys, json
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from teamsim import RAMPS

def hx(s): return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
TEAM = {hx(c) for r in RAMPS.values() for c in r}
def is_team(p): return (p[0] == 0xff and p[1] == 0 and 0xf0 <= p[2] <= 0xf5) or p[:3] in TEAM
def luma(p): return (.299 * p[0] + .587 * p[1] + .114 * p[2]) / 255
def sat(p): return colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)[1]

UNITS = {  # ours: sheet, frame size, the side it was exported at; PixelLab: the keyed sheets and cell size
    'pikeneer': dict(ours='ours/pikeneer-t1-sheet.png', ofw=26, pal='ref/company-palette.png'),
    'rimeling': dict(ours='ours/rimeling-t0-sheet.png', ofw=22, pal='ref/rime-palette.png'),
    'hild': dict(ours='ours/hild-t0-sheet.png', ofw=36, pal='ref/rime-palette.png'),
}
META = json.load(open('units/sheets.json'))

def cells(im, cw, ch, cols=None):
    cols = cols or im.width // cw
    for y in range(im.height // ch):
        for x in range(cols):
            c = im.crop((x * cw, y * ch, (x + 1) * cw, (y + 1) * ch))
            if c.getbbox(): yield c

def outline_mask(im):
    """Opaque pixels with a transparent (or off-canvas) 4-neighbour: the silhouette's edge."""
    P = im.load(); w, h = im.size; out = set()
    for y in range(h):
        for x in range(w):
            if not P[x, y][3]: continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                X, Y = x + dx, y + dy
                if not (0 <= X < w and 0 <= Y < h) or not P[X, Y][3]: out.add((x, y)); break
    return out

def stats(frames):
    L, S, O, local, cols = [], [], [], [], []
    for im in frames:
        im = im.convert('RGBA'); P = im.load(); w, h = im.size; edge = outline_mask(im); cs = set()
        for y in range(h):
            for x in range(w):
                p = P[x, y]
                if not p[3] or is_team(p): continue
                cs.add(p[:3])
                if (x, y) in edge: O.append(p); continue
                L.append(luma(p)); S.append(sat(p))
                if x + 1 < w and P[x + 1, y][3] and not is_team(P[x + 1, y]): local.append(abs(luma(p) - luma(P[x + 1, y])))
                if y + 1 < h and P[x, y + 1][3] and not is_team(P[x, y + 1]): local.append(abs(luma(p) - luma(P[x, y + 1])))
        cols.append(len(cs))
    L.sort(); q = lambda a, f: a[min(len(a) - 1, int(f * len(a)))]
    mean = sum(L) / len(L); std = (sum((v - mean) ** 2 for v in L) / len(L)) ** .5
    ol = [luma(p) for p in O]
    orgb = tuple(round(sum(p[i] for p in O) / len(O)) for i in range(3))
    return dict(luma_p5=round(q(L, .05), 3), luma_p50=round(q(L, .5), 3), luma_p95=round(q(L, .95), 3), luma_std=round(std, 3),
                local_contrast=round(sum(local) / len(local), 3), highlights=round(sum(v > .7 for v in L) / len(L), 3),
                sat=round(sum(S) / len(S), 3), outline_luma=round(sum(ol) / len(ol), 3), outline_black=round(sum(v < .06 for v in ol) / len(ol), 3),
                outline_rgb='#%02x%02x%02x' % orgb, colours_per_frame=round(sum(cols) / len(cols), 1))

def ours_frames(u):
    c = UNITS[u]; im = Image.open(c['ours']).convert('RGBA')
    return list(cells(im, c['ofw'], c['ofw'], 12))  # idle, walk, attack, die: the burrow set (Rimeling) left out

def theirs_frames(u, res='2x', kind='keyed'):
    cw, ch = META[u]['cell_2x']
    if res == '1x': cw, ch = cw // 2, ch // 2
    return list(cells(Image.open(f'units/{u}-{res}-{kind}.png').convert('RGBA'), cw, ch))

# ---- the match
def quantiles(vals, n=101):
    vals = sorted(vals); return [vals[min(len(vals) - 1, int(i / (n - 1) * (len(vals) - 1)))] for i in range(n)]

def lut(src_q, dst_q):
    """Luma -> luma, by matching quantiles (histogram matching), as a piecewise-linear map."""
    def f(v):
        if v <= src_q[0]: return dst_q[0]
        for i in range(1, len(src_q)):
            if v <= src_q[i]:
                a, b = src_q[i - 1], src_q[i]; t = 0 if b == a else (v - a) / (b - a)
                return dst_q[i - 1] + t * (dst_q[i] - dst_q[i - 1])
        return dst_q[-1]
    return f

def set_luma_sat(p, L, s_scale):
    h, s, v = colorsys.rgb_to_hsv(p[0] / 255, p[1] / 255, p[2] / 255)
    s = min(1, s * s_scale); r, g, b = colorsys.hsv_to_rgb(h, s, v)
    cur = (.299 * r + .587 * g + .114 * b) or 1e-4
    k = L / cur; r, g, b = r * k, g * k, b * k
    m = max(r, g, b)
    if m > 1: r, g, b = r / m, g / m, b / m  # over-bright: keep the hue, give up a little luma
    return (round(r * 255), round(g * 255), round(b * 255))

def match(sheet, ref_stats, src_stats, src_L, dst_L, pal, outline_rgb, selective=True):
    """1. luma histogram -> ours (compresses highlights, lifts shadows; kills speculars by clamping to our p95);
    2. saturation scaled to our mean; 3. the outline: pure black -> our outline tone, or a darkened copy of the
    pixel inside it where the inside is light (selective outline); 4. snap to the people's palette."""
    from process import nearest
    f = lut(quantiles(src_L), quantiles(dst_L)); s_scale = ref_stats['sat'] / max(.01, src_stats['sat'])
    im = sheet.convert('RGBA'); P = im.load(); w, h = im.size; edge = outline_mask(im); out = im.copy(); O = out.load(); memo = {}
    for y in range(h):
        for x in range(w):
            p = P[x, y]
            if not p[3] or is_team(p): continue
            if (x, y) in edge and luma(p) < .12:
                if selective:  # take the colour one step in, darkened: a coloured outline, like ours
                    inner = [P[x + dx, y + dy] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + dx < w and 0 <= y + dy < h
                             and P[x + dx, y + dy][3] and (x + dx, y + dy) not in edge and not is_team(P[x + dx, y + dy])]
                    if inner:
                        q = max(inner, key=luma); c = set_luma_sat(q, min(ref_stats['outline_luma'] * 1.6, f(luma(q)) * .45), s_scale)
                        O[x, y] = nearest(c, pal, memo) + (255,); continue
                O[x, y] = outline_rgb + (255,); continue
            O[x, y] = nearest(set_luma_sat(p, f(luma(p)), s_scale), pal, memo) + (255,)
    return out

def pixels_L(frames, inner_only=True):
    out = []
    for im in frames:
        P = im.load(); edge = outline_mask(im)
        for y in range(im.height):
            for x in range(im.width):
                p = P[x, y]
                if p[3] and not is_team(p) and not (inner_only and (x, y) in edge): out.append(luma(p))
    return out

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'measure'
    if cmd == 'measure':
        rows = {}
        for u in ('pikeneer', 'rimeling'):
            rows[f'{u} ours'] = stats(ours_frames(u))
            for res in ('2x', '1x'):
                for kind in ('keyed', 'matched'):
                    if os.path.exists(f'units/{u}-{res}-{kind}.png'): rows[f'{u} pixellab {res} {kind}'] = stats(theirs_frames(u, res, kind))
        keys = list(next(iter(rows.values())).keys())
        print('| set | ' + ' | '.join(keys) + ' |'); print('|---' * (len(keys) + 1) + '|')
        for k, v in rows.items(): print(f'| {k} | ' + ' | '.join(str(v[c]) for c in keys) + ' |')
        json.dump(rows, open('units/style-stats.json', 'w'), indent=1)
    elif cmd == 'match':
        from process import palette, downscale
        for u in sys.argv[2:] or ('pikeneer', 'rimeling'):
            ours = ours_frames(u); ref = stats(ours); src2 = theirs_frames(u, '2x')
            sheet = Image.open(f'units/{u}-2x-keyed.png').convert('RGBA')
            m = match(sheet, ref, stats(src2), pixels_L(src2), pixels_L(ours), palette(UNITS[u]['pal']), hx(ref['outline_rgb'][1:]))
            m.save(f'units/{u}-2x-matched.png'); downscale(m).save(f'units/{u}-1x-matched.png'); print(u, 'matched')

# ---- v2: scale to our figure first, then match at play size, snapping to the colours our own sheets use
def mode_resize(im, w, h):
    """Any-factor downscale that keeps pixel art: each target pixel takes the commonest opaque colour of its source box
    (ties to the darkest, so outlines survive), or stays empty when under 40% of the box is drawn."""
    P = im.load(); W, H = im.size; out = Image.new('RGBA', (w, h)); O = out.load()
    for y in range(h):
        for x in range(w):
            x0, x1 = int(x * W / w), max(int(x * W / w) + 1, int((x + 1) * W / w))
            y0, y1 = int(y * H / h), max(int(y * H / h) + 1, int((y + 1) * H / h))
            box = [P[i, j] for i in range(x0, x1) for j in range(y0, y1)]; op = [p for p in box if p[3]]
            if len(op) < .4 * len(box): continue
            O[x, y] = max(set(op), key=lambda c: (op.count(c), -sum(c[:3])))
    return out

def figure_h(frames):
    return sorted(f.getbbox()[3] - f.getbbox()[1] for f in frames if f.getbbox())[len(frames) // 2]

def our_colours(u):
    c = UNITS[u]; im = Image.open(c['ours']).convert('RGBA')
    return sorted({p[:3] for p in im.getdata() if p[3] and not is_team(p)})

def match2(u, scale_to_ours=True):
    from process import palette
    ours = ours_frames(u); ref = stats(ours)
    sheet = Image.open(f'units/{u}-2x-keyed.png').convert('RGBA'); cw, ch = META[u]['cell_2x']
    k = figure_h(ours) / figure_h(theirs_frames(u, '2x')) if scale_to_ours else .5
    nw, nh = round(cw * k), round(ch * k)
    small = Image.new('RGBA', (nw * 13, nh * 8))
    for r in range(8):
        for c in range(13): small.alpha_composite(mode_resize(sheet.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)), nw, nh), (c * nw, r * nh))
    src = list(cells(small, nw, nh))
    pal = our_colours(u) + palette(UNITS[u]['pal'])
    m = match(small, ref, stats(src), pixels_L(src), pixels_L(ours), pal, hx(ref['outline_rgb'][1:]))
    return m, (nw, nh), k

if __name__ == '__main__' and sys.argv[1:2] == ['match2']:
    for u in sys.argv[2:] or ('pikeneer', 'rimeling'):
        m, cell, k = match2(u); m.save(f'units/{u}-play-matched.png')
        meta = json.load(open('units/sheets.json')); meta[u]['cell_play'] = list(cell); meta[u]['play_scale'] = round(k, 3)
        json.dump(meta, open('units/sheets.json', 'w'), indent=1); print(u, 'cell', cell, 'scale', round(k, 3))
