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
