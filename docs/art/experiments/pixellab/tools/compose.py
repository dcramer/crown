# Side-by-side sheets, the team-colour sheet and the battle composites, from docs/art/experiments/pixellab.
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont
from teamsim import bake
os.makedirs('sheets', exist_ok=True)
DIRS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']
# our sheet rows, by the engine's facing: row 0 south, 4 north; 1-3 the east half, 5-7 the west half (prowl pose)
OUR_ROW = {'south': 0, 'south-east': 1, 'east': 2, 'north-east': 3, 'north': 4, 'north-west': 5, 'west': 6, 'south-west': 7}
GROUND = (58, 70, 52, 255)
try: FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
except OSError: FONT = ImageFont.load_default()

def ours(name, team, d, col=0):
    fw = {'hild': 36, 'pikeneer': 26}[name]
    s = Image.open(f'ours/{name}-t{team}-sheet.png').convert('RGBA')
    r = OUR_ROW[d]
    return s.crop((col * fw, r * fw, (col + 1) * fw, (r + 1) * fw))

def gen(v, d): return Image.open(f'gen/{v}/{d}.png').convert('RGBA')

def sheet(rows, scale, out, label_w=230):
    """rows: [(label, [RGBA images])]: each row at `scale`, labels in plain text."""
    rh = [max(im.height for im in ims) * scale + 8 for _, ims in rows]
    W = label_w + max(sum(im.width * scale + 6 for im in ims) for _, ims in rows) + 8
    can = Image.new('RGBA', (W, sum(rh) + 8), GROUND); dr = ImageDraw.Draw(can); y = 4
    for (lab, ims), h in zip(rows, rh):
        dr.text((8, y + h // 2 - 8), lab, fill=(230, 226, 210, 255), font=FONT)
        x = label_w
        for im in ims:
            big = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
            can.alpha_composite(big, (x, y + h - 4 - big.height)); x += big.width + 6
        y += h
    can.save(out); print(out, can.size)

# --- 1. rotations side by side, 1x and 2x; generated keyed to side 1 (red) like ours
hild_rows = [('ours: drawn in code (36 px)', [ours('hild', 1, d) for d in DIRS]),
             ('(a) text only, 36 px', [bake(gen('hild-a', d), 1) for d in DIRS]),
             ('(b) our south as reference', [bake(gen('hild-b', d), 1) for d in DIRS]),
             ('(c) locked to rime palette', [bake(gen('hild-c', d), 1) for d in DIRS]),
             ('(d) text only, 72 px (hi-res)', [bake(gen('hild-d-hires', d), 1) for d in DIRS])]
for s in (1, 2): sheet(hild_rows, s, f'sheets/hild-rotations-{s}x.png')
pike_rows = [('ours: drawn in code (26 px)', [ours('pikeneer', 1, d) for d in DIRS]),
             ('(a) text only, 28 px', [bake(gen('pikeneer-a', d), 1) for d in DIRS])]
for s in (1, 2): sheet(pike_rows, s, f'sheets/pikeneer-rotations-{s}x.png')

# --- 2. team colour: our bake vs the same bake replayed on generated art (south + east), sides 0, 1, 3
SIDES = [0, 1, 3]
rows = [('ours (engine bake)', [ours('hild', t, d) for d in ('south', 'east') for t in SIDES])]
for v, lab in (('hild-a', '(a) text'), ('hild-b', '(b) reference'), ('hild-c', '(c) palette'), ('hild-d-hires', '(d) hi-res')):
    rows.append((lab + ' keyed', [bake(gen(v, d), t) for d in ('south', 'east') for t in SIDES]))
rows.append(('ours Pikeneer', [ours('pikeneer', t, d) for d in ('south', 'east') for t in SIDES]))
rows.append(('(a) Pikeneer keyed', [bake(gen('pikeneer-a', d), t) for d in ('south', 'east') for t in SIDES]))
sheet(rows, 3, 'sheets/team-colour-3x.png')

# --- 3. battle composites at play scale
def paste(base, im, cx, foot, s):
    bb = im.getbbox(); im = im.crop(bb)
    big = im.resize((im.width * s, im.height * s), Image.NEAREST)
    base.alpha_composite(big, (cx - big.width // 2, foot - big.height))

def label(base, x, y, t):
    d = ImageDraw.Draw(base); d.text((x + 1, y + 1), t, fill=(0, 0, 0, 255), font=FONT); d.text((x, y), t, fill=(240, 236, 220, 255), font=FONT)

# 3x (the game's default zoom): Rimeswarm is side 0 (blue), the Company side 1 (red)
b = Image.open('battle/ours-x3.png').convert('RGBA')
paste(b, ours('hild', 0, 'east'), 800, 515, 3); label(b, 760, 520, 'ours, pasted')
for (v, cx) in (('hild-a', 905), ('hild-b', 1005), ('hild-c', 1095)):
    paste(b, bake(gen(v, 'east'), 0), cx, 515, 3); label(b, cx - 10, 520, v[-1])
for i in range(6):
    paste(b, bake(gen('pikeneer-a', 'south-west'), 1), 1345 + (i % 2) * 50, 455 + i * 36, 3)
label(b, 1320, 690, 'PixelLab Pikeneers (a)')
label(b, 1170, 690, 'ours (engine)'); label(b, 570, 560, 'ours (engine)')
b.save('sheets/battle-3x-composite.png'); b.crop((540, 340, 1500, 720)).save('sheets/battle-3x-crop.png')
b.crop((540, 340, 1500, 720)).resize((1920, 760), Image.NEAREST).save('sheets/battle-3x-crop-zoom2.png')

# 2x zoom: our Hild has 2x2 screen px per art px; (d) hi-res pasted at 1x is the same size with 4x the pixels
b = Image.open('battle/ours-x2.png').convert('RGBA')
paste(b, ours('hild', 0, 'east'), 960, 545, 2); label(b, 925, 550, 'ours, pasted')
paste(b, bake(gen('hild-d-hires', 'east'), 0), 1040, 545, 1); label(b, 1015, 550, '(d) 72px @1x')
paste(b, bake(gen('hild-a', 'east'), 0), 1040, 445, 2); label(b, 1015, 450, '(a) 36px @2x')
label(b, 700, 550, 'ours (engine)')
b.save('sheets/battle-2x-hires-composite.png'); b.crop((600, 380, 1220, 640)).resize((1240, 520), Image.NEAREST).save('sheets/battle-2x-hires-crop-zoom2.png')

# 4x zoom: (d) at 2x beside ours at 4x
b = Image.open('battle/ours-x4.png').convert('RGBA')
paste(b, bake(gen('hild-d-hires', 'east'), 0), 900, 549, 2); label(b, 860, 556, '(d) 72px @2x')
paste(b, bake(gen('hild-a', 'east'), 0), 1080, 549, 4); label(b, 1040, 556, '(a) 36px @4x')
label(b, 470, 556, 'ours (engine)')
b.save('sheets/battle-4x-hires-composite.png'); b.crop((400, 300, 1220, 640)).save('sheets/battle-4x-hires-crop.png')

# --- 4. hi-res before/after: the same on-screen size, 4 screen px per art px (36 px) vs 2 (72 px)
rows = [('ours, 36 px @4x', [ours('hild', 1, d) for d in ('south', 'south-east', 'east')]),
        ('(a) 36 px @4x', [bake(gen('hild-a', d), 1) for d in ('south', 'south-east', 'east')]),
        ('(d) 72 px @2x (hi-res)', [bake(gen('hild-d-hires', d), 1).resize((36, 36), Image.NEAREST) if False else bake(gen('hild-d-hires', d), 1) for d in ('south', 'south-east', 'east')])]
# draw each row at the scale that makes it the same size on screen
def sheet_mixed(rows, scales, out, label_w=230):
    rh = [max(im.height for im in ims) * s + 8 for (_, ims), s in zip(rows, scales)]
    W = label_w + max(sum(im.width * s + 6 for im in ims) for (_, ims), s in zip(rows, scales)) + 8
    can = Image.new('RGBA', (W, sum(rh) + 8), GROUND); dr = ImageDraw.Draw(can); y = 4
    for (lab, ims), s, h in zip(rows, scales, rh):
        dr.text((8, y + h // 2 - 8), lab, fill=(230, 226, 210, 255), font=FONT); x = label_w
        for im in ims:
            big = im.resize((im.width * s, im.height * s), Image.NEAREST); can.alpha_composite(big, (x, y + h - 4 - big.height)); x += big.width + 6
        y += h
    can.save(out); print(out, can.size)
sheet_mixed(rows, [4, 4, 2], 'sheets/hires-before-after.png')

# --- 5. animation GIFs: south walk and south attack, ours beside each variant, 4x (hi-res at 2x)
import glob
def frames(v, anim):
    return [Image.open(f).convert('RGBA') for f in sorted(glob.glob(f'gen/{v}/anim/{anim}/south/*.png'))]
def our_frames(name, anim):
    fw = {'hild': 36, 'pikeneer': 26}[name]; start, n = {'walk': (1, 4), 'attack': (5, 4), 'die': (9, 3)}[anim]
    s = Image.open(f'ours/{name}-t1-sheet.png').convert('RGBA')
    return [s.crop(((start + i) * fw, 0, (start + i + 1) * fw, fw)) for i in range(n)]
def gif(cols, out, ms=160):
    """cols: [(label, frames, scale)]: frames bottom-centred in a cell of the column's largest frame."""
    n = 1
    for _, fr, _ in cols: n = n * len(fr) // __import__('math').gcd(n, len(fr))
    n = min(n, 40)
    cw = [max(f.width for f in fr) * s for _, fr, s in cols]; ch = max(max(f.height for f in fr) * s for _, fr, s in cols) + 22
    out_frames = []
    for k in range(n):
        can = Image.new('RGBA', (sum(cw) + 10 * len(cols), ch), GROUND); dr = ImageDraw.Draw(can); x = 0
        for (lab, fr, s), w in zip(cols, cw):
            f = fr[k % len(fr)]; big = f.resize((f.width * s, f.height * s), Image.NEAREST)
            can.alpha_composite(big, (x + (w - big.width) // 2, ch - 22 - big.height)); dr.text((x + 4, ch - 18), lab, fill=(230, 226, 210, 255), font=FONT); x += w + 10
        out_frames.append(can.convert('RGB'))
    out_frames[0].save(out, save_all=True, append_images=out_frames[1:], duration=ms, loop=0); print(out, len(out_frames), 'frames')
k1 = lambda fr: [bake(f, 1) for f in fr]
gif([('ours', our_frames('hild', 'walk'), 4), ('(a)', k1(frames('hild-a', 'walk')), 4), ('(b)', k1(frames('hild-b', 'walk')), 4), ('(c)', k1(frames('hild-c', 'walk')), 4), ('(d) 72px', k1(frames('hild-d-hires', 'walk')), 2)], 'sheets/anim-hild-walk-south.gif')
gif([('ours', our_frames('hild', 'attack'), 4), ('(a)', k1(frames('hild-a', 'attack')), 4), ('(b)', k1(frames('hild-b', 'attack')), 4), ('(d) 72px', k1(frames('hild-d-hires', 'attack')), 2)], 'sheets/anim-hild-attack-south.gif')
gif([('ours', our_frames('hild', 'die'), 4), ('(b) template death', k1(frames('hild-b', 'die')), 4)], 'sheets/anim-hild-die-south.gif', 200)
gif([('ours', our_frames('pikeneer', 'walk'), 4), ('(a)', k1(frames('pikeneer-a', 'walk')), 4), ('ours atk', our_frames('pikeneer', 'attack'), 4), ('(a) atk', k1(frames('pikeneer-a', 'attack')), 4)], 'sheets/anim-pikeneer-south.gif')
