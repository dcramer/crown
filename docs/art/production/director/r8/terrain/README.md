# R8 terrain: no placeholder ground

Each sheet puts before on the left and after on the right. The rows are 3× day, 3× night, 1× day and 1× night. Seed 77, HUD hidden, captured on the dev box's GPU. A 3× row is a 960×540 window at full size. A 1× row is the whole screen at half size. The sheets are quantised to 256 colours to keep the record small.

## First pass (c9d0d3e)

Before is main as the pass began (757a960).

| Spot | Sheets | What changed | Verdict |
|---|---|---|---|
| 1. Peat cuttings | `1-peat-march` | Flat black bars became cut peat. Round 9 redraws them again (`r9/terrain`). | Passed review. At night it read as coffins beside a base, so round 9 reworks it. |
| 2. The village post | `2-post-vale` | The T-glyph is drawn as the fingerpost it is (`props.ts` `post`): a capped post, two carved arms (one sagging), and stones at its foot. | Passed review. |
| 3. The snow mountain | (replaced below) | `mountainH` builds the mass from a warped ridge field, shading follows the averaged slope, and the steep faces break into Voronoi crags. | No bands and no stairs. The snow lay in flat cream blobs, so it was sent back. |
| 4. The Cinderwaste | (replaced below) | Dry washes, gravel pavement, more scars and ash. | Sent back: away from the washes the crust was plain at 3×, and the gravel was dots. |

## Second pass: the snow and the Waste

Before is main as this pass began (96738f5, which includes the first pass).

| Spot | Sheets | What changed | Verdict |
|---|---|---|---|
| 3. Snow on the ranges | `3-massif-vale`, `3-massif-winter`, `3-range-vale`, `3-range-winter`, `3-range-longice` | Snow now holds on the lit side of a ridge and thins on the side turned away from the sun. It lies in strips along the rock's strata, the contours of the height field broken by a broad wander, so it breaks along the rock's form. The strips widen into caps only where the snow is deep, and they close over a summit so a peak is never ringed. Each strip is lit along its middle and rolls to a blue-grey shade at its edges and on its shaded side, in four values. `HIGH.snow` gains a blue-grey shade step. On the faces, snow stays on crag ledges and in gullies. | No flat cream fills. Snow reads as strips and caps with two or three values inside, at 3× by day and at night, on the Vale, the Winterfold and the Long Ice. At 1× the ranges read as rock with snow on the ridges. Some caps on the Long Ice summit are still a broad, if toned, field. |
| 4. The Waste at 3× | `4-waste-mid`, `4-waste-quarter`, `4-waste-wash`, `4-waste-gravel` (a gravel flat near the middle) | The open crust has quiet structure: low rises a few tiles across, their lee a step darker and the sunward face a little lit, dithered at the edge in 2 px blocks; thin wind-scoured streaks along the wind in patches; and patches of darker grit. Gravel is now dark stones 2–3 px wide, each lit on top with its shadow cast down and to the right, lying in clusters with open crust between them. | At 1× the rises give the plain soft swells. At 3× the crust carries streaks, swells and stone flats without noise, and units stand clear. The stones read as stones, though under the Waste's tone they come out a cool grey. |
| Ranges at night | — | The capture, not the painter, was at fault. A match paused at once never finished its opening fade on a map with three or more seats, so six of the seven night captures (and the day ones) were black. The tool now reveals the map, waits three seconds, then pauses. Every range sheet above was re-shot with the fixed tool. | Fixed. |

## Costs

The box stayed loaded throughout (load average 60–150, other sessions' builds and sims), so timings swing by a fifth between runs. Noise reads are exact, so they are given beside the timings.

**Startup** (`perf-scene --startup`, three runs each, time until the title is usable, median in ms; the load average was 75–96):

| Build | Cold | Warm |
|---|---|---|
| before round 8 (757a960) | 7223 (4430, 7223, 7719) | 4789 (2957, 6122, 4789) |
| main (96738f5) | 5019 (3742, 5019, 6252) | 4199 (3234, 4199, 5676) |
| this pass | 4708 (4026, 4708, 6947) | 4535 (4786, 3806, 4535) |

Neither round moved startup beyond the load's own swing, which is wider than any gap here.

**Whole-map repaint** (all 256×256 tiles, the background painter's whole job):

| Map | before round 8 (757a960) | main (96738f5) | this pass |
|---|---|---|---|
| Cinderwaste | 12.9 s, 286M reads | 15.5 s, 386M reads (median of 8) | 16.0 s, 317M reads (median of 6) |
| Sundered Vale | 12.7 s, 196M | 14.0 s, 244M | 13.3 s, 222M |
| Drowned March | 12.3 s, 206M | 13.2 s, 210M | 12.6 s, 208M |
| Winterfold | 12.4 s, 219M | 14.0 s, 272M | 13.5 s, 246M |

Main's first pass had grown the Waste's repaint by about a fifth. This pass reads 18% less noise there, but the new structure's hashes and stone cells take that back and a little more: about 3% slower than main, inside the load's swing. The Vale and the Winterfold repaint faster than main, and the March is level. Every map stays well inside the minute for the background painter.

What this pass cut:

- **The Waste's zone fields** (rises, gravel, scars, ash, bedrock, pans, streaks, grit, and the washes' reach) are read once per pair of pixels along a row (`wasteZones`). Each zone's ragged-edge jitter is read only near its threshold.
- **The washes** check an unwarped field before reading the warped one. The warp moves a sample at most about 16 px, and the field climbs at most about 0.0024 a pixel, so that check is safe. The gradient uses two reads, not four.
- **The mountain's ridge warp** reuses the outline's own warp instead of two reads of its own, and the snowline shares the rock's mottle.

The gates all pass:

- `mapcheck` output is identical to main's (only the build hash and timings differ);
- `npm test`: 231 pass;
- the determinism ban and the sim boundary pass;
- `determinism.mjs` passes (seed 12345);
- `teamcheck` flags 0 of 156 sprites;
- `npm run smoke` passes;
- the perf scene at night is level with main: 56.8 against 56.9 fps, 10.6 ms main-thread work each, 49 draws.

## Still open

- On the Long Ice summit, one broad toned snow cap remains.
- The Waste's dark stones come out cool grey under the theme's tone.
