# Frame time

The budget (AGENTS.md): **60 fps with 600 units fighting on screen at 1080p**, on the Radeon 8060S dev box,
and close to it at 1440p. This page is how it is measured, where a frame's time goes, and what got it there.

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

Not yet looked at: startup. `tools/perf-maps.mjs` measured 5.6 to 6.6 s to the first frame under load, and
the budget is about 3 s.
