# shots.py: the shots atlas (src/fx/Shots.ts) redrawn at the units' 2x texel, run from the repo root.
#   python3 tools/gen-art/shots/shots.py pack      src/atlas-1x.png (atlas.mjs) -> in/<call>.png (our cells 2x, spaced), layout.json
#   python3 tools/gen-art/shots/shots.py install   raw/<call>.png -> public/gen/fx/shots.png: the 2x atlas, every redrawn cell
#                                                  where Shots.ts has it (cells it keeps in code stay empty); a later call's
#                                                  cells replace an earlier's (a reroll)
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = f'{HERE}/../../../public/gen/fx'
GAP = 4  # 1x pixels between cells in a call, so the redraw doesn't run one shot into the next
# name: [x, y, w, h] in the 1x atlas (Shots.ts); the trail and the shadow stay drawn in code
CELLS = {
    'arrow': [0, 0, 16, 16], 'spear': [16, 0, 16, 16], 'fireball': [32, 0, 16, 16],
    'axe0': [48, 0, 16, 16], 'axe1': [64, 0, 16, 16], 'axe2': [80, 0, 16, 16], 'axe3': [96, 0, 16, 16],
    'ball': [112, 0, 16, 16], 'fire-arrow': [80, 16, 16, 16],
    'boulder': [0, 16, 8, 8], 'cannon': [8, 16, 8, 8], 'shell': [72, 16, 8, 8],
    **{f'mote{i}': [16 + 8 * i, 16, 8, 8] for i in range(6)},
}
SHAFTS = {'arrow', 'spear', 'fire-arrow'}
CALLS = {
    'all': [['arrow', 'spear', 'fire-arrow', 'ball'], ['fireball', 'axe0', 'axe1', 'axe2'], ['axe3'],
            ['boulder', 'cannon', 'shell', 'mote0', 'mote1'], ['mote2', 'mote3', 'mote4', 'mote5']],
    # (the first take's spear shaft came back dark and snapped to ink; its first two axe frames sat in a smoke cloud)
    'spear-axe': [['spear', 'axe0', 'axe1'], ['axe2', 'axe3']],
}


def layout(rows):
    at, y = {}, 0
    for row in rows:
        x = 0
        for n in row:
            at[n] = [x, y]
            x += CELLS[n][2] + GAP
        y += max(CELLS[n][3] for n in row) + GAP
    w = max(at[n][0] + CELLS[n][2] for n in at)
    h = max(at[n][1] + CELLS[n][3] for n in at)
    return at, w, h


def steels(ref):
    """The atlas's light greys (the axe's steel): open to the shafts, so an arrow's iron head stays iron where ours has
    only white and ink beside it. (Open to every shot, they flecked the fireball and paled the cannonball; darker ones
    took the shafts' ink outline.)"""
    out = set()
    for r, g, b, a in ref.getdata():
        if a >= 128 and max(r, g, b) - min(r, g, b) < 20 and 110 < max(r, g, b) < 200:
            out.add((r, g, b))
    return out


def snap(src, ref, r=2, also=frozenset()):
    """Each texel to the nearest colour ours has within `r` texels of it (at 2x), or one of `also`: new shape and
    shading, our palette, and no colour carried from one shot onto its neighbour."""
    src, ref = src.convert('RGBA'), ref.convert('RGBA')
    sp, rp = src.load(), ref.load()
    out = Image.new('RGBA', src.size)
    op = out.load()
    for y in range(src.height):
        for x in range(src.width):
            c = sp[x, y]
            if c[3] < 128:
                continue
            near = {rp[i, j][:3] for j in range(max(0, y - r), min(src.height, y + r + 1))
                    for i in range(max(0, x - r), min(src.width, x + r + 1)) if rp[i, j][3] >= 128}
            if not near:
                continue
            near |= also
            op[x, y] = min(near, key=lambda k: sum((a - b) ** 2 for a, b in zip(k, c[:3]))) + (255,)
    return out


if __name__ == '__main__':
    atlas = Image.open(f'{HERE}/src/atlas-1x.png').convert('RGBA')
    if sys.argv[1] == 'pack':
        lay = {}
        for cid, rows in CALLS.items():
            at, w, h = layout(rows)
            sheet = Image.new('RGBA', (w, h))
            for n, (x, y) in at.items():
                cx, cy, cw, ch = CELLS[n]
                sheet.alpha_composite(atlas.crop((cx, cy, cx + cw, cy + ch)), (x, y))
            sheet.resize((w * 2, h * 2), Image.NEAREST).save(f'{HERE}/in/{cid}.png')
            lay[cid] = at
            print(f'in/{cid}.png', (w * 2, h * 2))
        json.dump({'cells': CELLS, 'calls': lay}, open(f'{HERE}/layout.json', 'w'), indent=1)
    else:
        os.makedirs(OUT, exist_ok=True)
        big = Image.new('RGBA', (atlas.width * 2, atlas.height * 2))
        for cid, rows in CALLS.items():
            if not os.path.exists(f'{HERE}/raw/{cid}.png'):
                continue
            at = layout(rows)[0]
            raw, ref = Image.open(f'{HERE}/raw/{cid}.png'), Image.open(f'{HERE}/in/{cid}.png')
            plain, steel = snap(raw, ref), snap(raw, ref, also=steels(atlas))
            for n, (x, y) in at.items():
                im = steel if n in SHAFTS else plain
                cx, cy, cw, ch = CELLS[n]
                big.paste((0, 0, 0, 0), (cx * 2, cy * 2, (cx + cw) * 2, (cy + ch) * 2))
                big.alpha_composite(im.crop((x * 2, y * 2, (x + cw) * 2, (y + ch) * 2)), (cx * 2, cy * 2))
        big.save(f'{OUT}/shots.png')
        print('public/gen/fx/shots.png', big.size)
