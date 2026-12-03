# The three finished units pasted into the real battle shots beside ours.
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw
exec(open(os.path.join(os.path.dirname(__file__), "compose3.py")).read().split("# ---- outputs")[0])
def paste(base, im, cx, foot, s):
    bb = im.getbbox(); im = im.crop(bb); big = im.resize((im.width * s, im.height * s), Image.NEAREST)
    base.alpha_composite(big, (cx - big.width // 2, foot - big.height))
def label(base, x, y, t):
    d = ImageDraw.Draw(base); d.text((x + 1, y + 1), t, fill=(0, 0, 0, 255), font=FONT); d.text((x, y), t, fill=(240, 236, 220, 255), font=FONT)
def group(b, res, s, z):
    """Placed in world art px from the screen centre, like ours: Hild facing south-east, four Rimelings walking east, six Pikeneers facing south-west."""
    at = lambda dx, dy: (960 + z * dx, 540 + z * dy)
    paste(b, new('hild', res, 0, 1, 0), *at(0, 35), s)
    for i in range(4): paste(b, new('rimeling', res, 0, 2, 1 + i), *at(30 + 15 * (i % 2), -30 + 15 * i), s)
    for i in range(6): paste(b, new('pikeneer', res, 1, 7, 0), *at(130 + 15 * (i % 2), -45 + 13 * i), s)
    label(b, *at(-14, 38), f'PixelLab {res} @{s}x'); label(b, *at(124, 40), f'PixelLab {res} @{s}x')
    w = lambda dx0, dy0, dx1, dy1: (*at(dx0, dy0), *at(dx1, dy1))
    return w(-140, -70, 175, 60)
for zoom, res, s in ((3, '1x', 3), (2, '2x', 1), (4, '2x', 2)):
    b = Image.open(f'battle/ours-x{zoom}.png').convert('RGBA')
    crop = group(b, res, s, zoom)
    crop = (max(0, crop[0]), max(0, crop[1]), min(1920, crop[2]), min(1080, crop[3]))
    b.save(f'sheets/units-battle-{zoom}x.png'); b.crop(crop).save(f'sheets/units-battle-{zoom}x-crop.png'); print(zoom, crop)
