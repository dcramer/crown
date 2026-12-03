# anim.py <state dir> out.png scale [copy_to_dir]: one row per animation/direction, frames centre-aligned in uniform cells
import sys, os, glob, shutil
from PIL import Image
root, out, s = sys.argv[1], sys.argv[2], int(sys.argv[3])
copy = sys.argv[4] if len(sys.argv) > 4 else None
rows = []
for anim in sorted(os.listdir(os.path.join(root, 'animations'))):
    for d in ('south', 'east', 'north', 'west'):
        fs = sorted(glob.glob(os.path.join(root, 'animations', anim, d, '*.png')))
        if fs: rows.append((anim, d, [Image.open(f).convert('RGBA') for f in fs]))
        if fs and copy:
            dst = os.path.join(copy, anim, d); os.makedirs(dst, exist_ok=True)
            for f in fs: shutil.copy(f, dst)
cw = max(im.width for _, _, fr in rows for im in fr); ch = max(im.height for _, _, fr in rows for im in fr)
n = max(len(fr) for _, _, fr in rows)
sheet = Image.new('RGBA', (cw * n, ch * len(rows)), (58, 70, 52, 255))
for r, (a, d, fr) in enumerate(rows):
    for i, im in enumerate(fr): sheet.alpha_composite(im, (i * cw + (cw - im.width) // 2, r * ch + (ch - im.height) // 2))
    print(a, d, len(fr), 'frames', fr[0].size)
sheet.resize((sheet.width * s, sheet.height * s), Image.NEAREST).save(out)
