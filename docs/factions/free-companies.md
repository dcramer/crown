# The Free Companies (`coin`)

Owner: the Free Companies builder session. Status: **playable, with both ultimates** (stage 2). Numbers live in `src/core/defs.ts` (`FACTION_UNITS.coin`, `FACTION_BUILDINGS.coin`) and `src/core/Companies.ts` (`BOUNTY`, `RANKS`, `PACK`, `SPELL`).

**Built so far** (stage 1): bounty, weaker mines and tax, shares with rank pips, Pack Up / Unpack (commands `pack` and `unpack`), hiring the brood, strongboxes +50%, the full roster's stats (Arbalest armour-piercing, Outrider shooting on the move, Powder Cart unlimbering), the Lairbreaker, the Tallyman's three spells, Caltrops, the Watch Wagon, Captain Nell, and the AI plan (`src/ai/CompaniesAI.ts`). Sprites are stand-ins from the Lionguard's kit. 

**Stage 2:** Captain Nell levels 1–10 from kills near her and picks one of two skills at each level (`skill` command; `src/core/Nell.ts`), carries up to three items (`src/core/items.ts`) and comes back to the camp 90 s after she falls; a company's strongboxes and relics become her items. The Second Bridge Company is called in from the Counting House (`callin` command): 2400 gold, once every 6 minutes, announced to every side 30 s ahead (`src/core/announce.ts`). **Not yet:** squads.

> **Sellswords paid by the head: fast, greedy, and gone before you arrive.**

**Play style:** mobile raiders and mercenaries. A base that packs into wagons, gold from every kill, and soldiers who get better with every fight they survive.

## The redesign: the Company of Zeroes, a Company of Heroes homage (approved 2026-12-01; built last)

The user approved one classic RTS per people (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). The Free Companies become **the Company of Zeroes**: lairbreakers call a day-hire a zero, which is what the ledger shows when he doesn't come back. Stage 1 of it is built (next section); where the older sections below still speak of mine works, tax or Caltrops, the next section wins.

**Core rules**
1. **Squads.** Pikeneers, Triflemen, Arbalest teams and Ribald Gun teams train as squads of 3–5 that move and fight as one selection. A squad near any camp building, or near Nell, buys back each man it lost for gold. A wiped squad is gone.
2. **Stakes.** No mine works or ley wells. A squad that stands 10 s at a gold vein, ley stone, village or ruin plants a stake (a flag). A stake pays only while it links home through a chain of their stakes, each within 24 tiles of the next; a cut-off stake pays nothing until relinked. Veins still run dry. A foe standing on a stake pulls the flag down.
3. **Cover and suppression.** A squad beside trees, a wall, a building or a **Pavise** (planted by Pikeneers) takes 40% less from range and shows a green shield. The Ribald Gun's volleys suppress infantry (half speed, half damage); kept up, they're **pinned** for 2 s.
4. **Retreat.** One button sends the squad home at +40% speed, taking half damage on the way, where it reinforces.
5. **Veterancy and Contracts.** Shares become three chevrons. At the Fortified Camp they sign one Contract for the game: **Lairbreaker** (hired brood, the Second Bridge Company), **Siege** (a Powder Battery barrage on a marked point, 10 s warning) or **Riders** (Outrider squads, a recon run). Call-ins cost **Renown**, earned by kills.

**Keeps:** Pack Up (a nod to the field HQ trucks); Captain Nell with her levels and items (now an officer, the Warcraft joke kept inside); bounty (smaller, and it feeds Renown); the Lairbreaker; the Tallyman.
**Drops:** Claims and Ley Taps (stakes replace them); the "weaker mines and tax" penalty; Caltrops (Pavises take their place).

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Free Companies | **The Company of Zeroes** | the company |
| Resources | gold · aether | **Manpower · Munitions** (their HUD's words) | |
| Worker | Camp Hand | **Pikeneer** | the pioneer squad |
| Melee | Sellsword | **Triflemen** (paid a trifle) | the rifle squad |
| Ranged | Arbalest | **Arbalest team → Ribald Gun team** | the machine-gun team |
| Seat | Company Camp | **HQ Camp** | the HQ |
| Points | Claim, Ley Tap | **Stakes** | the strategic points |
| Cover | Caltrops | **Pavise** | sandbags |
| Command points | — | **Renown** | |
| Doctrines | — | **Contracts** | |

**Economy:** staked veins, villages and ruins pay Manpower (gold, veins dry); staked ley stones pay Munitions (aether); a smaller bounty; supply from Cook Tents.
**Counters:** cut the stake chain at its narrowest link; splash kills squads (Skullflingers, the Spout, Starfell); hold the map to starve them; ambush the reinforcing camp and the call-in.
**AI plan:** stake outward in a chain and relink cut stakes first; pull foe flags with Outriders; retreat any squad under a third of its men and reinforce; sign the Contract by the foe (Siege against turtles, Riders against slow peoples, Lairbreaker otherwise).
**Art:** team-coloured stake flags, held sectors tinted on the minimap; squad formations and chevrons; the Pavise; the Ribald Gun (a multi-barrel cart) and a pinned pose; a retreat flag.

## As built, stage 1 (2026-12-02)

The rules live in `src/core/Company.ts` (numbers in `ZERO` and `CONTRACTS`), called from `Companies.ts` (bounty, shares, Pack Up, Nell), `Game.ts` (income, setup, hash) and `Entity.damage` (cover, suppression, Retreat). Placeholder art throughout (ART-TODO.md). Not balanced.

- **Squads.** A unit def's `squad` is its men: Pikeneers 3, Triflemen 4, Arbalest Team 3, Ribald Gun Team 3, Outriders 2. One order trains the whole squad for the listed price, and supply is per man. The first man steps out and his mates muster beside him (`Company.muster`). Clicking or box-selecting one man selects the squad (`Company.expand`). A short squad within 8 tiles of any camp building, or 6 of Nell, buys a man back every 3 s for his share of the price. A wiped squad is gone. Kills are shared across the squad, and every man wears its chevron (4, 10 and 20 kills).
- **Stakes.** There are no mine works or ley wells, and the old mine and tax penalty is gone. The company starts with a squad of Pikeneers and a stake on its home vein. Any squad that stands 10 s within 2 tiles of a vein, ley stones, a village or a ruin plants a stake.
  - A stake pays only while it links home: within 24 tiles of a camp building (Pavises aside) or of another linked stake.
  - Payouts: a vein 10 gold a second, drawn out of it; ley stones 1.2 aether; a village 4 gold; a ruin 3.
  - A foe who stands 5 s on a stake with none of ours there pulls it down.
  - The HQ still pays its toll.
- **Cover and suppression.**
  - A man next to trees or anything solid (a building, a wall, a Pavise) keeps 60% of a ranged blow.
  - Every Ribald Gun volley suppresses infantry for 3 s, which halves its pace and its blows. Six volleys in a row pin it for 2 s. Mounts, monsters and machines aren't infantry.
  - The **Pavise** fills the `wall` slot: 75 gold, 120 hp, built by Pikeneers.
- **Retreat** (the `retreat` command, Z): the squad runs home at 1.4× pace and takes half of every blow. It stops within 6 tiles of the HQ and refills there.
- **Contracts** (the `contract` command, at a Fortified Camp or Counting House): one a game.
  - **Lairbreaker:** the Second Bridge Company (two Triflemen squads and an Arbalest team at the third chevron) marches on from the nearest road 30 s after an announcement. 300 Renown, once every 5 minutes.
  - **Siege:** a Powder Battery barrage, twelve shells round the mark, 10 s after every side is warned. 150 Renown, once every 90 s.
  - **Riders:** two Outrider pairs ride out to the mark, and you see round it for 30 s. 100 Renown, once every 90 s.
  - The call-in is the `callin` command, from any HQ.
  - Renown is half the bounty of every kill. Bounty itself is smaller: an 8% share, 40 for a monster, 400 for a lair.
- **HUD.** The top bar reads Manpower, Munitions and Renown. The HQ shows the three "Sign the …" buttons (once a Fortified Camp stands), and afterwards the call-in. A company selection gets Retreat.
- **AI** (`src/ai/CompaniesAI.ts`):
  - **Stakes:** the first Triflemen squad stakes outward in a chain, with a second from the eighth minute. Sites that relink a cut stake come first, then veins, then the nearest. A site with monsters or three foes on it is skipped, and one not taken in 90 s is left for 3 minutes. Spare Pikeneers stake too, and otherwise hold the stake furthest out.
  - **Building:** Cook Tents and Watch Wagons go up toward the next site out of reach, to carry the chain on, and ahead of need, since squads eat three or four places at a time. Pavises go up at the rally, one plus one per tier.
  - **Retreat:** a squad down to a third of its men, far from home, retreats and refits for a minute.
  - **Contracts:** Siege against the Empire or behind three towers, Riders against the Council or the Rimeswarm, and Lairbreaker otherwise. The call-in goes on a push near home, or else on the nearest foe tower or seat (Siege) or the foe's base.
  - **Mix and usage:** Ribald Guns are in the mix. Usage counters (`Company.USE`) hold it to every mechanic.
- **Tests:** `tests/company.test.ts` (11).
- **Determinism:** the Company case in `src/determinism.ts` covers squads, a stake, Retreat, a Siege barrage and the rest.

**Not built yet:**
- The roster beyond the five squads. The Outrider, Powder Cart, Tallyman, Hired Drake, Petardier and Spyglass Balloon play as before.
- The Lairbreaker Contract's hired brood (only its call-in is built).
- Minimap sector tints.
- Every piece of art for the above (ART-TODO.md).

## As built, stage 2 (2026-12-02)

The rest of the roster, the brood, the minimap and the AI's spending. The numbers are in `ZERO` (`src/core/Company.ts`). Placeholder art throughout. Not balanced.

- **Outriders** (`cavalry`): they plant a stake and pull one down 2.5 times quicker than foot. The AI keeps one Outrider pair on the flags.
- **Powder Cart** (`siege`): the `barrage` command (B, and a cursor like attack). For 60 Munitions it sets up for 2 s, then lays 4 shells round a mark up to 14 tiles off. It reloads in 45 s. The barrage stops if the cart dies or moves. The AI shells the nearest foe building in reach, or else a knot of four foes.
- **Tallyman** (`caster`): a short squad within Nell's reach of a Tallyman buys its men back there, as at a camp.
- **Hired Drake** (`air`): its blows suppress infantry, like a Ribald Gun's volley.
- **Petardier** (`sapper`): it no longer explodes. At its target it sets a petard for 40 Munitions and runs home on Retreat. The petard goes off 4 s later with the Petardier's blow, 1.5 times as hard on buildings. With no Munitions it waits. The AI keeps one or two. They march with the army, each going for any foe building that comes within 14 tiles, and give up for two minutes on one they get no nearer to in 20 s.
- **Spyglass Balloon** (`scout`): an observation post. A linked stake with a balloon of its side within 6 tiles pays 1.5 times as much. The AI hangs one over the linked stake furthest out once three stakes link (two once six do).
- **Hold reinforcements** (the `hold` command; a toggle on any squad selection): no short squad buys a man back until the hold is let go. The AI holds while saving for its next tier or a Cook Tent.
- **Lairbreaker's brood:** signing the Lairbreaker Contract also hires a troll and two wargs, who march on with the Second Bridge Company.
- **Minimap** (`src/ui/stakeMap.ts`, view only): each stake's sector is a circle in team colour (grey when cut), with a small flag. You see your own and your allies' stakes, and a foe's where you can see it.
- **The AI's supply** (the 22-minute free-for-all sat capped 17% of the time):
  - The AI builds a Cook Tent, when it can afford one, once fewer than 8 places per producer are free (two squads each, since a push trains every producer's squad at once).
  - It saves for the tent ahead of squads once fewer than half that are free.
  - It rebuilds a razed tent first, and puts up a third tent at once when the cap is all but reached.
  - Tents go up 10 tiles behind the HQ, away from the foe. Watch Wagons still go forward to carry the chain.
  - No rules number changed. In the same run (`node tools/ai-report.mjs --scenario ffa --games 6 --max 22`), the Company is now capped 0% in every game.
- **The AI's aether:**
  - Munitions go as they come: barrages, petards, Outriders, Powder Carts and drakes. The AI keeps back only the next tier's aether.
  - Once more than 400 is banked, the mix leans to Outriders and carts.
  - The aviary is on the tech list, and drakes are saved for once it stands.
- **aetherLate** (`tools/ai-report.mjs`, `src/scenarios.ts`) is the aether banked after minute 8, next to goldLate. It is judged for every people with something to spend aether on, and the bar is 1500.
  - The Company stays under about 600.
  - When it was added, three other peoples went over it:
    - the Night Elms: 2171 in the 22-minute duel ("long"), and up to 1662 in the 22-minute free-for-all;
    - the Rimeswarm: up to 2815 in that free-for-all;
    - the Wellwrought: 1885 there.
  - Those are their plans' to fix. The Night Elms bank because their Whisps stay in the trees while gold runs short.
- **Usage counters:** stakes.ridden, barrages.fired, petards.lit, stakes.spotted, tally.reinforced (after 30 minutes), drakes.strafed and brood.hired.
  - drakes.strafed and brood.hired are measured but have no floor.
  - Drakes need a castle and an aviary, so the AI fields its first one only around minute 24, and in few games.
  - The brood comes only when Lairbreaker is the Contract the AI picks.
- **Tests:** `tests/company.test.ts` (19).
- **Determinism:** the Company case also lays a cart's barrage, sets a petard, strafes with a drake, and holds reinforcements and lets them go.

- **A vein run dry** brings its stake down, with one notice, and pays and counts nothing more. A dry vein can't be staked again.
- **Hash and fuzz:** the state hash covers each side's Contract and last call-in, and every pending call (its side, kind and mark). The commands fuzz test includes `retreat`, `contract`, `barrage` and `hold`.

**Not built yet:** the Riders Contract's recon is unchanged. There is no art for any of the above (ART-TODO.md).

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/FREE-COMPANIES.md](../lore/FREE-COMPANIES.md).

- **A chartered society of monster-hunters:** lairbreakers under Orm's charter, every kill witnessed and taxed by a tallyman. Ours are lairbreakers, never "adventurers".
- **Monster cores:** bounty is paid on **heartstones**, cut out before the body is cold.
- **Cheap essences and fast ranks:** **pennyweights** from lair-runts, swallowed at the muster (**signing on**). Ranks counted in shares: day-hire, half-share, full share, double share, captain's share. The cost: they stall early, and now and then one sours.
- **Pocket realms:** the best relics lie at the bottom of a lair's **fold**, and companies count heads at the mouth on the way out.
- **The coin of the awakened:** they are paid in gold and ley crystal both, and argue about the exchange rate.
- **Dry humour in dark places:** "That troll's worth sixty. Don't let it get away."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **Company of Heroes and Red Alert 2** veterancy.
- **Warcraft III's** levelling hero with items (Nell).
- **Company of Heroes** call-ins (the Second Bridge Company).
- **Dawn of War** squad reinforcement and **Kohan's** companies (squads).
- Nomad bases that pack and move.

## Lore fit

The lairbreakers came for the Swell's relics and essences. Each company is a joint venture with shares, a contract and a tallyman to count. Their contract is with Orm, which in the Vale means they work for themselves. They'll take the Crown if nobody else is holding it, and sell it back.

- **They hate** nobody in particular, and charge everybody extra.
- **They're wary of** the Rimebound, who carry no purses and freeze their loot solid; and of the Thornwild, because there's nothing to sell in a forest.
- **They like** the Tuskborn, who pay in goats, honestly, on time.
- **Orm's tallymen** come with them; every other people pays those tallymen too, and grumbles.

**Why only they rank in the field.** Lairbreakers are the one trade with a steady supply of essences: besides the rare ones, a broken lair gives up **pennyweights**, weak essences from the brood's runts that no kingdom bothers with. A sellsword who survives a couple of fights is handed one at the muster with a mug of ale (**signing on**). The cost: pennyweight bearers climb fast and stall early, few get past Silver, and pennyweights come from sour pools, so now and then one sours its bearer. Their rank names are in shares: day-hire, half-share, full share, double share, captain's share.

## Core mechanics (`src/core/Companies.ts`)

1. **Bounty.** Every foe they kill pays them 15% of its cost in gold. A monster pays 60, a razed lair 600 on top of its relic, and an enemy tribute wagon its full 400. Their own mine works and hall tax pay 30% less.
2. **The camp moves.** Any of their buildings except mine works and wells can **Pack Up** (a new command) into a slow camp wagon (a land unit, speed 0.9), and **Unpack** anywhere legal in 10 s. It keeps its hp and pauses its queue. A packed hall still counts as alive. They build no walls.
3. **Shares** (veterancy). Their soldiers rank up with kills: Iron at 2 (+15% hp and damage), Bronze at 5 (+30%, +1 armour), Silver at 10 (+50%, regenerates). Rank pips show over the unit. No other people ranks.

**Economy:** fight to eat. **Night:** neutral. **Magic:** *bought* (gold for healing, writs). **Map twist:** they own the lairs and the loot.
- When they raze a lair they **hire the brood**: trolls and wargs become trainable at their Muster Post for gold.
- Relics and strongboxes become **Nell's items** instead of the usual boons.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Camp Hand | Builds, repairs, packs and unpacks; quick (1.6); scatters **Caltrops** (a 3×3 field, 100 gold, slows foes ×0.6 for 60 s). |
| `melee` | Sellsword | Cheap (350), 55 hp, ranks fast; trains as a squad (homage). |
| `ranged` | Arbalest | A heavy crossbow: cooldown 2.2, piercing 12, range 5, ignores 3 armour. |
| `cavalry` | Outrider | A horse archer who shoots on the move: range 4, speed 2.5, 60 hp. The signature raider. |
| `siege` | Powder Cart | Fast for siege (1.3), but must unlimber for 2 s before it fires. Range 8. |
| `caster` | Tallyman | **Appraise** (marks a foe for 15 s: +25% damage taken, double bounty), **Pay the Wounded** (spell2: spends 150 gold to heal allies in 2 tiles by 50), **Writ of Seizure** (spell3: takes an enemy building under 30% hp that isn't a seat). |
| `lairbreaker` (new) | Lairbreaker | Elite hunter, 160 hp; double damage to monsters, champions and summoned units; trained at Iron. |
| `troll`, `warg` | Hill Troll, Warg | Hireable once a lair falls. |
| `air`, `scout`, `sapper` | Hired Drake, Spyglass Balloon, Petardier | Shared stats. |

**Buildings and defences.** Company Camp → Fortified Camp → Counting House; Cook Tent (`farm`); Claim (`mineworks`); Ley Tap (`leywell`); Muster Post (`barracks`); Bolt Yard (`mill`); Armourer's Wagon (`smith`); Remount Lines (`stables`); Tallyhouse (`arcane`); Drake Pens (`aviary`); Powder Store (`workshop`). No `wall`.
- **Watch Wagon** (`tower`): an arrow tower that packs up like any building.

## Champion and ultimate: Captain Nell Fourteen-Shares (Warcraft III)

The only levelling champion in the game: the companies' soldiers rank, and their captain levels. Hired at the Company Camp, 900 gold + 100 aether; mounted.
- **Levels 1–10** from kills within 6 tiles of her. Each kill is worth its supply × 25 experience; monsters ×2, champions ×5. Each level adds +8% hp and damage.
- **At each level she picks one of two skills** from the command card; a skill stacks up to rank 3:
  - **Double Pay:** for 15 s, allies within 5 tiles attack 30% faster and earn double bounty.
  - **Dirty Fighting:** each of her blows makes its target miss its next attack.
  - **Ledger Mind:** units trained within 8 tiles of her start at Iron (Bronze at rank 3).
  - **Mounted Charge:** she charges a target 6 tiles off and stuns it for 1.5 s.
  - **Hire Watch:** two Arbalests answer her whistle for 45 s.
  - **Last Contract** (level 10 only): for 10 s, nothing near her can drop below 1 hp.
- **Items:** up to 3. A relic or strongbox her company claims becomes an item; it waits in the Camp's strongroom while she's down.
  - **Hoard Purse:** +50% bounty.
  - **Old Colours:** allies within 5 tiles +15% damage.
  - **Mending Stone:** she heals 4 hp/s.
  - **Troll's Collar:** a hill troll follows her.
- **Counter:** when she falls her items drop on the ground and **anyone can pick them up**. She comes back after 90 s at the Camp, at her level, empty-handed.

## Ultimate: the Second Bridge Company (Company of Heroes)

A **call-in**. Once the Counting House stands, the Paymaster can call in the Second Bridge Company for 2400 gold, once every 6 minutes. Eight Silver-rank Sellswords and two Arbalests march on from the map edge nearest a chosen point.

**Counter:** the entry point is shown to every side 30 s ahead ("Drums on the north road: a company is coming").

## Homage: squads (Dawn of War, Kohan)

Sellswords train as a squad of three that fights as one selection. A depleted squad refills for gold at any of their buildings or beside Nell.

## Counters and weaknesses

- **Make them fight on your terms:** fragile units, and poor mines and tax. A stalled company goes broke.
- **Hunt the wagons:** a packed building is a slow, soft target.
- **Kill Nell where you can grab the loot.**
- **Ambush the call-in at the map edge.**

## AI plan

Its own plan file beside `src/ai/WildAI.ts`:
- raid wagons, outlying works and lairs with Outriders;
- clear lairs early for brood and items;
- pack up and move the camp toward the richest unclaimed veins;
- keep Nell near fights and pick skills by a fixed order;
- call in the Company against a foe's push.

## Look and sound

- **Palette:** ochre and patched motley, mismatched captured gear, coin sigils on the banners. Faction colour ochre `0xc8802a`, accent leather `0x6a4a2a`.
- **Silhouettes:** wagons, tents and pennants; everything looks as if it could be packed by sunset.
- **Voice:** banter in prices ("What's it pay?" "Half now, half after." "That's extra."). Names are a given name and a company nickname: Nell Fourteen-Shares, Tam Twice-Paid, Big Odo, Joss Ninepence. Companies are named for their first contract or their worst one: the Ledger Company, the Lame Ox, the Second Bridge. The player is the **Paymaster**, addressed "boss".

## Balance log

AI vs AI, normal, 24 games per set (`node tools/balance.mjs --games 24 --fa coin,<f> --max 50`, seeds 100–123); a game still going at 50 minutes counts as a timeout. The Companies' wins come first.

| Build | Tuskborn | Lionguard | Thornwild | Wellwrought | Rimebound |
|---|---|---|---|---|---|
| Stage 2, bounty 15% (c2cfad0) | 6–9, 9 timeouts | 7–6, 11 | 9–13, 2 | 6–8, 10 | 24–0 (their AI stalled; fixed in 02314c5) |
| Bounty 18% (8e122b8) | 8–10, 6 | 11–7, 6 | 9–10, 5 | 13–8, 3 | 11–2, 11 (after 02314c5) |
| The AI strikes at 60% of the foe's army and hunts lairs with six (601784e) | 9–11, 4 | (as above) | 8–9, 7 | (as above) | 13–8, 3 |
| After the balance session's pacing push (7c5bed6: base wave bar 0.75, beaten AIs yield) | 4–19, 1 | 5–17, 2 | 8–14, 2 | 11–12, 1 | 2–20, 2 |
| Mines and tax 15% less (from 30%) | 15–7, 2 | 18–5, 1 | 16–7, 1 | 18–5, 1 | 15–7, 2 |
| **Now:** mines and tax 22% less | **10–14, 0** | **12–12, 0** | **16–4, 4** (seeds 200–223: **15–8, 1**) | **14–8, 2** | **14–10, 0** |

After the pacing push the Companies starved: on 30% less mine and tax income they earned 31 gold a second to the Tuskborn's 48 for the first 18 minutes, and bounty can't pay for a fight that hasn't started. At 22% less they're even with the Lionguard, the Tuskborn, the Wellwrought and the Rimebound within the noise of 24 games, and ahead of the Thornwild (31–12 over 48 games). That last isn't the Companies' kit: on the same build the Lionguard beat the Thornwild 17–6, the same ~72%, and the Companies and the Lionguard are 12–12; instrumented games show the same bounty sources, kill shares and gold against the Thornwild as against the Lionguard. It's the Thornwild's to fix (told their session), and a Companies-side trim would unbalance the four even pairings. Games now end in 31–35 minutes on average, with few timeouts. (Earlier: the AI never attacked a bigger, slower army; it now fights outnumbered, at 60% of the foe's army.) Many games still run past 45 minutes, against the 20–35 target; that is the shared AI's pacing more than this people's.

## Open questions

- Is bounty plus weaker mines enough pressure, or does it make a losing company unrecoverable?
- ~~Pack-up: one entity or two?~~ Decided: two. Packing withers the building and spawns a `camp` wagon unit that carries its key, hp, queue and rally (`Companies.packed`); unpacking spawns the building unbuilt and sets it up over 10 s.
