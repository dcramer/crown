# Units behind and inside a wood: legible, not blots

The see-through drawing had shaded a unit behind a crown into the canopy: 40% of its own value, under a dark green
cast, its team colour with it. On the Waste and in the home pinewood at night the units read as dark blots. Now:

- **The tree pass only marks them.** A second pass after the crowns lifts the frame alpha of a unit pixel a crown
  stands in front of to 24/255 (its team paint to about 35/255). The stencil makes it once a pixel, however many
  crowns overlap it. The colour is left alone (`src/render/TreeSprites.ts`).
- **The screen grade draws them** (`src/render/Renderer.ts`). It grades each marked pixel as the unit or paint it is,
  then takes the body to about two thirds of its value, a touch cool. The team paint stays whole. Each crown texel
  beside a marked pixel takes a light rim, pale sage by day and cool slate at night.

Plates: `?trees=baked` (main before route 2) on the left, the sprites on the right. Every people stands in three
rows: melee behind the wood's north row, ranged inside the wood, a caster in front of its south edge for comparison.
The sides alternate, blue and red. On baked, units behind and inside a wood stand on top of its crowns.
- `pinewood-every-people-day.png`, `-night.png`, `-day-2x.png`: the Vale's home pinewood.
- `wasteland-every-people-day.png`, `-night.png`: the Waste's dark ash wood.

Perf, `perf-scene --wood --uncapped` against main f45a5718, quiet runs only:

| | Load | GPU, main | GPU, here |
|---|---|---|---|
| Day | 6–8 | 0.42–0.53 ms | 0.47–0.63 ms |
| Night | 8–9 | 0.49 ms | 0.47 ms |

That is about 0.05–0.1 ms more by day, for four reads of the frame a pixel in the grade. Draws are unchanged: the mark
replaces the old tint pass.
