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
