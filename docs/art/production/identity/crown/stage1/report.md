# Identity checks: `crown`

Measured at 1× from `public/gen/crown/` by `tools/gen-art/identity.mjs`; targets from IDENTITY.md.

## Units on the ladder

Height is the taller of the south and side-on idle, measured on the body: a held weapon above the head (a bow's stave, a lance) is reach, shown apart; length and mass (pixels at 1×) side-on. Pass: height (and, off foot, length) inside its step's band (every people's rows of that step on the ladder, a tenth either side; heroes stand apart), and no outweighing a higher step. The sheet's own H × L is guidance, not a gate.

| Unit | Look | Step | Target H × L | Measured H × L | Mass | Result |
|---|---|---|---|---|---|---|
| Villein | `worker` | S | 17 × 12 | 17 × 12.5 | 112 | pass |
| Militia | `melee` | S | 18 × 12 | 17 × 12.5 | 135 | pass |
| Monk | `caster` | S | 19 × 12 | 19 × 10.5 (reach 20) | 125 | pass |
| Longbowman | `longbow` | S | 19 × 13 | 19.5 × 5.5 (reach 25) | 85 | pass |
| Archer | `ranged` | S | 18 × 14 | 17 × 9 (reach 18) | 88 | pass |
| Powder Sapper | `sapper` | S | 16 × 20 | 20.5 × 20 | 186 | pass |
| Scout Cavalry | `cavalry` | M | 25 × 30 | 28.5 × 24 (reach 30.5) | 286 | pass |
| Trebuchet | `siege` | L | 30 × 42 | 33 × 39 | 501 | pass |
| Dame Isolde, the Maid of Wendmere | `lionknight` | H | 32 × 38 | 34.5 × 31.5 | 602 | pass |

## Buildings

Pass: width within 10% (3 px) of the sheet's, height within 12%.

| Building | Archetype | Target W × H | Measured W × H | Result |
|---|---|---|---|---|
| Town Sentry | seat | 64 × 80 | 68 × 80.5 | pass |
| Castle-Age Town Sentry | seat | 64 × 88 | 68 × 85.5 | pass |
| Imperious Town Sentry | seat | 64 × 96 | 68 × 94 | pass |
| House | supply | 35 × 30 | 35 × 30.5 | pass |
| Mining Camp | drop-off | 32 × 26 | 32.5 × 25.5 | pass |
| Ley Well | drop-off | 29 × 28 | 29 × 28 | pass |
| Barracks | production | 48 × 44 | 46 × 40 | pass |
| Stables | production | 48 × 32 | 47.5 × 32.5 | pass |
| Siege Workshop | production | 48 × 58 | 48.5 × 57 | pass |
| Blacksmith | tech | 44 × 50 | 45.5 × 49 | pass |
| Archery Range | tech | 46 × 35 | 46.5 × 35 | pass |
| Monastery | tech | 46 × 52 | 47 × 51 | pass |
| Chapel | tech | 44 × 70 | 46 × 67.5 | pass |
| Watch Tower | defence | 26 × 64 | 23 × 65.5 | pass |
| Guard Tower | defence | 28 × 68 | 25 × 68.5 | pass |
| Bombard Tower | defence | 30 × 64 | 28 × 66.5 | pass |
| Stone Wall | wall | 16 × 18 | 14.5 × 17 | pass |
| Castle | fortress | 67 × 66 | 67 × 66 | pass |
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

**Summary:** units 9/9 on the ladder, buildings 19/19; silhouette pairs over 70%: 1 units, 18 buildings.
