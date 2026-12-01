# Crown — design v2: Red Alert with a crown

Status: **decisions recorded below** (2026-12-01). It supersedes the open questions in [DESIGN.md](DESIGN.md), which stays as the record of what's built: the big map, the flow economy, staffed works, villages, day/night and the war table.

## Decisions (2026-12-01)

- **Workers keep building.** Building does not move to a sidebar; workers walk out to build, staff works, repair and capture.
- **Every playable faction is asymmetric.** There are **no traditional superweapons**: the Doom Comet, Waygate and Bloodrage Drum below are out as superweapons. Each faction instead gets signature units, defences, a hero, and its own relation to night and magic (Lanterns, Nightsight, Necromancy, Heralds, Storm Totems, Wardstones).
- **Map twists come first:** monster lairs and relics, treasure crates, ley storms, burnable bridges.
- **Pace: 20–35-minute games.**
- **Monsters guard what's worth taking** (2026-12-01): besides lairs, packs guard the contested villages, the far ley stones and the richest veins. A guarded village can't be claimed while its guards live.
- **A third faction, also asymmetric** (2026-12-01): the Thornwild, now built. See below.

## The third people: the Thornwild (built)

The Lionguard own the day and the Tuskborn own the night. The Thornwild own **the woods**. Internal faction id `wild`; lore and names are in [lore/THORNWILD.md](lore/THORNWILD.md). Playable from the menu against either AI, and the AI plays them.

**How it's built.** The three peoples share unit and building *keys*, so the tech tree, HUD and AI stay one system. A people's own stats, costs and rosters are overrides merged on top: `FACTION_UNITS`, `FACTION_BUILDINGS`, `unitDef(f, k)` and `buildingDef(f, k)` in `src/core/defs.ts`. Thornwild mechanics live in `src/core/Wild.ts`, their AI in `src/ai/WildAI.ts`, and their art in `src/pixel/wildUnits.ts` and `src/pixel/hero/wild.ts`.

| Key | Thornwild | Notes |
|---|---|---|
| worker | **Seedtender** | Plants a building and walks away (see below). |
| melee | **Briarkin** | Quicker than a halberdier (speed 1.55), and a little cheaper (425 gold). |
| ranged | **Thorn Archer** | Cheaper (350 gold), a little frailer. Becomes the **Glade Stalker** after ranger training. |
| cavalry | **Elk Rider** | Fast (2.3), armour 3. After **The Wild Hunt** they become **Wild Hunters** and can cast Entangle. |
| siege | **Stoneroot** | A walking stone-tree: 150 hp, armour 2, range 7, hits for 70. |
| caster | **Druid** | Spells: **Entangle**, then **Thicket** (spell2) and **Wild Growth** (spell3). |
| `warden` (new) | **Green Warden** | Hero, trained at the Elder Oak (tier 2). Only one at a time. Casts **Wake the Wood**. |
| `treant` (new) | **Woken Oak** | Summoned by the Warden: 190 hp, fights for 30 seconds, then sleeps again. |
| tower | **Briar Ward** | Built with its weapon (no upgrades). Its roots strike and hold a foe in place for 2.2 seconds. |
| `grove` (new) | **Grove** | Economy (see below). |
| `thicket` (new) | **Thicket** | A druid's thorn wall, 1×1 tiles, 90 hp each, withers after about 25 seconds. |

What each mechanic does in the code:

- **A living base.** A Seedtender pays, plants a seed and walks on. The site grows by itself at 0.8× the normal build speed in the open, rising to 1.6× with many trees within three tiles (`growthRate`). The art grows with it: a seed mound, then a half-grown shape, never a scaffold. Once grown, a Thornwild building left alone for six seconds heals 0.6% of its health a second.
- **Forest walkers.** Thornwild land units path through woods: a third pathfinder, `woodPath`, where a tree tile costs 1.5. Shared flow fields are keyed `wood`. In the trees they move at 70% speed and are **concealed**: enemies can't see, target or auto-acquire them. They are found by detectors, towers in sight range, or any enemy unit within 1.6 tiles. A walker who strikes is revealed for 3 seconds. Your own hidden units draw faintly.
- **Roots.** The Briar Ward and Entangle root land units (`rootedUntil`): rooted units can't move but can still fight. **Entangle** (70 mana) roots every foe in 1.8 tiles for 4 seconds and deals 10 damage. **Thicket** (80 mana) grows thorn tiles over open ground within about 1.8 tiles, bridges included, but never on a unit; it refunds its mana if there's no room. **Wild Growth** (110 mana) heals allies in the area 9 hp a second for 6 seconds.
- **Twilight.** At dusk and dawn (`game.phase`), Thornwild units move ×1.2 and see ×1.3. Full day and full night are neutral for them.
- **The Green Warden.** **Wake the Wood** (100 mana) wakes up to four trees within 4 tiles of the target point as Woken Oaks. With no trees in reach it refunds its mana.
- **Economy.** **Groves** (450 gold, 2×2) are planted within 5 tiles of a gold vein or mine works (2.5 gold/s), or of ley stones or a ley well (0.25 aether/s), whoever owns the site. They need no crew, and up to two groves can draw on one site. The Thornwild **never claim villages**. Their presence contests a capture, and standing alone at a village a foe holds sets it free (it goes back to neutral). They still raise mine works and ley wells.

**The AI** (`WildPlan`):
- Plants groves beside its own works and wells and beside free sites near home.
- Rallies new troops in a deep wood between home and the enemy.
- Gathers each wave in a forest short of its target, then strikes from it.
- Times waves to twilight: a wave that is ready close to dusk or dawn waits for it, and one that is three-quarters ready at twilight goes anyway.
- Raises the Green Warden early and has her wake trees in fights.
- Has druids entangle clumps (or cavalry and siege), mend hurt knots with Wild Growth, and grow thickets across a column closing on the hall.
- Frees foe-held villages instead of claiming neutral ones.

**Balance log** (AI vs AI, normal, 6 games per run, `?sim=6&d=normal&fa=<f>,<f>&max=50`; a run caps at 50 minutes and counts as a timeout):

| Step | Lionguard–Thornwild | Tuskborn–Thornwild |
|---|---|---|
| First pass: groves 3.5 gold, three a site, AI planting up to 14 | 0–6 | (not run) |
| Groves 2 gold, two a site, cost 450 | 4–2 | 4–2 |
| Warden needs the Elder Oak (her retraining starved the tier-up) | (not run) | 4–1, 1 timeout |
| **Now:** Briarkin and Elk Rider at base toughness, Warden 380 hp, groves 2.5 gold, AI waits 4 min to replace a fallen Warden | **2–0, 4 timeouts** | **3–2, 1 timeout** |

In the current Lionguard runs the Thornwild out-killed the Lionguard in three of the four timeouts (292–229, 280–229, 263–226), so the matchup reads as close, not one-sided. Six games is a small sample. Across every run, the side whose AI stays at tier 1 loses; that pattern is in the shared AI, not specific to the Thornwild. Many games also run past 45 minutes, against the 20–35 target.

**Still open:**
- Art is owned by the art session. Shipyard-line buildings still borrow Tuskborn art.
- The menu's key art shows only two peoples.
- No recorded Thornwild voice clips.
- Balance rests on small samples. Long games (timeouts at 50 minutes) hide the result of most Lionguard–Thornwild games.

## The Lionguard and the Tuskborn, made asymmetric (plan, 2026-11-30)

Until now the two shared every stat; only names and spells differed. The plan splits the clock three ways: **the Lionguard own the day, the Tuskborn own the night, the Thornwild own the twilight and the woods.** Same pattern as the Thornwild: overrides in `FACTION_UNITS`/`FACTION_BUILDINGS`, mechanics in `src/core/Lionguard.ts` and `src/core/Tuskborn.ts`, surgical hooks in `Game.ts`, `Unit.ts` and `Building.ts`. No superweapons.

### The Lionguard: a wall of steel that wins by day and builds better than anyone

Fewer, dearer, tougher soldiers behind stone.

- **Sun's Watch.** In full day, Lionguard units get +1 armour.
- **Lanterns.** At night they keep 85% of their sight (everyone else 60%), but they carry light: every foe sees a 1.5-tile circle around each Lionguard unit after dark. They can't sneak.
- **Engineering.** Only the Lionguard keep the tower line (Watchtower → Bow Tower / Bombard Tower). Stone Walls have 1.5× hp and Serfs repair 50% faster.
- **Wardstone** (new building, 2×2, needs a Barracks, 600 gold + 50 aether): a dome 5 tiles across in which allies take 40% less damage from missiles and spells. It drains 0.15 aether/s and goes dark when the treasury has none.
- **Herald** (new unit, Barracks, needs the Keep): foes' units and towers never auto-target it, because it looks like one of their own workers. Sent into a foe's building it is spent: from a seat it steals 15% of the owner's gold (at most 500); from a tower, it blinds it for 30 s; from anything else, it reveals the area for 30 s.
- **Hero: the Lion Knight** (Dame Isolde Varrow, from the hall once there's a Keep, one at a time): mounted, 420 hp, armour 6, speed 2.4; her blows cleave the units beside her target. **Breaching Charge**: plants powder on a building that bursts for 400 after 3 s.
- **Roster.** Halberdier 70 hp, armour 3, speed 1.35, 500 gold. Longbowman range 5, 425 gold. Knight 100 hp, armour 5, 700 gold. Mangonel range 9. Magus unchanged.

### The Tuskborn: a landslide with a drum in it, out of the dark

Cheap bodies, blood, and the night.

- **Nightsight.** No night sight penalty. At night a Tuskborn unit is seen by foes only within 3 tiles (towers and detectors see as usual), and is revealed for 3 s after it attacks. In full day they are half-blind: sight −1.
- **Blood given back.** A Tuskborn unit that lands a killing blow heals 20% of its health.
- **Necromancy.** Corpses lie for 40 s (a sim-side list). The Hexer's first spell becomes **Kesk's Loan** (replacing Hex Bolt): up to four corpses within 2.5 tiles, friend or foe, rise as **Borrowed Dead** (50 hp, 40 s).
- **Storm Totem** (replaces the Brazier Tower as the Lookout's second upgrade): chain lightning that strikes and arcs to up to three more foes within 2 tiles. Each strike costs 2 aether; with none it falls silent.
- **Palisade**: half the cost and build time of a Stone Wall, 0.6× hp.
- **Hero: the Old Tusk** (Grandmother Ruk Ninewinters, from the hall once there's a Tusk Hold, one at a time): 460 hp, armour 3, hits hard; sight 4 by day, +50% damage at night. **Blood Drum**: every ally within 4 tiles is bloodraged for 6 s.
- **Roster.** Marauder 65 hp, armour 1, 375 gold, trains 20% faster. Spearhurler 45 hp, range 3, hits harder, 325 gold. Tusk Rider 110 hp, armour 3, 575 gold. Skullflinger range 7, splash 1.6, 750 gold (850 elsewhere).

### Stages (each pushed, determinism-checked and balance-run)

1. Rosters and stats; Sun's Watch, Lanterns, Nightsight, blood given back.
2. Defences: Wardstone, Storm Totem, walls and Palisades.
3. Heroes: the Lion Knight and the Old Tusk.
4. Necromancy and the Herald.

Each stage teaches the AI in small marked additions in `AI.ts`. Art asks: Lion Knight, Old Tusk, Herald and Borrowed Dead (art-audit); Wardstone and Storm Totem (terrain-light); the dome, chain lightning, lantern glow and buttons (fx-hud).

## Six peoples (design, 2026-11-30)

The user: "no less than 6 factions". The three above split the clock (day, night, twilight). The three new peoples each own something else the map already has: **the ley storm**, **spent magic**, and **the lairs and the dead's pay**. Each is written so a fresh session can build it alone, on the Thornwild pattern: shared unit and building keys with overrides in `FACTION_UNITS`/`FACTION_BUILDINGS`, new keys only for what's truly new, mechanics in one module (`src/core/<Faction>.ts`), surgical hooks, an AI plan beside `WildAI.ts`, its own sprite files. Numbers are starting points, written before the pacing pass (as the other overrides are), and are for the balance sims to move.

### The matrix

| | Lionguard `crown` | Tuskborn `horn` | Thornwild `wild` | Wellwrought `well` | Rimebound `rime` | Free Companies `coin` |
|---|---|---|---|---|---|---|
| **Plays as** | Turtle, then a day push | Swarm and brawl | Ambush and guerrilla | Tech and magic: few elite machines | Attrition and area denial | Mobile raiders, mercenaries |
| **Owns** | The day | The night | Twilight and the woods | Ley storms | Spent magic (the Thinning) | Lairs, bounties, loot |
| **Base** | Stone; the best towers | Timber; cheap palisades | Planted, grows and heals | Must sit on a power grid | Must sit on rime it spreads | Packs into wagons and moves |
| **Economy twist** | (shared) | (shared) | Groves; no villages | Aether-heavy; supply from wells, no farms | No ley wells; aether from every spell cast and every death on rime | Gold for every kill; weaker mines and tax |
| **Army** | Few, armoured | Many, cheap, self-healing | Quick, hidden in trees | Very few, very tough, never self-heal | Slow, chill on hit, regenerate on rime | Fast, fragile, gain rank with kills |
| **Magic** | Learned (magi) | Given (blood, the dead) | Grown (roots) | Engineered (wards, siphons) | Taken (warmth, the open sky) | Bought (gold for healing, writs) |
| **Champion** | Lion Knight | Old Tusk | Green Warden | Councillor Ashlar | Hild Who Gave the Sun | Captain Nell Fourteen-Shares |
| **Signature** | Wardstone, Herald | Storm Totem, Borrowed Dead | Briar Ward, Woken Oak | Cistern Golem, Ley Lance | Wearer, Rime Spire | Outrider, Lairbreaker |
| **Weak to** | Night raids | Wardstones, daylight sight | Detection, open ground | Cutting the grid | Ley storms | A real fight at a bad time |

### The Wellwrought: few, costly stone machines on a ley power grid

**Fantasy.** The Wellwrights' own constructs, still keeping the wells six hundred years after their makers drank the Crown, led by the handful of Wellwrights who refused to drink.

**Lore hook.** When the last council drank the Crown (WORLD §7), a few apprentices refused. They are the **Undrunk**. They bound themselves into the ley stones to wait, and their **wrought** (stone-and-bronze constructs built to tend the wells) kept walking the empty Vale for six centuries, mending stones nobody used. The Swell woke the Undrunk. They want every well in the Vale sealed and drawn properly, which is the Chapel of Light's aim too, so the Lionguard hate them most. They think everyone else is a plumbing disaster.

**Mechanics** (`src/core/Well.ts`):
1. **The grid.** Wellwrought buildings other than the hall, mine works, ley wells and conduits must be placed within 6 tiles of a **powered node**. Nodes are halls, ley wells and **Conduits** (a new 1×1 building: 150 gold, 120 hp). A conduit is powered when it is within 8 tiles of another powered node, chaining back to a hall or a ley well. The grid is a flood fill, recomputed only when a node is built or dies, never per frame. An unpowered building pauses its production and research, and its weapon falls silent. Cutting a conduit line is how you beat them.
2. **Wrought, not born.** Combat units are constructs. They take supply from power, not food: there are **no farms**. Each hall gives 6 supply and each ley well 8. Wrought never heal on their own; Tenders repair them like buildings (a new repair-a-unit order). They leave no corpses for necromancy.
3. **Overcharge.** During a ley storm, Wellwrought units move and strike 25% harder, their towers never misfire, and their wells pay ×3 instead of ×2. Their champion can call the next storm early.

**Economy.** Units cost about half the usual gold plus a lot of aether. Ley wells pay +50% for them. They want many wells, which are also their grid, so every well is a target.

**Roster** (key: name, role):
- `worker` **Tender**: an apprentice in a leather apron. Builds, and repairs buildings and wrought (wrought at 2× speed).
- `melee` **Pier Guard**: a slow stone soldier. 140 hp, armour 6, speed 1.1, 350 gold + 40 aether. The line that doesn't move.
- `ranged` **Spout**: spits scalding ley-water that hits every foe in a 3-tile line. Range 4, slow.
- `cavalry` **Strider**: a long-legged bronze walker. Speed 2.2, hits air and ground, light armour; their only fast unit.
- `siege` **Ley Lance**: a beam engine with range 8. Its damage climbs from ×1 to ×3 over 4 s on one target and resets when it switches. It kills buildings and big units, and is poor against swarms.
- `caster` **Undrunk**: a living Wellwright sage. **Ward** (allies in 1.5 tiles absorb the next 60 damage), **Siphon** (spell2: drains 50 aether from each foe caster in 2 tiles into its own pool), **Undertow** (spell3: drags every foe in 2.5 tiles to the centre).
- `golem` (new) **Cistern Golem**: 600 hp, armour 8, slow, from the Golem Pit. A walking powered node: buildings within 6 tiles of it count as powered, and it refills nearby Undrunk's aether from its 200-aether store.
- `air` **Kite Engine**, `scout` **Sounding Kite**, `sapper` **Burst Cistern**: shared stats.
- Champion `councillor` (new) **Councillor Ashlar**, last of the Undrunk council, Blaze rank, ranged. Wrought within 5 tiles of her repair 3 hp/s. **Call the Storm**: the next ley storm begins in 20 s (announced to all as usual). Once per 8 minutes.

**Defences.** The **Spillgate** (`tower`): a 2×2 beam tower with range 8 that spends 1 aether a shot, and goes dark unpowered or dry. The **Coping Wall** (`wall`): stone wall that carries power, so a wall run counts as a conduit chain.

**Buildings.** Wellhouse → Undercroft → Council Seat (`hall`/`keep`/`castle`), Conduit (new), Cistern (`leywell`), Sluice Works (`mineworks`), Wrighting Floor (`barracks`), Mason's Lodge (`mill`), Bronze Kiln (`smith`), Strider Gantry (`stables`), Undrunk Cloister (`arcane`), Kite Loft (`aviary`), Golem Pit (`workshop`), Spillgate, Coping Wall. No `farm`, no `chapel`.

**Night.** Neutral. **Look.** Pale limestone and verdigris bronze, cyan aether in the seams. Square, arched and symmetrical; wrought are blocky with a glowing slot for a face. Faction colour verdigris `0x2f9c8f`, accent pale stone `0xd8d0b8`.

### The Rimebound: they freeze the map, bleed you slowly, and eat the magic you spend

**Fantasy.** A people who traded their warmth to the Cold to survive. They are patient, quiet and slow, and the ground freezes where they stand.

**Lore hook.** Above the Gnash's Cold Stair the sky-skin is thinnest (WORLD §6). In the third winter of a famine, the clans of the **White Stair** let a Mouth in. It kept them alive by taking the warmth whose loss would have killed them. They don't eat, sleep or hurry. The Tuskborn knew them as cousins, and now leave a coin for Kesk when they pass the Stair. The Rimebound want the Vale's aether *spent*: every spell thins the sky, and their Mouth is waiting.

**Mechanics** (`src/core/Rime.ts`):
1. **Rime.** Each Rimebound building spreads rime one tile every 2 s out to a radius (hall 7, Rime Spire 6, others 3). Rimebound buildings other than mine works may only be placed on rime. On rime, foes move ×0.75 and Rimebound units regenerate 1 hp/s. When its source dies, the rime melts back one tile every 2 s. It is a sim-side `Uint8Array` N×N grid updated at the spreading front only, never a full scan; the terrain painter draws it.
2. **Chill.** Rimebound attacks chill: up to 3 stacks, each −10% move and attack speed, lasting 4 s. A foe at three stacks standing on rime is **Frozen** for 2 s: it can't move or attack, and takes half damage.
3. **The Thinning** (economy). They can't build ley wells. Their aether comes from magic being spent: whenever **anyone** casts a spell, they gain 30% of its cost, and every unit that dies on rime gives them 3. A ley well under their rime is **iced** and pays no one.

**Map twist.** A ley storm is Thurl fighting the Cold, so storms hurt them. Rime stops spreading and melts one tile every 4 s, and Rimebound units off rime lose 1 hp/s. Foes should time their attacks to storms.

**Roster:**
- `worker` **Pale Hand**: builds, never hurries (speed −10%), can't staff wells.
- `melee` **Frostbitten**: slow (1.2), 85 hp, armour 2, 400 gold, chills.
- `ranged` **Rime Archer**: range 4; its arrows chill.
- `cavalry` **Barrow Hounds**: two hounds per training (45 hp each, speed 2.4), bites chill.
- `siege` **Cold Maw**: a crawling Unfired mouth that eats buildings. Melee, 25 damage a second to buildings, and heals by what it eats. Slow.
- `caster` **Whitesinger**: **Steal Warmth** (drains 30 hp from a foe and heals allies near the singer), **Whiteout** (spell2: a 3-tile cloud for 12 s; nobody inside sees out or is seen, and towers inside fall silent; per-side vision, sim-side), **Open the Sky** (spell3: for 6 s the sky splits over 2 tiles and everything inside takes 15 a second, except Rimebound, who heal).
- `wearer` (new) **Wearer**: an Unfired wearing a dead troll. 500 hp, armour 4, slow. Rime forms under it wherever it walks (radius 2), so they can build forward.
- `air` **Rime Wraith**, `scout` **White Crow**, `sapper` **Cold Seed**: shared stats.
- Champion `hild` (new) **Hild Who Gave the Sun**, Blaze rank. She is a walking rime source (radius 3). **Long Winter**: every foe within 3 tiles is Frozen for 3 s.

**Defences.** The **Rime Spire** (`tower`): spreads rime and fires a chilling bolt at range 6. The **Ice Wall** (`wall`): cheap and only buildable on rime; it loses hp in a storm.

**Buildings.** Barrow → Deep Barrow → Throne of Rime, Cairn (`farm`: the Mouth feeds them through it), Frost Pit (`mineworks`), Long Hall (`barracks`), Shard Cutter (`mill`), Cold Forge (`smith`), Hound Barrow (`stables`), Choir Stair (`arcane`), Wraith Roost (`aviary`), Maw Pit (`workshop`), Rime Spire, Ice Wall. No `leywell`, no `chapel`.

**Night.** Neutral (the dark is no colder than they are). **Look.** Bone-white and frost-violet, with black hollows where faces should be. Tall, thin and spiked; rime is a blue-white crust on the terrain. Faction colour pale violet `0x8f8ac8`, accent ice `0xe6f0f5`.

### The Free Companies: sellswords paid by the head

**Fantasy.** Lairbreaker companies chartered by Orm's tallymen: fast, greedy, never in one place, and better every fight they survive.

**Lore hook.** The lairbreakers (WORLD §8) came for the Swell's relics and essences. Each company is a joint venture with shares, a contract and a tallyman to count. Their contract is with Orm, which in the Vale means they work for themselves. They'll take the Crown if nobody else is holding it, and sell it back.

**Mechanics** (`src/core/Companies.ts`):
1. **Bounty.** Every foe they kill pays them 15% of its cost in gold. A monster pays 60, a razed lair 600 on top of its relic, and an enemy tribute wagon its full 400. Their own mine works and hall tax pay 30% less, so they must fight to eat.
2. **The camp moves.** Any of their buildings except mine works and wells can **Pack Up** (a new command) into a slow camp wagon (a land unit, speed 0.9) and **Unpack** anywhere legal, taking 10 s. It keeps its hp and pauses its queue. A packed hall still counts as alive. They build no stone walls.
3. **Shares** (veterancy). Their soldiers rank up with kills: Spark at 2 (+15% hp and damage), Ember at 5 (+30%, +1 armour), Brand at 10 (+50%, regenerates). Rank pips show over the unit. No other people ranks.

**Map twist.** Lairs and loot. When they raze a lair they **hire the brood**: trolls and wargs become trainable at their Muster Post for gold. Strongboxes pay them +50%.

**Roster:**
- `worker` **Camp Hand**: builds, repairs, packs and unpacks. Quick (1.6).
- `melee` **Sellsword**: cheap (350), 55 hp; ranks fast.
- `ranged` **Arbalest**: a heavy crossbow. Slow (cooldown 2.2), piercing 12, range 5, ignores 3 armour.
- `cavalry` **Outrider**: a horse archer who shoots on the move. Range 4, speed 2.5, 60 hp. The signature raider.
- `siege` **Powder Cart**: fast for siege (1.3), but must unlimber for 2 s before it fires. Range 8.
- `caster` **Tallyman**: **Appraise** (marks a foe for 15 s: it takes +25% damage and pays double bounty), **Pay the Wounded** (spell2: spends 150 gold to heal allies in 2 tiles by 50), **Writ of Seizure** (spell3: takes an enemy building under 30% hp that isn't a seat).
- `lairbreaker` (new) **Lairbreaker**: an elite hunter with 160 hp who does double damage to monsters, champions and summoned units. Trained at Spark rank.
- `troll`, `warg`: hireable after a lair falls.
- `air` **Hired Drake**, `scout` **Spyglass Balloon**, `sapper` **Petardier**: shared stats.
- Champion `captain` (new) **Captain Nell Fourteen-Shares**, Blaze rank, mounted. Units trained near her start at Spark. **Double Pay**: for 15 s, allies within 5 tiles attack 30% faster and earn double bounty.

**Defences.** The **Watch Wagon** (`tower`): an arrow tower that packs up like any building. **Caltrops**: Camp Hands scatter a 3×3 field (100 gold) that slows foes ×0.6 for 60 s.

**Buildings.** Company Camp → Fortified Camp → Counting House, Cook Tent (`farm`), Claim (`mineworks`), Ley Tap (`leywell`), Muster Post (`barracks`), Bolt Yard (`mill`), Armourer's Wagon (`smith`), Remount Lines (`stables`), Tallyhouse (`arcane`), Drake Pens (`aviary`), Powder Store (`workshop`), Watch Wagon. No `wall`.

**Night.** Neutral. **Look.** Ochre and patched motley, mismatched captured gear, coin sigils on the banners. Wagons, tents and pennants; everything looks as if it could be packed by sunset. Faction colour ochre `0xc8802a`, accent leather `0x6a4a2a`.

### Build order

0. **Plumbing first, in one small commit:** add `well`, `rime` and `coin` to `Faction`/`ALL_FACTIONS`, fill every `Record<Faction, …>` table (names from `NAMES.md`, shared stats), list them in the menu, and fall back to the shared AI. The builders then work in parallel without fighting over `defs.ts`.
1. **Free Companies:** reuses lairs, strongboxes, wagons and kills. Adds veterancy (gap #13) and pack-up.
2. **Wellwrought:** the power grid, which is also the design's ley-grid idea, proven on one people first.
3. **Rimebound:** the rime grid and its terrain overlay carry the most art and the most sim cost. It needs a perf check on the spreading front.

Each builder: its module, overrides in `defs.ts`, its own AI plan file, its own sprite files, per-side vision for anything that hides or reveals, a determinism case, and 24-game balance runs against all five others.

### Ultimates (design, 2026-11-30)

The user: "each faction should have one or two 'ultimate' units… they can work totally differently and use mechanics from diff games… almost like parodying different games." So each people's ultimate borrows, with affection, the signature trick of a different classic RTS, and **no two work alike**. They are units, or something a unit does: no superweapons. Each one has a counter you can see coming. One of each per side at a time. Every number here is a starting point for the sims.

| People | Ultimate | Borrowed from | The trick | The counter |
|---|---|---|---|---|
| Lionguard | The Colossus of Saint Oswy | Supreme Commander (Experimental) | Raised in the field over minutes; serfs assist | The scaffold is announced and fragile; too heavy for bridges |
| Lionguard | The Lion Knight | Red Alert (Tanya) | A commando who deletes infantry and plants charges | Fragile to arrows and towers; no healing |
| Tuskborn | The Great Tusker | C&C (Mammoth Tank) | Self-repairs, tramples infantry | Fire panics it into a stampede that tramples its own side |
| Thornwild | Old Rowan Walks | StarCraft II (Mothership) | A cloak field that makes a forest anywhere; recall | Detectors see through the field; Rowan himself never hides, and burns |
| Wellwrought | Councillor Ashlar, the Commander | Total Annihilation (Commander) | Starts on the field, builds fast, carries a D-gun | Kill her and the grid goes dark, but her death blast takes the killers with her |
| Rimebound | The Mouth's Hand | Age of Mythology (myth unit and favour) | Paid in a public meter fed by everyone's spells | It starves off rime, and ley storms burn it |
| Free Companies | Captain Nell Fourteen-Shares | Warcraft III (hero) | Levels up, picks skills, carries items | She drops her items when she falls, and anyone can pick them up |
| Free Companies | The Second Bridge Company | Company of Heroes (call-in) | A veteran company marches on from the map edge | Its entry point is announced to everyone 30 s ahead |

#### Lionguard: the Colossus of Saint Oswy (Supreme Commander)

A walking stone cathedral-tower with a Pyre saint's bones inside (LIONGUARD.md). Built **in the field**, not trained: a Serf lays its foundation stone (3×3, needs the Castle and the Chapel of Light, 3000 gold + 600 aether). It rises like a building at 180 s of one Serf's work; each extra Serf adds the same again (up to 8), so a big crew raises it in under a minute. Supreme Commander's assist-build is the whole point.
- **When done** it becomes a unit: 3000 hp, armour 10, speed 0.55. It garrisons up to 6 Longbowmen, who shoot from it at +1 range. Allies within 5 tiles heal 4 hp/s, and walls it walks into fall.
- **Counter.** The moment the stone is laid, every side hears the bells ("The Lionguard raise a Colossus") and sees the site on the minimap. The scaffold has 25% of its final hp until finished. Once walking it is **too heavy for bridges** (fords only), slow enough to kite, and its own fists can't hit fliers.

#### Lionguard: the Lion Knight (Red Alert)

As in "The Lionguard" above: Dame Isolde Varrow, a Tanya. She kills infantry in one or two blows (cleave), runs at 2.4, and plants a **Breaching Charge** (400 after 3 s) on any building. **Counter:** 420 hp, no regeneration and no healing but Sun's Mercy. Towers and massed arrows take her apart, and she's worth little against cavalry and siege.

#### Tuskborn: the Great Tusker (C&C Mammoth Tank)

Tarrag the Mammoth-Wife's war mammoth with a fortified howdah and a war drum (TUSKBORN.md). Trained at the Boar Pens with the Citadel; 2400 gold + 400 aether; 2 supply.
- 1800 hp, armour 6, speed 1.0. Two attacks: a tusk sweep (40, splash 1) and the howdah's spears (range 4, hits air).
- **Tramples**: it walks through infantry rather than around it. Each foot soldier it passes takes 30 and is shoved aside.
- **Mammoth self-repair:** below half health, after 5 s without being hit, it regenerates 8 hp/s up to half.
- **The drum:** allies within 5 tiles strike 15% harder.
- **Counter:** fire panics it. A hit from fire (Ashby's Fire, Firepots, Brazier and Bombard shot, drake breath) makes it **stampede** for 3 s in a direction drawn from `srand()`, trampling friend and foe alike. Burn it near its own army.

#### Thornwild: Old Rowan Walks (StarCraft II Mothership)

Old Rowan of the Low Brake (THORNWILD.md), the heartwood druid who speaks once a season, uproots, and his glade walks with him. Called at the Mother Tree; 2000 gold + 500 aether.
- 1600 hp, armour 5, speed 0.7. Root slams (30, splash 1.2).
- **Cloak field:** every Thornwild unit within 4 tiles of him counts as standing in the woods: concealed anywhere, with the same rules as the forest (found by detectors, towers, or a foe within 1.6 tiles; revealed 3 s after striking).
- **Recall** (once per 120 s): every Thornwild unit within 6 tiles of a target point sinks into the ground and rises around Rowan 3 s later.
- **Counter:** Rowan is never hidden, is the biggest thing on the field, and fire does double damage to him. A single Ornithopter or Skull Balloon over the field shows everything under it.

#### Wellwrought: Councillor Ashlar, the Commander (Total Annihilation)

The last Undrunk councillor does not wait to be trained: **she starts the game on the field** beside the Wellhouse, like a TA Commander.
- She builds anything a Tender can at 4× speed, repairs wrought at 3 hp/s, and fires a weak bolt (range 4).
- **The Sluice Lance** (TA's D-gun): a 2-tile-wide blast in a 5-tile line that deals 400 to every ground unit in it. It costs 60 aether and recharges in 20 s.
- 900 hp, armour 5, speed 1.2.
- **When she falls** she goes Pyre (WORLD §3). She bursts for 600 to everything within 5 tiles, friend and foe, and **every Wellwrought building is unpowered for 90 s** while the council's grid resets. She can be re-woken at the Council Seat after 4 minutes (1500 gold + 400 aether).
- **Counter:** killing her is the counter, with ranged units, from more than 5 tiles away.

#### Rimebound: the Mouth's Hand (Age of Mythology)

The Rimebound pay for their myth unit in **favour**, and their favour is the **Thinning**: a meter of 0–100, **shown to every player**, that fills by 1 for every 10 aether anyone spends on spells, and by 1 for every unit that dies on rime. At 100 the Speaker can call the Hand down over any Rime Spire. The meter empties, and the sky splits for 5 s first, so everyone sees where.
- A great pale hand reaching down through the sky-skin, which walks on its fingers. 1400 hp, armour 4, speed 0.9.
- Every 5 s it **takes** one foe within 1.5 tiles: anything with 150 hp or less is gone, and the Hand heals by what it ate. Bigger prey takes 80.
- **Counter:** it can only stand on rime. Off rime it loses 25 hp/s, so kill the spires and melt the rime under it. A ley storm (Thurl's fight with the Cold) burns it for 15 hp/s anywhere. And every spell you cast against it feeds the next one.

#### Free Companies: Captain Nell Fourteen-Shares (Warcraft III)

The only levelling champion in the game (the companies' soldiers rank; their captain levels). Hired at the Company Camp; 900 gold + 100 aether.
- **Levels 1–10** from kills within 6 tiles of her: each kill gives experience equal to its supply × 25, monsters ×2, champions ×5.
- **At each level she picks one of two skills** offered on the command card. Picked skills stack in rank, up to 3. Levels also add +8% hp and damage.
  - **Double Pay:** for 15 s, allies within 5 tiles attack 30% faster and earn double bounty.
  - **Dirty Fighting:** each of her blows makes its target miss its next attack.
  - **Ledger Mind:** units trained within 8 tiles of her start at Spark (Ember at rank 3).
  - **Mounted Charge:** she charges a target 6 tiles off and stuns it for 1.5 s.
  - **Hire Watch:** two Arbalests answer her whistle for 45 s.
  - **Last Contract** (level 10 only): for 10 s, nothing near her can drop below 1 hp.
- **Items:** she carries up to 3. The companies don't take relic boons like the other peoples. A relic or strongbox her company claims becomes an item in her bags (it waits in the Camp's strongroom while she's down): the Hoard Purse (+50% bounty), the Old Colours (allies within 5 tiles +15% damage), the Mending Stone (she heals 4 hp/s), the Troll's Collar (a hill troll follows her).
- **Counter:** when she falls her items drop on the ground, WC3 style, and **anyone can pick them up**, foes included. She comes back after 90 s at the Camp at her level, empty-handed.

#### Free Companies: the Second Bridge Company (Company of Heroes)

A **call-in**, not a building's queue. Once the Counting House stands, the Paymaster can call in the Second Bridge Company for 2400 gold, once every 6 minutes. Eight Brand-rank Sellswords and two Arbalests march on from the map edge nearest a point you choose.
- **Counter:** **the entry point is shown to every side 30 s ahead** ("Drums on the north road: a company is coming"). An ambush at the map edge wipes 2400 gold off the ledger.

**Who builds what.** This session builds the Lionguard's (the Colossus with stage 3, beside the Lion Knight) and the Tuskborn's (the Great Tusker). Each new people's builder builds its own after its base people lands. Shared needs land once, in the module that first needs them: a "seen by all" announcement (the Colossus, the Hand, the call-in), a fire tag on damage (the Tusker, Rowan), and items on a unit (Nell).

## Homages (design, 2026-11-30)

The user, after the ultimates: "we can do the parody for more than just these ultimate units". So affectionate parody of classic RTS games is a deliberate layer across the whole game.

**The hard rule:** parody the *mechanic and the feel*, never the text. No names, quotes, art or music from those games. Everything a player sees stays in Crown's voice (`docs/lore/STYLE.md`); the joke is in the design. The "Echoes" column below is for us, never for the UI.

### What each people already echoes, and what to add

| People | Echoes already | Add (owner) |
|---|---|---|
| Lionguard | Red Alert's Allies (spy, commando, gadgets), Age of Empires walls and towers | **Chapel Friar** (Age of Empires monk; asymmetry session): chants at one foe for 6 s and it changes sides. Damage breaks the chant; champions, ultimates and monsters can't be turned. Counter: anything fast; friars are 40 hp. |
| Tuskborn | Warcraft II's horde, Red Alert's Soviets (cheap mass, Tesla coil), Brood War swarm | **The Rout** (Total War morale; asymmetry session): a foe below 25% hp with three or more Tuskborn within 2 tiles breaks and flees home for 4 s, out of its owner's control. Units within 6 tiles of their own champion never rout. |
| Thornwild | Warcraft III's night elves (hidden in trees, buildings that heal) | **Eat a Tree** (Warcraft III ancients; asymmetry session, with Old Rowan): a Stoneroot eats an adjacent tree to heal 40%. The tree is gone for good, so feeding thins the woods they hide in. |
| Wellwrought | StarCraft II's pylons, Total Annihilation's commander | **The Drawer** (Command & Conquer harvester; Wellwrought builder): a slow construct that fills at ley stones and at the aether puddles a ley storm leaves behind, and walks it home to a Cistern. Their aether rides on it, so it's the thing to raid. |
| Rimebound | Zerg creep, They Are Billions attrition | **The Speaker's Slap** (Dungeon Keeper; Rimebound builder): the Speaker can slap one of their own units: +50% speed for 5 s at the cost of 5% of its hp. A command, with a cooldown per unit. |
| Free Companies | Company of Heroes and Red Alert 2 veterancy, Warcraft III heroes | **Squads** (Dawn of War and Kohan; Free Companies builder): Sellswords train as a squad of three that fights as one selection. A depleted squad refills for gold at any of their buildings or beside Nell. |

### The map and neutrals (owner: map, routed by the coordinator)

- **The Pedlar's Wagon** (Warcraft III's goblin merchant and tavern). A neutral wagon wanders between villages. Anyone beside it can buy a one-off scroll (sight over an area, a quick mend, a burst of speed) or hire a lairbreaker. Purchases are commands.
- **Wellwright ruins** (Red Alert 2 tech buildings). Neutral ruins that change hands by presence, like villages:
  - the **Pumphouse** (+0.4 aether/s);
  - the **Old Watchfire** (sight 14);
  - the **Mending House** (allies within 5 tiles heal 2 hp/s).
- **The Sunder's eel** (Dune's sandworm). Something big lives in the river. When more than 12 units stand in ford tiles at once, ripples show for 5 s, then it takes whoever is still in the water (up to 4). Ford in small groups, or quickly.
- **The sheep that had enough** (the Warcraft II easter egg). Selecting the same sheep 10 times in a few seconds sends a `pester` command; the sheep pops in a puff of wool and the notice reads "That sheep had had enough." It harms no one.
- **The Crown Well**, far future (Age of Empires' Wonder and Northgard's lore victory). Raise a well over the Crown at the river's heart and hold it for 10 minutes against a countdown everyone can see.

### Flavour (owner: each people's builder; codex and tooltips via fx-hud)

- **Acknowledgements when clicked too often**, in each people's own voice (STYLE.md), never quoting another game. A Serf: "My lord has a great many fingers." A Drudge: "Still here. Still a drudge." A Pale Hand: "…" (then, on the tenth click, "We are patient. You are not.").
- **Codex field notes** that wink at the trick without naming it. On the Colossus: "The engineers say a thing this size takes a season. The serfs say it takes as many serfs as you've got."
- **Tooltips that underplay**, as the house style already does. On the Great Tusker: "Mind the fire. It does."


> **Red Alert's pace and personality, Supreme Commander's scale, a dark medieval world where magic is industry.**

| Take from | What |
|---|---|
| **Red Alert** | Two factions that play nothing alike; signature units that define them (Tanya, Tesla coils, the Mammoth); superweapons with a public countdown; building from a sidebar; power that switches off your defences when it runs short; capturing and infiltrating; fast, aggressive games of 20–35 minutes. |
| **Supreme Commander** | Armies in the hundreds, the strategic zoom (our war table), experimentals that end turtles, engineers who assist and capture, the flow economy. |
| **Our own** | Dark fantasy: ley lines are the power grid, magic is the industry, night belongs to monsters. Every Red Alert idea gets a fantasy answer, never a reskin. |

## Pillars

1. **Two peoples, two ways to win.** Asymmetry over mirror balance: you should know which side you're facing within ten seconds of seeing them.
2. **Everything has a counter you can see coming.** Superweapons count down publicly, night is announced, a Waygate opening flares. Drama comes from the answer, not from surprise.
3. **Pressure from minute two.** Cheap raiders, villages and staffed works give you something worth hitting early, and the map's lanes make raids possible.
4. **Scale without micro.** Big armies come from cheap production and group orders (flow fields, the war table), not from clicking faster.

## The two peoples (Red Alert asymmetry)

### The Lionguard: faith, engineering, and the light

Allied in spirit: mobile, clever, fragile, and strongest by day.

- **Waygate** (superweapon, Chronosphere): open a gate anywhere you have vision and step an army through. 5-minute charge; the target area flares for the enemy 10 seconds before it opens.
- **Wardstones** (defence): aether-powered shield domes that stop missiles and spells. They go dark when the ley grid is short.
- **The Lion Knight** (hero, Tanya): one champion, fast, lethal to infantry, able to plant a charge that levels a building. Respawns at the castle.
- **Heralds** (spy): they look like enemy workers to the enemy. Walk one into a building to steal gold, reveal its production, or blind a tower.
- **Lanterns**: Lionguard units carry light. At night they keep 85% sight instead of 60%, but the enemy sees them from further away.
- **Experimental: the Colossus.** A walking stone cathedral that garrisons archers and heals everything nearby.

### The Tuskborn: blood, bone, and the night

Soviet in spirit: heavy, cheap, brutal, and strongest after dark.

- **Doom Comet** (superweapon, Nuke): calls a burning star onto any point. A 6-minute charge; the impact site is marked for both sides 15 seconds before it lands.
- **Storm Totem** (defence, Tesla coil): chain lightning that arcs between packed infantry and needs ley power. It's the iconic thing your army walks into.
- **Bloodrage Drum** (Iron Curtain): for 20 seconds, everything around the drum is unkillable and doubles its damage. 3-minute charge.
- **Necromancy**: Tuskborn hexers raise skeletons from any corpse, friend or foe, so the battlefield's dead become a resource. Corpses last 40 seconds.
- **Nightsight**: Tuskborn see normally at night, and their raids are harder to spot in the dark.
- **Experimental: the Great Tusker.** A war mammoth carrying a fortified howdah; it tramples infantry and topples walls.

### The ley grid: power, done as magic

- **Power from ley wells** (we have them): every building draws ley power. When demand exceeds supply, production slows and defences (Storm Totems, Wardstones, towers) go dark.
- **Raid targets**: a well becomes the thing you raid to open a base. Red Alert's classic power-plant snipe.

## Building: Red Alert's sidebar, inside a build radius

Today workers walk to sites and build them one by one. Red Alert builds from a **sidebar**: pick a structure, it builds while you play, then you place it within reach of your existing base.

| Option | What it means |
|---|---|
| **A. Sidebar (recommended)** | Structures queue at the castle and build there. When done, place them anywhere within 8 tiles of your buildings. Workers become engineers: they staff works, repair, capture enemy buildings and neutral sites, and raise forward camps that extend the build radius. |
| B. Keep workers | Workers keep walking out to build. More WC2, less Red Alert. |

The sidebar is what makes Red Alert feel fast, and it fits scale: less worker babysitting, more army.

## Map-wide twists (our own gimmicks)

- **Day and night** (built): night shortens sight. With Lanterns versus Nightsight, the clock becomes faction strategy: the Tuskborn raid at night, the Lionguard push by day.
- **Ley storms**: every so often a storm sweeps the map. Spells cost half and wells pay double, but towers misfire. It's announced a minute ahead.
- **Monster lairs**: neutral camps (trolls, wyverns) guard the richest veins and relics. Clearing one drops a relic: a one-off power such as a free Waygate, a scroll of fireballs, or a banner that adds a morale aura.
- **Bridges can be burned** (and rebuilt by engineers), so the river crossings become decisions.
- **Crates** (Red Alert): rare chests in the wilds hold gold, a free veteran unit, or map reveal.

## Pace and scale targets

- **First contact by minute 2–3** (scouts and raiders), the first real fight by 6–8, and games decided in 20–35 minutes.
- Cheap tier-I units in quantity, plus a small number of signature units per side.
- 200–400 soldiers at the peak, with the war table for command.

## What changes from today

| Keep | Change |
|---|---|
| Big map, river, lanes, day/night, war table, flow economy, staffed works, villages | Workers move from building to engineering (sidebar construction) |
| Pixel art, grim grade, HUD shell | Factions stop mirroring: separate rosters, defences and superweapons |
| AI framework and balance sim | The AI learns superweapons, power and night timing |
| Ley wells | They also power the base grid |

## Suggested order

1. **Sidebar construction and the ley power grid.** These change how the whole game feels.
2. **Signature defences and superweapons:** Storm Totem, Wardstones, Doom Comet, Waygate, Bloodrage Drum.
3. **Faction-specific rosters and night asymmetry:** Lanterns, Nightsight, Necromancy, Heralds, heroes.
4. **Map twists:** monster lairs and relics, ley storms, burnable bridges, crates.
5. **Experimentals.**
6. **Pacing pass:** cheaper tier-I units, earlier raids, a 20–35-minute target, with the sim measuring.
