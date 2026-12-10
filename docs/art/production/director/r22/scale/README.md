# The new scale: units at half the field's scale (landed)

The brief (the user, 2026-12-09): "make buildings bigger tho. like we're aiming for kind of a diff scale" and "so
like supreme commander is probably bigger right? ... i want units to feel a little realistic, and we'll use zoom out
and/or larger maps or whatever as needed". The prototype's plates (below) went to the user, who said "Yes, go ahead".

## The camera, after play (2026-12-10)

The user played the 10× opening: "your starting zoom is hella far in", "a little too instantly icons". So:

- **It opens at 6× at 1080p** (scaled with the screen): the base and its approaches at once, a man ~53 px tall.
- **Every whole scale is a rung** (1× to 16×), and a notch **glides** there in 0.13 s, the ground under the pointer
  held still (to within 0.04 world units in the check), settling on a whole scale.
- **Sprites down to 2×** (a man ~18 px); blips only at 1× (~9 px), dithered in over the bodies on the glide between.
  A third of a blip dithered over each body at rest (tried at 2×) read as speckle, so nothing rests part-way.

| Plate | What |
|---|---|
| [zoom-start.png](zoom-start.png) | The game's first view, before (10×) and after (6×), HUD up |
| [zoom-open.png](zoom-open.png) | The staged fight at the opening zoom, before and after |
| [zoom-out2.png](zoom-out2.png) | Two notches out: before 10→8→6, after 6→5→4 |
| [zoom-far.png](zoom-far.png) | After, at 2× (sprites; main drew blips from 3×) and 1× (blips) |

What landed:

- **The sim.** Every unit's `radius` (`defs.ts`) and stature (`stature.ts`) halved, and flight height (`AIR_Y`) with
  them. Speeds, ranges, sight and areas stayed in world units. Three rules needed help at the smaller size:
  - a charge keeps aiming at its foe as it walks (`Unit.engage`);
  - melee reaches a building from any tile round it;
  - a unit sent at a building walks only to a tile it can strike from. Before, archers stood at the ring's corners
    out of range, on main too.
- **The view.** `UPU = 2 * PPU` art pixels per world unit for everything drawn at a unit's size: bodies, team bases,
  marks, tags, bars, selection and hero rings, hit masks, the walk stride, shots, blasts, smoke, particles, spell and
  ultimate strokes, wards, brood and swarm marks. Areas keep their world radius; only their strokes go to the units'
  pixel.
- **Density up to 4** (`Renderer.density`: the largest power of two at or under the scale).
- **The zoom:** opens at 10× at 1080p (a man as tall on screen as at the old 5×, a building twice as big). The
  closest is 16×. The wheel steps through 1, 2, 3, 4, 6, 8, 10, 12 and 16×. Blips show at 3× and under, and the war
  table opens past 1×.
- **The ground stays as it is** until generated ground after the 2027-01-08 reset. A half-size variant couldn't
  follow the map's layout without a 2× painter, which was ruled out at 256 MB.

`tools/audit/scale-plates.mjs out/ url SPACE ZOOMS [query]` stages the plates: a grown Hard-vs-Hard base and every
people's fight beside it.

## Landed plates (main's build left)

| Plate | What |
|---|---|
| `land-open.png` | the opening zoom, a grown base (6 min) with every people fighting by it, at true spacing |
| `land-close.png` | the closest zoom: 8× on main, 16× now |
| `land-far.png` | 2×: sprites on main, blips now |
| `land-night.png` | the opening zoom at night |
| `land-4x.png` | 4×, the widest zoom with sprites; and 10× with half the fight selected and the HUD up |

## The prototype's plates (render only, crowds staged at 0.6 spacing; main's build left)

| Plate | What |
|---|---|
| `scale-open.png` | the opening zoom, a grown base (6 min, Hard vs Hard) with every people fighting by it |
| `scale-close.png` | the closest zoom: 8× on main, 16× here |
| `scale-far.png` | 2×: sprites on main, blips here |
| `scale-night.png` | the opening zoom at night |
| `scale-ground.png` | both at 10×: the 1× ground as it is, and drawn at half its world size (a look only, about the view's middle) |
