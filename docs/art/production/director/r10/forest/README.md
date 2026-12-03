# Round 10: forests read as walls

The brief came from the review's `c-winter-forest.png` and `42-winter-*.png`. The Winterfold's pinewood was flat bands of one pine seen edge-on, with a hard straight edge and no depth. Its broadleaf woods were blue-grey lumps, the heaped boulders an older comment already complained of.

## What changed

All of it is paint: `src/pixel/trees.ts` and `woodTile()` in `src/world/PixelTerrain.ts`. No sim data changed.

- **The rim frays.**
  - The near (south) edge is whole trees with trunk and shadow, from sapling to full. They stand singly, in pairs or as the odd dead tree.
  - On every side the line steps by up to half a tile: a tree stands back (the wood's floor shows in front of it, still on its own tile) or reaches a few pixels out.
  - On a flank, a pinewood's outer pine sometimes steps in, steps out, or is missing.
- **The fringe.** About 45% of open tiles beside a wood get saplings and brush, placed toward the wood. They are shorter than a man and stay out of the canopy mask, so a unit walking past stands over them, not behind them.
- **Depth and variety.**
  - A tile of pinewood holds one great spruce, two pines, or three young ones. The young ones sit a step darker, in the shade of the tall.
  - Each pine has its own value and its own place. Before, the pines shared the tile's jitter and stood in columns.
  - Each tier's top is lit, so a pine reads as boughs seen from above, not as a streak.
  - One tree in ten is of the other kind.
- **Winter.**
  - A third of the broadleaves stand bare: limbs, a haze of twigs, and snow on the main limbs.
  - The rest are snow-laden, with snow on their upper rims and lit tufts.
  - The spruce body is a value darker (the crown ramps × 0.68), with snow lying on its upper tiers.
  - The snow is grey, not green, so the winter tone keeps it as snow and does not tint it blue-green.
- **Placement** is all `hash2` of tile coordinates. The terrain seed is fixed (`TERRAIN_SEED`), so every machine draws the same wood.

## Constraints kept

- **Pathing.**
  - Every tree tile still stands a tree on its own ground.
  - Nothing taller than a sapling stands on open ground.
  - A crown that steps out overhangs at most 6px, and the canopy x-ray handles a man under it.
  - `node tools/mapcheck.mjs` gives the same output as main, apart from its timing lines.
- **Draws.** Trees are still baked into the terrain. perf-scene at night (600 units, vale, two runs each, A/B, loaded machine):
  - main: 50.1 fps, 13.4 ms of main-thread work, up to 52 draws;
  - this branch: 53.3 fps, 12.7 ms, up to 46 draws.
- **Paint cost.**
  - A full-map repaint, median of 3 on production builds:
    - winter: 9174 → 8835 ms;
    - vale: 10024 → 10184 ms;
    - march: 11511 → 11623 ms.

    That is within noise.
  - Startup (`--startup`, three runs a side, load 88–103) is also within noise:
    - title usable, cold, median: 5074 → 5310 ms;
    - title usable, warm, median: 4093 → 3707 ms.
  - The stamp pools roughly double (about 50 stamps), all built once.

## Edge straightness

`node tools/audit/woods.mjs out/ --url … [--maps …]` measures this. It takes the painter's canopy mask at 4px cells and fills gaps inside a wood smaller than four tiles. It counts edge cells: wood with open land beyond, per facing, ignoring lone trees. **Straight** is the share of those edge cells lying on a run that holds within ±4px (`straight4`) or ±8px (`straight8`) of one grid-aligned line for three tiles (48px) or more.

| map | straight4 before → after | straight8 before → after |
|---|---|---|
| Winterfold | 0.088 → 0.058 | 0.219 → 0.193 |
| Vale | 0.093 → 0.070 | 0.226 → 0.203 |
| March | 0.087 → 0.069 | 0.214 → 0.191 |
| Cinderwaste | 0.093 → 0.071 | 0.226 → 0.196 |

The north edges moved most: winter `straight4` N went from 0.158 to 0.075. The ±8px number moves less because the wood's outline is the tile layout, which is sim data and stays. The metric measures the outline only. Most of the wall read came from inside the wood (uniform spires, the same value, columns), which only the sheets show.

## Sheets

The sheets are `winter-`, `vale-`, `march-` and `waste-before-after.png`, before on the left. They show the same scenes: the biggest wood's south edge and its west or east edge, at 4× and 3×, by day and at night, plus 1×. `woods-before.json` and `woods-after.json` hold the numbers and the spots.

## Verdict by eye

- **Winterfold:** fixed. Dark spruce under snow ledges, bare and snow-laden broadleaves, and a stepped edge with trunks at its foot. At 1× it reads as conifer forest, not grey lumps.
- **Vale and March pinewoods:** better. The edge steps and the spires no longer stand in columns. The interior is still a dense dark stand, which is right for a pinewood.
- **Night:** the winter wood goes darker than before. It reads as a silhouette with faint snow, and less depth shows.
- **Night Elms' groves:** don't share this code (`src/pixel/elms/trees.ts` is the faction's buildings), so they were left alone.

## Still open

- Lone trees and pairs standing well off a wood need tree tiles there, which is map data.
- The dark litter floor still marks the tile edge where a rim tree stands back.
