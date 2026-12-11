# Broadleaf crowns at 4 texels an art pixel (2026-12-10)

The field audit's item 4 (../../r23/field-audit): trees are the largest area on screen after the ground, and ours were
1× blobs Scale2x'd beside 4× towns. PixelLab's pilot showed generation can't redraw a leafy crown from a 28×32 source
(it adds single-pixel lattice noise or hands ours back), so the crowns are drawn in code, at the density the tree atlas
now has (render/TreeSprites.ts, D = 4, from claude/trees-4x).

## What it is

`crownHi` (pixel/trees.ts) draws the same lumps and light as the 1× `crown` (both now read them through `lobes`), on
a canvas four times the stamp's:

- **Leaf clusters.** One per 5×5 texels, jittered, of mixed sizes (a power diagram: a few swallow their neighbours).
  Each is one step of the ramp (the lumps' light where it stands), a step up where it faces the sun, and a step down in a
  crescent on its far side where it overhangs the next. Shaded smoothly instead, the crowns streaked like fur; all one
  size, they read as scales.
- **Dark gaps between lobes.** A cluster that sits under a higher lump (just above or to its left) drops to the crease
  step, as at 1×.
- **The outline** is the run of clusters, rounded off past the lumps' edge. The lumps are drawn 0.6 art px fuller than
  at 1×, because the rounding showed the wood's floor between crowns.
- **Rims.** The lower-right rim is the darkest step, 1.5 art px deep. The sunward rim is lit a full art px deep, in runs
  broken cluster by cluster.

Each broadleaf stamp carries `hi()`, built the first time the atlas asks for it. The trunk under a whole tree is our
pixels blown up. The atlas copies `hi` texel for texel; stamps without it are still Scale2x'd.

The atlas now prefers these crowns to the 2× generated ones (public/gen/trees/forest broad, greatBroad, smallBroad,
olive, rust, edge). Those PNGs are no longer drawn.

Not covered:

- Snowy crowns (the Winterfold) stay 1×.
- Pines and bare trees are unchanged: pines Scale2x'd, bare trees from generation where it lands.

## Plates

Main on the left, this on the right. Each is the densest wood near 80% cover, at the opening zoom (6× at 1080p), seed
4242, with no grading changes.

| | Day | Night |
|---|---|---|
| The Vale (main: the 2× generated crowns) | ![](pair-vale-day.png) | ![](pair-vale-night.png) |
| The Tithefields (autumn) | ![](pair-tithe-day.png) | ![](pair-tithe-night.png) |
| The Drowned March | ![](pair-march-day.png) | ![](pair-march-night.png) |

At 3×: ![](zoom-vale.png) ![](zoom-tithe.png)

The crowns' value is unchanged (luma over the crowns: Vale 33.9 → 33.4, Tithefields 44.1 → 45.2, March 16.9 →
17.9), so a wood is no darker or brighter against the men walking past it.

## Checks

The machine was at load 50 to 58 throughout, so these are rough reads.

- **The 1× stamps** (the baked painter, cast shadows, the Winterfold) are bit for bit main's: a hash over every
  stamp is the same on both.
- **The frame** (`tools/perf-scene.mjs --wood --scale 6 --uncapped`, Vale, main and this alternated, two runs each):
  - main: 16.4 fps, 57.8 ms of work, GPU 1.45–1.61 ms, sprite batches 0.72–0.76 ms, 42–44 draws;
  - this: 15.8 fps, 60.2 ms of work, GPU 1.35–1.38 ms, sprite batches 0.77–0.83 ms, 43–49 draws.

  The sim step was 45 ms of each frame on both. This change draws nothing more: the same atlas, the same
  instances.
- **Building the crowns:** 28 crowns in a game, built once when the woods' atlas is (with the battle, and the title's
  backdrop). Profiled in Node at load 50, 36 crowns took about 125 ms (`crownHi` and its lump tests); the 1× stamps
  beside them took 120–175 ms. Testing a lump's distance before its edge noise sped both up.
- **Startup** (`--startup`, alternated, two each): this build ran 6.7 to 13.5 s cold, main 12.7 to 14.0 s. That's
  noise at this load; the crowns' ~100 ms is under it.
- **Smoke:** all pass but `startup: game` (5.0 s of CPU at load 58, against a 4.5 s cap). Main fails the same check
  at 5.0–5.2 s at load 35 (r23). Determinism is the same, headless against drawn.
