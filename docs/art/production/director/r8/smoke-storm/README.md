# Round 8: smoke and the storm grade

Brief: a melee stays readable through smoke and under the storm. Before is main at 757a960, after is this change. All
captures are on the real GPU at 1920×1080, from `node tools/audit/battle-read.mjs` (staged scenes, numbers in its
`numbers.json`). Sheets: before on the left, after on the right.

## 1. Musket smoke (`volley.png`)

Company gunsmoke has its own particle layer, `Effects.powder`, drawn in a new `haze` look (`src/fx/Particles.ts`):

- a flat lens of 2×2 clumps at two strengths (26% and 42%), never solid;
- a short pop at the muzzle, then a low bank that rolls a little way down the line of fire, leans with the wind, spreads
  flat and breaks into rags;
- depth-tested, so the men standing in front of a bank stand clear of it;
- the frame's alpha (the screen grade's unit flag) is left alone, so a man behind the smoke keeps his own grade.

It replaced opaque billows that swelled and rose over the squad behind the guns. The staged scene is a late Company
line (three handgun squads, two Ribald gun teams, two Outriders and a Powder Cart) firing on a building for nine
seconds, sampled ten times a second. Each sample is drawn four times, with and without the smoke and with and without
the men, which gives how much of each pixel of a man shows through. "Hidden" means less than half of it shows. The
counts include the shots' pale streaks, which share the old smoke layer and were not changed.

| | day before | day after | night before | night after |
|---|---|---|---|---|
| men's pixels hidden, thickest frame | 14.9% | 7.8% | 15.7% | 9.8% |
| hidden, 90th percentile | 12.7% | 6.8% | 13.3% | 7.7% |
| hidden, mean while smoke is up | 8.2% | 3.4% | 8.0% | 3.9% |
| mean share of the men lost, thickest frame | 14.9% | 10.2% | 15.7% | 11.1% |
| smoke's area at its peak (art px) | 1916 | 2817 | 1934 | 2746 |

Peak cover is halved. The bank covers more ground than before (2.8k against 1.9k art pixels), so a volley still reads as a
line of smoke along the guns.

Verdict by eye: the men read through the bank at 3× and 1×, by day and at night, and the volley still shows as a grey
rag along the line. The opaque streaks of the shots are now the most solid thing over a firing squad. They belong to
the shots, not the smoke, and are left open.

## 2. The Company's cauldron steam (`cauldron.png`)

Building chimneys and the steam vents on buildings (the Cook Tent's cauldron, vats, the golem pit) now use the same
haze (`Effects.chimney(pos, steam)`, called from `render/Looks.ts`). Each is a thin rag that climbs, leans with the wind
and comes apart, steam paler than smoke. Before, steam was a near-white column of solid discs standing over the
camp's flag, and chimney smoke was a sprite mesh per puff. `Effects.steam` keeps its old look for its other callers:
the Council's hatch, Ashlar's sluice, vents and the rime mist.

Verdict by eye: it reads as steam off the stew, the flag shows through it, and the Crown and Horn halls' chimneys
look as before.

## 3. Storm and night-storm grade (`storm-3x.png`, `storm-1x.png`)

In `src/render/Renderer.ts`, the living (`unit = 1 − a`) now take only a faint cool cast in a ley storm, about 4%,
instead of half of it. The land still drains and bruises violet round them. The lightning flash lifts the living in
their own colour instead of adding lavender. A staged melee was held still and graded each way:

| | units' saturation | units' value | ground value | figure vs ground ΔE | edge ΔE | paint chroma |
|---|---|---|---|---|---|---|
| day, calm | 0.415 → 0.414 | 0.344 → 0.341 | 0.315 | 34.3 → 34.1 | 27.5 → 27.6 | 43.5 → 43.6 |
| day, storm | 0.311 → **0.399** | 0.309 → **0.333** | 0.259 | 33.3 → **38.5** | 19.9 → 21.0 | 43.5 → 44.0 |
| day, flash | 0.328 → 0.369 | 0.498 → 0.460 | 0.557 | 39.3 → **55.0** | 35.0 → 46.5 | 41.7 → 46.1 |
| day, storm, 1× | 0.309 → **0.395** | 0.310 → **0.332** | 0.240 | 33.6 → **38.7** | 19.8 → 21.0 | 43.5 → 44.0 |
| night, calm | 0.336 → 0.335 | 0.470 → 0.467 | 0.202 | 31.5 → 31.6 | 20.6 → 20.7 | 58.1 → 58.4 |
| night, storm | 0.316 → 0.324 | 0.426 → **0.455** | 0.185 | 31.4 → **35.1** | 18.7 → 21.8 | 58.1 → 59.0 |
| night, flash | 0.342 → 0.296 | 0.679 → 0.636 | 0.416 | 37.4 → **51.8** | 26.4 → 38.2 | 45.1 → 51.6 |
| night, storm, 1× | 0.316 → 0.324 | 0.425 → **0.453** | 0.170 | 31.5 → **35.2** | 18.7 → 21.7 | 58.1 → 59.0 |

`figure vs ground ΔE` is each body pixel (ink aside) against the mean ground within four pixels of it. A storm now holds
the units at their calm saturation and value (96% and 98% by day, where they fell to 75% and 90%). Their contrast
against the ground rises above calm (38.5 against 34.1), because the land darkens round them. In a flash the units
stand out darker than the lit ground, in their own colours. The night flash's saturation falls because the violet tint
it used to add is gone.

Calm day and calm night are unchanged, so teamcheck stays at 0. The day firelight (`fireK`) and the units' night lift
in `unitBatch.ts` are untouched.

Verdict by eye: under the storm by day the Crown blue, Company red, skin and horses keep their colour on bruised
ground, where before the whole fight went grey-violet. The night storm gains a step. The flash no longer turns the
armies lavender.

## 4. A 1-px dark outline round units: tried, not adopted

A trial added a dark 1-px outline outside every living land unit's silhouette in `unitBatch.ts`, measured in the same
frames as the storm melee:

| | figure vs ground ΔE | edge ΔE | units' value |
|---|---|---|---|
| day storm | 38.5 → 39.2 | 21.0 → 24.2 | 0.333 → 0.262 |
| night storm | 35.1 → 34.2 | 21.8 → 17.7 | 0.455 → 0.364 |
| night calm | 31.6 → 30.7 | 20.7 → 21.6 | 0.467 → 0.374 |

Figure against ground barely moved (+0.7 by day, −0.9 at night), and the edge contrast fell at night, where readability
is hardest. The sprites already carry an ink outline, so the trial doubled it: figures came out heavier and darker, a
crowd fused into dark lumps, and stray dashes from neighbouring cells showed over heads. It was reverted.

## Gates

- `npm run typecheck` and `npm test`: pass.
- `node tools/audit/teamcheck.mjs`: 156 sprites, 0 flagged.
- `npm run smoke`: passed.
- `node tools/perf-scene.mjs --night`, main against this, run twice in both orders: 52.5–53.7 fps against 51.5–54.6.
  Effects 0.47–0.49 against 0.44–0.58 ms, GPU 0.98–1.00 against 0.94–0.97 ms, draws 42–49 against 42–45. No measurable
  difference.
- No sim code was touched.
