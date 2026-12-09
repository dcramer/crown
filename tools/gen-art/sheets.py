# sheets.py <outdir>: the Empire's generated sheets in team blue for the owner's ruling (units per group, buildings per Age); run from the repo root
import sys, json
from PIL import Image, ImageDraw
out=sys.argv[1]
B=['#121e3c','#24386a','#38569a','#5072b8','#6e8ed0','#9ab2e2']
B=[tuple(int(h[i:i+2],16) for i in (1,3,5)) for h in B]
def dye(im):
    im=im.convert('RGBA'); px=im.load()
    for y in range(im.size[1]):
        for x in range(im.size[0]):
            r,g,b,a=px[x,y]
            if a and r==255 and g==0 and 240<=b<=245: px[x,y]=B[b-240]+(255,)
    return im
BG=(52,64,44,255); TX=(232,220,192,255); root='public/gen/crown/'; m=json.load(open(root+'meta.json'))
groups=[('line',[('melee','Militia'),('melee-1','Man-at-Arms'),('melee-2','Long Swordsman'),('melee-3','Longer Swordsman')]),
 ('archers',[('ranged','Archer'),('ranged-2','Archer (Castle)'),('ranged-3','Archer (Imperious)'),('ranged-4','Crossbowman'),('longbow','Longbowman')]),
 ('cavalry',[('cavalry','Scout Cavalry'),('cavalry-2','Knight'),('cavalry-3','Cavalierish'),('cavalry-4','Paladin'),('lionknight','Dame Isolde')]),
 ('monks',[('caster','Monk'),('caster-1','Monk with a relic'),('caster-2','Monk singing the Hymn'),('caster-3','Monk singing, with a relic')]),
 ('others',[('worker','Villein'),('sapper','Powder Sapper')])]
k=2
for g,units in groups:
    tiles=[]
    for u,name in units:
        mu=m['units'].get(u)
        if not mu: continue
        tiles.append((name,dye(Image.open(root+u+'.png')).crop((0,0,mu['fw']*mu['cols'],mu['fh']*5))))
    if not tiles: continue
    W=max(t.size[0] for _,t in tiles)*k; H=sum(t.size[1]*k+24 for _,t in tiles)
    o=Image.new('RGBA',(W,H),BG); d=ImageDraw.Draw(o); y=0
    for name,t in tiles:
        d.text((6,y+4),name+"  (rows S, SE, E, NE, N; the other three mirrored)  columns: idle | walk x4 | attack x4 | die x3",fill=TX); y+=24
        o.alpha_composite(t.resize((t.size[0]*k,t.size[1]*k),Image.NEAREST),(0,y)); y+=t.size[1]*k
    o.save(f'{out}/sheets-units-{g}.png')
keys=[('hall','Town Sentry'),('keep','Castle-Age Town Sentry'),('castle','Imperious Town Sentry'),('farm','House'),('barracks','Barracks'),('mill','Archery Range'),('smith','Blacksmith'),('stables','Stables'),('arcane','Monastery'),('workshop','Siege Workshop'),('chapel','Chapel'),('mineworks','Mining Camp'),('leywell','Ley Well'),('tower','Watch Tower'),('guardtower','Guard Tower'),('cannontower','Bombard Tower'),('fortress','Castle'),('wonder','Wonder')]
def bid(k,a): return f'{k}-{a}'
for part,ks in [('a',keys[:9]),('b',keys[9:])]:
    cw,ch=128,210
    o=Image.new('RGBA',(cw*4+120,(ch+8)*len(ks)+30),BG); d=ImageDraw.Draw(o)
    d.text((6,4),'Buildings at their 2x density, 1:1; columns: Age 0 (Dim), 1, 2, 3 (Imperious)',fill=TX)
    for r,(kk,name) in enumerate(ks):
        y=30+r*(ch+8)
        d.text((6,y+4),name,fill=TX)
        for a in range(4):
            i=bid(kk,a); mb=m['buildings'].get(i)
            if not mb: continue
            im=dye(Image.open(root+i+'.png')).crop((0,0,mb['w'],mb['h']))
            o.alpha_composite(im,(120+a*cw+(cw-im.size[0])//2,y+ch-im.size[1]))
    o=o.resize((o.size[0]*2,o.size[1]*2),Image.NEAREST)
    o.save(f'{out}/sheets-buildings-{part}.png')
print('ok')
