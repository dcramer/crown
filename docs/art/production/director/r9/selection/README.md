# Round 9: a selected army reads as selected

**The problem.** The selection mark is SC2's ground ellipse, drawn under the sprites. In a packed army the bodies of the
men in front cover it, so in the review's 12-unit selection (`49_squad_selected.png`) most units showed no mark. The
thin bars over their heads were the only cue, and at night they were dark green on dark ground.

**The fix (`src/render/SelectMarks.ts`, `src/render/Looks.ts`).**
- A selected unit now also wears **brackets**: the top two corners of its box, in the mark's colour with an ink rim,
  drawn over every body. This takes the principle of WC2's boxes, but only the corners show. The ring at the feet is
  unchanged.
- **One instanced batch** for every unit's brackets. That is one more draw while anything is selected, whatever the
  count.
- **Where they sit:**
  - **Height:** just over the top of the body as drawn. Each sheet's idle frame is read once per facing, so a titan
    or a lifted flyer gets brackets at its own top, not at a man's height.
  - **Width:** as wide as the bar between them (the ring's box), or 0.3 of a big body's drawn breadth.
- **Arm length:**
  - 3 art pixels for a squad;
  - 2 pixels in a crowd of more than 24, as the bars go thin there;
  - 2 pixels longer on a titan;
  - at 1×, lines 2 pixels wide and arms 3 long.
- **Colours:** the ring's own. Own units are green, allies teal, foes red (an enemy you select shows red brackets),
  and neutral units gold. The view's `e.selected` decides, never the sim. A hover still shows only the name and bar.
  The blink on a right-clicked target and the order rings are unchanged.
- Buildings keep the ring alone.

## Measure (`tools/audit/select-read.mjs`, real GPU, 1080p)

A packed crowd of N of your own units is sent to one spot (the Empire's line; from 24 up it includes a flyer and a
Great Tusker). The tool draws each unit's mark alone and compares the frame with one where nothing is selected.

- A pixel counts as a **mark pixel** when it moved by more than 60 (|dR|+|dG|+|dB|).
- A unit counts as **marked** when at least k = 12 art pixels of its mark show (108 screen px at 3×, 192 at 4×). Twelve
  pixels is one whole bracket corner with its ink, or an arc of the ring about 6 pixels long with its rims. A smaller
  fleck between bodies is the size of a buckle or a glint, and the eye doesn't take it for a mark or tie it to one man.
- **Loud** is the share of pixels that all the marks together change, across the screen and across the crowd's box.

| scene | marked, main | marked, after | screen, main → after | crowd box, main → after |
|---|---|---|---|---|
| 12, 3× | 8/12 | 12/12 | 0.20% → 0.33% | 6.4% → 11.3% |
| 12, 4× | 8/12 | 12/12 | 0.35% → 0.58% | 6.3% → 11.5% |
| 24, 3× | 15/24 | 24/24 | 0.37% → 0.65% | 6.4% → 11.8% |
| 24, 4× | 15/24 | 24/24 | 0.65% → 1.15% | 6.2% → 12.0% |
| 48, 3× | 25/48 | 48/48 | 0.49% → 0.81% | 5.3% → 8.7% |
| 48, 4× | 26/48 | 48/48 | 0.87% → 1.45% | 5.2% → 8.9% |
| 48, 4×, night | 24/48 | 48/48 | 0.86% → 1.54% | 5.1% → 9.5% |
| 24, 3×, snow (Winterfold) | 14/24 | 24/24 | 0.37% → 0.64% | 5.7% → 10.6% |
| 24, 3×, sand (Cinderwaste) | 15/24 | 24/24 | 0.34% → 0.61% | 5.8% → 11.0% |
| 12 in a fight, 3× | 11/12 | 12/12 | 0.20% → 0.34% | 6.6% → 11.8% |
| 12 in a fight, 4× | 11/12 | 11/11 | 0.41% → 0.58% | 7.1% → 10.6% |

**Mark pixels per unit.**
- **Main:** in a packed 48, the median unit shows 12 art pixels of its ring and the least-marked shows none.
- **After:** the median is 40 and the minimum 19.

**Loudness.**
- Across the crowd's box, the marks' share goes from about 6% to about 11% (9% for a crowd of more than 24, with the
  short arms).
- Across the whole screen it stays under 1.6% even with 48 selected at 4×.

**Perf** (`tools/perf-scene.mjs --night`, main against this branch, 2 runs each, load average about 40):
- **Nothing selected:** 59.5 against 59.5 fps, main-thread work 9.2 against 9.5 ms.
- **`--select`** (new flag: side 0's whole army of about 300 selected): 59.5 against 58.5 fps. The scene's own
  sim-step time moved by the same 10% between the builds, and the sim is unchanged, so that difference is the machine's
  load.
- **Isolated timing** of `Looks.frame` with 300 selected: +0.03 ms a frame.
- **Draws:** one more while anything is selected.

## Sheets (main left, after right)

- `squad-fight.png`: 12 in a fight against a Horn block, at 4× by day and by night, 3× and 1×.
- `box-drag.png`: mid-drag (unchanged: Input's own preview) and just after the release, at 4×.
- `army-48.png`: 48 at 4×, 3× and 1×, by day and by night.
- `big-and-ground.png`: the Galvanic Colossus, the Great Tusker and two flyers at 3× by day and at 4× by night, then
  12 in a fight on snow and on sand.

## Verdict by eye

- **Squads (12) at 3× and 4×:** every man in the block shows his corners over his head. The bar sits between them and
  the two read as one tag ("⌜▬⌝"), so you can tell who is selected at a glance, by day and by night, on grass, snow and
  sand.
- **Titans:** the corners frame the Colossus's and the Tusker's top. They are small on that breadth, but clearly
  corners.
- **48 at 3×:** a fine green speckle over every head. It says "all of these" without a ring lattice, but it is busier
  than main.
- **At 1×:** specks, about what the ring gave.

## Open

- **The bars over a titan or a lifted flyer** hang at the stature height (`ui/fieldBars.ts`, the HUD's), so they sit
  mid-body under these brackets. The HUD owner could hang them off the drawn top instead.
- **A burrowed unit's brackets** stand at its upright height, because the box is read from the idle frame.
