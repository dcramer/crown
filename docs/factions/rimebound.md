# The Rimeswarm (`rime`)

Owner: the faction-homages session (the swarm, on the Rimebound builder's base). Status: **built** (2026-12-02), the StarCraft homage, with the decisions of 2026-12-02 (6, 15, 20) in. Numbers live in `src/core/defs.ts`, the swarm's rules in `src/core/Swarm.ts`, the rime, chill and the Thinning in `src/core/Rime.ts`; this file holds the intent and says what is built.

> **They hatch, they spread the frost, and they eat the magic you spend.**

**Play style:** a swarm on creep. Everything hatches from a Maw's larvae, the rime spreads under it, and the economy is fed by everyone else's spells.

## The Rimeswarm, as built

The Rimebound became **the Rimeswarm** in the redesign of 2026-12-01 (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). A StarCraft player should feel at home inside a minute.

1. **Larvae.** Each Maw (the seat, at any tier) holds up to 3 larvae and grows one every 19 s; a new Maw starts with one. Every unit is chosen at a Maw: a larva becomes an icy cocoon for the unit's training time, then the unit, and a Maw's cocoons hatch side by side (eight in its queue). Rimelings hatch two to a larva. Tech buildings unlock units but train nothing. More production means more Maws.
2. **Drains become buildings.** A Drain morphs into the building it's told to build and is spent (an Ice Wall spares it; a cancelled site gives it back).
3. **Rime is creep.** Only Maws (7 tiles), Shrunken Colonies (6) and Rime Tumours (5) spread it, one tile every 2 s (decision 15). Their buildings other than a Maw stand only on their own rime. Foes on it move ×0.75. When its source dies the rime melts back.
4. **Supply** comes from each Maw (6) and from Overlorns (8): slow, unarmed floating sacs that scout. Kill one and they lose its supply. A Rimeling pair takes both its supplies and can't hatch over the cap (decision 6). No Cairns.
5. **Regeneration.** Every unit mends 0.5 hp a second anywhere and 2 on its own rime; the Overmaw's Hand mends only on rime (decision 15).
6. **Morphs.** A Rimeling becomes a Brineling (bursts on contact), a Hydrolisk a Lurcher (strikes only burrowed, a line of ice spines), an Overlorn an Oversneer (a detector).
7. **Burrow** (researched at the Lairmaw). A burrowed unit is hidden from all but detectors and can't move or strike; only Lurchers fight burrowed. A Lurcher is seen for 2 s after each strike (decision 15).
8. **The Thinning.** They build no ley wells. Their aether comes from magic spent: 30% of every spell anyone casts (never a failed, refunded one), 3 for each unit that dies on their rime, and a trickle of 0.001 a second for each tile of their rime. A ley well under their rime is iced and pays no one.
9. **Chill.** Their spines and bolts chill: up to 3 stacks, each −10% move and attack speed, for 4 s. A foe at three stacks on rime is **Frozen** for 2 s: it can't move or attack, and takes half damage. (Rimelings' blows don't chill.)
10. **Ley storms hurt them.** Rime stops spreading and melts back to two rings around each source; units off rime lose 0.5 hp a second down to 10; Ice Walls weep.

**Gathering** (the user, 2026-12-07: each people gathers as its homage does, and the peoples differ): **carry.** Drains mine at a vein and stream each load to the nearest Maw (StarCraft's drones to the hatchery); a new Maw by a vein is how the swarm expands. There is no Frost Pit and no camp: the Maw is the only drop (`CARRY.rime` in `src/core/Carry.ts`: a load of 12, dug at 16 a second, five Drains to a vein, walking through each other while they carry; a Maw serves the veins within 9 tiles of its edge, and a full vein yields about 29 a second, the economy the swarm had with the Frost Pit, within 5% at minutes 3, 6 and 12). The first Maw stands in its home vein's ring (`seatStart`: the map's start is 12.5 tiles from the vein, too far for a short load) and its four Drains mine from the first second. A Maw costs 1,100 gold (a seat elsewhere is 1,600). Income per Drain at real minutes 3, 6 and 12 against the Empire: 489, 668 and 731 gold a minute (the Frost Pit's: 568, 569 and 626), with 8.9, 10.9 and 13.7 Drains (8.0, 11.4 and 15.6).

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Rimebound | **The Rimeswarm** | the swarm |
| Worker | Pale Hand | **Drain** | morphs into buildings |
| Melee | Frostbitten | **Rimeling** | two per larva |
| Ranged | Rime Archer | **Hydrolisk** | the spine-spitter |
| Cavalry | Barrow Hounds | **Lurcher** | burrowed spines (a lurcher is a hound) |
| Siege | Cold Maw | Cold Maw | |
| Caster | Whitesinger | **Defroster** | the defiler |
| Big | Wearer | **Glacialisk** | the ultralisk |
| Air · scout | Rime Wraith · White Crow | **Mutelisk · Overlorn** | the glaive flier · the supply sac |
| Sapper | Cold Seed | **Brineling** | the baneling |
| Seat and tiers | Barrow → Deep Barrow → Throne of Rime | **Hatchmaw → Lairmaw → Hivemaw** | hatchery, lair, hive |
| Tower | Rime Spire | **Shrunken Colony** (it uproots and crawls) | the sunken colony |
| Champion | Hild Who Gave the Sun | **Hild, Queen of Shards** | the queen |
| Ultimate | The Mouth's Hand | **The Overmaw's Hand** | the overmind reaches through |

**Dropped:** Cairns; the Long Hall and its kin as producers; hounds in pairs (Rimelings took the pairs); the White Crow; rime that walked under a Wearer or Hild (decision 15: only the three spreaders spread it).

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/RIMEBOUND.md](../lore/RIMEBOUND.md).

- **Outer powers pressing on the world:** the Cold, the Unfired and the Mouths behind the sky-skin (never "astral"). The Rimebound are what happens when a people opens the door from the inside.
- **Power through a bargain with something greater:** they take no essences. Each rank is something more **given** to the Mouth: warm, frosted, rimed, hollowed, sunless, the Mouth's own. They are named for what they gave.
- **Things from outside, hatched in the world:** the Maws hatch beasts of their own, a jaw that crawls (the Cold Maw) and a hulk plated in ice (the Glacialisk), as the swarm hatches everything (the coordinator's call, 2026-12-02: they are no longer things the Unfired wear).
- **Magic spent thins the world:** the Thinning is our version of power use having a cost to reality itself, and the Rimebound feed on it.
- **Gods at war with outer things:** Thurl's ley storms are his fight with the Cold, which is why storms burn them.
- **Dry humour in dark places:** "Your fire is very bright. Thank you."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **StarCraft's Zerg:** larvae, cocoons, drones spent on buildings, creep and its tumours, overlords for supply, morphs, burrow, the crawling colony.
- **Age of Mythology's** myth units paid in favour (the Hand).
- **Dungeon Keeper's** slap (the Speaker's Slap).

## Lore fit

Above the Gnash's Cold Stair the sky-skin is thinnest. Forty years ago, in the third winter of a famine, the **White Stair** (the Gnash's seventh clan) climbed to the top and let a Mouth in (the Overmaw). It kept them alive by taking the warmth they would have died of losing. They don't eat, sleep or hurry; they are alive, not undead. Warmth hurts them now, which is why they build no ley wells: a well is a bonfire.

- **The Gnash** knew them as kin, and now leave a coin for Kesk at the foot of the Stair.
- **They want** the Vale's aether *spent*: every spell thins the sky, and their Overmaw is waiting. The Overmaw has promised that when it comes through it will give back everything they gave. They know it might be lying. They are waiting to see.
- **They hate** Thurl, the storm god who keeps the sky closed, and so they hate ley storms; and the Supreme Council, who would seal the wells and starve the Thinning.
- **They don't eat.** Their supply is the Overlorns' and the Maws': what the Overmaw keeps alive through them. Tooltips say "keeps", never "feeds".

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Drain | Lays out buildings and is spent on them; mines a vein and carries its gold to the nearest Maw. |
| `melee` | Rimeling | Two to a larva (550 the pair), 25 hp each, quick (2.3). |
| `ranged` | Hydrolisk | The longest reach on the ground (6) and frail (30 hp); spines chill. |
| `cavalry` | Lurcher | Morphed from a Hydrolisk (700 + 50). Strikes only burrowed: a line of spines 2 tiles past its target. 120 hp, range 5. Upgraded as a shooter (decision 15). |
| `sapper` | Brineling | Morphed from a Rimeling (150). 35 hp, quick; bursts for 120 in 1.5 tiles. |
| `siege` | Cold Maw | A crawling jaw hatched for the Maw Pit: 26 to buildings a second, a quarter of that to the living. |
| `caster` | Defroster | **Steal Warmth** (drains 30 hp, heals allies near it), **Whiteout** (spell2: a 3-tile cloud for 12 s; nobody inside sees out or is seen, towers inside fall silent), **Open the Sky**, the defiler's plague (spell3: 15 a second to every foe in 2 tiles for 6 s, buildings too, down to 1 health and never past it, so the Defroster softens and the swarm kills; the swarm inside heals instead), **Consume** (eats one of its own Rimelings for 50 mana, into the Defroster's own store, not the side's aether). From the Hivemaw. |
| `wearer` | Glacialisk | A hatched hulk plated in ice, with tusks: 500 hp, armour 4, slow, 900. From the Maw Pit with the Lairmaw. |
| `air` | Mutelisk | From the Mute Spire (with the Lairmaw). Its blow leaps on to two more foes within 2 tiles, a third as hard each leap. |
| `scout` | Overlorn | 200 hp, slow, unarmed, 800: 8 supply. Morphs into an Oversneer, which detects. |

**Buildings and defences.** Hatchmaw → Lairmaw → Hivemaw (`hall`, `keep`, `castle`: 6 supply each; a Hatchmaw 1,100 gold; tiers in gold only, 2,700 and 4,000); Spawning Floe (`barracks`); Hydrolisk Den (`mill`); Devolution Chamber (`smith`); Lurcher Den (`stables`); Defroster Mound (`arcane`); Mute Spire (`aviary`); Maw Pit (`workshop`). No ley wells, farms or chapel.
- **Shrunken Colony** (`tower`): spreads rime 6 tiles, fires a chilling bolt at range 6, sees what hides while rooted. **Uproot** (K) pulls it up in 2 s into a crawler that carries its health and fights nothing; **Root** sends it to a spot on its own rime, where it roots again in 8 s.
- **Rime Tumour** (`tumour`, 80 hp): laid by Hild on her own rime, spreads rime 5 tiles, and 25 s after it takes root buds one more tumour 5 tiles out on its own rime (the creep walks itself). Tumours don't keep a side alive.
- **Ice Wall** (`wall`): 40 gold, only on rime; it weeps in a storm.

## Champion: Hild, Queen of Shards

From a Maw once the Lairmaw stands (900 + 60), one at a time. 420 hp, armour 4. **Long Winter:** every foe within 3 tiles is Frozen for 3 s. **Spawn Larvae:** +3 larvae at a Maw, up to 6. **Rime Tumour** (25 aether): lays a tumour on her own rime.

## Ultimate: the Overmaw's Hand (Age of Mythology)

Paid in **favour**, and their favour is the Thinning: a meter of 0–100, **shown to every player**.
- It fills by 1 for every 10 aether anyone spends on spells, and by 1 for every unit that dies on rime.
- At 100 the Speaker can call the Hand down over any Shrunken Colony. The meter empties, and the sky splits for 5 s first so everyone sees where.
- A great pale hand risen on its torn wrist: 1,400 hp, armour 4, speed 0.9. Every 5 s it takes one foe at melee reach: anything with 150 hp or less is gone and the Hand heals by it; bigger prey takes 80.
- **Counter:** off rime it loses 25 hp a second, and a ley storm burns it for 15 a second anywhere. Every spell thrown at it feeds the next one.

## Homage: the Speaker's Slap (Dungeon Keeper)

The Speaker slaps their own land units: +50% speed for 5 s, for 5% of the unit's hp, once every 20 s per unit. One command, `slap`.

## Counters and weaknesses

- **Hit before the second Maw.**
- **Kill Overlorns:** every one is 8 supply.
- **Time the attack to a ley storm,** and fight off the rime.
- **Kill the spreaders** (Maws, Colonies, Tumours) and the rime melts under them.
- **Detection beats burrow and Lurchers.**
- **Don't cast:** every spell feeds the Thinning and the Hand.

## AI plan (`src/ai/RimeAI.ts`)

- A second Maw in the opening, by the nearest free vein (`spot`), then the Hydrolisk Den ahead of the first Colony: with the Colony first, the list waited on it while the Rimelings spent the gold, the first Hydrolisk hatched at minute 9 against the Free Companies' gun teams, and the swarm lost that pairing 6–18. Later Maws claim veins (`claimVein`), and every Colony after the first guards a vein a Maw serves that has none (a spine at the mineral line): carried gold walks in the open, and the Free Companies' raiders lived on Drains (7–16 against 13–11 on main before carry; with the spines, 14–10). The first Rimelings hatch ahead of any Drain waiting for a larva; Maws instead of barracks as income grows; an Overlorn ahead of the supply.
- Hydrolisks at home morph into Lurchers (more against a crowd of shooters); Rimelings into Brinelings once more than six stand (more against massed foot); one Overlorn into an Oversneer.
- A Brineling bursts on the nearest foe within 8 tiles. A unit that explodes picks no target of its own, so a Brineling the army hadn't sent at a building walked with the line unspent: `brinelings.burst` was 0.2 a game in `hivemaw` before (2026-12-02). The army also never keeps a Brineling in its home guard, where it waited all game for a raider; with both it is 1.6–2.5 a game in `hivemaw`.
- A Mute Spire and Mutelisks once the foe takes to the air (decision 15).
- The Speaker slaps Rimelings and Brinelings closing on a foe 2–8 tiles off, if they can spare the blood.
- Hild spends spare mana on Spawn Larvae and lays tumours toward the foe: on the furthest open tile of her rime up to five tiles from her, else at the rime's edge out from the nearest Maw, with no foe about keeping back only Spawn Larvae's mana, not Long Winter's, and ahead of Spawn Larvae when she has laid none for 45 s (before 2026-12-02 she tried one spot straight ahead and laid almost none); Defrosters out of a fight eat a Rimeling when they have room for the mana.
- A Colony crawls to a Maw under attack with none beside it, and every 20 s a Colony a dozen tiles or more behind the front crawls forward.
- At full favour, the Hand comes down on the Colony nearest the foe's army; everyone off the rime shelters at home in a storm.

**Usage counters** (the AI gate, `npm run ai-gate`; floors per AI side-game):
- `larvae.spent`, `drains.spent`, `overlorns.hatched`;
- `morphs.spun`, `burrow.dug`, `brinelings.burst`, `slaps.given`;
- `larvae.spawned`, `tumours.laid` (0.5, since tumours bud on their own too), `hild.hatched`;
- `colonies.crawled`;
- `rimelings.consumed` and `hand.called`, judged only in the `hivemaw` scenario (a late start: the Hivemaw and a purse at minute 3), since a long game seldom reaches them: the swarm wins or loses before its favour fills. Once the Hivemaw stands the Defroster Mound comes first and Defrosters weigh 3 in the mix; a Defroster out of a fight and short of Open the Sky's mana eats one of a pair of Rimelings. The Hand comes in about one staged game in three: favour fills only from spells and deaths on rime. Reaching it in an ordinary game is for the strategy layer.

## Look and sound

- **Palette:** bone-white and frost-violet, with black hollows where faces should be. Faction colour pale violet `0x8f8ac8`, accent ice `0xe6f0f5`.
- **Silhouettes:** tall, thin and spiked; hooded figures with icicle crowns. Rime is a blue-white crust on the terrain.
- **Voice:** quiet and slow, never cruel on purpose ("We are patient." "It is warmer there."). Clicked too often, a Drain says "…" and then, on the tenth click, "We are patient. You are not." Names keep what they had and say what they gave: Hild Who Gave the Sun, Ansa Who Gave Her Children's Names. The player is **the Speaker**.

## As built

Where it lives:
- **Mechanics:** `src/core/Swarm.ts` (larvae and the Maw's queue, Drains spent on buildings, cocoon morphs, burrow, the Lurcher's spines and reveal, Spawn Larvae, regeneration, tumours and their budding, Consume, the Mutelisk's leaps). `src/core/Rime.ts` (the rime grid, chill and Frozen, the Thinning and favour, storms, Whiteout, the spells, the Hand, the Slap; tunables in `RIME`). `src/core/Companies.ts` (the Colony's crawl, a row in its movers table).
- **Hooks:** `Building` (larvae, a Maw's queue and tier, a site that grows itself, a cancelled site's Drain); `Unit` (burrowed, seer, chill and Frozen, a Lurcher digging in); `Game` (Rimeling pairs, regeneration, iced wells, the rime's sources); `Player` (Overlorn supply and a pair's two supplies); `Combat.cast` (the Thinning's share only on a cast that lands); `Entity.damage`; `Building.updateTower`. Commands: `morph`, `burrow`, `callHand`, `slap`, `pack` (the Colony).
- **Data:** `SWARM_HATCH`, `MORPHS`, `UnitDef.hatch` in defs.
- **AI:** `src/ai/RimeAI.ts`.
- **Art:** `src/pixel/rimeUnits.ts` and `src/pixel/hero/rime.ts`; the crust on the ground is `src/render/RimeOverlay.ts`, a plane fed one texel per tile from the grid, so the terrain painter never repaints for rime. What's still borrowed is in [ART-TODO.md](ART-TODO.md).
- **Determinism:** `src/determinism.ts`, the swarm case: larvae, morphs, burrow, a second Colony uprooted and rooted again.
- **Tests:** `tests/rime.test.ts`, `tests/rimegrid.test.ts` and `tests/rimecarry.test.ts` (the carry; `tests/carry.test.ts` pins each people's `draw`).

**The grid.** A per-tile cover count plus an owner. Each spreader grows or shrinks one ring of tiles per step; nothing scans the whole grid. With 400 units fighting and two bases of eight spreaders, `Rime.tick` costs 0.004–0.011 ms a step.

**Whiteout in the sim.** Nobody picks a target across a cloud's edge, and towers inside fall silent. In lockstep, per-side vision from inside a cloud is clipped to it, and nobody outside sees in unless they have someone inside.

**What the balance runs taught** (2026-12-01): the first pass won every game against every people, mostly on the economy and on Rimeling pairs. Raising the swarm's prices was the wrong lever: the AI weighs armies by what they cost, so dearer hatchlings only made it set out too early with too little. Stats move it; prices only move the AI's judgement. No balancing now until all six peoples are rebuilt (the user's call); the Rimebound-era log is in this file's git history before 2026-12-02.

**Carry** (2026-12-07): 24 games a pairing, seeds 100–123, Normal, carry against main's Frost Pit: the Empire 15–9 (14–10), the Tuskborn 14–10 (7–16), the Thornwild 13–11 (16–8), the Wellwrought 15–9 (16–8), the Free Companies 11–12 (11–13). The swarm's stuck units fell from 12.9 a game to 3.3 against the Empire (its longest stall 166 s to 44 s): the Frost Pit's corridor is gone. The first cut lost the Free Companies pairing 6–18, through the Colony-before-Den opening (the AI plan above). After the merge onto main's army and Gnash changes (e737ba44), with the spines: the Empire 17–7 (19–5 on main just before carry), the Tuskborn 12–12, the Thornwild 9–15, the Wellwrought 13–11, the Free Companies 14–10 (13–11).

**Built 2026-12-09:** veiled buildings (`veiled` in a building's def), meant for Rime Tumours but **switched off** until the AIs bring a detector against them (ai-design lands the two together): veiled, the Gnash stopped razing tumours, the rime ran on, and the swarm banked 3,000 aether it had no gold to spend (the AI gate, long #4). Once on, a foe neither sees, remembers nor aims at one (area damage still finds it) until a detector of its own side (a Colony, the Empire's towers, a seer) has it in sight; each side by its own eyes in `Game.detected`, the AI's intel included, never this machine's view. The Defroster's plague is Open the Sky's rule (above): the homage's three are Whiteout (the swarm cloud), Open the Sky (the plague) and Consume, and the card has no slot for a fifth spell.

**Not built yet:**
- tumours veiled in play (above: waits on the AIs' detector);
- recorded voice.

## Open questions

- Feeding on *everyone's* spells punishes casters across the table: does that crowd out the other peoples' magic too much in games of three or more?
