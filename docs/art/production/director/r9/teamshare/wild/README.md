# Round 9: the Night Elms' red mass on foot

`before-after.png` shows main (09ff654) on the left and this change on the right. It holds a packed Elms army against the Empire on the Vale at 4×, 3× and 1×, by day and at night. Below that are three clashes of equal armies:

- against the Empire (blue) by day, at 1×;
- a mirror clash (red Elms against blue Elms) by day at 1×, at night at 1×, and by day at 3×.

All of it was captured on the real GPU.

## What changed (`src/pixel/elms/folk.ts`)

On foot the team colour is now **trim**: middle steps 2 and 3 of the dye, dithered. Each cloak is its own cloth instead of team.

- **Sentinel (ranged):**
  - a rose-grey felt hood and capelet, with a dyed brow band;
  - a plum dusk-wool cloak;
  - a dyed tunic and apron.
- **Druid of the Clause (melee):**
  - a striped bearskin cloak;
  - a dyed tunic and apron;
  - a dyed binding on the claw.
- **Druid of the Talion (caster):**
  - a rose-grey robe;
  - a dyed stole from shoulder to hem;
  - a dyed hem on the robe.
- **Warden:**
  - a cloak of her own hood's cloth over a leaf robe;
  - no tunic.
- **Every cloak seen from behind:**
  - a dyed strip down the middle;
  - a dyed hem two rows deep. There is no hem in profile or head-on, where it read as red boots.
- **Gloam and leaf ramps:** warmed slightly toward rose and olive, so seat 7's teal stays clear of the body colours at night.

The ART-BIBLE's Elms rule now says that on foot the team colour is trim and the cloak is their own stuff.

## Numbers

**teamcheck.** Each cell gives:

- the share, for the worst of the eight seats;
- the share of facings that hold a 3×3 patch;
- ΔE by day and at night.

| unit | before | after |
|---|---|---|
| Clause | 16% · 100% · 32/34 | 11% · 100% · 33/34 |
| Sentinel | 18% · 100% · 36/33 | 11% · 88% · 24/22 |
| Talion | 19% · 100% · 21/21 | 12% · 100% · 26/22 |
| Warden | 18% · 100% · 40/37 | 13% · 100% · 26/22 |

The other units are unchanged:

- the cavalry at 15%;
- the Priestess at 13%;
- the Whisp at 75%. It is a team-coloured light floating clear of the line, so it stays.

Totals:

- **teamcheck:** 156 sprites, 0 flagged.
- **rolecheck `--f wild`:** 0 flagged before and after.
- **npm test:** 232/232 passed.

**crowd.mjs** (Elms against the Empire):

| | before | after |
|---|---|---|
| team share of the crowd's pixels | 16% | 10% |
| of its lit pixels | 24% | 16% |
| front / side / back (share of all / of lit) | 15/24 · 15/29 · 18/19 | 11/17 · 11/17 · 9/12 |
| team paint in a merged mass | 44% | 30% (32% at night) |

On the foot line alone (without the Whisp and the shared sapper sheet), the lit share falls from about 29% to 16.5%.

## Verdict by eye

- **At 4× and 3× by day:** the red is trim. Each figure reads on its own by a pale hood or leaf hood, a claw, a bearskin or a plum cloak, where before it was a red cone.
- **At night:** the dye is still clear, broken into bands and strips.
- **At 1×:** the dye is muted but present.

**The clash.** Both sides still read apart at 1×, against the Empire and in the mirror, by day and at night. Red and blue still read as two groups. The read is weaker than before but clear.

**Open:**

- The Hauntress's and the Priestess's cloaks are still the team cloak from the style frame.
- The busts still use the old dolls.
- The night ΔE margin is 22 for the Sentinel, the Talion and the Warden, against a bar of 20.
