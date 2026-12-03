# contact.py <dir> <out.png> [scale] [cols] [ref.png ...]: every PNG in <dir> on grass, numbered, our sprites first.
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
d, out = sys.argv[1], sys.argv[2]; s = int(sys.argv[3]) if len(sys.argv) > 3 else 3; cols = int(sys.argv[4]) if len(sys.argv) > 4 else 16
refs = [Image.open(p).convert('RGBA') for p in sys.argv[5:]]
ims = refs + [Image.open(f).convert('RGBA') for f in sorted(glob.glob(os.path.join(d, '*.png')))]
cw = max(i.width for i in ims) * s + 6; ch = max(i.height for i in ims) * s + 16
rows = (len(ims) + cols - 1) // cols; can = Image.new('RGBA', (cw * cols, ch * rows), (58, 70, 52, 255)); dr = ImageDraw.Draw(can)
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 10)
for k, im in enumerate(ims):
    x, y = (k % cols) * cw, (k // cols) * ch; b = im.resize((im.width * s, im.height * s), Image.NEAREST)
    can.alpha_composite(b, (x + 3, y + 2)); dr.text((x + 3, y + ch - 13), 'ours' if k < len(refs) else str(k - len(refs)), fill=(230, 226, 210, 255), font=F)
can.save(out); print(out, can.size)
