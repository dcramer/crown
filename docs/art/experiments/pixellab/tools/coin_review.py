# coin_review.py: a contact sheet of named clips as the processed PixelLab sheets hold them (idle cell, then the clip), 4x,
# for judging re-rolls: python3 tools/coin_review.py <out.png> < "look action direction" lines
import sys, os, json
from PIL import Image, ImageDraw, ImageFont
REPO = os.path.abspath('../../../..'); PL = f'{REPO}/public/pl/coin'; M = json.load(open(f'{PL}/meta.json'))
SETS = {'walk': (1, 4), 'attack': (5, 4), 'die': (9, 3)}; R = {'south': 0, 'south-east': 1, 'east': 2, 'north-east': 3, 'north': 4}
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14); S = 4
clips = [l.split()[:3] for l in sys.stdin if l.strip()]
H = max(M[c[0]]['fh'] for c in clips) * S + 10; W = 300 + 5 * (max(M[c[0]]['fw'] for c in clips) * S + 6)
can = Image.new('RGBA', (W, len(clips) * H + 10), (58, 70, 52, 255)); d = ImageDraw.Draw(can)
for j, (look, act, dn) in enumerate(clips):
    m = M[look]; s = Image.open(f'{PL}/{look}.png').convert('RGBA'); w, h = m['fw'], m['fh']; c0, n = SETS[act]
    d.text((6, j * H + H // 2 - 8), f'{j} {look} {act} {dn}', fill=(230, 226, 210, 255), font=F)
    for i, c in enumerate([0] + list(range(c0, c0 + n))):
        im = s.crop((c * w, R[dn] * h, (c + 1) * w, (R[dn] + 1) * h)).resize((w * S, h * S), Image.NEAREST)
        can.alpha_composite(im, (300 + i * (w * S + 6), j * H + 5))
can.save(sys.argv[1]); print(can.size)
