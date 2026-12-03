# The engine's team bake, replayed on a generated sprite (src/pixel/Pix.ts writeRGBA, mw.ts toTeamHue):
# 1. key: magenta pixels (hue 280-335, sat >= .5) become TEAM_KEY[0..5] by brightness — the step a pipeline would add;
# 2. side 0 turns stray reds cyan (mw.ts toCyan, fallback branch); sides 0/1 swap the key for TEAM_RAMPS[side];
# 3. sides 2-7 take side 0's bake and turn every pixel at hue 165-245, sat >= .3 to the side's hue (TEAM_HUES).
import colorsys
from PIL import Image
RAMPS = {0: ['121e3c','24386a','38569a','5072b8','6e8ed0','9ab2e2'], 1: ['330707','5c0d0b','8c1712','b8261b','d9482f','ee7c5a']}
HUES = [220, 2, 45, 120, 275, 26, 320, 230]
TONE = [(1,1),(1,1),(1,1),(.9,.95),(1,1),(1,1),(1,1),(.25,.5)]
hx = lambda s: tuple(int(s[i:i+2], 16) for i in (0, 2, 4))

def is_key(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r/255, g/255, b/255)
    return 280 <= h*360 <= 335 and s >= .5 and v > .25

def keyed(im):
    """RGBA image -> (pixels, key index map): key pixels get a TEAM_KEY index 0..5 by value."""
    im = im.convert('RGBA'); P = im.load(); w, h = im.size; idx = {}
    for y in range(h):
        for x in range(w):
            r, g, b, a = P[x, y]
            if a and is_key(r, g, b):
                v = max(r, g, b) / 255
                idx[(x, y)] = max(0, min(5, round((v - .3) / .7 * 5)))
    return im, idx

def bake(im, side):
    im, idx = keyed(im); out = im.copy(); P = out.load()
    ramp = RAMPS[1 if side == 1 else 0]
    if side != 1:
        # mw.ts toCyan (side 0's bake, which sides 2-7 start from): unmapped reds rotate toward cyan
        w, h = out.size
        for y in range(h):
            for x in range(w):
                r, g, b, a = P[x, y]
                if a and (x, y) not in idx and r > g * 1.45 and r > b * 1.45 and r > 90:
                    P[x, y] = (round(g * .5), round(r * .78), round(r * .8), 255)
    for (x, y), i in idx.items(): P[x, y] = hx(ramp[i]) + (255,)
    if side >= 2:
        hue = HUES[side]; ks, kv = TONE[side]
        w, h = out.size
        for y in range(h):
            for x in range(w):
                r, g, b, a = P[x, y]
                if not a: continue
                hh, s, v = colorsys.rgb_to_hsv(r/255, g/255, b/255)
                if s < .3 or v < .12 or not (165 <= hh*360 <= 245): continue
                rr, gg, bb = colorsys.hsv_to_rgb(hue/360, min(1, s*ks), v*kv)
                P[x, y] = (round(rr*255), round(gg*255), round(bb*255), 255)
    return out

def bake_keyed(im, side):
    """The same bake on art that already carries TEAM_KEY placeholders (#ff00f0..f5), as the processed sheets do."""
    im = im.convert('RGBA'); out = im.copy(); P = out.load(); w, h = out.size; idx = {}
    for y in range(h):
        for x in range(w):
            r, g, b, a = P[x, y]
            if a and r == 0xff and g == 0 and 0xf0 <= b <= 0xf5: idx[(x, y)] = b - 0xf0
    ramp = RAMPS[1 if side == 1 else 0]
    if side != 1:
        for y in range(h):
            for x in range(w):
                r, g, b, a = P[x, y]
                if a and (x, y) not in idx and r > g * 1.45 and r > b * 1.45 and r > 90:
                    P[x, y] = (round(g * .5), round(r * .78), round(r * .8), 255)
    for (x, y), i in idx.items(): P[x, y] = hx(ramp[i]) + (255,)
    if side >= 2:
        hue = HUES[side]; ks, kv = TONE[side]
        for y in range(h):
            for x in range(w):
                r, g, b, a = P[x, y]
                if not a: continue
                hh, s, v = colorsys.rgb_to_hsv(r/255, g/255, b/255)
                if s < .3 or v < .12 or not (165 <= hh*360 <= 245): continue
                rr, gg, bb = colorsys.hsv_to_rgb(hue/360, min(1, s*ks), v*kv)
                P[x, y] = (round(rr*255), round(gg*255), round(bb*255), 255)
    return out
