# Round 10, item 6: a unit's bar hangs over its head, with its brackets

**The problem.** Field bars hung off the selection ring's box, at the unit's stature height measured from its feet
(`ui/fieldBars.ts` with `Looks.ring`). Two kinds of unit got it wrong:
- **Flyers:** their sprite is lifted 3 world units above the sim's height, so the bar sat under the body.
- **Titans:** stature counts the frame's padding, so the bar sat off their drawn top.

On every unit, the bar and round 9's brackets were placed by different rules, so they didn't read as one tag.

**The fix.**
- **One tag per unit** (`render/Looks.ts` `tag`, run each drawn frame). `Look.ring` is now the unit's tag. It sits
  on the row just over the body's drawn top, read from the sheet's cell, so it lands at the real top of:
  - a titan;
  - a lifted flyer;
  - a burrowed unit's mound (the current burrow cell while dug in, the idle frame otherwise).
- **Placement.** Over a beast's or titan's drawn middle, or a man's anchor (a spear held out shouldn't pull it
  aside). As wide as the ring's box or 0.3 of a big body's breadth, and at least 16 art pixels.
- **Brackets and bar share it.** The brackets hang off this tag. The bar is drawn centred on the brackets' top row,
  and capped to fit between their corners. Together they read as one tag over the head (⌜▬⌝).
- **Buildings are unchanged.**
- **One helper moved.** The sheet-cell box reader moved from `SelectMarks.ts` into `Looks.ts`. That is the only
  change in `SelectMarks.ts`; it now takes a column, for burrowed units.

## Stripes

A pair is two bars that touch or overlap (`tools/audit/select-read.mjs --stripes`, all selected and wounded).

| crowd | main | after |
|---|---|---|
| 48 at 1× | 26 of 48 touch (28 pairs) | 18 of 48 (22 pairs) |
| 24 at 1× | 8 (8 pairs) | 12 (12 pairs) |
| 48 at 3× / 4× | 0 | 0 |
| 24 at 3× / 4× | 0 | 4 (4 pairs) |

**Why:** the bars now follow drawn tops rather than one height per kind. So a beast's or a flyer's bar can now meet a
neighbour's.

**At 1×**, a crowd's bar is 8 px, fitted between its brackets (it was 10). Each reads as its own small tag
("▪▬▪"), and the 48 run together less than before. I didn't shrink them further, because narrower bars would
show less of each wound. I haven't tried narrower bars.

## Perf

- **`perf-scene --night --select`, main against this branch:** 52.6 against 52.7 fps, main-thread work 14.0 against
  14.2 ms. The load average was about 75, so these are noisy, but even.
- **`Looks.frame` timed alone**, 300 units: within noise (+0.01 ms).
- **Draws:** unchanged.

## Sheets (main left)

Each scene: 16 units (Empire line, the Great Tusker, the Galvanic Colossus, two flyers, burrowed Rimelings), every
unit wounded.

- `army-4x.png`, `army-3x.png`, `army-1x.png`: selected and unselected, by day and at night.
- `crowd-48.png`: 48 selected and wounded at 3× and 1×.

## Verdict by eye

- **Fixed:** the flyers' bars sat under the body; the Tusker's and Colossus's sat off their tag, beside or above
  their brackets. All now sit over the drawn top, between the brackets. A burrowed Rimeling's bar sits on its mound.
- **Infantry:** the bar moves down a pixel or two, onto the head. Unselected wounded men show the bar alone, at the
  same place.

## Open

- Two or three beast or flyer bars in a 24-unit clump at 3× now meet a neighbour's.

# Round 2: a big selection drops its brackets (SC2's big army)

**The rule** (`render/Looks.ts` `crowding`, decided each drawn frame from the selection's own tags, no unit count).
- A tag clashes when another tag's bar or bracket line comes within three screen pixels of its bar.
- The tags scale with the zoom, but the bar's height and that three-pixel gap don't. So a packed army clashes at 1×
  and stands clear at 3×.
- Crowded once more than a third of the tags clash; it stays crowded until under a quarter do, so a marching army
  doesn't flicker. A new zoom decides afresh.
- **Crowded:** no brackets. Each selected unit's bar is 6 art px, framed by a 1-px rim in the mark's own colour
  (`ui/fieldBars.ts`). An unselected wounded unit's bar keeps its ink rim, which tells the two apart.
- **Not crowded:** the bracket and bar tag stays exactly as before.

**Decisions** (the share of clashing tags, counted while tuning; `select-read.mjs --shot` prints the decision):

| scene | 1× | 2× | 3× | 4× |
|---|---|---|---|---|
| 48 clumped | 0.73 crowded | 0.44 crowded | 0.23 | 0.23 |
| 24 clumped | 0.46 crowded | 0.29 | 0.08 | 0.08 |
| 12 in ranks | 0.42 crowded | 0.42 crowded | 0.33 | 0 |
| 16 mixed army (titans, flyers, burrowed) | 0.50 crowded | 0.13 | 0 | 0 |

## Numbers (main → after)

**Stripes,** all selected and wounded:
- 48 at 1×: 18 → 5;
- 24 at 1×: 12 → 8;
- 3× and 4×: unchanged (4 / 0 / 4 / 0).

**Marked** (leave-one-out, field bars counted):

| scene | main | after |
|---|---|---|
| 48 at 1× | 48/48 | 48/48 |
| 24 at 1× | 24/24 | 24/24 |
| mixed crowd at 1× (every other selected, beside unselected wounded) | 23/24 | 24/24 |
| mixed at 3× | 24/24 | 24/24 |
| 48 at 3× | 48/48 | 48/48 |
| 12 at 4× | 12/12 | 12/12 |

At 1×, the marks' share of the crowd's box falls from about 14% to 10%.

## Perf

- **`perf-scene --night --select`** (600 selected at 3×, not crowded, so the full check runs), main (aece9fc) against
  this branch, mean of 2 runs: 58.3 against 58.9 fps, main-thread work 11.2 against 10.8 ms.
- **`Looks` alone:** 2.23 → 2.40 ms. The check sorts the tags by left edge and sweeps them, skips pairs further
  apart in depth than a bracket reaches, and stops once the answer is settled.
- **Draws:** unchanged (47–52 against 47–51).

## Sheets (main left)

- `crowd-48-1x-r2.png`: 48 at 1×, by day and at night.
- `crowd-24-1x-r2.png`: 24 at 1×.
- `mixed-r2.png`: every other unit selected, all wounded, at 1× (day and night) and 3×.
- `held-3x-4x-r2.png`: 48 at 3×, 12 at 4×, and the mixed army at 3×. These are unchanged.

## By eye

At 1×, the lattice of corners and bars becomes a field of small green-framed bars, one over each selected head.
In the mixed crowd, the selected heads carry a green frame and the unselected wounded carry an ink one; they read
apart at 2× and, less strongly, at 1×.
