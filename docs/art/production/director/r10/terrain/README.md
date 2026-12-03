# R10 terrain: snow with shape, a fen with water in it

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
