# Art bible: the six peoples

Written 2026-12-02. This is the high-level art direction for the six redesigned peoples, one homage each (see [README.md](README.md#the-redesign-one-classic-rts-per-people-approved-2026-12-01)). It sits under [ART-DIRECTION.md](../ART-DIRECTION.md) and overrides none of it: the world stays grim and muted, and saturation is still only for team colour, blood, fire and magic. Each people's file still owns its own "Look and sound" line. This page says how each look is built and how the six read against each other.

**Status: concept, for approval.** The production sprites wait until every roster is final (the user, 2026-12-02: "if we know the units, we could probably work on some of the art, or at least the high-level art"). [ART-TODO.md](ART-TODO.md) is the checklist of stand-ins the production pass replaces. The user answered the design questions this page first raised on 2026-12-02; the answers are under "Decisions" at the end and are written into the sections below.

**Style frames.** For each people there is one key unit and one key building, drawn in code to this bible as proof of the direction. They aren't wired into the game.
- Code: `src/pixel/frames/`, one file per people, plus `kit.ts` (lighting, layers, the team ramp) and `sheet.ts` (the contact sheet).
- To view: `/?gallery=pixel&frames` on any dev server.
- Captures: [docs/art/style-frames/](../art/style-frames/).
  - `frames-1x.png`, `frames-2x.png` and `frames-3x.png`: the raw art.
  - `frames-3x-graded.png`: through the CPU copy of the screen grade, captioned.
  - `frames-themes.png`: on every terrain theme, graded.
  - `contact-sheet.png`: the whole page.

Each unit is shown twice, in side 0's colour and side 1's.

![The style frames at 3×, through the screen grade](../art/style-frames/frames-3x-graded.png)

## The bar, restated

- **Fidelity.** WC3 and SC2 fidelity as procedural pixel art, with no compromise, and never below Warcraft II.
- **Recognisable homage.** A player of each game should know what's being parroted, "maybe even on some of the graphics". We nod in silhouette, material and colour logic, never by copying a sprite, a model, a logo or a palette sheet.
- **Ours only** ([PARODY.md](../PARODY.md)). No other game's art, names, logos or reference images in the repo. Each nod below names the trope it mocks and how we make it our own.

The homage carries in three things, in this order:
1. **Silhouette.** The shape a fan knows: a hatchery's maw, a coil's stacked rings, a walking ancient, a shield dome, a town centre's bell, four men with helmets in a loose line.
2. **Material logic.** What the people's things are made of, and how that matches the game's race: grown chitin, scavenged industry, living wood, engineered stone, rebuilt masonry, canvas on the move.
3. **One colour accent.** The signature glow of the game's race, kept to magic: Zerg purple, Tiberium green, night-elf moonlight, SupCom's energy, AoE gold, CoH's muzzle flash. Every one is muted into our grade.

---

## 1. The Rimeswarm (`rime`): StarCraft's swarm

**In a sentence:** a swarm hatched out of the frost: violet chitin under bone-white plates, ice for every blade and tooth, the Mouth's violet light in every hollow, and a crust of rime under everything it owns.

**The nod.** The Zerg read comes from organic architecture: every building is a grown mass with a mouth, spines and a carpet of creep. Every unit is a low, many-legged or serpentine beast, and the base is one continuous organism. What makes it ours:
- Zerg flesh is warm and wet; ours is frozen and plated. The sinew is a cold mauve showing only where plates part.
- The creep is rime, a blue-grey crust, not purple slime.
- The glow is the Mouth looking out (the Rimebound lore), not bioluminescence.

We never copy the Zerg carapace patterns, the hatchery's shape or a single unit outline. A Hydrolisk is a frost-hooded serpent, not a cobra with scythes.

**Palette** (dark → light):

| Ramp | Hex | Use |
|---|---|---|
| Chitin | `#1c1826 #2a2438 #3c3352 #544870 #6e6290` | Bodies, lobes, legs: the swarm's mass. Always the darkest part, so it holds an edge on snow. |
| Plate | `#4a4852 #6a6874 #8e8c98 #b0aebb #cac9d2` | Bone-white armour bands on shoulders and lobes. Never more than a third of a form. |
| Sinew | `#2a1824 #442838 #5e3a4c #7a5062` | Where plates part, and the lip of a maw. Its one warm colour. |
| Ice | `#4e5a66 #7a8a96 #a6b6c0 #d2dee4` | Claws, fangs, spines, sickles. |
| Rime | `#5e6a74 #76828c #909ca4 #a8b2b8` | The creep crust (the terrain painter's, matched). |
| Mouth's light | `#2a1648 #4a2a8a #7a4ad0 #b080ff #e0c8ff` | Magic: throats, eye-pins, Consume, the Hand. |
| Hollow | `#0e0c14` | A face that isn't there. |

The older Rimebound ramps in `rimeUnits.ts` (`BONEW`, `FROST`, `ICE`, `GLOW`) are the same family and stay valid for the robed few (Hild, the Defroster).

**Materials and textures.**
- Chitin is smooth and lit as one mass.
- Plates are **bands that follow a form's curve**, as on a woodlouse. They aren't cells: a Voronoi of plates read as a rock pile in the frames' first pass. Each band has a lit upper lip and darkens to its overlap.
- Ice is hard-edged: lit left face, dark right face, and a glint at the tip.
- Rime is speckled, ragged at the edge, never a clean ellipse.

**Silhouette language.** Low, horizontal and spiked. Beasts are wider than tall, with points rising off the back: spines, sickles, horns. The few robed figures (Hild, the Defroster) are the only tall, thin shapes, and that difference is how a player finds the caster in a swarm.

| Class | Units | Size at 1× | Must read as |
|---|---|---|---|
| S | Drain, Brineling, larva | 12–16 wide, 10–14 tall | Drain: a hunched carapace with two ice sickles raised. Brineling: a round brine-ball, glowing. |
| S, paired | Rimeling (two to a larva) | 10–12 long, 9 tall each | Low, clawed, always drawn in twos. |
| M | Hydrolisk, Defroster | 14 wide, 18–20 tall | Hydrolisk: an upright serpent with a frost hood. Defroster: a robed, hooded caster with a halo. |
| L | Lurcher, Mutelisk, Overlorn | 20–24 long | Lurcher: long, low, spined; burrowed, a mound with spines and a team-tinted frill. Mutelisk: a silent winged eel. Overlorn: a floating sac with hanging tendrils. |
| XL | Cold Maw, Glacialisk | 28–34 | Both are **hatched beasts**, not things the Unfired wear. Cold Maw: a crawling jaw. Glacialisk: a hulk with plated tusks. |
| Champion | Hild, Queen of Shards | 20 tall | An icicle crown, the one tall vertical. |
| Ultimate | The Overmaw's Hand | 40+ | A pale hand on its fingertips. |

**Buildings.**
- **Footprints are ovals and blobs, never rectangles.** Every building stands on its own rime skirt, a ragged crust wider than the footprint.
- **The seat is a pit, not a dome.** The Hatchmaw is a throat in the ground ringed by lobes. Tiers grow it rather than replace it: the Lairmaw adds a second ring of horns and a raised lobe at the back; the Hivemaw adds a spire of horns and a second, smaller maw.
- There is **no supply building**: Overlorns carry supply, and the Cairn's name is dropped, so the `farm` slot needs no art.
- Tech buildings each have **one organ** that says what they hatch. The Hydrolisk Den is a hooded mound with a coiled spine. The Mute Spire is a tall hollow horn that fliers roost in. The Devolution Chamber is a ribbed pod with vents.
- **On the screen**, a base reads as one organism: lobes, horns and crust, with no straight edge anywhere.
- **On the minimap**, buildings are team squares, so the base reads by the rime under it, a pale crust spreading from the Maws. The crust must stay a step darker and bluer than snow (see the Winterfold below).

**Effects and magic.**
- The Mouth's violet is deep and comes from below: throats, eyes, Consume. It's never a pale wash.
- Ice motes and frost breath are pale grey-blue, not white.
- Blood stays red, a step darker.
- Burrowing throws up a dirt-and-rime spray.
- The Hand descends with violet ichor at the wrist.

**Readability rules.**
- **Team colour:** on beasts, the **back**: the top of the carapace in team paint, in the ramp's middle steps (a step lighter where lit, deep at its lower edge), parted by a few dark seams, with a crest deep at the root and frosted at the points; a bone band under it, lit above the paint, and hide below (the art director's pass, 2026-12-03: a dorsal frill alone was 2–9% of a beast, and blue on violet vanished). The paint is never the lightest thing on a beast in the line: bone, frost and the lit hide carry the light (art round 9: pale paint over near-black hides read as one mass of its colour in a packed swarm). The Hydrolisk's hood is team webbing between bone struts; the Drain's abdomen and the Brineling's lower sac are their own stuff. Fliers and the lone great ones (the Mutelisk, the Overlorn, Hild, the Hand) keep the pale steps. On buildings, **torn membranes** slung between horns. On robed figures, the chest block, as today.
- The beasts' hide is graphite (`HIDE` and `BONE` in `rimeUnits.ts`), not the chitin ramp, so no side's colour lands on its hue; violet is for eyes, throats and cores. Buildings, the Colony and effects keep the chitin ramp.
- A burrowed unit keeps its team crest visible to its owner.

**Style frame:** the **Drain** (worker) and the **Hatchmaw** (seat).

| Drain | Hatchmaw |
|---|---|
| A hatched worker on four legs, two ice sickles raised, a team frill and no face. | A torn pit with the Mouth's light deep in its throat, ice fangs, lobes of chitin banded in bone plate, horns with team membranes, larvae on the crust. |

What production should change:
- Give the Drain a step more size, and a carry pose for frost ore.
- Break up the Hatchmaw's lobes a little more, so its lower edge isn't a row of buns.

---

## 2. The Brotherhood of the Gnash (`horn`): Command & Conquer

**In a sentence:** a horde that found an industry and lashed it to its beasts: soot-blackened hide and timber, tarnished bronze plate and rivets, bone, and Bitterium's sick green glowing in every lamp, breech and coil.

**The nod.** Command & Conquer's Brotherhood reads as black-and-red militarism, a fist emblem, green crystal everywhere, stacked-ring coils and obelisks, and the mammoth tank's twin barrels. Ours:
- The black is soot and tar on hide.
- The fist is daubed in bone paint.
- The crystal is Bitterium, jagged and yellow-green.
- The coil is a tarred mast wound with bronze rings on a cairn.
- The Mammoth Tusker has **four tusks** where the tank has twin barrels, and a howdah where it has a turret.

We never copy the faction emblem, the tank's turret, the Obelisk's exact shape or the original's red-black livery. Red is the team colour, not the people's.

**Palette** (dark → light):

| Ramp | Hex | Use |
|---|---|---|
| Soot | `#161210 #241c18 #342822 #46372e #5a4a3e` | Tarred timber, blackened hide: the people's black. |
| Bronze | `#2e2212 #4a3618 #6a4f22 #8c6c32 #b08e4a` | Plates, bands, coils, tubes: tarnished, one lit edge. |
| Bone | `#4a4030 #6e6248 #948666 #b8aa86 #d4c8a4` | Tusks, stakes, skulls, fist paint. |
| Wool and hide | `#1a120c #2c1e14 #42301f #5a432c #735a3c` | Beasts (boar, yak, mammoth). The Tuskborn's hide ramps in `hero/horn.ts` stay for buildings. |
| Bitterium | `#1e3a16 #2e5a22 #4e8a34 #7cc04a #c8f08c` | Magic: crystal, lamps, breeches, arcs. Hue about 95°, yellower than any team green. |
| Obelisk | `#14121a #26222e #3a3446 #544c62`; violet `#4a2a6a #7c529b #a87ad0 #e0c8ff` | The Obelisk of Night only (`hero/gnash.ts`). |

**Materials and textures.**
- Hide is laced and patched, sagging between poles.
- Timber is tarred and split.
- Bronze is riveted plate with one bright edge and a green bloom of corrosion near the crystal.
- Bitterium is hard faceted shards (lit left, dark right, a glint) growing from the ground and strapped in sacks.

The Tuskborn's leftover slots are being recast as C&C sound-alikes by the Gnash's owner (decision 4). Until each lands, its row below gives only the class and the material rules above.

**Silhouette language.** Broad and low, with curving tusks, horns and stacked rings. Infantry are squat. Beasts are wider than tall and carry something industrial on their backs. Defences are the only tall shapes (the coil, the obelisk, the Raven Tower's ear), so a Gnash base's skyline is its defences.

| Class | Units | Size at 1× | Must read as |
|---|---|---|---|
| S | Drudge; the sapper slot | 12–14 | Drudge: a hunched labourer with a seed sack and a mending mallet; he doesn't build. The sapper (the Blastkin today) is pending recast. |
| M | Conscript; the ranged and caster slots | 13–18 | Conscript: broad, a shield of hide and bronze. The ranged and caster slots (the Spearhurler and Hexer today) are pending recast. |
| L | Tusk Rider, Stealth Boar, Hogvester | 20–24 long | Boars with tusks forward. The Stealth Boar has crystal-ash shimmer, not a fade. The Hogvester is a boar dragging an iron sledge of crystal. |
| XL | Mobile Construction Yak; the siege slot | 26–32 | Yak: a shaggy yak under a folded yurt and crane. The siege slot (the Skullflinger today) is pending recast. |
| Air and scout | pending recast (the Ember Drake and Skull Balloon today) | as today | |
| Champion | The Prophet Ruk | 20 tall | An old warrior in a prophet's mantle, a crystal-lit staff. |
| Ultimate | Mammoth Tusker | 46×40 | Four tusks, a howdah with twin crystal tubes, wool to its feet. |

**Buildings.**
- Footprints are **rounded yurts inside squared compounds**: hide domes, log fences, crystal lamps on poles.
- Every building is within 6 tiles of another (the sidebar rule), so a base is **a dense ring**.
- The Construction Yurt's **crane** is the landmark (built: `hero/gnash.ts`).
- Power Drums sit in rows.
- On the screen, read it by the skyline of coil, obelisk and crane over low domes, and green light at every door.
- On the minimap, read it by **the green of the Bitterium fields** beside the veins, the only green-tinted ground any people makes (already drawn: `CrystalOverlay.ts`).

**Effects and magic.**
- Bitterium arcs are jagged green lines that crawl down the coil.
- The Obelisk's bolt is a violet beam with a long charge hum. It's the only violet the Gnash own, so keep it a colder and darker violet than the Rimeswarm's.
- Fire is real orange.
- Crystal underfoot gives off a faint green haze on infantry that stand in it.

**Readability rules.**
- **Team colour:** broad **hide drapes and banners** on beasts and buildings: the howdah's drapes, the hide at a coil's foot, the tent banners. On a man it is **trim** (a tabard or cape strip, a wrap, a shield's face, a band on a tube or keg, about an eighth of him), and his own stuff (a pale wolf pelt, bone, bronze, hide) carries the rest. Painted head to foot, a packed Gnash army read as one red mass (art round 9).
- **Bitterium must never be team green.** It's hue 90–100°, high value, small, faceted. Team green (side 3) is 120°, mid-value, cloth.
- The screen grade pulls greens down (the leafy band). Crystal art should sit a step brighter than looks right raw; the frames' coil crystal came out dull after the grade.

**Style frame:** the **Mammoth Tusker** (ultimate) and the **Tusla Coil** (defence).

| Mammoth Tusker | Tusla Coil |
|---|---|
| A war mammoth, back sloping from the hump, wool hanging to its feet, four tusks banded in bronze, a soot-timber howdah with twin crystal tubes, team drapes with the fist daubed on, a sack of Bitterium. | A tarred mast wound with bronze rings narrowing to a claw that holds a shard, green arcs crawling down, team hide at the foot, bone stakes, a cairn of field stone. |

What production should change:
- Make the howdah narrower still, so the beast is two-thirds of the silhouette.
- Make the coil's crystal brighter (see above).

---

## 3. The Night Elms (`wild`): Warcraft III's night elves

**In a sentence:** the old wood after dark: grey bark and moss, leaves gone the blue-grey of a tree at night, pale ash great-cats, and cold lavender moonlight on every glaive, lamp and blossom.

**The nod.** Warcraft III's night elves read as moonlit violet and teal, trees that walk with faces in the bark, huntresses on striped great-cats throwing three-bladed glaives, wisps, and moon wells. Ours:
- The palette is moonlight on grey, not violet skin.
- The cats are pale ash, striped dark.
- The glaive is three crescents.
- The ancients sleep on folded root-knees with boughs for arms.
- No one has pointed ears ([PARODY.md](../PARODY.md)): antler tines on hoods instead.

We never copy the elves' armour, the ancients' carved faces or the Moon Well's stonework.

**Palette** (dark → light):

| Ramp | Hex | Use |
|---|---|---|
| Bark | `#1e1812 #2e241a #403226 #544434 #6a5844` | Trunks, roots, boughs: a step lighter than the forest's bark, so a walking tree keeps an edge in a wood. |
| Moss | `#24301e #334228 #445634 #5a6c42` | Roots and feet, sparingly. |
| Night leaf | `#1c2026 #262e36 #36424c #4a5862 #627078` | Every Night Elm crown: blue-grey, **under 30% saturation** (sides 2–7 repaint saturated blues as team colour). |
| Ash | `#3e3c46 #5c5a66 #807e8a #a6a2ac #c8c2c8` | Great-cats, the Priestess's mount, pale stone. |
| Moonlight | `#302650 #4c3e82 #8070c4 #b4a6ea #e6e0fa` | Magic: glaives, lanterns, hollows, blossoms, Starfell. Lavender, past the team blues. |
| Leather | `#1e1614 #30241e #44342a #5a4636` | Riders' hoods and jerkins. |

**Materials and textures.**
- Bark has twisting furrows and moss at the foot.
- Leaves grow in **clumps with lit tops and dark undersides**, drooping at the ends (an elm's vase), never one round blob: in the frames' first pass a blob crown read as a storm cloud.
- Fur is striped.
- Moonlight is small, pale points and edges.

**Silhouette language.** Rounded, organic and tall. Riders are slim and lean forward. Trees are vase-shaped, with crowns wider than their trunks. Hoods carry antler tines. Nothing has a straight edge except a glaive's blade.

| Class | Units | Size at 1× | Must read as |
|---|---|---|---|
| S | Whisp, Rotbloom | 8–12 | Whisp: a light mote with a trail (built). |
| M | Sentinel, Druid of the Talion | 12–18 | Sentinel: a hooded archer with a long bow. Talion: feathers and a staff. |
| M+ | Druid of the Clause | 16–18, broad | A bear in a leaf hood. |
| L | Hauntress, Hippogriff, Night Owl | 22–30 | Hauntress: a striped pale great-cat, a low rider, a glaive raised. |
| XL | Mountain Gaunt, Uprooted Ancient | 28–40 | Walkers that look like their building: each ancient walks with its own crown. |
| Champion | Green Warden; the Priestess of the Gloam | 20–24 | The Priestess rides a pale great-cat larger than the Hauntress's, a bow drawn. |

**Buildings.**
- **Every building is grown, not built**, standing in a moss ring, and **each its own shape** at 1× (one blue-black tree each read as one building): the ancients on their roots, each a different creature (a gate, a weeping curtain, a roost), the Tree of Strife's great trunk, the Moonwells' basins and crescents, a lodge, a stump, a henge, a crag.
- Footprints are round. Crowns overhang the footprint's north edge, and roots spill past its sides.
- Tiers age the seat: the Tree of Aches is broader and hung with moss; the Tree of Grudges is hollowed, its crown thinning, moonlight in the hollows.
- An uprooted ancient must be the same tree on legs.
- **No faces** on any ancient, asleep or walking ([PARODY.md](../PARODY.md): buildings have no faces). What reads as "ancient" is the posture: root-knees folded under, boughs resting like arms, a heavy bark brow. Avoid two knots or hollows side by side, which read as eyes.
- **On the screen**, a base reads as a grove that doesn't match the wood around it: blue-grey crowns among the olive forest, lavender lanterns, team ribbons in the boughs.
- **On the minimap**, the base sits in and at the edge of woods, spread out. It needs nothing more.

**Effects and magic.**
- Moonlight is lavender-silver: glaive trails, Starfell's streaks, the Moonwell's pool.
- Shademeld wants a **shimmer of its own** for the owner (a faint lavender outline), not just a fade.
- Entangle uses bark-brown roots.
- Detonate is a white-lavender burst.

**Readability rules.**
- **Team colour:** the rider's **cloak and saddle cloth**, the **ribbons hung in the boughs**, and a cloth over a hollow's door. On foot it is **trim** in the dye's middle steps (a tunic and apron, a stole, a dyed hem, a strip down the cloak's back, a band on the Sentinel's hood, a binding under the Clause's claw), and the cloak is their own stuff: dusk wool, bearskin, feathers. Dyed whole, the cloaks were the lightest thing on each figure and a packed army read as one red mass (art round 9).
- **Night Elm crowns must never be the forest's olive**: blue-grey is how their buildings read apart from the trees they hide among.
- Moonlight is small and pale (under 10% of a sprite).

**Style frame:** the **Hauntress** (cavalry) and the **Ancient of Woes** (barracks).

| Hauntress | Ancient of Woes |
|---|---|
| A pale striped great-cat in a long prowl, a low hooded rider with tines swept back, a team cloak, and a three-bladed moon glaive raised. | An ancient asleep on root-knees, boughs resting like arms, a hollow at its foot lit lavender (the door slightly too small), an elm's vase of night leaves with moon blossoms, team ribbons and a moon lantern. |

What production should change:
- Make the Hauntress's rider a step bigger and paler against the cloak.
- Give the cat's head ears and a muzzle that read at 1×.
- Widen the Ancient's crown to the full footprint.

---

## 4. The Supreme Council (`well`): Supreme Commander

**In a sentence:** engineered, not grown or sewn: dressed limestone and verdigris bronze, rivets and ducts, square and symmetrical, few and heavy, with ley light (a pale sea-green) in every slot, seam and core.

**The nod.** Supreme Commander reads as vast engineered scale:
- bipedal bots with no faces;
- shield bubbles over a base;
- extractors on resource points;
- build beams streaming from engineers;
- the experimental rising from its scaffold;
- the strategic zoom's icons.

Ours is the same logic in masonry: the wrought are dressed stone blocks on bronze joints with a glowing slot for a face, the shield is a ley dome thrown by a bronze ring, and the beams are ley light.

We never copy any SupCom faction's livery or a unit's model. The UEF's grey-blue and the Aeon's gold curves are both off limits; we are limestone and verdigris.

**Palette** (dark → light):

| Ramp | Hex | Use |
|---|---|---|
| Limestone | `#2e2b25 #46423a #5e5848 #787060 #928a72 #aca28a` | Bodies and buildings: dressed blocks, chamfered, grimed at the foot. |
| Verdigris | `#1e2c28 #2e443c #445e54 #5e7a6c #7c9888` | Bronze gone green: bands, arms, pipes. **Under 30% saturation**; the `0x2f9c8f` faction colour is for the UI only. |
| Bronze | `#3a2a18 #5e4426 #86643a #ae8a52 #caa86c` | Worn edges, rivets, the maul's head, rings. |
| Ley light | `#1c4a3a #2e7a5c #52b088 #96e0bc #d4f8e6` | Magic: face slots, cores, ducts, build beams, the dome. Hue 150–158°, short of the team swap's 165°. |
| Slot | `#0e1210` | The dark a slot glows out of. |

**Materials and textures.**
- Stone is dressed in courses with a lit top face and a chamfered edge, and grimed and sooted around every slot.
- Verdigris bronze is banded and riveted every 3–4 px.
- Ley light only comes out of a slot or seam, never off a surface.

The Wellwrought's leftover slots are recast as SupCom sound-alikes (decision 4, landed 2026-12-02; the roster is in [wellwrought.md](wellwrought.md#roster)). Each is a wrought bot: dressed stone on bronze joints with a slot of ley light, never a SupCom model.

**Silhouette language.** Square, blocky and symmetrical. The wrought are wider than tall, with heads replaced by slots. Buildings are stepped plinths, arches and ducts, mirrored left to right. Few units, each heavy: their silhouettes are the chunkiest at every size class.

| Class | Units | Size at 1× | Must read as |
|---|---|---|---|
| S | Ingeneer; Fire Beadle | 12–14 | Ingeneer: a robed engineer with a stone tool block and a beam lens. Fire Beadle (the walking bomb): a low bronze beetle with a cistern on its back, seams glowing. |
| M | Mech Mason; Lobber | 16–20, wide | Mech Mason: a stone block with a slot, square legs, a maul. Lobber (artillery): squat and wide, a short bronze mortar on its back, tilted up. |
| L | Mangoose; Torcher; Humming Kite | 20–26 | Mangoose (the fast bot): long two-jointed legs, a narrow body, a crank-fed bolt-thrower. Torcher (bomber): a bronze-ribbed kite with a burning lamp slung under it. Humming Kite (air scout): small, square, one big lens. |
| XL | Fat Golem; Parcival | 28–36 | Fat Golem: a blocky giant with a cistern chest and a hatch a unit steps out of. Parcival (the armoured assault bot): the tallest wrought, plated, a long ley cannon on one arm. |
| Caster | Parishield | 18–22 | A stone bot carrying a bronze ward ring over its shoulders, an Undrunk's light at its heart. |
| Champion | Supreme Councillor Ashlar | 30–34 | **An armoured command suit**, the SupCom ACU nod, with Ashlar as its pilot: a walking block of stone and bronze, a size step over the Mech Mason, a ley core in the chest, a build lens on one arm and the Sluice Lance on the other, Ashlar visible in an open cockpit or behind a slot. |
| Ultimate | Galvanic Colossus | 48+ | Verdigris bronze, a ley core, tractor claws. |

**Buildings.**
- Footprints are **squares on a grid**, and every building lines up on the conduits.
- Arched doors, stepped plinths, ducts and sluice gates.
- Tiers add a storey and a bronze dome (Mark II), then a ring and a core (Mark III).
- The Mass Exactor is a pump over the vein with a piston beam and no crew.
- **On the screen**, a base reads as an orderly grid of pale stone joined by straight bronze channels.
- **On the minimap**, read it by the **straight conduit lines** between squares, the only straight-line pattern any people draws. The conduits are 1×1 buildings, so they already show.

**Effects and magic.**
- **Build beams** are thin, straight ley lines from each Ingeneer to its work, a single 1px line with a brighter head. Today they are aether motes.
- The **Ward dome** is a pale sea-green hemisphere drawn as an outline, with a ripple where it's hit. It pops in shards and refills from the ring up.
- Overcharge flares every slot.
- Ashlar's death blast is a ley-white ring.

**Readability rules.**
- **Team colour:** a **squared enamel plate rimmed in bronze**, on the chest of a wrought (on its flank in profile, its back from behind) and on a plinth's face, plus square hung cloths on big buildings; on a wrought, too, an enamelled lip under its pale stone lid and enamel faces under its pauldrons' stone caps. Enamel is the ramp's middle, never the lightest thing on a wrought. Never a flowing banner: everything they own is square.
- Ley light stays under 165° hue.
- The verdigris stays desaturated, or it turns to team colour on sides 2–7.

**Style frame:** the **Mech Mason** (melee) and the **Ward Generator** (shield).

| Mech Mason | Ward Generator |
|---|---|
| A headless block of dressed limestone with a slot of ley light, verdigris bands and rivets, square legs with bronze knees, a team enamel plate, a bronze maul over the shoulder. | A stepped plinth with ducts, four verdigris arms bending in to hold a bronze ring, a core of ley light in it, team enamel on the face, the dome's first light rising. |

What production should change:
- Give the Mech Mason a darker underside and a stepped "brow" over the slot, so its top reads at 1× as more than a box.
- Draw the Ward Generator's dome as an effect, not in the sprite.

---

## 5. The Empire of Ages (`crown`): Age of Empires

**In a sentence:** a realm that rebuilds itself every Age: thatch, then timber and rubble stone, then dressed stone, then white stone and gold. Wide, upright and orderly, with brown wool on its Monks and gold kept for bells and reliquaries.

**The nod.** Age of Empires reads as:
- the town centre: a wide central building with a bell, ringed by lean-tos, that villagers run into;
- brown-robed bald monks with staffs;
- the whole base changing look with each Age;
- trebuchets, walls, gates and the Wonder.

Ours is the same scheme in our grim palette:
- the Town Sentry: wide, with a central bell-cote at the ridge;
- tonsured Monks with a crook;
- **every building drawn four times**, one per Age.

We never copy any AoE civilisation's architecture set, the town centre's model or the monk's sprite.

**Palette** (dark → light):

| Ramp | Hex | Use |
|---|---|---|
| Habit | `#24180f #382618 #4e3622 #664830 #7e5c3e` | Monks' undyed wool. |
| Rubble stone | `#29282b #3b393b #504d4c #67635e #7f7a72 #969086` | Feudal plinths, towers. `P.stone` for the Castle Age. |
| Timber | `#1e1610 #30241a #463626 #5c4a36` | Frames, gates, crooks. |
| Limewash | `#4e483e #6a6354 #878070 #a29a86` | Between timbers. Never white. |
| Shingle | `#1e1614 #2e211c #413026 #574132 #6c5240` | Feudal roofs. `P.thatch` (dulled) for the Dim Age; `P.slate` for the Castle Age. |
| Gold | `#4a3008 #6e4c10 #9a7020 #c49a38 #e0c060` | The accent: bells, reliquaries, banner charges, the Wonder. Small. |

**The four Ages**, which every building shows (decision 9: every building, not only the seat):

| Age | Walls | Roofs | Signature |
|---|---|---|---|
| Dim | Wattle and daub, posts | Thatch | A palisade, no stone |
| Feudal | Rubble stone ground floor, limewashed timber storey | Dark shingle | The bell-cote, banners |
| Castle | Dressed stone, crenellations | Slate | Towers at corners, arrow slits |
| Imperious | Pale stone (`#8c8678` to `#c2bcae`, never white), gold trim | Slate with gilded ridges | Gilded finials, the Wonder's dome |

**Materials and textures.**
- Stone is coursed, with lit top edges and soot at the foot.
- Timber frames carry braces.
- Limewash is speckled and stained.
- Shingle sits in courses.
- Cloth (banners, surcoats) hangs straight and falls in two folds.

**Silhouette language.** Upright and vertical: polearms, kite shields, spires, pennants, crenellations, the triangle of a hipped roof. Infantry stand straight. The unit lines step up in kit with each Age, visibly, not just in name:
- Militia: a leather cap, a club;
- Man-at-Arms: a kettle helm, mail, a sword;
- Long Swordsman: a great helm, a surcoat;
- Longer Swordsman: plate, an absurdly long blade (the joke in the art).

| Class | Units | Size at 1× | Must read as |
|---|---|---|---|
| S | Villein | 12–13 | Tool over the shoulder: an axe, a pick or a basket. Never a weapon. |
| M | Militia line, Archer / Crossbowman, Longbowman | 13–18 | Upright; the weapon tells the line. |
| M+ | Monk | 14×22 with the crook | Brown habit, tonsure, crook, team scapular. |
| L | Scout Cavalry → Knight → Cavalierish → Paladin | 22×23 | The horse's barding and the rider's helm step up per Age. |
| XL | Mangonel, Trebuchet | 24–34 | A Trebuchet packed (a long cart with its arm down) and unpacked (the arm up, the counterweight hung). |
| Champion | Dame Isolde | 22–24 | Mounted, plumed, a keg with a ribbon. |
| Ultimate (building) | The Wonder | 4×4, 90+ tall | A cathedral climbing out of its scaffold. |

**No air.** The Skyhawk Rider, the Ornithopter and the Eyrie are cut, along with the Powder Sapper's air role (decision 3). The Empire needs no flying art, and the **Watch Tower is its detector**: give it a lantern or a lookout's platform that says so.

**Buildings.**
- Footprints are **rectangles and squares arranged as a town**: Houses in rows, walls with gates, towers at the corners.
- The Town Sentry is the widest building on any map. Its bell-cote is the landmark at every Age.
- Every building has a gate or door on its south face, and team banners beside it.
- **On the screen**, a base reads as a walled town whose materials tell you its Age at a glance.
- **On the minimap**, read it by **wall lines** enclosing a dense core. The Wonder's countdown shows on every HUD already.

**Effects and magic.**
- The Monk's Hymn of Turning is a warm amber-gold halo and motes, the only warm magic in the game.
- Relics glow pale gold.
- The Age-up shows a gold flash on every building as it redraws.
- Arrows from the Sentry.
- The Trebuchet's stone, and fire.

**Readability rules.**
- **Team colour:** plain heraldic cuts: on a man it is **trim**, a **cross** on his white surcoat (the tabard strip collar to hem with a crossbar shoulder to shoulder, the Empire's people mark: DISTINCTNESS.md); on the line (melee, every Age) the cross moves onto the face of the dark kite shield, chin to knee, in the dye's middle-to-light steps because its ground is dark (the one exception to "darker steps"), and, only where a load covers the cross (the Archer, the Longbowman, the Villein), a narrow **head band** in the dye: on the Archer's hood, round the base of the Longbowman's hat crown (never the whole crown, the Company's cut), on the Villein's straw hat; the hood or hat stays dark or straw. The cross and the band are the Empire's only two places for the dye (DISTINCTNESS.md 9b492e33), a pale on his shield or pavise, a cap band, a hood or hose, the Monk's scapular, about an eighth of him, in the dye's darker steps (`DYE` in `pixel/doll.ts`), with quilt, buff, mail, plate and linen round it, lighter than it; on a horse and an engine, caparisons that grow with each Age and banners. (The art director's pass, 2026-12-03, found upright strips at 2–14% read as beige; art round 9 found dyed coats from hood to hem, 15–22% and the lightest thing on each man, made a packed army one red mass. The strip is four pixels wide, so it holds a 3×3.) The Gnash wear theirs as hides and paint, so the cut, not the amount, keeps the two apart.
- Gold stays small: bell, charge, finial.
- Team side 2 is a gold hue (45°), so the Empire's gold must be a step browner and much smaller than any team area.

**Style frame:** the **Monk** (caster) and the **Town Sentry in the Feudal Age** (seat).

| Monk | Town Sentry (Feudal) |
|---|---|
| A long brown habit with folds, the hood fallen back, a tonsure, a rope girdle, a team stole, a crook taller than he is. | A rubble-stone ground floor with arrow slits and a great arched gate, a limewashed timber storey with braces and lamplit shutters, a broad hipped shingle roof, lean-tos with pennants, a bell-cote at the ridge with the bronze bell in its arch, team banners at the gate, and the gold slot. |

What production should change:
- Draw the other three Ages from the same footprint.
- Give the Monk a turn of the head and a raised hand for the Hymn pose.

---

## 6. The Company of Zeroes (`coin`): Company of Heroes

**In a sentence:** sellswords in squads: patched ochre and whatever they took off the last man, kettle hats and sallets, sandbags of earth, and a camp that could be on the road by sunset.

**The nod.** Company of Heroes reads as:
- squads of men in loose formation, each a little different;
- the helmet shapes;
- sandbag lines;
- capture-point flags on poles;
- the HQ truck;
- the machine-gun team's tripod and smoke;
- the retreat;
- chevrons.

Ours:
- **Squads drawn as four different men.**
- Two 15th-century helmets that happen to echo the war's two silhouettes: the **kettle hat**, brim and shallow dome, and the **sallet**, deep bowl and flared tail.
- Lines of **earth sacks**.
- Stakes with team pennants and a coin sigil.
- A covered wagon for the HQ.
- The Ribald Gun's multi-barrel cart.

We never copy a period uniform, a national insignia or a unit model, and never a swastika, star or roundel of any kind. Our sigil is a coin.

**Palette** (dark → light):

| Ramp | Hex | Use |
|---|---|---|
| Ochre | `#2e2212 #4a3818 #664c22 #84652e #9c7c3c` | Padded coats, the company's cloth. Desaturated, so it never reads as side 2's gold or side 5's orange. |
| Drab | `#262a1e #3a4030 #505840 #667050` | Second-hand coats, patches. |
| Madder | `#2e1a16 #48281e #5a3e2e #745240` | Patches, caps. Kept under the toCyan rule (see "Pipeline rules"). |
| Leather | `#20140c #342214 #4c321e #624630 #7a5a3a` | Boots, belts, wagons' harness. |
| Steel | `#1c2024 #2e3438 #464e54 #646c72 #8a9296` | Hats and barrels: dull, one lit edge. |
| Canvas | `#34302a #4c4538 #655c48 #7e735a #968a6c` | Tents, wagon bonnets: patched and stained. |
| Sack | `#2a2218 #3e3324 #564832 #6e5e42 #857252` | Earth sacks, the Pavise's fill. |
| Coin | `#6e4c10 #9a7020 #c49a38 #e0c060` | The sigil, chevrons on the HUD, Renown. Tiny. |

**Materials and textures.** Everything is **patched**: a square of another cloth on a coat, a tent or a bonnet. Canvas sags between hoops and poles. Steel is dull. Sacks are lumpy, with a tie at one end. Wood is wagon-worn.

**Silhouette language.** **Clusters and diagonals.**
- Most Zeroes units are groups, standing in a loose stagger with a gap between men (decision 8):
  - **infantry squads** of three to five (Pikeneers, Triflemen);
  - **weapon teams** of two or three round one weapon (the Arbalest Team, the Ribald Gun Team, the Powder Cart's crew), and the Petardier as a two-man sapper team;
  - **mounted pairs** (Outriders);
  - and **single** vehicles, flyers and officers (the Camp Wagon, the Hired Drake, the Spyglass Balloon, the Tallyman, Captain Nell).
- Weapons are held at the port, on the diagonal across the chest.
- Buildings are tents, lean-tos and wagons: slanted canvas, wheels, poles with pennants.
- Nothing is permanent masonry.

| Class | Units | Size at 1× | Must read as |
|---|---|---|---|
| Man | every squad member | 11–13 tall | A hat of his own, a team sash. Men in a squad differ in hat, coat and pose. |
| Squad | Pikeneers 3, Triflemen 4 | spread over 1.5–2 tiles | A loose group, not a block. A pinned squad lies flat. Triflemen are a **ranged handgun squad** (decision 1). |
| Weapon team | Arbalest Team, Ribald Gun Team (2–3 each) | 1–1.5 tiles | The crew round one weapon: the pavise and the crossbow; the multi-barrel cart. |
| Mounted pair | Outriders | 2 tiles | Two riders, always together. |
| L | Outrider (each), Powder Cart, Ribald Gun cart | 20–26 | The Ribald Gun: a little multi-barrel cart with two crew. |
| XL | Camp Wagon, Hired Drake | 26–34 | A wagon is a building folded onto wheels. |
| Champion | Captain Nell Fourteen-Shares | 22 | Mounted, saddlebags, an officer's hat. |
| Call-in | The Second Bridge Company | | Ten men marching under a drum. |

**Buildings.**
- Footprints are **loose, irregular clusters**: a tent, a wagon, crates and a stake, never one block, held together by a shared yard of trodden earth and a front line of sacks.
- Every camp building could be packed: wheels or poles show.
- **On the screen**, a base is a few tents strung along a road and a chain of team pennants across the map.
- **On the minimap**, read it by **held-sector tints** and stake dots along the chain (planned, ART-TODO.md). That chain is the Zeroes' whole map identity.

**Effects and magic.**
- Their "magic" is bought: gold glints.
- Gunpowder: grey-white smoke, an amber muzzle flash.
- Suppression: a dull mark over a pinned squad, and the men flat.
- Cover: a small green-grey shield mark. It must not be team green: use the drab ramp's lightest step.
- Retreat: a white flag over the running squad.
- Barrage shells fall at an angle with a whistle.

**Readability rules.**
- **Team colour:** a **sash across every man's chest**, knotted at the hip (so a squad reads as one side even when spread), and trim in a step deeper than the coats: a slashed sleeve, a plume, a crest or a comb, a cap's crown, the pale on a pavise. Never half a doublet or a whole hat: a packed company in those was one mass of its colour. The **pennants on stakes and camps**, and the stripes on a tent's door flaps.
- Chevrons are a HUD mark, not painted on. The frames' first pass painted them on the corporal, and they read as a gold chest.
- Ochre stays desaturated.

**Style frame:** **Triflemen** (a squad of four) and the **HQ Camp** (seat).

| Triflemen | HQ Camp |
|---|---|
| Four sellswords standing loose: a sallet, a felt cap, a kettle hat and a hood; ochre, drab and madder coats with patches; team sashes; handguns at the port. | A patched ridge tent with team-striped door flaps and lamplight, the company's covered wagon pulled up beside it, crates, a map table, a curved double line of earth sacks, and the home stake: a tall pole, a team pennant with the coin. |

What production should change:
- Give the hats a lit top edge: on the dark themes (swamp, wasteland, volcanic) the squad's coats sink into the ground.
- They keep the handguns: Triflemen are a ranged handgun squad (decision 1). Their volley wants smoke and a flash from each man in turn.

---

## The six together

**Shape grammar, one per people.** A glance at any silhouette should place it:

| People | Shape | Line | Base footprint |
|---|---|---|---|
| Rimeswarm | Low, horizontal, spiked | Curves with points | Blobs on a crust |
| Gnash | Broad, low, stacked rings | Curving tusks, sagging hide | A dense ring of domes, a skyline of defences |
| Night Elms | Tall, rounded, vase-shaped | Organic curves, no straights | Trees spread at the wood's edge |
| Council | Square, symmetrical, chunky | Straight lines and arches | A grid on conduits |
| Empire | Upright, vertical, triangles | Verticals and spires | A walled town |
| Zeroes | Clusters, diagonals | Slants and sags | A string of camps along a road |

**Material, one per people.** Chitin and ice; hide, bronze and soot; bark and leaf; limestone and verdigris; stone, timber and limewash by Age; canvas and patched wool.

**Magic, one colour each:**

| People | Magic | Where it comes from |
|---|---|---|
| Rimeswarm | Deep violet `#7a4ad0` | Out of the dark: throats, eye-pins |
| Gnash | Yellow-green `#7cc04a` | Hard shards, arcs |
| Night Elms | Pale lavender `#b4a6ea` | Small points and edges, from above |
| Council | Sea-green `#52b088` | Straight slots, seams and beams |
| Empire | Warm gold `#c49a38` | Halos, the bell |
| Zeroes | None | Powder flash and smoke; gold glints |

Rimeswarm violet and Night Elms lavender sit closest. They part by **value and source**: the swarm's is deep and saturated and comes out of a hollow; the Elms' is pale and sits on an edge. The Gnash's Obelisk violet should stay colder and darker than both.

**Team colour, placed by people**, so the same side reads the same across peoples while each keeps its grammar:

| People | Where team colour goes |
|---|---|
| Rimeswarm | Dorsal frill; membranes between horns |
| Gnash | Broad hide drapes and banners |
| Night Elms | A rider's cloak and saddle cloth; on foot, trim (tunic, stole, hem, a strip down the cloak); ribbons in the boughs |
| Council | Squared enamel plates; square hung cloths |
| Empire | The surcoat's cross (collar to hem, shoulder to shoulder) on every man (on the line, on the dark kite's face; a head band where a load covers the cross), the cavalry's caparison and the Trebuchet's mantlet; upright banners, pennants, shield pales, the Monk's scapular |
| Zeroes | A sash on every man; pennants on stakes and tents |

**The eight sides vs the six accents.** The team hues are blue 220°, red 2°, gold 45°, green 120°, purple 275°, orange 26°, pink 320° and near-black (`TEAM_HUES` in `palette.ts`). Three accents sit near a team hue: the Empire's gold, the Rimeswarm's violet and the Gnash's green. The rule that keeps them apart:
- **Team colour is a mid-value, saturated, flat mass of cloth or hide**, and the largest saturated area on a sprite.
- **An accent is either desaturated** (ochre, verdigris, night leaf, ash) **or a small, high-value emissive point** (magic). An accent is never a flat mass of cloth.

## Scale and proportion

One art pixel is one texel at **8 px per world unit** (`PPU`), so a tile is 16 px. Sizes at 1×, from [ART-AUDIT.md](../ART-AUDIT.md) §13 and §19:

| Class | Tall at 1× | Examples |
|---|---|---|
| Critter | 9–10 | Sheep, larva |
| Worker | 12–14 | Villein, Drudge, Drain, Ingeneer, Pikeneer |
| Line infantry | 14–18 (body about 12) | Militia, Conscript, Mech Mason (wider), a Trifleman |
| Caster, foot champion | 18–22 with staff | Monk, Hild, the Defroster |
| Cavalry, beasts | 20–24 long | Knight, Tusk Rider, Hauntress, Lurcher |
| Big | 26–36 | Trebuchet, Glacialisk, Fat Golem, Mountain Gaunt, Ashlar's command suit |
| Ultimate | 40–56 | Mammoth Tusker, Galvanic Colossus, the Overmaw's Hand |
| Flier | drawn at its size (flyers about 1.4×, scouts about 1.8×) | §19 |

The rules across peoples:
- **A worker is never taller than its line infantry.** A champion is a size step over its line. An ultimate is at least twice the largest ordinary unit.
- ~~**Line infantry share a height** (within 2 px) across peoples.~~ Retired 2026-12-03: it made the Empire, the Gnash and the Company one doll. Each people's line has its own height and width now ([DISTINCTNESS.md](DISTINCTNESS.md), "Rules across peoples").
- **A tree is about twice a man** (26–28 px). The Night Elms' ancients are a size up on the forest's trees.
- **Buildings fill their footprint:** 2×2 is 32 px wide, 3×3 is 48, 4×4 is 64. The seat is the largest silhouette in each base.
- A tower or defence rises up to twice its footprint's width. Nothing else rises more than one and a half times.
- **Squads** (Zeroes) are drawn man by man at line-infantry height. A squad of four covers about 1.5 tiles.

## Against the terrain themes

The frames on every theme the maps paint (`frames-themes.png`, graded) show where each people is at risk:

| Theme (maps) | Watch for |
|---|---|
| Forest (the Sundered Vale, Hollowcrown, the Crowned Ring, the Moot) | Night Elm crowns must stay blue-grey against the olive woods. Bitterium must stay yellower and brighter than the meadow. |
| Winter (the Winterfold, the Long Ice) | **The rime crust nearly vanishes on snow** (seen in the frames). The crust needs dark frost veins and a darker ragged rim so a Rimeswarm base still shows its creep. The Rimeswarm's dark chitin core keeps the units edged. The Zeroes' sacks go pale. |
| Swamp (the Drowned March, the Mirefields, the Wheelfen) | Moss on Elm roots matches the sallow moss ground: keep it sparing. The Zeroes' drab coats sink. |
| Wasteland (the Cinderwaste, the Sherds) | Soot, wool and ochre all sit on baked red earth. The Gnash and the Zeroes rely on ink outlines and a lit top edge here. |
| Autumn (the Tithefields) | Ochre, thatch and shingle sit close to the heath: the Empire's Dim Age and the Zeroes' camps want their team colour prominent. |
| Volcanic (the Hearthmouth) | Dark basalt swallows the darkest ramps (soot, chitin's bottom step). Every sprite needs its sky-lit top edge (`skyEdge` in `frames/kit.ts`, ART-AUDIT §18). |

## Pipeline rules (how this lands in code)

- **Paint team colour with the placeholder ramp** (`TEAM` in `Pix.ts`, `TEAM_KEY` in `palette.ts`), which `writeRGBA` swaps exactly. The older red-paint path (`toCyan`, then `toTeamHue` in `mw.ts`) guesses by hue.
- If art goes through `teamed()`, which every unit and building bake does today, two kinds of non-team colour get repainted:
  - **any colour with r > 1.45·g, r > 1.45·b and r > 90** turns cyan on side 0 (madders, leathers, skin, fire);
  - **any colour at hue 165–245° and saturation ≥ 0.3** takes a side's hue on sides 2–7 (blues, teals).

  Every ramp in this bible passes both. To check a file's hex colours:

  ```bash
  python3 -c "import re,sys,colorsys as C
  for m in re.finditer(r'0x([0-9a-f]{6})\b', open(sys.argv[1]).read(), re.I):
    v=int(m[1],16); r,g,b=v>>16,v>>8&255,v&255; h,s,x=C.rgb_to_hsv(r/255,g/255,b/255)
    if (r>1.45*g and r>1.45*b and r>90) or (s>=.3 and x>=.12 and 165<=h*360<=245): print(m[0])" src/pixel/frames/zeroes.ts
  ```
- **Weathering** (`weather.ts`) greys warm mid-saturation tones and turns team patches of 36 px or more into slate on crown, horn and well art (BASELINE "Bake gotchas"). Draw team areas as several smaller patches.
- **Glow** at night comes from lighting classes (`lighting.ts`: LAMP, PANE, MAGIC, HEARTH, WISP). A building pixel counts as MAGIC when its value is at least 0.75, its saturation at least 0.45, and its hue violet (252–324°) or green (90–166°). So:
  - the bright steps of the Rimeswarm's violet (`#b080ff`) and the Gnash's crystal (`#7cc04a`) glow already;
  - the Elms' lavender (too pale) and the Council's ley light (too pale or too dark) don't, and need an entry, as the Lionguard's `AETHER` has.
- **The grade** (`grade()` in `palette.ts`) takes about a third off greens and lifts nothing. Judge art graded, as the contact sheet's fourth row does.
- **Draw calls:** new art is sprites in the existing atlases and instanced batches. No new per-unit meshes (AGENTS.md).

## Production order

What carries each people's identity most, in the order to make it once the rosters are final. Each line is one asset or one family. Do the first block for all six before going deeper on any one. **Pending recast** marks a slot whose unit is being redesigned by its people's owner (decision 4): don't draw it until the new unit lands in that people's file.

**First, the six landmarks** (one per people, the seat or its signature):
1. **Rimeswarm:** the Hatchmaw and its two tiers; the rime crust's edge on snow (fix 1 below).
2. **Empire:** the Town Sentry in all four Ages; then the four-Age kit (thatch, timber, stone, white stone) as shared parts, and every Empire building in all four Ages.
3. **Night Elms:** the Tree of Strife and its two tiers, and the three ancients asleep (no faces), each with its walking form.
4. **Council:** the Wellhouse Mark I to III; the Ward dome effect; build beams.
5. **Gnash:** the Tusla Coil (the Yurt, the Refinery, the Obelisk and the Blossom are drawn already).
6. **Zeroes:** the HQ Camp; the stake and its pennant (the planting and the pull-down); held-sector tints on the minimap.

**Second, the signature units** (the unit a fan names first):

7. **Zeroes:** Triflemen and Pikeneers as squads (each man drawn differently, a loose formation, the pinned pose, the retreat flag, the Triflemen's volley); the Arbalest and Ribald Gun weapon teams; the Outriders as a mounted pair.
8. **Rimeswarm:** the Drain, the Lurcher with its burrowed mound, the Brineling; the Glacialisk and the Cold Maw as hatched beasts.
9. **Night Elms:** the Hauntress and her glaive bounce; the Druid of the Clause (bear); the Shademeld shimmer.
10. **Council:** Ashlar's armoured command suit; the Mech Mason, the Ingeneer, the Fat Golem; the Galvanic Colossus recut in verdigris.
11. **Empire:** the Monk and the relic on his back; the Villein; the infantry and cavalry lines stepping up per Age; the Trebuchet packed and unpacked; the Watch Tower as the detector.
12. **Gnash:** the Mammoth Tusker, the Stealth Boar's shimmer, the Conscript, the Prophet Ruk.

**Third, the rest of each roster and base**, people by people, in the build order of [README.md](README.md) (Rimeswarm, Gnash, Night Elms, Council and Empire, Zeroes). Pending recast until their owners land the new units:
- **Gnash:** the ranged, siege, caster, air, sapper and scout slots (the Spearhurler, Skullflinger, Hexer, Ember Drake, Blastkin and Skull Balloon today), as C&C sound-alikes.
- **Council:** the Lobber, Mangoose, Parcival, Parishield, Torcher, Fire Beadle and Humming Kite (recast 2026-12-02; the Spout, Strider, Ley Lance, Undrunk, Kite Engine, Burst Cistern and Sounding Kite's sprites today).

**Production fixes** (the weak spots the style frames showed; each lands with the asset it belongs to):
1. **Rime on Winterfold snow.** The crust nearly vanishes on snow. Give it dark frost veins and a darker, ragged rim, so a Rimeswarm base still shows its creep on the Winterfold and the Long Ice.
2. **Triflemen on the dark themes.** Their coats sink into swamp, wasteland and volcanic ground. Give every hat a lit top edge, and keep the team sash at full value.
3. **Bitterium green under the grade.** The screen grade's pull on greens leaves the crystal dull. Draw it a step brighter and yellower than looks right raw, and judge it graded.
4. **The Hauntress's rider at 1×.** The rider is lost against her cloak. Make her a step bigger and paler, and give the cat's head ears and a muzzle that read.
5. **Lavender and ley light at night.** The Night Elms' moonlight is too pale, and the Council's ley light too pale or too dark, for `lighting.ts`'s MAGIC band, so neither glows after dusk. Give each a lighting entry, as the Lionguard's `AETHER` has.

**Last, the shared polish:** each people's death and morph effects, the champions' busts for the HUD, and the war-table icons for the strategic zoom. The Council's war table is the place to nod at SupCom's strategic icons: a shape per class, for every people.

## Decisions (the user, 2026-12-02)

The questions this page first raised, where a design doc's unit list left the art ambiguous, and the user's answers. Each is written into its people's section above.

1. **Triflemen** are a ranged handgun squad. The frames' handguns stand.
2. **The Night Elms' ancients have no faces**, per [PARODY.md](../PARODY.md). ART-TODO.md's "faces and legs folded under" is superseded: legs folded under, no faces.
3. **The Empire has no air.** The Skyhawk Rider, the Ornithopter and the Eyrie are cut, along with the Powder Sapper's air role. The Watch Tower detects.
4. **The Gnash's and the Council's leftover slots are recast** to their homages: C&C and SupCom sound-alikes in the same slots. Their owners are redesigning them now; the production list marks them pending recast.
5. **Supreme Councillor Ashlar is an armoured command suit**, the SupCom ACU nod, with Ashlar as its pilot.
6. **The Glacialisk and the Cold Maw are hatched beasts.**
7. **The Cairn's name is dropped.** Overlorns carry the Rimeswarm's supply, so the slot needs no art.
8. **The Company's units:**
   - infantry squads;
   - weapon teams of two or three;
   - mounted pairs;
   - single vehicles, flyers and officers.
9. **The Empire shows every building in four Age looks.**
