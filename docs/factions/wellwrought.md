# The Supreme Council (`well`)

Owner: the faction-homages session. Status: **built** (2026-12-02), the Supreme Commander homage, with the decisions of 2026-12-02 (16, 20, 21) and the recast of the Wellwrought's leftover units (the user's call after the art direction, 2026-12-02) in. Numbers live in `src/core/defs.ts` and `src/core/Well.ts`; this file holds the intent and says what is built.

> **Few, costly machines on a power grid, paid for as they rise: cut the grid and the army loses its teeth.**

**Play style:** tech and attrition. A handful of very tough wrought, a Commander on the field who builds everything faster, an economy that spends as it earns, and a base that only works where its power reaches.

## The Supreme Council, as built

The Wellwrought became **the Supreme Council** in the redesign of 2026-12-01 (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf): what's left of the Wellwright council, whose one waking member, Ashlar, does most of the work. They measure the world in Mass and Energy (the top bar's gold and aether, on hover).

1. **The Commander.** Supreme Councillor Ashlar, piloting an armoured command suit, starts on the field, builds at 4×, mends wrought, fires the Sluice Lance and calls the storm. When she falls she shatters and her grid goes dark for 90 s; she is re-woken at the Wellhouse Mark III four minutes later. Losing her doesn't lose the game.
2. **Spend as you earn** (`src/core/Flow.ts`). Nothing is paid up front: each step of a site rising, an order training, a repair or a mend pays its share, Mass and Energy together. The share a side may pay this tick is what it holds against what it asked for last tick, so everything slows by the same ratio when the store runs dry (stalling). A cancel gives back what was paid (a site, three-quarters). The top bar reads `store +income −drain` and turns red while stalling.
3. **Assist** (`src/core/Assist.ts`). Right-click a friendly site, factory or Ingeneer with Ingeneers: a site rises faster with each (up to eight), a factory's queue runs half its pace faster for each (four at most), and a helper copies another Ingeneer's task. Build beams (aether motes for now) run from each helper to its work.
4. **The grid** (a parody of StarCraft's pylons inside the people). Everything but the Wellhouse, Mass Exactors, Cisterns and conduits must sit within 6 tiles of a live node. Off the grid a building pauses its work, its weapon falls silent and a Ward Generator's dome falls.
5. **Mass Exactors** need no crew and yield what a full crew would (23 Mass a second), draining their vein as fast as they pay. Each can research its own **Mark II** (800, 40 s, once a Wellhouse Mark II stands): half again the pay, the vein emptied as much sooner.
6. **The Ward Generator.** A dome over allies within 2.5 tiles that soaks every blow struck from range, up to 1,200, then pops. Unhit for 5 s it refills at 30 a second. It draws 0.15 Energy a second, and needs power: off the grid or out of Energy it is down. Melee walks in under it.
7. **Wrought never heal on their own.** Ingeneers repair buildings and mend wrought, Ashlar mends wrought near her, and both pay through the flow: short of Mass, they mend slower rather than stop.
8. **Overcharge.** In a raging ley storm their units move and strike harder, their Spillgates never misfire, and their Cisterns pay ×3.
9. **Fabricate.** A Cistern or a Wellhouse set to refine turns 20 Mass into 5 Energy a second, so Mass is never dead and Energy stays the scarce thing.

**Gathering** (the user, 2026-12-07: each people gathers as its homage does, and the peoples differ): **stay at the resource.** No worker gathers gold: each Mass Exactor pumps its vein by itself (Supreme Commander's extractor), and Cisterns draw ley.

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Wellwrought | **The Supreme Council** | the supreme commander |
| Resources | gold · aether | **Mass · Energy** (on hover) | |
| Worker | Tender | **Ingeneer** | the engineer, medieval spelling |
| Melee | Pier Guard | **Mech Mason** | the light assault bot (tier 1) |
| Ranged | Spout | **Lobber** | the Lobo, mobile artillery |
| Cavalry | Strider | **Mangoose** | the Mongoose, the fast gatling bot (tier 2) |
| Siege | Ley Lance | **Parcival** | the Percival, the armoured assault bot (tier 3) |
| Caster | Undrunk | **Parishield** | the Parashield, the mobile shield |
| Air | Kite Engine | **Torcher** | the Scorcher, the bomber |
| Scout | Sounding Kite | **Humming Kite** | the Hummingbird, the air scout and radar |
| Sapper | Burst Cistern | **Fire Beadle** | the Fire Beetle, the walking bomb |
| Cavalry hall | Strider Gantry | **Walker Gantry** | the land factory's gantry |
| Seat and tiers | Wellhouse → Undercroft → Council Seat | **Wellhouse → Mark II → Mark III** | tech 1, 2, 3 |
| Mine works | Sluice Works | **Mass Exactor** | the extractor |
| Shield | (the Lionguard's Wardstone) | **Ward Generator** | the shield generator |
| Golem | Cistern Golem | **Fat Golem** | the fat mobile factory |
| Champion | Councillor Ashlar | **Supreme Councillor Ashlar**, in her command suit | the armoured command unit |
| Ultimate | (the Lionguard's Colossus of Saint Oswy) | **Galvanic Colossus** | the galactic colossus |

**Dropped:** the Drawer and the aether pools a storm left (decision 21; harvesters belong to the Gnash); crews at mine works; the Colossus's mending aura (decision 16: wrought never self-heal); the Spout's scalding line (the Lobber lobs shells instead).

**The recast (2026-12-02).** Every slot the redesign hadn't touched is now a SupCom-style bot under a sound-alike name, in the same slot, with the same price, health and timing: no balancing until all six peoples are rebuilt. Only what the role needs changed: the Lobber lobs arcing shells with splash and can't hit fliers or a foe at its feet, and the Torcher drops fire on the ground and no longer fights in the air. The three bots are tiered, all from the Wrighting Floor: the Mech Mason at once, the Mangoose once a Walker Gantry stands (it needs the Wellhouse Mark II), the Parcival once a Bronze Kiln does.

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/WELLWROUGHT.md](../lore/WELLWROUGHT.md).

- **Reaching for godhood, and refusing:** the Wellwright council drank the Crown to become gods and broke the world. The Undrunk are the apprentices who said no; their whole ethic is "draw, don't drink".
- **Magic as infrastructure:** the ley as a utility grid, wells as plumbing, conduits as hand-laid ley lines.
- **Essences and weddings:** an essence is a *set*, **laid** into the breastbone like a foundation stone. The council were all **wedded** bearers; it didn't help.
- **Ranks with a cost:** rubble, coursed, dressed, keyed, capstone, crowned (said with distaste). Ashlar is capstone (Gold), six hundred years old and awake for barely two; when she falls she shatters and her stone takes her back.
- **The coin of the awakened:** the Undrunk keep their accounts in ley crystal, by the slab, and think gold is for people who can't measure.
- **Dry humour in dark places:** "Someone has built a well wrong. Again."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **Supreme Commander:** the Commander on the field, assist and build beams, Mass and Energy spent as earned, shields, the experimental, the mobile factory.
- **Total Annihilation's Commander** and SupCom's armoured command unit (Ashlar's suit, its death blast and D-gun).
- **SupCom's land bots and air** by sound-alike: the Lobo, Mongoose, Percival, Parashield, Scorcher, Hummingbird and Fire Beetle.
- **StarCraft II's pylons** (the grid).

## Lore fit

When the last council drank the Crown, a few hundred apprentices refused, one sworn to each ley stone by custom. They are the **Undrunk**. They bound themselves into their stones to wait, and their **wrought** (stone-and-bronze constructs built to tend the wells) kept walking the empty Vale for six centuries, mending stones nobody used. That is why the stones still stand; but a stone only gathers aether, and only a living hand can draw it, so the Vale soured anyway. The Swell warmed the stones and woke the Undrunk.

- **They want** every well in the Vale sealed and drawn properly, by them.
- **Their rival is** the Chapel of Light, which wants the same thing, so the Empire hates them most.
- **They hate** the Rimeswarm, who want the Vale's magic burned and whose Mouth waited at the crack the council made.
- **They pity** the Night Elms, their oldest kin.
- **They think** everyone else is a plumbing disaster.

How the mechanics read in lore:
- The **Undrunk Cloister** is built over a stone and wakes its sleeper: each Parishield trained carries one woken Undrunk at its heart, driving the ward ring, so each is one fewer asleep.
- **The bots are wrought:** stone and bronze built for the wells and turned to war. The Lobber was a pump for flushing sour channels; the Mangoose carried messages between wells; the Parcival kept the great sluices; the Fire Beadle was a cistern built to fail.
- **Ashlar's suit** is the oldest wrought in the Vale, built to carry a councillor through a burst well. She rides in it because she is six hundred years old and the suit is not tired.
- **Call the Storm:** Ashlar can't summon Thurl. She vents every sluice on the nearest stones at once; the plume draws the Cold, the Cold presses, and Thurl comes to fight it. It's the most dangerous thing an Undrunk does.
- **Shattering:** when the suit falls its core bursts, burning everything she holds at once, and her stone takes Ashlar back to rebuild them both. While it does, her grid is dark.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Ingeneer | An apprentice in a leather apron. Builds, assists, repairs buildings and mends wrought. Takes no supply. |
| `melee` | Mech Mason | A stone soldier: 125 hp, armour 5, speed 1.1, 375 Mass + 60 Energy. |
| `ranged` | Lobber | Mobile artillery: a squat bot with a mortar on its back that lobs scalding ley-water shells, splash 0.6 (balance rounds 7 and 9 cut it from 1: it was the Council's top killer), range 6, not inside 2 tiles, ground only. 70 hp, a shell every 2 s, 320 + 70. **Long Barrels** (`ranger`) makes it the Long Lobber. |
| `cavalry` | Mangoose | The fast bot: a two-legged bronze runner with a crank-fed bolt-thrower. 110 hp, speed 2.2, range 3, hits air and ground, 340 + 90. The Council's anti-air on the move. |
| `siege` | Parcival | The armoured assault bot: a low, wide wrought braced on four legs, with a ley cannon on its back whose damage climbs ×1 → ×3 over 4 s on one target. 160 hp, armour 4, range 8, 400 + 160. |
| `caster` | Parishield | The mobile shield: a wrought carrying a bronze ward ring, a woken Undrunk at its heart. **Ward** (allies in 1.5 tiles soak the next 60), **Siphon** (spell2: up to 50 Energy from each foe caster in 2 tiles, into its own), **Undertow** (spell3: drags foes in 2.5 tiles toward the centre). |
| `golem` | Fat Golem | The mobile factory: 600 hp, armour 8, slow, 700 + 300, 3 supply, from the Golem Pit. Builds Mech Masons, Lobbers and Mangooses as it walks; powers what stands within 6 tiles; refills nearby Parishields from its 200-Energy store. |
| `air` | Torcher | The bomber: a bronze-ribbed kite that drops burning aether on the ground below, splash 1 (half its blow on the knot round its target, never a flier; live since 2026-12-09: the AI raises no Kite Loft, so AI-vs-AI games don't see it, and seeds 100–109 against the Empire played the very same ten games as before). Can't fight fliers. Otherwise the shared flier's stats. |
| `scout` | Humming Kite | The air scout: a small kite that reads the ley from above and sees what hides. Shared stats. |
| `sapper` | Fire Beadle | The walking bomb: a bronze beetle with a cistern built to fail. It walks to the wall and does. Shared stats. |

**Buildings and defences.** Wellhouse → Mark II → Mark III (`hall`, `keep`, `castle`; 6 supply each); Conduit; Cistern (`leywell`, 8 supply); Mass Exactor (`mineworks`); Wrighting Floor (`barracks`); Mason's Lodge (`mill`); Bronze Kiln (`smith`); Walker Gantry (`stables`); Undrunk Cloister (`arcane`); Kite Loft (`aviary`); Golem Pit (`workshop`); Ward Generator (`wardstone`); the Galvanic Colossus's site. No farms and no chapel.
- **Spillgate** (`tower`): a beam tower with range 8, a drop of Energy a shot, dark when unpowered or dry.
- **Coping Wall** (`wall`): carries power, so a wall run counts as a conduit chain.

## Champion: Supreme Councillor Ashlar (Total Annihilation's Commander, SupCom's command unit)

The last Undrunk councillor starts the game on the field beside the Wellhouse, **piloting an armoured command suit**: a walking block of limestone and bronze a size step over the Mech Mason, a ley core in the chest, a build lens on one arm and the Sluice Lance on the other, Ashlar in an open cockpit. The numbers below are the suit's; the game has one unit, `councillor`, and no rule cares that someone is inside.
- She builds anything an Ingeneer can at 4×, mends wrought within 5 tiles at 3 hp a second, and fires a bolt (range 4). 900 hp, armour 5, speed 1.05.
- **Sluice Lance** (the D-gun): a 2-tile-wide blast down a 5-tile line, 400 to every ground unit in it, friend or foe. Recharges in 20 s.
- **Call the Storm:** the next ley storm begins in 20 s, announced to all. Once every 8 minutes.
- **When the suit falls** it shatters: 600 to everything within 5 tiles, and every Council building is unpowered for 90 s. She can be re-woken at the Wellhouse Mark III after 4 minutes (1,500 + 400). Losing her doesn't lose the game (decision 16).

## Ultimate: the Galvanic Colossus (Supreme Commander's experimental)

One Ingeneer lays it (3,000 + 600, the Wellhouse Mark III), every side is told, and up to eight assisting builders raise it. It is too heavy for any bridge, and walls are pebbles to it. **Tractor claws:** every 4 s it lifts one foe it can see within 3 tiles with under 300 hp and crushes it, through the usual damage path. It carries a gallery of six shooters. It heals no one.

## Homage: the Fat Golem, a walking factory (Supreme Commander's Fatboy)

`src/core/Foundry.ts`. A selected Fat Golem shows Build buttons for Mech Masons, Lobbers and Mangooses (each needs what its factory needs), up to five in hand. It builds the first as it walks, paying through the flow and holding its supply; a finished unit steps out beside it and follows it if it's moving. Cancel drops the last order and gives back what was paid. One command on the wire: `foundry`.

## Counters and weaknesses

- **Cut the grid.** A broken conduit chain silences everything beyond it, Ward Generators included.
- **Raid the Mass Exactors** and the Cisterns: their Mass, Energy and supply.
- **Make them stall:** a side spending as it earns slows everything at once when its income is hit.
- **Swarm them:** very few units, slow to replace, and no healing without Ingeneers or Ashlar.
- **Close on the Lobbers:** they can't fire inside 2 tiles, and nothing but the Mangoose and the Spillgate shoots at fliers.
- **Kill Ashlar from beyond 5 tiles,** out of her death blast; her grid goes dark for 90 s.
- **Pop the dome with melee,** or walk under it.

## AI plan (`src/ai/WellAI.ts`)

- Claims Cisterns before more veins (supply and Energy both) until 800 Energy piles up unspent, then veins first; refines (Fabricate) whenever it holds more than 600 Mass it isn't saving, until 500 Energy is in hand.
- With 800 Energy banked, its mix leans on what costs the most Energy for its Mass (Parishields and Parcivals), and it raises one Fat Golem more. Before this (2026-12-02) it banked about 2,200 Energy in the 2v2 while starved of Mass.
- Lays conduits out from live nodes ahead of the buildings that need them (Ashlar lays them when she's free).
- Idle Ingeneers assist the nearest site, else the factory with the longest queue; idle ones at home mend hurt wrought.
- Upgrades any Exactor with more than 8,000 left in its vein to Mark II.
- Queues its first Fat Golem as soon as a Golem Pit stands, and keeps each one building a unit at a time as it walks with the army.
- Lays the Colossus once it can pay a third of its cost.
- Holds the army for a ley storm and strikes in it. Ashlar stays home building, clears guards off the next ley stone, and calls the storm on a fight already joined.

**Usage counters** (the AI gate, `npm run ai-gate`; floors per AI side-game):
- `sites.assisted` and `factory.assisted`;
- `exactors.marked` and `flow.stalled` (after 15 minutes: the Council wins its `long` games near minute 19, so at 20 they judged nothing; it has 4 Mark IIs by then);
- `colossus.laid` and `claws.crushed`, judged only in the `council` scenario: its seat is the Mark III and it holds a purse at minute 3 (`late`), and the Colossus is laid in every game. A long game never reaches it, because the Council has won by then;
- `golem.forged` (after 12 minutes). The army's mix waited on 300 banked aether that never piled up, so no golem came. The AI now queues the first golem as soon as its Pit stands, and the flow pays for it (2026-12-02);
- `ashlar.rewoken` (floor 0.5), judged only in the `commander` scenario: a long game seldom loses her (in probe games she never dropped below 99% health), so the scenario stages her fall at minute 6 with the Mark III standing, and the AI must wake her again on its own. It does in every game since it saves her price and queues her behind the Ingeneer in hand (it waited for an idle seat before, which a Wellhouse never is).

## Look and sound

- **Palette:** pale limestone and verdigris bronze, with cyan aether in the seams. Faction colour verdigris `0x2f9c8f`, accent pale stone `0xd8d0b8`.
- **Silhouettes:** square, arched and symmetrical. Ducts and sluice-gates; wrought are blocky with a glowing slot for a face.
- **Voice:** the wrought speak in tones. The Ingeneers and the Undrunk (Ashlar, and the one in each Parishield) talk like engineers at a sluice: "Flow is good." "Pressure holding." "Someone has built a well wrong. Again." Undrunk take mason's words as names: Ashlar, Corbel, Plinth, Lintel, Coping, Culvert, Sett, Quoin. The player is the **Keeper**.

## As built

Where it lives:
- **Mechanics:** `src/core/Well.ts` (the grid, Overcharge and the Cisterns' pay, the Spillgate's Energy, the Parcival's ramp, mending, Ward, Siphon and Undertow, the golem's store, Mark II, Ashlar: waking, Sluice Lance, Call the Storm, shattering, and the Colossus: `colossusLaid`, `assistColossus`, `colossusRise`, `colossusTick`). `src/core/Flow.ts` (spend as you earn), `src/core/Assist.ts` (assist), `src/core/Foundry.ts` (the Fat Golem's factory). The Ward Generator's dome is `src/core/Ward.ts` (`wardstoned`, `wardstoneTick`), apart because `Entity.damage` calls it.
- **Hooks:** `Game` (spawn, building complete, deaths and Ashlar's shattering, placement, the Cisterns' pay, Ashlar at the start); `Unit` (the `mend` order, repair through the flow, Ward's soak, Overcharge, Ashlar's 4× building, her and the golem's tick); `Building` (no power, no work, no weapon and no dome; the Spillgate's Energy; Ashlar's re-waking delay); `Player` (a golem's order in hand holds supply); `Weather.hasten` (Call the Storm). Commands on the wire: `mend`, `assist`, `refine`, `foundry`.
- **AI:** `src/ai/WellAI.ts`.
- **Art:** `src/pixel/wellUnits.ts` and `src/pixel/hero/well.ts`; what's still borrowed is listed in [ART-TODO.md](ART-TODO.md).
- **Determinism:** `src/determinism.ts` check 1d. A barracks is powered only through a conduit, and a second through a conduit linked from the first. Both train while Empire knights cut the first conduit (the cut floods downstream), then an Ingeneer raises it again. Meanwhile Ashlar calls the storm, an Ingeneer mends a wrought, a Ward Generator soaks arrows, and a Fat Golem builds Mech Masons on the move and has one order cancelled. Then Ashlar falls and the grid stays dark for 90 s. It passes in Chromium and Firefox.
- **Tests:** `tests/well.test.ts`.

**The grid in the sim.** Nodes are seats of power and Cisterns (always live) and conduits and Coping Walls (live within 8 tiles of a live node, by footprint gap). The live set is a flood fill run only when a node is spawned, completes or dies, and each building's coverage is cached against it. A Fat Golem powers what stands within 6 tiles of it, checked only for buildings the grid misses. Unpowered: production, research and upgrades pause, a tower's weapon stops, and its smoke and sparks go out. Mine works, Cisterns, conduits and walls never need power. A conduit or wall reports itself unpowered (`powered()`) when it links to nothing, which only changes how it looks. Distances are footprint gaps in whole tiles (0 = touching): a 3×3 building is on the grid when any of its tiles is within 6 of a live node. Each side has its own grid: an ally's conduits don't power your buildings, as in StarCraft II. A conduit under construction is not live until it is finished. A conduit sees 9 tiles, as far as it links, and a Cistern 7, its field. Before this (to 2026-12-01) they saw 3, so the far half of every field and every full-length link lay in unexplored fog, where placement is refused. That was most of what "the pylons don't work" meant.

**The grid on screen** (`src/ui/PowerOverlay.ts`):
- **The field:** a faint aether wash with a thin bright edge, on explored ground. It shows while placing a building that needs power (the 6-tile field), while placing a conduit or wall (the 8-tile chain reach, plus the conduit's own prospective 6-tile field, dimmer, around its ghost), and while a hall, Cistern, conduit or wall is selected. It is redrawn only when the live set changes (or four times a second near a walking golem): two instanced draws.
- **Placement:** a building refused off the grid says "Off the grid: build within 6 tiles of a live Conduit". A conduit laid out of reach is allowed, so a chain can be laid ahead, but warns that it links to nothing yet.
- **Off the grid:** a building that needs power and lacks it, or a conduit that links to nothing, is drawn dimmed with its night windows out, under a pulsing struck-through bolt (one instanced draw; walls only dim). The HUD panel says "Off the grid:" and why (raise a conduit, no live node in reach, or Ashlar's blackout with its seconds left).
- **Notices:** "Wrighting Floor is off the grid" (or "N buildings are off the grid") when a cut takes buildings that had power, then "The grid is whole again" when they are all back. Held during Ashlar's blackout.
- **Proof:** the verify-crown `grid` journey (`.claude/skills/verify-crown/features/wellwrought-grid.md`).

**Numbers that differ from the first design (balance and play, 2026-11-30):** the Mech Mason was 140 hp, armour 6, 350 + 40 in the design and won about 70% of games, so it's 125 hp, armour 5, 375 + 60 now. Ingeneers take no supply. Ashlar walks at 1.05 (the pacing pass). The Spillgate: 320 hp, armour 15, 450 + 50, a 16/6 beam every 1.6 s. The Coping Wall: 110 hp, 100 Mass.

**Balance:** none until all six peoples are rebuilt (the user's call). The Wellwright-era log, with and without the Drawer, is in this file's git history before 2026-12-02.

**Not built yet:**
- recorded voice.

**Built since:** the strategic zoom's unit icons (`src/pixel/strategic.ts`, shared with the war table); the Council's own impact row (`IMPACT_ROW` in `src/fx/factionFx.ts`) and its own fall: a wrought breaks open (`Effects.fall`), leaks oil where it is struck and leaves a wreck in its oil, not bones in blood (`src/pixel/wroughtRemains.ts`).

## Open questions

- Should the Parishield carry a dome of its own that moves with it (the Parashield proper), with its mana as the pool, in place of casting Ward? It would replace the Ward spell, and Siphon then fills the dome.
- Siphon and Undertow are the Undrunk's spells, kept on the Parishield so the slot's research still means something. A SupCom bot has no spells; keep them, or trade them for a toggle?
