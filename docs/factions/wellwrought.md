# The Supreme Council (`well`)

Owner: the Wellwrought builder session. Status: **built and playable**, with the Drawer homage (first pass; see *As built* below). `src/core/defs.ts` holds the numbers; the design below is the intent.

> **Few, costly stone machines on a ley power grid: cut the grid and the army loses its teeth.**

**Play style:** tech and magic. A handful of very tough constructs, an aether-heavy economy, and a base that only works where its power reaches.

## The redesign: the Supreme Council, a Supreme Commander homage (approved 2026-12-01)

The user approved one classic RTS per people (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). The Wellwrought become **the Supreme Council**: what's left of the Wellwright council, whose one waking member, Ashlar, does all the work. They measure the world in Mass and Energy. Built together with the Empire of Ages, because the Colossus and the Wardstone move here from the Lionguard in one change. Until this is built, everything after this section describes the game as it plays today.

**Core rules**
1. **The Councillor** (built). Supreme Councillor Ashlar starts on the field, builds at 4×, fires the Sluice Lance, and shatters in a 600-damage blast when she falls; her grid goes dark for 90 s.
2. **Assist.** Right-click any friendly site, factory or Ingeneer to assist it: a site builds faster with each helper, a factory's queue speeds up, a helper copies the Ingeneer's task. Thin aether **build beams** run from each builder to its work. This generalises today's Colossus assist.
3. **Spend as you earn.** Their builds and training don't pay up front: each drains Mass and Energy per second while it runs. When drains outrun income plus store, everything slows evenly (stalling). The HUD shows income and drain per second.
4. **Mass Exactors and shields.** Mine works need no crew and upgrade to Mark II (faster, same vein total). The Wardstone becomes the **Ward Generator**: a dome with its own pool that soaks every blow to anything inside until it pops, recharges unhit, and draws Energy.
5. **The Galvanic Colossus.** The experimental moves here: one Ingeneer lays it, streams of assisting builders raise it, every side is told, and walls are pebbles to it (built). New: **tractor claws** lift one unit under 300 hp every 4 s and crush it.

**Keeps:** the grid and conduits (a parody of StarCraft's pylons inside the people), wrought that never heal on their own, Overcharge in ley storms, Refine (renamed **Fabricate**), the Cistern Golem (renamed **Fat Golem**).
**Drops:** the Drawer (harvesters belong to the Gnash), so Cisterns pay more again; crews at mine works.
**Shared view work in this step:** the strategic zoom draws units as type icons on the war table, for every people.

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Wellwrought | **The Supreme Council** | the supreme commander |
| Resources | gold · aether | **Mass · Energy** (their HUD's words) | |
| Worker | Tender | **Ingeneer** | the engineer, medieval spelling |
| Melee | Pier Guard | **Mech Mason** | the light assault bot |
| Seat and tiers | Wellhouse → Undercroft → Council Seat | **Wellhouse → Mark II → Mark III** | tech 1, 2, 3 |
| Mine works | Sluice Works | **Mass Exactor** | the extractor |
| Shield | (Lionguard's Wardstone) | **Ward Generator** | the shield generator |
| Golem | Cistern Golem | **Fat Golem** | the fat mobile factory |
| Champion | Councillor Ashlar | **Supreme Councillor Ashlar** | the armoured commander |
| Ultimate | (Lionguard's Colossus of Saint Oswy) | **Galvanic Colossus** | the galactic colossus |

**Economy:** Mass Exactors (no crew, dry); Energy from Cisterns and Fabricate; supply from the seat (6) and Cisterns (8); spend as you earn.
**Counters:** cut the grid; raid unmanned Exactors; kill Ashlar from beyond 5 tiles; pop shields with burst; rush the Colossus scaffold.
**AI plan:** idle Ingeneers assist the busiest factory; never stall below 90%; Ward Generators over the core and the front; lay the Colossus at about 18:00 with every Ingeneer on it; Ashlar builds forward and stays out of fights.
**Art:** build beams; the Ingeneer; the Mech Mason; the Ward Generator dome; the Colossus recut from cathedral stone to verdigris bronze with a ley core; Mass and Energy on the HUD.

### As built, stage 1 (2026-12-02)

- **The Galvanic Colossus and the Ward Generator** came over from the Lionguard. Both are in the Council's advanced build menu, and the Colossus needs only the Mark III Wellhouse. Its code is still `src/core/Lionguard.ts` (`colossusLaid`, `assistColossus`, `colossusRise`, `colossusTick`). It now spawns for its builder's people and announces the Council. The Ward Generator keeps the Wardstone's dome for now: 40% off blows struck from range, drawing aether.
- **Assist:** an Ingeneer sent to a site that already has a builder works it from beside it, adding its own rate (up to eight), as Serfs once raised the Colossus. The AI sends idle Ingeneers to the nearest site going up.
- **Mass Exactors:** mine works need no crew; each yields what a full crew would (23 gold a second). Stage 2: it drains its vein as fast as it pays (`Veins.drawGold` takes the larger of the works' own pace and what it pays). Before, a crewless Exactor drained only the bare works' 7 a second while paying 23, so the Council's veins held over three times what anyone else's did.
- **Mark II** (stage 2): each Exactor researches its own Mark II (800, 40 s, once a Wellhouse Mark II stands). It then pays half again (34.5 a second) and empties its vein as much sooner: the vein holds no more. The upgrade is a `local` research (`ResearchDef.local`): it marks the one building (`Building.mark2`, `Well.ts markExactor`), never the side. The AI upgrades any Exactor with more than 8,000 gold left in its vein (`exactors.marked` in the gate).
- **No Drawers:** the Drawer, its `draw` order and the aether pools a storm left are removed; Cisterns pay the design's half again (×1.5) once more.
- **Spend as you earn** (stage 2, `src/core/Flow.ts`): nothing is paid up front. Each step of a site rising or an order training pays its share of the cost, Mass and Energy together. The share a side may pay this tick is what it holds against what it asked for last tick, so everything rising slows by the same ratio when the store runs dry (stalling). A cancel gives back what was paid (a site, three-quarters of it). The top bar reads `store +income −drain` and turns red while stalling.
- **The Ward Generator's pool** (stage 2): the dome soaks every blow struck from range at allies under it, up to 1,200, then pops. Unhit for 5 s it fills again at 30 a second. It draws 0.15 Energy a second and is down with none. Melee walks in under it. Its panel shows the pool.
- **Assist** (stage 2, `src/core/Assist.ts`): right-click a friendly factory with Ingeneers and they stand by it; its queue runs half its pace faster for each, four at most (and pays as fast, under spend as you earn). Right-click an Ingeneer with another and the helper copies its task: the site it raises, the factory it helps, or else it keeps close. One order on the wire, `assist`. The AI sends idle Ingeneers to the nearest site, else to the factory with the longest queue (`factory.assisted` in the gate).
- **Build beams** (stage 2): a placeholder trail of aether motes from each Ingeneer working a site from beside it (`Effects.buildBeams`, view only).
- **Names:** the Supreme Council, Ingeneer, Mech Mason, Wellhouse Mark II and Mark III, Mass Exactor, Ward Generator, Fat Golem, Supreme Councillor Ashlar, Galvanic Colossus. The top bar's gold and aether read Mass and Energy on hover.
- **Tractor claws** (stage 2, `colossusTick` in `Lionguard.ts`): every 4 s the Colossus lifts one foe it can see within 3 tiles that has under 300 hp and crushes it, through the usual damage path (a Ward Generator's pool or a Company's cover takes it as any blow). The claws pick their mark with `findTarget`'s new filter. A placeholder aether burst marks the crush.
- **Tests and counters:** `tests/well.test.ts`. Counters: `sites.assisted` (Ingeneer-seconds), `colossus.laid`, `factory.assisted`, `exactors.marked`, `claws.crushed`.
- **Not built yet:** the strategic zoom's icons.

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

- **StarCraft II's pylons** (the grid).
- **Total Annihilation's Commander** (Ashlar).
- **Command & Conquer's harvester** (the Drawer).
- **Protoss-style** few-but-elite armies.

## Lore fit

When the last council drank the Crown, a few hundred apprentices refused, one sworn to each ley stone by custom. They are the **Undrunk**. They bound themselves into their stones to wait, and their **wrought** (stone-and-bronze constructs built to tend the wells) kept walking the empty Vale for six centuries, mending stones nobody used. That is why the stones still stand; but a stone only gathers aether, and only a living hand can draw it, so the Vale soured anyway. The Swell warmed the stones and woke the Undrunk.

- **They want** every well in the Vale sealed and drawn properly, by them.
- **Their rival is** the Chapel of Light, which wants the same thing, so the Lionguard hate them most.
- **They hate** the Rimebound, who want the Vale's magic burned and whose Mouth waited at the crack the council made.
- **They pity** the Thornwild, their oldest kin.
- **They think** everyone else is a plumbing disaster.

How the mechanics read in lore:
- The **Undrunk Cloister** is built over a stone and wakes its sleeper: each caster trained is one fewer asleep.
- **Call the Storm:** Ashlar can't summon Thurl. She vents every sluice on the nearest stones at once; the plume draws the Cold, the Cold presses, and Thurl comes to fight it. It's the most dangerous thing an Undrunk does.
- **Shattering:** when Ashlar falls she burns everything she holds at once, and her stone takes her back to rebuild her. While it does, her grid is dark.

## Core mechanics (`src/core/Well.ts`)

1. **The grid.** Their buildings, other than the hall, mine works, ley wells and conduits, must be placed within 6 tiles of a **powered node**.
   - Nodes are halls, ley wells and **Conduits** (new, 1×1, 150 gold, 120 hp).
   - A conduit is powered when it is within 8 tiles of another powered node, in a chain back to a hall or a ley well. The grid is a flood fill, recomputed only when a node is built or dies.
   - An unpowered building pauses its production and research, and its weapon falls silent.
2. **Wrought, not born.** Combat units are constructs.
   - They take supply from power, not farms: each hall gives 6 and each ley well 8. There are **no farms**.
   - They never heal on their own; Tenders repair them like buildings (a new repair-a-unit order).
   - They leave no corpses.
3. **Overcharge.** During a ley storm, their units move and strike 25% harder, their towers never misfire, and their wells pay ×3 instead of ×2.

**Economy:** units cost about half the usual gold plus a lot of aether, and ley wells pay +50% for them. Every well is also grid, so every well is a target.

**Refine** (built; the coordinator's decision of 2026-12-01). A Cistern can be set to refine (its command card, F): every second it turns 20 gold into 5 aether while the gold lasts (`REFINE` in defs.ts, `refine` in Well.ts, the `refine` command). Before it, the AI banked 50k gold it had nothing to spend on, because every wrought costs aether. Now gold is never dead, and aether stays the scarce thing that defines them. Stage 2 (2026-12-03): a Wellhouse refines too (Fabricate), and each refiner turns five times the gold at the same 4:1 price. At 4 gold a second, two Cisterns turned a fifteenth of a grown economy's gold, so the AI banked 10,000 to 17,000 while its factories waited on aether. The AI refines everywhere while it holds more than 600 gold it isn't saving for anything, counts what it can refine when deciding how many Wrighting Floors to run, keeps an Ingeneer or two beyond its crews to build and assist (`Plan.builders`), and turns banked gold into more Floors as the other peoples do.

**Night:** neutral. **Magic:** engineered (wards, siphons, undertows). **Map twist:** they own the **ley storm**.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Tender | An apprentice in a leather apron. Builds, and repairs buildings and wrought (wrought at 2×). |
| `melee` | Pier Guard | A stone soldier: 140 hp, armour 6, speed 1.1, 350 gold + 40 aether. |
| `ranged` | Spout | Scalding ley-water that hits every foe in a 3-tile line. Range 4, slow. |
| `cavalry` | Strider | A long-legged bronze walker. Speed 2.2, hits air and ground, light armour. |
| `siege` | Ley Lance | A beam with range 8 whose damage climbs ×1 → ×3 over 4 s on one target. |
| `caster` | Undrunk | **Ward** (allies in 1.5 tiles absorb the next 60), **Siphon** (spell2: drains 50 aether from each foe caster in 2 tiles), **Undertow** (spell3: drags foes in 2.5 tiles to the centre). |
| `golem` (new) | Cistern Golem | 600 hp, armour 8, slow, from the Golem Pit. A walking powered node (6 tiles) that refills nearby Undrunk from its 200-aether store. |
| `air`, `scout`, `sapper` | Kite Engine, Sounding Kite, Burst Cistern | Shared stats. |

**Buildings and defences.** Wellhouse → Undercroft → Council Seat; Conduit; Cistern (`leywell`); Sluice Works (`mineworks`); Wrighting Floor (`barracks`); Mason's Lodge (`mill`); Bronze Kiln (`smith`); Strider Gantry (`stables`); Undrunk Cloister (`arcane`); Kite Loft (`aviary`); Golem Pit (`workshop`). No `farm`, no `chapel`.
- **Spillgate** (`tower`): a 2×2 beam tower with range 8, 1 aether a shot, dark when unpowered or dry.
- **Coping Wall** (`wall`): carries power, so a wall run counts as a conduit chain.

## Champion and ultimate: Councillor Ashlar, the Commander (Total Annihilation)

The last Undrunk councillor **starts the game on the field** beside the Wellhouse.
- She builds anything a Tender can at 4× speed, repairs wrought at 3 hp/s, and fires a weak bolt (range 4). 900 hp, armour 5, speed 1.2.
- **Sluice Lance** (the D-gun): a 2-tile-wide blast in a 5-tile line that deals 400 to every ground unit in it. 60 aether, recharges in 20 s.
- **Call the Storm:** the next ley storm begins in 20 s, announced to all as usual. Once per 8 minutes.
- **When she falls** she shatters: 600 to everything within 5 tiles, friend and foe, and every Wellwrought building is **unpowered for 90 s**. She can be re-woken at the Council Seat after 4 minutes (1500 gold + 400 aether).

## Homage: the Drawer (C&C harvester)

A slow construct that fills at ley stones and at the aether puddles a ley storm leaves behind, and walks the aether home to a Cistern. Their aether rides on it.

## Counters and weaknesses

- **Cut the conduits.** A broken chain silences everything beyond it.
- **Swarm them:** very few units, slow to replace, and no healing without Tenders.
- **Kill Ashlar from range:** more than 5 tiles off, out of her death-burst.
- **Raid wells and Drawers:** their aether and their supply.

## AI plan

Its own plan file beside `src/ai/WildAI.ts`:
- lay conduits along safe lines and keep a spare chain;
- hold the army until a ley storm, then strike;
- park the Cistern Golem behind the line as a power backup;
- keep Ashlar building and out of fights.

## Look and sound

- **Palette:** pale limestone and verdigris bronze, with cyan aether in the seams. Faction colour verdigris `0x2f9c8f`, accent pale stone `0xd8d0b8`.
- **Silhouettes:** square, arched and symmetrical. Ducts and sluice-gates; wrought are blocky with a glowing slot for a face.
- **Voice:** the wrought speak in tones. The Tenders and the Undrunk talk like engineers at a sluice: "Flow is good." "Pressure holding." "Someone has built a well wrong. Again." Undrunk take mason's words as names: Ashlar, Corbel, Plinth, Lintel, Coping, Culvert, Sett, Quoin. The player is the **Keeper**.

## As built

Where it lives:
- **Mechanics:** `src/core/Well.ts`: the grid (`GRID`), Overcharge and the wells' pay, the Spillgate's aether, the Spout's line, the Ley Lance's ramp, mending, the Ward, Siphon and Undertow, the golem's store, and Ashlar (`ASHLAR`: waking, Sluice Lance, Call the Storm, shattering).
- **Hooks:** `Game` (spawn, building complete, deaths and Ashlar's shattering, placement, the wells' pay, the supply warning, Ashlar at the start); `Unit` (the `mend` order, Ward's soak, Overcharge on speed and blows, the Spout's jet, Ashlar's 4× building, her and the golem's tick); `Building` (no power, no work and no weapon; the Spillgate's aether; no storm misfire; Ashlar's re-waking delay); `Weather.hasten` (Call the Storm); `Combat.cast`; one new order on the wire (`mend`).
- **AI:** `src/ai/WellAI.ts`, hooked into `AI.ts` the way `WildAI` is.
- **Art:** `src/pixel/wellUnits.ts` (figures on the doll kit; the golem recut from the troll's frame; the Strider's walker; the Ley Lance drawn as its own engine, `lanceFrames`; the Sounding Kite, a box kite on a sounding line, with the other hand-drawn scouts in `mwUnits.ts`); the Kite Engine is the 'kite' style in `flyers.ts`, drawn by the art session and `src/pixel/hero/well.ts` (the Conduit, the Cistern and the Spillgate drawn by hand; the other buildings and the Coping Wall are the Lionguard's recut in limestone under verdigris copper). How the grid reads is `src/ui/PowerOverlay.ts`, view only (see *The grid on screen* below).
- **Determinism:** `src/determinism.ts` check 1d: a barracks powered only through a conduit, and a second barracks powered only through a conduit linked through the first, train while Lionguard knights cut the first conduit (both stop: the cut floods downstream), then a Tender raises it again (both resume), with Ashlar calling the storm and a Tender mending a wrought; then Ashlar falls and shatters, and the barracks stands dark for exactly 90 s before it works again. Watched from either side, three minutes long. It passes in Chromium and Firefox.

**The grid in the sim.** Nodes are seats of power and Cisterns (always live) and conduits and Coping Walls (live within 8 tiles of a live node, by footprint gap). The live set is a flood fill run only when a node is spawned, completes or dies, and each building's coverage is cached against it. A Cistern Golem powers what stands within 6 tiles of it, checked only for buildings the grid misses. Unpowered: production, research and upgrades pause, a tower's weapon stops, and its smoke and sparks go out. Mine works, Cisterns, conduits and walls never need power. A conduit or wall reports itself unpowered (`powered()`) when it links to nothing, which only changes how it looks. Distances are footprint gaps in whole tiles (0 = touching): a 3×3 building is on the grid when any of its tiles is within 6 of a live node. Each side has its own grid: an ally's conduits don't power your buildings, as in StarCraft II. A conduit under construction is not live until it is finished. A conduit sees 9 tiles, as far as it links, and a Cistern 7, its field. Before this (to 2026-12-01) they saw 3, so the far half of every field and every full-length link lay in unexplored fog, where placement is refused. That was most of what "the pylons don't work" meant.

**The grid on screen** (`src/ui/PowerOverlay.ts`):
- **The field:** a faint aether wash with a thin bright edge, on explored ground. It shows while placing a building that needs power (the 6-tile field), while placing a conduit or wall (the 8-tile chain reach, plus the conduit's own prospective 6-tile field, dimmer, around its ghost), and while a hall, Cistern, conduit or wall is selected. It is redrawn only when the live set changes (or four times a second near a walking golem): two instanced draws.
- **Placement:** a building refused off the grid says "Off the grid: build within 6 tiles of a live Conduit". A conduit laid out of reach is allowed, so a chain can be laid ahead, but warns that it links to nothing yet.
- **Off the grid:** a building that needs power and lacks it, or a conduit that links to nothing, is drawn dimmed with its night windows out, under a pulsing struck-through bolt (one instanced draw; walls only dim). The HUD panel says "Off the grid:" and why (raise a conduit, no live node in reach, or Ashlar's blackout with its seconds left).
- **Notices:** "Wrighting Floor is off the grid" (or "N buildings are off the grid") when a cut takes buildings that had power, then "The grid is whole again" when they are all back. Held during Ashlar's blackout.
- **Proof:** the verify-crown `grid` journey (`.claude/skills/verify-crown/features/wellwrought-grid.md`).

**Where it differs from the design above (balance and play, 2026-11-30):**
- **Tenders take no supply:** they are apprentices, not wrought. Supply is for fighting machines, from halls (6) and Cisterns (8), plus villages.
- **Pier Guard:** 125 hp, armour 5, 375 gold + 60 aether (design: 140 hp, armour 6, 350 + 40). At the design's numbers they won about 70% of games against every people.
- **Spout:** 70 hp, armour 2, range 4, a 2 s jet, 290 gold + 70 aether. Its line runs from a tile short of the target to two beyond, about a tile wide, and hits everything on the ground in it.
- **Strider:** 110 hp, armour 1, speed 2.2, range 3, hits air and ground, 340 gold + 90 aether. A wrought rides in the seat of a bronze walker carried high on four thin jointed legs, splayed like a water-strider's.
- **Ley Lance:** 160 hp, armour 4, range 8, a 22/6 beam every 1.5 s that climbs ×1 → ×3 over 4 s on one target (the lock drops after 3 s without a shot), 400 gold + 160 aether.
- **Undrunk:** 80 hp, 450 gold + 200 aether. Ward costs 60 aether and lasts up to 30 s; Siphon costs 20; Undertow costs 110 and pulls each foe three-quarters of the way in, onto open ground only.
- **Cistern Golem:** 600 hp, armour 8, 700 gold + 300 aether, 3 supply. Its store gives 4 aether a second to each Undrunk within 3 tiles and refills at 2 a second while it stands on the grid.
- **Councillor Ashlar:** 900 hp, armour 5, bolt range 4, speed 1.05 (design 1.2: slowed with the pacing pass), 200 aether. She mends wrought within 5 tiles at 3 hp/s. Sluice Lance hits friend and foe alike, as the design says; the AI only fires it down a line with none of its own. Re-woken at the Council Seat for 1500 gold + 400 aether, four minutes after she falls.
- **Spillgate:** 320 hp, armour 15, 450 gold + 50 aether, range 8, a 16/6 beam every 1.6 s.
- **Coping Wall:** 110 hp, 100 gold.

**The AI** (`WellPlan`): claims Cisterns before more veins (they are supply and aether both) and keeps up to eight; lays conduits out from live nodes ahead of the buildings that need them (Ashlar lays them when she is free); sends idle Tenders to mend hurt wrought near the hall; keeps Ashlar home; trains golems and re-wakes Ashlar; waves need about 60% of the usual size (40% in a storm) and a smaller share of the foe's numbers; the Undrunk ward knots in a fight, siphon foe casters and pull clumps together; Ashlar calls the storm on a fight already joined.

**Balance log** (AI vs AI, normal, 24 games a matchup, `tools/balance.mjs --fa well,<f> --max 50 --seed0 100`; wins Wellwrought–foe, timeouts at 50 minutes):

| Step | vs Lionguard | vs Tuskborn | vs Thornwild | vs Rimebound | vs Companies |
|---|---|---|---|---|---|
| Design numbers | 15–6, 3 t/o | 15–7, 2 | 17–5, 2 | (not run) | (not run) |
| Pier Guard 125 hp, armour 5, 400 + 50; Spout 300 gold | 15–7, 2 | 14–9, 1 | 12–8, 4 | 22–1, 1 | 14–7, 3 |
| Costs moved onto aether (Pier Guard 300 + 90, Spout 250 + 100, Strider 300 + 120, Lance 400 + 200) | 4–18, 2 | 3–19, 2 | 4–20, 0 | 7–3, 14 | 4–18, 2 |
| Halfway (350 + 70, 275 + 80, 325 + 100, 400 + 175) | 8–16 | 9–15 | 7–13, 4 | 14–0, 10 | 12–10, 2 |
| 375 + 60, 290 + 70, 340 + 90, 400 + 160 | 11–12, 1 | 11–12, 1 | 12–11, 1 | 20–3, 1 | 10–12, 2 |
| Same, on main after high ground, formations and the Rimebound retune (2026-12-01), no Drawers | 11–13 | 11–12, 1 | 11–10, 3 | 10–5, 9 | 8–12, 4 |
| The Drawer added, Cisterns still ×1.5 | 16–5, 3 | 16–4, 4 | 19–3, 2 | 20–0, 4 | 17–6, 1 |
| Drawer, Cisterns ×1.0 | 7–14, 3 | 7–12, 5 | 8–9, 7 | 13–4, 7 | 7–16, 1 |
| Drawer, Cisterns ×1.25 | 13–8, 3 | 13–10, 1 | 17–5, 2 | 16–5, 3 | 11–11, 2 |
| **Now:** Drawer, Cisterns ×1.1 | **10–10, 4** | **10–11, 3** | **10–13, 1** | **13–5, 6** | **7–12, 5** |

Against the Rimebound after their own retune (2026-12-01): **14–6, 4 timeouts** (seeds 100–123) and **12–4, 8 timeouts** (seeds 200–223). With Ashlar never calling the storm the first set goes 12–8, so Call the Storm is worth about two games in 24 against them: the designed counter (the Rimebound are weak to ley storms), not an accident. The 20–3 above was their first pass. A sim step with Wellwrought on the field costs the same as without them (0.21–0.34 ms against 0.22–0.38 ms for Lionguard–Tuskborn, 160–210 units, headless at minute 18).

**The Drawer** (`drawer`, trained at the Wellhouse: 450 gold, 220 hp, armour 4, unarmed, speed 0.85, 1 supply). It has its own order (`draw`) and goes back to it whenever it is left idle:
- it fills at the nearest free ley stones (4 aether a second) or, better, at an aether pool (10 a second; it weighs a pool at half the walk), up to 100;
- it walks the load to the nearest Cistern (or a seat of power) and pours it into the treasury;
- when a storm passes, a Drawer trickling at the stones turns to the fresh pools.
- **Pools** (`puddle`, neutral, block nothing): when a ley storm passes, two lie within 3–6 tiles of every ley stone and well, 120 aether each, placed with the seeded random stream; last storm's pools dry up. Only in games with a Wellwrought side, so other matches draw nothing from the stream.
- **Cisterns pay the Wellwrought ×1.1, not the design's ×1.5:** the rest of their aether rides on the Drawers, as the design says. With ×1.5 and Drawers on top they won about 80% of games.
- The AI keeps a Drawer for every two Cisterns, up to three, and never sends them with a wave.

**Not built yet:** the Wellwrought's own death and impact effects (they borrow the Lionguard's row in `factionFx.ts`); recorded voice; bespoke drawings for the recast buildings.

## Open questions

- Should the grid also be the design's old "ley power" for every people, or stay theirs alone? (Theirs alone keeps it an identity.)
- Supply from wells could choke them early: does the hall's 6 cover the opening?
