# Round 12, item 1a: the facings stopgap

Before this round, 41 of the 73 units drew fewer than five facings. Thirty-nine drew SE, E and NE as one profile, and two (the Company's siege gun and Ribald) drew NE the same as SE. Every unit now draws all five facings apart (S, SE, E, NE, N; the west is the east mirrored). No unit was hand-painted for this: each diagonal is built from parts its painter already draws. Item 1b, the painted three-quarter views, is not started.

Before is main at 1ac0bb30; after is this commit. Both sets were shot from the same scenes.

## The sheets

- `<people>-anim.png`: every unit in the five drawn facings (rows S, SE, E, NE, N) at 2×. Columns are idle, two walk frames, the attack (wind-up, the hit frame, recover) and three death frames. Before is on top, after below.
- `<people>-battle.png`: the roster in a real battle on the real GPU, with the HUD hidden.
  - Each unit stands in eight columns, one per facing: S, SE, E, NE, N, NW, W, SW.
  - The roster is shot in two halves: worker, melee, ranged, cavalry, siege and caster, then the rest.
  - The 3× crops come first (day, then night), with before on the left. Then the 1× crops: day, day, night, night, with before on the upper row.
  - The Gnash sapper and scout stay hidden in these scenes (stealth) and so are missing from both sides.
  - The 4× shots were judged by eye. They are not in the sheets.

People keys: `crown` is the Empire of Ages, `horn` the Gnash, `wild` the Night Elms, `well` the Supreme Council, `coin` the Company of Zeroes, `rime` the Rimeswarm.

## sameAs, before → after

Measured with `tools/audit/anim-strips.mjs`: the facings column, where an idle frame identical to its neighbour's counts as one facing shown twice.

| people | before: units drawing fewer than 5 facings | after |
| --- | --- | --- |
| Empire | 2: air (crow), scout (ornithopter) | 0 |
| Gnash | 9: worker, melee, ranged, caster, air, sapper, scout, Old Tusk, Borrowed | 0 |
| Night Elms | 6: melee, ranged, siege, caster, sapper, Warden | 0 |
| Council | 9: melee, ranged, cavalry, siege, caster, air, sapper, scout, Councillor | 0 |
| Company | 4: air, scout; siege and Ribald at 4 (NE=SE) | 0 |
| Rimeswarm | 11: worker, melee, ranged, cavalry, siege, air, sapper, scout, Wearer, Hand, Hild | 0 |
| **total** | **41 of 73** | **0 of 73** |

Walk, attack and death were compared unit by unit before and after: distinct poses, the peak against the hit frame, the wind-up and the repeat. The one change is the intended one.

**Council worker (Tender).** Its attack order was [0,1,2,1]: 4 poses, with the levelled lens shown again after the thrust (`repeat`). It now plays `STRIKE` from `mw.ts` like every rig: 3 poses, with the thrust on the hit frame (peak 2, hit 2) and no repeat.

## How each diagonal is built

- **Figures, from their own head-on or from-behind drawing turned three-quarters** (`quarterX` in `elms/rig.ts`):
  - The near half is kept nearly whole and the far half is foreshortened.
  - The weapon arm is the profile's, foreshortened, from the near shoulder.
  - Toward the camera (SE) the face shows, looking ahead. Away (NE) the back shows.
  - Night Elms figures (`elms/folk.ts`: Sentinel, Clause, Talion, Warden) and the Gaunt siege (`elms/beasts.ts`).
  - Gnash figures (`gnash/folk.ts`):
    - The worker's sack rides behind the near shoulder, with its mouth tied (see the teamcheck note below).
    - The rocket keeps its full length on the shoulder, so its team band clears the head.
    - The Sabotusk hugs the head-on keg.
    - The legs stand nearly as far apart as head-on.
  - Council wrought (`councilUnits.ts`: melee, ranged, siege, caster, Golem, Councillor, Colossus):
    - The body is the head-on box less an eighth, with the far pauldron in shade past its edge.
    - Turned away, what the arms hold in front goes behind the body, so only what reaches past it shows.
    - The Councillor's throne back shows whole.
- **Beasts and flyers keep a turned profile** (`flyers.ts turned`: a quarter-turn shear), but no longer the same frame as E:
  - Rimeswarm, at a twentieth's foreshortening, since its thin team bands lost a fifth of their colour at a tenth.
  - Council walkers and crawlers (cavalry, sapper).
  - Gnash flyers. The Gnash balloon turns half as far.
  - Empire and Company flyers turn half as far.
  - The Night Elms sapper (pack art, `mwUnits.ts`).
- **Council kites** (air, scout) are their face or back foreshortened edgeways and banked: the torcher's face and back are one drawing, so the bank is what parts SE from NE.
- **Company:**
  - The siege gun's and Ribald's gunner turns toward the camera or away with the cart.
  - The balloon's gores turn a step round, and its observer faces toward or away.

## Costs

**Atlas (unit sheets).** Each unit sheet is its own texture (`sprites.ts sheetFrom`; nothing is packed into a shared atlas). The frame count and size are unchanged, so every sheet is the same size before and after, unit for unit. The largest is the Rimeswarm Hand at 1230×656, so no texture crossed a size step.

Per people, RGBA at one seat:

| people | MB |
| --- | --- |
| Empire | 5.66 |
| Gnash | 6.65 |
| Night Elms | 6.11 |
| Council | 5.72 |
| Company | 5.99 |
| Rimeswarm | 10.18 |
| **total** | **40.31** |

**Sheet build on first use.** One cold page per people, building every roster unit's sheet; median of 5 runs, on the dev servers of main and of this branch.

| people | main | after |
| --- | --- | --- |
| Empire | 505 ms | 527 ms |
| Gnash | 539 | 522 |
| Night Elms | 488 | 488 |
| Council | 343 | 382 |
| Company | 591 | 582 |
| Rimeswarm | 829 | 836 |
| **all six (a first battle with every people)** | **3295 ms** | **3337 ms (+1.3%)** |

The Council's +39 ms comes from its wrought now drawing their own diagonals instead of a shear.

**Startup** (`tools/perf-scene.mjs --startup`, production preview builds, 3 runs alternating, load average 31–35):

| | main | after |
| --- | --- | --- |
| cold | 2895 ms | 2912 ms |
| warm | 2561 ms | 2486 ms |

Both are inside about 3 s.

**Frame budget** (`tools/perf-scene.mjs --night`, 600 units on screen, real GPU, 2 runs alternating):

| | main | after |
| --- | --- | --- |
| fps | 59.3 | 59.6 |
| main-thread work | 10.4 ms | 10.1 ms |
| GPU | 0.94 ms | 0.94 ms |
| most draws in a frame | 52 | 50 |

The draws are unchanged and far under 400.

## Gates

- `npm run typecheck` passes.
- `npm test`: 237 of 237. That includes the role check (`tests/art.test.ts`), which is not loosened and has no new entries passed by eye.
  - On the way, three diagonals fell under the role bar: Night Elms melee ~ ranged (NE, 0.297), Council melee ~ ranged (SE) and Council siege ~ Councillor (SE). They were drawn apart rather than passed.
- `tools/audit/teamcheck.mjs`: 0 of 156 flagged, and 0 of 156 with `--cb`. Main (1ac0bb30) is 0 and 0 too.
  - The first after-build flagged 5. Each was fixed in the drawing:
    - Gnash ranged's band hid behind its head.
    - Council siege and caster lost their far pauldron and the back plate under the gun.
    - Rimeswarm ranged lost a team column to the squash.
    - Gnash worker: the Bitterium shards in four more facings made green a body colour, and the green seat's band sank into it (ΔE 45 → 19).
- `npm run smoke` passes.
- Stature is unchanged: no drawn height moved, and the stature test passes as written.
- Sim untouched: nothing in `src/core`, `entities`, `ai` or `world` changed. Smoke's determinism run passes.

## By eye, per people

Judged at 1×, 3× and 4×, by day and night, in the battle scenes and the sheets.

- **Empire.** Only the two flyers changed. The crow and ornithopter bank a little into the turn. They read as the same flyer turning.
- **Gnash.** The best gain of the six. Each figure now faces you or turns its back on the diagonals, with its weapon arm out ahead, so the line reads as turning. Two are weakest:
  - The worker, whose diagonals lose the green shards.
  - The rocket trooper, whose tube is a level bar across him.
- **Night Elms.**
  - The hooded figures turn cleanly: the face looks ahead in the hood, and the bow or staff is held to the front.
  - The Gaunt reads as turned, its near arm forward.
  - The sapper is pack art with a shear only. It is the weakest.
- **Council.**
  - The wrought read well: a three-quarter box, the near shoulder forward, and the back with its gear behind when turned away. The Councillor shows her throne back.
  - The kites bank.
  - The melee's maul sits close in front of the chest in SE. It is legible, but plain.
- **Company.** Only the guns and the balloon changed: the gunner turns with the cart, and the gores turn. Subtle, but distinct and clean.
- **Rimeswarm.** Still a profile, sheared a quarter.
  - It is right for the crawlers: the worker, cavalry, siege and Wearer read as bodies turning.
  - It is weak for the upright ones. The Hild and the ranged spitter lean rather than turn.

Nothing broke or melted at 1× or at 4×. Walk, strike and death hold in every facing (the sheets show all three).

## What most needs a painted view in 1b

Workers and line infantry first, by plan:

1. **Rimeswarm worker, melee and ranged.** All three are sheared profiles. Then the Hild, the most upright.
2. **Gnash worker (Drudge), melee (Conscript) and ranged (rocket).** Their diagonals are assembled from the head-on drawing and the profile arm. The worker's sack and the rocket's tube most want drawing for the turn.
3. **Council melee and ranged.** The maul in SE, and the lobber's mortar, which rides as in profile.
4. **Night Elms melee and ranged.** They are sound, but a painted head and shoulder would carry the turn. Then the sapper (pack art).
5. Flyers last. Their banked turn is enough at their size.
