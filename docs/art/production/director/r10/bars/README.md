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
