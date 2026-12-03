# strips.py <out.png> <scale> <variant> [<variant> ...]: the idle facings and a walk/attack frame of the Pikeneer and the
# Rimeling, ours first, then each units/<unit>-1x-<variant>.png sheet, baked to the unit's side, at the same scale.
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont
from teamsim import bake_keyed
META = json.load(open('units/sheets.json')); GROUND = (58, 70, 52, 255)
FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
U = {'pikeneer': (1, 26), 'rimeling': (0, 22)}
COLS = [0, 2, 6]  # idle, a walk frame, an attack frame
def ours(u, r, c):
    side, fw = U[u]; return Image.open(f'ours/{u}-t{side}-sheet.png').convert('RGBA').crop((c * fw, r * fw, (c + 1) * fw, (r + 1) * fw))
def gen(u, v, r, c):
    side = U[u][0]; cw, ch = META[u]['cell_play'] if v.startswith('play') else [n // 2 for n in META[u]['cell_2x']]
    path = f'units/{u}-{v}.png' if v.startswith('play') else f'units/{u}-1x-{v}.png'
    return bake_keyed(Image.open(path.replace('{u}', u)).convert('RGBA'), side).crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
out, s, variants = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
rows = []
for u in U:
    rows.append((f'{u}: ours', [ours(u, r, 0) for r in range(8)] + [ours(u, 0, c) for c in COLS[1:]]))
    for v in variants: rows.append((f'{u}: {os.path.basename(v)}', [gen(u, v, r, 0) for r in range(8)] + [gen(u, v, 0, c) for c in COLS[1:]]))
rh = [max(i.height for i in ims) * s + 8 for _, ims in rows]; lw = 220
W = lw + max(sum(i.width * s + 4 for i in ims) for _, ims in rows)
can = Image.new('RGBA', (W, sum(rh) + 8), GROUND); d = ImageDraw.Draw(can); y = 4
for (lab, ims), h in zip(rows, rh):
    d.text((6, y + h // 2 - 8), lab, fill=(230, 226, 210, 255), font=FONT); x = lw
    for i in ims:
        b = i.resize((i.width * s, i.height * s), Image.NEAREST); can.alpha_composite(b, (x, y + h - 4 - b.height)); x += b.width + 4
    y += h
can.save(out); print(out, can.size)
