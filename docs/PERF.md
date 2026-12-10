# Frame time and startup

The budgets (AGENTS.md): **60 fps with 600 units fighting on screen at 1080p**, on the Radeon 8060S dev box,
and close to it at 1440p; and **the title usable within about 3 s**. This page is how each is measured, where
the time goes, and what got it there.

## How to measure

```bash
npm run build && npx vite preview --port 5377 --strictPort      # this build
# main's build on another port, for an A/B: a worktree of origin/main, `npx vite build`, `npx vite preview --port 5378`
node tools/perf-scene.mjs --url http://localhost:5378,http://localhost:5377 --runs 2      # A/B, runs interleaved
node tools/perf-scene.mjs --url http://localhost:5377 --size 2560x1440 --night --uncapped  # one build: 1440p, night, headroom
```

`tools/perf-scene.mjs` plays one fixed scene: the Sundered Vale on seed 4242, two AIs spectated, and 600
soldiers (300 a side, footmen, archers and riders) in two close-ranked blocks locked on the screen-sized stretch
of open ground nearest the middle (the middle itself is the river), all in the camera's view at the default
zoom. Whoever falls or is chased off the screen is replaced from the rear ranks, a few a frame, so 600 stay in
view for the whole 12 s window (the fight runs ~720–920 units in all: the AIs' bases, and the fight's spill just
off the screen). It prints frames per second, frame-time percentiles, the main thread's work per frame split by
part, the GPU's time for the render (a WebGL timer query), the units on screen (mean and fewest of the samples,
counted in the camera's view, the strip under the HUD bar included because it is drawn) and the most draw calls
in a frame. It fails when the fewest on screen falls under 95% of `--units`, so the scene can't quietly drift
off the screen again (until 2026-12-03 it showed only ~260 of its 600). `--night` sets the clock to midnight
(light map, torchlit rims, lanterns, the night grade); `--uncapped` lifts vsync and Chrome's frame cap, so the
rate shows the headroom past 60; `--fa a,b` picks the two peoples.

Rules for honest numbers:

- **A production build** (`vite preview`), never the dev server, and the real GPU flags (the tool's default).
- **A/B, interleaved.** This machine is usually shared with other sessions' balance sims (load 30 to 70 on
  32 threads), and a single run swings by 10 fps with the load. Two builds measured alternately see the same
  load; numbers from different hours don't compare. The tool prints the load average with every run.
- **Main-thread work, not only fps.** With vsync the rate stops at 60; the work per frame (sim steps run
  since the last frame plus the frame itself) and `--uncapped` show how far under budget it is.

CI runs the same scene on software GL with `--max-draws 400`: frame rates there mean nothing (a frame is
~120 ms of software rasterising, and the rate swings by a fifth between runs), but the draw count holds
steady anywhere and is what regresses when something drawn per unit becomes a mesh again.

## 600 on screen, measured

Measured 2026-12-03 on main at 74f60e0, 1080p at the default 3×, crown against horn, the real GPU, machine
load 9 to 29. Six runs by day and four at night, each 12 s (one of each 30 s); "fast" and "slow" are the
same scene: from run to run this machine gives the page one of two speeds, every part doubling together.

| 600 on screen, Vale, 1080p @3x | day | night |
|---|---:|---:|
| **fps (vsync)** | 57.7–59.8 (mean of the first three 58.7) | 59.3–59.9 (mean of the first three 59.7) |
| frame p50 / p95 / p99 | 16.7 / 16.8 / 16.8–33.4 | 16.7 / 16.8 / 16.8 |
| **main-thread work** (p95) | 6.8–11.4 (12.1–19.0) | 5.4–11.4 (7.9–16.5) |
| on screen, mean (fewest sampled) | 602–603 (597) | 601–603 (597) |
| units in all | 722–837 | 793–920 |
| **draw calls** (most in a frame) | 276–314 | 284–289 |
| **GPU** (render, timer query) | 0.78–0.88 | 0.67–0.85 |

Where a frame's main-thread work goes, ms (a fast run at night and a slow one by day):

| part | fast | slow |
|---|---:|---:|
| sim step (units, combat, AI, fog, flow) | 2.30 | 4.04 |
| … of it AI think | 0.08 | 0.23 |
| render call (scene + grade) | 1.39 | 2.75 |
| looks (posing every entity) | 0.55 | 1.32 |
| HUD & minimap | 0.44 | 0.73 |
| effects | 0.31 | 0.58 |
| sprite batches | 0.13 | 0.30 |
| fog view | 0.14 | 0.18 |
| weather & lights | 0.11 | < 0.05 |
| **work in all** | **5.4** | **10.0** |

The old scene against this one, the same build, interleaved, by day: ~260 on screen → ~600; work 4.1 / 6.3 →
6.8 / 8.8 ms; draws 104–170 → 289–314; uncapped 1,446–1,515 → 635–863 fps. Other peoples (`--fa`, load 36):
wild against well 53.0 fps, work 13.9 ms, GPU 2.3 ms, 332 draws; rime against coin 55.3 fps, work 13.1 ms.

What this says:

- **The budget holds, with less room than the old scene claimed.** The frame keeps vsync's 60 in most runs,
  and the work per frame is 5 to 11 ms of the 16.7, but its p95 reaches 19 ms on a slow run, which drops the
  odd frame (the 57.7 run). Thornwild and Wellwrought, or Rimeswarm and Company, fall to 53–55 on a loaded box.
- **Draws were under 400, but most were effects, not units.** Of ~250 draws a frame mid-fight, ~180 were ground
  decals (blood, scorch, bones: a pool of 200 meshes, a material each) and ~20–26 hit and death flashes
  (`FactionSprites`, 96 meshes); wild against well reached 424. Both are batched now (below).
- **The sim step is the biggest part** (2.3–4.0 ms with ~750 units), then the render call (1.4–2.8 ms) and
  posing the looks (0.5–1.3 ms). The GPU stays under 1 ms.

## Effects batched

Every ground mark (blood, scorch, bones, a building's rubble) is one instanced draw, `src/fx/Decals.ts`: the
stamps share one atlas (a fixed shelf for the recurring stamps, a ring of cells for each building's rubble),
and the batch keeps the old pool's look exactly: the same quarter turns, fade, alpha test, fog and south-over-north
layering. The hit and death flashes (`FactionSprites`, src/fx/factionFx.ts) are one more. The short-lived effect
sprites are capped at `SFX_MAX` (200, src/fx/Effects.ts), so with every pool full the night fight draws 210
(measured with every pool forced full): no pool can push a frame past 400 any more. `tools/audit/fx-plate.mjs`
lays a paused, seeded plate of marks and flashes and captures it at 3× and 1×, day and night, for a
before/after: the batched build matched the old one to the pixel there.

A/B, 2026-12-03, interleaved, two 12 s runs each, machine load 8 to 22; before is main's build at eb1361d,
after the batched build. Work and render call are means; the draws are the most in a frame:

| 600 on screen, 1080p @3x | draws before → after | fps | main-thread work, ms | render call, ms | GPU, ms |
|---|---:|---:|---:|---:|---:|
| crown v horn, day | 316 → **39** | 59.8 → 59.9 | 5.7 → 4.9 | 1.13 → 0.74 | 0.74 → 0.69 |
| crown v horn, night | 289 → **45** | 59.0 → 59.6 | 8.2 → 5.7 | 3.08 → 0.55 | 0.88 → 0.65 |
| wild v well, day | 435 → **185** | 59.7 → 59.8 | 6.3 → 5.5 | 1.79 → 1.00 | 1.20 → 1.03 |
| rime v coin, day | 351 → **68** | 59.9 → 59.8 | 6.0 → 5.5 | 1.45 → 1.00 | 0.71 → 0.66 |

Before the batching, wild against well passed the 400-draw budget.

**The p95 spikes.** `perf-scene.mjs` now also prints the parts of its slowest 5% of frames by work. Those frames
run two or three sim steps where most run one or two (a late frame catches up), and three things fill them:

- **The sim step** (11–14 ms over those steps). A profile of the wild-v-well fight (an unminified build, self
  time) puts `Unit.move` first (12%), then `Spatial.near` (5.5%), `Unit.update` (5%), `dhypot` (2.4%) and
  `Game.detected` (2%); posing (`Looks.unit`, `updateMatrixWorld`, `unitModel.animate`, `UnitSprites.build`)
  is ~3% each. `Unit.move`'s separation now rejects a neighbour by its box before the `dhypot`, which changes
  no result (the end-state hashes of 14 balance games matched bit for bit).
- **Group orders.** A group's move builds a flow field (`AI think` and `flow fields`, 2–4 ms of a slow frame).
  `perf-scene.mjs` used to send its reinforcements as groups, which fed on itself (a slow frame ran more catch-up
  steps, which sent more groups); it now sends each soldier alone, and what is left is the AIs' own orders.
- **The terrain painter (fixed).** Each building placed paints its trodden yard (`PixelTerrain.paintDirt`, from
  `Game` through the outbox), and each road its path. It used to soften the whole map's wear again (`softMap`,
  ~2 ms) and repaint the yard's block in the frame (~5 ms warm, 10–25 ms on a loaded box): where the AIs build
  while the fight runs (wild against well) that was the "effects" spike. Now `resoften` redoes the softening
  over the touched block and its one-tile rim (the same float32 numbers), and every edit to painted ground
  (`touch`: yards, paths, felled trees, bridges) is painted a tile-high strip at a time, about 1 ms of each frame
  (`paintEdits`), the canopy's seams softened over the whole block when its last strip is down. The call itself
  costs ~0.2 ms. `tools/audit/yard-plate.mjs` paints yards of every size, overlapping, beside woods, and two
  paths, and hashes the whole painted map: the hash matched the old painter's to the bit, and the 3× and 1×
  captures by day and night matched at the yards (1× differs elsewhere between any two runs: the water moves).

  Wild against well, A/B interleaved, three 12 s runs each, load 12 to 29: the worst frame's work 81.5 / 41.8 /
  45.1 → 25.3 / 18.2 / 19.5 ms, p95 work 18.3 / 11.2 / 8.6 → 11.5 / 9.2 / 8.3 ms, "effects" in the slowest 5% of
  frames 7.6 / 3.7 / 3.4 → 0.5 / 0.6 / 0.4 ms (the strips show as `terrain`, 0.3–0.7 ms there), fps 59.2 → 60.0.
  One edge: two yards that overlap, placed within the same few frames, now paint from both yards' wear (before,
  the first was painted before the second existed).

## Where a frame went before the batching

Measured 2026-12-01 with `perf-scene.mjs`'s old scene, which had only ~260 of its 600 units on screen (the
rest marched in from off the edges): before is main at 530a738, after is 2673ff4 plus the lantern batch. A/B interleaved, mean of two runs each, machine load 32 to 35. Milliseconds per drawn frame,
main thread. The sim step includes AI think, fog and flow fields. "Before" ran more than one sim step in some
frames, because it fell under 60 fps.

| 600-unit fight, Vale | 1080p @3x before | 1080p @3x after | 1440p @4x before | 1440p @4x after |
|---|---:|---:|---:|---:|
| **fps (vsync)** | 54.7 | **59.9** | 53.2 | **59.7** |
| frame p50 / p95 / p99 | 16.7 / 33.3 / 33.4 | 16.7 / 16.8 / 16.8 | 16.7 / 33.3 / 33.4 | 16.7 / 16.8 / 16.8 |
| **main-thread work** (p95) | 17.0 (23.1) | **7.4** (9.7) | 17.5 (24.0) | **7.7** (11.0) |
| render call (scene + grade) | 10.77 | 2.37 | 10.99 | 2.50 |
| sim step (units, combat, AI, fog, flow) | 5.21 | 3.36 | 5.51 | 3.49 |
| … of it AI think | 0.10 | 0.11 | 0.12 | 0.14 |
| unit posing (`Unit.draw`)¹ | in the sim step | 0.75 | in the sim step | 0.82 |
| sprite batches (`UnitSprites.build`) | | 0.20 | | 0.20 |
| HUD & minimap | 0.45 | 0.44 | 0.46 | 0.44 |
| effects | 0.19 | 0.20 | 0.19 | 0.22 |
| fog view | 0.16 | 0.13 | 0.14 | 0.17 |
| terrain repaint, weather, sound | < 0.05 | < 0.05 | < 0.05 | < 0.05 |
| **GPU** (render, timer query) | 0.86 | 0.71 | 1.34 | 1.13 |
| draw calls (most in a frame) | 1,050 | 92 | 1,061 | 93 |
| uncapped fps (`--uncapped`) | 56.5 | **209** | 52.6 | **206** |

¹ From a separate run. It counts within the work total but sits outside the sum of the rows above it.

At night (1080p): 43.6 → **59.8** fps, work 21.8 → 8.0 ms, draws 1,502 → 93.

What this says:

- **The GPU is not the limit.** The scene renders into a 640×360 art-pixel target. The screen grade is one
  full-screen pass. Under 1.2 ms of GPU time at 1440p. Each frame's cost was three.js on the CPU. It walked
  ~4,700 scene objects and set up a draw, with its own material and uniforms, for every unit's body and base.
- **The sim step is now most of the work** (3.4 ms with ~670 units, inside the AGENTS.md 4 ms budget):
  `Unit.move` and `Spatial.near` lead it. Next is the render call's remaining ~2.4 ms: matrix updates for
  ~700 unit roots, and ~90 draws.
- HUD, minimap, effects and the fog view are each under half a millisecond. None of them was worth changing.

## What got it there

1. **Unit sprites batched** (`src/pixel/unitBatch.ts`). A unit owns a `UnitSprite` (plain numbers). Once a frame,
   the visible sprites are written into one instanced quad per sprite sheet and draw mode, plus one per
   side for the team bases. Per-instance data sits interleaved in one buffer. Three buffers take turns,
   because rewriting a buffer the GPU was still reading stalled ANGLE for ~50 µs each upload. Corpses are
   the same sprites, cut loose from their units. Render call 10.8 → 2.4 ms, draws ~1,050 → ~90.
2. **Units pose once a frame, not once a sim step.** The sim step keeps only the root position. Hidden
   subtrees (effect pools, selection marks) skip the per-frame matrix update.
3. **Night lanterns batched** (`src/fx/Lanterns.ts` through `src/render/QuadBatch.ts`). The pools, flames
   and eye-glints were 480 meshes. They are now three draws. At night: 552 → 104 draws.
4. **Ground marks and flashes batched** (`src/fx/Decals.ts`, `FactionSprites`). ~300 draws → ~40 (above).

## Startup

"Usable" is the War Council up and interactive over its running battle, the boot loader lifted
(`crownBoot.marks.done`). The loader itself shows within about 0.1 s.

```bash
node tools/perf-scene.mjs --startup --url http://localhost:5378,http://localhost:5377 --runs 3   # A/B, cold and warm
```

Cold is a fresh profile, so nothing is cached. Warm is a reload. Both are production builds on the dev box's
GPU, A/B interleaved, load ~38, mean of 3:

| title usable | before | after |
|---|---:|---:|
| cold | 6.1 s | **2.5 s** |
| warm | 5.3 s | **2.2 s** |
| worst frame in the 1.5 s after | 33–50 ms | 17–33 ms |
| a battle by link (`/?play=1…`), cold, mean of 2 | 4.8 s | 4.3 s |

CI's smoke test gates startup on the main thread's CPU time to the first drawn frame, on software GL. That
was 7.0 s for the title and 5.6 s for a battle (cap 8 s). It is now 1.5 s and 2.0 s (title wall time
14.4 → 2.7 s there), and the cap is 4.5 s. On this machine, same
measure: title 4.8 → 1.8 s, a battle 4.0 → 2.35 s.

Where the cold title's time went, before → after (approximate: CPU profiles of an unminified build, which runs a little slower):

| | before | after |
|---|---:|---:|
| script, PNG sheets decoded | 0.4 s | 0.4 s |
| HUD glyphs baked from SVG (`bakeGlyphs`) | 1.0 s | 0: baked one at a time after the title is up, or at once before a battle |
| map generated for the backdrop (sim code, untouched) | 0.6 s | 0.5 s |
| terrain set up: noise fields, distance maps | 0.7 s | 0.3 s |
| terrain painted: a 40-tile disc round the home seat, yards repainted, then the title's view | 2.6 s | 0.4 s: only what is in view |
| sprite sheets for the backdrop's units and buildings | 0.6 s | 0.35 s |
| a second map generated for the War Council's preview | 0.6 s | 0: the preview is the backdrop's own map |
| title mounted, first renders | 0.5 s | 0.4 s |

What changed:

1. **The terrain paints what is in view, when it is in view** (`PixelTerrain.update` gets the camera's tile
   rect). The rest is painted in the background, nearest first: from the home seat in a battle, from the field
   on the title (`focusOn`). A repaint of ground still waiting in the queue is skipped, because the queued
   chunk paints the change when its turn comes. The building yards laid down at setup used to repaint
   ground twice.
2. **Background chunks of 4×4 tiles, not 8×8.** One 8×8 chunk took 10 to 30 ms, so the painter's 5 ms
   share of a frame really ran 30 ms. That was a hitch on every frame for the first minute of every match.
3. **The noise fields** are filled from a lattice of hashes, made once a page and shared (the same values).
   The distance-map BFS no longer allocates per step.
4. **The War Council's preview reuses the backdrop's map.** The backdrop takes a seed in the title's layout
   range, and the title opens on that layout.
5. **Glyphs are baked after the first screen.**

Rendering fix found on the way: trees, stumps and boulders took the high-ground brightening left over from the
last ground pixel of whatever rect was being repainted. So a tree's tone depended on where a repaint ended.
Props now take none, which is what most of them had.

### The unit scale (2026-12-09)

Units at half the field's scale opened the game at 10× with the frame at density 4 (e368ccd0). It costs
startup nothing. Smoke's own measure (`SMOKE_ONLY=startup node tools/smoke/smoke.mjs --url …`), main's CPU
time to the first frame on software GL, 5 runs each, interleaved with the build before it (ed5863b0), load 81–181:

| | before | after |
|---|---:|---:|
| title | 3.66 s (3.6–3.8) | 3.50 s (3.2–3.7) |
| a battle | 4.80 s (4.8 every run) | 4.72 s (4.5–5.0) |

At that load both builds broke the 4.5 s cap for a battle on every run; on a quiet box a battle is 2.35 s.

Not done, the next levers: the map generation (0.5 s, sim code) and the sprite sheets (0.35 s) could move to
a worker; the backdrop's home-seat buildings are sheeted though the title never shows them.
