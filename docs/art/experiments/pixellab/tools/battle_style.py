# The style routes pasted into the real 3x battle (the default zoom) beside our own units, at 3 screen px per art px.
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont
from teamsim import bake_keyed
FONT = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13); Z = 3
def key(im):
    im = im.convert('RGBA'); P = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = P[x, y]
            if a and r > 110 and g < 60 and b > 90 and r > g * 2.2: P[x, y] = (0xff, 0, 0xf0 + max(0, min(5, round((max(r, b) / 255 - .3) / .7 * 5))), 255)
    return im
def frame(path, i, w=None):
    s = Image.open(path).convert('RGBA'); w = w or s.height; return s.crop((i * w, 0, (i + 1) * w, s.height))
def cell(path, r, c, cw, ch): return Image.open(path).convert('RGBA').crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
def paste(b, im, x, foot, side):
    im = bake_keyed(key(im), side); bb = im.getbbox(); im = im.crop(bb)
    big = im.resize((im.width * Z, im.height * Z), Image.NEAREST); b.alpha_composite(big, (x - big.width // 2, foot - big.height))
def label(b, x, y, t):
    d = ImageDraw.Draw(b); d.text((x + 1, y + 1), t, fill=(0, 0, 0, 255), font=FONT); d.text((x, y), t, fill=(240, 236, 220, 255), font=FONT)
META = json.load(open('units/sheets.json'))
b = Image.open('battle/ours-x3.png').convert('RGBA')
at = lambda dx, dy: (960 + Z * dx, 540 + Z * dy)
# Company (side 1), right of ours, in columns: 4 = PixelLab animating ours, 2 = style images (new crossbowmen), 3 = text prompt, 1 = post-processed
cols = [
    ('4: ours animated', [frame('style/ours-anim/pikeneer-walk_palette-south.png', i) for i in (1, 2, 3)]),
    ('2: style refs', [Image.open(f'style/raw/style-crossbow/c{n:02d}.png') for n in (1, 13, 30)]),
    ('3: prompt', [Image.open('style/raw/pikeneer-prompt-rot/0-south.png'), Image.open('style/raw/pikeneer-prompt-rot/7-south-west.png'), Image.open('style/raw/pikeneer-prompt-rot/1-south-east.png')]),
    ('1: post-processed', [cell('units/pikeneer-play-matched.png', r, 0, *META['pikeneer']['cell_play']) for r in (0, 7, 1)]),
]
for k, (lab, ims) in enumerate(cols):
    for i, im in enumerate(ims): x, y = at(128 + 22 * k, -40 + 22 * i); paste(b, im, x, y, 1)
    x, y = at(120 + 22 * k, 30 + 6 * (k % 2)); label(b, x, y, lab)
# Rimeswarm (side 0), on the creep: 4 = ours animated (walk), 2 = new swarm units from our style
for i in range(3): x, y = at(-8 + 14 * (i % 2), -28 + 14 * i); paste(b, frame('style/ours-anim/rimeling-walk2_palette-east.png', 1 + i), x, y, 0)
x, y = at(-18, 18); label(b, x, y, '4: ours animated')
for i, n in enumerate((6, 17, 30, 37)): x, y = at(30 + 14 * (i % 2), -30 + 13 * i); paste(b, Image.open(f'style/raw/style-rime/c{n:02d}.png'), x, y, 0)
x, y = at(26, 32); label(b, x, y, '2: style refs')
b.save('style/battle-3x-routes.png'); b.crop((560, 360, 1720, 700)).save('style/battle-3x-routes-crop.png'); print('ok')
