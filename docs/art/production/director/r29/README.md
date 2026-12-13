# r29: the field's last props and its stones at 4× (2026-12-13)

The rest of r28's list (../r28): every upright prop that still stood as a smoothed 1× stamp now has art drawn in code
at 4 texels an art pixel, the trees' and units' grain. They're all in the woods' one instanced batch, as before.

## What's new

- **Stones** (`stonesHi` in pixel/props.ts) cover boulders, the stones lying in grass, cairns, stone rows and the
  Cinderwaste's sooted boulders.
  - `rockHeap` (pixel/hero/neutral.ts) takes a density. At 4 the same stones come out:
    - with facets that each tilt their own way;
    - with frost cracks that wander;
    - with an underside that rounds into shade over a few texels.
  - At 1 it draws exactly what it did, so every 1× stamp and the gold mines are unchanged.
  - On top: a stone's close-up grain, lichen on its lit faces, and grass at its foot.
  - Lichen grows thick where the 1× stamp has moss. A moss cushion, toned like a field stone, read as a dark lid.
  - On the Winterfold, a snow cap replaces the lichen and grass.
- **The boulders' generated art is retired by this.** Every theme had generated boulders (64 px, `public/gen/trees/`);
  r28's README wrongly said some maps used our 1× ones. They read as blobs at about twice our pixel, beside 4× trees.
  Ours now take their place (`TreeSprites.loadGen` skips any stamp that has `hi`), so the 27 boulder PNGs in
  `forest/`, `stone4/` and `winter4/` are unused: left for the PixelLab session, which owns them, to remove.
- **The village's cart:** a tipped bed of grained planks, an iron-tyred wheel with six spokes, the other wheel lying
  flat, the shafts in the grass, straw spilt.
- **The fingerpost:** a capped post and two arms with letters cut along them, stones packed at its foot.
- **Milestones:** a dressed stone with a rounded head, III cut in it, a plinth, and moss at the foot.
- **Peat stacks:** cut sods, fibrous on top and layered down their fronts.
- **Landmarks are now shared variants,** four of each kind. Every cairn, stone row, peat stack and sooted boulder used
  to be its own sprite kind, so its own atlas cell: 238 of them on the Cinderwaste.

## Plates

Main (2c02fe07) on the left, this on the right, at the opening zoom (6× at 1080p).

| | |
|---|---|
| Boulders by a cliff on the Vale, and on the Winterfold (snow) | ![](boulders-vale.png) ![](boulders-winter.png) |
| The same at 2× | ![](z-boulders.png) |
| Sooted boulders and cairns on the Cinderwaste | ![](sooted-waste.png) |
| A stone row on the Drowned March | ![](stone-row-march.png) |
| A village (the cart and fingerpost) | ![](village.png) ![](z-village.png) |

The sheet below, row by row:

- our 1× boulders, PixelLab's 64 px boulders, ours at 4×, and ours under snow;
- cairns at 1× and at 4×;
- stone rows at 1× and at 4×;
- the cart, fingerpost, milestone and peat, each at 1× then at 4×.

![](props.png)

## Checks

Load was 32 to 33 through both runs. Main is 2c02fe07's production build, served beside this branch's and alternated.

- **The frame** (`--wood --scale 6 --uncapped`, the Vale, two runs each):

  | | fps | Work | GPU | Sprite batches | Draws |
  |---|---|---|---|---|---|
  | Main | 18.9 | 50.5 ms | 1.90–1.94 ms | 0.63–0.64 ms | 56–58 |
  | This | 19.7 | 48.5 ms | 1.85–1.99 ms | 0.60–0.63 ms | 47–59 |

  Even: the same batch and the same atlas.
- **Startup** (`--startup`, two each):

  | | Cold | Warm |
  |---|---|---|
  | Main | 5.69 s | 5.28 s |
  | This | 5.52 s | 5.01 s |

  The new art builds in about 114 ms in Node at load 33 (all nine boulders, their snowy set, the cairns, stone
  rows, peat, cart, post and milestone). It folds into the atlas after the first frame, in slices, as the trees' art
  does.
