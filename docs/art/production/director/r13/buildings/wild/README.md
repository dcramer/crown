# r13: the Night Elms' buildings, one prop per role (branch r13-bld-wild, against main d6ce80cc)

The round canopy is now the seat's alone (DISTINCTNESS, "Buildings: what each must show at 1×"):
- **Range** (Bowyer's Glade): a tall pale crescent bow against a ringed straw butt on legs, the bow's tips over the lodge's peak; the lodge steps left and the small rack goes.
- **Caster** (Ancient of Lure): a bare willow crown, strands to the ground; the lantern on the crook, held clear of them, is its one light.
- **Stable** (Nightsabre Den): a great pale cat crouched on the fallen trunk, head up in profile, ears high, a team cloth on its back; claw rakes by the door.
- **Aviary** (Ancient of Wynd): bare forks spread as a T under a flat woven nest platform, the owl perched on it.
- **Tower** (Ancient Prosecutor): no canopy, the narrowest; one arm raised with a mossy boulder over a bare crown (the Gaunt's throw).
- **Smith** (Haunter's Hall): two crescent moon-glaives crossed off the stump's shoulder, and a whetstone wheel beside it. The Hauntress's disc drawn this big read as smoke, so the blades are hafted crescents.
- **Hall**: the same tree, a crown taller (+4 px trunk, +5 px crown), so the seat is 1.35× the barracks' drawn height (84 / 62 px; main was 1.21).
- Kept: Woes, the altar, the Moonwell, the Wellspring and the Vein. The walkers and the growing stages follow from the same painters.

Plates (main above or left, the branch below or right):
- `flat-black-1x.png`, `flat-black-3x.png`: silhouettes labelled by role.
- `colour-day.png`, `colour-night.png`: 3× and 1× through the game's grade.
- `staged-day.png`, `staged-night.png`: every building placed round the hall in game, default zoom.
- `base-day.png`, `base-night.png`: the AI's own base, skirmish seed 7 (live runs, so the two bases differ).

Stature is unchanged: building stature is the canvas `top`, and no `top` moved. teamcheck and `--cb` flag 0 (the den's cloth keeps its team share over 2%).

**Moonwells at night** (branch r13-elms-moonwells, `moonwells-night.png`, main above): the AI raises a dozen wells, and each one threw a yard pool, a door pool and its glass's pools in near-white moonlight, which ran into one pale sheet over the base. A built Moonwell now throws one small pool on its own water (render/Sky.ts), so the wells read as pools you can count, with dark ground between. The hall and every other work keep their light. `moonwells-day.png` shows that day is unchanged.

**Moonwell stone by day** (branch r13-elms-wellstone): the crescent and rim drop from ash's bone-white top to its middle steps, so the water's silver is the lightest thing in the well. A dozen bone-white crescents were the palest thing in an Elms base. Plates:
- `wellstone-day.png`: a staged base, main left.
- `wellstone-sprite-day.png`, `wellstone-sprite-night.png`: the well beside the hall and barracks through the game's grade, main above.
