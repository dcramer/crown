# Round 9: the Empire's red mass

`before-after.png`: main 181bdde on the left, this change on the right. A packed Empire army of 30 (Militia, Archers, Villeins, Sappers and Monks) against the Gnash, shot with `tools/audit/crowd.mjs` on the real GPU at 4×, 3× and 1×, by day and at night, then the clash at 1×. Below them, each foot look's five idle facings in seat 1, graded, at 6×.

## What changed (`src/pixel/empireUnits.ts`, the Sapper in `dollUnits.ts`, `DYE` in `doll.ts`)

- **The dye.** Every man's team paint now uses `DYE`, the team ramp's darker steps with its highlight left out, so it is never the lightest thing on him. The Villein and the Archer's hose use `DYE_SOFT`, a step lighter in the shade: on linen or low on dark hose the darkest step sank into the cloth at night (teamcheck ΔE 16 on the teal seat). Riders and Dame Isolde take `DYE` too; the Trebuchet keeps the full ramp.
- **Villein.** Linen smock and sleeves (was a dyed smock); a dyed apron 6 px wide down the front; the hat's dyed crown; the basket's cloth hangs three rows, so he carries a 3×3 from behind.
- **Militia.** Leather cap over an undyed quilted coif (was a dyed hood); quilted gambeson with a 4 px tabard strip, front and back, over the belt; a dyed band on each sleeve; a dyed pale on his round shield, through the boss.
- **Man-at-Arms.** Mail sleeves and a 4 px tabard strip over the hauberk (was a broad tabard with dyed sleeves); his heater shield is a dyed pale on steel under a gilt chief (was all team).
- **Long Swordsman.** Mail chausses under the surcoat (its skirts were dyed to the shin).
- **Longer Swordsman.** The cloak is dark wool with a dyed pale down the back and a dyed lining (it was all team).
- **Archer.** Felt cap with a dyed band (was dyed whole), buff jack with a 4 px strip, dyed hose: his colour sits low. Castle: buff brigandine faced with a velvet strip, hose undyed. Imperious: the surcoat a panel between mail.
- **Crossbowman.** Tabard strip on his jack; the pavise is bare boards with a dyed pale round its gilt cross (was painted edge to edge).
- **Longbowman.** Dyed hood and cape, quilted coat to the knee (its skirts were dyed).
- **Monk, Sapper, riders.** Same cut, `DYE`.

## Numbers

`crowd.mjs --f crown --e horn` (seat 1, the packed army laid head-on, in profile and from behind):

| | before | after |
|---|---|---|
| team share of the crowd's pixels | 21% | 13% |
| of its lit pixels | 30% | 17% |
| front / side / back, share | 21 / 18 / 25% | 14 / 10 / 14% |
| front / side / back, of lit | 30 / 25 / 36% | 18 / 13 / 21% |
| team paint in a mass shared by two or more men | 16% | 3% |
| per unit: melee, ranged, worker, sapper, caster | 17, 22, 15, 13, 12% | 11, 15, 12, 13, 12% |

Night gives the same numbers (the measure reads the sprites).

Teamcheck, each unit's worst seat by day and night (share · 3×3 facings · ΔE day/night):

| unit | before | after |
|---|---|---|
| Villein | 11.6% · 38% · 41/40 | 10.7% · 50% · 36/32 |
| Militia | 16.3% · 62% · 33/35 | 11.2% · 50% · 33/32 |
| Archer | 17.6% · 75% · 38/38 | 14.0% · 25% · 40/34 |
| Longbowman | 14.7% · 25% · 34/32 | 12.0% · 25% · 25/26 |
| Monk | 11.9% | 12.3% |
| Sapper | 12.1% | 12.6% |
| Scout Cavalry | 11.0% | 12.0% |
| Dame Isolde | 22.6% | 23.4% |

Later Ages (seat 1, not in teamcheck): Man-at-Arms 21 → 15%, Long Swordsman 16 → 10%, Longer Swordsman 22 → 11%, Archer (Castle) 17 → 12%, Archer (Imperious) 21 → 17%, Crossbowman 22 → 13% (from behind 41 → 22%).

- **Teamcheck:** 0 flagged before and after.
- **Rolecheck `--f crown`:** 146 unit pairs, 0 flagged; `tests/art.test.ts` passes. No new PASSED_BY_EYE entries.

The lit share did not reach the 8–10% the brief aimed at. Each man has to keep 10% of his pixels in the side's colour for teamcheck, and in the packed crowd that colour sits on the faces of men you can see. The dye's darkest step is already as dark as the night ΔE allows (the teal seat fell to 16 on the Villein when the dye went darker). What moved was where the colour sits and how bright it is: shared red masses fell from 16% to 3%, and the colour is now darker than the quilt, buff, mail and linen around it.

## Verdict by eye

- **4× and 3×, day.** The army reads as men: tan coifs and faces, buff jacks, quilt and mail, with red as strips, bands, shield pales and the Archers' hose. Before, each man was a red coat from hood to hem.
- **4×, night.** The night grade keeps team paint bright, so red still leads. Each man is still a pale head over a dark body with a red strip, not a red block.
- **1×.** The army reads as red-flecked men, not one red field. A Villein seen from behind is the largest red patch (his basket cloth).
- **Clash at 1×.** The seats still part at a glance: red-flecked tan against the Gnash's blue, by day and at night.
