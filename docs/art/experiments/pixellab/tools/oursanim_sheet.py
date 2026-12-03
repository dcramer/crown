# The comparison sheet for route 4: our procedural frames vs PixelLab's animation of our own sprite, at play size.
import sys, os, glob
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont
from teamsim import bake_keyed
GROUND = (58, 70, 52, 255); FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
U = {'pikeneer': (1, 26), 'rimeling': (0, 22)}
ROW = {'south': 0, 'east': 2}; SET = {'walk': (1, 4), 'attack': (5, 4), 'die': (9, 3)}
def ours(u, d, a):
    side, fw = U[u]; s = Image.open(f'ours/{u}-t{side}-sheet.png').convert('RGBA'); c0, n = SET[a]; r = ROW[d]
    return [s.crop(((c0 + i) * fw, r * fw, (c0 + i + 1) * fw, (r + 1) * fw)) for i in range(n)]
def theirs(u, clip, d):
    s = Image.open(f'style/ours-anim/{u}-{clip}-{d}.png').convert('RGBA'); w = s.height
    # TEAM_KEY-ish magenta (the Rimeling's crest) back to the team ramp, for side 0
    fr = [s.crop((i * w, 0, (i + 1) * w, w)) for i in range(s.width // w)][1:]
    out = []
    for f in fr:
        P = f.load()
        for y in range(f.height):
            for x in range(f.width):
                r, g, b, a = P[x, y]
                if a and r > 120 and g < 40 and b > 100: P[x, y] = (0xff, 0, 0xf0 + max(0, min(5, round((max(r, b) / 255 - .3) / .7 * 5))), 255)
        out.append(bake_keyed(f, U[u][0]))
    return out
def crop_all(fr):
    bb = [min(f.getbbox()[0] for f in fr if f.getbbox()), min(f.getbbox()[1] for f in fr if f.getbbox()),
          max(f.getbbox()[2] for f in fr if f.getbbox()), max(f.getbbox()[3] for f in fr if f.getbbox())]
    return [f.crop(bb) for f in fr]
ROWS = [('pikeneer', 'walk', 'walk_palette', 'south'), ('pikeneer', 'walk', 'walk_palette', 'east'),
        ('pikeneer', 'attack', 'attack_palette', 'south'), ('pikeneer', 'attack', 'attack_palette', 'east'),
        ('pikeneer', 'die', 'die_palette', 'south'),
        ('rimeling', 'walk', 'walk2_palette', 'south'), ('rimeling', 'walk', 'walk2_palette', 'east'),
        ('rimeling', 'attack', 'attack_palette', 'east'), ('rimeling', 'die', 'die_palette', 'south')]
rows = []
for u, a, clip, d in ROWS:
    rows.append((f'{u} {a} {d}: ours', crop_all(ours(u, d, a))))
    rows.append((f'  PixelLab animating ours', crop_all(theirs(u, clip, d))))
S = 4; rh = [max(f.height for f in fr) * S + 8 for _, fr in rows]; lw = 250
W = lw + max(sum(f.width * S + 8 for f in fr) for _, fr in rows)
can = Image.new('RGBA', (W, sum(rh) + 8), GROUND); dr = ImageDraw.Draw(can); y = 4
for (lab, fr), h in zip(rows, rh):
    dr.text((6, y + h // 2 - 8), lab, fill=(230, 226, 210, 255), font=FONT); x = lw
    for f in fr:
        b = f.resize((f.width * S, f.height * S), Image.NEAREST); can.alpha_composite(b, (x, y + h - 4 - b.height)); x += b.width + 8
    y += h
can.save('style/route4-animate-ours.png'); print(can.size)
# GIFs: ours beside PixelLab-animates-ours, per clip
import math
for u, a, clip, d in ROWS:
    A, B = crop_all(ours(u, d, a)), crop_all(theirs(u, clip, d)); n = len(A) * len(B) // math.gcd(len(A), len(B))
    cw = max(f.width for f in A + B) * S; ch = max(f.height for f in A + B) * S + 20; fr = []
    for k in range(n):
        c = Image.new('RGBA', (cw * 2 + 20, ch), GROUND); dd = ImageDraw.Draw(c)
        for j, (lab, seq) in enumerate((('ours', A), ('PixelLab on ours', B))):
            f = seq[k % len(seq)]; b = f.resize((f.width * S, f.height * S), Image.NEAREST)
            c.alpha_composite(b, (j * (cw + 20) + (cw - b.width) // 2, ch - 20 - b.height)); dd.text((j * (cw + 20) + 4, ch - 17), lab, fill=(230, 226, 210, 255), font=FONT)
        fr.append(c.convert('RGB'))
    fr[0].save(f'style/route4-{u}-{a}-{d}.gif', save_all=True, append_images=fr[1:], duration=220 if a == 'die' else 150, loop=0)
