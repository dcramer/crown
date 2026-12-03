# Battle input: picking, box-select, wall lines, the minimap

In a battle the player selects what they click, as it is drawn: a unit's head, raised weapon, rider or wings select it, the front-most of overlapping units wins (flyers over the ground), and a building wins over a unit hidden under its art. A box takes every own unit whose drawn figure it touches. In wall placement, a drag (Shift held, or not) lays a line of segments with a ghost for each, red where one can't stand, and the line's cost by the pointer; Shift keeps placement open while it is held; let go after Shift-placing, the placement ends. The minimap takes right-click moves (Shift queues), aimed orders and rally points.

## Sub-features

- `click-units`: a click on any opaque pixel of a unit's sprite (grown an art pixel, so a spear tip catches) selects it, at the default zoom (scale 3 at the journeys' 1600x900); a unit too small to hit gets a box of at least 10 art pixels. Code: `src/ui/hitbox.ts`, `Input.pick`.
- `box-select`: a box overlapping a unit's drawn box takes it (it once needed one centre point inside). Code: `Input.boxSelect`.
- `hover`: the hover name and cursor use the same pick.
- `wall-line`: every people with walls (Empire Palisade Wall, a Stone Wall from the Feudal Age, Night Elms Bramble Hedge, Council Coping Wall, Rimeswarm Ice Wall, the Company of Zeroes' Pavises; the Gnash have none). The selected workers split the line into runs and queue their segments. Code: `Input.updateLine`, `Input.layLine`.
- `input-audit`: a unit in front of a building over its art, a unit under it, minimap right-click with Shift and with a barracks selected, an attack-move aimed at the minimap, Shift-placed farms refusing an overlap.
- `hitboxes`: `?hitboxes` on any battle URL (or on the title, carried into the battle) draws every unit's hit pixels and box over the HUD.

## How to get to it (user POV)

- Click or drag on the battlefield; hover to see a name.
- Select workers → Build Basic or Advanced Structure → the wall → drag on the ground.
- Right-click the minimap; or pick Attack, Move, Patrol or Set rally point on the card and left-click the minimap.

## Driving it with crown-verify

Preconditions:

- A server launched by this run, and `doctor` OK. Each journey starts its battle from the title, choosing seat 1's people with the people cycler.
- The journeys stage a quiet field through `window.game` (gold, a finished barracks, units spawned east of the hall, the camera on them) and log it as scaffolding; every selection and order is a real click, drag or key.

- **Clicking each kind.** `node $V drive "$RUN" click-units`. Foot, ranged, cavalry, the champion, a caster, siege, two flyers and a sheep, each clicked on its topmost, leftmost and rightmost opaque pixel and its middle (36 clicks). The step `every kind selected…` records each click and `missedBefore`, the clicks the old pick circle would have missed.
- **Box-select.** `node $V drive "$RUN" box-select`. A box over the champion's head and a flyer's wings, clear of both old centre points, takes both and not the footman beside them.
- **Wall lines.** `node $V drive "$RUN" wall-line` (about 3 minutes). For each people: a box round two workers, the wall button, Shift-drag over 8 tiles (preview step with ghost count), release, fast-forward until 8 segments stand, quit to the title for the next people.
- **Nearby paths.** `node $V drive "$RUN" input-audit`.
- `tools/controls-test.mjs` covers shift-queued right-clicks, double-click to select the same kind, Tab, idle workers and rebinding.

## Gotchas

- Coordinates are worked out from the sprite sheet's own pixels and the camera (`drawn()` in the helper), not from the game's picking, so a journey can catch a hit box drawn in the wrong place.
- The viewport is 1600×900, which is scale 3, the 1080p default. At another scale the pixel sizes change, but the journeys still hold.
- Flyers animate in place. A click is aimed at the frame read just before it, and the one-pixel growth covers the next frame.
- A card holds eight buildings (the ninth slot is Cancel). A people with nine basic buildings loses the last one's button; the Night Elms' wall sits on the advanced card for this.
- The rally point, the minimap's aimed orders and the hover cursor in watch mode aren't covered for every mode: a click on the minimap with Move or Patrol aimed is untested.
