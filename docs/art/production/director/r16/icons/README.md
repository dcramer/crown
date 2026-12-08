# Round 16: the HUD's icons and portraits

The user, on an Empire command card: "some of the portraits/icons/etc are still just weak on the art". The Villein's
sack read as hair, the hooded archer and the helmeted rider were smears that went to mud when locked, and the
Trebuchet was scrappy.

## 1. The Empire's busts, painted

The Empire's busts were cut from its paper dolls: the top 13 rows of a 16-pixel-wide head, enlarged four times. They
are now painted natively at 32×32 in `src/pixel/empireBusts.ts`, as the Companies', the Gnash's, the Rimeswarm's and
the Council's are, in the kit each doll wears (empireUnits.ts) and lit from the upper left. Every man wears the
people's mark, the white surcoat and the side's cross (the Sapper his dyed jack). There is one bust per look, so in the
selection portrait the line's helm steps up with the Ages:
- **The line:** the Militia's peaked cap over a linen coif, the Man-at-Arms' kettle helm over mail, the Long
  Swordsman's great helm with its gilt cross, the Longer Swordsman's plumed armet. Each holds his weapon and the top
  of his kite shield.
- **The bowmen:** the Archer's hood with its tip up and back (then the Castle's skullcap, the Imperious sallet), the
  Crossbowman's kettle hat and crossbow, the Longbowman's tall hat and stave.
- **The riders:** the helm of each look, the lance, and the horse's head before the rider, the bay housed in white
  from the Knight on.
- **The rest:** the Villein's wide straw hat with the side's band, his sack and mattock on his shoulder; the tonsured
  Monk with his crook, the relic and the Hymn's ring; Dame Isolde, open-faced and grey at the temples, under her
  plume, with her greatsword; the Powder Sapper's beard and keg.
- **The Trebuchet:** drawn as an engine standing, with its arm cocked, the counterweight, the mantlet with the cross,
  and the pennon. Packed, its frame cut read as a cart.

Plates (main on top, branch below):
- `empire-units.png`: the 64 px command icon, locked, and the 112×104 portrait, then (branch) the other looks;
- `hud-1280-barracks.jpg`, `hud-1280-army.jpg`: the console at 1280×720, a barracks and an army;
- `hud-1920-seat.jpg`: the Town Sentry's card at 1080p.

## 2. Tall buildings fill their button

A building on a 64 px button takes the largest whole scale at which it fits, capped at 2×. A tall one (a tower, a
spire, a stalk) didn't fit at 2× and fell to 1×, a sliver in the slot: the Empire's Watch Tower, the Gnash's and the
Council's towers, the Rimeswarm's spire, the Thornwild's stalks. A building more than 1.6 times as tall as it is wide
now takes 2× where its width allows and loses its foot, not its roof (`cmdIcon`, `src/ui/icons.ts`). Wide buildings
are as before. Plate `buildings-64.jpg`: each people's row, main above, branch below.

## 3. Locked icons keep their shape

Locked icons were washed dark (`saturate(0.35) brightness(0.72)`) on a darker slot, so dark art (a hood, chitin, a
night tree) sank into the slot. They now keep their value with a ghost of their colour (`grayscale(0.85)
brightness(0.95)`) and a pale 1px rim, on a slot a step lighter: plainly unavailable, with the silhouette intact.
Icons you can't yet afford keep their red slot and lift from 0.62 to 0.82 brightness. This is a new block at the end
of `src/style.css`. Plates:
- `locked-64.png`: normal, main's lock, the branch's lock;
- `locked-hud-1280-2x.png`: the Barracks card at 1280×720, shown at 2× (main left).
