# R10 terrain: snow with shape, a fen with water in it

## Third pass (r3): the fen pools are bog you could wade

The review of r2 settled its open question: the fen pools fall under the rule that walkable ground must never look
blocked. In r2 they were dark teal water with a bank, valued like the river, so a player would path round them.

| Sheet | What |
|---|---|
| `fen-pools-r3.png` | Two pools beside the March's river and its ford (3×, 1:1, night, its 1:1, 1×, 1× night), another pool's glint at 1:1, and the March's s0-45 field at 3× and 1× |
| `snow-hollows-r3.png` | The Winterfold's hollows with a second lobe, at 1× (two spots) and 3× |

- **Shallow bog, not open water.** A pool's middle is olive-brown mud, with green scum in drifts, a dull sheen in short
  streaks and only small dark glints of water, a few pixels each. The glints are painted as ground: the shader's sway
  on a few water pixels drew the mud round them into them.
- **Choked with reeds and sedge through the middle**, in clumps rooted in the mud: upright reed stems or a sedge fan.
- **No bank.** The mirrored bank and the reed beds round the shore, which drew a dark ring, are gone. The wet sward
  breaks into the mud in 2 px clumps, and the rim's darker clumps fade out well past the edge.
- **Valued with the wet ground.** The mud is red over green, so the swamp theme keeps it a brown rather than toning
  it to one more moss. On screen, beside the river at 3×:

| | the bog (r3) | the wet sward | the river |
|---|---|---|---|
| Day | 54, 49, 42 | 56, 63, 47 | 30, 39, 36 |
| Night | 47, 52, 59 | 40, 51, 59 | 25, 34, 42 |

  In r2, the pool by night was 33, 44, 54, against the river's 25, 34, 42.
- The hollows' wet patches get the same treatment.
- **Snow hollows (optional item):** each now has a smaller second lobe low on the other side, so at 1× they read as
  beans and kidneys rather than coins.

Numbers (four field spots, r2 → r3). Winterfold specks are unchanged and still below pre:
- open ground, 3× day: 0.03 → 0.03;
- open ground, 3× night: 0.00 → 0.00;
- whole screen, 3× day: 5.75 → 5.75.

The March's open-ground block spread falls a little at 3× (3.29 → 3.10), because the pools are no longer dark holes.

Cost (r2 as landed against r3, builds side by side, machine load about 30):

| | r2 | r3 |
|---|---|---|
| Whole-map repaint, the March (mean of 4) | 12.7 s | 12.6 s |
| Whole-map repaint, the Winterfold | 13.4 s | 13.3 s |
| Startup to a usable title, cold (median of 3) | 2.89 s | 2.86 s |
| Startup to a usable title, warm | 2.42 s | 2.51 s |
| perf-scene, the March 3×, night (2 runs) | 52.6, 52.2 fps; ≤ 56 draws | 52.8, 52.8 fps; ≤ 53 draws |
| perf-scene, the Winterfold 3×, night | 59.6 fps, 38 draws | 59.5 fps, 43 draws |

## Second pass (r2), after the review of e2ea6714

The `-r2` sheets set e2ea6714 as it landed (left) against this pass (right). The same spots, seed and camera are
used, on today's main (with the forest agent's woods in both). The numbers add a third build, "pre": today's main with
e2ea6714 taken back out of the painter. That is the bar for specks.

| Sheet | What |
|---|---|
| `snow-field-r2.png` | The Winterfold: 3×, a 1:1 crop, 3× night and its crop, 4×, the other half by night, 1× |
| `fen-field-r2.png` | The March: 3×, a crop, the other half, 4×, night, 1× from both halves |
| `ice-r2.png` | A frozen pool beside the Long Ice's real frozen river: 3×, a crop, 3× night, 1×, 1× night |
| `fen-opening-r2.png` | The March's and the Mire's openings |

### Snow

- **Hollows are shapes now, not noise.** Each is one patch of frozen earth: an ellipse with a lobe off one shoulder and
  a clean, slightly ragged edge. It has a darker lip of turf along its windward (upper) edge, a few dead tussocks
  (blades apart, low contrast) and a stone or two. The snow around it is unbroken. There are fewer and larger ones:
  at most one per 112×80 px cell, 40–76 px across, in the low ground between drifts. They stay clear of trees, roads,
  rock, water, high ground and the bases, and decor stays out of them. There are 56 on the Winterfold. They carry no
  rim speckle either: even a one-pixel dusting along the rim measured as specks. The scattered bare-earth flecks,
  tussocks and stones of e2ea6714 are gone. At night a hollow reads as one darker shape.
- **Drifts are rises.** Each lee is as deep as the drift stands above its edge, so it tapers out at both ends. A lit
  crest line runs along the top of the lee (the windward side), above the blue.
- **A second set of drifts**, turned 30° toward the diagonal, lies on the widest fields (a slow field picks them).
  Neither set lies where the two meet, so no drift is cut off by the other.
- **Frozen pools read as ice, not water.** They are pale and valued just under the snow, with no ring round them. The
  bank shades the upper edge, and there is one crack in from the edge and two short sheen glints. The mere's own ice
  colours are teal, which the grade takes for water and darkens, so the pools use blue-greys like the snow's. Next to
  the Long Ice's frozen river (`ice-r2.png`), they are lighter than the river at 1× and 3×, day and night.
- **Fewer specks from main's own snow.** No wildflowers under snow: they showed as lone purple and brown pixels.
  Twigs are fewer, grey rather than dark, and gathered toward the woods.

### Fen

- **A wetness field**, 0 dry to 1 wet, with patches a few tiles to several across. It is two octaves of the noise read
  in each start's frame and summed over the starts, so each half is the other turned. The mean twin difference is
  0.018, because the March's starts sit a tile off exact symmetry. It is calm (0.5) on the build ground round each hall.
- **The sward follows it.** Low wet ground is darker olive, in two steps. Dry rises are pale straw: a half step, then
  straw. The edges are bent by a fine field.
- **Tufts follow it too.** Sedge density rises with wetness, from about 1 % of cells on the rises to two in five in the
  wet, clustered by a mid-scale field. In the wettest ground, reed beds of uneven stems stand up out of it.
- **More pools, a little larger**, and only in the wet. A pool's radius is now 1.4–2.5 tiles (it was 1.1–1.9), 55 % of
  spots are pools, and none sit on a dry rise. On the March, 51 of 61 spots are pools; on the Mire, 80 of 106.
  Boardwalks are unchanged.

### Numbers (the four field spots, mean; pre → e2ea6714 → r2)

**Specks** are islands of 3 px or fewer that sit 25 L\* or more off their 5×5 median, per 1000 art px. They are counted
on the whole screen, and on open ground only (pre's open snow, 4 px clear of anything dark, so tree edges drop out):

| Winterfold | whole screen | open ground |
|---|---|---|
| 4× day | 6.38 → 7.11 → **5.98** | 0.04 → 1.22 → **0.03** |
| 3× day | 6.06 → 6.74 → **5.75** | 0.04 → 1.07 → **0.03** |
| 4× night | 5.84 → 6.56 → **5.48** | 0.00 → 1.54 → **0.00** |
| 3× night | 5.60 → 6.25 → **5.26** | 0.00 → 1.35 → **0.00** |
| 1× | 6.61 → 7.17 → **6.32** | 0.08 → 0.99 → **0.07** |

Every row is below pre. On the whole screen the drop is the flowers and twigs; most of what remains is trees and
rock. On open ground, pre's snow was already almost speck-free, and r2 matches it while keeping the structure.

**Block spread** is the standard deviation of mean L\* over 4×4-tile blocks (64×64 art px), counted over each block's
open-ground pixels (pre's mask, so river and woods drop out):

| | Winterfold | the March |
|---|---|---|
| 4× | 2.41 → 3.35 → **3.34** | 1.51 → 2.12 → **3.32** |
| 3× | 3.22 → 4.01 → **3.84** | 1.70 → 2.88 → **3.29** |
| 3× night | 2.95 → 3.00 → **3.21** | 1.48 → 2.45 → **3.89** |
| 1× | 3.40 → 5.06 → **4.04** | 2.21 → 3.25 → **4.20** |

Over all blocks, river and woods included, the March's spread falls slightly (5.75 → 5.20 → 5.08 at 3×). The darker
wet ground sits closer to the river's value.

**Plain share** (plain2, 16 px cells, the reference from pre):

| | pre → e2ea6714 → r2 |
|---|---|
| Winterfold 4× | 18.0 → 13.4 → **11.7 %** |
| Winterfold 3× | 13.5 → 10.5 → **8.0 %** |
| March 4× | 14.4 → 10.3 → **6.5 %** |
| March 3× | 18.1 → 11.8 → **7.9 %** |

The openings (plain.py, pre → e2ea6714 → r2) are March 26.0 → 21.6 → 24.4 % (3×: 28.7 → 24.0 → 25.5), Mire
25.1 → 22.0 → 23.7 % (32.1 → 27.7 → 29.7), and the Vale 8.2 → 8.2 → 8.2. The openings give back a little of e2ea6714's
gain: the build ground round a hall is calm by design now, where e2ea6714 strewed sedge evenly over it.

### Verdict by eye

- **Snow:** the field has a few large shapes: drifts that rise and taper, two directions on the open fields, and
  hollows that read as ground. There is no static at night. The frozen pools read as ice you could walk on.
- **Fen:** wet and dry now shape the March over several tiles. The dark olive lows hold the pools and reeds, and the
  straw rises are sparse.

### Open

- The hollows are still near-ellipses at 1×. The lobe helps, but a few read as coins.
- The straw rises can look a little grey at 3×, because the theme's greying of non-green ground takes some of the
  yellow.
- The fen's rule (pools of water on walkable ground) sits against the new rule that walkable ground must never look
  blocked. The fen pools are small and kept off build space, but if the rule covers them, they want the frozen pools'
  treatment.

### Cost (e2ea6714 as landed against r2, builds served side by side, load 40–130 from other sessions)

| | e2ea6714 | r2 |
|---|---|---|
| Whole-map repaint, the Winterfold (mean of 4) | 14.0 s | 14.0 s |
| Whole-map repaint, the March | 13.9 s | 13.5 s |
| Whole-map repaint, the Vale (control) | 13.8 s | 14.1 s |
| Startup to a usable title, cold (median of 3) | 3.09 s | 3.08 s |
| Startup to a usable title, warm | 2.78 s | 2.75 s |
| perf-scene, the Vale 3×, day | 58.2 fps, 43 draws | 56.8 fps, 50 draws |
| perf-scene, the Vale 3×, night | 59.1 fps, 47 draws | 58.8 fps, 46 draws |
| perf-scene, the Winterfold 3×, night | 57.3 fps, 44 draws | 57.9 fps, 33 draws |
| perf-scene, the March 3×, night (3 runs) | 52.2, 50.8, 49.8 fps; ≤ 59 draws | 48.3, 47.0, 53.5 fps; ≤ 54 draws |

Repaint holds: the wetness field is one value per tile corner, built once, and the hollows cache their cell. Nothing
runs per frame. The Vale's swing between two identical paints (1.4 fps by day) is the noise floor for the perf rows.

## First pass (e2ea6714)

Before is main at the round's start (`ebead5a`), left; after is this work, right. The shots are the same spots on the
same seed: two field spots per map away from the bases (seat 0's and seat 1's half, at 45 and 80 tiles out), at 4×,
3× (day and night) and 1×; and the openings from round 9's set. Everything lives in `src/world/PixelTerrain.ts`
(the painter) and one stamp in `src/pixel/props.ts`; no sim code, no tree code.

| Sheet | What |
|---|---|
| `snow-field.png` | The Winterfold's open snow: 4×, 3×, a 1:1 crop of 3×, the other half, night, 1× |
| `fen-field.png` | The March's meadow, the same rows |
| `fen-opening.png` | The March's and the Mire's openings (build space round the hall stays plain on purpose) |
| `fen-boardwalks.png` | Four of the boardwalk hollows (after only: they're new), 4×, 3×, 3× night |

## 1. Snow

- **Drifts**, long and wind-laid east–west, each with a blue lee under its crest and a pale foot band so it reads
  as a rise lit from the north, not a groove.
- **Lee of high ground**: blue shade below cliffs and rises.
- **Wind-scoured hollows**: frozen earth showing through in flecks, straw tussocks and stone clumps.
- **Fox trails**: a line of alternating prints that wanders and fades.
- **Frozen pools**: a few small ice ovals in the low ground, clear of roads, water, cliffs, rises, trees and the bases.

Undifferentiated share (plain2, 16 px cells, the four field spots): 4× **18.8 → 14.1 %**, 3× **14.6 → 11.2 %**.

Verdict by eye: the plain has shape now: drifts and hollows break the field at 3× and 4×, and the blue lees still read
at night. At 1× it reads as soft banding rather than texture, which is the scale it should be. Open: the hollows'
bare-earth patches are a little blotchy up close, and the drifts all run the same way (wind from one side is
deliberate, but a second family at an angle would break the rhythm on the widest fields).

## 2. The fen (all swamp-theme maps: the March, the Mire, the Wheel)

- **Pools of standing water**, an inky middle, a reflected bank under the north edge, a sky streak, reed beds on
  their shores, and the shader's water sway.
- **Wet hollows**: darker peat ground with hummocks, bog cotton, and water opening in the lowest parts.
- **Boardwalks**: a few old planks across a hollow where a path or road runs near it.
- **Sedge clumps** across the meadow, and broad wet and dry patches in the sward.
- **Placement**: seeded and mirrored per seat (each spot has its twin in the other half); never within 13 tiles of a
  hall, nor near mines, villages, lairs, leys or ruins; only on open grass or marsh at one level, off paths. Decor
  stays out of them. The spots are paint only: no passability or build rule changes, so mapcheck is unchanged.

Undifferentiated share on the March (field spots): 4× **14.4 → 10.0 %**, 3× **18.4 → 11.9 %**: the Vale's level
(about 11 %). The openings move less, because the build space round the halls gets only the sedge and the wet and
dry sward: March 26.1 → 21.8 % (3×: 28.9 → 24.2), Mire 25.1 → 21.9 % (31.8 → 27.4); the Vale, untouched, 8.0 → 7.8.

Verdict by eye: the meadow is a fen now: water, peat and sedge break it at every zoom, and the pools read as water
(they glint and sway). Open: the boardwalks are small at 3× and could run longer; the openings are still the flattest
ground on these maps, by design (build space).

The 16 px measure undercounts change at this scale: a drift or a hollow is 100 px across, and its inside still counts
as plain cells. Judge the sheets.

## Cost

The machine ran at load 40–75 from other sessions throughout, so take small differences as noise. Builds of main
and this work, served side by side; the whole map repainted twice per run, two runs each:

| | main | this |
|---|---|---|
| Whole-map repaint, the Winterfold | 12.9 s | 13.9 s (+8 %) |
| Whole-map repaint, the March | 12.7 s | 14.1 s (+11 %) |
| Whole-map repaint, the Vale (control) | 13.4 s | 13.4 s |
| Startup to a usable title, cold (3 runs) | 3.8 s | 4.0 s |
| Startup to a usable title, warm | 3.5 s | 3.3 s |
| perf-scene, the Vale 3×, day | 58.7 fps, 48 draws | 58.3 fps, 41 draws |
| perf-scene, the Vale 3×, night | 58.5 fps, 52 draws | 58.8 fps, 44 draws |
| perf-scene, the Winterfold 3×, night | 59.5 fps, 45 draws | 59.1 fps, 38 draws |
| perf-scene, the March 3×, night | 50.5 fps, 54 draws | 49.3 fps, 54 draws |

The painting is per pixel at paint time, cached in the terrain texture; nothing new runs per frame and nothing adds
a draw. The terrain texture is the same at every zoom and at night (night is the screen-wide grade), so the repaint
cost doesn't depend on either. The March's 50 fps is main's too: its fight is heavier in the sim.
