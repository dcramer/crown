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
