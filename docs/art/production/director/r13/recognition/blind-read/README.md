# Blind read, baseline (main at e5897c02)

The before for Round 13's distinctness redesign.

**Method.** Three fresh readers, one per zoom, each read 120 crops. Each crop is 160×160 screen px at 1:1, with a 3× blow-up beside it, centred on one unit in a real fight. The sets cover the Vale and the Winterfold, by day and at night, with every people both blue and red. The crops come from `tools/audit/recog-crops.mjs`; the answer key stays outside the repo.
- For each crop the reader named the role (worker, melee, ranged, caster, cavalry, siege or hero) and the people, chosen from a one-line look description per people with no unit names. "Can't tell" was allowed.
- The readers are AI models, not players, and none had seen the game. Read the numbers as a before to compare against, not as a human recognition rate. With 120 crops per zoom, each number is good to about ±9 points.

| Zoom | Median unit height | Role right | Role "can't tell" | People right | Both right |
|---|---|---|---|---|---|
| 4× (the default at 1080p) | 104 px | 29% | 32% | 52% | 19% |
| 3× | 75 px | 32% | 20% | 59% | 27% |
| 2× | 50 px | 32% | 10% | 58% | 20% |

**Bars for the redesign** (the coordinator's): role ≥90% at 4× by day, and ≥80% at 3× and at night; people ≥95%.

**What the misses say** (all three zooms):
- **Zoom barely matters.** At 4× the reader says "can't tell" more; at 2× it guesses more and is wrong more. Size is not the problem.
- **Roles:**
  - Siege reads best (56–60%), then cavalry (50–57%).
  - Workers (7–14%), casters (13–27%) and heroes (0–14%) mostly fail. Workers and casters are called melee, and mounted heroes are called cavalry.
- **Peoples:**
  - **The Empire and the Company swap both ways.** At 2×, 12 of 24 Empire crops were called the Company; at 3×, 8 of 17 Company crops were called the Empire. They are one doll in two palettes.
  - **The Night Elms read as the Rimeswarm:** 7/18, 10/19 and 20/21 of their crops.
  - The Council's constructs read at 83–100%, and the Gnash at 68–92%.
- **Clutter.** Readers often name an explosion, a beam or an overlapping unit as what hid the centre one.

## The protocol now, and the bars it set (2026-12-04)

The early reads were noisy because readers differ: one says "can't tell" to half the crops, another to a tenth. Every read since has these four rules:
- **Mixed.** Each reader gets before and after crops shuffled together, and never sees the same unit twice.
- **Deterministic capture.** `recog-crops.mjs` pauses each scene at a fixed frame, so two builds crop the same units.
- **Hidden units left out.** A unit more than half covered by another unit or an effect is not a target, and the two builds leave out the union.
- **Paired test.** Changes are judged unit by unit.

**Calibration** (main 7192130f, by day; Council crops mixed with Empire pass-3 crops in the same readers' folders):

| | Council role | Empire role | Council people | Empire people |
|---|---|---|---|---|
| 4× (2 readers) | 14% ±7 | 54% ±12 | 42% ±10 | 34% ±11 |
| 3× (2 readers) | 24% ±8 | 56% ±12 | 89% ±6 | 62% ±11 |

- The protocol doesn't cap role near 50–60%: Empire siege read 100%, caster 86%.
- The Council fails role (its siege was called "ranged" 22 of 24) because every role is the same construct body with a different arm. It still reads best as a people.

**Bars from now on** (the coordinator, recorded with this table as the reason):
- **Role:** worker, caster, siege, cavalry and ranged ≥90% at 4× by day, ≥80% at 3× and at night. Heroes ≥90% read as hero, with the hero ring. Pack melee ≥75% at 4× by day.
- **People:** ≥85%, from readers who read the Council at ≥80% in the same mixed folder. A read where the Council falls below 80% counts as no measurement and is read again.

## The brief is frozen (2026-12-04)

A reader names a people by matching the crop against the brief's six lines, so the wording moves the people score
more than the art does. The same main build scored the Night Elms 23% in one read (the Empire's line then described
the white surcoat of a branch) and 1% in the next (the line described main's tabards); readers put any humanoid in
team cloth under whichever line names cloth. **Absolute people figures from reads before this date don't compare
with each other or with later ones**; each read's paired before → after stands, because both builds met the same lines.

From here every read uses the same six lines: the DISTINCTNESS.md identity lines, word for word, except the
Empire's, which describes what main draws until the Empire's pass lands (then its identity line). A people whose
pass lands changes its line only to its identity line, and the change is named in that read's record.

| | Line |
|---|---|
| A (Empire, main) | Men of one height in steel helms or hoods and team-coloured tabards: swordsmen with small shields, archers and longbowmen, brown-robed monks with a crook, knights on barded horses, trebuchets. |
| B (Gnash) | Broad, low and horned: hide and bronze and soot, a green-lit lamp or tube, and beasts carrying machines. |
| C (Night Elms) | Pale and slender, leaf hoods, leaning forward: bark and moss and ash with silver moonlight on an edge; walkers taller than men. |
| D (Rimeswarm) | The darkest thing on the field: low and many-legged, spines on the back, violet light out of a mouth. |
| E (Council) | A square stone block on bronze legs, no head, a sea-green slot. |
| F (Company) | A knot of short men in patched ochre, drab and madder, flat hat brims, weapons slanted across the chest, never one alone. |

The Company's and the Gnash's lines describe their targets, not yet what main draws; their reads will be low until
their passes land, and that is the point of measuring against the target.

## The landing gate and reader checks (2026-12-07)

A people's pass lands only on a paired read (before → after, the same frozen lines) that shows:
- **By day:** role at 4× no worse than main, and people no worse.
- **At night** (the coordinator, from 2026-12-07; the Company's coin1 read, night people 21 → 5% at 4×, p=.012, would have failed it): no significant regression (paired sign test, p<.05) in role or in people, at either zoom.
- Every read reports Company↔Gnash and Council↔Gnash confusions per unit, both ways where the targets allow.

**Readers.** Each reader is judged on the Council anchors in its own folder (≥80% people; a "?" is a miss):
- A reader under 80% whose misses are more than half "B" is the known Council↔Gnash overlap: the slot is flagged and read once more by a fresh reader. The read is reported with and without the flagged slot, and the verdict names which it rests on.
- An anchor-only pre-check (a folder of Council crops alone) was tried and dropped: with no other people to contrast, readers drift to "B" or "?" (21–31% at 4× on halves that score 78–79% in a full read).

**Buildings.** One crop per people × building × hour. A reader who sees a building at both hours answers it the same both times, so each hour of a building goes to a different reader. The baseline (main a21a49f7) is scored on each reader's first-seen copy: role 55% by day and 47% at night at 4×; people 86% and 90%.

## Counterbalanced readers and the stratified test (2026-12-07)

council1 showed the old mix tied the reader to the build: its half split kept one parity through each role × time stratum, so one reader saw all of main's night crops of a role and the other all of the branch's, and a reader's habit read as a build effect (4× night people 74 → 40% with one replacement reader, 49 → 50% with the other). From gnash2 and empire10 on (the coordinator):
- **Counterbalance** (`mix2.py`). In every cell (unit × zoom × day/night) the pairs split into two groups; form X reads group 1 from main and group 2 from the branch, form Y the reverse. Every reader sees main and branch crops within one of each other in every cell, and never both crops of a pair.
- **Six readers:** two per form at 4× (A, A2 on X; B, B2 on Y), one per form at 3× (C, D), each with 75 anchors.
- **The test is stratified by reader** (`cmh.py`): Cochran–Mantel–Haenszel over reader × unit × time strata, with the common odds ratio (>1: the branch reads better). Each reader's own main → branch rates are printed beside it, so a habit shows.
- **Readers:** the 80% anchor bar and one replacement per slot stand. If the replacement also misses, the slot is reported both ways, and the verdict rests on the valid readers.
- Reads under the old design (to council1) keep their verdicts and aren't re-read.

## The crop filter and the scrum stratum (2026-12-07)

Unit reads were scoring the scrum, not the art: in elms4, 67 of 150 notes at 4× said "tangle", "crowd" or "unreadable", in both builds. From this date `recog-crops.mjs` puts every unit target in one of two strata (key.json gives each crop's `stratum`, `cover` and `crowd`):
- **Clear:** under a third of the unit covered, and at most six other units' feet in its crop. Only clear crops gate a read, and `--count` sets how many there are.
- **Scrum:** a third to a half covered, or more than six others in the crop. `--scrum` sets how many (default a third of `--count`). They are read in the same folders and reported beside the clear results, but they never gate.
- Over half covered stays out. Both builds use the stricter class of the two, so before/after pairs stay matched.
- The capture now draws every frame itself, on its own clock, so the same seed gives the same key.json and the same crops.
