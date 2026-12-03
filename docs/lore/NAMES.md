# Crown: every name in the game

The complete naming table for everything a player can see, drawn from [WORLD.md](WORLD.md) and
the three people files. Each entry gives the **current** in-game name, the **new** name (the same
name when it already fits; ✱ marks a change) and a one-line **flavour** that can be used as
tooltip text.

These names are applied in the code (`src/core/defs.ts`, `src/core/Game.ts`, `src/ui/HUD.ts`,
`src/main.ts`). Where this file and the code disagree, the code wins and this file is fixed. The
story copy (opening, endings, voice lines, field manual) is in [STORY.md](STORY.md).

**Parody.** Names may now spoof RTS tropes (WORLD §0, [PARODY.md](../PARODY.md)): sound-alikes and our own twists, never another game's real names. A name still has to say what the thing is.

**Why most names stay.** A name changes only when it was a stock Warcraft II name (Town Hall,
Guard Tower, Holy Light), when it clashed with another name (Spirit Stones vs Ley Stones, Warden
vs the Green Warden), or when it had no place in the world (Treasure Chest). Everything else
already fit the lore and keeps the player's muscle memory.

---

## 1. The peoples

| Id | Current | New | Short | Blurb (title screen) |
|---|---|---|---|---|
| `crown` | The Lionguard | The Lionguard | Lionguard | The sworn army of Wendmere: knights, longbows and magi who build in stone and fight by day. |
| `horn` | The Tuskborn | ✱ **The Brotherhood of the Gnash** | Gnash | The tusked clans of the Gnash behind the Prophet Ruk: a crystal that grows from the veins, a Yurt that builds whole buildings, and a prophet who won't stay dead. |
| `wild` | The Thornwild | ✱ **The Night Elms** | Night Elms | The old wood that walks after dark: Whisps, Sentinels and druids who grow their halls, uproot them, and own the night. |
| `well` *(planned)* | — | The Wellwrought | Wellwrought | The Wellwrights' stone-and-bronze machines, still keeping the wells, led by the few who refused to drink. |
| `rime` | — | The Rimeswarm | Rimeswarm | The White Stair clan, who gave their warmth to the Overmaw and are hatched again from its Maws: patient, many, and the ground freezes where they stand. |
| `coin` | — | The Company of Zeroes | Company | Lairbreaker companies under Orm's charter, by the squad: a day-hire is a zero, which is what the ledger shows when he doesn't come back. |

---

## 2. Units

### The Lionguard

**Renamed 2026-12-02: the Empire of Ages** (the Age of Empires homage; the table below is the Lionguard's, kept until the lore is rewritten). In the game now: Villein; Militia → Man-at-Arms → Long Swordsman → Longer Swordsman (by Age); Archer → Crossbowman; Scout Cavalry → Knight → Cavalierish → Paladin; Trebuchet; Monk; Dame Isolde, the Maid of Wendmere. Buildings: Town Sentry (Castle-Age, Imperious), House, Archery Range, Blacksmith, Monastery, Siege Workshop, Mining Camp, Watch Tower → Guard Tower / Bombard Tower, Chapel; Palisade Wall in the Dim Age, Stone Wall from the Feudal (`PALISADE_NAMES`). The Ages: Dim, Feudal, Castle, Imperious.

| Key | Current | New | Flavour |
|---|---|---|---|
| `worker` | Serf | Serf | Builds anything in a minute and says so, every time. Bound to the land, unlit, and grumbling beautifully. |
| `melee` | Halberdier | Halberdier | Levy with a polearm and a breastplate. Comes in dozens; leaves in dozens. Will take the long way round, and has never once been told why. |
| `ranged` | Longbowman | Longbowman | Yeoman archers, trained from boyhood. Can hit fliers. |
| `ranged` + ranger | Warden | ✱ **Wick Ranger** | Same bow, better hat, one more tile of range. Saint Wenna's watchmen. |
| `cavalry` | Knight | Knight | The houses' sons and daughters, Iron and Bronze rank. They decide fights by arriving in them. |
| `cavalry` + paladin | Paladin | Paladin | Oath-sworn to the Sun at Silver rank. Heals with Sun's Mercy, and never forgets a promise. |
| `siege` | Mangonel | Mangonel | A throwing engine, six grumbling serfs, and one engineer who swears at it. Cannot hit anything standing next to it. |
| `caster` | Magus | Magus | A Bronze-rank scholar of the Arcanum. Never call them mages. |
| `air` | Skyhawk Rider | Skyhawk Rider | A knight on a great quickened hawk, raised in the Eyrie. |
| `sapper` | Powder Sapper | Powder Sapper | A volunteer with a keg. Paid in advance. |
| `scout` | Ornithopter | Ornithopter | A tinker's flying machine. Sees what hides. Fights nothing. |
| `wagon` | Tribute Wagon | Tribute Wagon | An ox-cart full of what a sworn village owes you. |
| `herald` | — | **Herald** | A spy in a borrowed smock with a clipboard. Nobody stops a man with a clipboard, until they catch him at it. |
| `lionknight` | — | **The Lion Knight** | Dame Isolde Varrow, the throne's Lion. Her blows carry through to the soldier beside, and her powder brings down walls. |
| `colossus` | — | **Colossus of Saint Oswy** | A walking stone cathedral with a saint inside. Raised by every serf you can spare; too heavy for any bridge. |

### The Tuskborn (the Brotherhood of the Gnash)

| Key | Current | New | Flavour |
|---|---|---|---|
| `worker` | Drudge | Drudge | The young, the tuskless and the old. Everyone works; the drudges eat first. Still here. Still a drudge. |
| `melee` | Marauder | ✱ **Conscript** | An axe and a grudge, sent forward in quantity. Trains fast. Dies faster. The ones who live get blooded. |
| `ranged` | Spearhurler | Rocket Shoulder | A Bitterium rocket on a shoulder: slow to load, and it goes through armour. Fliers too. |
| `ranged` + ranger | Trapper | Rocket Spotter | Sees what it's going to hit before it hits it, which the Hand calls progress. |
| `cavalry` | Tusk Rider | Tusk Rider | A blooded warrior on a war-boar. The boar is the dangerous one. |
| `cavalry` + paladin | Bloodsworn Rider | ✱ **Stealth Boar** | A boar rubbed in crystal ash: unseen until it strikes. |
| `siege` | Skullflinger | Hogtillery | A gun the size of a boar, drawn by one, that shells a line from behind the Conscripts. |
| `caster` | Hexer | Blackened Hand | The Hand's zealots, their hands burned black in Kesk's service. They borrow the dead. |
| `air` | Ember Drake | Porca | A flying war-sow with rockets slung under her: the Brotherhood's gunship. |
| `sapper` | Blastkin | Sabotusk | Carries a charge into a foe's building and doesn't come back out. Their names go on the drum. |
| `scout` | Skull Balloon | Recon Bladder | A hog's bladder blown up and sent aloft with a Drudge with good eyes. Sees hidden things. |
| `wagon` | Tribute Cart | Tribute Cart | Goat-drawn, overloaded, squeaking. |
| `borrowed` | — | **Borrowed Dead** | The dead, back for one more fight on Kesk's credit. Forty seconds, then the debt is paid. |
| `oldtusk` | The Old Tusk | ✱ **The Prophet Ruk** | Grandmother Ruk Ninewinters, who ate the first shard. She has died eleven times, and disputes all of them: back at the seat ninety seconds after she falls. |
| `tusker` | Great Tusker | ✱ **Mammoth Tusker** | Tarrag the Mammoth-Wife's war mammoth. It walks through foot soldiers. Mind the fire. It does. |
| `hogvester` | — | **Hogvester** | A war-boar and an iron sledge of green crystal. Fills at a Bitterium field, hauls it to the Refinery. Hunted. |
| `camp` | Camp Wagon | ✱ **Mobile Construction Yak** | A Construction Yurt folded onto a very patient yak. |

### The Night Elms

Renamed in their redesign ([factions/thornwild.md](../factions/thornwild.md)): puns and sound-alikes a fan catches, never another game's real names. The player is the **Warden**.

| Key | Current | New | Flavour |
|---|---|---|---|
| `worker` | Seedtender | ✱ **Whisp** | A light of the Gloaming that works, on terms. Plants a building and drifts off; rests in a tree to draw aether without felling it. |
| `melee` | Briarkin | ✱ **Druid of the Clause** | Wildfolk in a bear's shape, held to it by a fey contract. Keeps every clause. Never the first to swing. |
| `ranged` | Thorn Archer | ✱ **Sentinel** | Keeps watch from the boughs all night, every night. |
| `ranged` + ranger | Glade Stalker | Glade Stalker | You won't see one until it wants you to. |
| `cavalry` | Elk Rider | ✱ **Hauntress** | Seen at the edge of a wood after dark, then not. Throws a moon-edged glaive, and catches it. |
| `cavalry` + paladin | Wild Hunter | Wild Hunter | Sworn at the Altar of Elderly to ride the Hunt. Calls Entangle. |
| `siege` | Stoneroot | ✱ **Mountain Gaunt** | A walking crag, all elbows, that throws what it pulls out of the ground. Eats a tree when it's hurt. The tree does not grow back. |
| `caster` | Druid | ✱ **Druid of the Talion** | An eye for an eye, a root for a root. Keeper of the grown magic, and of grudges. |
| `air` | Moss Drake | ✱ **Hippogriff** | Part bird, part horse, all opinion. Fights only what flies; looks down on the rest. |
| `bear` | (none) | ✱ **Bear of the Clause** | A Druid of the Clause who has read the bear clause aloud. Two seconds to put on, two to take off. |
| `scout` | Night Owl | ✱ **Night Owl** | Lantern-eyed, silent, and sees what hides. |
| `warden` | Green Warden | Green Warden | The covenant's champion, who wakes the trees. Only one walks the land. Trees woken: all of the ones nearby. |
| `treant` | Woken Oak | Woken Oak | A tree woken to fight. Goes back to sleep after thirty seconds, a little annoyed. |
| `ancient` | — | **Uprooted Ancient** | One of their buildings, on foot. It will root again wherever it likes, and its work will be waiting. |
| `priestess` | — | **Priestess of the Gloam** | Rides a pale great-cat and asks the sky for its stars. The sky darkens first, for everyone: the fey insisted on fair warning. Stars fallen: all of them nearby. |
| `wagon` | Tribute Wagon | Tribute Wagon | What a village owes, even to the woods. |

### The Wellwrought

**Renamed 2026-12-02: the Supreme Council** (the Supreme Commander homage, docs/factions/wellwrought.md). Its fighting units are now all SupCom sound-alikes: the units below are the game's, the rest of the lore is still the Wellwrought's until it is rewritten. Buildings: Wellhouse → Wellhouse Mark II → Mark III, Mass Exactor, Ward Generator, Walker Gantry. The player's gold and aether are Mass and Energy.

The player is the **Keeper**. The wrought speak in tones; the Tenders and the Undrunk talk like engineers at a sluice ("Flow is good." "Pressure holding." "Someone has built a well wrong. Again."). Undrunk names are mason's words: Ashlar, Corbel, Plinth, Lintel, Coping, Culvert, Sett, Quoin. Spells: **Ward**, **Siphon**, **Undertow**; champion **Call the Storm**.

| Key | Name | Flavour |
|---|---|---|
| `worker` | Ingeneer | Vale folk apprenticed to the Undrunk. Mends wrought with mortar, twice as fast as anyone mends a wall. |
| `melee` | Mech Mason | Built to keep the bridge piers. Still faintly offended that the bridges on top keep burning. |
| `ranged` | Lobber | A pump that lobs scalding ley-water over the wall in clay shells. Made for flushing sour channels. Works on people. |
| `cavalry` | Mangoose | A long-legged bronze messenger with a crank-fed bolt-thrower. Their only fast thing, and it swats fliers. |
| `siege` | Parcival | Kept the great sluices. Holds its cannon on one target until it gets hot; switches target and starts over, with a sigh. |
| `caster` | Parishield | A wrought carrying a bronze ward ring, with a Wellwright woken from the stones at its heart. Each one woken is one fewer asleep. |
| `air` | Torcher | A bronze-ribbed kite with a lamp that burns aether, and drops it. |
| `scout` | Humming Kite | Reads the ley from above, humming. Sees what hides. Does not fight. |
| `sapper` | Fire Beadle | A bronze beetle with a cistern built to fail. It walks to the wall and does. |
| `golem` | Fat Golem | A walking well-head that builds as it goes. Wherever it stands, the grid stands, so it is always asked to stand very still. |
| `councillor` | Supreme Councillor Ashlar | Starts the war already on the field, in the oldest wrought in the Vale, with her sleeves rolled. Calls her own death "a reset". Resets: several. Kill her from further off than she can burst. |

### The Rimeswarm

The player is **the Speaker**, who speaks for the Overmaw. Quiet, slow, never cruel on purpose ("We are patient." "It is warmer there." "We will wait."). Everything they field hatches from a Maw's larvae; names are sound-alikes of the swarm a StarCraft player knows (PARODY.md), never its own. Hild keeps her old name and takes her new title: Hild, Queen of Shards. Spells: **Steal Warmth**, **Whiteout**, **Open the Sky**; champion **Long Winter** and **Spawn Larvae**. Research: Rimed Claws / Black Ice Claws, Hoarfrost Hides / Glacier Carapace, Ice-Tipped Spines / Shard Spines, **Frozen Spines**, Deeper Maws / Hungering Maws, **Burrow**. Their ultimate is **the Overmaw's Hand**, paid for by **the Thinning**; the homage command is **the Slap**. Units morph in an icy cocoon: Rimeling → Brineling, Hydrolisk → Lurcher, Overlorn → **Oversneer**.

| Key | Name | Flavour |
|---|---|---|
| `worker` | Drain | Spent on what it builds. Drains warmth from whatever it touches. |
| `melee` | Rimeling | Two to a larva. Quick, frail, never alone. |
| `ranged` | Hydrolisk | Spits spines of ice. Sounds like water freezing. |
| `ranged` + ranger | Spined Hydrolisk | More spines, further. |
| `cavalry` | Lurcher | A Hydrolisk let out low and long. Digs in and strikes from under the frost. |
| `siege` | Cold Maw | A jaw the Maws hatch with nothing behind it but appetite. Eats walls, and grows by what it eats. |
| `caster` | Defroster | Hatched with the song and none of the warmth. She doesn't need to cast much: you'll do it for her. |
| `air` | Mutelisk | Flies without a sound. You'll know it's near because you heard nothing. |
| `scout` | Overlorn | A pale floating sac that carries eight of them. Drifts. Watches. Very sad. |
| `scout`, morphed | Oversneer | An Overlorn that has seen too much, and now sees what hides. |
| `sapper` | Brineling | A Rimeling grown round with brine. Rolls at you and bursts. |
| `wearer` | Glacialisk | A hulk the Maws hatch, plated in ice and grown huge in the cold. Its tusks drag. Nobody mentions it. |
| `hild` | Hild, Queen of Shards | Sees only the warmth of the living, very clearly. The only one of them who still seems sad. Foes frozen: all of them, eventually. |
| `hand` | The Overmaw's Hand | Something that has watched the board for a long time, reaching in to take a turn. It can't stand off the rime, and it hates the storm. |

### The Company of Zeroes (the Free Companies)

The player is the **Paymaster**, addressed "boss". Banter in prices ("What's it pay?" "Half now, half after." "That's extra."). Names are a given name and a company nickname: Nell Fourteen-Shares, Tam Twice-Paid, Big Odo, Joss Ninepence. Their gold is **Manpower** and their aether **Munitions** (the HUD's words); call-ins cost **Renown**, earned by kills. They hold the map by **stakes** (flags), and sign one **Contract** a game: the **Lairbreaker Contract** (call-in: the Second Bridge Company), the **Siege Contract** (a Powder Battery barrage) or the **Riders' Contract** (an Outrider run). Spells: **Appraise**, **Pay the Wounded**, **Writ of Seizure**; the captain's **Double Pay**, **Mounted Charge**, **Hire Watch**, **Last Contract**.

| Key | Name | Flavour |
|---|---|---|
| `worker` | Pikeneers | Three to a squad: they dig, carry, plant the stakes and the Pavises, and know which wagon has the ale. |
| `melee` | Triflemen | Four to a squad, paid a trifle each. Cheap, brittle and ambitious. Asks for a raise at the second chevron. |
| `ranged` | Arbalest Team | Three heavy crossbows and the patience to wind them. Punches through plate. |
| `ribald` | Ribald Gun Team | A cart of little barrels that all go off at once. Nobody is hit much; nobody stands up either. |
| `cavalry` | Outrider | Shoots on the move and never stays. The company's favourite raider. |
| `siege` | Powder Cart | A gun on a wagon. Unlimbers, fires, limbers, leaves. |
| `caster` | Tallyman | Orm's priest and the company's accountant. Works miracles, if you pay. |
| `air` | Hired Drake | Has flown for every side, and keeps a tally of their banners on its saddle. |
| `scout` | Spyglass Balloon | A patched balloon and a camp hand who doesn't mind heights. |
| `sapper` | Petardier | A bell-shaped charge you carry to a gate, and then regret. |
| `lairbreaker` | Lairbreaker | Kills monsters, champions and summoned things for a living, and invoices for it. |
| `captain` | Captain Nell Fourteen-Shares | Bought fourteen shares, three more than her captain. The vote took ten minutes. Kills: most of them. Debts: none she'll admit to. Drops everything when she falls; so would you. |
| `camp` | Camp Wagon | A building folded onto wheels. Still counts as alive, which the other side finds unfair. |

### The wilds

| Key | Current | New | Flavour |
|---|---|---|---|
| `troll` | Hill Troll | Hill Troll | Hill earth and old blood, risen to guard a lair. Hits hard, heals nothing. |
| `warg` | Warg | Warg | A wolf that drank from a sour pool. Runs with the trolls. |
| `critter` | Sheep | Sheep | Has survived the Sundering and every war since, which were all the same war. Baa. |

### The parked navy

Naval units and buildings (`tanker`, `destroyer`, `transport`, `battleship`, `submarine`,
`shipyard`, `oilrig`, `refinery`, `foundry`, `oilpatch`) are parked and keep their current
names. When the navy returns, rename everything with "oil" in it (GLOSSARY §7).

---

## 3. Buildings

### The Lionguard

| Key | Current | New | Flavour |
|---|---|---|---|
| `hall` | Town Hall | ✱ **Marshal's Hall** | Your seat in the Vale. Levies tolls on the roads; trains serfs. |
| `keep` | Keep | Keep | A stone keep. Upgrading proves you mean to stay. |
| `castle` | Castle | Castle | Walls, a chapel bell and a flag the enemy can see from the river. |
| `farm` | Farm | Farm | Barley, turnips and a pig with a name. Feeds exactly four. Nobody has asked why four. |
| `barracks` | Barracks | Barracks | Soldiers come out of it already armed and already bored. |
| `mill` | Fletchery | Fletchery | Arrows by the sheaf. Required for archers, for reasons. |
| `smith` | Smithy | Smithy | Blades, mail and the iron shod on mangonel stones. |
| `stables` | Stables | Stables | Warhorses for the houses' knights. |
| `arcane` | Arcanum | Arcanum | The magi's college. Smells of ink and singed eyebrows. Asks for the Castle first. |
| `aviary` | Eyrie | Eyrie | Where skyhawks are raised and their riders are bitten. |
| `tower` | Watchtower | Watchtower | A timber lookout that watches. Pay more and it does something. |
| `guardtower` | Guard Tower | ✱ **Bow Tower** | Stone, arrow-slits and a longbow crew. Hits fliers. |
| `cannontower` | Cannon Tower | ✱ **Bombard Tower** | A powder gun on a stone drum. Ground only, and very loud. |
| `wall` | Stone Wall | Stone Wall | Cheap, grey and patient. Never quite meets at the corners. |
| `workshop` | Tinker's Workshop | Tinker's Workshop | Ornithopters, powder kegs and a long list of near misses. |
| `chapel` | Chapel of Light | Chapel of Light | Aurel's house. Paladins swear their oath here. |
| `mineworks` | Mine Works | Mine Works | Pits, sluices and a stamp-mill on a gold vein, with a cupboard shrine to Orm. |
| `leywell` | Ley Well | Ley Well | Part shrine, part pump, part bonfire. Draws aether from the stones. |

### The Tuskborn

| Key | Current | New | Flavour |
|---|---|---|---|
| `hall` | Drum Hall | ✱ **Construction Yurt** | Builds every Brotherhood building whole, one at a time, to be set down near another. Packs onto a yak. |
| `keep` | Tusk Hold | ✱ **Raven Tower** | A watch-frame of tusks and timber over the Yurt, ravens on every spar. Sees far; runs on the drums. |
| `castle` | Citadel | ✱ **Temple of Gnash** | A hill of bone and iron with a crystal spire, where the Prophet walks back out. |
| `farm` | Goat Pen | ✱ **Power Drum** | A drum the size of a hut, beaten day and night. Feeds four and powers the defences. |
| `barracks` | War Camp | ✱ **Hand of Gnash** | Fires, axes and arguments, under a carved fist. |
| `mill` | Spear Yard | Rocket Pit | Where the rockets are packed, as far from everything else as the Brotherhood remembers to put it. |
| `smith` | Bloodforge | Bloodforge | The Mother's forge: axes quenched in blood. |
| `stables` | Boar Pens | Boar Pens | Keep your hands outside the fence. |
| `arcane` | Hex Altar | Shrine of the Hand | Kesk's shrine, where the Blackened Hands keep their accounts with the dead. |
| `aviary` | Drake Roost | Hellipad | A flat of scorched stone the Porcas come down on. The name is the Prophet's. |
| `tower` | Lookout | Lookout | A platform, a horn and someone awake. |
| `guardtower` | Spear Tower | ✱ **Obelisk of Night** | A black stone that charges and burns one foe with a violet bolt. Draws power. |
| `cannontower` | Storm Totem | ✱ **Tusla Coil** | Lightning that leaps through packed ranks, for aether a strike. Draws power. |
| `wall` | Palisade | Palisade | Sharpened stakes: quick to raise, quick to burn, quick to raise again. |
| `workshop` | Alchemist Den | Alchemist Den | Sabotusk charges and Recon Bladders. Stand well back. |
| `chapel` | Altar of Blood | Altar of Blood | The Red Mother's altar. Riders swear the Blood Oath here. |
| `mineworks` | Gold Pit | ✱ **Bitter Blossom** | Seeded in a gold vein: the vein pours out as Bitterium around it, a quarter richer. |
| `refinery` | — | **Bitterium Refinery** | Takes the Hogvesters' loads. Comes with one. Brews Bitter Blood. |
| `leywell` | Spirit Stones | ✱ **Spirit Well** | A well on the ley stones whose aether keeps the clans' dead warm. |

### The Night Elms

Every Night Elm building is grown from a seed, grows faster near trees and slowly heals. The seat, the Ancients and the Prosecutor can uproot and walk.

| Key | Current | New | Flavour |
|---|---|---|---|
| `hall` | Heart Oak | ✱ **Tree of Strife** | The seat of the covenant. Trains Whisps and the Green Warden. Walks, if it has to. |
| `keep` | Elder Oak | ✱ **Tree of Aches** | Older, wider, and it feels every one of its years. |
| `castle` | Mother Tree | ✱ **Tree of Grudges** | Every tree ever cut is written in its rings. The Priestess of the Gloam rides from here. |
| `farm` | Berry Bower | ✱ **Moonwell** | A pool that gathers moonlight. Feeds six, and mends their own nearby; fills twice as fast after dark. |
| `barracks` | Hunting Lodge | ✱ **Ancient of Woes** | It remembers every war it has stood in, and trains for the next. |
| `mill` | Bowyer’s Glade | ✱ **Bowyer's Glade** | Living yew bent into bows. (Straight apostrophe: the pixel font has no curly one.) |
| `smith` | Thornwright | ✱ **Haunter's Hall** | Clubs, thorns and bark armour, and the Hauntresses' glaives. (The Hunter's Hall, haunted.) |
| `stables` | Elk Paddock | ✱ **Nightsabre Den** | Great-cats, and the Hauntresses who can sit on one. |
| `arcane` | Moonwell Circle | ✱ **Ancient of Lure** | Druids learn the grown magic here. The fey teach the small print. |
| `aviary` | Drake Hollow | ✱ **Ancient of Wynd** | Hippogriffs roost in its crown. It creaks in any weather. |
| `tower` | Briar Ward | ✱ **Ancient Prosecutor** | It holds a grudge, and a foe: roots that hold whatever comes too close. |
| `wall` | Bramble Hedge | Bramble Hedge | Grown, not laid. It heals. |
| `chapel` | Standing Stones | ✱ **Altar of Elderly** | The oldest rite in the covenant, kept by the oldest elms in it. The Wild Hunt is sworn here. |
| `mineworks` | Rootdelve | ✱ **Entangled Vein** | Roots wound down into a gold vein, so tight the gold comes up with them. |
| `leywell` | Moonwell | ✱ **Wellspring** | A spring on the ley stones, where the ley wells up and the wood drinks it. |
| `thicket` | Thicket | Thicket | A druid's wall of thorns, gone in half a minute. |

### The Wellwrought

No farm and no chapel: the wrought don't eat, and the Undrunk don't pray.

| Key | Name | Flavour |
|---|---|---|
| `hall` | Wellhouse | The seat of the grid. Every conduit runs back to it eventually. |
| `keep` | Undercroft | The Wellwright halls under the stones, swept for the first time in six hundred years. |
| `castle` | Council Seat | One chair. The others are for the councillors who drank, and nobody sits in them. |
| `leywell` | Cistern | Draws the ley properly. It is also the grid, so it is also the target. |
| `mineworks` | Sluice Works | Washes the gold out of the vein with ley-water. Tidy. |
| `barracks` | Wrighting Floor | Where the wrought are put together. They walk out through a gap left in the wall for them. |
| `mill` | Mason's Lodge | Guild masons, guild rules, and the Lobbers' arcs drawn in chalk. |
| `smith` | Bronze Kiln | Casts bronze for the wrought. Runs hot; the Undrunk find that reassuring. |
| `stables` | Walker Gantry | A frame the Mangooses hang on between wars. |
| `arcane` | Undrunk Cloister | Built over a stone to wake its sleeper. The Undrunk call it a waking-room. |
| `aviary` | Kite Loft | Kites, tethers and a strong opinion about wind. |
| `workshop` | Golem Pit | Where the big wrought are poured. Mind the edge. |
| `tower` | Spillgate | A sluice-gate that opens on a beam. Goes dark when the grid does. |
| `wall` | Coping Wall | Carries the grid along its top, as the old aqueducts did. |
| `conduit` | Conduit | A ley line laid by hand. Cut it and everything past it sulks. |

### The Rimeswarm

No ley well, no chapel and no supply building: a well is a bonfire, they've given up on gods, and the Overlorns carry them.

| Key | Name | Flavour |
|---|---|---|
| `hall` | Hatchmaw | A pit the Overmaw opened in the frost. Larvae wait at its lip. |
| `keep` | Lairmaw | Deeper, colder, and quieter, if that was possible. |
| `castle` | Hivemaw | Nobody sits on it. It is for the Overmaw, when it comes through. |
| `mineworks` | Frost Pit | Gold cut out of frozen ground, slowly. |
| `barracks` | Spawning Floe | A sheet of grey ice where larvae learn to be Rimelings. |
| `mill` | Hydrolisk Den | Where the spines are grown. Nobody goes in twice. |
| `smith` | Devolution Chamber | They give up a little more here, and come out stronger for it. Its keeper is the happiest in the Vale. |
| `stables` | Lurcher Den | A burrow for things that would rather be under the ground. |
| `arcane` | Defroster Mound | Where the Defrosters learn the songs that open the sky. |
| `aviary` | Mute Spire | A roost for things that don't perch, and don't make a sound. |
| `workshop` | Maw Pit | Where the Cold Maws are fed until they are hungry enough. |
| `tower` | Shrunken Colony | Spreads rime and fires a chilling bolt. Was once something bigger. |
| `wall` | Ice Wall | Cheap, built only on rime, and melts in a storm, as ice would. |

### The Free Companies

No stone walls: walls don't pack.

| Key | Name | Flavour |
|---|---|---|
| `hall` | HQ Camp | Tents, a strongbox and a sign-up table. Packs by sunset. |
| `keep` | Fortified Camp | The same tents, with a ditch. |
| `castle` | Counting House | A fortified tent with a very large lock. A company that holds one has credit. |
| `farm` | Cook Tent | Stew for four. Always four. |
| `barracks` | Muster Post | A table, a ledger and a queue. |
| `mill` | Bolt Yard | Crossbow bolts by the barrel, priced by the dozen. |
| `smith` | Armourer's Wagon | An anvil on wheels. Mind the brakes. |
| `stables` | Remount Lines | Horses, bought cheap and sold dear. |
| `arcane` | Tallyhouse | Where tallymen learn which miracles pay. |
| `aviary` | Drake Pens | Drakes for hire, by the day or the war. |
| `workshop` | Powder Store | Stand well back. Further. |
| `tower` | Watch Wagon | An arrow tower on wheels. Packs up like everything else. |
| `wall` | Pavise | A big shield on a stake, planted where the squad will stand. Not a wall: a wall doesn't pack. |
| (stake) | Stake | A pennant on a pole: this is ours, and it pays while the chain to the HQ holds. |

### Sites of the Vale (every people)

| Key | Current | New | Flavour |
|---|---|---|---|
| `goldmine` | Gold Vein | Gold Vein | Rock cooked rich by the Sundering. Raise mine works on it; the gold comes out in neat loads, as the Rules require. |
| `leystone` | Ley Stones | Ley Stones | Old standing stones where aether pools. Raise a well on them. |
| `village` | Village | Village | Vale folk who pay whoever holds the ground. Every cellar has two banners. |
| `lair` | Monster Lair | Monster Lair | A sour pool and its brood. Break it and claim the relic it leaves. |
| `relic` | Relic | Relic | Something that sat in a lair's pool until it took on a purpose. |
| `crate` | Treasure Chest | ✱ **Strongbox** | Left in the wilds by someone who isn't coming back for it. |
| `bridge` | Bridge | Bridge | Timber on Wellwright piers. The timber burns; the piers never do. |

---

## 4. Research

| Key | Lionguard | Tuskborn | Night Elms | Flavour / effect |
|---|---|---|---|---|
| `melee1` | Tempered Blades | Bloodied Axes | Thorned Clubs | +2 damage for infantry and cavalry. |
| `melee2` | Masterwork Blades | Cleaving Axes | Ironwood Clubs | +2 more. |
| `armor1` | Chain Mail | Hide Armor → ✱ **Hide Armour** | Bark Hide | +2 armour for infantry and cavalry. |
| `armor2` | Plate Armor → ✱ **Plate Armour** | Bone Plate | Heartwood Mail | +2 more. |
| `ranged1` | Bodkin Arrows | Bitter Powder | Thorn Arrows | +1 piercing damage for ranged troops. |
| `ranged2` | Broadhead Arrows | Twice-Packed Rockets | Barbed Thorns | +1 more. |
| `ranger` | Warden Training → ✱ **The Wick's Watch** | Spotter Training | Stalker Training | Ranged troops gain +1 range and +3 sight. |
| `siege1` | Iron-Shod Stones | Heavier Shells | Heavier Stones | +15 damage for siege engines. |
| `siege2` | Firepots | Bitterium Shells | Burning Sap | +15 more. |
| `spell2` | Blizzard → ✱ **Frostfall** | Bloodrage | Thicket | Teaches casters a new spell. |
| `spell3` | Polymorph → ✱ **Shepherding** | Plague Swarm → ✱ **Kesk's Flies** | Wild Growth | Teaches casters a new spell. |
| `paladin` | Paladin Order | ✱ **Stealth Boars** | The Wild Hunt | Cavalry swear an oath: they gain aether and a spell (the Brotherhood's boars go unseen until they strike instead). |

(The British spelling "armour" matches the rest of the game's text. The stat line "+2 armor" in
the HUD may stay as a stat label.)

---

## 5. Spells

| Key | Current | New | Who | Flavour (tooltip) |
|---|---|---|---|---|
| `fireball` | Fireball | ✱ **Ashby's Fire** | Magus | The Arcanum's standard fireball, as Provost Ashby wrote it down: it bursts and burns all near it. |
| `blizzard` | Blizzard | ✱ **Frostfall** | Magus | Calls down shards of ice over an area. |
| `polymorph` | Polymorph | ✱ **Shepherding** | Magus | Turns an enemy into a sheep: the cheapest shape aether can hold. |
| `heal` | Holy Light | ✱ **Sun's Mercy** | Paladin | Restores 40 health to an ally and 25 to up to four wounded allies beside it. |
| `kesksloan` | Hex Bolt | ✱ **Kesk's Loan** | Blackened Hand | Up to four of the fresh dead near the mark, friend or foe, get up and fight for the caster for forty seconds. Kesk lends; Kesk collects. |
| `bloodrage` | Bloodrage | Bloodrage | Blackened Hand | Blood offered to the Red Mother comes back hot: an ally deals double damage and moves faster for a time. |
| `plague` | Plague Swarm | ✱ **Kesk's Flies** | Blackened Hand | Kesk sends his flies: a stinging cloud that wounds all within it. |
| `runes` | Rune Trap | Rune Trap | Bloodsworn Rider | Lays hidden runes that burst beneath enemies. |
| `entangle` | Entangle | Entangle | Druid of the Talion, Wild Hunter | Roots burst from the ground and hold every foe in the area for four seconds. |
| `thicket` | Thicket | Thicket | Druid of the Talion | Grows a wall of thorns that blocks a path or a bridge for half a minute. |
| `wildgrowth` | Wild Growth | Wild Growth | Druid of the Talion | Green light mends every ally in the area over six seconds. |
| `awaken` | Wake the Wood | Wake the Wood | Green Warden | The trees around the target wake and fight for thirty seconds. |
| `detonate` | — | **Detonate** | Whisp | The Whisp bursts: foe casters within two tiles lose their aether, and summoned things nearby go home. It was in the contract. |
| `eattree` | Feed on the Wood | ✱ **Eat a Tree** | Mountain Gaunt, Uprooted Ancient | Eats a tree beside it and mends four-tenths of its wounds. Every tree eaten is one fewer to hide in. |
| `starfell` | — | **Starfell** | Priestess of the Gloam | Stars fall on every foe within seven tiles of her for up to 25 seconds. She can't move while they fall, and enough harm breaks it. The sky darkens first, for everyone. |
| `breach` | — | **Breaching Charge** | The Lion Knight | Dame Isolde sets a keg of powder against an enemy building. Three seconds later it is a smaller building. |
| `blooddrum` | — | **Blood Drum** | The Prophet Ruk | The Prophet beats the Red Mother's drum: every ally within four tiles of her rages for six seconds. |

---

## 6. Relics and strongboxes

What a broken lair's relic or a strongbox gives. The text is the notification.

| Source | Current | New (notification) | Lore |
|---|---|---|---|
| Relic, 30% | A dragon’s hoard: 2,000 gold | **A drake's hoard: 2,000 gold** | Gold the sour pool drew up through the ground; the brood slept on it. |
| Relic, 30% | A war banner: your army strikes harder for three minutes | **A war banner: your army strikes harder for three minutes** | The standard of an army that died at this pool, still angry. |
| Relic, 20% | A healing spring: your army is made whole | **A mending stone: your army is made whole and your buildings half-mended** | The pool's last warmth, set into a stone. |
| Relic, 20% | The lair’s beasts bend the knee: two trolls join you | **The brood bends the knee: two hill trolls join you** | Stoneborn follow whatever is strongest nearby. Today that's you. |
| Strongbox, 40% | A chest of gold: 500 | **A strongbox of gold: 500** | A lairbreaker's savings. They won't need them now. |
| Strongbox, 20% | A cache of ley crystals: 150 aether | **A cache of ley crystals: 150 aether** | Aether set hard, pale and faintly warm. |
| Strongbox, 25% | Two veterans answer the call | **Two lost veterans were guarding it: they join you** | They'd like to be paid. Again. |
| Strongbox, 15% | A seer’s glass: the whole vale is revealed for 30 seconds | **A seer's glass: the whole Vale is revealed for 30 seconds** | Look through it once, and quickly. |

---

## 7. Resources

| Id | Current | New | Flavour (HUD tooltip) |
|---|---|---|---|
| `gold` | Gold | Gold | Gold, from mine works, hall tolls and village tribute (per second). |
| `oil` | Aether | Aether | Aether, raw magic drawn from ley wells (per second). Casters spend it too. |
| `food` | Supply / food | **Supply** everywhere | Supply: soldiers fed, out of soldiers you can feed. Farms and sworn villages add more. |
| `mana` (caster) | Mana | ✱ **Aether** | The aether a caster holds. One who runs out is drained. |

---

## 8. The Sundered Vale

The map is mirrored, half for half; each place has a twin on the far side of the river. Names are
for the manual, future notifications ("Enemy sighted at Mutton Ford") and campaign text. They
are not in the game yet.

| Place (`mapgen.ts`) | Name | Flavour |
|---|---|---|
| The map | **The Sundered Vale** | A valley cracked corner to corner six hundred years ago, and folded like a mirror. |
| The river | **The Sunder** | It fills the crack. Nobody swims it twice. |
| Central bridge | **Kingsbridge** | The widest crossing, on the oldest piers. Every war in the Vale has been fought over it. |
| North ford (by the rich vein) | **Gallows Ford** | Shallow, slow and watched. The gallows are long gone; the name stayed. |
| South ford | **Mutton Ford** | Where the villages drove their sheep across to pay the monsters. |
| Far-corner bridges | **The Old Piers** | Two lonely bridges at the Vale's ends, for armies that would rather not be seen. |
| North lane | **The Wolfway** | Under the west wall, where the wargs run. |
| Centre lane | **The King's Road** | Straight from the plateau, over the hill, to Kingsbridge. |
| South lane | **The Southrun** | The long way round, past the south massif to the Old Piers. |
| Base plateaus | **The Seats** | Two high shelves of rock, one on each side. Whoever holds a Seat holds the vale beneath it. |
| The hills over the centre | **The Watching Hills** | High ground that sees the centre lane. Archers love them. |
| The rich vein on the river bank | **The Red Seam** | Cooked richest of all by the Sundering, and in plain sight of both banks. |
| Mountain massifs | **The Teeth** | Bare rock that splits each half into three lanes. |
| River marsh | **The Sunder Fens** | Mud to the knee and dead trees to the shoulder. |
| Lakes | **The Still Waters** | Dark, cold and full of things that don't come up. |
| Woods | **The Brakes** | They belt the Vale's edges. The Night Elms call them home. |
| Lair by the Red Seam | **The Scald** | A split bank where the river steams. |
| Lair above the north lane's far vein | **Wolfhollow** | Where the Wolfway's wargs come from. |
| Lair beside the south lane's vein | **The Barrow** | A Wellwright tomb that something moved into. |
| Home village (south road) | **Lowfold** | Sheep, a mill and a well. Has sworn to everyone at least once. |
| North lane village | **Wolfwatch** | Pays the most for protection, and needs it. |
| Centre village (under the hill) | **Underhill** | Sleepy until the armies arrive. |
| Contested village (by the north ford) | **Fordwick** | On the front, by Gallows Ford. Changes hands most, and is quickest at swapping banners. |
| The fog | **The Unlooked** | Land nobody has looked at isn't there. What you last saw is what you think is still there. |

---

## 8b. Neutral units

| Key | Name | Flavour (tooltip) |
|---|---|---|
| `pedlar` | **Pedlar's Wagon** | Sells scrolls and lairbreakers to anyone with a soldier alongside. Nobody robs a pedlar twice. |

## 8c. Neutral buildings

Built by the map session (`src/core/Pedlar.ts`, `Sites.ts`, `Eel.ts`, `Sheep.ts`); reviewed here for
voice. All names and lines below are in the game.

| Key | Name | Flavour (tooltip) |
|---|---|---|
| `pumphouse` | **Pumphouse** | A Wellwright ruin: draws 0.4 aether a second for whoever holds it. Still pumping, mostly. |
| `watchfire` | **Old Watchfire** | A Wellwright ruin: its holder sees 14 tiles around it. Somebody keeps it lit. |
| `mendinghouse` | **Mending House** | A Wellwright ruin: its holder's soldiers heal beside it. The beds are still made. |

**The pedlar's wares** (`WARE_NAMES`, `WARE_DESC`):

| Ware | Flavour |
|---|---|
| Scroll of Far Sight | Shows 12 tiles around a spot you choose for 20 seconds. The ink is still wet. |
| Scroll of Mending | Soldiers within 10 tiles of the wagon regain half their health. Smells of camphor. |
| Scroll of the Long Road | Soldiers within 10 tiles move 40% faster for 20 seconds. Read it walking. |
| Lairbreaker | A lairbreaker signs on with you. Paid up front. |

**Things nobody owns:**
- **Something in the Sunder.** It has no name in the game, and should keep none: the notices say "something", and that is the joke and the fear. In lore it's a quickened eel as long as a bridge, fed for six hundred years on what falls off the crossings (WORLD §4).
- **The sheep that had had enough.** Pester one long enough and it leaves. No sheep was harmed; one was inconvenienced.

## 9. Events and times

| Event | Current text | New text | Notes |
|---|---|---|---|
| Day (clock) | *(no tag)* | *(no tag)* | Six minutes. |
| Dusk (clock) | Dusk | Dusk | |
| Night falls | Night falls: sight is short until dawn | Night falls: sight is short until dawn | Sight drops to 60% at full night. |
| Night (clock) | Night | Night | Once the Tuskborn's hour; now the Night Elms': they keep their sight, and stand hidden anywhere (Shademeld). |
| Dawn breaks | Dawn breaks | ✱ **Dawn breaks: sight returns** | |
| Dawn (clock) | Dawn | Dawn | |
| Storm gathers | A ley storm gathers: in a minute wells pay double and spells cost half | ✱ **A ley storm gathers: in a minute, wells pay double, spells cost half and towers shoot wild** | Thurl fighting the Cold overhead. |
| Storm breaks | The ley storm breaks | ✱ **The ley storm breaks: towers shoot wild** | |
| Storm ends | The storm passes | ✱ **The ley storm passes** | |
| Storm (clock) | Storm | Storm | |
| Village claimed | A village swears fealty | A village swears fealty | |
| Village lost to the enemy | A village has been taken | ✱ **A village now pays the enemy** | |
| Village lost, left unclaimed | A village has slipped from our grasp | ✱ **A village no longer pays us** | |
| Village freed from the enemy | A village is freed from the foe | A village is freed from the foe | |
| Bridge burns | A bridge has burned | ✱ **A bridge burns: the crossing is cut** | |
| Bridge rebuilt | A bridge stands again | ✱ **A bridge stands again: the crossing is open** | |
| Pedlar arrives | — | A pedlar's wagon rolls into the Vale: scrolls and lairbreakers for hire | Map session; in voice. |
| Ware bought | — | Scroll of Far Sight bought and read | |
| Lairbreaker hired | — | A lairbreaker signs on at the wagon | |
| Too many in a ford | — | The ford ripples: something big stirs under the army | A warning with time to act. |
| The eel eats | — | Something in the Sunder took one of ours / took 3 of ours | Never name it. |
| Sheep pestered | — | That sheep had had enough | |
| Ruin taken | — | The Pumphouse is ours: +0.4 aether a second (and the Watchfire, the Mending House) | |
| Ruin lost | — | The enemy holds the Pumphouse / We no longer hold the Pumphouse | Mirrors the village notices. |
| Ruin freed | — | The Pumphouse is freed from the foe | |
| Lair broken | The lair falls: claim its relic | ✱ **The lair is broken: claim its relic** | |
| Enemy takes a relic | The enemy has claimed a relic | The enemy has claimed a relic | |
| Vein worked out | Gold mine depleted | ✱ **A gold vein runs thin** | Legacy worker-carry path only. |
| Under attack | Our town is under attack! / Our forces are under attack! | ✱ **Our town is under attack** / **Our soldiers are under attack** | The voice line does the shouting. |
| Out of supply | Not enough food. Build more Farms. | ✱ **Not enough supply: build more Farms or claim a village** | "Grow" for the Night Elms, and their farm is the Moonwell. |
| Can't afford | Not enough gold / aether | Not enough gold / aether | |
| Caster can't cast | Not enough mana | ✱ **Too drained** | |
