# Identity checks: `horn`

Measured at 1× from `public/gen/horn/` by `tools/gen-art/identity.mjs`; targets from IDENTITY.md.

## Units on the ladder

Height is the taller of the south and side-on idle, measured on the body: a held weapon above the head (a bow's stave, a lance) is reach, shown apart; length and mass (pixels at 1×) side-on. Pass: height (and, off foot, length) inside its step's band (every people's rows of that step on the ladder, a tenth either side; heroes stand apart), and no outweighing a higher step. The sheet's own H × L is guidance, not a gate.

| Unit | Look | Step | Target H × L | Measured H × L | Mass | Result |
|---|---|---|---|---|---|---|
| Borrowed Dead | `borrowed` | S | 16 × 13 | 17.5 × 8.5 | 87 | pass |
| Blackened Hand | `caster` | S | 19 × 11 | 22 × 9.5 | 136 | pass |
| Drudge | `worker` | S | 16 × 14 | 18 × 15.5 | 158 | pass |
| Sabotusk | `sapper` | S | 15 × 15 | 19.5 × 16.5 | 163 | pass |
| Conscript | `melee` | S | 16 × 16 | 16.5 × 10.5 | 126 | pass |
| Rocket Shoulder | `ranged` | S | 16 × 22 | 17 × 24 (reach 18) | 211 | pass |
| Recon Bladder | `scout` | M | 22 × 28 | 21.5 × 24.5 (reach 22.5) | 271 | pass |
| Porca | `air` | M | 22 × 30 | 24 × 32 | 423 | pass |
| Tusk Rider | `cavalry` | M | 24 × 30 | 20.5 × 28.5 (reach 22.5) | 268 | pass |
| Flame Tankard | `tankard` | L | 26 × 38 | 23 × 38.5 | 509 | pass |
| Hogvester | `hogvester` | L | 26 × 40 | 29 × 47 | 746 | pass |
| Hogtillery | `siege` | L | 30 × 44 | 31 × 39.5 (reach 34.5) | 590 | pass |
| Mobile Construction Yak | `camp` | L | 32 × 44 | 32.5 × 34.5 | 671 | pass |
| Mammoth Tusker | `tusker` | XL | 56 × 66 | 57 × 64.5 (reach 58) | 1929 | pass |
| The Prophet Ruk | `oldtusk` | H | 25 × 20 | 24.5 × 18 (reach 26.5) | 260 | pass |

## Buildings

Pass: width within 10% (3 px) of the sheet's, height within 12%.

| Building | Archetype | Target W × H | Measured W × H | Result |
|---|---|---|---|---|
| Construction Yurt | seat | 64 × 60 | 61.5 × 54.25 | pass |
| Raven Tower | seat, tier 2 (the radar) | 64 × 84 | 61 × 77 | pass |
| Temple of Gnash | seat, tier 3 | 64 × 92 | 62 × 88.75 | pass |
| Power Drum | supply (the power plant) | 32 × 22 | 26.75 × 22 | **fail**: width 26.75 (32) |
| Bitter Blossom | drop-off (the crystal bloom on a vein) | 48 × 30 | 48 × 30.5 | pass |
| Bitterium Refinery | drop-off (the refinery) | 48 × 36 | 48 × 36.75 | pass |
| Spirit Well | drop-off (aether) | 32 × 30 | 30 × 30.5 | pass |
| Hand of Gnash | production (Conscripts, Rocket Shoulders, Tusk Riders, Hogtillery) | 48 × 46 | 48 × 45.5 | pass |
| Boar Pens | production (Flame Tankard, Mammoth Tusker; opens the Altar) | 48 × 40 | 48 × 36.5 | pass |
| Alchemist Den | production (Sabotusk, Recon Bladder) | 48 × 44 | 48 × 44 | pass |
| Hellipad | production (Porca) | 48 × 40 | 44.75 × 41 | pass |
| Bloodforge | tech (smith) | 48 × 46 | 48 × 46 | pass |
| Rocket Pit | tech (range research) | 48 × 42 | 48 × 41.75 | pass |
| Shrine of the Hand | tech (caster) | 48 × 44 | 48 × 44 | pass |
| Altar of Blood | tech (holy: swears the Stealth Boar) | 48 × 46 | 48 × 46 | pass |
| Lookout | defence (the detector) | 32 × 64 | 32 × 58.25 | pass |
| Obelisk of Night | defence (the long-charge beam) | 32 × 76 | 32 × 72.5 | pass |
| Tusla Coil | defence | 32 × 68 | 32 × 72 | pass |

## Silhouettes

Idle filled black, aligned at the feet and the figure's middle; intersection over union, the worse of facing south and side-on. A squad's other men aren't compared with its first.

**Units over 70%:** 1. Closest pairs:

| A | B | Overlap | Facing |
|---|---|---|---|
| Flame Tankard | The Prophet Ruk | 72% | south |
| Drudge | Sabotusk | 69% | south |
| Hogtillery | Mobile Construction Yak | 66% | south |
| Hogvester | Mobile Construction Yak | 65% | south |
| Recon Bladder | Porca | 63% | south |

**Buildings over 70%:** 30. Closest pairs:

| A | B | Overlap | |
|---|---|---|---|
| Obelisk of Night | Tusla Coil | 83% |  |
| Construction Yurt | Raven Tower | 83% |  |
| Shrine of the Hand | Altar of Blood | 82% |  |
| Bloodforge | Shrine of the Hand | 82% |  |
| Bloodforge | Altar of Blood | 82% |  |
| Hand of Gnash | Shrine of the Hand | 81% |  |
| Hand of Gnash | Altar of Blood | 80% |  |
| Hand of Gnash | Alchemist Den | 80% |  |
| Hand of Gnash | Bloodforge | 80% |  |
| Rocket Pit | Shrine of the Hand | 78% |  |
| Rocket Pit | Altar of Blood | 77% |  |
| Bitter Blossom | Bitterium Refinery | 77% |  |
| Bitter Blossom | Shrine of the Hand | 77% |  |
| Alchemist Den | Altar of Blood | 77% |  |
| Bloodforge | Rocket Pit | 76% |  |
| Alchemist Den | Shrine of the Hand | 76% |  |
| Alchemist Den | Bloodforge | 76% |  |
| Hand of Gnash | Boar Pens | 75% |  |
| Bitter Blossom | Bloodforge | 74% |  |
| Boar Pens | Bloodforge | 74% |  |
| Bitter Blossom | Rocket Pit | 74% |  |
| Bitterium Refinery | Shrine of the Hand | 73% |  |
| Bitterium Refinery | Bloodforge | 72% |  |
| Bitter Blossom | Altar of Blood | 72% |  |
| Boar Pens | Altar of Blood | 72% |  |
| Boar Pens | Rocket Pit | 71% |  |
| Boar Pens | Alchemist Den | 71% |  |
| Power Drum | Spirit Well | 71% |  |
| Bitterium Refinery | Alchemist Den | 70% |  |
| Bitterium Refinery | Altar of Blood | 70% |  |

**Summary:** units 15/15 on the ladder, buildings 17/18; silhouette pairs over 70%: 1 units, 30 buildings.
