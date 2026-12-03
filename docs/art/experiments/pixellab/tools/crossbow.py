# Route 2 carried through: a crossbowman drawn from our Pikeneer's style, rotated to 8 facings and animated by PixelLab
# with our colours locked, brought back to our grid. Writes style/route2-crossbow-unit.png.
import sys, os, glob, json
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont
from oursanim import phase, halve
def hx(s): return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))
pal = [hx(c) for c in json.load(open('style/in/pikeneer-palette.json'))]; memo = {}
D = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']
root = glob.glob('style/raw/crossbow/*')[0]; root = root if os.path.isdir(root + '/rotations') else glob.glob('style/raw/crossbow/*/')[0]
def small(f): im = Image.open(f).convert('RGBA'); p = phase(im); return halve(im, p[1], p[2], pal, memo)
rot = [small(f'{root}/rotations/{d}.png') for d in D]
atk = [small(f) for f in sorted(glob.glob(f'{root}/animations/*/east/*.png'))]
ours = Image.open('ours/pikeneer-t1-sheet.png').convert('RGBA')
our = [ours.crop((0, r * 26, 26, (r + 1) * 26)) for r in range(8)]
rows = [('ours: Pikeneer', our), ('new: crossbowman (8 facings)', rot), ('new: shoot, east', atk)]
S = 4; GROUND = (58, 70, 52, 255); F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
crop = lambda i: i.crop(i.getbbox()) if i.getbbox() else i
rows = [(l, [crop(i) for i in ims]) for l, ims in rows]
rh = [max(i.height for i in ims) * S + 10 for _, ims in rows]; lw = 230
W = lw + max(sum(i.width * S + 8 for i in ims) for _, ims in rows)
can = Image.new('RGBA', (W, sum(rh) + 8), GROUND); d = ImageDraw.Draw(can); y = 4
for (l, ims), h in zip(rows, rh):
    d.text((6, y + h // 2 - 8), l, fill=(230, 226, 210, 255), font=F); x = lw
    for i in ims: b = i.resize((i.width * S, i.height * S), Image.NEAREST); can.alpha_composite(b, (x, y + h - 5 - b.height)); x += b.width + 8
    y += h
can.save('style/route2-crossbow-unit.png'); print(can.size)
