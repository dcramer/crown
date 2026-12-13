# The Company of Zeroes (`coin`)

Owner: the Free Companies builder session. Status: **the Company of Heroes redesign is built** (stages 1 and 2, 2026-12-02). Every unit and rule plays in the sim. The art is placeholder (ART-TODO.md), and none of it is balanced yet.

The rules live in `src/core/Company.ts` (numbers in `ZERO` and `CONTRACTS`), called from:
- `Companies.ts`: bounty, chevrons, Pack Up and the spells;
- `Nell.ts`: Captain Nell;
- `Game.ts`: income, setup and the hash;
- `Entity.damage`: cover, suppression and Retreat;
- `Unit.strike`: pinned men don't fire, and Petardiers set petards.

Unit numbers are in `src/core/defs.ts` (`FACTION_UNITS.coin`). The AI is `src/ai/CompaniesAI.ts`, and the tests are `tests/company.test.ts`.

> **Sellswords paid by the head, fighting as squads, paid by the flags they hold.**

**Play style:** Company of Heroes. Squads trained and fought as one, and bought back man by man. Flags staked across the map pay only while they link home. Cover and suppression, Retreat, and a Contract whose call-ins are paid in Renown.

## The design (approved 2026-12-01)

The user approved one classic RTS per people (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). The Free Companies became **the Company of Zeroes**: lairbreakers call a day-hire a zero, which is what the ledger shows when he doesn't come back.

The user's later calls (2026-12-02):
- squads of up to five, as in CoH;
- a real pin;
- one veterancy ladder, of chevrons;
- cover for all Company infantry;
- a barrage credits its kills and spares villages and bridges;
- a packed HQ links nothing;
- the brood comes from the Lairbreaker Contract alone;
- staked ley floods in a storm;
- the Outrider borrows no Lionguard spell;
- the Triflemen are a handgun squad and the Pikeneers the melee squad.

The squad sizes follow CoH's logic:
- infantry come as squads;
- crewed weapons come as teams of two or three, which can be reinforced;
- mounted men come in pairs;
- vehicles, flyers and officers come alone.

**Gathering** (the user, 2026-12-07: each people gathers as its homage does, and the peoples differ): **stay at the resource.** Nobody gathers: stakes on veins and ley stones pay while they link home (Company of Heroes' strategic points).

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Free Companies | **The Company of Zeroes** | the company |
| Resources | gold · aether | **Manpower · Munitions** (their HUD's words) | |
| Worker | Camp Hand | **Pikeneers** | the pioneer squad |
| Melee slot | Sellsword | **Triflemen** (paid a trifle), now a handgun squad | the rifle squad |
| Ranged slot | Arbalest | **Arbalest Team**, and the **Ribald Gun Team** | the machine-gun team |
| Seat | Company Camp | **HQ Camp** | the HQ |
| Points | Claim, Ley Tap | **Stakes** | the strategic points |
| Walls | (none) | **Pavise** | sandbags |
| Command points | — | **Renown** | |
| Doctrines | — | **Contracts** | |

## The rules

- **Squads** (`Company.muster`):
  - A unit def's `squad` is its men. One order trains the whole squad for the listed price, and supply is per man.
  - The first man steps out and his mates muster beside him.
  - Clicking or box-selecting one man selects the squad (`Company.expand`).
  - A short squad buys a man back every 3 s, for his share of the price. It must be within 8 tiles of any camp building, or within 6 of Nell or a Tallyman.
  - The `hold` command (a toggle on any squad selection) holds all of the side's reinforcements until it is let go.
  - A wiped squad is gone.
- **Chevrons:** the one veterancy ladder (`RANKS` in `Companies.ts`).
  - The first chevron comes at 4 kills, the second at 10, the third at 20.
  - They give +10% health and blows; then +20% and 1 armour; then +35%, 1 armour and slow mending.
  - A squad's kills are the squad's, and every man wears its chevrons. A man alone counts his own.
  - The HUD and the field show stacked ochre chevrons. Nell's standing is above the ladder, shown as her gold coin.
  - Ledger Mind (one of Nell's skills) gives new soldiers a chevron, and the Lairbreaker is trained with one.
- **Stakes.** There are no mine works or ley wells. The company starts with a squad of Pikeneers and a stake on its home vein.
  - Any squad that stands 10 s within 2 tiles of a vein, ley stones, a village or a ruin plants a stake. Outriders do it 2.5 times quicker.
  - A stake pays only while it links home, within 24 tiles of a camp building or another linked stake. A Pavise doesn't link, and nor does a building packing up.
  - A vein pays 10.5 gold a second, drawn out of the vein (10 until balance round 9). Ley stones pay 1.2 aether, doubled in a raging ley storm like any ley. A village pays 4 gold, and a ruin 3.
  - A vein run dry brings its stake down, with one notice, and can't be staked again.
  - A foe who stands 5 s on a stake with none of ours there pulls it down (Outriders 2.5 times quicker).
  - A Spyglass Balloon within 6 tiles of a linked stake makes it an observation post, paying half as much again.
  - The HQ still pays its toll.
- **Cover:** any Company infantry next to trees or anything solid (a building, a wall, a Pavise, a Tithefields bank) or standing in an old crater keeps 60% of a ranged blow (the Bocage: `bocage.blows`, docs/MAP-HOMAGES.md). The **Pavise** fills the `wall` slot: 75 gold, built by Pikeneers.
- **Suppression and the pin:**
  - Every Ribald Gun volley, and every Hired Drake blow, suppresses infantry for 3 s: half pace, half a blow.
  - Six volleys running **pin** the man's whole squad. Pinned men lie flat and neither move nor fire until the volleys stop and the suppression lifts.
  - Retreat gets a pinned squad up and running.
  - Mounts, monsters, champions and engines aren't infantry.
- **Retreat** (the `retreat` command, Z): the squad runs home at 1.4× pace, taking half of every blow. It stops within 6 tiles of the HQ and refills there.
- **Bounty:** a kill pays 8% of the victim's price in gold, a monster 40, a lair 400, and a tribute wagon 400. Half of every bounty is also **Renown**.
- **Contracts** (the `contract` command, at the Fortified Camp or Counting House): one a game.
  - **Lairbreaker:** hires the brood, so Hill Trolls and Wargs train at the Muster Post. This Contract is the only way to hire them.
    - Its call-in is the **Second Bridge Company**: two Triflemen squads and an Arbalest Team at three chevrons, with a troll and two wargs.
    - They march on from the nearest map edge 30 s after every side hears the drums.
    - It costs 300 Renown, once every 5 minutes.
  - **Siege:** a Powder Battery lays twelve shells round the mark, 10 s after every side is warned. 150 Renown, once every 90 s.
    - **Only on a spot the company sees** (decided 2026-12-04): a unit, a building, a balloon or the Outriders' sweep must have it in sight (`Game.sightOn`, from sim state, the same on every machine). Laid blind across the map on a seat, two call-ins razed an Empire keep no Company man had come near (seed 104 on the Vale): a superweapon, which DESIGN-v2 rules out.
    - **A seat takes the shells a third as hard** (`ZERO.batterySeat`): a barrage softens an HQ for the men to take, and never razes one alone. Towers and every other building take them in full, so the Contract still breaks a turtle.
  - **Riders:** two Outrider pairs ride out to the mark, and you see round it for 30 s. 100 Renown, once every 90 s.
  - Every call-in is the `callin` command, from any HQ.
- **Barrages and petards:**
  - A Powder Cart's barrage credits its kills to the cart. The Powder Battery's kills pay the side their bounty and Renown.
  - No shell or petard hurts a village or a bridge.
  - **A petard is for buildings** (decided 2026-12-02; CoH's demolition charge, set on a building, not a satchel thrown at men). A Petardier picks only buildings, an order against a man is dropped, and nothing is spent (`Game.canHit`). A man would walk off the 4 s fuse: a probe paid 40 Munitions and ran home, and the petard hit nothing.
  - **Short of Munitions,** a Petardier stands at its mark and lights the moment 40 come in. Its panel reads "Waiting for 40 Munitions to light a petard", and the side hears "Not enough Munitions for the petard" at most once every 15 s. Before this it stood silent at its mark for good, as far as the player could tell.
- **Pack Up:** any building but a Pavise packs into a camp wagon (the `pack` and `unpack` commands). It keeps its health and its queue. A camp on the road, or one packing up, is no link for stakes.

## Roster

| Key | Name | Comes as | Price | Role |
|---|---|---|---|---|
| `worker` | Pikeneers | squad of 3 | 450 | The melee squad: builds, raises Pavises, stakes |
| `melee` | Triflemen | squad of 5 | 875 | Handguns (range 4.5): the line, and the usual stakers |
| `ranged` | Arbalest Team | team of 3 | 750 | Heavy crossbows that punch through armour |
| `ribald` | Ribald Gun Team | team of 3 | 650 | Suppresses and pins infantry |
| `cavalry` | Outriders | pair | 900 + 40 | Horse archers who shoot on the move, stake and pull flags fast; no spell |
| `siege` | Powder Cart | team of 2 | 750 + 60 | Unlimbers to fire. Its **Barrage** (B) lays 4 shells round a spot up to 14 tiles off, seen or not, after 2 s to set up: one barrage a team, 60 Munitions, every 45 s. It stops if the cart moves or dies |
| `caster` | Tallyman | alone | 900 + 150 | Appraise, Pay the Wounded, Writ of Seizure. A forward reinforcement point |
| `air` | Hired Drake | alone | 1800 + 250 | Strafes: its blows suppress infantry |
| `shearman` | Shearman | alone, 3 supply | 1300 + 100 | The tank (CoH's Sherman): an ox-drawn, plank-armoured war wagon with a swivel gun, from the Powder Store at the Fortified Camp. **The Company's men within 1.5 tiles of their own side's Shearman are in cover** (`ZERO.wagonCover`). An engine, so volleys don't pin it. Approved 2026-12-04 after the user's "go bolder"; numbers provisional, the name with parody-pass |
| `sapper` | Petardier | team of 2 | 825 | Each sets a petard on a building for 40 Munitions and runs home. It goes off 4 s later, half as hard again on buildings. Never on men |
| `scout` | Spyglass Balloon | alone | 550 | An observation post over a stake |
| `captain` | Captain Nell Fourteen-Shares | alone | 900 + 100 | The officer: levels, skills and items (below) |
| `lairbreaker` | Lairbreaker | alone | 850 + 50 | Elite monster hunter, trained with a chevron |
| `troll`, `warg` | Hill Troll, Warg | alone | 800, 350 | Hired with the Lairbreaker Contract |

**Buildings.** The HQ Camp upgrades to the Fortified Camp, then the Counting House. The rest:
- Cook Tent (`farm`, 6 supply);
- Muster Post (`barracks`);
- Bolt Yard (`mill`);
- Armourer's Wagon (`smith`);
- Remount Lines (`stables`);
- Tallyhouse (`arcane`);
- Drake Pens (`aviary`);
- Powder Store (`workshop`);
- Watch Wagon (`tower`);
- Pavise (`wall`).

The Company raises no Claims or Ley Taps.

## Captain Nell Fourteen-Shares (Warcraft III)

The only levelling champion in the game: the company's soldiers earn chevrons, and their captain levels. She is hired at the HQ once the Fortified Camp stands.
- **Levels 1–10** come from kills within 6 tiles of her. Each level adds 5% to her health and blows.
- **At each level she picks one of two skills.** Each stacks up to rank 3:
  - **Double Pay:** allies near her strike faster and earn double bounty for a while.
  - **Dirty Fighting:** her blows make their targets miss their next attack.
  - **Ledger Mind:** soldiers trained near her start with a chevron (two at rank 3).
  - **Mounted Charge:** she charges a target and stuns it.
  - **Hire Watch:** hired Arbalests answer her whistle for 45 s.
  - **Last Contract** (level 10 only): for 10 s, nothing near her can drop below 1 health.
- **Items:** up to three. A strongbox or relic her company claims becomes one of her items (`items.ts`).
- **When she falls,** her items drop for anyone to pick up. She comes back to the camp 90 s later, at her level, empty-handed.

## The HUD and the view

- **Top bar:** Manpower, Munitions and Renown.
- **The HQ:** the three "Sign the …" buttons once a Fortified Camp stands, and after that the call-in.
- **A squad selection:** Retreat, Hold reinforcements, and the cart team's Barrage.
- **The minimap** (`src/ui/stakeMap.ts`, view only) shows each stake's sector in team colour (grey when cut) and a small flag: yours and your allies', and a foe's where you can see it.

## The AI (`src/ai/CompaniesAI.ts`)

- **Stakes:**
  - The first Triflemen squad stakes outward in a chain, with a second from the eighth minute, and one Outrider pair rides the flags.
  - Sites that relink a cut stake come first, then veins, then the nearest. A guarded site is skipped.
  - Spare Pikeneers stake too, and otherwise hold the stake furthest out.
- **Supply:**
  - A Cook Tent goes up when affordable once fewer than 8 places per producer are free. The AI saves for one ahead of squads once fewer than half that are free.
  - A razed tent is rebuilt first. Tents go up behind the HQ.
  - Watch Wagons go forward to carry the chain.
- **Retreat:** a squad down to a third of its men, far from home, retreats and refits.
- **Tech order:** the Armourer, then the Powder Store and the Tallyhouse, then the Stables and more Muster Posts. Built later, the Petardiers and the Tallyman came too late to be used (`petards.lit` and `tally.reinforced` under their floors in the gate, 2026-12-02); now 1.5 and 4.5.
- **Munitions** are spent as they come: barrages, petards, Outriders, carts and drakes. The AI keeps back only the next tier's aether.
- **The roster:**
  - Carts shell the nearest foe building in reach, or else a knot of foes.
  - Petardier teams march with the army and go for a foe building that comes within 14 tiles, or, on a push, any foe building the side has seen within 30.
  - A balloon hangs over the furthest linked stake.
  - Reinforcements are held while it saves for a tier or a tent.
- **Contracts:** Siege against the Empire or behind three towers, Riders against the Council or the Rimeswarm, and Lairbreaker otherwise.
  - The Powder Battery's mark is a push on the camp, or else the nearest foe building the company sees, towers and seats first. With nothing seen, the Renown waits.
- **Usage counters** (`Company.USE`, plus `nell.fielded` in `Companies.ts`) hold it to every mechanic.
  - drakes.strafed (floor 0.1) and tally.reinforced (floor 1) are judged only in games of 20 minutes or more: drakes and the Tallyman come late (the first drake at 16–20 minutes in `long`), and the Company usually wins those games before 30 minutes, so a 30-minute bar judged nothing. Once a drake is out, the AI sends it at the nearest foe foot within 40 tiles.
  - bridge.called (floor 0.3) and brood.hired (floor 0.5, three a call-in) count only when Lairbreaker is the Contract, which is about half the matchups.
  - cover.blows (floor 3) checks that cover works and that the AI's fights reach it, not how often: the count follows how much ranged fire the foe brings, from about 9 to 80 a game. An AI that steps its squads into cover before firing was tried and measured. It covered no larger share of the blows (23–48% with it, 32–42% without), and the first version slowed the AI's pushes, so it is not built.

## Measures

- **aetherLate** (`tools/ai-report.mjs`, `src/scenarios.ts`) is the aether banked after minute 8, judged for every people with something to spend aether on. The bar is 1500.
  - The Company stays under about 600.
  - The Night Elms (up to 2171), the Rimeswarm (2815) and the Wellwrought (2230) have gone over it in 22-minute games. Those are their plans' to fix.
- **Supply-capped:** in the 22-minute free-for-all (`node tools/ai-report.mjs --scenario ffa --games 6 --max 22`) the Company is capped 0% of the time. Before the tent fix it was up to 17%, with no rules number changed.

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/FREE-COMPANIES.md](../lore/FREE-COMPANIES.md).

- **A chartered society of monster-hunters:** lairbreakers under Orm's charter, every kill witnessed and taxed by a tallyman. Ours are lairbreakers, never "adventurers".
- **Monster cores:** bounty is paid on **heartstones**, cut out before the body is cold.
- **Cheap essences:** **pennyweights** from lair-runts, swallowed at the muster (**signing on**), are what a chevron stands for. The cost: they stall early, and now and then one sours.
- **The coin of the awakened:** they are paid in gold and ley crystal both, and argue about the exchange rate.
- **Dry humour in dark places:** "That troll's worth sixty. Don't let it get away."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **Company of Heroes:**
  - squads and reinforcement;
  - strategic points (stakes);
  - cover, suppression and the pin;
  - Retreat;
  - doctrines and call-ins (Contracts, the Second Bridge Company);
  - chevrons;
  - the roster's nods (below).
- **Warcraft III's** levelling hero with items (Nell).
- Nomad bases that pack and move.

The roster's nods:
- the Outriders are the recon jeep;
- the Powder Cart is the mortar team;
- the Tallyman is the medic and the half-track;
- the Hired Drake is the strafing run;
- the Petardier is the demolition charge;
- the Shearman is the Sherman, and the cover a tank gives the men behind it;
- the Spyglass Balloon is the observation post.

## Lore fit

The lairbreakers came for the Swell's relics and essences. Each company is a joint venture with a contract and a tallyman to count. Their contract is with Orm, which in the Vale means they work for themselves. They'll take the Crown if nobody else is holding it, and sell it back.

- **They hate** nobody in particular, and charge everybody extra.
- **They're wary of** the Rimebound, who carry no purses and freeze their loot solid; and of the Thornwild, because there's nothing to sell in a forest.
- **They like** the Tuskborn, who pay in goats, honestly, on time.
- **Orm's tallymen** come with them; every other people pays those tallymen too, and grumbles.

## Counters and weaknesses

- **Cut the stake chain at its narrowest link.**
- **Splash kills squads:** Skullflingers, the Lobber, Starfell.
- **Hold the map to starve them.**
- **Hunt the wagons:** a packed building is a slow, soft target.
- **Kill Nell where you can grab the loot.**
- **Ambush the call-in** at the map edge: every side hears it coming.

## Look and sound

- **Palette:** ochre and patched motley, mismatched captured gear, coin sigils on the banners. Faction colour ochre `0xc8802a`, accent leather `0x6a4a2a`.
- **Silhouettes:** wagons, tents and pennants; everything looks as if it could be packed by sunset.
- **The Tallyman** carries no weapon: a ledger, a quill, a purse, and the writ he raises when he casts.
- **His old pennant staff is dropped** (decided 2026-12-03, round 12): don't restore it from the code's history.
- **The Petardier** carries his petard, a bronze bell with a lit fuse, in both arms in front of him.
- **Voice:** banter in prices ("What's it pay?" "Half now, half after." "That's extra."). Names are a given name and a company nickname: Nell Fourteen-Shares, Tam Twice-Paid, Big Odo, Joss Ninepence. Companies are named for their first contract or their worst one: the Ledger Company, the Lame Ox, the Second Bridge. The player is the **Paymaster**, addressed "boss".

## Balance log

Not balanced since the redesign. The log below is the old Free Companies (bounty, mine works and tax, shares), kept for its history.

AI vs AI, normal, 24 games per set (`node tools/balance.mjs --games 24 --fa coin,<f> --max 50`, seeds 100–123); a game still going at 50 minutes counts as a timeout. The Companies' wins come first.

| Build | Tuskborn | Lionguard | Thornwild | Wellwrought | Rimebound |
|---|---|---|---|---|---|
| Stage 2, bounty 15% (c2cfad0) | 6–9, 9 timeouts | 7–6, 11 | 9–13, 2 | 6–8, 10 | 24–0 (their AI stalled; fixed in 02314c5) |
| Bounty 18% (8e122b8) | 8–10, 6 | 11–7, 6 | 9–10, 5 | 13–8, 3 | 11–2, 11 (after 02314c5) |
| The AI strikes at 60% of the foe's army and hunts lairs with six (601784e) | 9–11, 4 | (as above) | 8–9, 7 | (as above) | 13–8, 3 |
| After the balance session's pacing push (7c5bed6) | 4–19, 1 | 5–17, 2 | 8–14, 2 | 11–12, 1 | 2–20, 2 |
| Mines and tax 15% less (from 30%) | 15–7, 2 | 18–5, 1 | 16–7, 1 | 18–5, 1 | 15–7, 2 |
| Mines and tax 22% less (the last before the redesign) | 10–14, 0 | 12–12, 0 | 16–4, 4 | 14–8, 2 | 14–10, 0 |

## Open questions

- Does a stake economy with no works give the company enough income early, before the chain reaches a second vein?
- The Riders Contract's recon is a plain sight circle. Should the Outriders' sweep mark what it sees on the minimap?
