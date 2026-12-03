# r8: the Night Elms (`wild`) and the Company of Zeroes (`coin`) read apart from every side

Round 8's role check judges each pair in its closest facing. It flagged six Elm pairs and four Company pairs. Each one
was fixed by outline first and checked by eye at 1× and 3×, by day and at night. No canvas grew, so the stature table
is unchanged.

## Role check (`tools/audit/rolecheck.mjs --f wild,coin`)

| Pair | before: closest facing, sil | after: closest facing, sil |
|---|---|---|
| wild melee ~ ranged | head-on, 0.29 | head-on, 0.32 |
| wild melee ~ caster | profile, 0.29 | profile, 0.34 |
| wild ranged ~ caster | head-on, 0.24 | head-on, 0.30 |
| wild cavalry ~ warden | head-on, 0.28 | head-on, 0.39 |
| wild cavalry ~ priestess | from behind, 0.29 | from behind, 0.33 |
| wild caster ~ warden | from behind, 0.24 | head-on, 0.32 |
| coin worker ~ ranged | head-on, 0.29 | head-on, 0.32 |
| coin worker ~ sapper | from behind, 0.28 | from behind, 0.38 |
| coin melee ~ sapper | from behind, 0.26 | from behind, 0.31 |
| coin ranged ~ lairbreaker | head-on, 0.24 | from behind, 0.32 |

Before: 10 flagged. After: **0 flagged** (121 unit pairs, 111 building pairs, 23 units). The ten entries are gone from
`OPEN`, and none moved to `PASSED_BY_EYE`. Teamcheck: 0 flagged. Motion: every attack and death still passes. Full
tables: `rolecheck-before.md` and `rolecheck-after.md`.

Sheets, before on top or on the left:
- `roles.png`: each roster idle in four facings at 3×.
- `anim.png`: idle, walk, attack and death strips.
- `wild-army-3x.png` and `coin-army-3x.png`: each people's mixed army in a real game at 3×, walked east (side-on) and
  walked north (from behind), by day and at night.

## The Night Elms

The three on foot were one robed post with something on a stick. Each now has a shape of its own:

| Unit | Shape |
|---|---|
| Sentinel | a post with a bow out at the side |
| Druid of the Clause | a wedge: the bible's "bear in a leaf hood", a head-width broader than before |
| Druid of the Talion | an A: her robe bells wide at the ground, and a sunburst of feathers spreads round the cowl |
| Green Warden | a tall column, drawn to the top of her frame (1.45, was 1.3), her staff standing over her antlers |

- **Priestess of the Gloam:** a moon-silver crescent stands behind her hood, horns up, from every side. From behind,
  her cat was the Hauntress's a size up.
- **Both great-cats:** planted wider head-on (chest, forelegs, saddle cloth). Head-on, the Hauntress had stood on a robed
  figure's outline.

## The Company of Zeroes

- **Pikeneers:** fly a swallow-tailed banner in the side's colour from the pike, out away from the hat. A three-pixel
  tag read as an Arbalester's crest.
- **Lairbreaker:**
  - the troll skull's horns spread to a bull's span;
  - at rest the cleaver leans out from his shoulder, a broad blade. Held upright, it sat over his skull inside the
    pavise's square.
- **Petardiers:** the keg is slung at the hip and shows past his side in every view. From behind he had been a
  Trifleman without a gun.

**What a battle shows.** The measure draws one look per unit (`variant ''`, man 0). In play `coinLook` deals every man
of a squad his own look, and a Ribald Gun or a Powder Cart walks with its crew. A one-off script (`roleDistance` over every
look `coinLook` deals) measured every man against every man of every other unit:

| | before (main) | after |
|---|---|---|
| unit pairs with a man under the bar | 18 | 14 |
| man pairs under the bar | 90 | 55 |
| Trifleman ~ Ribald crewman, worst sil | **0.00** (the same man) | 0.25 |
| Arbalester ~ Petardier, worst sil | 0.13 | 0.26 |

The fixes:
- A Trifleman in a cap was a Ribald crewman to the pixel. All five Triflemen now wear the plumed slouch hat.
- The Petardiers' linstock man wore a cap and carried a keg on his back, the Powder Cart's crewman exactly. He now wears
  the sappers' morion and carries the keg at his hip.
- The Arbalest spanner had only a bolt bag, which made him any man of the company. He carries the pavise too. The
  pavisier holds his pavise full size before him, so he walks behind a painted wall wider than he is.
- The Ribald crew hold their guns upright at the port, not thrust out like the Triflemen's, and carry the
  sponge-rammer. The rammer is now seated against the back in profile; it had floated a hand's width behind the man.

**Still open, by this measure.** The two gun crews read as each other (Ribald ~ Powder Cart crew, sil 0.05): both are
hooded gunners with a rammer. In a battle each stands by its own gun, and the guns are nothing alike. The Triflemen are
also near the Powder Cart crew (0.24, head-on). If `artcheck` should judge squads man by man, `LOOKS` would need the
Company's `m0…m4`; that call is the director's.

## Gates

- `npm run typecheck`, `npm test` (231 pass) and `npm test -- art` all pass.
- `teamcheck`: 0 flagged.
- `npm run smoke` passes.
- Perf A/B: in the commit message.
