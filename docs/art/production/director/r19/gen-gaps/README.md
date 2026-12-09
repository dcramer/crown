# What looks coarse beside the 2× units (`?art=gen`)

`gaps-1to1.png` shows four 1:1 crops from the pilot's own plates (`docs/art/production/pilot-gen/`). They are taken
from the `?art=gen` halves, at the 1080p default zoom (4×). At that zoom, a 2× texel is 2 screen pixels and a 1× art
pixel is a 4-pixel block.

1. **Ground.** The grass and the yard's dirt are 4-pixel blocks, and the yard's edge steps in 4-pixel stairs, right next
   to a House drawn in 2-pixel detail. This is the biggest gap because it covers most of the screen.
2. **Cliffs, rocks, rings and other peoples' units.** These are also 1×. The Gnash and the dashed team rings under every
   unit look a step blockier than the Militia beside them. The units close that gap as each people's rollout lands.
   The rings and the rocks don't.
3. **Trees.** The canopy is all 1×. In a forest it reads as a mosaic beside the 2× buildings.
4. **Night light.** Firelight pools fall off in coarse steps around the castle and the houses, not in a smooth falloff.

Costs, for the terrain:
- The terrain is painted at 16 px per tile (4096² on the 256-tile map).
- Painting it at 2× would quadruple both the repaint (about 6 s now) and the texture memory.
- The likely route is a shader-side detail pass that adds 2× grain, edge dither and edge anti-stepping. It would work
  over the 1× paint, not repaint at 2×.

## (a) Ground detail at density 2

This is in the terrain's own shader (`PixelTerrain.ts`), with no repaint and no new texture, so the repaint time and
the texture memory are unchanged. It applies wherever the frame draws two texels per ground pixel. The shader reads
that from `dFdx`, so it follows `Renderer.density` whenever density 2 becomes the default, not the `?art=gen` switch.

At that density, each quarter of a ground pixel looks at the two neighbours on its own side:
- **Stepped edges.** Where those two neighbours agree and the pixel doesn't, the quarter takes their colour (EPX).
  Yard, path, moss and snow edges then step in 2 px diagonals, not 4 px stairs.
- **Grain.** Elsewhere, about one quarter in five takes a like neighbour's colour. Grass and dirt break into 2 px grain
  from their own palette, with no new colours.

Water and surf are untouched.

The plates show main on the left and the branch on the right, both under `?art=gen` at 4×, at 1:1:
- `a-ground-house-1to1.png` and `a-ground-house-2x-zoom.png` (the zoom is nearest-neighbour);
- `a-ground-yard-1to1.png`;
- `a-ground-cliff-1to1.png`;
- `a-ground-night-1to1.png`;
- `a-ground-winter-1to1.png`.

Cost: `perf-scene --night --uncapped`, `?art=gen` on both, production builds alternated within one run, load 7–8.

| Build | Mean of 3 runs | GPU per run |
|---|---|---|
| Main | 357 fps | 0.59 / 0.67 / 0.72 ms |
| Branch | 364 fps | 0.62 / 0.63 / 0.66 ms |

## (b) Team rings at density 2

The ring under every unit was a 14×6 texture stretched to the unit's width (16 to 28 art pixels) with nearest
filtering. Its thin band broke into an uneven checker of doubled columns. At density 2 (`dFdx`, as in (a)), the ring
is now drawn as ellipses at the frame's own resolution, with the same three zones in the same colours:
- an ink rim one texel thick;
- the team band;
- the shadow fill.

Density 1 still draws the texture, unchanged. The code is in `pixel/unitBatch.ts` (`BASE_FRAG`).

Plates (left: (a) only; right: (b) and (c)):
- `b-rings-1to1.png`;
- `b-rings-3x-zoom.png` (nearest-neighbour).

## (c) Night light on the frame's grid

Lamp and fire light used to be read at each art pixel's centre and dithered on the art-pixel grid. At density 2 that
made the pools' steps and dither into 4 px blocks. The grade now reads the light at the frame texel's centre and
dithers per frame texel (`uDen`, and `uPx` = scale / density, in `render/Renderer.ts`). At density 2 a pool falls off
in 2 px dither. The mean colour of a crop of the house's pool is the same to a tenth of a level, so pools are no
brighter or dimmer. At density 1 both the grid and the dither are as before.

Plates (left: (a) only; right: (b) and (c)):
- `c-light-1to1.png`;
- `c-light-2x-zoom.png` (nearest-neighbour).

Cost of (b) and (c): `perf-scene --night --uncapped`, `?art=gen` on both, production builds against main with (a) in.
Each pair ran alone, only when the load was below 5, and pairs where either side ran above load 10 were dropped.

| Pair | Main | (b) and (c) | GPU, main vs (b) and (c) |
|---|---|---|---|
| 1 | 1067 fps | 1108 fps | 0.40 vs 0.39 ms |
| 2 | 1105 fps | 1159 fps | 0.39 vs 0.38 ms |
| 3 | 1115 fps | 594 fps | see below |

In pair 3, the branch's main-thread work doubled as well (0.8 → 1.4 ms). Neither change touches the CPU, so that was
another session's load, not this cost.
