# Round 15: the other maps

Earlier passes covered only the Vale. This round makes the same pass on every other map in `src/world/maps.ts` (15:00, the next night, and the biggest fight, all at 1×). The three worst reads were fixed. Every plate shows main on the left and the branch on the right.

## 1. Pale warm ground read as snow at night

The night grade took every pale ground to the same moonlit slate. Straw, sand and dust then sat as bright as moonlit snow, so the Tithefields and the Cinderwaste looked snowed over.

The fix is in the grade (`src/render/Renderer.ts`). Pale warm ground now sits a step darker under the moon and keeps a trace of its own hue under the cold cast. Snow, which is paler still, is outside the mask, and so is every building and unit. Daylight is unchanged.

Median night ground luma, main → branch:

| Map | Main | Branch |
|---|---|---|
| the Tithe | 101 | 78 |
| the Cinderwaste | 85 | 75 |
| the Sherds | 88 | 75 |
| the Winterfold | 102 | 101 |
| the Vale | 54–57 | unchanged |

Plates:
- `night-ground-1x.jpg`: the Tithe, the Waste, the Sherds and the Winterfold.
- `tithe-night-2x.jpg`: the Tithe's hall.

## 2. The Hearthmouth's melt read as stained glass

The melt was even Voronoi cells, each outlined in the same bright orange, with flat tan panes between them. The fix is in `lavaAt` (`src/world/PixelTerrain.ts`):
- The plates are domain-warped.
- A heat field rises from the shore toward the middle. It widens the cracks and breaks the crust into rafts on open melt in the middle. At the margins the cracks cool to dull red hairlines, and the colder plates sit darker.

Plates: `lava-day-1x-at2.jpg`, `lava-night-1x-at2.jpg`.

## 3. The Long Ice's river read as a screen print in the rain

The river had two faults, both fixed in `iceAt`:
- A 2 px ordered dither stippled the whole sheet. It is now broad tones, with only their edges frayed.
- Sheen streaks were ruled across the whole river at one slant. They are now pale polished patches, with the odd short glint of its own length and slant.

The cracks, the frosted lip, the drift snow and the black ice are unchanged.

Plates: `ice-day-2x.jpg`, `ice-night-2x.jpg`, `ice-day-1x.jpg`.

## Seen, not fixed here

- **Bitterium** (`src/render/CrystalOverlay.ts`) is neon lime shards, the most saturated thing on any map. Routed to the Gnash owner.
- **Melt drains** turn tan at night, from the grade's tan pull. Left for a later round.

## Cost

Measured with `perf-scene --night` on the Vale, in production builds, in both orders: main ran at 58.8/58.5 fps with the GPU at 1.03/1.03 ms; the branch ran at 59.0/58.8 fps with the GPU at 1.07/1.08 ms. Draws and main-thread work were the same. The terrain changes cost paint time only on the Hearth and the Long Ice.
