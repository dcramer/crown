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
soldiers (300 a side, melee, ranged and cavalry) marched into each other in the middle of the screen,
measured for 12 s from first contact. It prints frames per second, frame-time percentiles, the main thread's
work per frame split by part, the GPU's time for the render (a WebGL timer query), the units on screen and
the most draw calls in a frame. `--night` sets the clock to midnight (light map, torchlit rims, lanterns,
the night grade); `--uncapped` lifts vsync and Chrome's frame cap, so the rate shows the headroom past 60.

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

## Where a frame goes

Measured 2026-12-01 with `perf-scene.mjs`: before is main at 530a738, after is 2673ff4 plus the lantern
batch. A/B interleaved, mean of two runs each, machine load 32 to 35. Milliseconds per drawn frame,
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

Not done, the next levers: the map generation (0.5 s, sim code) and the sprite sheets (0.35 s) could move to
a worker; the backdrop's home-seat buildings are sheeted though the title never shows them.
