# Pines at 4 texels an art pixel (2026-12-10)

The other half of every wood, after r24's broadleaf crowns (../../r24/crowns). Pines, big and small, edge pines,
the olive-grey pine, the lone pines and the saplings are now drawn in code at the tree atlas's density. Before, they
were our 1× stamps Scale2x'd, or 2× generated art on the green maps.

## What it is

`conifer` (pixel/trees.ts) takes a density. At 1× it draws exactly what it did (every 1× stamp hashes the same as
main's). At HI it keeps the same tiers, lean, reach, lit flank, dark flank, hem and snow caps, and draws the boughs as
**tufts of needles**: elongated clusters (7×3.5 texels) on rows that droop away from the stem. Each tuft:

- takes the tree's light where its middle hangs;
- is a step up along its top on the lit flank;
- is a step down along its underside where it overhangs the next.

The ragged tips, the hem and the flanks fall tuft by tuft. Two earlier tries failed:

- drawn texel by texel, the hem ruled the wood with combed lines;
- continuous strands of needles read as knitting.

The stamps' 4× art is folded into the atlas a couple of milliseconds a frame after the battle starts
(`TreeSprites.loadHi`), instead of in its constructor. Until then the wood shows the doubled 1× stamps, for well
under a second.

## Plates

Main on the left (r24's crowns already landed), this on the right. Each is the densest wood near 80% cover, at the
opening zoom (6× at 1080p), seed 4242.

| | |
|---|---|
| The Drowned March, day | ![](pair-march-day.png) |
| The Drowned March, night | ![](pair-march-night.png) |
| The Tithefields (autumn), day | ![](pair-tithe-day.png) |
| The Vale (main: 2× generated pines), day | ![](pair-vale-day.png) |

At 3×: ![](z-march.png) ![](zoom-tithe-pine.png)

## Checks

Load was 47 to 56, so these are rough reads. Main is 121e7cc7, which already builds r24's crowns in the atlas's
constructor.

- **The 1× stamps** hash the same as main's (the baked painter, cast shadows and the Winterfold's crowns are
  untouched).
- **The frame** (`tools/perf-scene.mjs --wood --scale 6 --uncapped`, Vale, alternated, two runs each):
  - main: 16.0 fps, 59.7 ms of work, GPU 1.88–2.03 ms, sprite batches 0.74–0.75 ms, 46–47 draws;
  - this: 16.6 fps, 57.6 ms of work, GPU 2.00–2.01 ms, sprite batches 0.68–0.73 ms, 49–51 draws.

  The sim step is about 46 ms of each frame on both. Nothing draws more: the same atlas, the same instances.
- **Startup** (`--startup`, alternated, two each):
  - cold: main 6.14 s, this 6.30 s;
  - warm: main 5.63 s, this 5.35 s;
  - the worst frame after it: 33–67 ms on main, 67–83 ms on this.

  All of the 4× art (52 stamps on a snowy map, about 48 on the others) now builds after the first frame rather than
  in it. At load 60 it took 200–250 ms in Node, down from 340–450 ms before tufts were precomputed, `tierOf`
  stopped allocating and the crown was bounded to its box.
- **Smoke:** all pass but `startup: game` (5.1 s of CPU at load about 50, against a 4.5 s cap). Main fails it
  the same way at this load (r23, r24). Determinism is the same, headless against drawn.
