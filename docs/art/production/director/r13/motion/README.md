# Round 13: walk and idle cycles

Every land unit of the six peoples, swept at 1× from its frames and in game at 3× (`sweep-main.txt`, `sweep-branch.txt`, `facing.txt`). Slide is the ground the view walks a body per cycle (`walkStride`) ÷ the ground its planted feet cover in the side-on walk: 1.0 is planted, and the r11 design is 1.2. The spread method measures it: half the change in foot-line width, frame to frame. Strips: `walk-dolls.png`, `walk-mounts.png` and `facing-melee.png` are in game at 3×, main above and the branch below. `foot-plant.png` lays frames 0–4 on a ground line with the planted toes ticked.

| # | Unit | Fault | Seen | Fix | Status |
|---|---|---|---|---|---|
| 1 | Empire and Company line and workers, Council worker, gun crews, Lairbreaker (every doll on foot) | Side legs ran stand, stride, stand, passing. No foot moved for half the cycle, so the body skated (slide 2.4). | high | `doll.ts`: stand, stride, passing, stride. The hand swing moves to the repeated pose, so all four poses stay distinct. | fixed, 1.2 |
| 2 | Empire archer, Longbow, Age-3 swordsman (lean dolls) | Same fault (slide 2.06–2.13). | high | Same fix. | fixed, 1.2–1.33 |
| 3 | Every trotting mount (horse, charger, boar, pony, mule, elk, cat, warg) | The passing pose lifted both far legs, so the near hind slid forward on the ground for half the cycle. | med | Lift the pair the stride left behind (near hind and far fore): a true trot. | fixed |
| 4 | Units faster or slower than their base key (Rimeswarm melee and sapper 42–44 px/s against 27–29, Company horse 46 against 39, Council wrought 20 against 27) | The walk was paced and clamped at the base key's speed. | med | `walkStride` and the drift threshold read `unitDef(people, key)`. The stance is the narrowest pose the cycle returns to, not one passing frame with a leg lifted. | fixed |
| 5 | Melee lines, all peoples (Rimeswarm worst) | The facing flipped back and forth while squaring up: 0.03–0.25 flips back a unit-second. | med | View hysteresis: the drawn facing holds until the heading is 0.2 rad past its edge. O(1), no allocation. | fixed, 0–0.04 |
| 6 | Gnash worker, line and boar | The legs swing ±2 px and step at the cadence cap. The worker's swing reads under 6 px, so it is paced as a robe (slide about 1.8). | med | Art: a longer stride in `gnash/folk.ts` (reach), and a longer boar gait. | open |
| 7 | Rimeswarm melee and sapper | Tiny legs at 42–44 px/s slide at 2.5 cycles a second. | med | Art (longer legs), or accept the r11 calm-over-planted trade. | open |
| 8 | Company pony (1.8), Captain (1.5), Council wrought melee and ranged (1.45–1.7) | Short drawn stride for the pace. | low | Art: longer strides. | open |
| 9 | Robed and legless (casters, Old Tusk, Wearer) | They glide. | low | By design (a stride by height). | — |
| 10 | Idle | None of the peoples' units is frozen: every one breathes over 4 frames, with 2 or more poses in each facing. The Company camp cart is still by design. | — | — | clean |
| 11 | Pedlar (neutral) | North idle frozen, and a walk frame repeated facing north. The camp cart repeats a walk frame facing north too. | low | Art. | open |
| 12 | Variants (Age kits, haul, Company men, sledges) | None has fewer walk or idle frames than its base. | — | — | clean |
| 13 | Facing west | The west is the east mirrored, so the weapon changes hand. Team colour does not jump. | low | By design (WC2's way). | — |

Faces where it fights: the drawn facing is off the target by a mean of 10.7–13.7° on main and 13.2–15.0° here while attacking (`facing.txt`, aimDeg). The hold costs about 2–3°, and the facing stays within one sector. Nothing here needs the sim. The open items are art.

Perf: `perf-scene --night`, production builds, 7 runs each in both orders. Branch 57.3 fps and 12.0 ms work; main 57.5 fps and 11.8 ms. Looks 2.75–2.86 ms against 2.79–2.95 ms. The gap is in the sim step, which this pass doesn't touch. Draws at most 53 against 52 (effects drive the most). Stature: unchanged (`npm test` passes and no top moved).
