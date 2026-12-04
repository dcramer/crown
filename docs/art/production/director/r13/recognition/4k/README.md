# Round 13, recognition: 4K opens at the 1080p view

**Change.** The default zoom kept about 270 art rows on screen, but it was capped at 5×. A 3840×2160 screen therefore
opened at 5×: 48 × 27 tiles, 2.6 times the 1080p field, with every unit at about 5% of the screen height. The cap is
gone (`src/render/Renderer.ts`). The wheel's closest zoom is now 5×, or the screen's own opening zoom where that is
closer (`maxScale`, read by `CameraRig.maxZoom`). Nothing at 1440p or below changes.

| screen | before | after |
|---|---|---|
| 1920×1080 | 4×, 30 × 16.9 tiles, wheel to 5× | same |
| 2560×1440 | 5×, 32 × 18 | same |
| 3440×1440 | 5×, 43 × 18 | same (the height decides) |
| 3840×2160 | 5×, **48 × 27**, foot unit 100–105 px (4.6–4.9%) | **8×, 30 × 16.9**, foot unit 160–168 px (7.4–7.8%) |
| 5120×2880 | 5×, 64 × 36 | 11×, 29.1 × 16.4 |

(Read in a real battle at each size. A foot unit is the median drawn box of a worker, line soldier, archer or caster, weapon included.)

**Sheets** (crown against horn, the Vale, the same staged mixed crowd, HUD hidden, real GPU):
- `4k-day-crop.png`, `4k-night-crop.png`: 1280×720 1:1 crops of the 3840×2160 frame, before on the left.
- `4k-day-full.png`, `4k-night-full.png`: the full frames, before above after.

**By eye.** At 4K the crowd now reads as it does at 1080p 4×: the faces, horns, shields and team cloth of each unit
are legible. Before, the same men were small marks in a field twice too wide.

**Night perf at 4K** (`tools/perf-scene.mjs --size 3840x2160 --night`, main vs this, 2 runs each, load ~36–45):
- 600-unit scene at 3× on both: 59.3 vs 59.2 fps, GPU 3.22 vs 3.21 ms, at most 60 draws (the limit is 400).
- Each build at its own opening zoom: main at 5× ran 58.5 fps; this at 8× ran 48.2 fps. GPU 3.17 vs 3.13 ms, at most
  54 vs 46 draws.
- The drop at 8× is the scene, not the frame. The scene keeps 600 units in view by refilling from the rear ranks, so at
  the closer view it ran 1,400 units in the sim (main-thread work 18.5 vs 10.6 ms). Main at 1920×1080 4×, the same
  view, does the same: 40.1 fps with 1,393 units. GPU time and draws are unchanged or lower.

Gates: typecheck, npm test (238), smoke, shell-test.
