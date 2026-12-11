# Identity checks: `rime`

Measured at 1× from `public/gen/rime/` by `tools/gen-art/identity.mjs`; targets from IDENTITY.md.

## Units on the ladder

Height is the taller of the south and side-on idle, measured on the body: a held weapon above the head (a bow's stave, a lance) is reach, shown apart; length and mass (pixels at 1×) side-on. Pass: height (and, off foot, length) inside its step's band (every people's rows of that step on the ladder, a tenth either side; heroes stand apart), and no outweighing a higher step. The sheet's own H × L is guidance, not a gate.

| Unit | Look | Step | Target H × L | Measured H × L | Mass | Result |
|---|---|---|---|---|---|---|
| Brineling | `sapper` | S | 12 × 12 | 14.5 × 13.5 | 125 | pass |
| Defroster | `caster` | S | 18 × 9 | 26.5 × 8.5 | 142 | pass |
| Rimeling | `melee` | S | 12 × 18 | 17.5 × 22 (reach 18.5) | 180 | pass |
| Drain | `worker` | S | 14 × 16 | 15.5 × 15.5 | 134 | pass |
| Hydrolisk | `ranged` | S | 20 × 14 | 19.5 × 14 | 160 | pass |
| Lurcher | `cavalry` | M | 20 × 30 | 22 × 34.5 | 415 | pass |
| Mutelisk | `air` | M | 20 × 30 | 29 × 22 (reach 30.5) | 206 | pass |
| Overlorn | `scout` | M | 26 × 28 | 26 × 17 | 265 | pass |
| Cold Maw | `siege` | L | 26 × 38 | 26.5 × 38 | 490 | pass |
| Glacialisk | `wearer` | L | 32 × 40 | 27.5 × 34.5 | 573 | pass |
| The Overmaw's Hand | `hand` | XL | 60 × 44 | 67 × 53.5 | 1184 | pass |
| Hild, Queen of Shards | `hild` | H | 26 × 22 | 29.5 × 16.5 (reach 31) | 275 | pass |

## Buildings

Pass: width within 10% (3 px) of the sheet's, height within 12%.

| Building | Archetype | Target W × H | Measured W × H | Result |
|---|---|---|---|---|
| Hatchmaw | Seat | 64 × 76 | 60 × 75.75 | pass |
| Lairmaw | Seat | 64 × 86 | 62 × 81.75 | pass |
| Hivemaw | Seat | 64 × 96 | 60 × 96.5 | pass |
| Spawning Floe | Production | 48 × 40 | 48 × 44 | pass |
| Lurcher Den | Production | 48 × 36 | 48 × 40 | pass |
| Maw Pit | Production | 48 × 44 | 48 × 44 | pass |
| Mute Spire | Production | 48 × 66 | 48 × 59.75 | pass |
| Devolution Chamber | Tech | 40 × 50 | 40 × 50 | pass |
| Hydrolisk Den | Tech | 40 × 52 | 40 × 48.25 | pass |
| Defroster Mound | Tech | 40 × 54 | 40 × 51.75 | pass |
| Shrunken Colony | Defence | 24 × 56 | 27.5 × 54.25 | **fail**: width 27.5 (24) |
| Rime Tumour | Spreader | 16 × 12 | 13 × 10.25 | pass |

## Silhouettes

Idle filled black, aligned at the feet and the figure's middle; intersection over union, the worse of facing south and side-on. A squad's other men aren't compared with its first.

**Units over 70%:** 1. Closest pairs:

| A | B | Overlap | Facing |
|---|---|---|---|
| Brineling | Drain | 78% | south |
| Overlorn | Cold Maw | 62% | south |
| Cold Maw | Glacialisk | 61% | south |
| Defroster | Overlorn | 61% | south |
| Lurcher | Glacialisk | 58% | south |

**Buildings over 70%:** 10. Closest pairs:

| A | B | Overlap | |
|---|---|---|---|
| Hatchmaw | Hivemaw | 87% |  |
| Spawning Floe | Maw Pit | 85% |  |
| Spawning Floe | Lurcher Den | 76% |  |
| Lairmaw | Hivemaw | 75% |  |
| Hatchmaw | Lairmaw | 74% |  |
| Devolution Chamber | Hydrolisk Den | 73% |  |
| Maw Pit | Hydrolisk Den | 72% |  |
| Spawning Floe | Hydrolisk Den | 71% |  |
| Lurcher Den | Maw Pit | 70% |  |
| Maw Pit | Devolution Chamber | 70% |  |

**Summary:** units 12/12 on the ladder, buildings 11/12; silhouette pairs over 70%: 1 units, 10 buildings.
