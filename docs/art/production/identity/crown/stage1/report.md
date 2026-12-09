# Identity checks: `crown`

Measured at 1× from `public/gen/crown/` by `tools/gen-art/identity.mjs`; targets from IDENTITY.md.

## Units on the ladder

Height is the taller of the south and side-on idle; length and mass (pixels at 1×) side-on. Pass: height (and, off foot, length) inside its step's band (every people's rows of that step on the ladder, a tenth either side; heroes stand apart), and no outweighing a higher step. The sheet's own H × L is guidance, not a gate.

| Unit | Look | Step | Target H × L | Measured H × L | Mass | Result |
|---|---|---|---|---|---|---|
| Villein | `worker` | S | 17 × 12 | 17.5 × 12.5 | 112 | pass |
| Militia | `melee` | S | 18 × 12 | 17.5 × 12.5 | 135 | pass |
| Monk | `caster` | S | 19 × 12 | 20 × 10.5 | 125 | pass |
| Longbowman | `longbow` | S | 19 × 13 | 25 × 5.5 | 85 | **fail**: height 25 outside S's 10–22 |
| Archer | `ranged` | S | 18 × 14 | 18 × 9 | 88 | pass |
| Powder Sapper | `sapper` | S | 16 × 20 | 21 × 20 | 186 | pass |
| Scout Cavalry | `cavalry` | M | 25 × 30 | 30.5 × 24 | 286 | **fail**: height 30.5 outside M's 16–29 |
| Trebuchet | `siege` | L | 30 × 42 | 33.5 × 39 | 501 | pass |
| Dame Isolde, the Maid of Wendmere | `lionknight` | H | 32 × 38 | 35 × 31.5 | 602 | pass |

## Buildings

Pass: width within 10% (3 px) of the sheet's, height within 12%.

| Building | Archetype | Target W × H | Measured W × H | Result |
|---|---|---|---|---|
| Town Sentry | seat | 64 × 80 | 68 × 80.5 | pass |
| Castle-Age Town Sentry | seat | 64 × 88 | 68 × 85.5 | pass |
| Imperious Town Sentry | seat | 64 × 96 | 68 × 94 | pass |
| House | supply | 32 × 26 | 35 × 30.5 | **fail**: height 30.5 (26) |
| Mining Camp | drop-off | 32 × 22 | 32.5 × 25.5 | **fail**: height 25.5 (22) |
| Ley Well | drop-off | 32 × 24 | 29 × 28 | **fail**: height 28 (24) |
| Barracks | production | 48 × 44 | 46 × 40 | pass |
| Stables | production | 48 × 42 | 47.5 × 32.5 | **fail**: height 32.5 (42) |
| Siege Workshop | production | 48 × 58 | 48.5 × 57 | pass |
| Blacksmith | tech | 44 × 50 | 45.5 × 49 | pass |
| Archery Range | tech | 48 × 40 | 46.5 × 35 | **fail**: height 35 (40) |
| Monastery | tech | 46 × 52 | 47 × 51 | pass |
| Chapel | tech | 44 × 70 | 46 × 67.5 | pass |
| Watch Tower | defence | 26 × 64 | 23 × 65.5 | pass |
| Guard Tower | defence | 28 × 68 | 25 × 68.5 | pass |
| Bombard Tower | defence | 30 × 64 | 28 × 66.5 | pass |
| Stone Wall | wall | 16 × 18 | 14.5 × 17 | pass |
| Castle | fortress | 64 × 76 | 67 × 66 | **fail**: height 66 (76) |
| Wonder | wonder | 64 × 104 | 65.5 × 95 | pass |

## Silhouettes

Idle filled black, aligned at the feet and the figure's middle; intersection over union, the worse of facing south and side-on. A squad's other men aren't compared with its first.

**Units over 70%:** 1. Closest pairs:

| A | B | Overlap | Facing |
|---|---|---|---|
| Trebuchet | Dame Isolde, the Maid of Wendmere | 71% | south |
| Villein | Militia | 69% | south |
| Militia | Monk | 61% | side-on |
| Villein | Powder Sapper | 60% | south |
| Longbowman | Archer | 58% | side-on |

**Buildings over 70%:** 18. Closest pairs:

| A | B | Overlap | |
|---|---|---|---|
| Town Sentry | Castle-Age Town Sentry | 91% |  |
| Barracks | Stables | 82% |  |
| Barracks | Archery Range | 80% |  |
| Blacksmith | Monastery | 79% |  |
| Town Sentry | Castle | 78% |  |
| Stables | Archery Range | 78% |  |
| Monastery | Chapel | 77% |  |
| Town Sentry | Imperious Town Sentry | 76% |  |
| Imperious Town Sentry | Wonder | 76% |  |
| Castle-Age Town Sentry | Imperious Town Sentry | 76% |  |
| Castle-Age Town Sentry | Castle | 75% |  |
| Siege Workshop | Monastery | 75% |  |
| Siege Workshop | Blacksmith | 74% |  |
| Guard Tower | Bombard Tower | 74% |  |
| Siege Workshop | Chapel | 74% |  |
| Blacksmith | Archery Range | 71% |  |
| Barracks | Blacksmith | 71% |  |
| House | Ley Well | 70% |  |

**Summary:** units 7/9 on the ladder, buildings 13/19; silhouette pairs over 70%: 1 units, 18 buildings.
