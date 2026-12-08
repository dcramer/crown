# Round 13: the Hogvester's heap facing S

**What was wrong (main):** head-on, the sledge was drawn 7–10 rig units up, wholly behind the boar's back: a laden Hogvester driving home toward the camera read as a bare boar, its load gone. And the heap never changed with the load: every Hogvester, empty or full, wore a full heap in every facing.

**What changed:** head-on, the hopper trails behind with its board tucked behind the boar's back, one connected mass, the chains in the join; it is drawn in perspective (far end narrower and higher) and turned a few pixels off the line, so no level band lies over the head (the Company's brim, DISTINCTNESS). From behind, the same perspective and turn. Its mouth is seen from above, deeper than its board. The load shows in three steps in every facing (`render/Looks.ts` `unitVariant`, from `gnash.load / GNASH.hog.load`): empty (a dark mouth), part (a level bed of green crystal, under ¾), full (the heap standing out of it, ¾ and over; the default look elsewhere). Profile keeps its shape; from behind, the tail-board's mouth deepened to show the fill.

**Sheets** (main above or left, the branch below or right; team 1 in the frame sheets):
- `grid-4x.png`, `grid-1x.png`: in a real battle on the GPU, rows S, SE, E, N, columns empty, a third, two thirds, full; day and night.
- `frames-4x.png`, `frames-1x-shown-x3.png`: the frames, idle and two walk steps.
- `black-4x.png`: flat black, S, SE, E. Head-on it is now boar-then-load, one mass with a sloped top, no flat line.
- `drive.png`: six full Hogvesters driving toward the camera, 4× day and night, 1× below.

**Stature:** unchanged (the canvas and anchor are as before; `npm test -- stature` passes). teamcheck and `--cb` (horn): 0 flagged.
