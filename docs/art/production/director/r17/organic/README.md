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
