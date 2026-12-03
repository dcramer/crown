# oursanim.py: PixelLab animations of OUR sprites (imported at 2x nearest, animated with v3, our colours locked),
# brought back to our 1x grid: find the 2x grid's phase, 2x2 majority, snap to the colours of our own frames,
# bottom-align every frame on the idle's foot (v3 drifts the figure around its canvas). Writes style/ours-anim/.
import sys, os, glob, json
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image
from process import nearest
OUT = 'style/ours-anim'
def hx(s): return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))

def phase(im):
    """The (dx, dy) offset at which the frame is most made of 2x2 same-colour blocks."""
    P = im.load(); w, h = im.size; best = None
    for dx in (0, 1):
        for dy in (0, 1):
            same = tot = 0
            for y in range(dy, h - 1, 2):
                for x in range(dx, w - 1, 2):
                    q = [P[x, y], P[x + 1, y], P[x, y + 1], P[x + 1, y + 1]]
                    if not any(p[3] for p in q): continue
                    tot += 1; same += all(p == q[0] for p in q)
            s = same / max(1, tot)
            if best is None or s > best[0]: best = (s, dx, dy)
    return best

def halve(im, dx, dy, pal, memo):
    P = im.load(); w, h = (im.width - dx) // 2, (im.height - dy) // 2; out = Image.new('RGBA', (w, h)); O = out.load()
    for y in range(h):
        for x in range(w):
            q = [P[dx + 2 * x + i, dy + 2 * y + j] for i in (0, 1) for j in (0, 1)]; op = [p for p in q if p[3]]
            if len(op) < 2: continue
            c = max(set(op), key=lambda c: (op.count(c), -sum(c[:3])))
            O[x, y] = nearest(c[:3], pal, memo) + (255,)
    return out

def foot_align(frames, foot):
    out = []
    for f in frames:
        bb = f.getbbox(); c = Image.new('RGBA', f.size)
        if bb: c.alpha_composite(f, (0, foot - bb[3]))
        out.append(c)
    return out

if __name__ == '__main__':
  os.makedirs(OUT, exist_ok=True)
  report = {}
  for u in ('pikeneer', 'rimeling'):
      pal = [hx(c) for c in json.load(open(f'style/in/{u}-palette.json'))]; memo = {}
      root = f'style/raw/{u}-ours/Idle/animations'
      for clip in sorted(os.listdir(root)):
          for d in sorted(os.listdir(f'{root}/{clip}')):
              fs = sorted(glob.glob(f'{root}/{clip}/{d}/*.png')); ims = [Image.open(f).convert('RGBA') for f in fs]
              ph = [phase(i) for i in ims]
              small = [halve(i, p[1], p[2], pal, memo) for i, p in zip(ims, ph)]
              foot = small[0].getbbox()[3]
              small = foot_align(small, foot) if clip.startswith('walk') else small
              strip = Image.new('RGBA', (small[0].width * len(small), small[0].height))
              for k, s in enumerate(small): strip.alpha_composite(s, (k * s.width, 0))
              strip.save(f'{OUT}/{u}-{clip}-{d}.png')
              report[f'{u} {clip} {d}'] = dict(frames=len(small), cell=small[0].size, grid_kept=[round(p[0], 2) for p in ph],
                                              colours=len({p for s in small for p in s.getdata() if p[3]}))
  for k, v in report.items(): print(k, v)
  json.dump(report, open(f'{OUT}/report.json', 'w'), indent=1)
