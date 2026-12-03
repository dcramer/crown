# strip.py dir out.png scale : the 8 rotations in a row on ground colour, plus stats
import sys, os
from PIL import Image
d, out, s = sys.argv[1], sys.argv[2], int(sys.argv[3])
dirs = ['south','south-east','east','north-east','north','north-west','west','south-west']
ims = [Image.open(os.path.join(d, x + '.png')).convert('RGBA') for x in dirs if os.path.exists(os.path.join(d, x + '.png'))]
w, h = ims[0].size
bg = Image.new('RGBA', (w * len(ims), h), (58, 70, 52, 255))
for i, im in enumerate(ims): bg.alpha_composite(im, (i * w, 0))
bg.resize((bg.width * s, bg.height * s), Image.NEAREST).save(out)
im = ims[0]; a = [p[3] for p in im.getdata()]
cols = set(p[:3] for p in im.getdata() if p[3] == 255)
print('size', im.size, 'bbox', im.getbbox(), 'alpha values', sorted(set(a))[:6], '...', len(set(a)), 'distinct; opaque colours', len(cols))
