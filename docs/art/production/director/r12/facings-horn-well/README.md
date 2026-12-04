# Round 12, item 1b-B: painted three-quarter views, Gnash and Council

Item 1a gave every unit five facings. Its diagonals were squeezed from the head-on or back drawing: the near half kept, the far half halved. They turned the right way but stood narrower than the profile. This item paints SE (three-quarters toward the camera) and NE (three-quarters away) as views of their own for four units:

- the Gnash Drudge (worker) and Rocket Shoulder (ranged), with the Spotter, its research look;
- the Council's Mech Mason (melee) and Lobber (ranged).

Idle, walk, attack and death are all covered: the deaths are drawn from the new standing pose. The west is still the east mirrored.

Before is main at 9c0b78c1 (1a); after is 65287e52 (Gnash) plus the Council commit.

## Sheets

- `<people>-anim-2x.png` and `-4x.png`: each unit's every frame in the five drawn facings. Rows are S, SE, E, NE and N. Columns are idle ×4, walk ×4, attack ×4 and die ×3. 1a is on the left, 1b on the right.
- `<people>-battle.png`: a real battle on the real GPU with the HUD hidden. The rows are worker, melee and ranged; the columns are S, SE, E, NE, N, NW, W and SW. Each is shown at 3× by day and by night, then at 1× by day and by night (the 1× crops are shown at 2×, nearest-neighbour). 1a is on the left. The 4× shots were judged by eye and are not in the sheet.

## How the views are built

- **Gnash** (`gnash/folk.ts` `quarter`):
  - The torso is a turned barrel. Its broad face (the chest toward the camera, the back turned away) sits beside the near flank. The flank is lit toward the camera and in shade turned away.
  - Each point is placed by where it sits across the body and along its facing. The front's tabard, buckle and loincloth therefore turn with the chest.
  - The heads are hand-drawn three-quarter heads (bare, cap and helm): the face toward the facing, with a tusk either side.
  - Legs stride along the facing, with the back heel up.
- **Council** (`councilUnits.ts` `box3`):
  - The box is drawn as two faces. The broad face (0.72 of its width) carries the slot and plate toward the camera, or the grille from behind. The flank (0.45 of its depth) sits beside it.
  - The near pauldron stands out past the flank. The far pauldron, in shade, stands past the face's far edge.
  - The profile's arms and gear hang from the near shoulder, their reach along the facing at 0.7.
  - The Lobber's mortar is its profile drawing over a narrower box, so it leans with the facing, foreshortened.

## Numbers

**Body mass.** Opaque pixels of the idle frame (ink included), and its width in pixels:

| unit | S | SE 1a → 1b | E | NE 1a → 1b | N |
| --- | --- | --- | --- | --- | --- |
| Drudge | 192 | 168 → **216** (w 14 → 16) | 180 | 157 → **209** (w 13 → 15) | 184 |
| Rocket | 184 | 207 → **227** | 219 | 208 → **221** | 188 |
| Mason | 506 | 383 → **408** (w 18 → 20) | 321 | 400 → **438** (w 20 → 24) | 499 |
| Lobber | 434 | 375 → **393** (w 21 → 23) | 310 | 377 → **401** (w 23 → 25) | 439 |

**Animation** (`tools/audit/anim-strips.mjs`):

| unit | facings | walk poses | attack poses | peak/hit | die poses |
| --- | --- | --- | --- | --- | --- |
| Drudge | 5 | 4 | 3 | 2/2 | 3 |
| Rocket | 5 | 4 | 3 | 2/2 | 3 |
| Mason | 5 | 4 | 4 | 2/2 | 3 |
| Lobber | 5 | 4 | 4 | 1/2 | 3 |

Every value is the same as main. The side walk is untouched, so `walkStride` holds.

**Team colour** (`tools/audit/teamcheck.mjs`): 0 of 156 flagged, and 0 of 156 with `--cb`. Main (9c0b78c1) is 0 and 0 too.

| unit | share by day, main → 1b | ΔE by day, main → 1b |
| --- | --- | --- |
| Drudge | 14.4% → 14.2% | 29 → 28 |
| Rocket | 10.5% → 10.7% | 31 → 31 |
| Mason | 11.2% → 10.5% | 40 → 40 |
| Lobber | 12.4% → 12.7% | 32 → 32 |

**Role check** (`tests/art.test.ts`): passes, not loosened, with no new passes by eye.
- Drudge ~ Sabotusk: 0.32 → 0.34.
- Mason ~ Lobber: 0.34 → 0.34.

**Sheets and costs.**
- Sheets are identical in size unit for unit: 40.31 MB in all, the largest 1230×656. There is no texture step.
- Sheet build, cold, median of 5: Gnash 601 → 589 ms, Council 451 → 424 ms. Both are noise.
- perf-scene `--night --fa horn,well` (600 Gnash and Council units on the real GPU), A/B against main 9c0b78c1, two alternating runs on a machine loaded to about 33–40:

  | | main | 1b |
  | --- | --- | --- |
  | fps, run 1 | 57.5 | 57.9 |
  | fps, run 2 | 57.5 | 54.5 |
  | most draws | 156 | 156 |
  | GPU | 1.9–2.1 ms | 1.9–2.4 ms |

  Run 2's dip is load: the sheets and draws are the same. The draws stay far under 400.
- Startup (Gnash commit): cold 3479 → 3696 ms (mean of 3, one 4.6 s outlier; the other two runs 3207 and 3270 ms), warm 3032 → 3086 ms.

## Verdict by eye

Judged at 1×, 3× and 4×, by day and at night, in the battle and in the sheets.

- **Drudge: better.** Turned toward the camera, he faces right with the sack behind his near shoulder, and he is as broad as head-on. Turned away, the sack humps over his left shoulder, as from behind.
  - The Bitterium no longer flickers. Before, shards showed in S, E, NE and N but not in SE, so they popped in and out as he turned.
  - The sack's neck is now gathered and tied in every facing, with one green glint at its mouth. The flicker is gone and green stays off his body. Two shards in every facing flagged teamcheck (ΔE 19).
  - The sack still crosses from his right (S) to his left (SE) in one step. The head-on drawing carries it over his left shoulder and the profile on his back, so some step has to change sides.
- **Rocket: better.** The body has its mass and the cap's face turns. The tube keeps its full length:
  - toward the camera, it slopes down to a half-turned bell, and the team band clears the head on the far side;
  - turned away, the breech and band come toward us and the bell rises past his head.
  - As in 1a, the tube changes shoulders between S (his right) and the profile (his left).
- **Mason: better, and the clearest gain.** It reads as a turned stone box: the slotted face and plate toward its facing, the flank beside it, the near pauldron and the maul upright on the near side. Its plate is smaller on the turned face, and its team share sits nearest the bar (10.5% against 10%).
- **Lobber: better.** A squat turned box, with the mortar leaning toward its facing rather than standing straight up as in profile.

## Open

- The Lobber's shot flashes on the frame before its hit, on main and here (peak 1, hit 2). That is a retiming of all its facings, not part of this item.
- The other Gnash folk and Council wrought keep the 1a stopgap. Both painters take a `quarter` flag per unit, so moving each over is one line plus a by-eye pass.
