# Round 12, item 3: the Night Elms foot trio

The Druid of the Clause (melee), the Sentinel (ranged) and the Druid of the Talion (caster) are repainted in their own painter, `src/pixel/elms/foot.ts`. `elms/folk.ts` now holds only the Green Warden, whose frames are unchanged to the byte. Before is main at 9c0b78c1, with 1a's `quarterX` diagonals. After is this commit. `quarterX` in `elms/rig.ts` is untouched (the Gnash still use it).

**How the trio is drawn.** Each body is turned, not squeezed. Its parts are solids of rings in the figure's own frame (left, forward, up), seen from five headings. Each weapon is placed per heading. SE and NE are real three-quarter views that carry the body's mass:

- the Clause's bearskin and shoulders;
- the Sentinel's hood and bow;
- the Talion's bell and mantle.

The sheets are 510×256 (were 450×240), inside the same 512×256 step.

## The design

| | Shape | Pale edge (own materials) | Team trim |
|---|---|---|---|
| **Druid of the Clause** | low and wide: broad shoulders under a leaf hood, a bearskin worn as a cloak to the calf, the claw stave carried forward | bone talons, an ash muzzle and brow on the hood | the binding under the claw, his tunic and apron |
| **Sentinel** | the narrowest and tallest; the bow taller than she is | moonlight silver on the bow's limbs and on the hood's crest | the hood band, her tunic |
| **Druid of the Talion** | a bell-shaped robe under a mantle of pale owl feathers; a staff with an antler crook above her head | the owl mantle; the bone crook | the stole, shoulder to hem |

The cloaks stay dusk wool, bearskin and feathers, and no cloak ramp got lighter. Nothing marks rank or state: Glade Stalker training changes nothing, and the Clause has no bear hints beyond the pelt he wears.

## Role distances (artcheck; bar: sil ≥ 0.30, read ≥ 0.45; this round's floor: sil ≥ 0.35)

| pair | before sil / read | after sil / read | tightest facing after |
|---|---|---|---|
| melee ~ ranged | 0.316 / 0.551 | **0.426 / 0.701** | NE |
| melee ~ caster | 0.305 / 0.515 | **0.379 / 0.680** | NE |
| ranged ~ caster | 0.304 / 0.506 | **0.352 / 0.651** | NE |
| melee ~ cavalry | 0.313 / 0.763 | 0.429 / 0.797 | S |
| caster ~ warden | 0.324 / 0.514 | 0.528 / 0.738 | E |
| ranged ~ warden | 0.41 / 0.668 | 0.454 / 0.704 | NE |

Per facing (S, SE, E, NE, N), ranged ~ caster is 0.37, 0.39, 0.37, 0.35, 0.36. rolecheck checked 433 unit pairs and flagged none.

## Value (army-value, the whole roster faces east on the real GPU, lit L* at 1×, mean of seats blue and red)

| | before | after |
|---|---|---|
| Vale, day: foot line (melee, ranged, caster) | 43.0 | **49.5** (others' mean 47.9) |
| Vale, day: Clause / Sentinel / Talion | 34.3 / 46.8 / 58.0 | **47.6** / 48.0 / 59.5 |
| March, day: foot line | 43.0 | **48.3** (others' mean 47.0) |
| March, day: Clause / Sentinel / Talion | 34.1 / 47.9 / 55.3 | **46.1** / 47.5 / 57.1 |
| Vale, night: foot line, ΔE to ground | 52.0, 27.0 | 55.9, 26.2 |
| March, night: foot line, ΔE to ground | 52.0, 26.0 | 55.9, 25.3 |

Targets: foot line ≥ 47 on the Vale by day (49.5) and the Clause ≥ 45 (47.6), both met. Night figure-to-ground ΔE dropped about 0.8. That is the price of the lit end: the ground at night is blue-grey, close to the silver and ash.

## Animation (anim-strips)

| | facings | feet (E walk) | stride px | slide | peak / hit | walkStride |
|---|---|---|---|---|---|---|
| melee | 5 → 5 | 10,13 → 5,9 | 6 → 8 | 1.78 → **1.34** | 0/2 → **2/2** | 10.7 → 10.7 |
| ranged | 5 → 5 | 11,12 → 9,11 | 2 → 4 | 9.0 → **5.08** | 2/2 → 2/2 | 18 → 20.3 |
| caster | 5 → 5 | 13,15 → 14,16 | 4 → 4 | 5.08 → 4.88 | 2/2 → 2/2 | 20.3 → 19.5 |

- STRIKE is still [0, 0, 1, 2], from `mw.ts`. The blow now lands on the hit frame for all three; the Clause's was off it before.
- The three death poses are kept.
- The Clause steps into his blow.
- The Sentinel and the Talion still walk paced by their height, as before. Their walkStride moved only because the figures are now drawn taller.

## Team colour

teamcheck and `--cb` flagged 0 of 156 sprites.

| | share | facings with a solid 3×3 patch | bar |
|---|---|---|---|
| melee | 13% | 25% | 25% |
| ranged | 10% | 75% | |
| caster | 15% | 75% | |

Two of these sit exactly at the bar: the Sentinel's share (10%) and the Clause's patches (25%).

## Cost

- **Night Elm sheets:** all eleven Night Elm roster sheets build in a median 536 ms on a cold dev page (5 runs), against 515 ms on main. The two ranges overlap.
- **Frame:** perf-scene at night on the real GPU, A/B against main's build, in both orders:
  - the default fight (Empire against Gnash): 59.2 fps both, draws up to 46–50 both;
  - with the Night Elms fighting (`--fa wild,horn`): 58.3–59.3 fps both, up to 49–50 draws both.
- **Startup:** cold title 2.86–2.94 s against 2.96–3.09 s on main. That is noise.

## The sheets

- `melee-2x.png`, `melee-4x.png`, `ranged-*`, `caster-*`: every facing (S, SE, E, NE, N) and every frame, at 2× and 4×. The columns are idle ×4, walk ×4, attack (wind, wind, hit, follow) and die ×3. Before (1a's turned diagonals) is above, after below.
- `trio-lineup-4x.png`: the three side by side, idle, in each facing.
- `clause-bear-sprites.png`: the Druid of the Clause (idle, walk, hit) beside the Bear of the Clause, in every facing. The Bear is unchanged.
- `crowd-3x.png`, `crowd-1x.png`: in a real game, day and night:
  - each kind in eight facings;
  - the Clause beside the Bear (on the right);
  - a packed mix of the three.
- `battle-day.png`, `battle-night.png`: the Elms drawn up against the Council and in the melee, at 3× and 1×.
- `shademeld-night.png`: night, not melded and then melded (as the owner sees it), at 3× and 1×. 44 of 46 figures were melded in the after shot.

## Verdict by eye

- **The three kinds.** At 3× and at 1×, by day and by night, the crowd reads as three kinds:
  - a low wide pelt with a pale claw;
  - a tall thin hood with a silver bow;
  - a bell with a pale mantle and a crook.

  Before, all three were the same upright with a fan of pale points at the head.
- **The Clause beside the Bear.** He does not read as the Bear. He stands upright on two legs, the pelt hangs from his shoulders, and his hood is leaf green over a pale muzzle. The Bear is a brown quadruped twice his length.
- **Shademeld.** Melded figures stay sunk violet inside their lavender rim, and the new pale edges do not pop through. At 1× the melded trio is as hidden as before.
- **What is still weak:**
  - ranged ~ caster seen from the NE (0.35) is the tightest pair;
  - the Sentinel's lit end (48) is the least lifted of the three.
