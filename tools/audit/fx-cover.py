#!/usr/bin/env python3
"""What share of a fight's screen box effects cover, from fx-noise.mjs's captures.

    python3 tools/audit/fx-cover.py dir/ name [name ...]

For each frame `<name>-<i>.png` it compares the frame with its `-nofx` twin (effects hidden) and that with its
`-nomarks` twin (ground marks hidden too), inside the fight's box from `<name>.json`. A pixel counts when any
channel moved by more than 24. Prints the mean and worst share per name.
"""
import json
import sys
from pathlib import Path
from PIL import Image, ImageChops

d = Path(sys.argv[1])


def share(a, b, box):
    diff = ImageChops.difference(Image.open(a).convert('RGB').crop(box), Image.open(b).convert('RGB').crop(box))
    r, g, bl = diff.split()
    m = ImageChops.lighter(ImageChops.lighter(r, g), bl).point(lambda v: 255 if v > 24 else 0)
    w, h = m.size
    return m.histogram()[255] / max(1, w * h)


for name in sys.argv[2:]:
    meta = json.loads((d / f'{name}.json').read_text())
    fx, marks = [], []
    for fr in meta['frames']:
        bx = fr['box']
        box = (bx['x0'], bx['y0'], bx['x1'], bx['y1'])
        i = fr['i']
        fx.append(share(d / f'{name}-{i}.png', d / f'{name}-{i}-nofx.png', box))
        marks.append(share(d / f'{name}-{i}-nofx.png', d / f'{name}-{i}-nomarks.png', box))
    mean = lambda v: sum(v) / len(v)
    print(f'{name}: effects cover {mean(fx) * 100:.2f}% of the fight (worst {max(fx) * 100:.2f}%), ground marks {mean(marks) * 100:.2f}%')
