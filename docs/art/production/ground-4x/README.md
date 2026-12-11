# The ground's cliffs and bridges at 4× (2026-12-10)

From the field audit's item 5 (`director/r23/field-audit/`): the towns and the men are drawn at 32 texels a world unit,
but the ground and everything painted into it at 8 (the shader's EPX smooths it to 16). Cliffs and bridges show it most.
That left two routes to measure.

## The two routes, measured

**(b) Paint the ground at 16.** A throwaway build with the painter's tile at 32 pixels instead of 16, A/B against main
at load 40 to 43 (the measurement script is in the maps session's scratchpad):

| | main (8 a unit) | at 16 a unit |
|---|---|---|
| the ground texture | 4096², 64 MB on the CPU and 64 MB on the GPU | 8192², 256 MB and 256 MB |
| paint of the whole map (64 chunks timed, ×1024) | 7.7 to 14.0 s | 42.4 to 46.0 s |
| underpaint at startup | 52 to 94 ms | 121 to 184 ms |

The background painter gets 5 ms a frame. At 46 s of paint that is two and a half minutes at 60 fps, against the
one-minute budget, and +384 MB in all. That is before any art: every size in the 4,300-line painter is in its own
pixels, so the same ground at 16 means redrawing all of it. **Not taken.**

**(a) Sprites over the ground.** Fine pieces laid flat over the painted ground (`render/GroundSprites.ts`), shown where
the frame has 4 texels an art pixel (the opening zoom and closer). At the wider zooms the painter's own drawing shows.
It costs one draw and no painting. The atlas is about 10 MB on a map with bridges, nothing on a map without. **Taken.**

## Bridges: done in code

A map has three or four bridges at any angle (−45° on the Vale, 118° and −160° on the March). Generated pieces would have
to be rotated, and rotated pixel art breaks into stairs. Instead the painter's own bridge (`PixelTerrain.bridgeArt`) is
drawn again on the fine grid: the same function with a detail level, so it stays the same design. Its straight lines
are crisp at any angle, and each plank is drawn in the round: a lit edge, a shaded edge, a two-texel seam, grain, nail
heads, and a paler worn stretch down the middle. The painter's own drawing is unchanged at the wider zooms.

The bridges are drawn after the first frame, 3 ms a frame (0.5 s in all for a map's bridges at load 41). A burnt or
rebuilt bridge is drawn again the same way.

Plates (main on the left, this build on the right):

- `bridge-vale-6x-day.png`, `bridge-vale-6x-night.png`: the opening zoom.
- `bridge-march-6x-day.png`: the opening zoom.
- `bridge-march-4x-day.png`: a stone landing.
- `bridge-vale-2x-day.png`: the wide zoom, where the painter's own bridge shows, unchanged.

### Checks

- **Perf** (`tools/perf-scene.mjs --scale 6 --uncapped`, two runs alternated, production builds, load 25 to 27): main
  112.6 fps and 8.1 ms of main-thread work; this build 118.7 fps and 7.7 ms; 46 draws on both.
- **Startup:**
  - Title, three runs alternated: main 5.35 s cold and 4.80 s warm; this build 4.70 s and 2.63 s.
  - Game page CPU to the first frame (the smoke's measure), four runs alternated at load 45 to 49: main's median 5.19 s
    (4.87 to 5.93); this build's 5.40 s (5.12 to 5.93). That is within the noise, and both fail the 4.5 s cap at this
    load, as the field audit found for main.
- **Tests and bans:** typecheck, `npm test` 344/344, determinism:ban, sim:boundary. The smoke run passes everything
  but `startup: game`, for the load as above.

## Cliffs: a spec for generation

A cliff is a run of south-facing rock with flanks and corners, following a curved contour. That is a set of pieces placed
along the cliff tiles, the way AoE2 draws its cliffs. The painter keeps drawing its cliff underneath, for the wider
zooms and as the ground round the pieces.

**Density:** 4× (32 texels a world unit, 64 a tile), like the redrawn towns.

**Light:** as the painter's. The sun stands south and a little west: south faces are seen and lit, west-facing flanks
are lit, east-facing ones are in shade, and north edges show only a lit rim (the drop faces away from the camera).

**Every piece:**

- A transparent background.
- The plateau's lip on top: grass on the green maps, snow on the Winterfold.
- The ground below left clear, so the painter's lowland and the cliff's cast shadow show.
- Ragged left and right ends, so neighbours overlap by a third of their width without a seam.

**Sources:** our own cliffs at 1× in this folder.

- `cliff-src-vale-1x.png`: 24 by 12 tiles round the Vale's longest south face, with a flank and an inner corner.
- `cliff-src-winter-1x.png`: the same on the Winterfold.
- `cliff-src-waste-1x.png`: the same on the Cinderwaste.
- `cliff-vale-6x-day-now.png`: how the Vale's looks at the opening zoom now.

| Piece | Size (texels) | Variants | What |
|---|---|---|---|
| South face | 96 × 128 | 4 | The face seen square on: the lip's top edge at y 16, a face of slabs 64 to 96 tall, a talus of fallen stone fading out at the foot |
| South face, outer corner, west and east | 128 × 128 | 2 each | The face turning back north into a flank |
| South face, inner corner, west and east | 128 × 128 | 1 each | The face turning into a concave corner |
| Flank, west-facing (lit) and east-facing (shade) | 64 × 128 | 2 each | A side face seen nearly edge on: 16 to 24 texels of rock under the lip |
| North rim | 96 × 48 | 3 | The lip seen from above, a broken line of rock with stones, the drop hidden |
| North rim corner, west and east | 96 × 64 | 1 each | Where a north rim turns into a flank |
| End, west and east | 64 × 128 | 1 each | A face dying out into a ramp or the plain |

That is 21 pieces in a set. Two sets:

- **Stone**, toned per theme as the 2× trees are, for the Vale, the Cinderwaste, the Hollowcrown and the Moot.
- **Winter**, with snow on the lips and the ledges.

The maps session places them (`render/GroundSprites.ts`). Each cliff tile is classed by where its high ground lies:
a south face, a flank, a corner, a north rim or an end. A piece is anchored on the painted lip, its variant picked by a
hash of the tile.
