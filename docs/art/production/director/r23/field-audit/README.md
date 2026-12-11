# The field audit: what draws coarser than the towns and the men (2026-12-10)

The user: "gold mine and some other things still look really low res." Five peoples' buildings are at 4× (one texel
of the frame at density 4, 32 a world unit) and the redrawn units' 2× art lands on the same grid. This is everything
else on the field, measured in texels per world unit and seen at the opening zoom (6× at 1080p, a frame texel 1.5
screen px). Plates are from the Vale (seed 4242, 7 minutes, a staged fight), the Winterfold and the Drowned March.

| Density (texels a world unit) | Screen px a texel at 6× | What draws at it |
|---|---|---|
| 32 | 1.5 | units (2× art at half size), the redrawn towns (4×) |
| 16 | 3 | trees and boulders on the green and waste maps (2× art), the gold mine and other neutral buildings (2×), projectiles (MiniWorld 16 px art), smoke and dust **before this change** |
| 8 (EPX to 16) | 6, smoothed to 3 | the ground and everything painted into it: cliffs, bridges, banks, water, craters, stumps, bushes, fences, ruins |
| 8 | 6 | trees on the Winterfold, the March and autumn maps (our 1× trees, Scale2x'd), rubble, blood and bones **before** |
| 4 | 12 | a fallen or burning building's scorch mark **before** (a 32 px stamp shown 8 world units wide) |
| 8, scaled down | 6 to 12 | **before:** a hurt building (its charred sheet was cut from our 1× canvas) and its flames (a 12×20 strip) |

## Ranked

1. **Hurt buildings.** *Code, a bug; done.* A building under half its health wore a charred copy of its sheet, and
   for generated art that copy was cut from the 1× canvas the sprite keeps for its geometry (`genSheet`): every
   damaged 4× building fell to 1× art in a black mosaic, in every siege. The burns are now drawn on the texture the
   building wears, at its density; the broken roof, beams and fallen stone (and the Rimeswarm's wounds) are drawn on
   our grid and carried up over the pixels they change. Its flames (fx/Hearths.ts) were a 1× strip shown scaled down;
   the same noise is now drawn at 4 texels an art pixel.
   ![](pair-hurt.png) ![](pair-hurt2.png)
2. **Ground marks: scorch, blood, star burns.** *Code; done.* The char under a fight or a burning building was 6 to
   12 screen px a texel, a block-dither smear. Now drawn at 4 texels an art pixel, like the men standing in it, and
   the large char is drawn at its own size rather than doubled.
   ![](pair-scorch.png)
3. **The gold mine and the other neutral buildings.** *Generation (PixelLab, already next).* 2× beside a 4× tower;
   the mine's rock and ore read at half the detail of every building round it.
   ![](1-mine-vs-tower.png)
4. **Trees and boulders.** *Generation.* After the ground, the largest area on screen. The green and waste maps' trees
   (public/gen/trees/forest) are 2×; the Winterfold's, the March's and autumn's are our 1× trees, Scale2x'd, so they
   are coarser still. One 4× tree set per theme (broad, pine, small, edge; boulders), through the same route-2
   sprites (render/TreeSprites.ts), drawn from the existing silhouettes.
   ![](2-trees-boulders-vale.png) ![](2-trees-winter.png)
5. **The ground and what is painted into it: cliffs, bridges, banks, water, ground props.** *The maps session, partly
   generation.* The painter works at 8 texels a world unit and the shader EPX-doubles it; cliffs and bridges are the
   most visible. Two routes: draw cliff runs and bridges as sprites like the trees (generated 4× pieces), or paint
   the ground at 16 (four times the memory and paint time, against the startup budget). Measure before choosing.
   ![](3-cliff.png) ![](3-bridge.png)
6. **Smoke, dust and powder.** *Code; done.* Puffs were on the units' art pixel with 2×2 clumps, 6 screen px; now on
   their texel, 3 px. The burning building's smoke had read as a black block mosaic over it.
   ![](pair-fx.png)
7. **Rubble of a fallen building.** *Code; done.* Drawn at two texels an art pixel (was one): broken stone rather
   than blocks. Its ragged rim is a little speckled at this density; a later pass could clump it.
   ![](pair-rubble.png)
8. **HUD portraits and selection chips.** *Code; done.* Generated art was resampled smooth to an odd size, which
   blurred every chip and the group portrait. Now whole scales through Scale2x/3x, a unit losing a little of its feet
   rather than its size. The live portrait shows a generated unit's own frames instead of the old doll's bust (a
   second, coarser design: IDENTITY.md §6). The Company's followed with its stage 3 (2026-12-10).
   ![](pair-hud.png) ![](pair-portrait.png) ![](portraits-after.png)
9. **Projectiles.** *Low; generation or a Scale2x of the atlas.* MiniWorld 16 px arrows, spears, balls and fireballs
   at the units' art pixel (2 texels). Small and moving, so they read well enough; redraw with the Company's shells
   when it comes up.
   **Done 2026-12-10:** redrawn at the units' 2× texel, every shot and mote in one atlas
   (`docs/art/production/fx/shots-2x/`).
10. **Bones, the wrought's wreck and oil leaks.** *Low; code.* 1× stamps, small (2 world units). Redraw at 4 texels an
   art pixel as the scorch was, when someone is next in fx/Effects.ts.
11. **The war table.** *No action.* A parchment map in its own medium; its icons are crisp at their size.
   ![](6-wartable.png)

Corpses are each unit's own frames, so they are as fine as the unit.

## What changed in code

- `pixel/sprites.ts`: `sootTexture` works on the sheet's texture at its density (`d`); `onOurGrid` carries `breakUp`'s
  and `rimeWounds`' 1× strokes up to it; the char's grain clumps at half our pixel.
- `pixel/fire.ts`, `fx/Hearths.ts`: `hearthStrip(d)`, drawn at 4.
- `fx/Effects.ts`: `DEN` (4) texels an art pixel for the marks; `scorchTexture(n)` and `starBurnTexture` drawn at it
  in art-pixel coordinates (the rim breaks in clumps of two texels); blood pixelized at `px × DEN`; rubble at
  `size × 16`.
- `fx/Decals.ts`: `show` takes the world width (a stamp's texels no longer set its size); the atlas is 2048×1024 with
  160-texel rubble cells. A 14-minute AI game filled one shelf.
- `fx/Particles.ts`: the puff and haze grid is `UPU × 2`; the smallest puff keeps its old size.
- `ui/specIcon.ts`: whole scales only (Scale2x/3x); a unit may lose up to a quarter of its height at its feet.
- `ui/portrait.ts`: a generated look's own 2× frames at 2× (Scale2x), cropping feet as the icons do; no doll bust
  over a generated look.

## Checks

- Perf (`tools/perf-scene.mjs --scale 6 --uncapped`, two runs alternated, main 7c645d23 against this, load 33 to 35,
  so only a rough read): main 38.8 fps, 23.4 ms of main-thread work; this 42.4 fps, 22.2 ms; 35 to 47 draws on both.
  The machine was too loaded for a clean A/B; nothing here adds a draw.
- The first heavy-damage cut of an Empire hall (a 1632×376 sheet at 4×): 30 to 100 ms at load 36, once per building
  type and stage (main's 1× cut: about 20 ms at the same load).
- Smoke: all pass but `startup: game`, which fails on main too at this load (5.0 to 5.2 s of CPU on main, 4.6 to 5.7 s
  on this, against a 4.5 s cap).
