# Round 17: organic, not geometric

The user: "some of the things still dont look organic enough fwiw, or look too geometric". The coordinator's list,
worst first: the ground patches, cliff rims, tree masses, rocks, then the mire and grown edges. This round covers the
ground, the trees and the field stones. The cliffs and the mire come in their own change. Everything here is
procedural. No generated art was needed, and no PixelLab credits were spent.

Every plate shows main on the left (or on top) and the branch on the right (or below).

## 1. Ground patches (`src/world/PixelTerrain.ts`)

Roads, yards and the meadow's bare patches were flat fills inside even outline bands: a dark grass ring, a dark
earth ring and a mid earth ring. Most of what you see never reached the earth code at all:
- A bare patch was painted inside the grass branch, as flat `DIRT[2]` in a `DIRT[1]` ring.
- Most of a yard sat in the yard-edge branch, as flat earth with a flat olive ring round it.

Now one earth serves roads, yards and bare patches:
- **The edge** is ragged. A fine wobble and 2 px clumps sit on top of the broad warp, and tufts of sward hang over
  the earth. Crumbs are kicked out into the grass, except round a bare patch, where they sprayed across any stretch
  whose field only just topped the line.
- **The rim** follows how light falls on a sunken track. The sward's lip shades the earth under a north edge, a
  south bank catches the light, and the sides keep only a broken line. Before, the rim was three concentric rings.
- **The fill** is a mottle of damp and dry ground in ragged clumps, with clods and pebbles. Each pebble sits at its
  own place in its cell; on the cell's grid they stitched a dotted line along every verge. A road keeps fewer
  blotches: long ones read as stains at 1×.
- **The swards** (lush, dry, and the patches round each start) fray at the edge by a fine term, instead of meeting
  in one smooth curve.

Plates:
- `ground-day-2x.jpg`, `ground-night-2x.jpg`: a Crown base on the Vale.
- `ground-day-1x.jpg`, `ground-night-1x.jpg`: the same base at play size.
- `tithe-*-2x.jpg`, `winter-*-2x.jpg`: the same earth under two other themes' tones.

## 2. Tree masses (`src/pixel/trees.ts`)

- **Broadleaf crowns.** Each crown was lit as one sphere with a bright cap and a dark ring, so a wood read as
  bubble wrap. Now each clump of a crown is lit as a lump of its own, and the highest lump at a pixel decides its
  light, with creases where lumps meet. A fringe of small, low lumps breaks the outline into bumps of every size. The
  sunward rim is broken into runs, and the whole crown's roundness stays only as a gentle form.
- **No ordered dither.** The crowns are banded in 2 px clumps; the old dither laid one checker over every crown in
  a wood.
- **Pines.** Each pine is its own tree: tiers of uneven depth, each reaching further on one side, the stem leaning
  a pixel or two, and the upper ends of each tier cut back so the bough tips hang.

Plates: `woods-day-3x.jpg`, `woods-night-2x.jpg`, `crossroads-day-1x.jpg`.

## 3. Field stones (`src/pixel/hero/neutral.ts` `rockHeap`, small stones only; `src/pixel/props.ts`)

Every field stone was one smooth dome, a pale cap over a dark underside. Now:
- A stone's facets weigh nearly as much as its roundness.
- Where two facets meet, the sunny side shows a lit arris and the other a shadowed seam.
- Some stones carry a frost crack.
- Three new stones widen the size spread: a big angular block, a scatter of stones of every size, and two pebbles.
  A pebble sinks by its bottom row only; before, it was all shadow.

The mines' heaps (`small` false) are unchanged.

Plate: `stones-8x.png` (the stamps at 8×).

## Cost

- **Paint time.** A whole-map repaint (4096², production build, four interleaved runs each) took a median of 7.0 s
  on main and 7.8 s on the branch (+11%). In the background at 5 ms a frame, the map finishes in about 26 s instead
  of 23 s, inside the minute AGENTS.md allows.
- **Draws.** None added: this is baked ground and stamps.
- **perf-scene.** See the commit message.

## 4. The mire's edge, the clearings, the cliffs (follow-up)

The coordinator's three follow-ups to `d93f8f36`. All three are in `src/world/PixelTerrain.ts`, paint only.

- **The bog's outline.** The bog ended on a line: a lit sward lip, then a strip of wet mud all the way round. Now:
  - one edge, moved in and out by a clumped noise, so tussocks of marsh sward stand out in the meadow and tongues of
    the meadow reach into the bog;
  - a fine warp over the broad one, so the bank wanders in bays;
  - wet mud shows through along the margin in clumps, and pools sit at the margin too;
  - the dark tone fades out through the tussocks rather than stopping on a line. A lighter band all round the margin
    drew a halo, so only the tussocks out in the meadow lighten.
- **The bare clearing beside it.** Its edge was a smooth polygon whatever was added to its value, because its field
  is steep. The earth's field now takes a fine warp of a few pixels too, so the clearing's rim frays like a road's.
- **The Mirefields marsh** passes the rule that walkable ground never reads as blocked. It is tussocky sward with
  small sunk pools, not open water, and the new edge blends it into the meadow (`mirefields-day-1x.jpg`).
- **The Winterfold's cliffs** failed: they read as masonry. Most of what read as a wall was a north-facing edge, a band
  of shaded rock of even width with pale snow on both sides. Now:
  - the band's far edge breaks on the slabs and wanders along the cliff;
  - ground (snow, on the Winterfold) lies between some slabs and on their tops, so the edge is outcrops, not a band;
  - a flank breaks the same way.
- **Every cliff face** is now rough slabs, the mountains' crags a size larger, each its own tone and rounded away from
  the sun, with dark seams and lit tops. It was tiers of blocks: uneven, but in snow still a built wall. The face's
  height wanders by half again along a cliff, and its foot ends on the slabs' own edges.

Plates (main on the left or on top):
- `mire-day-3x.png`, `mire-night-3x.png`, `mire-day-1x.jpg`, `mire-night-1x.jpg`: the Vale's bog and its clearing.
- `mirefields-day-1x.jpg`: the Mirefields.
- `winter-cliff-day-3x.png`, `winter-cliff-night-3x.png`, `winter-cliff-day-1x.jpg`: the base plateau's edge on the
  Winterfold.
- `vale-cliff-day-3x.png`, `vale-cliff-night-3x.png`: the Vale's cliff (r16's spot), so the slabs are seen in the
  grass theme too.

Cost (production builds):
- whole-map repaint, four interleaved runs: main 5.8 s, branch 6.1 s (+5%);
- `perf-scene --night`, both orders: 59.7 fps on both builds, GPU 0.89-0.97 ms, with draws unchanged.

No generated art was needed. PixelLab spend for this round: $0.

## 5. The Winterfold's drifts, and the talus at a massif's foot

The coordinator's note on `winter-cliff-day-3x.png`: the drifts had the flat-blob problem, cream fills inside smooth
even outlines and bright diagonal streaks that looked ruled, and a scatter of loose dark pixels lay on the snow at the
top right. All of it is in `src/world/PixelTerrain.ts`, paint only.

- **The cream fills** weren't fills. They were the drifts' blue lee and the scoured hollows, lifted and warmed on high
  ground until the winter tone took them for earth and turned them cream. Snow shade now takes no light from high
  ground, so the plateau's drifts lie in the same blue-grey shade as the lowland's.
- **The streaks** were each drift's lee: bands of one width that followed one smooth curve, with a lit line along the
  crest. Now:
  - the wind takes round bites out of each drift's edge, each bite its own size and depth, so the edge, the lee and the
    crest run in scallops;
  - the lee swells and thins along the drift, is deepest under the crest, and feathers out in clumps;
  - the crest catches the light in broken runs, not one line.
- **The scoured ground** between the drifts meets the open snow in scallops, with a step of shade between them.
- **The dark specks** were intended: the skirt of talus spilling from a massif into the open ground. But they were
  thinned by a 2px hash alone, so they lay as an even speckle, which reads as noise on snow. The talus now lies in
  tongues and heaps from a smooth noise and breaks into a few strays. The same skirt on the grass maps had the same
  checker; it now reads as a scree band that frays out (`talus-vale-*`).

Plates (main on top or on the left):
- `drifts-day-3x.jpg`, `drifts-night-3x.jpg`: the Winterfold base plateau and the massif beside it.
- `drifts-close-day-3x.png`, `drifts-close-night-3x.png`: the drifts close up.
- `drifts-day-1x.jpg`: play size.
- `talus-winter-3x.png`: the plate's top right.
- `talus-vale-3x.png`, `talus-vale-night-3x.png`: a massif's foot on the Vale.

Cost (production builds, under load from other sessions):
- whole-map repaint, interleaved runs: the Vale 6.7 s on main, 6.8 s on the branch (inside the noise); the Winterfold
  6.2 s against 6.6 s (+5%);
- `perf-scene --night`, both orders: main 59.0 and 59.1 fps, branch 59.7 and 58.8 fps, GPU 0.9-1.05 ms on both, with
  draws unchanged.

No generated art was needed. PixelLab spend: $0.

## 6. Grown edges: the Night Elms' moss and the Rimeswarm's creep

The last of the coordinator's five: the mire, the living buildings and the creep should read as grown, not cut. The
mire landed in section 4.

- **The Night Elms' yards** (`src/world/PixelTerrain.ts`, and one argument in `src/core/Game.ts`). A Night Elms
  building no longer stands in a trodden-earth yard cut round it like any hall's. It stands on a moss mat that spreads
  in lobes, frays into the sward in bites and clumps, and has cushions straying out. On the Winterfold it is frosted.
  Roads and paths stay earth, and the sim is untouched: the painter only learns which yards are grown. Following the
  owner's review:
  - the mat is a mid sage, a little lighter than the sward's dark patches, so the Elms' dark trunks, roots and feet
    stay readable by day and at night;
  - two or three short roots come off each building's footing, lit along their tops, and fade out inside the mat. The
    long roots running across it read as cracks, and as cracked ice on snow.
- **The Rimeswarm's creep** (`src/render/RimeOverlay.ts`, view only). Its margin ran as a cut edge. Blobs a few pixels
  across now eat holes and bays into it and leave floes out ahead, and the lip and frost follow them. It stays within
  the half-tile allowance against `Rime.tileOk`. It draws from the tile grid, so it follows the lobed spread
  (`53a1fe43`) unchanged.

Plates (main on the left):
- `elms-grown-day-2x.png`, `elms-grown-night-2x.png`, `elms-grown-winter-2x.png`: an Elms base on the Vale and the
  Winterfold;
- `elms-grown-den-4x.png`: a den's footing and its roots;
- `creep-edge-day-4x.png`, `creep-edge-night-3x.png`, `creep-day-2x.jpg`: the creep's margin.

Cost: `perf-scene --night --fa rime,wild` (the rime and the moss on screen), production builds against main at
`2e22b082`, both orders. Main ran 59.9, 59.8 and 59.1 fps; the branch 59.8, 57.3 and 58.7 fps. The 57.3 run was the
branch's first, with a load spike; its rerun gave 58.7 against 59.1 at load 47-80. GPU time was 0.97-1.05 ms on both,
with draws unchanged. The moss paints only on Elms yards. PixelLab spend: $0.

Follow-ups from the coordinator's read of `cbca21c3`:
- **Where a path meets the mat.** The hall's paths are trodden ground laid before the mat grew, so they stay earth.
  Where they met the moss, the line followed the tile grid, and a path's end made a square notch. Now the mat's edge
  against earth comes from its own softened field, read through a slow warp a tile or two across and set against a
  ragged threshold. The path curves round the hall and meets the moss in tongues (`elms-path-meets-mat-4x.png`: the
  landed moss on the left, the new on the right).
- **The veins.** Every moss cushion was lit along its top, so the mat had an even pale crackle, close to a stone floor
  at 4×. Now only some cushions catch the light, in patches, in broken runs, so the mat reads as moss with a few
  lighter tufts (`elms-veins-4x.png`: the landed moss on the left, the new on the right).
- The day, night, winter and den plates are re-shot with both changes in.

Cost (production builds against main at `800f9180`, quiet machine): whole-map repaint on the Vale, six interleaved
runs, a median of 6.16 s on main and 6.15 s on the branch; `perf-scene --night --fa rime,wild`, both orders, 59.9 fps
on both builds, GPU 0.94-0.97 ms. PixelLab: $0.
- From the Night Elms owner's read of `4665260e`: a strip of trodden ground next to the den's mat still met it on a
  near-straight line, because the warp's typical reach was only about 5 px. The warp and the threshold's noise are
  now stronger, so that edge breaks into bays too (`elms-veins-4x.png`, re-shot). The cost per pixel is unchanged:
  the same calls, with new constants.
