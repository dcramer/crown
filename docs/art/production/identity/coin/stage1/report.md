# Identity checks: `coin`

Measured at 1× from `public/gen/coin/` by `tools/gen-art/identity.mjs`; targets from IDENTITY.md.

## Units on the ladder

Height is the taller of the south and side-on idle; length and mass (pixels at 1×) side-on. Pass: within 10% (2 px) of the target height and, off foot, 15% of its length, and no outweighing a higher step.

| Unit | Look | Step | Target H × L | Measured H × L | Mass | Result |
|---|---|---|---|---|---|---|
| Pikeneers | `worker-m0` | S | 16 × 12 | 19.5 × 13 | 136 | **fail**: height 19.5 (16) |
| Tallyman | `caster` | S | 19 × 11 | 17.5 × 11 | 119 | pass |
| Triflemen | `melee-m0` | S | 18 × 12 | 16 × 12 | 87 | pass |
| Petardier | `sapper-m0` | S | 16 × 14 | 17 × 11 | 114 | pass |
| Arbalest Team | `ranged-m0` | S | 17 × 14 | 17 × 13.5 | 160 | **fail**: outweighs Ribald Gun Team (S 160 > M 148) |
| Lairbreaker | `lairbreaker` | S | 19 × 15 | 20 × 15.5 | 135 | pass |
| Ribald Gun Team | `ribald-gun` | M | 18 × 26 | 14 × 16.5 | 148 | **fail**: height 14 (18); length 16.5 (26) |
| Spyglass Balloon | `scout` | M | 26 × 18 | 30.5 × 14.5 | 254 | **fail**: height 30.5 (26); length 14.5 (18) |
| Outrider | `cavalry-m0` | M | 24 × 28 | 22 × 21.5 | 238 | **fail**: length 21.5 (28) |
| Powder Cart | `siege-gun0` | L | 22 × 38 | 17 × 26.5 | 272 | **fail**: height 17 (22); length 26.5 (38) |
| Camp Wagon | `camp` | L | 26 × 40 | 31 × 33.5 | 557 | **fail**: height 31 (26); length 33.5 (40) |
| Hired Drake | `air` | L | 26 × 44 | 33 × 39 | 375 | **fail**: height 33 (26) |
| Shearman | `shearman` | L | 32 × 54 | 35.5 × 36.5 | 705 | **fail**: height 35.5 (32); length 36.5 (54) |
| Captain Nell Fourteen-Shares | `captain` | H | 30 × 34 | 34.5 × 25.5 | 410 | **fail**: height 34.5 (30); length 25.5 (34) |

## Buildings

Pass: width within 10% (3 px) of the sheet's, height within 12%.

| Building | Archetype | Target W × H | Measured W × H | Result |
|---|---|---|---|---|
| HQ Camp | Seat | 64 × 80 | 67.5 × 79 | pass |
| Fortified Camp | Seat | 64 × 88 | 68 × 86.5 | pass |
| Counting House | Seat | 64 × 96 | 68 × 87.5 | pass |
| Cook Tent | Supply | 32 × 22 | 32 × 22.5 | pass |
| Claim | – | – | 48 × 78 | **fail**: no sheet row |
| Muster Post | Production | 48 × 44 | 45.5 × 38.5 | **fail**: height 38.5 (44) |
| Remount Lines | Production | 48 × 36 | 47 × 27 | **fail**: height 27 (36) |
| Powder Store | Production | 48 × 48 | 47 × 51 | pass |
| Drake Pens | Production | 48 × 56 | 46.5 × 58.5 | pass |
| Armourer's Wagon | Tech | 48 × 40 | 45.5 × 40.5 | pass |
| Bolt Yard | Tech | 48 × 40 | 46.5 × 42.5 | pass |
| Tallyhouse | Tech | 48 × 44 | 36 × 42 | **fail**: width 36 (48) |
| Watch Wagon | Defence | 32 × 64 | 26 × 64.5 | **fail**: width 26 (32) |

## Silhouettes

Idle filled black, aligned at the feet and the figure's middle; intersection over union, the worse of facing south and side-on. A squad's other men aren't compared with its first.

**Units over 70%:** 3. Closest pairs:

| A | B | Overlap | Facing |
|---|---|---|---|
| Arbalest Team | Lairbreaker | 72% | south |
| Triflemen | Petardier | 71% | south |
| Camp Wagon | Shearman | 70% | side-on |
| Tallyman | Petardier | 69% | side-on |
| Pikeneers | Arbalest Team | 68% | south |

**Buildings over 70%:** 3. Closest pairs:

| A | B | Overlap | |
|---|---|---|---|
| HQ Camp | Fortified Camp | 73% |  |
| Fortified Camp | Counting House | 72% |  |
| HQ Camp | Counting House | 72% |  |
| Muster Post | Remount Lines | 68% |  |
| Claim | Drake Pens | 67% |  |

**Summary:** units 4/14 on the ladder, buildings 8/13; silhouette pairs over 70%: 3 units, 3 buildings.
