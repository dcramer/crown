# peoples_sheet.py: the six peoples' core rosters side by side (idle and mid-attack, facing S and E, side 0),
# with the Company twice, ours and PixelLab-animated, so the pilot is judged next to everyone else's art.
#   python3 tools/peoples_sheet.py [scale]   -> coin/sheets/peoples-<scale>x.png
import sys, json
from PIL import Image, ImageDraw, ImageFont
S = int(sys.argv[1]) if len(sys.argv) > 1 else 3
M = json.load(open('coin/peoples/meta.json'))
KEYS = ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'sapper', 'caster', 'captain']
ROWS = [('crown', ''), ('horn', ''), ('wild', ''), ('well', ''), ('rime', ''), ('coin', ''), ('coin', 'pl-')]
NAMES = {'crown': 'Crown', 'horn': 'Horn', 'wild': 'Thornwild', 'well': 'Wellwrought', 'rime': 'Rimeswarm', 'coin': 'Company (ours)'}
GROUND = (58, 70, 52, 255); F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
ABOVE, BELOW, CW = 46, 6, 50   # px above / below the anchor, cell width, at 1x
lw = 170; W = lw + len(KEYS) * (4 * CW * S // 2 + 10); RH = (ABOVE + BELOW) * S + 8
can = Image.new('RGBA', (W, RH * len(ROWS) + 30), GROUND); d = ImageDraw.Draw(can)
for j, k in enumerate(KEYS): d.text((lw + j * (4 * CW * S // 2 + 10) + 4, 6), k, fill=(230, 226, 210, 255), font=F)
for i, (f, tag) in enumerate(ROWS):
    y0 = 30 + i * RH; base = y0 + ABOVE * S
    d.text((6, base - 10), 'Company (PixelLab)' if tag else NAMES[f], fill=(255, 220, 120, 255) if tag else (230, 226, 210, 255), font=F)
    for j, k in enumerate(KEYS):
        cells = M.get(f'{tag}{f}-{k}')
        if not cells: continue
        x0 = lw + j * (4 * CW * S // 2 + 10)
        for n, c in enumerate(cells):
            im = Image.open(f'coin/peoples/{c["file"]}').convert('RGBA'); im = im.resize((im.width * S, im.height * S), Image.NEAREST)
            cx = x0 + n * (CW * S // 2) + CW * S // 4
            can.alpha_composite(im, (max(0, cx - c['ax'] * S), max(0, base - c['ay'] * S)))
can.save(f'coin/sheets/peoples-{S}x.png'); print(can.size)
