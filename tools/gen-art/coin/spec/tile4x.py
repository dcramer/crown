# tile4x.py prep|take <b> <i> [result]: a 4x look too big for one Pro Flash call (256 px), redrawn by edit_image_pro_flash in
# overlapping windows, run in a scratch folder holding <b>-in.png (the 2x drawing, cropped with 2 px, enlarged 2x).
# State in t/<b>/: cur.png (the input with every finished window laid in), done.png (white where finished).
# A window keeps only pixels at least M from a cut edge (an edge inside the picture), so no seam is kept.
import sys, os
from PIL import Image
M = 16
op, b, i = sys.argv[1], sys.argv[2], int(sys.argv[3])
D = f't/{b}'; os.makedirs(D, exist_ok=True)
inp = Image.open(f'{b}-in.png').convert('RGBA'); W, H = inp.size
def spans(n, t, ov):
    s = -(-((n + ov) // 2) // 4) * 4
    return [(0, n)] if n <= t else [(0, s), (n - s, n)]
xs, ys = spans(W, 208, 40), spans(H, 208, 40)
wins = [(x0, y0, x1, y1) for (y0, y1) in ys for (x0, x1) in xs]
x0, y0, x1, y1 = wins[i]
cur = Image.open(f'{D}/cur.png') if os.path.exists(f'{D}/cur.png') else inp.copy()
done = Image.open(f'{D}/done.png').convert('L') if os.path.exists(f'{D}/done.png') else Image.new('L', (W, H), 0)
def keep(x, y):
    return (x0 == 0 or x >= x0 + M) and (x1 == W or x < x1 - M) and (y0 == 0 or y >= y0 + M) and (y1 == H or y < y1 - M)
if op == 'prep':
    cur.crop(wins[i]).save(f'{D}/w{i}-src.png')
    m = Image.new('RGB', (x1 - x0, y1 - y0)); pm = m.load(); pd = done.load()
    for y in range(y0, y1):
        for x in range(x0, x1):
            if not pd[x, y]: pm[x - x0, y - y0] = (255, 255, 255)
    m.save(f'{D}/w{i}-mask.png'); cur.save(f'{D}/ctx.png')
    print(len(wins), 'windows; this', wins[i], 'size', (x1 - x0, y1 - y0))
else:
    r = Image.open(sys.argv[4]).convert('RGBA'); pr = r.load(); pc = cur.load(); pd = done.load()
    for y in range(y0, y1):
        for x in range(x0, x1):
            if not pd[x, y] and keep(x, y):
                pc[x, y] = pr[x - x0, y - y0]; pd[x, y] = 255
    cur.save(f'{D}/cur.png'); done.save(f'{D}/done.png')
    print('left', sum(1 for v in done.getdata() if not v))
