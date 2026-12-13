# Route 2: trees and rocks as sprites (on for every theme; `?trees=baked` for the old drawing)

The woods and boulders on the forest theme (the Sundered Vale and the other green maps) can now be drawn as sprites
standing in the scene (`src/render/TreeSprites.ts`) instead of baked into the ground texture. That is the way in for
2× trees and rocks from PixelLab. The painter (`PixelTerrain`) still lays their cast shadows and the wood's floor,
and records where each tree stands. One instanced batch then draws them all in two draws a frame, sorted with the
units by their foot.

Until the generated stamps arrive (`public/gen/trees/forest/<id>.png` and `meta.json`; references in
`tools/gen-art/trees/ours/`, from `tools/gen-art/trees/export.mjs`), each stamp is our own 1× art. It is doubled by
Scale2x, as the ground's shader doubles the baked woods at density 2, so a wood looks as it does on main.

## What changes on screen

A unit behind a tree is now behind it. On main the woods are part of the ground, so the three Empire soldiers
walking behind the wood's north row stand on top of the pine crowns. With the sprites they walk behind the crowns
and show through them as a dark silhouette, as the baked canopy's x-ray meant them to. Units in front of a wood are
drawn as before.

Plates (main on the left, `?trees=sprite` on the right; the Vale, seed 7, 1080p at 4×, units walking along both
edges of a dense wood by the home seat):
- `wood-day.png`, `wood-night.png`: 1:1.
- `behind-day-2x.png`, `behind-night-2x.png`: the soldiers behind the north row, 2× nearest.

## Gates

- **Frame time.** `perf-scene --wood --uncapped --runs 3` (new `--wood`: a field half dense wood, 600 fighting on
  its open half and along its edges). Production builds of main and the branch, the branch with and without the
  flag, alternated, load 7–25.

  | | Main | Branch, flag off | Branch, flag on |
  |---|---|---|---|
  | Day, mean fps | 601 | 636 | 705 |
  | Day, GPU per run | 0.48 / 0.42 / 0.39 ms | 0.47 / 0.38 / 0.40 ms | 0.48 / 0.45 / 0.62 ms |
  | Night, mean fps | 908 | 946 | 837 |
  | Night, GPU per run | 0.43 / 0.55 / 0.45 ms | 0.43 / 0.43 / 0.41 ms | 0.48 / 0.77 / 0.46 ms |
  | Draws, most in a frame | 57 | 55 | 57 |

  The flag-on night mean is pulled down by one run at 493 fps, in which main-thread work doubled as well
  (0.9 → 1.8 ms). The batch puts no work on the main thread, so that run was another session's load. Its other two
  runs were 964 and 1052 fps.
- **Painter.** The whole Vale took 6.4 s with the flag and 6.4 s without (two runs each).
- **Instance rebuild.** All 26k trees and rocks take 0.4–0.8 ms once warm; the first three rebuilds grow the buffers
  (~3 ms each). A rebuild runs only when the painter places or drops a tree: at most four a second while it paints in
  the background, then once per felling or burn.
- **Startup.** The atlas takes about 3 ms when a battle is built. The title's battle never sets the flag.
- **Determinism.** Untouched: the change is view-only (the painter's record and the batch). `determinism:ban` and
  `sim:boundary` pass, and `tools/determinism.mjs` with the flag on passes, including headless against drawn.
- **Felling.** `fellTree` drops the tile's trees from the batch on the next rebuild. A burning wood's `fellMany`
  takes the same path.

## Left for the generated stamps

- The forest theme only. Winter, autumn and the swamp keep their baked trees, whose snow and theme tone are applied
  as they are painted.
- The saplings and brush at a wood's foot stay baked: a man stands over them.
- The interior's ink seams are reproduced in the shader by the painter's rule (`softenCanopy`), keyed on ink at or
  below 0x171717, so the generated stamps must use that ink.

## Generated stamps, round 1: not yet

The PixelLab session's first 16 stamps (branch `claude/tree-pilot`, 95b7feb4: five broad crowns, four pines, a
small pine, two rim trees, four boulders; 17 generations), drawn with the flag on beside main. They are not landed.

Plates (main on the left, the flag on with these stamps on the right):
- `gen1-stamps.png`: ours doubled above, theirs below, 3×.
- `gen1-pinewood-day.png`, `gen1-pinewood-night.png`, `gen1-pinewood-day-2x.png`: the home wood (mostly pines).
- `gen1-broadleaf-day.png`, `gen1-broadleaf-night.png`, `gen1-broadleaf-day-2x.png`: the Vale's densest broadleaf
  wood (tile 68,36).

Alone, each stamp looks good. In a wood they are not clearly better than main, for three reasons:
1. **Form.** Our crowns are three to five big clumps, each lit on its upper left and falling to a dark lower right
   across the whole ramp. The generated crowns keep the ramp's steps but scatter them into fine texture: the value
   rank-match keeps the histogram, not where the light falls. In a mass they read flatter and noisier, not more
   sculpted.
2. **Pines.** Ours stack tiers, each with a lit upper shelf and a dark underside, and that rhythm is what makes a
   pinewood read. The feathered generated pines lose the shelves.
3. **Coverage.** A Vale wood draws from about 50 stamps. With 12 of them generated, textured crowns stand among our
   smooth ones and the wood reads as a patchwork. A family (every broad, every pine) must land whole to be judged.

## Generated stamps, round 2: the broadleaf family reads better

The second round (branch `claude/tree-pilot`, 43004534; 32 generations so far) keeps our form. Each texel takes our
2× art's step blurred over 3 texels, and the take's detail moves it at most one step. The pines are blurred 1 texel,
and each tier's lit top edge is restored. The broad family is whole: broad 0–7, greatBroad 0–2, smallBroad 0–4 and
olive 0–1.

Plates (main left, the flag on right):
- `gen2-stamps.png`: ours above, theirs below, 2×.
- `gen2-broadleaf-day.png`, `gen2-broadleaf-night.png`: 1:1.
- `gen2-broadleaf-day-2x.png`: nearest-neighbour zoom.
- `gen2-pinewood-day-2x.png`: five reprocessed pines among ours.

The broadleaf wood is better than main by day and at night. Its crowns keep their lit clumps and gain the 2× leaf
breakup at their edges that the units have, where main's read as smooth blobs. The reprocessed pines keep their
shelves and can't be picked out among ours. Next is the rest of the forest's 49 tree stamps: the pine family, the
rim and lone trees, and rust-0. The final plates follow when the set is whole. The round-2 stamps are on main too
(`public/gen/trees/forest/`), but only `?trees=sprite` loads them, so nothing changes with the flag off.

## Round 3: landed on for the forest theme

The PixelLab session's last pass (branch `claude/tree-pilot`, 69ab1766; recipe in `tools/gen-art/trees/pilot/`,
`proc3.py`) covers all 49 tree stamps the forest theme draws. It took 56 generations of the 150 cap. The large form is
ours: our 2× step blurred, the take's detail moving it at most one step. On each crown's lit face (our top two steps)
the detail may only lift, so the face comes out a step above ours; in shade it may only hold. The row inside the
lower-right ink is a step darker, so crowns part in a wood. The pines keep their shelves and undersides as ours drew
them. Measured against ours doubled (luminance, opaque texels): the upper left +3.4, the lower right −4.3, the whole
crown −2.8. The ink, 8% of texels, accounts for that last figure; ours has none.

Five of the nine boulders (0, 1, 3, 4, 5) and the field stones derived from them are still ours, doubled. Rocks stand
apart, so the mix doesn't read as a patchwork.

Plates (`?trees=baked`, which draws as main does, on the left; the sprites on the right):
- `final-broadleaf-day.png`, `final-broadleaf-night.png`, `final-broadleaf-day-2x.png`: tile 68,36.
- `final-pinewood-day.png`, `final-pinewood-night.png`, `final-pinewood-day-2x.png`: the home wood, units walking along
  both edges.

By eye: the broadleaf wood is clearly better by day and at night. Each crown has its own lit top and leafy 2× edge,
where main's crowns are smooth blobs. The pinewood is level with main. Units behind a wood walk behind its crowns
instead of on top of them.

Gates, production builds of main (23539627) and this change, alternated:
- **Frame time,** `perf-scene --wood --uncapped`. Other sessions loaded the machine to between 3 and 79, so only the
  quiet pairs count:

  | | Load | Main | Sprites on |
  |---|---|---|---|
  | Day | 7 | 1051 fps, GPU 0.37 ms | 1010 fps, GPU 0.39 ms |
  | Night | 7–9 | 999 fps, GPU 0.41 ms | 1091 fps, GPU 0.45 ms |

  Across every run the sprites cost the GPU about 0.02–0.07 ms more. Draws peak at 58 against the budget of 400.
- **Startup** (`--startup`, load 5, two of each): a usable title at 2.70 s cold and 2.33 s warm on main, 2.58 s and
  2.41 s with the sprites. The worst frame after the title is 33 ms against main's 17 ms, a single frame. It is
  probably the 53 stamps decoding into the atlas; packing them into one sheet would remove it if it ever matters.
- **Painter:** unchanged by the stamps, at 6.4 s for the whole Vale (measured at the pilot).
- **Determinism:** `npm run smoke` passes with the sprites on by default, including headless against drawn.
  `determinism:ban` and `sim:boundary` pass, and so do `tools/shell-test.mjs` and typecheck.

Next, from the budget left (94 generations of the cap): winter, autumn and the swamp, whose trees are still baked,
and the five remaining boulders.

## Every theme (the sprites on everywhere)

The woods of every theme now draw as sprites. Each theme's art comes from a folder under `public/gen/trees/`
(`SPRITE_ART` in `src/world/PixelTerrain.ts`, '' for none). The atlas takes each texel through the painter's own colour
path, graded and then toned by the theme (`PixelTerrain.spriteColour`), so a theme's tone, a winter's snowy stamps and
the per-tree shade carry over as they bake. Ink and leaf for the seams are told from the painted colour, as the painter
tells them, and kept in the atlas alpha. (Told before the tone, a swamp wood's ink went to seams the baked one keeps
black, and its crowns parted less.) The seam colour is the painter's, graded
and toned (it was raw before, a level off). `?treeart=<folder>` tries another folder's art on a map to judge it.

Plates in `themes/`: one dense wood per theme near the home seat, with units walking along both its edges.
`?trees=baked` is on the left and the drawing as landed on the right, by day, at night and at 2× by day:
`winter-winterfold-*`, `autumn-tithefields-*`, `swamp-march-*`, `wasteland-waste-*` and `volcanic-hearthmouth-*`.

| Theme (map) | Drawn with | Beside baked (mean value of the plate, baked / sprites, day and night) |
|---|---|---|
| Winter (Winterfold) | ours, doubled | 105.7 / 106.0, 79.6 / 79.3 |
| Autumn (Tithefields) | ours, doubled | 72.9 / 73.2, 59.1 / 59.4 |
| Swamp (March) | ours, doubled | 41.8 / 41.7, 38.6 / 38.3 |
| Wasteland (Waste) | the forest's 2× art, toned | 49.7 / 51.6, 48.3 / 49.2 |
| Volcanic (Hearthmouth) | the forest's 2× art, toned | 49.0 / 49.3, 42.3 / 42.4 |

- **Ours, doubled (winter, autumn, swamp).** At 2× they match baked texel for texel at the crown edges. The ground's
  shader doubles the baked woods by the same Scale2x at density 2, so the doubling adds no jaggier diagonal or
  blobbier corner than baked shows. The gain is the occlusion: units behind a wood walk behind its crowns.
- **The forest's art, toned (wasteland, volcanic).** On the Waste each ash crown keeps a lit top and parts from its
  neighbours, where baked is one dark mass; the take's detail shows as a fine speckle at 2×. On Hearthmouth it is
  close to baked, a little more broken up by day.
- **Rejected:** the forest's art toned onto autumn and swamp (`themes/rejected-forest-art-on-*`). On autumn the pines
  speckle black, because the autumn ramp takes their darkest step to near black. On the swamp the crowns flatten into
  a mat, because its tone maps by value alone. Both themes wait for their own processed art.

**The frame after the title.** The stamps' load had run in one go: up to 220 ms of main-thread work in a dev build,
with frames of 51–132 ms around it. The images now decode off the main thread (`createImageBitmap`), fold into the
atlas about 2 ms at a time between frames, and upload once. A game torn down mid-load stops the work. `--startup`,
three of each at load 3–4: the worst frame after the title was 17 ms in five of six loads (one 33 ms), against 33 ms
on main (606991d6). The title is usable at 2.44 s cold and 2.37 s warm, against 2.59 s and 2.37 s on main.

**Gates,** against main 606991d6:
- `perf-scene --wood --uncapped`, three runs each, load 3–10: by day 1106 fps on main, 1143 here; at night 690 and
  740. GPU time is the same (0.39–0.77 ms) and draws stay at most 59.
- `npm run smoke` passes, its determinism included. So do `determinism:ban`, `sim:boundary`, `tools/shell-test.mjs`
  and typecheck.

## The themes' own art (PixelLab, branch `claude/tree-themes`): not landed; the last boulders landed

The PixelLab session made each remaining theme its own folder:
- autumn 4be75efe and swamp 0e4e69d1, by processing only;
- winter b7c3612a, the forest's art remapped to our winter colours under our snow, plus four bare trees from one
  generated sheet;
- boulders 0, 1, 3, 4 and 5, from one generated sheet (438d1791).

That round cost 12 generations; the trees stand at 68 of the 150 cap. Each was judged with `?treeart=` beside baked,
by day and at night. Plates are in `themes/rejected-*`.

- **Autumn: no.** The broadleaf crowns gain as before. The pines, though floored and cleared of lone ink, still read
  darker and busier than baked's clean lit tiers, more so at night.
- **Swamp: no.** With detail only at the rim and the lit face lifted, the crowns part, but the wood goes lighter and
  flatter. Baked keeps its depth.
- **Winter: no.** In a broadleaf patch (tile 228,196) the bare trees' fine twigs and the leafy bough edges gain. But
  the Winterfold's woods are mostly pine, and there the snow shelves break into speckle where baked's are crisp bands.
- **Boulders: landed** in `public/gen/trees/forest/` (`boulders-day-3x.png`), the same family as 2, 6, 7 and 8. The
  forest, wasteland and volcanic maps draw all nine in 2× art now, and the field stones derive from them.

So winter, autumn and swamp keep our stamps, doubled (`SPRITE_ART` ''). Their folders stay on the branch, not on main.

**Retired 2026-12-13:** the forest folder is gone from main.
- The boulders left it first, when r29 (7d332987) drew them at 4× in code.
- By then it held only the lone dead tree, tree-6, which r31 (025ae148) draws at 4× in code on every map.

Neither loaded once drawn in code, so the forest, wasteland and volcanic themes now point at no folder
(`SPRITE_ART` ''). The calls stay recorded in `tools/gen-art/trees/pilot/`.
