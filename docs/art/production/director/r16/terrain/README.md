# r16 terrain: cliffs and the mire

Two fixes from the 1080p fight audit. Both are in `src/world/PixelTerrain.ts` and paint only, with no sim or draw-call change.

## Cliffs

Before, the rim was a ruled line and the face was small even courses. Together they read as a palisade.

- **The face:** two or three tiers 6-13 px tall, a lit ledge over a shadowed foot.
  - Each tier is built of blocks of uneven width.
  - Each block is split into a sunlit plane (upper left) and a shaded one.
  - Tiers step at faults along the cliff, and their edges jog a pixel every few columns, so they never run ruled.
  - There are sparse joints and the odd leaning crack.
- **The rim:** warped down the column into notches and spurs, with shadow under the runs that jut out. The lip is wider and lit.
- **The foot:** ragged, with boulders fallen at it in the face's shadow. These are stamped props on the ground tile below a south face.
- **Unchanged:** the footprint, the palette (`HIGH.face`, `cliffLip`, `cliffCrack`) and the impassable read.

The rim warp, run widths and fault offsets vary only along x, so they are made once per column in the constructor (three typed arrays) rather than per pixel.

## The mire

The "fallen stones" were the Marsh ground's pools. A lit north rim over a dark south one made them read as raised stones.

- The pools are now sunk: the bank's shadow lies across their north edge, they show grey sky with a streak of sheen, and a ring of dark wet mud surrounds them.
- The bog ends on a line: a lit sward lip, then a wet-mud margin a pixel or two wide.
- Reeds are thickest along that edge.
- The wet ground near the pools catches short sheen streaks.

This branch also changes the Mirefields, since its marsh uses the same painter. Its pools are paler and streaked and have an edge line. Weigh that against ART-AUDIT's rule that walkable ground never looks blocked.

## Plates (main on top, branch below)

All plates are from the Sundered Vale, seed 7. The cliff spot is tile 230,188 and the mire is tile 76,76. Day is t=120 and night is t=465, with the HUD hidden. 1× is the full 1080p frame; 2× and 3× are a 960×540 centre crop. 3× is the default play zoom.

- `cliff-day-1x.jpg`, `cliff-day-2x.png`, `cliff-day-3x.png`
- `cliff-night-1x.jpg`, `cliff-night-2x.png`, `cliff-night-3x.png`
- `mire-day-1x.jpg`, `mire-day-2x.png`, `mire-day-3x.png`
- `mire-night-1x.jpg`, `mire-night-2x.png`, `mire-night-3x.png`

## Perf

The figures are production builds A/B against main, on the dev box under a machine load of 8-9.

| | main | branch |
|---|---|---|
| repaint, cliff-heavy rects (min of runs) | 75.2 / 75.5 ms | 78.4 / 79.3 ms |
| repaint, cliff-heavy rects (dev server) | 72.5-77.4 ms | 74.9-79.0 ms |
| repaint, marsh rects (dev server) | 61.5 / 62.6 ms | 62.2 / 62.9 ms |
| full-map repaint (median) | 5355 / 5687 ms | 5934 / 6365 ms |
| background painting done | 6.9-9.1 s | 7.0-7.8 s |
| perf-scene fight: fps / main thread | 54.0 / 7.4 ms | 51.8 / 7.7 ms |
| perf-scene: terrain per frame / draws | 0.10 ms / 47-48 | 0.09 ms / 45 |

- Cliff rects run about 4% slower and marsh rects hold.
- The full-map repaint numbers drifted between runs under the load.
- Background painting still finishes well inside the minute.
- The fight's fps gap is sim-step noise: terrain per frame and the draw count did not grow.
