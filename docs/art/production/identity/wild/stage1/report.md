# Identity checks: `wild`

Measured at 1× from `public/gen/wild/` by `tools/gen-art/identity.mjs`; targets from IDENTITY.md.

## Units on the ladder

Height is the taller of the south and side-on idle, measured on the body: a held weapon above the head (a bow's stave, a lance) is reach, shown apart; length and mass (pixels at 1×) side-on. Pass: height (and, off foot, length) inside its step's band (every people's rows of that step on the ladder, a tenth either side; heroes stand apart), and no outweighing a higher step. The sheet's own H × L is guidance, not a gate.

| Unit | Look | Step | Target H × L | Measured H × L | Mass | Result |
|---|---|---|---|---|---|---|
| Whisp | `worker` | S | 12 × 10 | 14.5 × 8.5 (reach 17.5) | 54 | pass |
| Druid of the Clause | `melee` | S | 19 × 11 | 23.5 × 14 | 163 | **fail**: outweighs Night Owl (S 163 > M 119) |
| Druid of the Talion | `caster` | S | 19 × 12 | 28 × 13.5 (reach 30) | 201 | **fail**: outweighs Night Owl (S 201 > M 119) |
| Sentinel | `ranged` | S | 19 × 13 | 22.5 × 15 (reach 24) | 181 | **fail**: outweighs Night Owl (S 181 > M 119) |
| Woken Oak | `treant` | M | 26 × 20 | 27 × 15 | 226 | **fail**: length 15 outside M's 16–38 |
| Bear of the Clause | `bear` | M | 20 × 30 | 27.5 × 31 | 473 | pass |
| Night Owl | `scout` | M | 20 × 30 | 22.5 × 11.5 (reach 23.5) | 119 | **fail**: length 11.5 outside M's 16–38 |
| Hauntress | `cavalry` | M | 24 × 32 | 29.5 × 35 | 479 | **fail**: height 29.5 outside M's 16–29 |
| Hippogriff | `air` | M | 24 × 34 | 32 × 36 | 430 | **fail**: height 32 outside M's 16–29 |
| Mountain Gaunt | `siege` | L | 30 × 38 | 36.5 × 39.5 | 793 | **fail**: height 36.5 outside L's 19–36 |
| Uprooted Ancient | `ancient-hall` | XL | 46 × 40 | 53 × 34.5 | 1026 | **fail**: length 34.5 outside XL's 36–73 |
| Green Warden | `warden` | H | 26 × 18 | 37 × 19 (reach 38.5) | 352 | pass |
| Priestess of the Gloam | `priestess` | H | 32 × 40 | 36.5 × 38 | 602 | pass |

## Buildings

Pass: width within 10% (3 px) of the sheet's, height within 12%.

| Building | Archetype | Target W × H | Measured W × H | Result |
|---|---|---|---|---|
| Tree of Strife | Seat | 64 × 88 | 64 × 84 | pass |
| Tree of Aches | Seat, tier 2 | 64 × 92 | 64 × 84 | pass |
| Tree of Grudges | Seat, tier 3 | 64 × 96 | 64 × 89 | pass |
| Moonwell | Supply | 32 × 20 | 32 × 20 | pass |
| Entangled Vein | Drop-off | 48 × 36 | 46.5 × 36 | pass |
| Wellspring | Drop-off | 32 × 30 | 28 × 29.75 | **fail**: width 28 (32) |
| Ancient of Woes | Production | 48 × 44 | 47 × 43.25 | pass |
| Nightsabre Den | Production | 48 × 40 | 48 × 40 | pass |
| Ancient of Wynd | Production | 48 × 60 | 48 × 60 | pass |
| Haunter's Hall | Tech | 44 × 44 | 44 × 44 | pass |
| Bowyer's Glade | Tech | 44 × 48 | 44 × 45 | pass |
| Ancient of Lure | Tech | 40 × 56 | 48 × 56 | **fail**: width 48 (40) |
| Altar of Elderly | Tech | 44 × 48 | 44 × 44 | pass |
| Ancient Prosecutor | Defence | 28 × 64 | 28 × 64 | pass |

## Silhouettes

Idle filled black, aligned at the feet and the figure's middle; intersection over union, the worse of facing south and side-on. A squad's other men aren't compared with its first.

**Units over 70%:** none. Closest pairs:

| A | B | Overlap | Facing |
|---|---|---|---|
| Druid of the Talion | Bear of the Clause | 65% | south |
| Druid of the Clause | Sentinel | 60% | side-on |
| Druid of the Talion | Sentinel | 57% | side-on |
| Druid of the Clause | Druid of the Talion | 57% | south |
| Bear of the Clause | Green Warden | 56% | south |

**Buildings over 70%:** 18. Closest pairs:

| A | B | Overlap | |
|---|---|---|---|
| Tree of Strife | Tree of Aches | 97% |  |
| Tree of Strife | Tree of Grudges | 92% |  |
| Tree of Aches | Tree of Grudges | 90% |  |
| Ancient of Woes | Haunter's Hall | 90% |  |
| Ancient of Woes | Altar of Elderly | 83% |  |
| Haunter's Hall | Bowyer's Glade | 82% |  |
| Ancient of Woes | Bowyer's Glade | 81% |  |
| Haunter's Hall | Altar of Elderly | 80% |  |
| Bowyer's Glade | Altar of Elderly | 79% |  |
| Ancient of Woes | Nightsabre Den | 78% |  |
| Nightsabre Den | Bowyer's Glade | 76% |  |
| Nightsabre Den | Haunter's Hall | 75% |  |
| Entangled Vein | Nightsabre Den | 75% |  |
| Nightsabre Den | Altar of Elderly | 75% |  |
| Entangled Vein | Bowyer's Glade | 74% |  |
| Entangled Vein | Ancient of Woes | 72% |  |
| Entangled Vein | Haunter's Hall | 71% |  |
| Ancient of Wynd | Ancient of Lure | 71% |  |

**Summary:** units 4/13 on the ladder, buildings 12/14; silhouette pairs over 70%: 0 units, 18 buildings.
