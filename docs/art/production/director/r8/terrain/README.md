# R8 terrain: no placeholder ground

Each sheet puts before on the left (main as this pass began, 757a960) and after on the right. The rows are 3× day, 3× night, 1× day and 1× night. Seed 77, HUD hidden, captured on the dev box's GPU. A 3× row is a 960×540 window at full size. A 1× row is the whole screen at half size. The `3-ranges-*` sheets show each map's mountain at 3×, scaled to half size. The sheets are quantised to 256 colours to keep the record small.

| Spot | Sheets | What changed | Verdict |
|---|---|---|---|
| 1. Peat cuttings (Drowned March, Mirefields) | `1-peat-march` | The flat black bars are now cut peat, drawn per pixel in `peatCut()`. Each cutting is 24–48 px long, in a staggered 64×20 cell, and is laid only on sward clear of tracks. From top to bottom it has a lit lip with notches, a root mat, the upper face with spade slices, a lit bench where the second spit was taken, a dark wet lower face with seeps, black water, and the near rim. The ends are walled, and the bank wavers along its length. Stacked turves (bricks with lit tops and their own shadow) stand to one side. | It reads as dug earth with water in the bottom at 3× by day and at night. At 1× it is a short dark slot with a pale lip, and it reads as a cutting, not a bar. |
| 2. The village post | `2-post-vale` | The T-glyph was a fingerpost. It is now drawn as one (20×24, `props.ts` `post`): a capped post with grain notches and stones at its foot, a carved arm pointing left with letters, and a second arm pointing right that sags. | It reads as a signpost at 3×. At 1× it is a small dark post with two arms, which is right for a prop. |
| 3. The snow mountain | `3-massif-vale`, `3-massif-winter`, `3-ranges-day`, `3-ranges-day-2`, `3-ranges-night` | `mountainH` builds the mass from a warped ridge field (sharp crests and broad flanks, a lower massif on top), with no terraces. Shading follows the averaged slope, so the column lift no longer drips. Snow lies by height and slope: it fills gullies and catches on ledges, with crag tops and their shadows under it. The steep faces break into Voronoi crags with dark seams, and scree lies at the foot. | No bands and no stairs. Ridges, shadowed faces and snowfields read on every map with these mountains (Vale, Winterfold, the Ring, Long Ice, Tithefields, Hearthmouth, Wheelfen, Sherds), by day and at night. Crown, Moot and Mirefields have no inner mountain. |
| 4. The Cinderwaste between the bases | `4-waste-mid`, `4-waste-quarter`, `4-waste-wash` | Dry washes (`wash()`) wind across the open crust: a pale sand bed with flood ripples and washed-down stones, a dark cut bank with a lit lip on the far side, the near edge shaded, and a bed that narrows to nothing at each end. A warp keeps any reach from running straight. Gravel pavement covers broad patches of the crust. Burnt scars and ash drifts come a little more often. All of it is view only: `node tools/mapcheck.mjs` gives the same output as main (only the build hash and timings differ). | At 1× every screen between the bases now has a wash or two, a gravel flat and the scars, so it reads as a place. At 3× a wash is a clear feature, but the ground around it is still mostly crust, and the gravel reads a little dotty. Units still stand clear: the new marks are low-contrast ground tones. |

## Costs

The box was heavily loaded throughout (load average 60–150), so these numbers are A/B against main's production build, with runs alternating.

- **Frame** (`perf-scene --night`, 2 runs each): main 57.0 fps and 9.4 ms of main-thread work; this build 57.9 fps and 9.7 ms. GPU 0.85–0.97 ms against 0.87–0.89 ms, and up to 50 draws against 45. Terrain costs 0.17 ms a frame in both. That is noise: the painter runs off the frame, and nothing new is drawn per frame.
- **Startup** (`perf-scene --startup`, mean of 2): cold, main 4702 ms and this build 4607 ms; warm, main 3627 ms and this build 4116 ms. Single runs swing between 2.6 and 5.9 s on either build, so the load dominates.
- **Whole-map repaint** (all 256×256 tiles at once, the background painter's whole job, two runs each):

  | Map | main | this build |
  |---|---|---|
  | Vale | 12.8 / 12.0 s | 13.7 / 14.1 s |
  | Waste | 13.1 / 13.3 s | 15.7 / 16.5 s |
  | March | 12.0 / 11.4 s | 12.0 / 11.6 s |
  | Winterfold | 11.6 / 11.3 s | 13.1 / 12.6 s |

  The Waste pays most, because of the washes and gravel. Every map is well inside the one-minute budget. The new code allocates nothing per pixel: `wash()` returns early when it is out of reach, and `peatCut` tests the cell before anything else.
- The rules gates all pass:
  - `mapcheck` output is identical to main's;
  - `teamcheck`: 156 sprites, 0 flagged;
  - `determinism.mjs` passes;
  - the determinism ban and the sim boundary pass;
  - `npm test`: 231 pass.

## Still open

- The Waste at 3×, away from the washes, is plain crust with cracks. A next pass could add dune ripples or wind streaks.
- The gravel at 3× is a scatter of dots, not stones.
- The 1× Mirefields peat capture was dark and the sheet was dropped. The cuttings use the same code as the March.
