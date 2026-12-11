# Shots at 2×

Every shot in flight is drawn at the units' 2× texel (the field audit's item 9). This covers arrows, spears, the Town
Sentry's fire arrow, the Company's lead ball, the fireball, the thrown axe's four frames, stones, the cannonball, the
Lobber's shell and each people's mote. Before, they were 1× art (MiniWorld's 16 px sheets and our code), each art
pixel two texels wide.

## How

- **Atlas:** `src/fx/Shots.ts` builds its atlas at 2× (ours, nearest-doubled), then lays the redrawn cells
  (`public/gen/fx/shots.png`) over it once that loads. It is still one texture and the same two batches, so a volley
  is still two draw calls. The trail stroke and the shadow stay ours, doubled.
- **Inputs:** `tools/gen-art/shots/atlas.mjs` lifts the live atlas from a running game (`src/atlas-1x.png`).
  `shots.py pack` lays every cell, 2× and spaced, into one sheet per call (`in/`).
- **Calls:** two `edit_image_pro_flash` calls on seed 7, without palette correction (`raw/`), 12 generations in all.
  `all` redrew everything. `spear-axe` redrew the spear, whose shaft came back dark and snapped to ink, and the first
  two axe frames, which sat in a cloud of smoke.
- **Install:** `shots.py install` snaps each texel to the nearest colour ours has within two texels of it. The new
  shapes keep our palette, and no colour carries from one shot onto the next. The arrow, the spear and the fire
  arrow may also take the atlas's light steel greys. Ours has only white and ink near an arrow's tip, so the iron
  head snapped white, and at 3× the shaft read as a dumbbell. The snap then writes each cell where Shots.ts has it;
  a later call's cells replace an earlier one's.
- **Credit:** the arrow, the spear, the fireball, the axe and the fire arrow are redrawn from MiniWorld (CC0). The
  credit is in `public/mw/LICENSE.txt`.

## How they read

The plates come from `tools/audit/shots-plate.mjs`: a paused game with one of every shot laid in fixed places
among a few archers. They show main on top and this below.

- **`day-6x.png`, `night-6x.png`:**
  - The arrows show a head and fletching, where main's read as a stubby bar.
  - The fireball is a flame, and the axe frames are a steel head on a haft.
  - The motes and stones keep their colours, rounder.
  - At night all of them hold their values.
- **`day-3x.png`:** the same at the opening zoom, where the change is small.
- **`atlas.png`:** the atlas, ours doubled (top) over the new (bottom).

## Cost to run

The same texture count and draw calls; the atlas is 256×64 instead of 128×32. In the perf scene (600 units at night,
`--uncapped --runs 3`, the builds alternated, load 31–47), main ran 84.1 fps mean and GPU 1.68–1.74 ms, and this build
87.2 fps and 1.66–1.73 ms. Both drew 52–61 calls. That is the same within the noise.
