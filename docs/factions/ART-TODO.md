# Art to do after the homages

The user's order (2026-12-02): every people's mechanics and units first, with placeholder art, then one art pass. This is that pass's checklist: each line is something drawn with a stand-in today. The building baseline (last scores, open issues, what kept failing) is [docs/art-audit/world/BASELINE.md](../art-audit/world/BASELINE.md). The direction each line is drawn to (palettes, silhouettes, team colour, production order) is [ART-BIBLE.md](ART-BIBLE.md).

## The Rimeswarm (`rime`)

Drawn in the art pass (2026-12-02), to ART-BIBLE §1 with `src/pixel/rimeKit.ts`; captures in [docs/art/production/rimeswarm/buildings/](../art/production/rimeswarm/buildings/):
- every building, grown rather than built (`src/pixel/hero/rime.ts`): the Hatchmaw, Lairmaw and Hivemaw (a wide flat ring of plated lobes round a violet throat; a back lobe and second ring of horns; then a spire of horns and a second, smaller maw), the Spawning Floe, Hydrolisk Den, Devolution Chamber, Lurcher Den, Defroster Mound, Mute Spire, Maw Pit, Shrunken Colony, the Frost Pit (full, thin and spent), the Ice Wall (every link) and the Rime Tumour (its own 1-tile growth). The Rimebound Cairn is gone;
- their stages: a swarm site (a crust patch with an egg mass and chitin nubs) and the half-grown frame (the mass cut off on raw sinew and ice shards);
- their hurt (`src/pixel/rimeWounds.ts`, hooked from `sprites.ts`): cracked plates weeping ichor and violet, then torn sinew and bites out of the crown. A hurt swarm building bleeds and steams rather than burning, and throws no firelight (`Looks.ts`, `Sky.ts`);
- the crawling Shrunken Colony (`camp`): `src/pixel/rimeColony.ts`, a plated bulb on six crab-splayed ice claws. Pulling up it heaves, tearing earth and rime, and shrinks to its half-grown frame before the crawler stands; rooting it grows on from that frame (`src/render/rimeLook.ts`, from the public `packAt` and `settingUp`; [colony-crawl.png](../art/production/rimeswarm/units/polish/colony-crawl.png));
- larvae (banded grubs) on the Maw's throat lip, and the cocoon (a plated shell with a violet heart): `src/fx/Brood.ts`, three instanced draws;
- the frost crust (`src/render/RimeOverlay.ts`) reads on the Winterfold's snow now: greyer, with dark veins and a darker ragged rim;
- polish (2026-12-02, [docs/art/production/rimeswarm/buildings/polish/](../art/production/rimeswarm/buildings/polish/)): a dying swarm building comes apart in ichor, ice and plate with a cold steam, no fireball or firelight, and leaves its own remains (`src/pixel/rimeRemains.ts`: a husk of fallen plates round a frozen violet pool, the throat a dark hole, ice shards standing out of it); the Mute Spire's rings five bold bands instead of stripes; the Spawning Floe's pool a dark wet rim, a sky sheen and the light welling under it; the Ice Wall a bright crest over a face in shadow.

Still wanting, from those:
- Drains going in and out of the Frost Pit; the Ice Wall weeping in a storm.

At night the swarm throws the Mouth's violet (rimeKit RIME_LIGHT in lighting.ts NIGHT_LIGHT): its throats' glows light the ground in their own colour, a faint pool round each building, and every beast carries violet rather than torchlight ([night-light-before-after.png](../art/production/rimeswarm/units/polish/night-light-before-after.png)).

Every unit drawn in the art pass (2026-12-02), hatched beasts all, in `src/pixel/rimeUnits.ts` with the kit: three drawn views (the side mirrored), walk, attack and die (a flash, a slump, then broken in a pool of ichor; flyers crash), captures in [docs/art/production/rimeswarm/units/](../art/production/rimeswarm/units/) (contact sheets per unit, the proportions line-up, battles on the Vale, the Winterfold and at night):
- **Drain** (`worker`): a plated dome on short legs, head under its lip, two ice sickles chipping; a sitting pose for the Frost Pit;
- **Rimeling** (`melee`), redrawn: lean and low, spines swept back, scythes forward. Drawn singly (a hatch of two is two units);
- **Hydrolisk** (`ranged`), redrawn: an upright S of belly scutes under a bone cowl rimmed in team colour, scythe arms, a glowing spit;
- **Brineling** (`sapper`): a rolling ball of lit brine banded in plate; its death is the burst, a ragged violet splash then a stain;
- **Lurcher** (`cavalry`): a long low burrower with raked spines; dug in, a crust mound whose spines thrust up to strike;
- **Defroster** (`caster`): robed in bone-white under a frost-violet hood, a cold halo, the hollow face;
- **Mutelisk** (`air`): an undulating eel on sinew wings;
- **Glacialisk** (`wearer`): a plated hulk on pillar legs with knees, a dark head slung low, great bone tusks that dip and sweep up;
- **Cold Maw** (`siege`): a crawling jaw, a plated brow over a gullet lit violet deep in the throat and ringed in ice fangs; it gapes and snaps;
- **Overlorn / Oversneer** (`scout`), redrawn: a chitin sac veined in sinew under a plated cap; as the Oversneer an eye-stalk rises out of it (the mark that it detects);
- **Hild, Queen of Shards** (`hild`): digitigrade and prowling, a plated chest, shards of ice fanned back with team membranes, a crown of icicles her tallest point, a blade arm;
- **The Overmaw's Hand** (`hand`): a pale hand on a carapace cuff with team frill and blades, weeping violet ichor; it closes into a fist to take;
- **burrowed:** every burrower sinks in two frames to a breathing crust mound with a team frill and a glow pin, and rises back out (`setForm` on the unit model, from `Looks.ts`; view only).

Still wanting, from those:
- Readability pass (2026-12-02, [docs/art/production/readability/](../art/production/readability/)): Hild is redrawn a champion's size (a 40 px cell): heavy reversed-knee legs in a wide stance, a deep plated chest and bone pauldrons, shard-wings fanned out from the shoulders with the team membrane slung between them (her one team region), and a crown of five icicles apart against the sky. The Mutelisk is a long plated eel in an S, thickest a third back from a jawed head, bone rings along its back and the team frill down its spine, on short wings. At night in a crowd the Rimelings and Hydrolisks read as ice spires (an outside review): the Hydrolisk's cowl is now rimmed broad in team colour, its eyes two-pixel violet, its belly scutes a quiet strip with two back spines, not a ladder of pale bands; the Rimeling's team frill runs its whole back. Both keep the pale ice blades, so in a dense night melee they are still busy rather than clean.
- Portraits: every unit's is a painted bust now (`src/pixel/rimeBusts.ts`), Hild's included: chitin plates over a real head. The legs and tendrils still dither faintly, the Drain and the Overlorn are the closest pair, and the busts predate the readability pass (Hild's crown and shard-wings match; the Mutelisk's eel body does not show in a head-on bust).

Effects and icons:
- **Effects:** drawn in `src/fx/SwarmFx.ts` (2026-12-02): a dirt-and-rime spray on burrow and unburrow; the Lurcher's ice spines erupting along the line through the target; the Mutelisk's violet-ice glaive arcing foe to foe; Consume's violet threads from the eaten Rimeling into the Defroster; Spawn Larvae's burst at a Maw; the sky splitting over the Overmaw's Hand and violet ichor at its wrist (`docs/art/production/rimeswarm/fx/`). Polished (2026-12-02): the spines carry a seam of the Mouth's light in the ice, so they keep an edge at night; the rift is drawn at the art's own scale, widest in the sky and running off the top of the screen down to a point over the landing. The ice motes off frost, spines and glaive: `Swarm.ts` names them (`g.fx.rimeMotes`) and `Effects` colours them rime-grey with violet glints.
- **Icons:** `larvae`, `spawnlarvae`, `morph`, `burrow`, `tumour` and `consume` redrawn in the swarm's violet and rime (2026-12-02, `docs/art/production/rimeswarm/fx/icons.png`): grubs on a Maw's lit lip, grubs flung up out of the throat, a split rime cocoon, a plated back going under the crust, a pale growth with a violet pore, a Rimeling unravelling into violet threads.

## The Empire of Ages (`crown`)

Drawn in the art pass (2026-12-02), to ART-BIBLE §5. Sheets and captures are in [docs/art/production/empire/](../art/production/empire/): `buildings-all-ages*.png`, `units-all-looks.png`, `battle/`, `journeys/`, and `before/` beside `after/`. The gallery is `/?gallery=pixel&ages` (`&ages=units` for the units; `&graded&theme=winter`, `&stages`, `&b=`, `&u=`).
- **Every building in four looks, one per Age** (`src/pixel/hero/empire.ts`, kit `empireKit.ts`): thatch and daub; timber over rubble with shingle; dressed stone, slate and crenels; pale stone with gilt ridges. That covers the Town Sentry (hall, keep and castle tiers, its bell-cote the landmark in every Age), House, Barracks, Archery Range, Blacksmith, Stables, Monastery (its housed relics shown in reliquaries), Siege Workshop, Chapel, Mining Camp (full, thin and spent), Ley Well, the Watch Tower (a lookout's lantern: the detector), Guard Tower, Bombard Tower, Castle and the walls (a palisade in the Dim Age). The Wonder is a cathedral climbing out of its scaffold: a site with a treadwheel crane, then the frame.
- **The view picks the Age from plain sim state** (`render/Looks.ts`): `ageSteps` of the side's research rides in a building's links. An Age-up redraws the base with a flash of gold. The placement ghost and the HUD portrait follow the Age. No getter was added.
- **Units** (`src/pixel/empireUnits.ts`), every facing and frame:
  - the Villein (straw hat, mattock, wicker basket);
  - the Militia line per Age: Militia (leather cap, club), Man-at-Arms (kettle helm, mail, sword and heater), Long Swordsman (great helm, surcoat), Longer Swordsman (plate, a blade as tall as two men);
  - the Archer per Age, and the Crossbowman; the Longbowman (hood and liripipe, a bow past both ends);
  - the Monk (tonsure, habit, team stole, crook), and with a relic casket on his back while he carries one;
  - Scout Cavalry, Knight, Cavalierish (dark caparison) and Paladin (grey horse, pale linen);
  - Dame Isolde (bare-faced under a team plume, a white horse, the ribboned keg);
  - the Trebuchet, packed on its cart while it rolls, unpacking as it stands, unpacked once it may throw (`unlimber`).
- **No Eyrie:** the Empire has no air (decision 17), so the Eyrie, Skyhawk and Ornithopter need no Empire art.

Polished (2026-12-02, second pass):
- **The Mining Camp** is worked harder each Age:
  - Dim: a windlass, a thatched lean-to and a spoil heap;
  - Feudal: a timber headframe, a framed shed, and an ore cart on its rails;
  - Castle: a stone engine house whose stack stands over the crag, and an ore bin on piers;
  - Imperious: a pale engine house, a gilded wheel, and a stamp battery.
- **The Archer's Castle kit is now dark:** a brigandine, mail sleeves, and the team colour only in a strip. The Imperious kit is a full team surcoat under a plumed sallet. **The Militia's club** is pale knotted ash, a head wider.
- **The Trebuchet's diagonals are a true three-quarter view.** The far frame and rail are lifted off the near ones, with the deck and cross-ties between them and the arm in the middle (`warp` in empireUnits.ts). **Its portrait** is that view in the pose of its look.
- **The Monk singing the Hymn** (`hymnOn`) lifts his crook under a ring of light. **A carried relic** shines: a bright grille and a sparse uninked halo round the casket (`relicLight`).
- **Walls by Age:**
  - Dim: a palisade lashed with withies;
  - Feudal: rubble under a boarded hoarding, its piers roofed in shingle;
  - Castle: dressed stone with cross-loops and machicolated piers;
  - Imperious: pale stone, gilt-capped, with banners on its corners and ends.
  - The Dim Age wall is called the **Palisade Wall** (`PALISADE_NAMES`, `buildingName` in defs.ts).
- **Siege Workshop and Archery Range:** the Workshop has a spare throwing arm leant against its end instead of the gin pole. The Range's lane is trodden earth in every Age, with a flagged step from the Castle Age.
- **Effects:**
  - the Breaching Charge goes up in powder smoke, keg staves and ribbon scraps over the shared blast (`src/fx/empireFx.ts`);
  - the Town Sentry shoots fire arrows (`src/fx/Shots.ts`).
  - Both are view-side only.

Readability pass (2026-12-02, [docs/art/production/readability/](../art/production/readability/)):
- **The Wonder has four Age looks:** a timber minster under deep thatch with one tall belfry of posts and a carved wheel window (Dim); a rubble abbey under shingle, two squat capped towers and a lantern (Feudal); a dressed-stone cathedral under slate with flying buttresses, twin spires, a rose window and a needle spire over the crossing (Castle); the pale cathedral with its gilded dome (Imperious). Its site and frame are in the Age's stuff too.
- **The Feudal wall's hoarding is one gallery:** mid-run tiles no longer stand a roofed turret each (a row of little roofs); the boarded gallery and its shingle pentice run on unbroken between the corner and end turrets, and a run through a tile is drawn in one stroke (two halves cut an ink seam down every tile).

Still wanting, from those:
- the Monk's Hymn is a held pose, not a gesture (the doll has no free-hand raise);
- Villeins running into the Sentry are still the shared effect;
- the Sentry's fire arrows are a few pixels at play scale: they read as sparks, not as arrows.

## The Supreme Council (`well`)

Production pass landed 2026-12-02 (before/after sheets, battles and proportions in `docs/art/production/council/`):
- **The roster:** all twelve wrought are drawn new on the bible's kit (`src/pixel/councilKit.ts`, `councilUnits.ts`). They are faceless stone blocks with a slot of ley light, and the Ingeneer has a beam lens and a stone tool block. Ashlar's suit is a size step over the Mason, with her in the cockpit. The Colossus has its tractor claws.
- **The works:** they use the bible's stone, verdigris and ley (`hero/well.ts`), with square hung cloths for team colour.
  - New: the Ward Generator; the Mass Exactor with a Mark II variant (`links`, from `Building.mark2`); the Colossus's scaffold; the Wellhouse Mark III's ring and core.
  - The Wrighting Floor, Walker Gantry, Kite Loft and Golem Pit show the wrought they raise.
  - The Cloister's obelisk is now an upright ring with a ley core in it, the Lodge's flooded door is fixed, and the Spillgate no longer leaks.
  - Their ley glows after dusk (`lighting.ts` `LEY_GLOW`).
- **Effects:** both are instanced, one batch each.
  - Build beams: `src/fx/Beams.ts`, a line from the lens to the work with a sweeping head.
  - The Ward Generator's dome: `src/fx/Wards.ts`, an outlined hemisphere solved per pixel. It ripples where hit, refills from the ring up and pops in shards.

Polish pass (2026-12-02, the same folder: `overcharge-night`, `ashlar-*`, `golem-hatch-night`, `ward-dome-snow`, `walker-gantry-before-after-3x`, `topbar`, `war-table`, `night-elms-moonlight`):
- **Coloured night light:** the light map is RGBA (`Renderer.lightMap`: rgb night light as a colour, a firelight). Any people can throw its own light with a `lighting.ts` `NIGHT_LIGHT` entry or a `BuildingLight.c`. The Council throws ley (`LEY_LIGHT`), and the Night Elms' moonglow throws lavender at half strength.
- **Slots and Overcharge** (`unitBatch.ts`, a sheet's `ley` flag): the slots light up to a ley the grade keeps after dusk. Under Overcharge they flare and the wrought's outline crackles with ley.
- **Ashlar** (`fx/councilFx.ts`): a ley-white ring blown out to the burst's reach as she shatters. Her blackout puts out every Council work's night light (off the grid is dark).
- **Fat Golem:** steam and ley at the hatch as an order nears done, and a gust as the unit steps out.
- **Colossus lift** (`fx/clawLift.ts`, from `g.fx.clawLift` in `Well.ts`): the foe hauled into the claws on two ley beams (the build beams' batch), held kicking, crushed in a ley-white flash, flung down where it stood (`council/after/colossus-lift.png`).
- **Portraits:** a painted bust per unit (`src/pixel/councilBusts.ts`): the slot for a face, Ashlar in her mitre in the cockpit.
- **Ward dome and beams:** laid over the ground rather than added. The dome's outline is two-tone, so it holds on snow and at night. The first Ingeneer, hidden in its site, beams from the site's front edge.
- **Walker Gantry:** the walker stands in a dark bay, and posed wrought in the works take weather-safe bronze.
- **Top bar and war table:** Mass, Energy and the Wonder clock have icons. A Council player's war table shows strategic icons, a frame per domain and a mark per role.

Still to do:
- **Mangoose:** redrawn in the readability pass (2026-12-02, [docs/art/production/readability/](../art/production/readability/)): a reversed knee in two clean strokes per leg (a "<" of stone thigh and bronze shin on a flat foot, the far leg back in shade) where three-stroke bird legs had crossed into a tangle; a wedge of hull leaning into the run with its slotted head thrust forward low; the bolt-thrower longer than the hull with its limbs swept back; head-on a broad hull on legs planted wide, the bow's limbs a V over the shoulders (level, they made it a table). Its team plate is still small for a crowd.
- **Ley pools on grass:** they lean lime where the meadow's green comes back under them. Teal would need the grade's teal-to-blue pull (`Renderer.ts`) to spare light.

## The Brotherhood of the Gnash (`horn`)

Production art (2026-12-02), drawn on the Night Elms' rig (`elms/rig.ts`); before and after captures, the proportions
page, battle shots on the Vale, the Vale at night and the Winterfold, and the defences in action in
`docs/art/production/gnash/`:
- **Units** (`src/pixel/gnash/units.ts` routes each key; `mwUnits.ts` asks it first): the Drudge, Conscript, Rocket
  Shoulder, Blackened Hand, Sabotusk, Prophet Ruk and the Borrowed Dead on foot (`folk.ts`: pixel-template heads, so
  faces read at 1×, a team drape on each shoulder, the line in quilt and leather so a crowd reads by body, not only
  drape); the Rocket Spotter (Spotter Training) with a marker pole and pennant; the Tusk Rider, the Hogtillery, the
  Hogvester dragging its iron sledge of crystal and the Mammoth Tusker (`beasts.ts`); the Mobile Construction Yak under
  the packed Yurt and its crane (`yak.ts`); the Porca and the Recon Bladder (`air.ts`). All eight facings, walk,
  attack and die.
- **Buildings** (`hero/gnash.ts`): the Construction Yurt (its site and frame stages are the Yurt unfolding off the
  Yak: the load set down, then the lattice opened under the crown ring on the crane's hook), Raven Tower, Temple of
  Gnash, Bitterium Refinery, Obelisk of Night, Tusla Coil, Power Drum, Bitter Blossom, the Hand of Gnash (a polished
  bronze fist out of the hall's roof), the Rocket Pit, the Hellipad, the Bloodforge, Boar Pens, Shrine of the Hand,
  Alchemist Den, Altar of Blood, Lookout and Spirit Well. Crystal lamps on posts mark the Brotherhood's own. No
  Palisade: the Gnash raise no wall (`BUILD_MENU.horn`, tuskborn.md).
- **Effects** (`src/fx/gnashFx.ts`, every arc and beam in one draw through `src/fx/Arcs.ts`): the Tusla Coil's green
  lightning leaps from its shard and the powered coil crawls; the Obelisk charges (violet threads climbing, a swelling
  eye) and fires a beam; a defence short of power gives off no light (its pools in the night light map and its glow
  layer go out), only a dead sputter; Kesk's Flies are black specks in the cloud; a Drudge's capture sheds the
  taker's colours off the building in a column of motes and a ring of dust.
- **Night light:** Bitterium throws green light round the Brotherhood's buildings at half strength (`lighting.ts`).
- **Sidebar placement:** a Bitterium wash and edge line over the tiles in reach while placing a finished building
  (`src/ui/gnashReach.ts`), so the ghost's red past the reach has a border.
- **Stealth Boar:** its owner sees it ashen, in a flickering rim of crystal light (`unitBatch.ts`), shedding green motes.
- **Grade:** bright, saturated greens keep their light through the screen grade (`Renderer.ts` and `palette.ts`
  `grade`), so Bitterium no longer goes the colour of grass.
- **Portraits:** a painted bust per unit at 32×32 (`src/pixel/gnash/busts.ts`), tusks curling past the lip, the Tusk
  Rider over a head-on war boar; before and after in `docs/art/production/portraits/`.

Still to do:
- **Icons:** the power cell's bolt is a quick SVG in `src/ui/gnashCard.ts`; the Seed and Place buttons reuse the
  harvest and building icons.
- The Bloodforge's furnace reads as a grey kiln ring at 1×, more than as a forge.
- Readability pass (2026-12-02, [docs/art/production/readability/](../art/production/readability/)): the Drudge,
  Conscript and Rocket Shoulder stand a step taller and broader, the Drudge's sack a size up, and every Gnash on foot
  has a lit top edge (`litHats`). The Rocket Shoulder's tube is longer than he is wide and a row fatter, banded twice,
  with a flared mouth and a green breech; head-on its mouth is a ring as wide as his head riding over the shoulder
  line. The heads are pixel templates and stay their size, so the line is still the smallest of the six by design.

## The Night Elms (`wild`)

Production art (2026-12-02), painted in `src/pixel/elms/` the style frames' way; before and after captures, the
proportions page and battle shots on the Vale, the Vale at night and the Drowned March in
`docs/art/production/night-elms/`:
- **Units** (`elms/units.ts` routes each key; `mwUnits.ts` asks it first): the Sentinel, the Druid of the Clause, the
  Druid of the Talion and the Green Warden on foot (`folk.ts`: silver pauldrons and bracers, dusk tunics, moonlit eyes,
  the Clause's hood of pointed leaves, the Sentinel's quiver); the Hauntress and the Priestess on their great-cats
  (`riders.ts`); the Bear of the Clause, the Hippogriff, the Night Owl (lantern eyes, barred wings, team jesses) and the
  Mountain Gaunt (a giant: head clear of the shoulders, a V of a torso, long arms bent at the elbow) (`beasts.ts`);
  every Uprooted Ancient as its own building's tree on striding roots (`walkers.ts`, the look's variant is the packed
  building). All eight facings, walk, attack and die on one rig (`rig.ts`).
- **The Whisp** (`whisp.ts`): moonlight lavender, two team sparks.
- **Buildings** (`hero/wild.ts` wraps them), each its own shape at 1× (r7, 2026-12-03: they had all been one
  blue-black tree): the Trees of Strife, Aches and Grudges (the great tree); the Ancient of Woes crouched over a gate
  of bowed root-legs under a flat helm of a crown and a crest of pale thorns; the Ancient of Lure weeping a curtain of
  leaf to the ground, a moon lantern on a crooked limb; the Ancient of Wynd tall and wind-bent with its leaf in flat
  shelves, nests and an owl; the Ancient Prosecutor (`elms/trees.ts`). The Moonwell a low stone basin with a stone
  crescent in its rim, the Wellspring a spire of three braided roots caging a mote, the Bowyer's Glade a lodge cone of
  poles and leaf thatch with antlers at its peak, the Haunter's Hall a broken hollow stump with the forge burning up
  out of it, the Nightsabre Den a boulder heap under a fallen trunk, the Altar of Elderly a henge, the Entangled Vein a
  faceted crag gripped by a stunted tree (`elms/groves.ts`); the Bramble Hedge and the Thicket (`hero/hedge.ts`,
  `hero/wild.ts`). They move while they work (`Hero.work`): ribbons and lanterns on the ancients, the lure pulsing,
  the owl's wings, the forge flaring, the den's eyes, the henge's runes; the Moonwell's ripples, the Wellspring's mote
  and the Vein's glints all the time. Before and after in `docs/art/production/director/r7/wild/`.
- **Night:** lavender moonlight glows in the light map (`lighting.ts`, `MOONGLOW`) but throws no lamplight pool (the
  Vein's amber blaze was a dozen of them summed).
- **Shademeld:** its owner sees a melded Night Elm sunk opaque into violet inside a lavender rim (`unitBatch.ts`).
- **Motion** (`render/elmsLook.ts`, from plain sim state): an uprooting ancient heaves and throws up clods from its
  front for its two seconds (`packAt`); rooting again it stands as itself, not a seed mound, throwing up earth; a druid
  changing shape is wound in rising moonlight for the two seconds `Elms.shift` holds him.
- **Effects** (`fx/Effects.ts`; the rules name the effect, never its colour): `moonBurst`, `detonate` (a white core
  through a lavender ring and a pale shock), `glaiveLeap` (a lavender arc foe to foe), `shiftMote`, `rootEarth`;
  Starfell's streaks and splashes in moonlight lavender.
- **Icons:** `starfell`, `detonate`, `eattree`, `bearshape` and `druidshape` in `src/ui/icons.ts`.

Still to do:
- **Night Owl:** a perch on the Ancient of Wynd.
- **Uproot and Root:** the building still swaps to the walker in one frame at the end of the two seconds; a rising or
  settling frame between them would sell it.
- **Readability:** the Gaunt's profile is a broad grey mass with an arm in front; at 1× the head-on view reads as the
  giant, the side less so. The folk at default zoom still lean on their team cloaks in a crowd, less since the
  readability pass (2026-12-02, [docs/art/production/readability/](../art/production/readability/)): feet planted apart,
  silver crescents wider than the body, the Sentinel's hood a tall swept peak and her bow held clear of her in profile
  with its limbs two pixels thick, the Clause's claw four long, staves lit on one side, and a lit top edge on every
  figure on foot (`litHats`). They are still slim dark figures by design. The hedge is dark by day.
- **Night:** every building's dim lamplight pool round its foot is amber, the elms' too (`render/Sky.ts`); a moonlit
  pool would want a channel of its own in the light map.
- **Icons:** `pack` and `unpack` reuse the Companies' glyphs for Uproot and Root.

## The Company of Zeroes (`coin`)

Production art drawn 2026-12-02 (proof sheets in `docs/art/production/zeroes/`). What is done:
- **Squads, man by man** (`src/pixel/companiesUnits.ts`, chosen by `src/render/companyLook.ts`). Each man of a squad is his own doll: a different hat (kettle, sallet, cap, hood, slouch hat), coat, beard and kit, and a team sash corner to corner.
  - Triflemen carry a long handgun and a flask. Their shot is a lead ball with a smoke wake (`src/fx/Shots.ts`), and each gun puffs grey-white smoke with an amber flash, man by man (`src/fx/gunsmoke.ts`).
  - Pikeneers carry pikes, stakes and rope. The Arbalest Team has a pavise and bolts.
  - The Ribald Gun is a planked multi-barrel cart worked by its crew, with a big volley puff.
  - The Powder Cart is one bronze gun on its carriage, carried by the layer: limbered on the move, its spade dug in once it stands (`gun1`). The loader carries the rammer and a keg.
  - The Petardiers carry a bell-shaped petard on a plank, with a linstock and a keg. The Outriders are a pair on a dun and a bay.
  - The Tallyman, Captain Nell and the Lairbreaker are redrawn on the same kit.
- **Prone:** a pinned man (`Company.pinned`) lies flat, with a crawl. Head-on, his back and legs run up the screen above his hat and his elbows are planted wide. When the pin lifts he rises through a crouch for half a second (`k`, `risingFrames`).
- **Flyers:**
  - The Spyglass Balloon is drawn at full size (`balloonFrames`): gored canvas with two patched gores, a team band, a net, a wicker basket with sandbags, and an observer whose spyglass turns with the heading.
  - The Hired Drake's rider has a kettle hat and a handgun, and smaller saddlebags (`flyers.ts`).
- **Dark themes:** the first lit pixel of each column's hat and shoulders is lifted toward bone (`litHats`), so the drab men keep an edge on swamp, wasteland and at night.
- **Portraits:** a painted bust per unit, a squad by its lead (`src/pixel/companyBusts.ts`), each in his own field hat; the Outrider with his horse's head, the hired Warg and Hill Troll in team collar and rag. The troll's hide is a warmer grey than its field sprite (`monsters.ts` keeps its ramps private).
- **Buildings:** the HQ Camp, Fortified Camp, Counting House, Cook Tent, Watch Wagon and Pavise are drawn (`hero/coin.ts`, palette in `companiesPalette.ts`).
  - The Counting House's lookout is a braced timber watch platform.
  - The Pavise has a steel rim and a team ridge that hold at night, and it skips weathering.
  - The camp wagon's load follows its cargo (`campLoad`). A packing building strikes its canvas in three stages (`strike1`–`strike3`, from `packAt`).
- **Marks and effects:**
  - chevron badges (`companyMarks.ts`): bare gold chevrons, so a badge's height tells its rank at 1×;
  - the cover, suppressed, pinned and retreat marks, and the refill sparkle (`render/CompanyView.ts`). Suppressed is a ducked helmet under tracers, and pinned is a man flat under tracers. The marks get the units' lighter night grade, and they clear every head in the squad;
  - stakes, batched: they run up, droop as they're pulled (`pullT`), go grey when cut, and show a spyglass when spotted;
  - held ground on the minimap (`ui/stakeMap.ts`);
  - barrage shells falling on a slant, the petard's charge and the drum (`fx/companyFx.ts`);
  - icons for Barrage, Retreat, Hold and Contract, and the Renown coin.

What doesn't read well yet:
- **Units:**
  - When the Powder Cart's layer dies, the gun jumps to the loader (the squad's first living man). It wants a gun left standing, served by one man, which needs the gun drawn apart from the man's sheet.
  - The Hired Drake's rider is still small beside the drake.
  - Captain Nell wants her level shown on the field and her items drawn on her. The Lairbreaker and the Second Bridge Company want a bridge badge.
- **Marks:**
  - The rank-1 badge is easy to miss in a crowded fight.
  - On snow, the gold chevrons, the cover shield and the white flag read only by their outline.
  - At night, pinned reads mostly by its tracers.
  - Stakes are small beside Ley Stones and villages.
  - On the minimap, cut sectors are faint and the Outrider sweep isn't shown.
- **Effects:** the petard and the drum are detected heuristically, and the barrage has no whistle.
- **Buildings:**
  - The last strike stage reads as debris rather than a neat pile. Its poles can land at a tent's edge, and the Cook Tent's cauldron is squashed with the rest.
  - The Cook Tent's razed state wants a Looks stage hook.
  - The Pavise's face still goes slate at night; the cap and team ridge carry it.
  - The parapet's steel cap and the sentry's hat look flat by day.
