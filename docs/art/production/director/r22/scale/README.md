# The scale prototype (branch `scale-proto`, render only)

The brief (the user, 2026-12-09): "make buildings bigger tho. like we're aiming for kind of a diff scale" and "so
like supreme commander is probably bigger right? ... i want units to feel a little realistic, and we'll use zoom out
and/or larger maps or whatever as needed".

What the branch does, all in the view (the sim's radius and stature are unchanged, so the plates' crowds stand
at the old spacing; `tools/audit/scale-plates.mjs` stages them at 0.6 of it):

- **Units at half the field's scale.** `UPU = 2 * PPU` art pixels a world unit for anything drawn at a unit's size:
  the bodies, their team bases, overhead marks, tags, hero rings, hit masks, the walk stride, shots, atlas effects
  and particles. The sheets are today's; their 2× generated texels land one to a frame texel.
- **Density up to 4** (`Renderer.density`: the largest power of two at or under the scale).
- **The zoom:** opens at 10× at 1080p (a man as tall on screen as at the old 5×, a building twice as big), closest
  16×, the wheel steps 1 2 3 4 6 8 10 12 16 (whole frame texels where it can), blips at 3× and under, the war table
  past 1×.
- `?groundhalf=1` (plates only): the ground drawn at half its world size about the view's middle, to judge its
  features at a man's new size. Its layout no longer matches the world.

## Plates (main's build left, the branch right)

| Plate | What |
|---|---|
| `scale-open.png` | the opening zoom, a grown base (6 min, Hard vs Hard) with every people fighting by it |
| `scale-close.png` | the closest zoom: 8× on main, 16× here |
| `scale-far.png` | 2×: sprites on main, blips here |
| `scale-night.png` | the opening zoom at night |
| `scale-ground.png` | both at 10×: the 1× ground as it is, and drawn at half its world size |

## Not yet

- Spell rings, wards and ultimates (`spellFx`, `Wards`, `ultimateFx`) still draw at the field's scale.
- Bars and head marks hang off the sim's stature, which halves in the sim step; `headY` is halved here by hand.
- Perf at the new zooms, and the sim step (radius, stature, the gates).
