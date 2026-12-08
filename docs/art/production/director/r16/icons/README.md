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

## 4. Night Elm busts

The Thornwild's HUD busts were their field figures shrunk into the frame. They are now painted head-and-shoulders busts,
in `src/pixel/elms/busts.ts`, drawn at the detail of the Companies' busts. The owner approved this. Each bust takes its
gear and ramps from the drawn figure (`foot.ts`, `riders.ts`, `beasts.ts`).

There is one light, from the upper left. Faces are pale grey under the hood, with moonlit eyes. The side's colour is
never on the chest; it is on cloaks, hoods, wings and cuffs. The people's crescent is on the brow, as on the figures:

- **The Druid of the Clause** wears the bear's head as a hood, with its muzzle out over his brow. He has a ragged
  bearskin over his shoulders and a raised taloned claw. **The Bear of the Clause** has the same head, with the same
  leaf cap, ears and muzzle, so the two read as kin.
- **The Sentinel** has a leaf hood banded in the side's colour, the quiver over her shoulder and her bow.
- **The Druid of the Talion** has a moon-lit crook.
- **The Hauntress** has her team hood and the three-crescent moon glaive. The glaive is her mark, so she has no brow
  crescent.
- **The Priestess of the Gloam** has a deep hood and a drawn silver bow, with her moon risen behind her.
- **The Green Warden** has antlers, a leaf mantle and a lantern crook.
- **The Mountain Gaunt** has two bark humps with moss, a small bearded head set low, a boulder in its cradle and a
  silver torc on his lead shoulder.
- **The Night Owl** has dyed wings and lantern eyes.
- **The Hippogriff** has a hooked beak and team-barred wings.
- **The Whisp** is a glowing orb.

Plates:
- `elms-units.png`: main above, branch below. It shows the 64 px icons, the locked row and the 112 px portraits; the
  bear row is the Bear, which is not trained but shown when a Clause shifts.
- `hud-1280-elms-army.jpg` (main: `hud-1280-elms-army-main.jpg`) and `hud-1920-elms-seat.jpg`: the console at
  1280×720 and at 1080p.

## 5. The look the player has now, on every icon

The command card, the queue, the production tab, the army roster and the selection chips drew every Empire soldier in
his first look (the Militia), whatever the side had researched. They now take the look from the side's research
(`trainedLook` beside `unitLook` in `src/render/Looks.ts`): Men-at-Arms after the Feudal Age, the Crossbowman after
Crossbows, the Paladin after the Paladin Order. A selected unit's chip takes its own look (`unitLook`). The look is
part of the icon cache key, and the production tab and the queue rows redraw when research lands.
Plates: `look-1280-feudal.jpg`, the Barracks at 1280×720 just after the Feudal Age (main: `look-1280-feudal-main.jpg`).

The Monk's relic is slung lower, behind his near shoulder: at 32 px it floated beside his head like a gold mitten.

## 6. Small buildings fill their button

A building small enough to fit whole at 3× (the Empire's and the Rimeswarm's walls, the Wellwrought's plinth) takes
3× on a 64 px button, not 2×. That is the scale the busts already show at. Larger buildings keep the 2× cap. Flat, wide
ones (the Rimeswarm's low pieces) are too wide for 3× and stay at 2×. Plate: `small-buildings-64.png`, main above.

## 7. The hooded Elms apart, and the side's colour on every bust

In the first pass, the Sentinel, Warden, Hauntress, Priestess and Talion read alike at 64 px: one pale face in a hood
and a robe. The army chips at 1280 showed almost no team colour. The fix:

- **Each head has its own outline:**
  - **The Sentinel:** her leaf hood's tip cut high and leaning back (the Elms owner's suggestion), and her eyes
    masked in dark leaf paint.
  - **The Warden:** her antlers, and her face lost in the cowl's shadow but for two lamp-lit eyes.
  - **The Hauntress:** her moon helm with a horns-up crescent crest and cheek guards, the glaive across the whole
    frame, and the chest sash dropped (DISTINCTNESS 3).
  - **The Priestess:** a moon crown, a silver crescent with the full moon set in it, on her hood. It replaces the
    disc behind her, and her face is lit.
  - **The Talion:** two owl's tufts on her cowl, and pale owl rings painted round her eyes.
- **The side's colour has one place:** a ragged, lopsided lining at the hood's mouth. It runs down the near cheek, and
  on the far side only to the eyes. This is the hood band DISTINCTNESS allows the Elms, and the Clause wears it in his
  bear hood too. The Hauntress wears it as a mail hood under her helm. The beasts keep their collars, wing bars and
  mantles. The old level hood bands are gone.

Plates:
- `elms-units-2.png`: the first pass above, the branch below (team 2, yellow).
- `hud-1280-elms-army-2.jpg`: the army at 1280×720 in blue.

**Owner's correction.** The Hauntress and the Priestess go back to their figures (riders.ts):
- **The Hauntress:** her hood is all team colour, with leaf sprigs swept back off it. Her whole head being her side's
  colour tells her apart in a crowd, and a horns-up crest read as the Gnash. She has no lining, since her hood is the
  team colour, and she keeps the glaive across the frame.
- **The Priestess:** the full moon stands behind her deep moss hood again, as her `moonDisc` does, now big and round
  enough to make a halo outline apart from the Sentinel's leaf tip.

Plate: `elms-units-3.png` (457c2db3 above, this below). `hud-1280-elms-army-2.jpg` is re-shot.
