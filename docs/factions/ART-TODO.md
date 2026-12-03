# Art to do after the homages

The user's order (2026-12-02): every people's mechanics and units first, with placeholder art, then one art pass. This is that pass's checklist: each line is something drawn with a stand-in today. The building baseline (last scores, open issues, what kept failing) is [docs/art-audit/world/BASELINE.md](../art-audit/world/BASELINE.md). The direction each line is drawn to (palettes, silhouettes, team colour, production order) is [ART-BIBLE.md](ART-BIBLE.md).

## The Rimeswarm (`rime`)

Drawn in the art pass (2026-12-02), to ART-BIBLE §1 with `src/pixel/rimeKit.ts`; captures in [docs/art/production/rimeswarm/buildings/](../art/production/rimeswarm/buildings/):
- every building, grown rather than built (`src/pixel/hero/rime.ts`): the Hatchmaw, Lairmaw and Hivemaw (a wide flat ring of plated lobes round a violet throat; a back lobe and second ring of horns; then a spire of horns and a second, smaller maw), the Spawning Floe, Hydrolisk Den, Devolution Chamber, Lurcher Den, Defroster Mound, Mute Spire, Maw Pit, Shrunken Colony, the Frost Pit (full, thin and spent), the Ice Wall (every link) and the Rime Tumour (its own 1-tile growth). The Rimebound Cairn is gone;
- their stages: a swarm site (a crust patch with an egg mass and chitin nubs) and the half-grown frame (the mass cut off on raw sinew and ice shards);
- their hurt (`src/pixel/rimeWounds.ts`, hooked from `sprites.ts`): cracked plates weeping ichor and violet, then torn sinew and bites out of the crown. A hurt swarm building bleeds and steams rather than burning, and throws no firelight or lamplight pools (`Looks.ts`, `Sky.ts`);
- the crawling Shrunken Colony (`camp`): `src/pixel/rimeColony.ts`, a plated bulb on six crab-splayed ice claws;
- larvae (banded grubs) on the Maw's throat lip, and the cocoon (a plated shell with a violet heart): `src/fx/Brood.ts`, three instanced draws;
- the frost crust (`src/render/RimeOverlay.ts`) reads on the Winterfold's snow now: greyer, with dark veins and a darker ragged rim.

Still wanting, from those:
- a pull-up and dig-in animation for the Shrunken Colony (it still pops between building and crawler: `Companies.ts` keeps the packing state private, so the view can't see it);
- Drains going in and out of the Frost Pit; the Ice Wall weeping in a storm;
- a dead swarm building leaves the shared rubble (stones and planks), not a flesh husk;
- the light map has no colour, so a Maw's throat lights nothing at night: the swarm reads by its own glow only.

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
- Hild and the Mutelisk are thin at 1×; Hild's portrait is her map sprite (no doll to draw a bust from).

Effects and icons:
- **Effects:** drawn in `src/fx/SwarmFx.ts` (2026-12-02): a dirt-and-rime spray on burrow and unburrow; the Lurcher's ice spines erupting along the line through the target; the Mutelisk's violet-ice glaive arcing foe to foe; Consume's violet threads from the eaten Rimeling into the Defroster; Spawn Larvae's burst at a Maw; the sky splitting over the Overmaw's Hand and violet ichor at its wrist (`docs/art/production/rimeswarm/fx/`). Still wanted: the ice motes along spines and glaive come from the sim (`Swarm.ts`) and stay blue-white; spines read as dark slabs at night beyond their glinting tips; the rift is a rent standing in the world rather than in the sky.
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

Still wanting, from those:
- the Monk's Hymn pose (a raised hand), and a glow on a carried relic (it reads by its gold);
- the Mining Camp's crag is the shared neutral rock, so its Ages differ only in the works;
- the Trebuchet's diagonals are the profile foreshortened, like the other engines;
- the Archer's Castle and Imperious kits are close to each other at 1×;
- the Breaching Charge's burst is still the shared explosion; Villeins running into the Sentry, and the Sentry's arrows, are the shared effects.

## The Supreme Council (`well`)

Stand-ins (stage 1):
- **Ward Generator** (`wardstone`): the Lionguard's Wardstone, recoloured by the Council's building rules if at all. Wants a shield dome generator.
- **Galvanic Colossus**: the Colossus of Saint Oswy, cathedral stone. Wants verdigris bronze with a ley core.
- **Mass Exactor** (`mineworks`): the Sluice Works. A Mark II looks the same as a Mark I; it wants a taller, busier works.
- **The recast bots** (2026-12-02), each still the Wellwrought sprite it replaced:
  - **Lobber** (`ranged`, the Spout's): wants a squat bot with a mortar on its back; its shells fly as boulders today.
  - **Mangoose** (`cavalry`, the Strider's): wants a fast two-legged runner with a crank-fed bolt-thrower.
  - **Parcival** (`siege`, the Ley Lance's): wants a tall armoured bot with a ley cannon, the biggest of the three tiers.
  - **Parishield** (`caster`, the Undrunk's): wants a wrought carrying a bronze ward ring, an Undrunk's light at its heart.
  - **Torcher** (`air`, the Kite Engine's): wants a bomber kite dropping burning aether.
  - **Humming Kite** (`scout`, the Sounding Kite's) and **Fire Beadle** (`sapper`, the Burst Cistern's: wants a bronze beetle).
  - **Walker Gantry** (`stables`, the Strider Gantry's).
- **Ingeneer**, **Mech Mason**, **Fat Golem**: the Tender, Pier Guard and Cistern Golem. The Fat Golem is a walking factory now: it wants a hatch in its belly a unit steps out of, and a glow while it builds (today a unit just appears beside it).
- **Supreme Councillor Ashlar** (`councillor`): Councillor Ashlar's figure. Wants **an armoured command suit** with Ashlar as its pilot (the user's call, 2026-12-02; ART-BIBLE §4): a walking block of limestone and bronze a size step over the Mech Mason, a ley core in the chest, a build lens on one arm and the Sluice Lance on the other, Ashlar in an open cockpit or behind a slot. Her shattering wants a blast of stone and aether, and her grid going dark wants every building's lights out at once (the off-grid mark only, today).
- **Effects:** build beams from each assisting Ingeneer (aether motes today: `Effects.buildBeams`); the Ward Generator's dome popping and refilling (the Wardstone's flare today); the Colossus's tractor claws lifting a foe and crushing it (an aether burst where it dies today).
- **Top bar:** Mass and Energy icons (the gold and aether icons today); the Wonder clock's icon (a quick SVG in `topbar.ts`).
- BASELINE has the Wellwrought arcane, aviary, mill and tower failing both reviewers.

## The Brotherhood of the Gnash (`horn`)

Drawn new for the Gnash (2026-12-02; reviewed only by eye at the default zoom and in `tools/audit/sprites.mjs`):
- the Construction Yurt, Raven Tower, Temple of Gnash, Bitterium Refinery, Obelisk of Night, Power Drum and Bitter Blossom: `src/pixel/hero/gnash.ts` (built on the Tuskborn's hide-and-timber kit in `hero/horn.ts`);
- the Hogvester and the Mobile Construction Yak: `src/pixel/gnashUnits.ts` (the wagon sheet: side, down and up views);
- the Bitterium field: `src/render/CrystalOverlay.ts`, one plane, shards cut in the shader.

Stand-ins:
- **Tusla Coil** (`cannontower`): the Storm Totem. Wants a coil: a bronze-banded mast that crackles green before a strike.
- **Hand of Gnash** (`barracks`), **Spear Yard**, **Bloodforge**, **Boar Pens**, **Hex Altar**, **Drake Roost**, **Alchemist Den**, **Altar of Blood**, **Spirit Well**: the Tuskborn's. Want a touch of the Brotherhood: crystal-lit lamps, the Gnash fist.
- **Conscript** (`melee`): the Marauder. **The Prophet Ruk** (`oldtusk`): the Old Tusk. Wants a crystal-lit staff and a prophet's mantle. **Mammoth Tusker**: the Great Tusker.
- **Stealth Boar** (cavalry after the oath): the Tusk Rider, faded as every concealed unit is. Wants a shimmer.
- **Effects:** the Yak's deploy unfold (it sets up as a Companies wagon does, a frame at a time); the Obelisk's bolt (the shared bolt); crystal underfoot burning infantry (no mark today); a Hogvester's fill at the field (the work pose only).
- **Icons:** the power cell's bolt is a quick SVG in `src/ui/gnashCard.ts`; the Seed and Place buttons reuse the harvest and building icons.

## The Night Elms (`wild`)

Production art (2026-12-02), painted in `src/pixel/elms/` the style frames' way; before and after captures, the
proportions page and battle shots on the Vale, the Vale at night and the Drowned March in
`docs/art/production/night-elms/`:
- **Units** (`elms/units.ts` routes each key; `mwUnits.ts` asks it first): the Sentinel, the Druid of the Clause, the
  Druid of the Talion and the Green Warden on foot (`folk.ts`); the Hauntress and the Priestess on their great-cats
  (`riders.ts`); the Bear of the Clause, the Hippogriff and the Mountain Gaunt (`beasts.ts`); every Uprooted Ancient
  as its own building's tree on striding roots (`walkers.ts`, the look's variant is the packed building). All eight
  facings, walk, attack and die on one rig (`rig.ts`).
- **The Whisp** (`whisp.ts`): moonlight lavender, two team sparks.
- **Buildings** (`hero/wild.ts` wraps them): the Trees of Strife, Aches and Grudges, the Ancients of Woes, Lure and Wynd
  and the Ancient Prosecutor (`elms/trees.ts`), asleep on root-knees, no faces; the Moonwell by level, the Bowyer's
  Glade, Haunter's Hall, Nightsabre Den, Altar of Elderly, Entangled Vein (worked, thin, spent) and Wellspring
  (`elms/groves.ts`).
- **Night:** lavender moonlight glows in the light map (`lighting.ts`, `MOONGLOW`).
- **Shademeld:** its owner sees a melded Night Elm rimmed in lavender (the unit shader, `unitBatch.ts`).
- **Effects:** Starfell's streaks and splashes in moonlight lavender.
- **Icons:** `starfell`, `detonate`, `eattree`, `bearshape` and `druidshape` in `src/ui/icons.ts`.

Still to do:
- **Night Owl** (`scout`): the Thornwild's owl (`OWL` in `mwUnits.ts`), drawn at twice its size. Wants lantern-bright
  eyes at night and a perch on the Ancient of Wynd.
- **Bramble Hedge** (`wall`) and the **Thicket**: the Thornwild's.
- **Effects:** Uproot and Root (it pops between building and walker), the bear shift (a burst and a pop; wants a
  two-second change), the Hauntress's glaive between foes, Detonate's burst (Elms.ts passes a blue-white colour).
- **Readability:** the folk are slim and dark; at default zoom in a crowd they read by their team cloaks and the
  bows and staves. The Gaunt reads as a hulking grey mass more than a giant; the Druid of the Clause's leaf hood reads
  grey-blue rather than leafy. The walkers are the buildings shrunk, so their crowns crop square at the sides.
- **Icons:** `pack` and `unpack` reuse the Companies' glyphs for Uproot and Root.

## The Company of Zeroes (`coin`)

Nothing drawn new yet for the redesign (stages 1 and 2, 2026-12-02). Stand-ins:
- **Pikeneers** (`worker`, a squad of 3), **Triflemen** (`melee`, 5), **Arbalest Team** (`ranged`, 3): the old Camp Hand, Sellsword and Arbalest dolls, one per man (`src/pixel/companiesUnits.ts`). They want a squad look: each man a little different (a beard, a hat, a patched coat), and a loose formation when they stand.
  - The Pikeneers want pikes; they are the melee squad.
  - The Triflemen are a handgun squad but still carry the Sellsword's blade. They want a long handgun, a powder flask and a smoky shot. Their shot is drawn as an arrow (`projectile: 'arrow'`) until a handgun ball and puff exist.
- **Ribald Gun Team** (`ribald`): the Arbalest doll (`src/pixel/companiesUnits.ts`). Wants a little multi-barrel cart with two crew, a volley's smoke and flash, and a reload.
- **Stake** (a sim record, no entity): a stand-in pole and pennant in team colour, drawn in `src/render/Props.ts` from `stakeFlag` (`src/pixel/companies.ts`). A cut stake's pennant is greyed. Wants a proper flag that a foe pulls down, and a planting animation.
- **Pavise** (`wall`): the old Stockade art. Wants a big shield on a stake.
- **HQ Camp** (`hall`): the old Company Camp.
- **Marks not drawn:** the green cover shield over a man in cover, the suppressed and pinned marks (and a pinned pose: flat on the ground), the retreat flag over a squad running home, a refill sparkle as a man is bought back.
- **Chevrons:** a stand-in in both places. Over the head (`rankPips`, `src/pixel/companies.ts`) and on the HUD overlay (`rankMark`, `src/ui/HUD.ts`) they are one to three plain ochre chevrons, and the captain's gold coin. They want a proper stripe badge, the same one in both places.
- **The pin:** a pinned man (`Company.pinned`) stands as usual. He wants a prone pose, flat behind whatever covers him, and getting up again when the suppression lifts or he retreats.
- **Minimap:** sectors are flat circles in team colour and a stake is a two-pixel flag (`src/ui/stakeMap.ts`). They want a sector edge that follows the link, and a proper flag glyph.
- **Stage 2 roster** (nothing drawn): the Outriders, Powder Cart, Tallyman, Hired Drake, Petardier and Spyglass Balloon keep their old dolls.
  - **Outriders** (`cavalry`, a pair): the Outrider doll on a dun horse (`companiesUnits.ts`). The pair wants to ride as one, and a pose for pulling a flag: leaning from the saddle for the pennant. Their rider spell is gone, so there's no spell glow to draw.
  - **Powder Cart** (`siege`, a team of 2): a bronze gun on a two-wheeled carriage (`src/pixel/companiesSiege.ts`), drawn once for each man, so a team shows two guns.
    - It wants one gun with its crew of two: a loader and a layer, each able to fall.
    - It wants a set-up pose (trail spade down, crew at the wheels), and a barrage's high lob with shells falling at an angle.
  - **Tallyman** (`caster`): the Tallyman doll with his ledger. As a forward reinforcement point he wants a mark when a squad buys a man back beside him: a page torn from the ledger, or a pennant on his staff.
  - **Petardier** (`sapper`, a team of 2): the old doll, one per man. It wants the petard itself (a bell-shaped charge on a plank), a placing pose, and a sprint home.
  - The cart's barrage reuses the shared explosion, with no set-up pose and no shells in the air.
  - The petard has no mark on the ground and no fuse spark; its burst is the shared explosion.
  - The balloon's observation post has no mark over the stake.
  - A drake's strafe shows only the suppressed state, which itself has no mark.
- **Icons:** Barrage reuses `bomb`, and Hold reinforcements reuses `rally`.
- **Lairbreaker** (`lairbreaker`): the Lairbreaker doll with its cleaver. It is trained with a chevron, so it wants the badge from the start. It also wants the Second Bridge Company's look, shared by the call-in's Triflemen and Arbalests: a bridge badge and road dust.
- **Captain Nell** (`captain`): the Captain doll, mounted. She wants:
  - her level shown on the field (a small number beside her coin);
  - the items she carries, drawn on her (the Old Colours on a pole, the Troll's Collar);
  - a fall that drops her items as loot on the ground.
- **Cook Tent** (`farm`): the camp's cook tent (`src/pixel/hero/coin.ts`), with steam. It wants to read as supply at a glance (a cookpot and sacks), and a razed state of collapsed canvas, since the AI now keeps its tents behind the HQ and rebuilds them first.
- **Watch Wagon** (`tower`): the wagon tower (`hero/coin.ts`). It carries the stake chain, so it wants a pennant pole matching the stake flags.
- **Camp wagon** (`camp`): the shared wagon (`campWagonFrames` in `src/pixel/mwUnits.ts`). It wants:
  - the packed building's shape on its bed (the HQ's tent poles, a folded Cook Tent);
  - a team-coloured tilt;
  - a pack-up and set-up animation, a frame at a time.
- **Call-ins:** the barrage reuses the shared explosion and `boom`. It wants a whistle in the warning, and shells falling at an angle. The Outrider sweep's sight circle shows nothing on the map.
- **Icons:** Retreat reuses `return`, the Contract buttons reuse `skill`, and the Renown icon in the top bar is a quick SVG star in `src/ui/topbar.ts`.
