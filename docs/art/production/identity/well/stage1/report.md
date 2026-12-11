# Identity checks: `well`

Measured at 1× from `public/gen/well/` by `tools/gen-art/identity.mjs`; targets from IDENTITY.md.

## Units on the ladder

Height is the taller of the south and side-on idle, measured on the body: a held weapon above the head (a bow's stave, a lance) is reach, shown apart; length and mass (pixels at 1×) side-on. Pass: height (and, off foot, length) inside its step's band (every people's rows of that step on the ladder, a tenth either side; heroes stand apart), and no outweighing a higher step. The sheet's own H × L is guidance, not a gate.

| Unit | Look | Step | Target H × L | Measured H × L | Mass | Result |
|---|---|---|---|---|---|---|
| Ingeneer | `worker` | S | 16 × 12 | 19.5 × 16 | 206 | pass |
| Fire Beadle | `sapper` | S | 13 × 16 | 17 × 19.5 | 176 | pass |
| Parishield | `caster` | S | 20 × 11 | 26.5 × 14.5 | 225 | **fail**: height 26.5 outside S's 10–22 |
| Mech Mason | `melee` | S | 17 × 15 | 19 × 9.5 | 127 | pass |
| Lobber | `ranged` | S | 17 × 16 | 20 × 16 | 219 | pass |
| Humming Kite | `scout` | M | 20 × 24 | 20.5 × 16 (reach 22) | 235 | pass |
| Mangoose | `cavalry` | M | 24 × 28 | 27.5 × 24 | 306 | pass |
| Torcher | `air` | M | 22 × 32 | 21.5 × 29.5 | 342 | pass |
| Parcival | `siege` | L | 26 × 42 | 24 × 40 | 462 | pass |
| Fat Golem | `golem` | L | 32 × 36 | 31 × 39 | 765 | pass |
| Galvanic Colossus | `colossus` | XL | 64 × 52 | 68.5 × 25 | 1251 | **fail**: length 25 outside XL's 36–73 |
| Supreme Councillor Ashlar | `councillor` | H | 32 × 32 | 31 × 14.5 | 303 | pass |

## Buildings

Pass: width within 10% (3 px) of the sheet's, height within 12%.

| Building | Archetype | Target W × H | Measured W × H | Result |
|---|---|---|---|---|
| Wellhouse | Seat | 64 × 72 | 59.5 × 62 | **fail**: height 62 (72) |
| Wellhouse Mark II | Seat | 64 × 84 | 59.5 × 70 | **fail**: height 70 (84) |
| Wellhouse Mark III | Seat | 64 × 94 | 59.75 × 89.75 | pass |
| Mass Exactor | Drop-off | 48 × 34 | 47.5 × 34 | pass |
| Cistern | Drop-off / supply | 32 × 22 | 32 × 21.5 | pass |
| Wrighting Floor | Production | 48 × 46 | 47.5 × 44.75 | pass |
| Walker Gantry | Production | 48 × 54 | 48 × 54 | pass |
| Golem Pit | Production | 48 × 40 | 48 × 40 | pass |
| Kite Loft | Production | 48 × 56 | 48 × 56 | pass |
| Bronze Kiln | Tech (smith) | 48 × 58 | 47.5 × 57.5 | pass |
| Mason's Lodge | Tech (range) | 48 × 46 | 47.5 × 44.5 | pass |
| Undrunk Cloister | Tech (caster) | 48 × 58 | 47.75 × 50.5 | **fail**: height 50.5 (58) |
| Spillgate | Defence | 32 × 66 | 32 × 64 | pass |
| Conduit | Grid node | 16 × 22 | 16 × 21 | pass |
| Ward Generator | Defence / support | 32 × 40 | 32 × 43 | pass |

## Silhouettes

Idle filled black, aligned at the feet and the figure's middle; intersection over union, the worse of facing south and side-on. A squad's other men aren't compared with its first.

**Units over 70%:** none. Closest pairs:

| A | B | Overlap | Facing |
|---|---|---|---|
| Parishield | Humming Kite | 70% | side-on |
| Ingeneer | Lobber | 69% | south |
| Lobber | Humming Kite | 67% | side-on |
| Fire Beadle | Lobber | 67% | south |
| Mech Mason | Lobber | 67% | south |

**Buildings over 70%:** 15. Closest pairs:

| A | B | Overlap | |
|---|---|---|---|
| Wellhouse | Wellhouse Mark II | 93% |  |
| Wrighting Floor | Mason's Lodge | 83% |  |
| Wellhouse Mark II | Wellhouse Mark III | 79% |  |
| Kite Loft | Bronze Kiln | 78% |  |
| Golem Pit | Kite Loft | 76% |  |
| Mass Exactor | Golem Pit | 75% |  |
| Bronze Kiln | Mason's Lodge | 75% |  |
| Mass Exactor | Bronze Kiln | 74% |  |
| Wellhouse | Wellhouse Mark III | 74% |  |
| Wrighting Floor | Bronze Kiln | 74% |  |
| Golem Pit | Bronze Kiln | 73% |  |
| Golem Pit | Mason's Lodge | 72% |  |
| Wrighting Floor | Undrunk Cloister | 72% |  |
| Wrighting Floor | Golem Pit | 71% |  |
| Mass Exactor | Kite Loft | 70% |  |

**Summary:** units 10/12 on the ladder, buildings 12/15; silhouette pairs over 70%: 0 units, 15 buildings.
