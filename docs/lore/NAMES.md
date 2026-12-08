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
| `crown` | The Lionguard | ✱ **The Empire of Ages** | Empire | Wendmere's sworn kingdom, counting its history in Ages: a Town Sentry with a bell, Monks walking relics home, and a Wonder to end the war. |
| `horn` | The Tuskborn | ✱ **The Brotherhood of the Gnash** | Gnash | The tusked clans of the Gnash behind the Prophet Ruk: a crystal that grows from the veins, a Yurt that builds whole buildings, and a prophet who won't stay dead. |
| `wild` | The Thornwild | ✱ **The Night Elms** | Night Elms | The old wood that walks after dark: Whisps, Sentinels and druids who grow their halls, uproot them, and own the night. |
| `well` | The Wellwrought | ✱ **The Supreme Council** | Council | The Undrunk's last council and the wrought that kept the wells: few, costly machines on a grid, and a councillor on the field in a suit of stone. |
| `rime` | The Rimebound | ✱ **The Rimeswarm** | Rimeswarm | The White Stair clan, who gave their warmth to the Overmaw and are hatched again from its Maws: patient, many, and the ground freezes where they stand. |
| `coin` | The Free Companies | ✱ **The Company of Zeroes** | Company | Lairbreaker companies under Orm's charter, by the squad: a day-hire is a zero, which is what the ledger shows when he doesn't come back. |

---

## 2. Units

### The Empire of Ages

Wendmere's sworn kingdom, which counts its history in Ages; the player is the Marshal. The infantry and cavalry lines take a new name with each Age (`unitName` in defs.ts).

| Key | Name | Flavour |
|---|---|---|
| `worker` | Villein | Builds anything in a minute and says so, every time. Runs for the Town Sentry when the bell rings. |
| `melee` | Militia | The Dim Age's levy: a breastplate, a blade and no illusions. |
| `melee` + Feudal Age | Man-at-Arms | The same levy with a better title. Holds the line. |
| `melee` + Castle Age | Long Swordsman | A longer blade, and a sergeant who measures it. |
| `melee` + Imperious Age | Longer Swordsman | The sword is four inches longer. The Crown pays for every inch. |
| `ranged` | Archer | Yeomen with a bow and a quiver. Can hit fliers. |
| `ranged` + ranger | Crossbowman | Same yeoman, a heavier bow and a crank. Shoots further than he used to. |
| `longbow` | Longbowman | Trained at the Castle. Sees further and shoots further than the line. |
| `cavalry` | Scout Cavalry | The houses' youngest, sent ahead to find things. Rides from the Feudal Age. |
| `cavalry` + Castle Age | Knight | The houses' sons and daughters, Iron and Bronze rank. They decide fights by arriving in them. |
| `cavalry` + Imperious Age | Cavalierish | A knight with more opinions and a better horse. |
| `cavalry` + paladin | Paladin | Oath-sworn to the Sun at Silver rank. Heals with Sun's Mercy, and never forgets a promise. |
| `siege` | Trebuchet | A counterweight, a crew of grumbling Villeins and one engineer who swears at it. Unpacks before it throws; cannot hit anything standing next to it. |
| `caster` | Monk | Mends the wounded, sings the Hymn of Turning, and is the only one allowed to carry a relic. Do not let him wander. |
| `sapper` | Powder Sapper | A volunteer with a keg. Paid in advance. |
| `lionknight` | Dame Isolde, the Maid of Wendmere | The throne's champion. Her blows carry through to the soldier beside, and her powder brings down walls. Still the Maid, thirty-one years on. |
| `wagon` | Tribute Wagon | An ox-cart full of what a sworn village owes you. |

### The Brotherhood of the Gnash

The tusked clans of the Gnash behind the Prophet Ruk; the player is the **Warlord**. Lore in [TUSKBORN.md](TUSKBORN.md).

| Key | Name | Flavour |
|---|---|---|
| `worker` | Drudge | The young, the tuskless and the old. Seeds Blossoms, mends, and walks into broken enemy buildings to own them. Still here. Still a drudge. |
| `melee` | Conscript | An axe and a grudge, sent forward in quantity. Trains fast. Dies faster. The ones who live get blooded. |
| `ranged` | Rocket Shoulder | A Bitterium rocket on a shoulder: slow to load, and it goes through armour. Fliers too. |
| `ranged` + ranger | Rocket Spotter | Sees what it's going to hit before it hits it, which the Hand calls progress. |
| `cavalry` | Tusk Rider | A blooded warrior on a war-boar. The boar is the dangerous one. |
| `cavalry` + paladin | Stealth Boar | A boar rubbed in crystal ash: unseen until it strikes, then very seen. Lays the Rune Trap. |
| `siege` | Hogtillery | A gun the size of a boar, drawn by one, that shells a line from behind the Conscripts. |
| `caster` | Blackened Hand | The Hand's zealots, their hands burned black in Kesk's service. They borrow the dead. |
| `air` | Porca | A flying war-sow with rockets slung under her, ridden by somebody brave or unlucky. |
| `sapper` | Sabotusk | Carries a charge into a foe's building and doesn't come back out. Their names go on the drum. |
| `scout` | Recon Bladder | A hog's bladder blown up and sent aloft with a Drudge with good eyes. Sees hidden things. |
| `wagon` | Tribute Cart | Goat-drawn, overloaded, squeaking. |
| `hogvester` | Hogvester | A war-boar and an iron sledge of green crystal. Fills at a Bitterium field, hauls it to the Refinery. Hunted, and rude about it. |
| `camp` | Mobile Construction Yak | A Construction Yurt folded onto a very patient yak. Sets up wherever the yak allows. |
| `borrowed` | Borrowed Dead | The dead, back for one more fight on Kesk's credit. Forty seconds, then the debt is paid. |
| `oldtusk` | The Prophet Ruk | Grandmother Ruk Ninewinters, who ate the first shard. She has died eleven times, and disputes all of them: back out of the Temple ninety seconds after she falls. |
| `tusker` | Mammoth Tusker | Tarrag the Mammoth-Wife's war mammoth. It walks through foot soldiers. Mind the fire. It does. |
| `tankard` | Flame Tankard | A bronze tankard of boiled Bitterium on two wheels, lit at the spout, with two Conscripts shoving from behind. Drinks Bitterium. Breathes it, too. |

### The Night Elms

The old wood that walks after dark: wildfolk, druids, fey lights and walking ancients. The player is the **Warden**.

| Key | Name | Flavour |
|---|---|---|
| `worker` | Whisp | A light of the Gloaming that works, on terms. Plants a building and drifts off; rests in a tree to draw aether without felling it. |
| `melee` | Druid of the Clause | Wildfolk held to a bear's shape by a fey contract. Keeps every clause. Never the first to swing. |
| `bear` | Bear of the Clause | A Druid of the Clause who has read the bear clause aloud. Two seconds to put on, two to take off, and nobody hides a bear. |
| `ranged` | Sentinel | Keeps watch from the boughs all night, every night. |
| `ranged` + ranger | Glade Stalker | You won't see one until it wants you to. |
| `cavalry` | Hauntress | Seen at the edge of a wood after dark, then not. Throws a moon-edged glaive, and catches it, mostly. |
| `cavalry` + paladin | Wild Hunter | Sworn at the Altar of Elderly to ride the Hunt. Calls Entangle. |
| `siege` | Mountain Gaunt | A walking crag, all elbows, that throws what it pulls out of the ground. Eats a tree when it's hurt. The tree does not grow back. |
| `caster` | Druid of the Talion | An eye for an eye, a root for a root. Keeper of the grown magic, and of grudges. |
| `air` | Hippogriff | Part bird, part horse, all opinion. Fights only what flies; looks down on the rest. |
| `scout` | Night Owl | Lantern-eyed, silent, and sees what hides. |
| `warden` | Green Warden | The covenant's champion, who wakes the trees. Only one walks the land. Trees woken: all of the ones nearby. |
| `treant` | Woken Oak | A tree woken to fight. Goes back to sleep after thirty seconds, a little annoyed. |
| `ancient` | Uprooted Ancient | One of their buildings, on foot. It will root again wherever it likes, and its work will be waiting. |
| `priestess` | Priestess of the Gloam | Rides a pale great-cat and asks the sky for its stars. The sky darkens first, for everyone: the fey insisted on fair warning. Stars fallen: all of them nearby. |
| `wagon` | Tribute Wagon | What a village owes, even to the woods. |

### The Supreme Council

The player is the **Keeper**; Supreme Councillor Ashlar is the Council in person, and the Undrunk take mason's words as names (Ashlar, Corbel, Plinth, Lintel, Sett, Quoin). Spells: **Ward**, **Siphon**, **Undertow**; Ashlar's **Sluice Lance** and **Call the Storm**; their gold and aether are **Mass** and **Energy**.

| Key | Name | Flavour |
|---|---|---|
| `worker` | Ingeneer | Vale folk apprenticed to the Undrunk. Crowds one site with the rest, and mends wrought with mortar, twice as fast as anyone mends a wall. |
| `melee` | Mech Mason | Built to keep the bridge piers. Still faintly offended that the bridges on top keep burning. |
| `ranged` | Lobber | A pump that lobs scalding ley-water over the line in clay shells. Made for flushing sour channels. Works on people. |
| `ranged` + ranger | Long Lobber | Longer barrels, longer arcs. Still can't hit the man at its feet. |
| `cavalry` | Mangoose | A long-legged bronze messenger with a crank-fed bolt-thrower. Their only fast thing, and it swats fliers. |
| `siege` | Parcival | Kept the great sluices. Holds its cannon on one target until it gets hot; switches target and starts over, with a sigh. |
| `caster` | Parishield | A wrought carrying a bronze ward ring, with an Undrunk woken from the stones at its heart. Each one woken is one fewer asleep. |
| `air` | Torcher | A bronze-ribbed kite with a lamp that burns aether, and drops it. |
| `scout` | Humming Kite | Reads the ley from above, humming. Sees what hides. Does not fight. |
| `sapper` | Fire Beadle | A bronze beetle with a cistern built to fail. It walks to the wall and does. |
| `golem` | Fat Golem | A walking well-head that builds wrought as it goes. Wherever it stands, the grid stands, so it is always asked to stand very still. |
| `councillor` | Supreme Councillor Ashlar | The Council, in person, in the oldest wrought in the Vale, with her sleeves rolled. Calls her own death "a reset". Kill her from further off than she can burst. |
| `colossus` | Galvanic Colossus | The something greater the council tried to drink, built in stone instead, with nobody inside to go mad. Too heavy for any bridge. |
| `wagon` | Tribute Wagon | What a village owes, weighed and entered as Mass. |

### The Rimeswarm

Everything they field hatches from a Maw's larvae, and the player is the Speaker. Hild keeps her old name and takes her new title.

| Key | Name | Flavour |
|---|---|---|
| `worker` | Drain | Spent on what it builds. Drains warmth from whatever it touches. |
| `melee` | Rimeling | Two to a larva. Quick, frail, never alone. |
| `ranged` | Hydrolisk | Spits spines of ice. Sounds like water freezing. |
| `ranged` + ranger | Spined Hydrolisk | More spines, further. |
| `cavalry` | Lurcher | A Hydrolisk let out low and long. Digs in and strikes from under the frost. |
| `siege` | Cold Maw | A jaw the Maws hatch with nothing behind it but appetite. Eats walls, and is never full. |
| `caster` | Defroster | Hatched with the song and none of the warmth. She doesn't need to cast much: you'll do it for her. |
| `air` | Mutelisk | Flies without a sound. You'll know it's near because you heard nothing. |
| `scout` | Overlorn | A pale floating sac that carries eight of them. Drifts. Watches. Very sad. |
| `scout` + seer | Oversneer | An Overlorn that has seen too much, and now sees what hides. |
| `sapper` | Brineling | A Rimeling grown round with brine. Rolls at you and bursts. |
| `wearer` | Glacialisk | A hulk the Maws hatch, plated in ice and grown huge in the cold. Its tusks drag. Nobody mentions it. |
| `hild` | Hild, Queen of Shards | Sees only the warmth of the living, very clearly. The only one of them who still seems sad. Foes frozen: all of them, eventually. |
| `hand` | The Overmaw's Hand | Something that has watched the board for a long time, reaching in to take a turn. It can't stand off the rime, and it hates the storm. |

### The Company of Zeroes

The player is the **Paymaster**, addressed "boss"; their gold is **Manpower**, their aether **Munitions**, and call-ins cost **Renown**, earned by kills. They hold the map by **stakes** linked home and sign one **Contract** a war (Lairbreaker, Siege or Riders); spells are **Appraise**, **Pay the Wounded** and **Writ of Seizure**, and the captain's **Double Pay**, **Dirty Fighting**, **Ledger Mind**, **Mounted Charge**, **Hire Watch** and **Last Contract**.

| Key | Name | Flavour |
|---|---|---|
| `worker` | Pikeneers | Three to a squad: they dig, build, plant the stakes and the Pavises, and hold a line with pikes when it comes to that. |
| `melee` | Triflemen | Five handguns to a squad, paid a trifle each. Cheap, brittle and ambitious. Asks for a raise at the second chevron. |
| `ranged` + ranger | Arbalest Team | Three heavy crossbows and the patience to wind them. Punches through plate. |
| `ribald` | Ribald Gun Team | A cart of little barrels that all go off at once. Nobody is hit much; nobody stands up either. |
| `cavalry` | Outrider | A pair of horse archers who shoot on the move and never stay. Stakes in a hurry; pulls a foe's down faster. |
| `siege` | Powder Cart | A gun on a wagon and two men to work it. Unlimbers, fires, limbers, leaves. |
| `shearman` | Shearman | A war wagon planked to the axles, a swivel gun on the roof. A wall that walks, if you feed it: the squads beside it call it cover; the oxen call it unpaid. |
| `caster` | Tallyman | Orm's priest and the company's accountant. Works miracles, if you pay. A squad beside him buys back its men. |
| `air` | Hired Drake | Has flown for every side, and keeps a tally of their banners on its saddle. Its strafing keeps heads down. |
| `scout` | Spyglass Balloon | A patched balloon and a Pikeneer who doesn't mind heights. Hung over a stake, it counts it better. |
| `sapper` | Petardier | Two men and two bell-shaped charges you carry to a gate, and then regret. Never thrown at men. |
| `lairbreaker` | Lairbreaker | Kills monsters, champions and summoned things for a living, and invoices for it. Comes with a chevron. |
| `captain` | Captain Nell Fourteen-Shares | Bought fourteen shares, three more than her captain. The vote took ten minutes. Kills: most of them. Debts: none she'll admit to. Drops everything when she falls; so would you. |
| `troll` | Hill Troll | Hired with the Lairbreaker Contract. Works for meat. |
| `warg` | Warg | Hired with the Lairbreaker Contract. Works for whatever the troll leaves. |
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

### The Empire of Ages

Every Empire building is drawn four ways, one per Age its side has reached. The wall is a Palisade Wall in the Dim Age and a Stone Wall from the Feudal Age on (`PALISADE_NAMES`).

| Key | Name | Flavour |
|---|---|---|
| `hall` | Town Sentry | Your seat in the Vale, with arrow-slits. Ring the bell and the Villeins come inside to help. |
| `keep` | Castle-Age Town Sentry | The same Sentry, in dressed stone. Proves you mean to stay. |
| `castle` | Imperious Town Sentry | White stone, gold leaf and a bell the enemy can hear from the river. |
| `farm` | House | Sleeps five, feeds five, and there is always another being built. |
| `barracks` | Barracks | Soldiers come out of it already armed and already bored. |
| `mill` | Archery Range | Butts, straw and a sergeant counting misses. Waits on the Feudal Age. |
| `smith` | Blacksmith | Blades, mail and the iron bands on a Trebuchet's arm. |
| `stables` | Stables | Warhorses for the houses' knights. |
| `arcane` | Monastery | Where Monks are trained and relics are kept. The relics draw pilgrims, and pilgrims pay. |
| `workshop` | Siege Workshop | Powder kegs and a long list of near misses. |
| `chapel` | Chapel | Aurel's house. Paladins swear their oath here. |
| `fortress` | Castle | Walls, a keep and a garrison of Longbowmen. Shoots back. |
| `wonder` | Wonder | Raised for every side to see. If it still stands when the clock runs out, the war is over. |
| `tower` | Watch Tower | A stone lookout that sees what hides. Pay more and it does something. |
| `guardtower` | Guard Tower | Arrow-slits and a bow crew. Still sees what hides. |
| `cannontower` | Bombard Tower | A powder gun on a stone drum. Ground only, very loud, and it sees what hides. |
| `wall` (Dim Age) | Palisade Wall | Sharpened timber until there's money for stone. |
| `wall` | Stone Wall | Grey and patient. Never quite meets at the corners. |
| `mineworks` | Mining Camp | A shed, a cart and a weighing-post beside a gold vein, where Villeins drop their sacks, with a cupboard shrine to Orm. |
| `leywell` | Ley Well | Part shrine, part pump, part bonfire. Draws aether from the stones. |

### The Brotherhood of the Gnash

Everything but the Bitter Blossom and the Spirit Well is bought at the Construction Yurt and set down whole beside the base. They raise no walls, so there is no `wall` row.

| Key | Name | Flavour |
|---|---|---|
| `hall` | Construction Yurt | Builds every Brotherhood building whole, one at a time, to be set down near another. Packs onto a yak. |
| `keep` | Raven Tower | A watch-frame of tusks and timber over the Yurt, ravens on every spar. Sees far while the drums beat. |
| `castle` | Temple of Gnash | A hill of bone and iron with a crystal spire, where the Prophet walks back out. |
| `farm` | Power Drum | A drum the size of a hut, beaten day and night. Feeds four and powers the defences. |
| `barracks` | Hand of Gnash | Fires, axes and arguments, under a carved fist. |
| `mill` | Rocket Pit | Where the rockets are packed, as far from everything else as the Brotherhood remembers to put it. |
| `smith` | Bloodforge | The Mother's forge: axes quenched in blood, and shells for the Hogtillery. |
| `stables` | Boar Pens | Keep your hands outside the fence. The Mammoth Tusker is raised here too, once the Temple stands. |
| `arcane` | Shrine of the Hand | Kesk's shrine, where the Blackened Hands keep their accounts with the dead. |
| `aviary` | Hellipad | A flat of scorched stone the Porcas come down on. The name is the Prophet's. |
| `tower` | Lookout | A platform, a horn and someone awake. Sees what hides, while the drums beat. |
| `guardtower` | Obelisk of Night | A black stone that hums while it charges, then burns one foe with a violet bolt. Draws power. |
| `cannontower` | Tusla Coil | Lightning that leaps from foe to foe through packed ranks. Draws power; fliers are safe. |
| `workshop` | Alchemist Den | Sabotusk charges and Recon Bladders. Stand well back. |
| `chapel` | Altar of Blood | The Red Mother's altar. Tusk Riders swear here and come out as Stealth Boars. |
| `mineworks` | Bitter Blossom | Seeded in a gold vein: the vein pours out as Bitterium around it, a quarter richer. |
| `refinery` | Bitterium Refinery | Takes the Hogvesters' loads. Comes with one. Brews Bitter Blood. |
| `leywell` | Spirit Well | A well on the ley stones whose aether keeps the clans' dead warm. |

### The Night Elms

Every Night Elm building is grown from a seed, grows faster near trees and slowly heals. The seat, the Ancients and the Prosecutor can uproot and walk.

| Key | Name | Flavour |
|---|---|---|
| `hall` | Tree of Strife | The seat of the covenant. Trains Whisps and the Green Warden. Walks, if it has to. |
| `keep` | Tree of Aches | Older, wider, and it feels every one of its years. |
| `castle` | Tree of Grudges | Every tree ever cut is written in its rings. The Priestess of the Gloam rides from here. |
| `farm` | Moonwell | A pool that gathers moonlight. Feeds six, and mends their own nearby; fills twice as fast after dark. |
| `barracks` | Ancient of Woes | It remembers every war it has stood in, and trains for the next. |
| `mill` | Bowyer's Glade | Living yew bent into bows. Nobody has seen anyone fletch there. |
| `smith` | Haunter's Hall | Clubs, thorns and bark armour, and the Hauntresses' glaives. |
| `stables` | Nightsabre Den | Great-cats, and the Hauntresses who can sit on one. |
| `arcane` | Ancient of Lure | Druids learn the grown magic here. The fey teach the small print. |
| `aviary` | Ancient of Wynd | Night Owls and Hippogriffs roost in its crown. It creaks in any weather. |
| `tower` | Ancient Prosecutor | It holds a grudge, and a foe: roots that hold whatever comes too close. |
| `wall` | Bramble Hedge | Grown, not laid. It heals. |
| `chapel` | Altar of Elderly | The oldest rite in the covenant, kept by the oldest elms in it. The Wild Hunt is sworn here. |
| `mineworks` | Entangled Vein | Roots wound down into a gold vein, so tight the gold comes up with them. |
| `leywell` | Wellspring | A spring on the ley stones, where the ley wells up and the wood drinks it. |
| `thicket` | Thicket | A druid's wall of thorns, gone in half a minute. |

### The Supreme Council

No farm and no chapel: the wrought don't eat, and the Undrunk don't pray. Everything but the Wellhouse, the Cisterns, the Exactors and the conduits works only on the grid.

| Key | Name | Flavour |
|---|---|---|
| `hall` | Wellhouse | The seat of the grid. Every conduit runs back to it eventually. |
| `keep` | Wellhouse Mark II | The same Wellhouse, rebuilt better, with a new mark cut over the door. Nobody moved out. |
| `castle` | Wellhouse Mark III | The third mark. One chair for the Council; the others are for the councillors who drank, and nobody sits in them. |
| `leywell` | Cistern | Draws the ley properly. It is also the grid, so it is also the target. |
| `mineworks` | Mass Exactor | A stamp-engine that needs no crew and takes what the vein owes, all of it, fast. |
| `conduit` | Conduit | A ley line laid by hand. Cut it and everything past it sulks. |
| `barracks` | Wrighting Floor | Where the wrought are put together. They walk out through a gap left in the wall for them. |
| `mill` | Mason's Lodge | Guild masons, guild rules, and the Lobbers' arcs drawn in chalk. |
| `smith` | Bronze Kiln | Casts bronze for the wrought. Runs hot; the Undrunk find that reassuring. |
| `stables` | Walker Gantry | A frame the Mangooses hang on between wars. |
| `arcane` | Undrunk Cloister | Built over a stone to wake its sleeper. The Undrunk call it a waking-room. |
| `aviary` | Kite Loft | Kites, tethers and a strong opinion about wind. |
| `workshop` | Golem Pit | Where the big wrought are poured. Mind the edge. |
| `tower` | Spillgate | A sluice-gate that opens on a beam. Goes dark when the grid or the store runs dry. |
| `wall` | Coping Wall | Carries the grid along its top, as the old aqueducts did. |
| `wardstone` | Ward Generator | A storm-cover built to keep a burst well's spray off a work crew. Turns arrows too. Not axes. |
| `colossus` | Galvanic Colossus | Laid by one Ingeneer, raised by all of them, and announced to the whole Vale, because a Wellwright posts notice of every great work. |

### The Rimeswarm

No ley well, no chapel and no supply building: a well is a bonfire, they've given up on gods, and the Overlorns and the Maws carry them. Only the Maws hatch; the rest teach the Maws what to hatch.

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
| `tower` | Shrunken Colony | Spreads rime and fires a chilling bolt. Was once something bigger, and can still crawl. |
| `tumour` | Rime Tumour | A lump of frost the Queen leaves behind her. Give it time and it buds another. |
| `wall` | Ice Wall | Cheap, built only on rime, and melts in a storm, as ice would. |

### The Company of Zeroes

No mine works, no ley wells and no stone walls: their income is stakes, and walls don't pack. Every building but the Pavise packs onto a Camp Wagon.

| Key | Name | Flavour |
|---|---|---|
| `hall` | HQ Camp | Tents, a strongbox and a sign-up table. Packs by sunset; squads fall back to it. |
| `keep` | Fortified Camp | The same tents, with a ditch. A company with a ditch can sign a Contract. |
| `castle` | Counting House | A fortified tent with a very large lock. A company that holds one has credit. |
| `farm` | Cook Tent | Stew for a squad and a half. Nobody's sure which half. |
| `barracks` | Muster Post | A table, a ledger and a queue. Squads sign on here, whole. |
| `mill` | Bolt Yard | Crossbow bolts by the barrel, priced by the dozen. |
| `smith` | Armourer's Wagon | An anvil on wheels. Mind the brakes. |
| `stables` | Remount Lines | Horses, bought cheap and sold dear. |
| `arcane` | Tallyhouse | Where tallymen learn which miracles pay. |
| `aviary` | Drake Pens | Drakes for hire, by the day or the war. |
| `workshop` | Powder Store | Stand well back. Further. |
| `tower` (and `guardtower`, `cannontower`) | Watch Wagon | An arrow tower on wheels. Packs up like everything else. |
| `wall` | Pavise | A big shield on a stake, planted where the squad will stand. Not a wall: a wall doesn't pack. |
| (stake) | Stake | A pennant on a pole: this is ours, and it pays while the chain to the camp holds. |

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

| Key | Empire of Ages | Gnash | Night Elms | Flavour / effect |
|---|---|---|---|---|
| `melee1` | Tempered Blades | Bloodied Axes | Thorned Clubs | +2 damage for infantry and cavalry. |
| `melee2` | Masterwork Blades | Cleaving Axes | Ironwood Clubs | +2 more. |
| `armor1` | Chain Mail | Hide Armor → ✱ **Hide Armour** | Bark Hide | +2 armour for infantry and cavalry. |
| `armor2` | Plate Armor → ✱ **Plate Armour** | Bone Plate | Heartwood Mail | +2 more. |
| `ranged1` | Bodkin Arrows | Bitter Powder | Thorn Arrows | +1 piercing damage for ranged troops. |
| `ranged2` | Broadhead Arrows | Twice-Packed Rockets | Barbed Thorns | +1 more. |
| `ranger` | ✱ **Crossbows** | Spotter Training | Stalker Training | Ranged troops gain +1 range and +3 sight. |
| `siege1` | Iron-Shod Stones | Heavier Shells | Heavier Stones | +15 damage for siege engines. |
| `siege2` | Firepots | Bitterium Shells | Burning Sap | +15 more. |
| `spell2` | ✱ **Sun's Mercy** | Bloodrage | Thicket | Teaches casters a new spell. |
| `spell3` | Polymorph → ✱ **Shepherding** | Plague Swarm → ✱ **Kesk's Flies** | Wild Growth | Teaches casters a new spell. |
| `paladin` | Paladin Order | ✱ **Stealth Boars** | The Wild Hunt | Cavalry swear an oath: they gain aether and a spell (the Brotherhood's boars go unseen until they strike instead). |

(The British spelling "armour" matches the rest of the game's text. The stat line "+2 armor" in
the HUD may stay as a stat label.)

---

## 5. Spells

| Key | Current | New | Who | Flavour (tooltip) |
|---|---|---|---|---|
| `fireball` | Fireball | ✱ **Ashby's Fire** | (no caster now) | The Arcanum's standard fireball, as Provost Ashby wrote it down: it bursts and burns all near it. |
| `blizzard` | Blizzard | ✱ **Frostfall** | (no caster now) | Calls down shards of ice over an area. |
| `polymorph` | Polymorph | ✱ **Shepherding** | Monk | Turns an enemy into a sheep: the cheapest shape aether can hold. |
| `heal` | Holy Light | ✱ **Sun's Mercy** | Monk, Paladin | Restores 40 health to an ally and 25 to up to four wounded allies beside it. |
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
| `breach` | — | **Breaching Charge** | Dame Isolde | Dame Isolde sets a keg of powder against an enemy building. Three seconds later it is a smaller building. |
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
| Night (clock) | Night | Night | The Night Elms' hour: they keep their sight, and stand hidden anywhere (Shademeld). |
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
| Pedlar arrives | — | A pedlar's wagons roll into the Vale: scrolls and lairbreakers for hire | Map session; in voice. |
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
