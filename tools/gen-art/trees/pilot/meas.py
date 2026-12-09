import os,sys
from PIL import Image
T=sys.argv[1]; dirs=sys.argv[2:]
ids=sorted(f[:-4] for f in os.listdir(dirs[0]) if f.endswith('.png') and not f.startswith('boulder'))
L=lambda p: 0.299*p[0]+0.587*p[1]+0.114*p[2]
NOINK=os.environ.get('NOINK')
def st(im):
  w,h=im.size; px=[(x,y,L(im.getpixel((x,y)))) for y in range(h) for x in range(w) if im.getpixel((x,y))[3] and not (NOINK and im.getpixel((x,y))[:3]==(22,22,22))]
  xs=[p[0] for p in px]; ys=[p[1] for p in px]; cx=(min(xs)+max(xs))/2; cy=(min(ys)+max(ys))/2
  m=lambda s: sum(s)/len(s)
  return m([l for x,y,l in px if x<cx and y<cy]), m([l for x,y,l in px if x>=cx and y>=cy]), m([l for *_,l in px])
print(len(ids),'stamps')
for d in dirs:
  acc=[0,0,0]
  for i in ids:
    o=Image.open(f'{T}/{i}.png').convert('RGBA'); o=st(o.resize((o.width*2,o.height*2),Image.NEAREST)); g=st(Image.open(f'{d}/{i}.png').convert('RGBA'))
    for k in range(3): acc[k]+=g[k]-o[k]
  print(d,'UL %+.1f  LR %+.1f  whole %+.1f'%tuple(a/len(ids) for a in acc))
