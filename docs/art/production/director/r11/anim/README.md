# Round 11: the three animation fixes

The audit is in `../audit/`. Before is main at 5a2ae0d9, and after is this branch. Both were shot on a dev server on the real GPU at 1920×1080. All three fixes are view only: `tools/determinism.mjs` passes every time, and so do the ban and the sim boundary.

## 1. The walk follows the body

**What changed.** In `src/pixel/sprites.ts`, the walk is no longer stepped by time (`max(4, 3.2·speed)` frames a second). Each body now has a stride, `walkStride`, measured once from its side-on walk frames. It is twice the swing of the feet, plus a fifth so the step reads as planted. A body with no feet to plant (a robe, a slither, a hover) gets a stride of 0.75 × its drawn height.

Each stride is held between full pace ÷ 2.5 and full pace, so a walker steps 1 to 2.5 cycles a second. The frame advances by the unit's drawn drift (where the sprite was last drawn, smoothed as a vector, so a jostle back and forth cancels out) divided by its stride. At run time the walk is capped at 12 frames a second. Flyers keep their own 6 fps.

When the drift drops under 0.3 of full pace (0.15 once walking), the unit holds its step for 0.35 s and then stands at rest. That covers a unit shoved in a crowd or pushing into a wall. Nothing is allocated per frame.

**The numbers** (`tools/audit/anim-strips.mjs`; slide here is the stride the feet draw ÷ the ground covered, and a planted foot is 1):

| | before | after |
| --- | --- | --- |
| Empire and Company line (worker, melee, ranged, sapper) | slide 1.2–1.4, 5.5–6.1 steps/s | 0.83, 3.3–4.2 steps/s |
| Council line (melee, ranged, caster, Councillor) | 1.8 (they overran the ground), 4–5.5 steps/s | 0.83–0.93, 1.9–2.5 steps/s |
| Hild | 2.6, 5.1 steps/s | 1.05, 2.1 steps/s |
| Lion Knight, Captain | 1.6, 8 steps/s | 0.83, 4.2 steps/s |
| Horses (Empire, Company, Council) | 1.2, 7.4–9.5 steps/s (Company horse at 19 fps) | 0.77, 4.8–6 steps/s (9.6–12 fps) |
| Robed and legless (Monk, Shaman, Old Tusk, Elms ranged and caster, swarm worker, caster and siege, Wearer) | 4.9–5.5 steps/s | 2.1–3.7 steps/s, by body |

- In all, 27 of 47 bodies with feet are within 0.8–1.25. Nine more sit at 0.75–0.77: the horses, held at the cap, and the bodies whose feet swing 8 px.
- **What remains out of band:** the bodies whose drawn legs are short for their speed. These are the Gnash worker, melee and cavalry, the Elms melee, Warden and riders, and the Ribald (feet swing 6–8 px against 27–44 px/s). To plant they would need 7–9 steps a second, so they step at the cap and slide (0.52–0.68).
- The swarm's melee and sapper sit at 0.4. On the swarm's creep they run at 44 px/s, and the 12 fps cap holds them.
- The Council siege is at 1.30: it rolls slowly, on a long tread.
- For these, the fix is art (a longer stride painted). I chose a calm army over planted feet.

**Crowd** (`tools/audit/walk-seq.mjs`): thirty of the line sent to one point, counted from 6 to 10 s while they press in and jostle.

| people | frame changes a unit a second, before → after | drawn walking (sim moving) |
| --- | --- | --- |
| crown | 7.2 → 3.7 | 91% → 69% |
| horn | 7.4 → 4.2 | 89% → 59% |
| wild | 7.2 → 3.8 | 91% → 40% |
| well | 7.0 → 2.9 | 93% → 63% |
| coin | 7.4 → 3.7 | 89% → 59% |
| rime | 8.9 → 4.7 | 87% → 74% |

An idle unit's breathing alone changes its frame about 2.2 times a second.

**Perf** (`perf-scene --night`, 600 units on screen, main build against this one, run in both orders): 58.8–59.6 fps against 58.8–59.0, at most 50 draws. Looks went from 2.07–2.16 ms to 2.34–2.42 ms a frame, about 0.25 ms more for 740 units.

**Sheets.** `<people>-walk.png` shows each unit marching east with the camera held still, a fifteenth of a second a frame, before on the left and after on the right.

**By eye.** The army reads calmer. The Council's big boots now take long, slow steps instead of paddling. Infantry step at a march rather than a scurry. The Monk's robe sways instead of buzzing, and horses canter rather than flicker.

## 2. Deaths read

**What changed** (all view side):

- **The fall.** A soldier now goes from struck to lying in `DEATH_FALL` = 0.8 s, timed on the view's own clock (`src/pixel/sprites.ts`); before, it was the sim's `anim.dead`, flat in 0.4 s. Titans keep their own slower fall, a frame every 0.5 s. The darkening starts once the body lies, at 1.0 s (it used to start at 0.6 s), and the team base still goes the moment a unit dies. A corpse still darkens and crumbles in steps and never fades by alpha.
- **A middle pose for every death.** I added `topple` (`src/pixel/mw.ts`), which turns a frame about its feet, samples each pixel nine times and keeps the colour most samples land on, so the turned figure doesn't fray. The death's middle frame, which used to be the lying body a second time, is now the body going over:
  - figures (Empire and Company dolls, the Gnash and Elms rig, the Defroster, the Council worker): the kneeling or reeling pose tipped 45° the way they will lie;
  - horses (Empire and Company riders, Lion Knight, Captain): the mount buckled and pitched 14° nose down, going onto its forelegs with the rider thrown over its neck;
  - the Trebuchet: its frame racked over as the axle goes;
  - the two scout flyers (falcon, balloon): the flyer tipped as it goes down.
- **Gnash and Elms corpses** were the walk pose laid on its side. They now lie slumped: the legs folded to half their length under the hips, knees forward (`slump` in `src/pixel/elms/rig.ts`).

**The numbers** (`anim-strips.mjs`):
- Every unit has 3 death poses, up from 37 of 73 (36 had 2).
- The fall takes 0.8 s for soldiers (was 0.4 s) and 1.0 s for titans (unchanged).
- The Gnash and Elms corpses are no closer to each other than before. The nearest pair overall is still the Company's two guns, at 0.152, unchanged.

**Timings against the sim.**

| Event | Time from death |
| --- | --- |
| Fall finished | 0.8 s |
| Body starts to darken | 1.0 s |
| Body fully dark | 3.5 s |
| Sim drops the unit (`corpseT`) | 5.5 s |
| View leaves the body lying | about 20 s more, then 2 s crumbling to bones |

- Nothing in the sim takes a body before 5.5 s; no rule consumes or raises corpses.
- A unit that leaves without dying (polymorph, a druid's shift, the swarm's morphs, the Whisp's burst, tribute) never plays a death.
- The Colossus's claw lift is 1.6 s. The body is lying by 0.8 s, so it is down before it is flung at 1.2 s.

**Perf.** `perf-scene --night` runs a 600-unit fight with deaths throughout: main 58.4 fps against 58.7 here, with at most 47 draws on both. The fallen are instances in the unit batch, so mass deaths add no draws.

**Sheets.** `<people>-fall.png` shows each unit standing and then its three death frames, head-on and side-on, at 3×, before on the left and after on the right.

**By eye.** Each loss now goes over rather than blinking to the ground: a stagger, a body going over, then a body lying. At 1× the middle frame reads as the figure toppling, and the 0.8 s fall is long enough to catch in a crowd. The slumped Gnash and Elms dead no longer lie mid-stride. Horse corpses are still the same side-on heap in every facing; that needs a painted heap per facing and is still open.

## 3. Strikes land on the contact frame

**What changed.** The Gnash and Elms painters draw an attack in four steps: windup (0), strike (1), follow-through (2) and recover (3). The rig played them as [0, 1, 2, 1], and the blow lands at the start of the third frame (`entities/Unit.ts`, half the swing). So the strike showed a frame early and again a frame late, and every rocket, staff slam and flare flashed twice a shot.

- The rig's default order is now `STRIKE = [0, 0, 1, 2]`: the windup held, the strike on the frame the blow lands, then the follow-through (`src/pixel/elms/rig.ts`). The Gnash flyers use it too (`gnash/air.ts`).
- The Gaunt throws [3, 0, 1, 2]: arm at rest, the boulder hefted, flung as the blow lands, followed through. With the heft held two frames, its head-on throw had two poses, under the role check's three.
- The Hippogriff and the Owl had no windup painted (their step 0 was the pose at rest), so I gave them one: the head drawn back and up before the stoop (`elms/beasts.ts`).
- The Whisp swelled again after its flare. It now draws in again instead ([0, 1, 2, 0], `whisp.ts`).

**The numbers** (`anim-strips.mjs`; `anim-table-before.txt` and `anim-table-after.txt`):
- Units whose last attack frame repeats the second: 21 of the 22 Gnash and Elms units → 0.
- The painted strike now falls on the gold tick (frame 2) for all 21: one flash a shot for the Rocket men, the Shaman's staff, the Porca's gun and the Bladder's flare.
- The role check is still 0 flagged and `tests/art.test.ts` passes.

**Sheets.**
- `horn-anim-after.png` and `wild-anim-after.png`: compare them with `../audit/horn-anim.png` and `../audit/wild-anim.png`.
- In the attack columns, the gold tick now sits on the strike: the rocket's flash, the staff's slam, the talons thrown forward.

**By eye.** The rocket men fire once a shot, and the shot leaves the tube on the flash. Gnash and Elms blows now wind up, land and follow through instead of flickering, and the fire rate reads at its true pace.

## The fight, before and after

`<people>-fight-before.png` and `<people>-fight-after.png` are `roster-fight.mjs` and `roster-sheet.py` run on main and on this branch with all three fixes:
- every people's roster against another's, by day and at night;
- the armies drawn up at 3×, contact and the melee at 3×, and the melee at 1× as shot and enlarged 3×.

`<people>-seq-after.png` is the day melee at 3× in sequence. The sequence before is `../audit/<people>-seq.png`.

`roster-fight` writes `-seq-NN` and `roster-sheet` reads `-seq-day-NN`, so I renamed the shots between the two.

**Perf, all three** (`perf-scene --night`, main against this branch): 58.9 against 59.1 fps, 46 against 52 draws at most (well under 400), GPU 0.97 against 0.95 ms. Looks took 2.15 ms on main and 2.36 ms here: the walk's per-frame drift.

**By eye, all three in the fight sheets.** The armies march calmly and the Council lumbers. Losses read as falls: a body goes over, then lies dark. The blows and shots land on their flash. At 1× the fallen still drop out of the fight. They darken from one second, and the team base goes the moment they die.

**Still open.**
- Short-legged bodies still slide at the cadence cap: the Gnash foot, the Elms melee, Warden and riders, the Ribald, and the swarm's melee and sapper. They need a longer stride painted.
- Horse corpses are one side-on heap in every facing.
- The Empire's dolls and the Council worker still play [0, 1, 2, 1]: the second frame comes back after the blow, as a second draw. The blow itself lands on its tick, and these were outside this brief's 21.
- The Shaman and the Council sapper have one walk pose and still glide.

## Tables

In `anim-table-*.txt`, `slide` is the audit's own ratio, ground covered ÷ stride drawn: 1.2 there is 0.83 in this README's terms.
