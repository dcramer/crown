# Art to do after the homages

The user's order (2026-12-02): every people's mechanics and units first, with placeholder art, then one art pass. This is that pass's checklist: each line is something drawn with a stand-in today. The building baseline (last scores, open issues, what kept failing) is [docs/art-audit/world/BASELINE.md](../art-audit/world/BASELINE.md). The direction each line is drawn to (palettes, silhouettes, team colour, production order) is [ART-BIBLE.md](ART-BIBLE.md).

## The Rimeswarm (`rime`)

Drawn new for the swarm (2026-12-01, before the order changed; reviewed only by eye at the default zoom):
- the Overlorn (`scout`), the Rimeling (`melee`), the Hydrolisk (`ranged`): `src/pixel/rimeUnits.ts`.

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

Stand-ins:
- **Drain** (`worker`): the Pale Hand figure. Wants something hatched rather than a robed person.
- **Lurcher** (`cavalry`): the Barrow Hound pair. Wants a long low burrower, and a look while burrowed (today a burrowed unit only fades, as hidden units do).
- **Brineling** (`sapper`): the Cold Seed carrier. Wants a round rolling brine-ball.
- **Defroster** (`caster`), **Mutelisk** (`air`): the Whitesinger and the Rime Wraith.
- **Glacialisk** (`wearer`): the Wearer, an Unfired in a dead troll. It is a **hatched beast** now (2026-12-02): wants a hulk with plated tusks and the swarm's carapace, nobody inside.
- **Oversneer**: the Overlorn, unchanged. Wants a mark that it detects.
- **Hild, Queen of Shards** (`hild`): Hild Who Gave the Sun, the Rimebound's robed champion. Wants a queen of the swarm: carapace and shards of ice, a crown of icicles, a low prowling stance.
- **Cold Maw** (`siege`): the Rimebound's crawling mouth, which something wore. It is a **hatched beast** now (2026-12-02): wants a crawling jaw with the swarm's carapace, nobody wearing it, and a bite that reads against walls.
- **The Overmaw's Hand** (`hand`): the Mouth's Hand. Wants the Overmaw's: a pale hand on a torn wrist with carapace at the cuff, closing into a fist to take; and the sky splitting over the Colony it comes down on (the announce reveal only, today).
- **Effects:** drawn in `src/fx/SwarmFx.ts` (2026-12-02): a dirt-and-rime spray on burrow and unburrow; the Lurcher's ice spines erupting along the line through the target; the Mutelisk's violet-ice glaive arcing foe to foe; Consume's violet threads from the eaten Rimeling into the Defroster; Spawn Larvae's burst at a Maw; the sky splitting over the Overmaw's Hand and violet ichor at its wrist (`docs/art/production/rimeswarm/fx/`). Still wanted: the ice motes along spines and glaive come from the sim (`Swarm.ts`) and stay blue-white; spines read as dark slabs at night beyond their glinting tips; the rift is a rent standing in the world rather than in the sky; a burrowed unit's own look (above).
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

Drawn new for the Night Elms (2026-12-02; reviewed by eye at default zoom, captures in `audit/elms/`):
- the Whisp (`worker`): `src/pixel/whisp.ts`, a light mote with a trail and two team sparks. No glow of its own at night (it could join the Lanterns batch), and the HUD portrait falls back to the map sprite;
- the Priestess of the Gloam (`priestess`) on her great-cat: `wildUnits.ts`. Her front view is busy (the cat's face sits under her hands);
- the Moonwell (`farm`): the old grove art, plus four baked fill steps (`Elms.wellLook`). Full and waning read close under the grade; its night glow is baked from the full art;
- Starfell: `Effects.starfall`, streaks on the glow batch;
- the Hippogriff (`air`): `flyers.ts`, riderless; a white eagle head and amber beak, a dappled grey horse body, tawny wings, the team colour on a saddle cloth and the near wing's bars (the Moss Drake is gone);
- the Bear of the Clause (`bear`): `bearFrame` in `monsters.ts`, a brown bear in a leaf mantle with a team sash, a size up. It rears to strike. Head-on, the raised paws' pale claws read a little like horns.

Stand-ins:
- **Uprooted Ancient** (`ancient`): Old Rowan's walking tree for every ancient, whichever building it carries. Wants each walker to look like its building (the seat, the Ancients of Woes, Lure and Wynd, the Prosecutor), and an uproot and root animation (today it pops between building and walker).
- **Tree of Strife, Aches, Grudges; Ancient of Woes, of Lure, of Wynd; Ancient Prosecutor**: the Thornwild's Heart Oak, Elder Oak, Mother Tree, Hunting Lodge, Moonwell Circle, Drake Hollow and Briar Ward. Want legs folded under and no faces (PARODY.md): an ancient asleep, not a lodge.
- **Druid of the Clause** (`melee`), **Sentinel** (`ranged`), **Hauntress** (`cavalry`, an elk rider today; wants a great-cat and a glaive), **Mountain Gaunt** (`siege`), **Druid of the Talion** (`caster`): the Thornwild's Briarkin, Thorn Archer, Elk Rider, Stoneroot and Druid. The Druid of the Clause wants a druid in a leaf hood, so the bear shape reads as a change.
- **Green Warden** (`warden`, the champion): the Thornwild's Warden doll (`GREEN_WARDEN`, `wildUnits.ts`), an antlered druid in a leaf cloak with a living staff, drawn a size up. Fits; wants a keeper's look (a stag's lower body, or at least a taller, wilder silhouette than the Druid of the Talion beside her) and a Wake the Wood cast pose.
- **Night Owl** (`scout`): the Thornwild's owl (`OWL`, `OWL_SIDE`, `OWL_BACK` in `mwUnits.ts`), drawn at twice its size; faces the camera on the diagonals. Fits; wants lantern-bright eyes at night (it could join the Lanterns batch) and a perch on the Ancient of Wynd.
- **Entangled Vein** (`mineworks`) and **Wellspring** (`leywell`): the Rootdelve and the old Moonwell. The vein wants roots wrapped round the gold.
- **Shademeld:** a melded unit only fades, as hidden units do. Wants a shimmer of its own so its owner can tell it is melded.
- **Effects:** Detonate (a magic burst today), the Hauntress's glaive flying from foe to foe (a moonlit burst at each today), Uproot and Root, the sky darkening before Starfell (the night grade is reused), the bear shift (a moonlit burst and a pop today; wants a two-second change).
- **Icons:** Bear Shape and Druid Shape reuse the Rimeswarm's `morph` glyph.
- **Icons:** `pack` and `unpack` reuse the Companies' glyphs for Uproot and Root; `starfell` and `detonate` need their own in `src/ui/icons.ts`.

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
