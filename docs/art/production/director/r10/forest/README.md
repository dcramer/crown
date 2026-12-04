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

# Second pass (r2): the Winterfold

The review of c805a92e kept the edge work and the Vale and March pinewoods. It sent the Winterfold back: at 1× its woods had gone to ink, the snow on the canopy was gone, the bare third didn't show, and the snowy broadleaf wood read as a quilt of one crown to a tile.

## What changed

- **Spruce:**
  - It is lifted a step: the crown ramps under snow are now × 0.72, where r1 had 0.68.
  - Every tier carries a cap of snow along its upper flanks, two or three rows deep, deep at the trunk and thin toward the tips. Each cap has its own reach and is broken along its length. The tier's underside stays on the darker steps, so each tier reads as a white chevron over a dark bough.
  - The snow is a step lighter (`SNOW_LIT` 0xb8c0ca, `SNOW_SHADE` 0x8e98a6). It stays grey, so the winter tone keeps it as snow.
- **Snow-laden broadleaves:** three lit steps take snow, not two, and the rim is up to three deep.
- **Bare trees:**
  - They use the dead-wood ramp, and their twig haze is light and sparse. Before, it was dense and dark and read as one more crown.
  - Snow lies only on the main limbs, above the fork.
- **The wood's floor in winter** is snow in the canopy's shade (`SNOW_FLOOR`), not litter. Every gap was a black hole before.
- **The sunward rim** brightens by 1.03 in winter (1.12 elsewhere). At 1.12, snow there burned to cream.
- **Inside a broadleaf wood:**
  - The crowns no longer stand one to a tile. 14% of tiles are a great crown (r 12–13) that overtops the rest. 22% are two small crowns (r 6–8), and 10% are one small crown with the floor showing round it.
  - Each crown stands off the lattice by its own amount.
  - This happens only on tiles with wood on all eight sides. A crown near open ground keeps r1's place in the row, so the edge numbers hold.
  - This reaches every map's broadleaf woods, so the Vale, March and Cinderwaste sheets are redone too.

## Numbers

`tools/audit/woods.mjs` now also reports these two measures:

- **lattice:** over every tile deep in a wood (all eight neighbours trees), in the painted terrain at 1 px a pixel, the luminance autocorrelation at the tile's period (16 px) across and down (`r16x`, `r16y`). It also reports the power at that period against noise (`h16x`, `h16y`; 1 is none).
- **tone:** on the 1× shots, over the wood's pixels (found by painting the canopy magenta for one frame):
  - mean L*;
  - the share that is snow-valued (within 12 L* of the open snow's median).

**Winterfold tone at 1×** (south / side scene):

| | mean L* day | mean L* night | snow share day | snow share night |
|---|---|---|---|---|
| before r1 | 30.1 / 30.2 | 23.3 / 23.5 | 0.158 / 0.180 | 0.239 / 0.321 |
| r1 | 16.4 / 16.4 | 13.2 / 13.1 | 0.069 / 0.079 | 0.111 / 0.150 |
| r2 | 27.0 / 27.5 | 20.2 / 20.6 | 0.175 / 0.221 | 0.247 / 0.302 |

**Lattice** (`r16x`, `r16y`, `h16x`, `h16y`):

| map | before r1 | r1 | r2 |
|---|---|---|---|
| Winterfold | 0.086, 0.091, 3.46, 7.27 | 0.043, 0.063, 2.37, 4.80 | 0.021, 0.041, 2.03, 3.18 |
| Vale | 0.080, 0.082, 3.13, 5.91 | 0.051, 0.067, 2.92, 4.76 | 0.022, 0.047, 2.75, 2.90 |
| March | 0.081, 0.081, 3.22, 5.65 | 0.050, 0.069, 2.93, 4.55 | 0.027, 0.048, 2.82, 2.78 |
| Cinderwaste | 0.081, 0.077, 3.46, 4.86 | 0.056, 0.064, 3.03, 3.94 | 0.031, 0.051, 2.88, 2.54 |

**Edge straightness** (`straight4` / `straight8`):

| map | r1 | r2 |
|---|---|---|
| Winterfold | 0.058 / 0.193 | 0.059 / 0.192 |
| Vale | 0.070 / 0.203 | 0.069 / 0.201 |
| March | 0.069 / 0.191 | 0.069 / 0.191 |
| Cinderwaste | 0.071 / 0.196 | 0.071 / 0.196 |

## Sheets

The sheets are `winter-`, `vale-`, `march-` and `waste-before-after-r2.png`.

- The Winterfold sheet has three columns: before r1, r1 and r2.
- The others have two: before r1 and r2.

The rows are south 4× by day and at night, side 3× by day, south 1× by day, and side 1× by day and at night. `woods-r2.json` holds the numbers and the spots.

## Verdict by eye

- **The Winterfold at 1×:**
  - It is a grey-blue conifer wood under snow, between the old grey and r1's ink.
  - Snow shows on the boughs, the bare trees show as pale limbs over snow, and the gaps show snow, not black.
  - At night it reads as wood, not silhouette.
- **4× south:** each spruce is a stack of snowy chevrons, not a streak.
- **The broadleaf woods:** the quilt is broken by crowns of three sizes and gaps. The Vale and March read much as in r1 at a glance, with less of a grid.

## Gates (r2 against r1's build)

- `mapcheck`: identical to r1 apart from its timing line. No tree tile moved.
- perf-scene at night (vale, 600 units): r1 57.0 fps, 12.0 ms of work, up to 46 draws; r2 57.7 fps, 11.9 ms, up to 50 draws.
- Full-map repaint, median of 3:
  - winter: 9016 → 8543 ms;
  - vale: 9153 → 9345 ms;
  - march: 11442 and 11649 → 12101 and 11790 ms over two runs.

  That is within noise.
- Startup, median of 3, title usable: cold 4496 → 4200 ms, warm 3906 → 3718 ms.
- Teamcheck: 0 flagged. `npm test`: 237 of 237 pass.

## Still open

- `straight4` on the Winterfold is 0.059, against r1's 0.058. That is one step of the metric's rounding, and `straight8` is lower.
