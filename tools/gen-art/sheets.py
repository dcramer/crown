# sheets.py <outdir>: a people's generated sheets in team blue for the owner's ruling (units per group, buildings per Age, PEOPLE=crown|horn|wild|well|rime|coin|neutral); run from the repo root
import sys, json, os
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
F=os.environ.get('PEOPLE','crown')
BG=(52,64,44,255); TX=(232,220,192,255); root=f'public/gen/{F}/'; m=json.load(open(root+'meta.json'))
groups=[('line',[('melee','Militia'),('melee-1','Man-at-Arms'),('melee-2','Long Swordsman'),('melee-3','Longer Swordsman')]),
 ('archers',[('ranged','Archer'),('ranged-2','Archer (Castle)'),('ranged-3','Archer (Imperious)'),('ranged-4','Crossbowman'),('longbow','Longbowman')]),
 ('cavalry',[('cavalry','Scout Cavalry'),('cavalry-2','Knight'),('cavalry-3','Cavalierish'),('cavalry-4','Paladin'),('lionknight','Dame Isolde')]),
 ('monks',[('caster','Monk'),('caster-1','Monk with a relic'),('caster-2','Monk singing the Hymn'),('caster-3','Monk singing, with a relic')]),
 ('others',[('worker','Villein'),('sapper','Powder Sapper')])]
if F=='horn':
    groups=[('line',[('melee','Conscript'),('borrowed','Borrowed Dead'),('cavalry','Tusk Rider'),('tusker','Mammoth Tusker')]),
     ('shooters',[('ranged','Rocket Shoulder'),('ranged-spotter','Rocket Spotter'),('caster','Blackened Hand'),('oldtusk','The Prophet Ruk')]),
     ('engines',[('siege','Hogtillery'),('tankard','Flame Tankard'),('air','Porca'),('scout','Recon Bladder')]),
     ('workers',[('worker','Drudge'),('sapper','Sabotusk'),('camp','Mobile Construction Yak')]),
     ('hogvester',[('hogvester','Hogvester'),('hogvester-sledge0','Hogvester, the sledge empty'),('hogvester-sledge1','Hogvester, the sledge half full')])]
if F=='wild':
    groups=[('line',[('melee','Druid of the Clause'),('bear','Bear of the Clause'),('cavalry','Hauntress'),('warden','Green Warden'),('treant','Woken Oak')]),
     ('shooters',[('ranged','Sentinel'),('caster','Druid of the Talion'),('priestess','Priestess of the Gloam'),('siege','Mountain Gaunt')]),
     ('fliers',[('air','Hippogriff'),('scout','Night Owl')]),
     ('ancients-a',[('ancient-hall','Tree of Strife, uprooted'),('ancient-keep','Tree of Aches, uprooted'),('ancient-castle','Tree of Grudges, uprooted'),('ancient-barracks','Ancient of Woes, uprooted')]),
     ('ancients-b',[('ancient-arcane','Ancient of Lure, uprooted'),('ancient-aviary','Ancient of Wynd, uprooted'),('ancient-tower','Ancient Prosecutor, uprooted')])]
if F=='well':
    groups=[('line',[('melee','Mech Mason'),('cavalry','Mangoose'),('golem','Fat Golem'),('colossus','Galvanic Colossus')]),
     ('shooters',[('ranged','Lobber'),('siege','Parcival'),('caster','Parishield'),('councillor','Supreme Councillor Ashlar')]),
     ('others',[('worker','Ingeneer'),('sapper','Fire Beadle'),('air','Torcher'),('scout','Humming Kite')])]
if F=='rime':
    groups=[('line',[('melee','Rimeling'),('cavalry','Lurcher'),('wearer','Glacialisk'),('hand',"The Overmaw's Hand")]),
     ('shooters',[('ranged','Hydrolisk'),('siege','Cold Maw'),('caster','Defroster'),('hild','Hild, Queen of Shards')]),
     ('others',[('worker','Drain'),('worker-haul','Drain, hauling'),('sapper','Brineling'),('air','Mutelisk'),('scout','Overlorn')])]
if F=='coin':
    # each squad's first man generated, the rest derived (derive.py); the guns and the camp wagon in every load
    groups=[('line',[('melee-m0','Triflemen, first man'),('melee-m1','second (derived)'),('melee-m2','third (derived)'),('melee-m3','fourth (derived)'),('melee-m4','fifth (derived)')]),
     ('shooters',[('ranged-m0','Arbalest Team, first man'),('ranged-m1','second (derived)'),('ranged-m2','third (derived)'),('ribald-m0','Ribald Gun Team, crewman'),('ribald-m1','second (derived)'),('ribald-gun','the Ribald Gun')]),
     ('riders',[('cavalry-m0','Outrider'),('cavalry-m1','second (derived)'),('caster','Tallyman'),('lairbreaker','Lairbreaker'),('captain','Captain Nell Fourteen-Shares')]),
     ('powder',[('siege-m0','Powder Cart, crewman'),('siege-m1','second (derived)'),('siege-gun0','the gun limbered'),('siege-gun1','the gun set up'),('sapper-m0','Petardier'),('sapper-m1','second (derived)')]),
     ('wagons',[('worker-m0','Pikeneers, first man'),('worker-m1','second (derived)'),('worker-m2','third (derived)'),('camp','Camp Wagon'),('camp-seat','Camp Wagon, the HQ packed'),('camp-cook','Camp Wagon, the Cook Tent packed'),('shearman','Shearman')]),
     ('fliers',[('air','Hired Drake'),('scout','Spyglass Balloon')])]
if F=='neutral':
    groups=[('creatures',[('critter','Sheep (no team paint)'),('troll','Hill Troll'),('warg','Warg'),('pedlar',"Pedlar's Wagon (its attack, never shown, ours)")])]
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
ages=4; head='Buildings at their 2x density, 1:1; columns: Age 0 (Dim), 1, 2, 3 (Imperious)'
if F=='horn':
    keys=[('hall','Construction Yurt'),('keep','Raven Tower'),('castle','Temple of Gnash'),('barracks','Hand of Gnash'),('mill','Rocket Pit'),('smith','Bloodforge'),('stables','Boar Pens'),('arcane','Shrine of the Hand'),('aviary','Hellipad'),
          ('workshop','Alchemist Den'),('chapel','Altar of Blood'),('refinery','Bitterium Refinery'),('mineworks','Bitter Blossom'),('leywell','Spirit Well'),('tower','Lookout'),('guardtower','Obelisk of Night'),('cannontower','Tusla Coil'),('farm','Power Drum')]
    ages=4; head='Buildings at their 2x density, 1:1; one look (no Ages); the Power Drum in its four rigs'
if F=='wild':
    keys=[('hall','Tree of Strife'),('keep','Tree of Aches'),('castle','Tree of Grudges'),('barracks','Ancient of Woes'),('arcane','Ancient of Lure'),('aviary','Ancient of Wynd'),('tower','Ancient Prosecutor'),
          ('mill',"Bowyer's Glade"),('smith',"Haunter's Hall"),('stables','Nightsabre Den'),('chapel','Altar of Elderly'),('mineworks','Entangled Vein'),('leywell','Wellspring'),('farm','Moonwell')]
    ages=1; head='Buildings at their 2x density, 1:1; one look (no Ages)'
if F=='well':
    keys=[('hall','Wellhouse'),('keep','Wellhouse Mark II'),('castle','Wellhouse Mark III'),('barracks','Wrighting Floor'),('stables','Walker Gantry'),('workshop','Golem Pit'),('arcane','Undrunk Cloister'),('aviary','Kite Loft'),
          ('mill',"Mason's Lodge"),('smith','Bronze Kiln'),('mineworks','Mass Exactor'),('leywell','Cistern'),('conduit','Conduit'),('wardstone','Ward Generator'),('tower','Spillgate')]
    ages=2; head='Buildings at their 2x density, 1:1; one look (no Ages); the Mass Exactor also as its Mark II'
if F=='rime':
    keys=[('hall','Hatchmaw'),('keep','Lairmaw'),('castle','Hivemaw'),('barracks','Spawning Floe'),('stables','Lurcher Den'),('workshop','Maw Pit'),('arcane','Defroster Mound'),
          ('mill','Hydrolisk Den'),('smith','Devolution Chamber'),('aviary','Mute Spire'),('mineworks','Frost Pit'),('tower','Shrunken Colony'),('tumour','Rime Tumour')]
    ages=1; head='Buildings at their 2x density, 1:1; one look (no Ages)'
if F=='coin':
    keys=[('hall','HQ Camp'),('keep','Fortified Camp'),('castle','Counting House'),('barracks','Muster Post'),('mill','Bolt Yard'),('smith',"Armourer's Wagon"),('stables','Remount Lines'),
          ('arcane','Tallyhouse'),('aviary','Drake Pens'),('workshop','Powder Store'),('farm','Cook Tent'),('mineworks','Claim'),('tower','Watch Wagon')]
    ages=1; head='Buildings at their 2x density, 1:1; one look (no Ages)'
if F=='neutral':
    keys=[('goldmine','Gold Vein'),('village','Village'),('pumphouse','Pumphouse'),('watchfire','Old Watchfire'),('mendinghouse','Mending House'),('leystone','Ley Stones'),
          ('rocks','Rockfall'),('lair','Monster Lair'),('watchstone','Watching Stone'),('bridge','Bridge'),('crate','Strongbox'),('relic','Relic')]
    def bid(k,a): return f'{k}-0' + ['','-thin','-spent'][a]
    ages=3; head="The world's sites at their 2x density, 1:1; one look each, the Gold Vein also thin and worked out (states laid over in play)"
cut=6 if F=='neutral' else 7 if F in ('wild','rime','coin') else 8 if F=='well' else 9
for part,ks in [('a',keys[:cut]),('b',keys[cut:])]:
    cw,ch=128,max([210]+[b['h'] for b in m['buildings'].values()])
    o=Image.new('RGBA',(cw*ages+120,(ch+8)*len(ks)+30),BG); d=ImageDraw.Draw(o)
    d.text((6,4),head,fill=TX)
    for r,(kk,name) in enumerate(ks):
        y=30+r*(ch+8)
        d.text((6,y+4),name,fill=TX)
        for a in range(ages):
            i=bid(kk,a); mb=m['buildings'].get(i)
            if not mb: continue
            im=dye(Image.open(root+i+'.png')).crop((0,0,mb['w'],mb['h']))
            o.alpha_composite(im,(120+a*cw+(cw-im.size[0])//2,y+ch-im.size[1]))
    o=o.resize((o.size[0]*2,o.size[1]*2),Image.NEAREST)
    o.save(f'{out}/sheets-buildings-{part}.png')
print('ok')
