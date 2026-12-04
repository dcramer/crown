# Round 12, item 1b-A: the Rimeswarm's painted three-quarters

Item 1a (`../facings/`) gave every Rimeswarm beast SE and NE frames that were the side profile sheared a quarter turn (`flyers.ts turned`). For the crawlers that read as a body turning. For the upright figures it read as a slanted profile. This item paints real three-quarter views for the four units a player looks at most:

1. the Drain (worker);
2. the Rimeling (melee);
3. the Hydrolisk (ranged);
4. Hild.

Each gets a three-quarter front (`fq`, facing SE) and a three-quarter back (`bq`, NE) for idle, walk ×4, attack ×4 and death. The west is the east mirrored. The other eight Rimeswarm units keep 1a's turned profile.

Before is main at 9c0b78c1; after is this commit. Both were shot from the same scenes.

## The sheets

- `frames-2x.png` and `frames-4x.png`: each unit's frames in the five drawn facings (rows S, SE, E, NE, N), 1a on the left and 1b on the right.
  - Columns are idle 0–3, walk 0–3, attack 0–3 and death 0–2. A gold tick marks the hit frame.
  - Only the SE and NE rows differ between the two sides.
- `battle.png`: the four units in a real battle on the real GPU, HUD hidden.
  - Each unit stands in eight columns, one per facing: S, SE, E, NE, N, NW, W, SW.
  - Rows are the Drain, Rimeling, Hydrolisk and Hild.
  - The sheet gives 3× by day and by night, then 1× by day and by night. The 1× crops are shown at 2× nearest-neighbour, so each 1× pixel is intact. 1a is on the left.
  - The 4× shots were judged by eye. They are not in the sheet.

## How the views are drawn

`rimeUnits.ts`:

- A beast flagged `quarter` is drawn in two new views, `fq` and `bq`, on its diagonals. Every other beast keeps the turned profile.
- Death comes from the quarter view's own first walk frame. It is thrown back along the heading's sideways part (0.7 of the profile's lean), so the three death poses stay.
- Each painter draws its views from the same parts as its head-on and side views (`shell`, `limb`, `blade`, `crest`, `cowl`, `membrane`), in the same ramps and ink. Nothing is sheared or resampled.
  - **Placement.** The feet stand where the head-on and the profile put them, turned an eighth. The near pair is planted on the foot row and the far pair is one row up the ground. So the body is as wide as head-on, not narrower than the profile.
  - **Toward the camera (SE).** The face shows ahead of the body's middle: the eyes (the near one larger), the mouth and the mandibles. The near limbs and blade are drawn over the body, and the far ones behind it.
  - **Away from the camera (NE).** The back, the team carapace and the hood or wings are nearest. The head is behind them, toward the heading.
- The poses are the side view's, frame for frame:
  - the walk's stride swings along the heading;
  - the attack's wind-up, strike and recovery fall on the same frames, so the hit stays on frame 2;
  - Hild still steps into her cut.
- The Hydrolisk's hood (`cowl`) takes a far-half width, so it fans as broad as head-on with its far half turned away.
- Hild's crown has a quarter spike set. Her scythe arm (`swing`) is now one helper: the profile and both quarter views use it, so the profile is drawn exactly as before.

## Numbers, 1a → 1b

**Frames.** The S, E and N rows of all twelve Rimeswarm units hash identical to main, at seats 0 and 3, and the other eight units are identical in every row. Only rows 1, 3, 5 and 7 (the diagonals) of the four units changed.

**Width at idle (px at 1×) and team share by facing.** Share is the team-key pixels over the drawn ones.

| unit | S | SE, 1a → 1b | E | NE, 1a → 1b | N |
| --- | --- | --- | --- | --- | --- |
| Drain | 20w 9.4% | 19w 12.1% → 19w 9.5% | 20w 11.9% | 19w 12.0% → 18w 17.4% | 20w 16.4% |
| Rimeling | 16w 10.6% | 20w 12.0% → 20w 13.4% | 20w 12.0% | 20w 11.8% → 20w 14.4% | 16w 10.8% |
| Hydrolisk | 17w 11.4% | 19w 9.5% → 18w 8.9% | 20w 9.3% | 19w 9.3% → 19w 12.4% | 16w 15.0% |
| Hild | 35w 13.7% | 32w 650px → 34w 757px, 11.4% → 11.9% | 35w 11.0% | 32w 650px → 31w 767px, 11.4% → 12.4% | 35w 10.9% |

Hild's turn carries her mass: 757 and 767 px drawn on the diagonals, against 650 for the sheared profile, 682 side-on and 844 head-on.

**Team share follows the turn.** Each diagonal's share now sits between its neighbours': the toward view is near the head-on figure, and the away view near the from-behind one.

The Rimeling's first draft ran its whole profile frill along the turned back, at 15.9% and 17.2%. Its crest is now the head-on crest's length.

**teamcheck** (`tools/audit/teamcheck.mjs`):

- 0 of 156 flagged, and 0 of 156 with `--cb`. Main is 0 and 0.
- Worst-seat share, 1a → 1b:
  - Drain: 12.2 → 12.9%;
  - Rimeling: 11.6 → 12.6%;
  - Hydrolisk: 10.2 → 10.9%;
  - Hild: 11.6 → 11.9%.
- The team colour holds a solid 3×3 patch in fewer facings for the Drain and the Hydrolisk (0.875 → 0.625 of facings). The Rimeling rises (0.25 → 0.75). Every unit is still well over the quarter bar.
- The worst ΔE is unchanged.

**Role check** (`tests/art.test.ts`, not loosened, no entry passed by eye):

- The first Rimeling draft held its scythes tucked under its head. That made it the Brineling's round lump in SE, at sil 0.268 under the 0.3 bar.
- Its near scythe is now held out at full reach past its head, as in profile, and the spines sweep up and back. It now reads 0.330 in SE and NE.
- Main was 0.349 there. The pair's closest facing is still head-on, at 0.304 (unchanged).

**anim-strips** (`tools/audit/anim-strips.mjs`):

- All four units still draw 5 facings, and none repeats a frame.
- Walk poses and stride are unchanged, because `walkStride` is measured from the side walk, which is untouched.
- Attack: 4, 3, 4 and 4 poses, with peak against hit as on main (2/2, 2/2, 0/2, 1/2). Every quarter view strikes on frame 2.
  - The Hydrolisk's 0/2 is main's side-view measure, unchanged.
- Death: 3 poses. Its first frame's distance from rest, in the worst facing:
  - Drain: 0.674 → 0.664;
  - Rimeling: 0.632 → 0.573;
  - Hydrolisk: 0.744 → 0.669;
  - Hild: 0.817, unchanged.
  - The bar is 0.15.

## Costs

**Sheets.** The frame count and cell size are unchanged, so every unit sheet is the same size, unit for unit: 40.31 MB at one seat, and the largest is still the Hand at 1230×656.

**Sheet build, all twelve Rimeswarm units, cold.** Median of 5 runs, on the dev servers.

| | main | 1b |
| --- | --- | --- |
| Rimeswarm | 900 ms | 860 ms |

The quarter views are drawn, not drawn then warped. The other peoples are within noise.

**Startup** (`tools/perf-scene.mjs --startup`, production preview builds, 3 runs alternating, load average about 40):

| | main | 1b |
| --- | --- | --- |
| cold | 3702 ms | 3398 ms |
| warm | 3032 ms | 2972 ms |

The machine was loaded, so the A/B is the signal, not the totals.

**Frame budget** (`tools/perf-scene.mjs --night --fa rime,horn`: 600 units on screen with the Rimeswarm army, real GPU, 2 runs alternating):

| | main | 1b |
| --- | --- | --- |
| fps | 58.9 | 58.6 |
| main-thread work | 11.5 ms | 11.9 ms |
| GPU | 1.04 ms | 1.04 ms |
| most draws in a frame | 53 | 53 |

The fps and main-thread differences are within run-to-run noise. Draws are unchanged.

## Gates

- `npm run typecheck` passes.
- `npm test`: 237 of 237.
- `npm run smoke` passes.
- teamcheck and `--cb` are both at 0 (above).
- Stature is unchanged: the head-on and side views, which the stature test measures, are untouched.
- No sim code changed.

## By eye

Judged at 1×, 3× and 4×, by day and night, in the battle scenes and the sheets. Each unit reads as the same creature turning: nothing pops in or out between S, SE, E, NE and N at 1×. The team back and crest are on top in every facing.

- **Drain.** Better.
  - SE shows its face under the dome's lip, both sickles up, the abdomen dragging behind, and four legs splayed under a dome as wide as head-on.
  - NE shows the abdomen nearest and the sickles past the dome.
  - At 1× it reads as a turning beetle rather than a tilted profile. Its SE legs are busy at 4×.
- **Rimeling.** Better, modestly.
  - It is a low crouched body turned an eighth, with the head and scythes forward and the spines swept up behind.
  - At 1× it is close to 1a: at 16–20 px wide, a crawler's turn is mostly where the scythes point. The gain shows at 3× and 4×.
- **Hydrolisk.** Clearly better.
  - SE stands upright in its coil, the hood fanned full behind a face looking out ahead of it, with the scythes folded at the chest.
  - NE shows the hood's team back with the spines down the column.
  - It no longer leans.
- **Hild.** The biggest gain.
  - SE is a standing figure in three-quarter view: face and crown turned with her near pauldron forward, the far pauldron past her chest, and the wings fanned up behind. Her reversed-knee legs stand under her, with the tail trailing and both scythes swinging toward her heading.
  - NE shows her back, with the wings on it nearest and the crown turned off over her near shoulder.
  - Her NE is the least different from her N: from behind, a broad winged back is most of what shows. The crown, tail and near scythe carry the turn.

## Still open

- The other Rimeswarm units keep 1a's turned profile: the crawlers (Lurcher, Cold Maw, Glacialisk, Brineling) and the flyers, where it reads well, and the Hand.
- The Rimeling's SE stays close to the Brineling's (sil 0.330 against the 0.3 bar). A future change to either should watch that pair.
