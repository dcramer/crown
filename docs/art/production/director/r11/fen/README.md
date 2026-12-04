# R11 fen: bog pools in olive, with a ragged shape

Round 10 left the fen's bog pools (r3, 718b48ee) with two faults:
- a **mauve cast**, worst at night;
- **round discs**: each pool a near-circle with a hard edge.

`fen-pools.png` sets main (before, left) against this pass (right). The scenes are the same as r3's sheet:
- two pools beside the March's river and ford, at 3× (and 2× of that), 3× night and 1× day and night;
- another pool at 2×;
- the March's and the Mire's field spots.

Everything lives in `src/world/PixelTerrain.ts` (the painter).

## What changed

- **Olive-brown mud, not mauve.** In r3 I painted the mud red over green to escape the swamp theme's moss, and the
  night grade turned that red to mauve. Now red sits level with green and blue well under both. The theme reads that
  as a non-green, so it stays out of the moss, and the grade turns it olive. The sheen streak is a grey-olive now, no
  longer a warm one.
- **Irregular shapes.** Each pool has two lobes off its sides, at angles seeded per pool, so the twins in each half
  of the map match. Where the fen is wetter (`fenWet`), a pool reaches out along the low ground; where it is drier,
  it pulls back.
- **A broken edge, no line.**
  - The outline is bent by two fine noise fields and broken in 2 px clumps, so pockets of mud lie past it and sward
    stands in it.
  - A band of sedge tussocks rooted along the edge crosses the line both ways.
  - The reeds through the middle stay.
- **Nothing cut on a tile's line.** A spot's depth fades out before the edge of the tiles it claims, so a reach or a
  lobe can't run into a straight cut. The pools' count, placement and seeding are unchanged, and they still stay off
  build space.

## Numbers

On screen at 3× beside the river (median of a 6×6 patch):

| | the bog, before | the bog, after | the wet sward | the river |
|---|---|---|---|---|
| Day | 61, 56, 48 | **54, 56, 49** | 56, 63, 47 | 30, 39, 36 |
| Night | 52, 58, 67 | **43, 52, 62** | 40, 51, 59 | 25, 34, 42 |

- **Value and hue:** still the wet ground's, not the river's. By night the bog sits beside the sward instead of a red
  step lighter than it.
- **Minimap** (`tools/audit/minimap.mjs`, the March and the Mire, before and after): the ground reads the same. Of the
  pixels that changed (1.4 % on the March, 2.9 % on the Mire), most are units in other places between the two runs.

Cost (main against this, builds side by side, load about 32):

| | main | this |
|---|---|---|
| Whole-map repaint, the March (mean of 8) | 13.2 s | 13.4 s |
| Whole-map repaint, the Winterfold (mean of 4) | 13.1 s | 13.0 s |
| Startup to a usable title, cold (median of 3) | 2.89 s | 2.90 s |
| Startup to a usable title, warm | 2.43 s | 2.66 s |
| perf-scene, the March 3×, night (2 runs) | 51.4, 50.4 fps; ≤ 51 draws | 52.0, 52.9 fps; ≤ 56 draws |
| perf-scene, the Winterfold 3×, night | 58.7 fps, 40 draws | 59.5 fps, 43 draws |

- **Repaint:** the March's 1–2 % is inside the run-to-run spread (±0.6 s). The pools' edges are a few more
  noise reads per pixel, and only inside fen spots.
- **Startup:** cold is level. The warm medians differ by 0.2 s, but this build's three warm runs spread from 2.53 to
  2.83 s and main's from 2.33 to 2.57 s, so I read it as noise.

## Verdict by eye

- **Colour:** no mauve by day or by night. The mud reads as an olive-brown bog, quieter than r3's brown.
- **Shape:** the pools are lobed and ragged at 3×, with tussocks across the edge.
- **At 1×:** they read as soft, irregular dark patches, not coins.

## Open

- A few small pools still read as a rounded patch at 1×, because their lobes are small.
- At night the bog is now almost the sward's value. It reads mostly by its reeds and texture, which suits walkable
  ground.
