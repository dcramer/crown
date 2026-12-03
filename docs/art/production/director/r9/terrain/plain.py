"""Share of an opening's screen that is undifferentiated grass.

The screen (1920x1080, HUD rows and the top bar left out, fog-black cells left out) is cut into 16x16-pixel cells.
Plain grass is defined from the BEFORE shot: among green cells (g >= r, g > b), the median cell luma and the median
cell standard deviation of luma. A cell is undifferentiated grass when it is green, its mean luma is within 6 of that
median and its deviation is at most 1.25x the median: no feature, path, patch or clump in it. The same reference
is used for the after shot. Usage: plain.py before.png after.png -> prints before% after%"""
import sys
from statistics import median
from PIL import Image, ImageStat


def cells(path):
    im = Image.open(path).convert('RGB')
    L = im.convert('L')
    w, h = im.size
    out = []
    for y in range(0, h - 15, 16):
        for x in range(0, w - 15, 16):
            box = (x, y, x + 16, y + 16)
            if y >= 840 or (y < 48 and x >= 1300):
                continue
            s = ImageStat.Stat(L.crop(box))
            mean, std = s.mean[0], s.stddev[0]
            if mean <= 28:
                continue
            r, g, b = ImageStat.Stat(im.crop(box)).mean
            out.append((mean, std, g >= r and g > b))
    return out


b = cells(sys.argv[1])
a = cells(sys.argv[2])
ref_mean = median(m for m, s, g in b if g)
ref_std = median(s for m, s, g in b if g)


def share(cs):
    plain = sum(1 for m, s, g in cs if g and abs(m - ref_mean) <= 6 and s <= ref_std * 1.25)
    return 100 * plain / max(1, len(cs))


print(f'{share(b):.1f} {share(a):.1f}')
