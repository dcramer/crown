# coin_side.py: ours | PixelLab side by side from coin_battle.mjs's captures, the same crop of the same moment.
#   python3 tools/coin_side.py   -> coin/battle/side-x{3,1}-{parade,clash,fight}.png
from PIL import Image, ImageDraw, ImageFont
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 16)
CROP = {3: (560, 200, 1560, 800), 1: (540, 380, 940, 660)}
for sc, box in CROP.items():
    for shot in ('parade', 'clash', 'fight'):
        a = Image.open(f'coin/battle/ours-x{sc}-{shot}.png').crop(box); b = Image.open(f'coin/battle/pl-x{sc}-{shot}.png').crop(box)
        c = Image.new('RGB', (a.width * 2 + 8, a.height + 26), (20, 18, 16)); c.paste(a, (0, 26)); c.paste(b, (a.width + 8, 26))
        d = ImageDraw.Draw(c); d.text((6, 4), f'ours ({sc}x)', fill=(230, 226, 210), font=F); d.text((a.width + 14, 4), f'PixelLab-animated ({sc}x)', fill=(255, 220, 120), font=F)
        c.save(f'coin/battle/side-x{sc}-{shot}.png'); print(shot, sc, c.size)
