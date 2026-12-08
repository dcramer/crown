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
