# The ground at 4×: cliffs, bridges, the open ground and the water (2026-12-10)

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
It costs a few draws and no painting. **Taken.**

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

## Cliffs: done in code

A generated set was specced first (21 pieces placed along the cliff tiles). PixelLab's pilot pieces seamed against the
painted cliff round them: another grain and line weight where a piece met the painter's stone. So the cliffs went the
bridges' way. The painter's own cliff (`PixelTerrain.cliffPx`, pulled out of the repaint loop unchanged) is drawn again a
tile at a time on the fine grid (`PixelTerrain.cliffTile`), the same design:

- the same slabs (the jittered cells the painter cracks the rock into), split by a dark crack two texels wide;
- each slab bevelled: lit along its top ledge and its sunward edge, shaded along the others, short strata of grain inside;
- the plateau's lip on the rim only, its line the plateau's own contour per texel, turf (or snow) in soft clumps over
  lit stone, a little turf hanging down the face's brow;
- the talus, the scree and the cast shadow at the foot are the painter's, copied, so the ground round a face doesn't
  change.

A tile is drawn once the painter has painted under it (nearest the view first), 3 ms a frame, the painter's own showing
till then; a tile the painter repaints (a burnt town's scorch, a ley storm's scar) is drawn again. The tiles go into
atlas pages of 256 (1024², one draw each, only the tiles where a face shows). The painter's 1× output is byte-identical
(its hash on the Vale, the Winterfold and the Cinderwaste), and the wider zooms are unchanged.

Plates (main on the left, this build on the right), at the opening zoom:

- `cliff-vale-6x-day.png`, `cliff-vale-6x-night.png`, and `cliff-vale-6x-day-detail.png` (this build, ×3);
- `cliff-winter-6x-day.png`, `cliff-winter-6x-night.png`;
- `cliff-waste-6x-day.png`, `cliff-waste-6x-night.png`.

### Against the generated pieces

PixelLab's set was finished anyway (branch `claude/cliffs-4x`, 19 pieces a set, stone and winter), so it was placed in
game for a three-way comparison: a throwaway build laid the south faces along every south-facing run the painter draws,
abutting at an 88-texel step (as PixelLab's mocks advised), anchored on the painted face's top row, the stone set toned
per theme, the painter's cliff underneath. Plates `cliff-three-*-6x-{day,night}.png` and the `-detail` crops: main, the
code-drawn faces, the pieces, left to right.

The code-drawn faces win on every theme. The pieces were cut from our 1× cliff and enlarged, so they keep its stair-steps,
with a speckle over them that breaks up the slabs; the lip doubles where a piece's own lip meets the painted one; a
piece's fixed height doesn't follow the painted face's, which changes along a run. Winter is the busiest.
`claude/cliffs-4x` stays unmerged, as the record.

### Checks

| | main | this build |
|---|---|---|
| Perf, `perf-scene --scale 6 --uncapped`, two runs alternated, production builds, load 36 to 38 | 66.9 fps, 13.4 ms main-thread work, GPU 1.35 ms, up to 44 draws | 64.2 fps, 14.0 ms, GPU 1.37 ms, up to 51 draws |
| Game page CPU to the first frame (the smoke's measure), four runs alternated, load 41 to 56 | median 4.89 s (2.54 to 4.92) | median 4.97 s (3.14 to 5.29) |
| The painter's whole map (64 chunks timed, ×1024), three runs alternated, load 83 to 98 | 11.4 to 12.8 s | 10.4 to 12.7 s |

Both perf and startup are within the run-to-run noise at those loads. The cliff tiles themselves (in the production
build, load 60 to 180, a tile 0.61 to 0.67 ms):

| Map | Cliff tiles drawn | Drawing them | Pages (CPU, and the same on the GPU) |
|---|---|---|---|
| The Vale | 1239 | 1.5 s | 5 (19.4 MB) |
| The Winterfold | 766 | 1.1 s | 3 (12.0 MB) |
| The Cinderwaste | 915 | 1.2 s | 4 (14.3 MB) |
| The Hollowcrown | 1070 | 1.5 s | 5 (16.7 MB) |
| The Moot | 948 | 1.3 s | 4 (14.8 MB) |

That is a second or so of work at 3 ms a frame, beside the painter's 5, done within the first minute.
`terrain.paintAll()` (captures, perf-scene) finishes it too. Tests and bans: typecheck, `npm test` 344/344,
determinism:ban, sim:boundary. The smoke run passes everything but `startup: game` (4.7 s against the 4.5 s cap at
load 45, which main's 4.89 s median above fails too).

## The open ground: a fine layer in the shader (2026-12-13)

After the cliffs, bridges, walls, trees and towns went to 4×, plain grass, soil and snow were the coarsest thing at the
opening zoom: each art pixel a block of 4×4 frame texels, broken only into 2-texel quarters by the shader's EPX and
grain (the pass for density 2). With no repaint and no second layer, the ground shader now draws the open ground at the
frame's own texel where the frame has 4 texels an art pixel (`dFdx < 0.375`, scales 4 and up), all from the painted
colours:

- **Edges:** where two neighbours agree and this pixel doesn't (the EPX test), the corner is cut a texel at a time, so a
  lane's or a yard's stepped edge reads as a 1-texel diagonal instead of a 2-texel one. The outlines are the painter's.
- **Mottle:** where a pixel meets a like shade, its border texels take that shade now and then, so the squares go
  ragged instead of reading as blocks.
- **Detail, by colour, only inside an area** (a pixel like at least two of its neighbours, so stamps, props and
  outlines stay clean), gathering in patches (value noise at 37 and 11 texels) and more on the darker shades:
  - the sward (olive): tufts of two to four blades a texel wide, fanning, lit tips over shaded stems, on a jittered grid;
  - soil (warm): pebbles a texel to three wide, lit over their shadow, and the odd pit;
  - snow (pale, grey): short wind ripples, a lit crest over a blue-grey lee.

Every pattern is hashed per texel (`hq`, a hash without `sin`, whose error repeats in bands at 16k texels across) on
jittered cells, so nothing tiles. The day and night grades apply over it as before.

Plates (main on the left, this build on the right; the base at minute 12, seed 7):

- `ground-vale-6x-day.png`, `ground-vale-6x-night.png`, `ground-vale-4x-day.png`, `ground-vale-4x-night.png`;
- `ground-winter-6x-day.png`, `ground-winter-6x-night.png`, `ground-winter-4x-day.png`, `ground-winter-4x-night.png`;
- `ground-vale-meadow-6x-day.png` (open meadow), `ground-vale-6x-day-detail.png` (×3).

### Checks

| | main | this build |
|---|---|---|
| Perf, `perf-scene --scale 6 --uncapped`, three runs alternated, production builds, load 57 to 59 | 52.1 fps, 17.3 ms main-thread work, GPU 1.37 ms, up to 52 draws | 57.4 fps, 15.9 ms, GPU 1.50 ms, up to 49 draws |
| Game page CPU to the first frame, four runs alternated, load 60 to 65 | median 5.09 s | median 5.07 s |

The shader costs 0.12 ms of GPU a frame at 1080p; the frame rate and startup are within the noise, with no draw added.
The painter's output is untouched (it's the shader alone). typecheck, determinism:ban, sim:boundary.

## Water and its shores: the same shader, its own branch (2026-12-13)

The water was the next coarsest thing at the opening zoom: its depth bands painted as 4-texel checkers of two shades,
its crests and glints an art pixel tall, the foam and the bank stepping in whole pixels. At 4 texels an art pixel the
water now draws at the frame's texel too, from the painted colours and keeping every animation:

- **Depth bands:** each texel takes whichever shade of its pixel and the four beside it is nearest the 3 by 3 pixels'
  average, dithered by value noise stretched along the water and drifting with time. A checker evens out into flowing
  streaks a texel or two tall; a flat stretch stays flat. (The noise is stretched toward even, so a sparse shade keeps
  its share: the mean colour matches main's to a fifth of a level.)
- **Crests:** a painted crest (a run along a row, unlike the rows above and below) stays, two texels thin instead of
  four.
- **Sway:** the rows sway up to two texels either way, a texel row at a time, on the same stepped wave.
- **Glints:** the same drifting streaks, a lit texel row over a dimmer one, moving a texel at a time.
- **Foam:** laps in soft runs along the bank (value noise stepping with time) instead of 2-pixel clumps.
- **The bank:** a water pixel cuts its corner to the land a texel at a time, and the land's texel row facing the water
  is wet (darker), so the shoreline reads as a line at the sprites' pixel.

`tools/audit/ground-plate.mjs` has a `shore` spot (the 15 by 9 tiles nearest half water, nearest the middle) and
finishes the paint with `paintAll`, since on the Drowned March the tide's edits never run out.

Plates (main on the left, this build on the right, minute 12, seed 7):

- `water-vale-6x-day.png`, `water-vale-6x-night.png`, `water-vale-4x-day.png`, `water-vale-4x-night.png` (the river
  at the Vale's middle), and `water-vale-6x-day-detail.png` (×3);
- `water-march-6x-day.png`, `water-march-6x-night.png`, `water-march-4x-day.png`, `water-march-4x-night.png`, and
  `water-march-bridge-4x-day.png`.

### Checks

| | main | this build |
|---|---|---|
| Perf, `perf-scene --scale 6 --uncapped`, the Vale, two runs alternated, load 31 to 37 | 79.1 fps, 11.4 ms main-thread work, GPU 1.50 ms | 105.2 fps (one run at 142 as the load fell), 9.8 ms, GPU 1.50 and 1.09 ms |
| The same on the Drowned March, load 29 to 81 | 48.5 fps, 18.8 ms, GPU 1.52 ms | 52.5 fps, 17.7 ms, GPU 1.51 to 1.52 ms |
| The camera on the Vale's river at 6×, paused, uncapped, three runs alternated, load 89 to 92 | 420 to 572 fps, median 476 | 366 to 518 fps, median 451 |
| Game page CPU to the first frame, four runs alternated, load 90 to 95 | median 5.05 s | median 5.04 s |

The water costs about 0.1 to 0.2 ms a frame with the screen all water, nothing measurable in the fights. No draw is
added and startup is unchanged. typecheck, determinism:ban, sim:boundary.

## Flat doodads, mountain faces and the ground's edges (2026-12-13)

r28's audit (items 3 and 6) and r29 and r30 (item 5) named what the painter still drew at 1×:
- the flat doodads (banks, craters, field walls, ruins, fallen pillars, beast and lair bones, vein spoil, boardwalks,
  vents, the Wheel);
- the inside of the mountains' faces (broad flat planes);
- the snow at a cliff's foot;
- yard and patch edges, high ground's lips, and trees' shadows on snow.

Two routes, by what each needs. Neither repaints the ground.

- **Doodads: a fine pattern over the painting** (`render/DecorArt.ts`, drawn by `GroundSprites`).
  - Each doodad's art is worked once onto the fine grid as a *pattern*, not colours. For each texel it records which of
    the art pixel's neighbours gives its colour, and how much lighter or darker.
  - Two passes. First, the edges cut to diagonals: the outline and the borders between tones, EPX on the fine grid.
  - Second, the ink thinned to half an art pixel. Its outer texel takes the ground's colour; its inner texel takes the
    stone's, lit where the ink is the stone's brow and shaded at its foot.
  - The colour is read from the painting at draw time, so a doodad keeps everything the painter gave it: the theme's
    tone, a plateau's light, a cast shadow over it, a spent vein's dull spoil.
  - A grain fixed to the ground breaks each tone, so no two stones of one stamp read alike.
  - One instanced draw. It shows at density 4, like the cliffs and bridges. The doodads painted as before still show
    at the wider zooms.
  - The painter gains `flatDecor()`: the flat doodads it has stamped, by its own test.
- **Mountains and edges: the ground shader's fine branch.**
  - `mountains()` marks its pixels in the painting's alpha (254). The shader gives those rock a grain: strata (a fine
    fracture a texel deep, dipping across the face in broken runs, a lit lip over it) and a tooth. Snow on a range
    gets a soft grain.
  - Where two land tones meet that are neither ink nor far apart, a texel takes whichever of the four nearest pixels
    is nearest their blend at that point. This covers the range's planes, snow and its shade, a patch's or a yard's
    edge, a shadow, and a lip.
  - The art pixel's 4-texel steps become slanting lines. A loose single pixel becomes a rounded speck.
  - A wander by noise was tried first. It read as a wobble down the long planes.
- **The snow at a cliff's foot (r29):**
  - The cause was the cliff's own fine tiles. `cliffTile` painted the turf, talus, scree and the snow lying there flat
    at the art pixel, over the shader's fine pass.
  - It now draws only the faces and their cut corners, and leaves the ground round them to the shader.

The ripple on rivers (r30) is not in this pass (dropped until a frame shows a real problem).

`tools/audit/ground-plate.mjs` has a `range` spot (the 15 by 9 tiles deepest in rock) and `--at map:name:x:z` for
spots of your own (the doodads': `tithe:ruin:20:130`, `tithe:crater:207:189`, `wheel:wheel:256:257`,
`wheel:walk:114:377`, `waste:pillar:182:20`, `waste:bones:161:18`, `march:wall:128:84`).

Plates (main on the left, this build on the right, minute 8, seed 7):

- `decor-6x-day.png`, `decor-6x-night.png`: the March's field wall, a Tithefields ruin, the Cinderwaste's beast bones,
  the Wheel. `decor-4x-day.png`, `decor-4x-night.png`: the wall, a fallen pillar, a Wheelfen boardwalk, a crater.
- `rock-6x-day.png`, `rock-6x-night.png`, `rock-4x-day.png`, `rock-4x-night.png`: the Winterfold's range and the
  Vale's, the Winterfold's cliff with snow at its foot, and the Council's yard on snow.
- `edges-6x-day.png`: the Cinderwaste's yard, the Tithefields' and the Vale's open ground, and the March's shore. The
  rule's reach on pale and green ground is a slight rounding.
- `fine-6x-day-detail.png` (×6): a ruin's stone, the cliff's lip on snow, and the yard's edge.

### Checks

| | main | this build |
|---|---|---|
| Perf, `perf-scene --scale 6 --uncapped`, the Vale, two runs alternated, load 33 to 37 | 51.4 fps, 17.9 ms main-thread work, GPU 1.51 and 1.22 ms, up to 55 draws | 51.2 fps, 17.7 ms, GPU 1.58 and 1.22 ms, up to 56 draws |
| The same on the Tithefields (eight sides, the most doodads), load 36 to 39 | 11.5 fps, 82.3 ms, GPU 1.81 and 1.73 ms | 11.2 fps, 84.5 ms, GPU 1.93 and 1.92 ms |
| The camera on the Winterfold's range at 6×, paused, uncapped, three runs alternated, load 39 to 41 | 714 to 783 fps, median 738 | 687 to 719 fps, median 702 |
| Game page CPU to the first frame, two runs alternated, load 43 to 46 | median 5.32 s | median 5.30 s |

The doodads add one draw and about 0.1 ms of GPU where they are thickest. A screen of mountains costs about 0.07 ms a
frame. Startup is unchanged: the patterns are worked a few ms a frame after the first. Gates passed: typecheck,
determinism:ban, sim:boundary.

## The cliff's rim on the fine grid (2026-12-13)

The snow lip along a cliff's top stepped in 4-texel blocks beside the crisp face (r30). The rim's wander down each
column (`rimO`) and its lip's top jumped a whole pixel from one run of columns to the next, so the 1× lip stood in
blocks and the fine lip in `cliffTile`, reading both a column at a time, followed it.

- Both are eased over three columns either side when they are made, and the fine lip reads them between columns.
- Above the fine lip, a pixel the 1× drew as lip or face takes the plateau's ground from the nearest pixel above.
  It used to keep the 1× lip, which showed through in steps.

The lip and the turf under it now run as one wandering line on every theme, at 4× and 6×, day and night.

Plates (main on the left, this build on the right, minute 8, seed 7):

- `rim-6x-day.png`, `rim-6x-night.png`, `rim-4x-day.png`, `rim-4x-night.png`: the longest south-facing cliff on the
  Ashen Hearth, the Winterfold, the Vale and the Tithefields.
- `rim-6x-day-detail.png` (×3): the Winterfold's lip, and the Hearth's.

### Checks

| | main | this build |
|---|---|---|
| Perf, `perf-scene --scale 6 --uncapped`, the Vale, three runs alternated, load 85 to 120 | 35.8 fps, 25.2 ms main-thread work, GPU 1.62 ms | 38.6 fps, 23.5 ms, GPU 1.60 ms |
| Game page CPU to the first frame, load about 85 | median 5.25 s | median 5.18 s |

Nothing changed on the frame's path (the rim is painted once, with the cliff's tiles). The box was heavily loaded, so the
fps difference is noise. Gates passed: typecheck, determinism:ban, sim:boundary.

## Trees' cast shadows on the fine grid (2026-12-13)

A tree's cast shadow on grass or soil stood in 1× blocks, with stair edges and a dithered rim, under the new 4× trunks
(r30, `director/r30/z-trunks-vale.png`). On snow, the contour rule had smoothed it. On mottled grass, the nearest-tone
rule had nothing even to work on.

- `stamp()` flags a shadow pixel on land in the painting's alpha (253; water is now below 0.99, rock 254).
- On the fine grid, the shader takes the shadow off the ground (`lit()`) before drawing the ground's own edges and grain.
- It then lays the shadow back at the texel: solid where more than 0.6 of the pixels within a pixel and a half are in it,
  and half shade between 0.4 and 0.6. The 1× stamp's dithered rim becomes a smooth oval with a texel or two of
  penumbra.
- Zoomed out, the ground is drawn as before.

`tools/audit/ground-plate.mjs` has a `wood` spot: a wood's south edge, where shadows fall on open ground.

Plates (main on the left, this build on the right, minute 8, seed 7):

- `shadow-6x-day.png`, `shadow-6x-night.png`, `shadow-4x-day.png`, `shadow-4x-night.png`: a wood's edge on the Vale,
  the Tithefields, the Cinderwaste and the Winterfold.
- `shadow-6x-day-detail.png` (×3): dead trees on the Vale, and a lone tree on the Tithefields.

### Checks

| | main | this build |
|---|---|---|
| Perf, `perf-scene --scale 6 --uncapped`, the Vale, three runs alternated, load 34 to 41 | 56.0 fps, 16.4 ms main-thread work, GPU 1.59 ms | 62.0 fps, 14.6 ms, GPU 1.62 ms |
| The camera on the Tithefields' wood edge at 6×, paused, uncapped, three runs alternated, load 42 to 46 | 775 to 815 fps, median 811 | 761 to 896 fps, median 891 |
| Game page CPU to the first frame | median 5.11 s | median 5.08 s |

The extra taps run only by a shadow: about 0.03 ms of GPU in the fight, and none measurable at a wood's edge. Gates
passed: typecheck, determinism:ban, sim:boundary.

## Bases on quiet ground (r31 1, 2026-12-13)

Every base stood on camouflage (art director's r31, item 1). There were three causes:
- each start's meadow patches (clover, straw, a damp hollow);
- the broad lighter, darker and dry swards;
- the yards: earth mottled dark and pale, ringed in olive and scuffs.

Together they made two or three flat tones with stepped edges, the largest area of any frame at the opening zoom.
AoE2's town ground is one tone with soft wear.

What changed:
- Round a start, the swards calm to one tone: their fields lose four fifths of their swing within 18 tiles, and fade
  back out over the next ten.
- The start's meadow patches are gone.
- A yard or lane wears out of the sward in bands. The grass is trodden a quarter, a half and three quarters of the way
  to the earth, and is bare earth of one tone only where it's trodden most. There's no mottle, olive ring, scuff or cut
  bank. Roads keep their own look.
- The bands are mixed after the grade and a theme's tone, so on snow they read as packed snow. Mixed before, they read
  as lilac.
- A village's yard fits its new 4× art (44019c8b), which is squatter and sits in the top left of its footing. The yard
  is trodden there and a step before the long house's door. Before, it covered the whole footing and ran two tiles
  south, leaving bare earth to the lower right.

`tools/audit/ground-plate.mjs` has a `village` spot (the map's first village).

Plates (main on the left, this build on the right, minute 12, seed 7):

- `yards-6x-day.png`, `yards-6x-night.png`, `yards-4x-day.png`, `yards-4x-night.png`: the Empire's hall and the Gnash
  base on the Vale and the Winterfold, and the hall on the Tithefields.
- `yards-4x-day-wide.png`: whole frames of the Vale's hall, the Winterfold's Gnash base and the Cinderwaste's hall.
- `village-yard-6x-day.png`: the village on the Vale and the Winterfold.

### Checks

| | main | this build |
|---|---|---|
| Perf, `perf-scene --scale 6 --uncapped`, the Vale, three runs alternated, load 37 to 53 | 56.7 fps, 15.9 ms main-thread work, GPU 1.62 ms | 57.9 fps, 15.6 ms, GPU 1.62 ms |
| Game page CPU to the first frame | median 4.97 s | median 4.99 s |

Only the painter changed, and only on worn pixels (one more graded colour for each). The frame is unchanged. Gates
passed: typecheck, determinism:ban, sim:boundary.

## Edges at the wide zooms (r32 3)

At scales 2 and 3 the frame draws 2 texels an art pixel, and the ground's edges stepped in 2-texel stairs. Yard bands,
patch edges and the cliffs' lips were hit. On the Winterfold, the talus below a ridge was a field of dark dashes.

**The density-2 path now draws the edge the fine path draws, at half its grain.** A texel takes the contour's pick at
two of the four fine texels it covers: the two across it from the pixel's middle. It turns only where both agree on the
neighbour's tone. This is the half level's rule for sprites (r32 1): keep one of the block's own colours, never a blend.
- The candidates are this pixel, its side neighbours and the diagonal between them.
- Only neighbours of another tone count. The sward's mottle doesn't, so the grass grain stands and most texels skip the
  work.

**The talus under snow:** half as many stones, and none of the darkest. They read as tops showing through the snow, not
rows of dashes.

| | Main (left), this (right) |
|---|---|
| A Winterfold lip at 2×, by day | ![](d2-winter-lip-2x-day.png) |
| The Winterfold's talus below a base at 2× | ![](d2-winter-talus-2x-day.png) |
| A Winterfold base at 3×, by night | ![](d2-winter-base-3x-night.png) |
| A Vale yard at 2× | ![](d2-vale-yard-2x-day.png) |
| A Waste yard and drop at 2× | ![](d2-waste-yard-2x-day.png) |
| A Vale cliff at 3× | ![](d2-vale-cliff-3x-day.png) |

Every theme (Vale, Tithe, Wheel, Waste, Hearth, Winterfold) was shot at its base, a cliff and a meadow at 3× and 2×, by
day and by night. Nothing came out worse. Cracks, outlines and the fine path at 4× and up are unchanged.

**Perf** (the Vale, `--uncapped`, alternated, two runs each, load 32–46):

| | GPU at 3× | GPU at 2× |
|---|---|---|
| Main | 1.26, 1.26 ms | 1.64, 1.67 ms |
| This | 1.37, 1.35 ms | 1.84, 1.83 ms |

The frame's GPU time rises by about 0.1 ms at 3× and 0.18 ms at 2×. fps is within the noise. On the density-4 path
nothing changed. Two earlier attempts cost more and were dropped:
- picking at all four fine texels;
- gating on any tone difference, which caught most of the grass.

**Startup** (`--startup`, load 42): 5.04 s on main, 5.13 s here, within the noise.
