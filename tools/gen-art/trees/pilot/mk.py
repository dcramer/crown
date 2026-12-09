# mk.py <ours dir>: edit sheets of our stamps at 2x (nearest), transparent, and a layout json for splitting back
import json, sys
from PIL import Image
T=sys.argv[1]
sheets={'a':(['broad-5','broad-6','broad-7','broad-4','broad-3','edge-3'],3,64,72),
        'b':(['pine-3','pine-2','pine-4','pine-1','smallPine-1','edge-4'],3,64,72),
        'c':(['boulder-2','boulder-7','boulder-6','boulder-8'],2,48,48),
        # round 2, the rest of the broad family (the art director: a family lands whole to be judged in a wood)
        'd':(['broad-0','broad-1','broad-2','greatBroad-0','greatBroad-1','greatBroad-2'],3,64,72),
        'e':(['smallBroad-0','smallBroad-1','smallBroad-2','smallBroad-3','smallBroad-4','olive-0','olive-1'],4,64,72),
        # round 3, every family whole (the art director: 49 tree stamps the forest draws)
        'f':(['pine-0','pine-5','smallPine-0','smallPine-2','smallPine-3','olivePine-0'],3,64,72),
        'g':(['bigPine-0','bigPine-1','bigPine-2','edgePine-0','edgePine-1','edgePine-2'],3,64,72),
        'h':(['edge-0','edge-1','edge-2','tree-0','tree-1','tree-2'],3,64,72),
        'i':(['edgePine-3','tree-4','tree-5','rust-0','tree-3','tree-6'],3,64,72),
        # the theme round: the forest's last boulders (the field stones derive from them), and the Winterfold's bare
        # trees (ours-winter/, snow and all)
        'j':(['boulder-0','boulder-1','boulder-3','boulder-4','boulder-5'],3,48,48),
        'k':(['bare-0','bare-1','bare-2','bare-3'],2,64,72)}
lay={}
for s,(ids,cols,cw,ch) in sheets.items():
  rows=(len(ids)+cols-1)//cols; o=Image.new('RGBA',(cols*cw,rows*ch),(0,0,0,0)); lay[s]=[]
  for n,i in enumerate(ids):
    a=Image.open(f'{T}-winter/{i}.png' if i.startswith('bare') else f'{T}/{i}.png').convert('RGBA'); a=a.resize((a.width*2,a.height*2),Image.NEAREST)
    x=(n%cols)*cw+(cw-a.width)//2; y=(n//cols)*ch+(ch-a.height)//2
    o.alpha_composite(a,(x,y)); lay[s].append([i,x,y,a.width,a.height])
  o.save(f'sheet-{s}.png'); print(s,o.size)
json.dump(lay,open('layout.json','w'))
