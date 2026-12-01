# Crown pixel art

Every unit, building, tree and tile is **painted in code at native resolution**: one
art pixel = one texel, rendered to a low-res frame and scaled up by whole numbers
(2× on a 1080p screen, 1× at the widest zoom). No texture filtering, no anti-aliasing, no
gradients that aren't palette ramps. Lit from the upper left.

**The look is grim** (`docs/ART-DIRECTION.md`, which overrides anything below about
brightness or saturation): dark values, colour only for team, blood, fire and magic, everything
worn. New art should be drawn dark and dull to start with; the screen grade (`render/Renderer.ts`)
and building weathering (`weather.ts`) finish the job but can't rescue candy colours.

## How sprites are painted

`Raster.ts` blocks out forms as signed-distance solids (`Solid`: `sphere`, `ell`,
`box` (rounded), `cap` (tapered capsule), `cyl` (cylinder/cone), `roof` (gable),
`hip` (pyramid), `torus`, `custom`). `paint()` then:

1. finds the nearest surface per pixel,
2. lights it into **banded palette ramps** (`palette.ts`, dark → light, hue-shifted),
3. darkens the farther form wherever a nearer one overlaps it (internal contours),
4. ink-outlines the silhouette, plots detail pixels (`s.dot(...)`),
5. optionally casts a dithered shadow onto the ground.

Materials (`Mat`) pick a ramp and can add a surface pattern that nudges the ramp step
per pixel: `texBricks`, `texShingles`, `texThatch`, `texPlanks`, `texSpeckle`,
`texMail`. `bias` shifts the whole material lighter/darker; `gloss` adds metal
highlights; `emit` makes a fixed-colour glow (windows, forge fire, magic).

**Team colour**: use `TEAM` (units) / `TEAMM` (buildings). That placeholder ramp is
swapped for blue/red/grey at bake time. Put it where players look for ownership:
tabards, banners, sails, roof trims, shields, war paint.

## Conventions

* **Units** (`units/*.ts`, `UnitSpriteSpec`): model space in pixels, origin at the
  feet, +z = toward the viewer when `yaw = 0`. A footman is ~24px tall. Rendered in an
  orthographic view looking down ~35°. Frames: idle 1, walk 4, attack 4, die 3
  (`FRAMES`), 8 facings. Specs may define their own frame sets, incl. carry
  variants: `{ action: 'walk', n: 4, carry: 'gold' }` (workers hauling gold/lumber,
  tankers with oil). Ships/fliers usually use `MOVE_FRAMES`.
* **Buildings** (`buildings/*.ts`, `BDef`): pixels, origin = centre of the footprint
  on the ground, x east, y up, z south. 32px per tile, so a 3×3 building's
  footprint spans x,z ∈ [−48, 48]. Rendered in the **map's oblique view**: you see
  roofs/tops and south-facing fronts only — doors, windows, signs, banners go on the
  south faces. `top` = how far (px) the art may rise above the footprint's north
  edge. Roof pitch must stay under 45° or the far slope vanishes. Construction
  stages (`site`, `frame`) are generated automatically from the built art.
* `kit.ts` has building parts: `block`, `gable`, `window`, `door`, `timbering`,
  `chimney`, `banner`, `barrel`, `crate`, `haystack`, `woodpile`, `fence`, `crops`,
  `stones`, plus shared materials `M.*`.

## The bar

* **Recognisable at a glance.** Each building must say what it is through silhouette
  and props, not just its roof colour: the farm has its crop field, the barracks a
  drill yard with weapon racks and a big gate, the lumber mill a saw blade and log
  stacks, the smithy an anvil and a glowing forge with a chimney, the stables horse
  stalls, the shipyard a slipway/pier with a hull on it, the towers are tall, etc.
  Upgrades (hall → keep → castle, tower → guard/cannon tower) must look clearly bigger
  and stronger than what they replace.
* **Faction identity.** Crown: dressed stone, timber-and-plaster, slate/shingle roofs,
  blue & gold banners, tidy. Horn: hide tents, rough log palisades, bones, tusks,
  skulls, spikes, red war paint, crude and menacing. Never let one faction's building
  be mistaken for the other's.
* **Fill the footprint.** Buildings should occupy their tiles densely (yard clutter,
  fences, crates) instead of a small house in an empty square.
* **Readable silhouettes** for units: weapon, headgear and posture tell them apart
  even at 1×. Exaggerate: big heads, hands, weapons.
* **No "primitive" look**: avoid lone perfect spheres/boxes. Break forms up, add
  texture patterns, detail dots, irregularity. Rocks are faceted crags, not balls.

## Previewing

Dev server: `http://localhost:5199/?gallery=pixel&f=crown&b=all&scale=3`
(`f=crown|horn|both`, `u=all|worker,melee`, `b=all|farm,hall`, `stages` shows
construction stages, `anim` shows every frame of one facing).
