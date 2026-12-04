# R11 minimap: a map on every theme, starting with the Winterfold

On the Winterfold, the minimap read as black-and-white static. There were two causes, and both were in how the minimap sampled the painting:

- **Woods were one fixed olive on every theme**, `lift(grade(70,104,56))`. Pine-dark on snow, they read as ink blots. On the Hearthmouth's ash they were green where the field shows black snags, and on the Tithefields they were green where the field shows rust.
- **The ground was one pixel per tile**, so it picked up the snow's grain, flowers and crowns' needles. The `lift` then clipped every light value to paper white.

## What changed (`src/ui/HUD.ts` minimap draw, `PixelTerrain.tileColors`)

1. **Each tile is the painting's mean.** That is four pixels along one row, a quarter of the way down or three quarters by turns, sampled for the whole map in one pass inside the painter. It replaces the old point sample.
2. **Woods are one flat colour per map:** the hue of the painted woods at a fixed share of the open ground's value (`WOOD_VALUE = 0.55`, about what the Vale's woods measure painted, 0.54). This is one rule for every theme: forest woods stay dark green, the snow gets slate spruce, the swamp dark olive, the ash charred grey, the stubble rust. Each sits a clear step under its ground and never at ink.
3. **`lift` eases the lights under a ceiling of 232** instead of clipping at 255. The darks keep ×1.45 + 14, so the snow sits a step off white and keeps its cold tint. Unit dots keep their old lift (`liftCss`), so their colours have not moved.
4. The grade memo is a 6-bit-per-channel typed array, and pixels are shaded in one pass.

## Speckle: lone pixels per 1000 minimap px

A lone pixel is one that differs from all four of its neighbours by more than ΔE 12. The canvas is measured as the HUD draws it at 1080p (214 px), with the same lines of men and beasts on both builds. `reveal` is the whole map seen; `fog` is half a minute in.

| Map (theme) | reveal before → after | fog before → after |
|---|---|---|
| **winter (snow)** | **78.1 → 27.2** | 7.9 → 1.3 |
| longice (snow) | 64.6 → 27.3 | 10.6 → 2.4 |
| vale (forest) | 81.1 → 38.0 | 4.0 → 0.4 |
| crown (forest) | 62.6 → 26.5 | 3.5 → 0.3 |
| ring (forest) | 39.4 → 15.8 | 1.8 → 0.1 |
| moot (forest) | 57.1 → 23.5 | 4.3 → 1.0 |
| march (swamp) | 58.2 → 21.6 | 0.5 → 0.1 |
| mire (swamp) | 61.4 → 23.0 | 1.7 → 0.6 |
| wheel (swamp) | 58.6 → 23.8 | 3.2 → 1.3 |
| waste (wasteland) | 48.6 → 22.5 | 1.6 → 1.3 |
| sherds (wasteland) | 58.7 → 29.9 | 2.9 → 1.3 |
| tithe (autumn) | 69.3 → 44.0 | 7.3 → 3.0 |
| hearth (volcanic) | 43.0 → 24.7 | 1.6 → 0.6 |

The colour-blind palette gives the same numbers to within 0.2 (`cb/speckle.json`). Every map falls by half or more.

## Cost

These are in-page medians from the production builds of main and of this change, run alternately in one browser at 1080p. The minimap is 214 px.

| | main | after |
|---|---|---|
| `drawMinimap` (the timer's draw, 12 a second) | 0.17–0.21 ms | 0.17–0.22 ms (unchanged code; within noise) |
| `renderTerrain` (the ground resample, when the map changes) | 1.80–2.62 ms | 1.64–1.98 ms |

Two variants were tried and rejected for cost. Two rows per tile measured 17.7 speckle on the Winterfold but cost +1 ms. Eight pixels in a row cost +0.3 ms for 1–5 less speckle.

## Files

- `overview.png`: every map's minimap at 1:1. Rows 1 and 3 are before, rows 2 and 4 after. Row 1–2 order: vale, winter, march, waste, crown, ring, moot. Row 3–4 order: longice, mire, tithe, wheel, hearth, sherds.
- `sheets/<map>.png`: each map's minimap at 1:1 and at 3× nearest, before on the left and after on the right. The rows are the whole map seen, fogged (explored and unexplored), and at night. The minimap isn't graded by the hour, so the night row matches the day one. Numbers are in `sheets/speckle.json`.
- `cb/<map>.png`: the same with the colour-blind palette, on one map per theme.
- `hud/<map>-{before,after}.png`: the real 1080p HUD at night with the map revealed, one map per theme (vale, winter, march, waste, tithe, hearth). `hud/winter-fogged-*.png` shows the Winterfold by day, as a side sees it half a minute in.

Re-run with `tools/audit/minimap.mjs` and `tools/audit/minimap-sheet.py` (see `tools/audit/README.md`).

## Verdict by eye

- **Winterfold:** it now reads as a map at 1×. The slate woods sit a clear step under the off-white snow, and the frozen river, the mere, the roads' umber lines and the rock bands each stay distinct. Buildings, the neutral sites (outlined blocks) and the dots stand clear on both the snow and the woods, because each has an ink edge.
- **The Hearthmouth:** it gains the most after the snow, with charred grey woods instead of green.
- **The Tithefields:** the woods are rust instead of green, which matches the field. Its stubble stays the bright straw it was.
- **Forest maps:** they barely move, apart from losing the flower specks.
- **Fog:** unexplored ground keeps the same dimming rule (×0.26), so the lie of the land still shows faintly.

**Still open:**
- The Winterfold's woods are genuinely ragged at tile scale, so some edge speckle stays. That is map data, not sampling.
- The Tithefields' saturated straw ground is unchanged; it is the painting's own colour.
