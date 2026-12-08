# Round 13 motion, round 3: the Company's gun teams

Round 11 left the short-legged walkers sliding. Re-swept on main (d8e81093, `r13/wi/sweep.mjs`, the spread method), the Elms melee (1.0), the Warden (1.03) and the Ribald gunners on foot (1.2) are planted now; the Gnash line and worker were paced by their drawn feet in round 2 (the shield and the sack hide their spread); the swarm's skitter is accepted. Left: the two gun teams paddled, their feet covering more ground than they travelled. Behind the gun, the foot rows read a 6 px swing for a 12 px planted step, so `walkStride` fell to the cadence cap.

`sprites.ts` `GROUND`: the gun teams take their crew's 12 px planted step, as the Gnash worker and the Hogvester do.

| unit | stride | slide | steps/s | planted-foot drift px/frame |
|---|---|---|---|---|
| Powder Cart | 9.57 → 14.4 | 0.68 → 1.03 | 2.5 → 1.66 | 1.11 → 0.5 |
| Powder Cart, gun1 | 9.6 → 14.4 | 0.8 → 1.2 | 2.49 → 1.66 | 0.6 → 0.6 |
| Ribald gun team | 8.83 → 14.4 | 0.74 → 1.2 | 2.5 → 1.53 | 0.79 → 0.6 |

Nothing else changed (3 of 100 walk variants). `gun-teams-walk-3x.png`: eight frames at 15 fps of sim, main above, the branch below.
