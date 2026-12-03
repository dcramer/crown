# The Rimeswarm (`rime`)

Owner: the faction-homages session (the swarm), on the Rimebound builder's base. Status: **built as the Rimeswarm** (2026-12-01): larvae, Drains, Overlorns, morphs, burrow, the Lurcher and Spawn Larvae are in; see *As built, the swarm* below for what isn't yet. `src/core/defs.ts` holds the numbers; `src/core/Swarm.ts` the swarm's rules; `src/core/Rime.ts` the rime, chill and the Thinning.

> **They hatch, they freeze the map, and they eat the magic you spend.**

**Play style:** a swarm on creep. Everything hatches from a Maw's larvae, the frost spreads under them, and their economy is fed by everyone else's spells.

## The redesign: the Rimeswarm, a StarCraft homage (approved 2026-12-01, built)

The user approved one classic RTS per people (the design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). The Rimebound became **the Rimeswarm**, and their core is StarCraft's swarm: a player of it should feel at home inside a minute. The sections after *As built, the swarm* are the Rimebound's design and history; where they disagree with this section, this section wins.

**Core rules (as Crown rules)**
1. **Larvae.** Each Maw (the seat, at any tier) holds up to 3 larvae and grows one every 11 s. Every unit is chosen at a Maw: a larva becomes an icy cocoon for the unit's training time, then the unit. Rimelings hatch two to a larva. Tech buildings unlock units but train nothing. More production means more Maws, buildable anywhere on rime.
2. **Drains become buildings.** A Drain morphs into the building it's told to build and is spent. Buildings stand on rime (as today).
3. **Rime is creep** (built). It spreads from Maws, Shrunken Colonies and **Rime Tumours** (laid by Hild, cheap, hidden, each can lay one more). Foes on it move ×0.75.
4. **Overlorns.** No Cairns. Supply comes from each Maw (6) and from Overlorns (8): slow, unarmed floating sacs that scout. An Overlorn morphs into an **Oversneer**, a detector. Kill one and they lose its supply.
5. **Burrow, regeneration, morphs.** Burrow is researched: a burrowed unit is hidden until detected and can't act; only Lurchers fight burrowed. Every unit regenerates (0.5 hp/s anywhere, 2 on rime). Upgrades are morphs: Rimeling → Brineling (bursts on contact), Hydrolisk → Lurcher (burrowed lines of ice spines), Overlorn → Oversneer.

**Keeps:** rime, chill and Frozen, the Thinning economy and its rime trickle, Steal Warmth, Whiteout (now the Defroster's swarm cloud), Open the Sky, the Hand, Long Winter, the Slap.
**Drops:** Cairns, the Long Hall and its kin as producers, hounds in pairs (Rimelings take the pairs), the White Crow.

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Rimebound | **The Rimeswarm** | the swarm |
| Worker | Pale Hand | **Drain** | morphs into buildings |
| Melee | Frostbitten | **Rimeling** | two per larva |
| Ranged | Rime Archer | **Hydrolisk** | the spine-spitter |
| Cavalry | Barrow Hounds | **Lurcher** | burrowed spines (a lurcher is a hound) |
| Siege | Cold Maw | Cold Maw | |
| Caster | Whitesinger | **Defroster** | the defiler: swarm cloud, plague, consume |
| Big | Wearer | **Glacialisk** | the ultralisk |
| Air · scout | Rime Wraith · White Crow | **Mutelisk · Overlorn** | the glaive flier · the supply sac |
| Sapper | Cold Seed | **Brineling** | the baneling, morphed from a Rimeling |
| Seat and tiers | Barrow → Deep Barrow → Throne of Rime | **Hatchmaw → Lairmaw → Hivemaw** | hatchery, lair, hive |
| Barracks · archery · forge | Long Hall · Shard Cutter · Cold Forge | **Spawning Floe · Hydrolisk Den · Devolution Chamber** | |
| Stables · arcane · aviary | Hound Barrow · Choir Stair · Wraith Roost | **Lurcher Den · Defroster Mound · Mute Spire** | |
| Tower | Rime Spire | **Shrunken Colony** (it uproots and crawls) | the sunken colony |
| Champion | Hild Who Gave the Sun | **Hild, Queen of Shards**: lays tumours, Spawn Larvae (+3 at a Maw), Long Winter | the queen |
| Ultimate | The Mouth's Hand | **The Overmaw's Hand** (the Mouth is the Overmaw) | the overmind reaches through |

**Economy:** Frost Pits on veins (dry); aether from the Thinning (kept); supply from Maws and Overlorns.
**Counters:** hit before the second Maw; kill Overlorns; ley storms melt rime; detection beats burrow; fight off the rime.
**AI plan:** a second Maw by about 3:00 and a third by 8:00, never sit on full larvae; an Overlorn ahead of every 8 supply; Hild lays tumours toward the foe; Lurchers against infantry, Brinelings against clumps; burrow when losing on rime.
**Art:** larvae and an icy cocoon at the Maw; the Overlorn (a bone-white floating sac); a frost-hooded serpent Hydrolisk; low clawed Rimelings; the Mutelisk; the Glacialisk (the Wearer recut); a Drain-to-building cocoon; a burrow mound.

### As built, the swarm

- **Where it lives:** `src/core/Swarm.ts` (larvae and the Maw's parallel queue, Drains spent on buildings, cocoon morphs, burrow, the Lurcher's spines, Spawn Larvae, regeneration). Hooks: `Building` (`larvae`/`larvaT`, `finishOrder`, a Maw's queue and tier, a site that grows itself, a cancelled site's Drain), `Unit` (`burrowed`, `seer`, a Lurcher digging in before it strikes), `Game` (one Maw levies tolls; Rimelings two to a larva; Oversneers detect; burrowed units are found only by detectors), `Player` (Overlorn supply, `UnitDef.feeds`), `Rime` (a Maw may go down off the rime), two commands (`morph`, `burrow`), the HUD (a Maw's Hatch card, larvae on its panel, Morph and Burrow buttons). Data: `SWARM_HATCH`, `MORPHS`, `FACTION_UNIT_DESC` in defs.
- **Numbers** (balance, 2026-12-01): larvae 3 a Maw, one every 19 s, and a new Maw (the first too) starts with one (Spawn Larvae +3, to 6); Rimelings 550 a pair, 25 hp each, and their blows don't chill (the cold is in the spines and bolts); Overlorn 800 gold for 8 supply; regeneration 0.2 hp/s anywhere; every other price is the shared roster's. A side levies tolls once, from its best seat (main's rule since 2026-12-01), so extra Maws are factories, not income. An Ice Wall spares the Drain that shapes it. A fresh Overlorn floats off behind its Maw, away from the middle of the map, so it doesn't hide the hatchlings from the cursor.
- **What the balance runs taught:** the first pass (larvae every 11 s, Rimelings 450 a pair at 45 hp, Overlorns 300, every Maw taxed, regeneration 0.5) won every game against every people, mostly on the economy (three Drains at once on the first larvae, cheap supply, tolls from every Maw) and on Rimeling pairs (two bodies for one larva). Raising the swarm's prices was the wrong lever: the AI weighs armies by what they cost, so dearer hatchlings only made it set out too early with too little, and 3% swung a pairing from 10–0 to 0–10. Stats move it; prices only move the AI's judgement.
- **AI** (`src/ai/RimeAI.ts`, minimal hooks agreed with the AI-design session): a second Maw in the opening, and the first Rimelings hatch ahead of any Drain waiting for a larva (else the first soldier came at 3.7 minutes, past the gate's 3.5); `Plan.factory` builds Maws instead of barracks as income grows; `Plan.supply` hatches Overlorns; Maws are producers and are "free" once every cocoon is on a larva (`free` in `People.ts`); Hydrolisks at home morph into Lurchers, one Overlorn into an Oversneer; Hild spends spare aether on Spawn Larvae.
- **Tests and counters:** `tests/rime.test.ts` (larvae, cocoons side by side, Rimelings in pairs, a Drain spent and a cancelled site's Drain back, an Ice Wall sparing it, Overlorn supply, a Lurcher morph, burrow and detection, Spawn Larvae). Usage counters in `Swarm.ts` (`larvae.spent`, `drains.spent`, `overlorns.hatched`, `morphs.spun`, `burrow.dug`, `larvae.spawned`); over two 25-minute AI games against the Lionguard: 189–205 larvae, 12–17 Drains, 7–11 Overlorns, 15–17 morphs, 31–33 burrows, 0–22 Spawn Larvae.
- **Balance:** not tuned beyond keeping CI green (the user, 2026-12-02: no balancing until all six are rebuilt). The last matrix (Vale and Winterfold, 24 games a cell, before the AI's opening changed): Lionguard 11–7 and 7–8, Wellwrought 8–11 and 6–10, Companies 8–6 and 13–2, Thornwild 18–3 and 13–2, Tuskborn 19–0 and 13–4.
- **Also built (2026-12-02):** **Rime Tumours**: Hild's third spell (25 aether) lays a small, killable tumour (`tumour`, 80 hp) on her own rime that spreads rime 5 tiles; tumours don't keep a side alive. The **Mutelisk's** blow leaps on to two more foes within 2 tiles, a third as hard each leap. The **Defroster's Consume** eats one of its own Rimelings for 50 aether (its fourth spell, in the card's special slot). Counters `tumours.laid` and `rimelings.consumed`; the AI lays tumours toward the foe (2 and 12 in two 25-minute games) and eats Rimelings when it has a Defroster idle with room for the aether, though it seldom reaches the Hivemaw that Defrosters need.
- **The Shrunken Colony crawls** (2026-12-03): Uproot (K) pulls it up in 2 s into a crawler that carries its health and fights nothing; Root picks a spot, it crawls there, and it roots again in 8 s, on its own rime only. It is a fourth row in the Companies' movers table (`CRAWL` in `Companies.ts`), as the Night Elms' ancients and the Gnash's Yurt are. The AI uproots the nearest quiet Colony within 50 tiles when three or more foes come at a Maw with no Colony beside it, and roots it there (`colonies.crawled` in the gate).
- **Not built yet:** recorded voice.


## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/RIMEBOUND.md](../lore/RIMEBOUND.md).

- **Outer powers pressing on the world:** the Cold, the Unfired and the Mouths behind the sky-skin (never "astral"). The Rimebound are what happens when a people opens the door from the inside.
- **Power through a bargain with something greater:** they take no essences. Each rank is something more **given** to the Mouth: warm, frosted, rimed, hollowed, sunless, the Mouth's own. They are named for what they gave.
- **Things from outside wearing the world:** the Unfired put on what they find: a dead troll (the Wearer), a jaw (the Cold Maw).
- **Magic spent thins the world:** the Thinning is our version of power use having a cost to reality itself, and the Rimebound feed on it.
- **Gods at war with outer things:** Thurl's ley storms are his fight with the Cold, which is why storms burn them.
- **Dry humour in dark places:** "Your fire is very bright. Thank you."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **StarCraft's Zerg creep** (rime).
- **They Are Billions** attrition.
- **Age of Mythology's** myth units paid in favour (the Mouth's Hand).
- **Dungeon Keeper's** slap (the Speaker's Slap).

## Lore fit

Above the Gnash's Cold Stair the sky-skin is thinnest. Forty years ago, in the third winter of a famine, the **White Stair** (the Gnash's seventh clan) climbed to the top and let a Mouth in. It kept them alive by taking the warmth they would have died of losing. They don't eat, sleep or hurry; they are alive, not undead. Warmth hurts them now, which is why they build no ley wells: a well is a bonfire.

- **The Tuskborn** knew them as kin, and now leave a coin for Kesk at the foot of the Stair.
- **They want** the Vale's aether *spent*: every spell thins the sky, and their Mouth is waiting. The Mouth has promised that when it comes through it will give back everything they gave. They know it might be lying. They are waiting to see.
- **They hate** Thurl, the storm god who keeps the sky closed, and so they hate ley storms; and the Wellwrought, who would seal the wells and starve the Thinning.
- **The Cairn** is a stone the Mouth keeps its hold through, not a larder: they don't eat. Tooltips say it "keeps" four more, never "feeds".

## Core mechanics (`src/core/Rime.ts`)

1. **Rime.**
   - Each Rimebound building spreads rime one tile every 2 s out to a radius (hall 7, Rime Spire 6, others 3). Their buildings other than mine works may only be placed on rime.
   - On rime, foes move ×0.75 and Rimebound units regenerate 1 hp/s. When its source dies, the rime melts back one tile every 2 s.
   - It is a sim-side `Uint8Array` N×N grid updated only at the spreading front, never a full scan. The terrain painter draws it.
2. **Chill.** Their attacks chill: up to 3 stacks, each −10% move and attack speed, lasting 4 s. A foe at three stacks standing on rime is **Frozen** for 2 s: it can't move or attack, and takes half damage.
3. **The Thinning** (economy).
   - They can't build ley wells. Their aether comes from magic spent: whenever **anyone** casts a spell they gain 30% of its cost, and each unit that dies on rime gives 3.
   - A ley well under their rime is **iced**: it pays no one.

**Night:** neutral (the dark is no colder than they are). **Magic:** *taken* (warmth, the open sky). **Map twist:** ley storms hurt them. Rime stops spreading and melts one tile every 4 s, and their units off rime lose 1 hp/s.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Pale Hand | Builds; never hurries (speed −10%); can't staff wells. |
| `melee` | Frostbitten | Slow (1.2), 85 hp, armour 2, 400 gold; chills. |
| `ranged` | Rime Archer | Range 4; arrows chill. |
| `cavalry` | Barrow Hounds | Two hounds per training (45 hp each, speed 2.4); bites chill. |
| `siege` | Cold Maw | A crawling Unfired mouth. Melee, 25/s to buildings, and heals by what it eats. |
| `caster` | Whitesinger | **Steal Warmth** (drains 30 hp; heals allies near the singer), **Whiteout** (spell2: a 3-tile cloud for 12 s; nobody inside sees out or is seen, and towers inside fall silent; per-side vision, sim-side), **Open the Sky** (spell3: 15/s to everything in 2 tiles for 6 s; Rimebound inside heal instead). |
| `wearer` (new) | Wearer | An Unfired wearing a dead troll: 500 hp, armour 4, slow. Rime forms under it (radius 2), so they can build forward. |
| `air`, `scout`, `sapper` | Rime Wraith, White Crow, Cold Seed | Shared stats. |

**Buildings and defences.** Barrow → Deep Barrow → Throne of Rime; Cairn (`farm`: the Mouth keeps them through it); Frost Pit (`mineworks`); Long Hall (`barracks`); Shard Cutter (`mill`); Cold Forge (`smith`); Hound Barrow (`stables`); Choir Stair (`arcane`); Wraith Roost (`aviary`); Maw Pit (`workshop`). No `leywell`, no `chapel`.
- **Rime Spire** (`tower`): spreads rime and fires a chilling bolt at range 6.
- **Ice Wall** (`wall`): cheap and only buildable on rime; it loses hp in a storm.

## Champion: Hild Who Gave the Sun

Gold rank, a walking rime source (radius 3). **Long Winter:** every foe within 3 tiles is Frozen for 3 s.

## Ultimate: the Mouth's Hand (Age of Mythology)

Paid in **favour**, and their favour is the **Thinning**: a meter of 0–100, **shown to every player**.
- It fills by 1 for every 10 aether anyone spends on spells, and by 1 for every unit that dies on rime.
- At 100 the Speaker can call the Hand down over any Rime Spire. The meter empties, and the sky splits for 5 s first so everyone sees where.
- A great pale hand risen upright on its torn wrist, fingers spread, that closes into a fist to take. 1400 hp, armour 4, speed 0.9.
- Every 5 s it **takes** one foe within 1.5 tiles. Anything with 150 hp or less is gone and the Hand heals by it; bigger prey takes 80.
- **Counter:** it can only stand on rime; off rime it loses 25 hp/s. Ley storms burn it for 15 hp/s anywhere. And every spell you throw at it feeds the next one.

## Homage: the Speaker's Slap (Dungeon Keeper)

The Speaker can slap one of their own units: +50% speed for 5 s at the cost of 5% of its hp. It is a command, with a cooldown per unit.

## Counters and weaknesses

- **Ley storms:** time the attack to the storm.
- **Kill the spires** and the rime melts under them.
- **Don't cast:** every spell feeds them. Armies of plain steel do best.
- **Fast raiders** can pick off Pale Hands outside the rime.

## AI plan

Its own plan file beside `src/ai/WildAI.ts`:
- creep rime toward the foe with spires and Wearers;
- fight on rime and fall back to it;
- hide from ley storms;
- call the Hand onto the spire nearest the foe's army when favour reaches 100.

## Look and sound

- **Palette:** bone-white and frost-violet, with black hollows where faces should be. Faction colour pale violet `0x8f8ac8`, accent ice `0xe6f0f5`.
- **Silhouettes:** tall, thin and spiked; hooded figures with icicle crowns. Rime is a blue-white crust on the terrain.
- **Voice:** quiet and slow, never cruel on purpose ("We are patient." "It is warmer there."). Clicked too often, a Pale Hand says "…" and then, on the tenth click, "We are patient. You are not." Names keep what they had and say what they gave: Hild Who Gave the Sun, Ansa Who Gave Her Children's Names. The player is **the Speaker**.

## As built

Where it lives:
- **Mechanics:** `src/core/Rime.ts` (the grid, chill and Frozen, the Thinning and favour, storms, Whiteout, the spells, the Hand, the Slap). Tunables are in its `RIME` table.
- **Hooks:** `Game` (spawn, tick, state hash, deaths, placement, targeting, per-side vision, iced wells, hounds in pairs); `Unit` (chill and Frozen fields, speed, attack rate, `def.spells`); `Entity.damage`; `Building.updateTower`; `Combat.cast`; two commands (`callHand`, `slap`).
- **AI:** `src/ai/RimeAI.ts`, hooked into `AI.ts` the way `WildAI` is.
- **Art:** `src/pixel/rimeUnits.ts` and `src/pixel/hero/rime.ts`. The crust on the ground is `src/render/RimeOverlay.ts`, a plane over the terrain fed one texel per tile from the grid, so the terrain painter never repaints for rime.
- **Shared:** `src/core/announce.ts` (the "seen by all" announcement).

**The grid.** It's a per-tile cover count plus an owner. Each source grows or shrinks one ring of tiles per step, and a walker lays its disc down and leaves a 20 s thaw trail. Nothing scans the whole grid. Perf with 400 units fighting and two Rimebound bases of eight spires each spreading (headless, the dev box under heavy load): **1.2–1.7 ms a step on average**, against 1.7–2.0 ms for Lionguard vs Tuskborn with the same armies. `Rime.tick` itself costs **0.004–0.011 ms a step**.

**Whiteout in the sim.** Nobody picks a target across a cloud's edge, and towers inside fall silent. In lockstep, per-side vision from inside a cloud is clipped to it, and nobody outside sees in unless they have someone inside.

**Where it differs from the design above (balance, 2026-11-30):**
- **The Thinning has a trickle from the rime itself:** 0.001 aether a second per tile of their rime, on top of spells and deaths on rime. AI foes rarely cast, so spells alone paid about 100 aether in 20 minutes and no level-2 upgrade was ever bought. With the trickle, on seed 4242 at 20 minutes, they draw 1460 aether against the AI (the Lionguard 2780) and 2160 against a foe whose four magi cast whenever they can (the Lionguard 2020). A casting human doesn't run their economy away. Research stays on aether.
- **Tiers cost gold only:** Deep Barrow 2700 gold, Throne of Rime 4000 gold. The AI's 200-aether keep reserve froze its whole economy.
- **Whitesinger:** 900 gold + 60 aether.
- **A ley storm melts rime back to two rings around each standing source, not to nothing.** At one tile every 4 s, a raging storm melted a whole base in under half a minute, then burned everything at home, workers and 45-hp hounds included.
- **Off rime in a storm they lose 0.5 hp/s, and never below 10 hp.** At 1 hp/s the storm killed most of the roster outright.
- **Frostbitten speed 1.3** (1.2 in the design), still the slowest infantry.
- **The Wearer costs 900 gold** and no aether, and it marches with the waves to carry the rime under them.
- **The Cold Maw comes from the Maw Pit** (`workshop`), with the Wearer, so the Long Hall trains only Frostbitten, Rime Archers and Barrow Hounds. The Maw bites the living for a quarter of what it takes from walls.
- **Barrow Hounds:** 500 gold a pair, 1 supply each.
- **Rime Spire:** 750 gold, range 6, a 6/8 chilling bolt every 1.6 s.
- **Ice Wall:** 40 gold.
- **The Mouth's Hand's grasp is its blow,** every 5 s at melee reach (the design's 1.5 tiles is about one).
- **The Slap:** +50% speed for 5 s, 5% hp, every 20 s per unit.
- **The Rime Wraith** is its own figure (`src/pixel/flyers.ts` `wraith()`): a frost spirit with no mount, an icicle crown over a black hollow of a face, frost-violet sleeves for wings, a robe trailing to wisps.

**Balance log** (AI vs AI, normal, 24 games a matchup, `tools/balance.mjs --fa rime,<f> --max 50 --seed0 100`):

| Step | vs Lionguard | vs Tuskborn | vs Thornwild | vs Wellwrought | vs Companies |
|---|---|---|---|---|---|
| First pass (storms melt to nothing) | 0–23, 1 timeout | | | | |
| Storms melt to two rings; AI shelters at home | 0–23, 1 | 0–24, 0 | 1–19, 4 | 0–21, 3 | 0–22, 2 |
| (diagnosis: about 100 aether in 20 min, so no level-2 upgrades; the AI waited to match 90% of a foe it never out-produces, so it never attacked; storm burn killed half its losses) | | | | | |
| Research in gold, burn 0.5 hp/s to 10 hp, waves at 65% of the foe | 6–7, 11 | 6–11, 7 | | | |
| Research back on aether with the rime trickle; Wearers gold-only and in the waves; more Cold Maws | 12–8, 4 | 13–9, 2 | 13–4, 7 | 9–8, 7 | 5–7, 12 |
| (tried: trickle 0.0008 a tile; worse on both counts, so reverted) | 8–8, 8 | 8–14, 2 | 8–6, 10 | | |
| After the Companies AI learned to strike back (main 5904b1f) | | | | | 11–8, 5 |
| main's pacing push (shared wave bar 0.75), before retuning (7c5bed6) | 14–9, 1 | 9–14, 1 | 14–9, 1 | 6–15, 3 | 16–6, 2 |
| (tried: storms melt to three rings, no help; no waves into the night against the Tuskborn, 6–16) | | 8–16, 0 | | 6–13, 5 | 12–7, 5 |
| The Long Hall's mix reads the foe: archers against armour ≥4.5, hounds against ≥45% shooters (d8804bd) | 11–10, 3 | 9–15, 0 | | 8–11, 5 | |
| **Final, main ae062a9:** the counter web, with Hild, the Hand, the Wearer and the Cold Maw in Mail | **13–9, 2** | **12–8, 4** | **12–9, 3** | **9–12, 3** | **10–8, 6** |

Each cell is Rimebound–foe, then timeouts. On the final build every pairing is within 15–9 and timeouts stay at or under a quarter (the Companies at exactly 6 of 24). The Rimebound win 56 of 99 decided games. Earlier Companies timeouts came from their AI never launching a wave; it now strikes at 60% of the foe's army. With 24 games a set, a split swings by about 4 games between runs.

## Open questions

- ~~Will the rime overlay paint fast enough as it changes?~~ Settled: the crust is its own shader plane (`src/render/RimeOverlay.ts`), redrawn from the grid only when a tile freezes or thaws (a 256×256 byte copy). The terrain painter never repaints for it.
- Feeding on *everyone's* spells punishes casters across the table: does that crowd out the other peoples' magic too much in 3+ player games?
