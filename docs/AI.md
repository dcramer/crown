# The computer player

How Crown's AI plays, and why. The AI is a set of habits every competent player has, plus a small plan for each people that says how a good player plays *them*. It grew by patches (wave bars, yield rules, all-ins) until it stood around; this design replaces the patches.

The AI is single-player only, but it runs in the sim. It uses `srand()`, `dmath` and unit commands, and it sees only what its side has seen (`Intel`). The AI-vs-AI determinism check and the balance sim depend on that.

## Measuring it

Every behaviour below is measured in the sim, headless and in Node, so a change to the AI can be checked in minutes.

**Minutes here are game minutes**, the sim's and the HUD clock's: the AI's timings (first soldier, minute 8, the scouting minutes) stay in them. A player at Normal sees a game minute pass in about 43 real seconds (docs/TEMPO.md). The game-length target is **20–35 real minutes** (28–49 game minutes), and the sims' default cap is an hour of real time (84 game minutes): the lengths below written before 2026-12-01 were judged in game minutes, so "games run long" there was judged in the wrong unit.

| What | Command |
|---|---|
| The idle report on any pairing or map | `node tools/balance.mjs --fa crown,horn --games 24 --idle [--map winter] [--trace]` |
| The scenario sims, judged against the targets | `node tools/ai-report.mjs [--scenario turtle,rush] [--games 6] [--max 30] [--timeline --json out.json]` |
| A map feature's usage counter on its own map | `node tools/ai-report.mjs --scenario duel --map winter --games 4 --max 20` (`2v2` for a four-seat map, `3v3` for the Mirefields) |
| The CI gate (in `npm run ci` and the CI workflow) | `npm run ai-gate` (`tools/ai-report.mjs --quick`: duel, turtle, rush, the 2v2 and the free-for-all, two 12-minute games each, plus `long`: every people for 22 minutes, so a bank or a cap that only shows late fails) |
| Watch any scenario game in the browser, at speed | `/?watch=<scenario>&i=<game>&seed0=100&speed=4` on any server, e.g. `npx vite --port 5201`, then `http://localhost:5201/?watch=rush&i=1` |
| Every pairing on every map, with confidence and the idle report | `node tools/matrix.mjs` (docs/BALANCE.md) |

**The idle report** (`src/simIdle.ts`) samples each side every 10 s:
- idle workers while there was work for them (a crew place free, a site to claim or clear), and apart from them, idle workers with nothing left to work once the map's veins are spent;
- soldiers truly idle, and soldiers holding on purpose (the guard at its post, a squad standing on a village or ruin to take it, recruits gathering to go out together, a people's own hold), as means and as shares of all soldiers;
- the share of soldiers idle for more than 20 s outside a hold;
- gold banked after minute 8, beyond what the AI is saving for something planned (a tier, a champion, the next works);
- the share of time at the supply cap, from minute 2 on (every side starts capped: four workers on a hall's four supply);
- when the first soldier appears;
- production buildings with nothing queued;
- army and worker counts at minutes 6, 12, 18 and 24;
- when the first contact, the champion and the ultimate came;
- the AI's own cost in wall-clock time.

`--trace` adds a line every 30 s per side on what it holds and what each AI group is doing. `--timeline` (in `ai-report.mjs`) adds a row per minute per side:
- workers, busy and idle;
- soldiers by state (idle, holding, moving, fighting, busy);
- each group's mission;
- gold banked and spent;
- supply against the cap;
- production uptime;
- works and wells.

**The scenarios** (`src/scenarios.ts`; game i cycles the AI through all six peoples):

| Scenario | The opponent | The AI must |
|---|---|---|
| `duel` | another AI, on the Vale | not idle |
| `long` | another AI, 22 minutes; three duels seat all six peoples | not idle, and no bank: the Council (Wellwrought) included, now that it can refine |
| `turtle` | a scripted turtle behind six towers that never attacks | not idle, and not lose |
| `wall` | a turtle that walls in its base, home vein included | not idle, and not lose |
| `rush` | two barracks and every soldier at the AI from minute 2.5, again and again | not idle, and not lose |
| `expand` | a fast expander with a token army | not idle, and not lose |
| `2v2` | two AIs, against an AI with a human-like (scripted) ally | not idle |
| `ffa` | four AIs each for itself on the Crowned Ring | not idle |

The scripted players (`src/core/StyleBot.ts`; the turtle and the wall began as the Thornwild session's idle check) play through commands, as a person does. A seat with a bot has no AI (`GameOptions.bots`).

Each AI side passes when, over the whole game:
- idle workers average at most 1.5;
- at most 5% of soldier-samples have stood idle over 20 s outside a hold;
- the first soldier comes by minute 3.5;
- at most 1,200 gold is banked after minute 8, beyond what's saved for something planned (every people);
- at most 10% of the time is spent at the supply cap.

These are the targets below with a little room for a single game's noise. `ai-report.mjs` prints one line per game and a verdict per scenario, and exits 1 on a failure.

**Scenario baseline** (`node tools/ai-report.mjs`, 6 games each, 30 minutes, at 6461711 plus the harness):

| Scenario | Games within the targets | What failed |
|---|---|---|
| turtle | 6 of 6 | |
| wall | 6 of 6 | |
| expand | 6 of 6 | |
| duel | 5 of 6 | the Free Companies' first soldier at 3.7 min |
| rush | 5 of 6 | the Wellwrought at their supply cap (wells are their supply) |
| 2v2 | 3 of 6 | the Free Companies' first soldier; the Wellwrought's supply; soldiers idle over 20 s at 6–9% |
| ffa | 1 of 6 | on the Ring: first soldiers at 3.5–3.9 min, idle workers 1.6–2.2, soldiers idle over 20 s at 6–7% |

A beaten side (no seat of power) stops counting from the moment its seat falls.

**Targets** (Normal, every people):
- under 1 idle worker;
- the first soldier by about minute 2.5;
- no soldier idle for more than 20 s outside a hold;
- under about 600 gold banked after minute 8, unless saving for something planned;
- at the supply cap under 5% of the time.

## What every competent player does

These live in the shared core.

| Habit | How |
|---|---|
| **Workers are never idle.** | A spare worker crews the nearest works or well. If every crew is full, it raises a mine works on the next safe vein, which is expansion. A builder is pulled out of a crew when a job needs one, and goes back when the job is done. No worker is kept in reserve. |
| **Workers are trained to need.** | The hall trains workers until the crew slots of every works, well and site going up are filled, plus one builder. Other builders are pulled out of crews. |
| **Income comes first.** | A free vein on our side of the map (nearer our hall than any foe's start) is the first thing gold is saved for once a Barracks stands, because a works pays for itself in half a minute. One claim of each kind (vein, well) is under way at a time. A site whose builder never got going is skipped for five minutes. |
| **The first production building comes first.** | Until it stands or rises, it's what gold is for (after a farm when supply is out): no worker past the sixth, no second works, no groves. |
| **Production never stops while there is gold.** | Every production building keeps one unit queued (two when gold is plentiful). There is a Barracks for about every 30 gold a second of income (for the Wellwrought, every 3 aether a second), and gold that piles up anyway becomes another. While gold is saved for a tier or a champion, one building keeps training on half the savings until the army has ten soldiers (and not while supply is short: a capped army can't train). |
| **Supply runs ahead of the cap.** | A farm goes up when free supply falls below 4 plus 4 for each production building, and two can rise at once. A farm we can't pay for yet is what the next gold is for. The Wellwrought's supply is their wells. |
| **Expansion is on a schedule.** | Home veins (within 45 tiles) at once, then the next safe vein on a schedule (five minutes at Normal), sooner when workers stand idle. A far vein gets an escort squad. A vein with a monster pack on it is the army's first job: it clears the pack (a squad of two plus one and a half per monster, the guard included) before it thinks of pushing. |
| **Veins run dry, so it expands ahead of them.** | A claim falls due as soon as any works has less than about two and a half minutes of gold left at its draw. A thin vein counts as further off, and no new workers are trained for a works about to collapse. When two or more hands stand idle with nothing to crew, claims reach past the middle, the AI wants two more ley wells, and the army clears the next guarded site at once, push or no push. Raids prefer works with plenty of gold left. |
| **It scouts.** | One quick soldier looks at the foe's start by about minute 2, then makes a round of the veins, villages and stones. An air scout takes over once there is one. What it sees feeds `Intel`, which feeds counter-picks and the choice of target. |
| **Soldiers are in groups with missions.** | Every soldier belongs to one group. The **guard** (15% of the army, two to six) holds a post in front of the hall and answers raids first. The **army** is the field force. The **raid** group is quick units. The **scout** is one unit. **Tasks** are squads split off for a village, a lair, a ruin, a guarded vein or an escort, each given the time it takes to walk there plus a minute and a half. The army always has a mission: defend, clear the next vein, push, take an objective, or regroup. A new soldier joins the guard while it is short, else the army. While the army is out, new soldiers gather at the rally and go out five at a time, so none walks to the front alone. |
| **It retreats from a losing fight.** | Each group weighs its own strength against the foes near it (spatial query). Losing badly, it falls back to its people's safe ground and rejoins. |
| **It spends gold rather than banking it.** | The only gold held back is for something planned: a tier, a champion, an ultimate. Anything else is spent on units, production buildings, research and towers. |
| **It answers what it sees.** | Unit choice is the people's own mix, weighted by `counterValue` against the census of foes seen (`docs/COUNTERS.md`). |
| **It plays with its allies.** | It answers foes at an ally's buildings within 60 tiles of its own hall, as it would at its own. It goes with an ally already pushing the same foe, counting both armies and half its own floor. |
| **In a free-for-all it finishes what it starts.** | It fights the nearest foe, unless another foe's army has been seen broken (under half of its own) with its seat known; that one is finished off first. |
| **A foe's Wonder comes first.** | A standing Wonder's clock is announced to every side. Each AI turns its whole army on it: tasks and recruits included, siege at the Wonder itself, no falling back. Home comes first only for a threat at its own seat with more than 150 s left. Easy wakes to it only in the last two minutes. `tests/wonder-ai.test.ts` has a Tuskborn army raze a fresh Wonder in time; `ai.wonderRaze` counts it. |
| **It concedes a lost game.** | It yields when its seat has been gone a while and it has no army and no hope of rebuilding. After minute 40 it also yields a war it is clearly losing: two minutes running with under a quarter of the strength it has seen against it. |

**Strength** is the gold-and-aether cost of a group's units (aether counts double), scaled by their health. The foe's strength is every soldier this side saw in the last five minutes (`Intel`), plus 500 for each tower it knows of.

The army pushes when its strength is above the people's **push share** of the foe's, plus a floor that grows with each push, or when it nears full supply. A long wait at the rally lowers the bar by up to a third over ten minutes. A push goes for an exposed outlying works when the foe is strong, and for the heart of the base (its economy and seat) when the push is clearly stronger. It comes home when it is losing where it stands, or has bled to a third of what set out.

**Holds.** A field army that isn't pushing, clearing a vein or out on a task holds the front: a post forward of home on the line to the nearest foe (a third of the way, at most 40 tiles out), taken in formation across the approach. That's map control, the first line a push meets, and close to any objective that comes up. Objectives are still taken during a hold.
- The Thornwild hold their wood, and the Rimebound their rime's edge.
- The Lionguard hold home at night.
- Soldiers that come back (from a task, a fight, a reinforcement) take their places in the line.

These are deliberate holds and aren't counted as idle:
- the guard at its post;
- the army holding the front, or regrouping after a fight;
- a squad standing on a village or ruin to take it;
- recruits gathering to go out together.

The idle report counts truly idle soldiers apart from holding ones.

## The peoples

Each people has a plan module (`src/ai/<People>AI.ts`). It supplies:

- an opening;
- a tech list;
- a unit mix;
- its push share and timing;
- its rally and fallback ground;
- what to save for;
- per-think habits for its mechanic, champion and ultimate.

### Lionguard: the slow hammer

- **Opening:** a farm and a Barracks, then the home vein, a Mill, a Watchtower and a Wardstone over the approach. The Keep at about minute 5.
- **Timing:** pushes **by day** at 0.85 of the foe's strength. At dusk the army comes home to the tower line, because lanterns give it away at night.
- **Mechanic:** halberdiers in front, longbows behind a Wardstone, Mangonels for towers. They take villages and hold them.
- **Champion and ultimate:**
  - the Lion Knight leads every push and breaches the nearest tower or seat;
  - a Herald walks at the foe's seat whenever one is spare;
  - two Friars sing at the dearest foe in reach;
  - at the Castle they lay the Colossus, four Serfs raise it, and the next push walks behind it.
- **Fears:** night raids, magic on knights, and long wars. A watchtower beside every works away from the hall.

### Tuskborn: the night raiders

- **Opening:** Barracks first, Marauders out by minute 2, then the home vein and a Mill. The first push goes before the first night, as an early harass.
- **Timing:** the army pushes at **dusk and through the night** at 0.6 of the foe's strength, and only as a real warband (about 4,000 gold of fighters at least): small pushes into a defended line bled them, and the Rimebound took them 3–16 until the floor went up (10–11 after). A push that isn't winning comes home at dawn (they're half-blind in the sun). By day it waits for a clear edge (0.9), and holds off entirely in the minute before dusk. The raid group (up to five) goes whenever there are exposed works.
- **Mechanic:** cheap bodies that heal on kills, so they keep fighting, and the raid group never stops. Hexers raise the fallen in big fights.
- **Champion and ultimate:** the Old Tusk drums in the thick of every push. The Great Tusker comes at the Citadel and walks with the army.
- **Fears:** daylight, Wardstones and walls, and fire on the Tusker.

### Thornwild: the ambush in the woods

- **Opening:** a Hunting Lodge with groves planted beside it (beside every works, well and free site near home, up to two a site). Groves are the economy and cost no crew.
- **Timing:** the army waits **hidden in a deep wood** between the homes; that's its hold. It strikes at **dusk and dawn** at 0.47 of the foe's strength, and at 0.62 otherwise. It waits when twilight is less than 80 s off, and falls back into the woods, not to the hall.
- **Mechanic:**
  - groves on every vein and stone they reach;
  - raids from the woods on works far from towers;
  - druids root clumps and grow thickets across a column.
- **Champion and ultimate:**
  - the Green Warden wakes the wood in every fight;
  - Old Rowan walks at the Castle, and the last pushes march under his glade;
  - Stoneroots eat a tree when hurt.
- **Fears:** detectors (towers, air scouts) and open ground. A wood fight is chosen over an open one.

### Rimebound: the creeping winter

- **Opening:** a Long Hall, then a Rime Spire toward the foe, then a Shard Cutter. Everything is built on their own rime; with no room left, a Spire spreads more.
- **Timing:** the rime creeps forward with Spires (three to six, more as gold piles up), and the army gathers and fights on its edge. It pushes only in **calm weather**, at 0.7. When a storm breaks, a push comes home and everyone off the rime shelters on it.
- **Mechanic:** each Spire goes on the edge nearest the foe, so the battle line moves toward them. Retreats go to the rime, where Rimebound mend and foes slow. The Maw Pit raises Wearers (one, plus one every two pushes) and Cold Maws. The Long Hall leans to archers against heavy armour and to hounds against massed shooters.
- **Champion and ultimate:** Hild with the army, Long Winter when foes close in. The Mouth's Hand is called onto the spire nearest the foe's army.
- **Fears:** ley storms, losing Spires, and quick raiders on the Pale Hands.

### Wellwrought: the storm hammer

- **Opening:** a Cistern on every ley stone it can hold (supply and aether), before any vein, with conduits ahead of the buildings, then the Wrighting Floor and a Mason's Lodge.
- **Timing:** a few heavy wrought. The army waits at home (that's its hold) and pushes at 0.7 in calm weather, or at 0.46 once a **ley storm** breaks. Ashlar calls the storm once the army is fighting.
- **Mechanic:**
  - hurt wrought around the hall are mended by Tenders, since they never heal alone;
  - gold buys Drawers, which carry aether in from free stones: one for every two Cisterns, plus one for every 2,000 gold banked, up to eight.
  - every Cistern **refines** gold into aether (4 to 1) while more than 1,500 gold is banked beyond what's saved for.
- **Champion and ultimate:** Ashlar is the Commander. She clears the pack off the next ley stone within 70 tiles (her lance takes two wargs at once), comes home below half health, and otherwise stays home laying conduits. The Golem Pit raises a Cistern Golem, and another every three pushes.
- **What the map allows:** their supply is the wells they hold and the Wellhouses they raise once the stones run out. Their aether is wells, Drawers and Refine.
- **Fears:** swarms, cut conduits, and raids on wells.

### Free Companies: the mercenaries

- **Opening:** a Muster Post, a Bolt Yard and a Watch Wagon. Lairs come first among the army's objectives, with a band of six (others wait for twelve), for the bounty and the brood.
- **Timing:** always fighting something. The army hunts lairs and monsters and raids with Outriders (up to five). It pushes at 0.6 with a low floor, because ranks and bounty give it the edge. The Muster Post weights Arbalests 4 and Outriders 3, then Lairbreakers and the hired brood.
- **Mechanic:** bounty is income, so a stalled company starves. Fights are picked, not waited for. The camp packs up and runs when its seat is about to fall.
- **Champion and ultimate:** Nell with the army, picking skills in a fixed order. The Second Bridge Company is called against a push on the camp, or else at the foe's seat.
- **Fears:** even fights with nothing to kill, and hunts on its wagons.

## Difficulty

The levels differ in how well the AI decides, not only in what it earns. Income: Hard ×1.35, Easy ×0.8, Normal ×1.

| | Easy | Normal | Hard |
|---|---|---|---|
| Thinks every | 2 s | 1 s | 0.5 s |
| Answers an attack with troops within | 20 tiles | 40 | the whole army |
| Counter-picks from what it saw | no | yes | yes |
| Retreats from a losing fight | no | when the group is half the foe's strength | at two-thirds, and pulls back badly hurt soldiers |
| Focus fire | no | no | yes |
| Workers | 60% of the target | the target | the target |
| Scouts | at minute 4 | at minute 1.5 | at minute 1 |
| Expands every | 8 min | 5 min | 4 min |
| Raids | no | yes | yes, with bands twice the size |
| Casts spells | 60% of the time | always | always |

Measured on Lionguard–Tuskborn (12 games each, sides and peoples alternating): Hard beat Normal 11–1, and Normal beat Easy 12–0.

## Results

Baseline (the old AI) and the rebuild, 12 games each for Lionguard–Tuskborn, Thornwild–Rimebound, Wellwrought–Free Companies, Lionguard–Thornwild, Tuskborn–Wellwrought and Rimebound–Free Companies (seeds 100–111, Normal, 60-minute cap). Each people is averaged over the 24 games it played.

**Baseline: the old AI** (main at 5c35264). Idle workers, idle soldiers and idle producing buildings are means per 10-second sample. "Idle > 20 s" is the share of soldier-samples idle longer than that. "Gold" is the mean bank after minute 8.

| | Idle workers | Idle soldiers | Idle > 20 s | Gold | Capped | First soldier (min) | Idle producers | Army at 6/12/18/24 min | Workers at 6/12/18/24 |
|---|---|---|---|---|---|---|---|---|---|
| Lionguard | 4.4 | 6.7 | 16% | 1308 | 2% | 4.2 | 1.7 | 5/16/26/37 | 14/17/19/20 |
| Tuskborn | 4.3 | 6.2 | 15% | 1943 | 2% | 4.0 | 1.9 | 5/14/23/37 | 14/17/18/20 |
| Thornwild | 4.6 | 5.6 | 16% | 882 | 2% | 5.2 | 1.1 | 2/14/23/29 | 12/17/18/19 |
| Rimebound | 4.9 | 6.7 | 12% | 1341 | 3% | 3.3 | 1.0 | 6/20/33/48 | 12/14/16/19 |
| Wellwrought | 5.4 | 3.8 | 16% | 8352 | 6% | 2.2 | 3.4 | 4/12/20/31 | 13/18/19/17 |
| Free Companies | 4.9 | 5.2 | 14% | 1566 | 4% | 5.2 | 1.1 | 3/11/20/28 | 14/16/17/17 |

Games: a mean of 33.6 minutes (decided), 49 of 72 within 20–35 minutes, no timeouts.

What it shows:
- **Idle workers.** Four or five are idle at every sample. The old AI kept four builders standing at home on purpose.
- **Idle soldiers.** About a third of the army stands idle at any moment. One soldier in six has stood more than 20 s, because waves gathered at a rally point until a count was met.
- **The first soldier is late.** It comes at minutes 4–5, after the works and farms.
- **The Wellwrought bank.** They hold over 8,000 gold, because their units cost aether and gold had nothing to buy.
- **Armies are small.** About 20 soldiers at minute 12–18 on a 200-supply cap.

**The rebuild**, v3 (the full 15-pair table, 24 games a pair, seeds 100–123, so each people is averaged over 120 games):

| | Idle workers | Idle soldiers | Idle > 20 s | Gold | Capped | First soldier (min) | Idle producers | Army at 6/12/18/24 min | Workers at 6/12/18/24 |
|---|---|---|---|---|---|---|---|---|---|
| Lionguard | 0.7 | 0.9 | 2% | 862 | 6% | 2.5 | 1.4 | 9/22/28/35 | 12/15/17/20 |
| Tuskborn | 0.9 | 1.0 | 1% | 660 | 5% | 2.5 | 1.7 | 9/24/29/44 | 11/15/17/19 |
| Thornwild | 1.1 | 0.3 | 0% | 702 | 5% | 2.0 | 1.1 | 8/27/32/35 | 11/15/17/20 |
| Rimebound | 0.9 | 0.7 | 1% | 659 | 5% | 1.7 | 0.8 | 10/28/37/48 | 10/12/14/16 |
| Wellwrought | 0.7 | 0.3 | 0% | 54,114 | 4% | 1.2 | 4.0 | 8/25/32/37 | 13/18/21/23 |
| Free Companies | 0.9 | 0.7 | 1% | 581 | 4% | 3.0 | 1.0 | 7/17/23/32 | 10/15/17/18 |

On v5 (on main), the same report reads:
- idle workers 0.6–1.2;
- idle soldiers 0.6–1.6;
- soldiers idle over 20 s 0–2%;
- gold after minute 8: 534–641 (Wellwrought 48,582);
- capped 4–5%;
- first soldier at minutes 1.3–3.2.

Against the targets:
- **Idle workers:** about 0.7–1.1 (was 4.3–5.4). The Thornwild sit at 1.1, because their Seedtenders plant a grove and walk away.
- **Idle soldiers:** 1–2% of soldier-samples have stood idle over 20 s outside a hold (was 12–16%). An idle soldier is one with no order; most "idle" soldiers now are the moment between one mission and the next.
- **First soldier:** minutes 1.2–3.0 (was 2.2–5.2). The Free Companies' 3.0 is their Muster Post going up after the camp's first works.
- **Gold banked after minute 8:** 580–860 (was 880–1,940). The Wellwrought are the exception: their gold has nothing aether-free to buy. More Drawers and Wellhouses are its only sinks, and the faction's aether economy is a design question for its owner, not an AI one.
- **At the supply cap:** 4–6% (was 2–6%, though the old AI's armies were half the size).
- **Armies:** 32–48 soldiers at minute 24 (was 28–48), and they grow all game instead of stalling.
- **AI cost:** about 2 ms of wall clock per second of game per side (measured on a shared, heavily loaded box), under 0.05 ms per sim step on average.
  - Most of it is the engine planning flow fields for the AI's group moves, the same cost a player's group order pays.
  - So the army re-sends idle soldiers as a group at most every 6 s, and soldiers already at the target strike it directly.
  - Intel answers each question once per sweep.
  - Objectives are listed every 15 s, and reachability is remembered between refreshes.
  - Single updates still spike to tens of milliseconds when several group moves land in one think. Spreading those over frames is the next perf step.

**The 15-pair table.** Wins for the row's people first, then timeouts. Two builds were measured:
- **v3** (the first push, 44549b9).
- **v5** (on main, 6461711), which adds four changes on top of v3:
  - the Free Companies weight their Arbalests 5;
  - the Wellwrought push at 0.6;
  - siege grows with the length of the war;
  - a push stuck on one target for four minutes picks another.

| v3 / v5 | Tuskborn | Thornwild | Rimebound | Wellwrought | Free Companies |
|---|---|---|---|---|---|
| **Lionguard** | 13–11 / 12–8, 4 | 9–14, 1 / 16–8 | 12–10, 2 / 10–11, 3 | 17–7 / 11–12, 1 | 17–7 / 11–11, 2 |
| **Tuskborn** | | 8–15, 1 / 6–14, 4 | 8–12, 4 / 7–14, 3 | 8–14, 2 / 11–11, 2 | 12–11, 1 / 8–14, 2 |
| **Thornwild** | | | 9–11, 4 / 10–9, 5 | 15–5, 4 / 11–7, 6 | 10–13, 1 / 5–19 |
| **Rimebound** | | | | 10–13, 1 / 18–4, 2 | 16–7, 1 / 14–8, 2 |
| **Wellwrought** | | | | | 10–7, 7 / 9–12, 3 |

Totals over 120 games each:

| | v3 | v5 |
|---|---|---|
| Lionguard | 68–49 | 60–50 |
| Thornwild | 63–46 | 48–57 |
| Rimebound | 59–49 | 66–39 |
| Wellwrought | 49–57 | 43–63 |
| Tuskborn | 47–65 | 40–65 |
| Free Companies | 45–65 | 64–47 |

Game length:
- decided games average 35.5 minutes on v3 and 36.6 on v5 (33.6 on the old AI);
- games that reached the 60-minute cap: 29 of 384 on v3, 41 of 384 on v5 (none of 72 on the old AI).

A 24-game pair swings about ±2.5 wins on noise alone, so single pairs moving by three or four between builds mean little. The totals and the timeouts mean more.

**Team play and free-for-all** (measured just before balancing was paused for the faction redesign):
- Thornwild plus Rimebound against Wellwrought plus Free Companies on the Moot went from 0–8 to 8–8 (16 games), once allies defend each other and push together.
- The Hearthmouth's eight-sided free-for-all median went from 58.7 to 49.8 game minutes (about 36 real), once a side finishes off a broken foe before turning on the next.

**Paused for the faction redesign** (the user's call: no balancing until the six homages land):
- The Vale matrix on b3d11ae, with veins running dry, shows the gold-limited peoples moved:
  - Thornwild 2–14 against both the Free Companies and the Wellwrought;
  - Wellwrought–Free Companies 21–2;
  - Lionguard–Tuskborn 19–4.
- These and the pairings above are left for after the redesign. Every per-people plan will be rewritten with its people.
- Movement +12% and +25% are parked on `claude/tempo-movement-12` and `claude/tempo-movement`.
- The strategy and personality layer (rush, timing push, fast expansion, tech and harass strategies drawn per match; tactics that scale with difficulty) is designed into the brief but not started. It sits above the per-people plans, so it survives their rewrite.

**Still open:**
- **Pairings past 15–9 on v5:**
  - Thornwild–Free Companies 5–19;
  - Rimebound–Wellwrought 18–4;
  - Lionguard–Thornwild 16–8;
  - the Tuskborn against the Thornwild, the Rimebound and the Free Companies (6–14, 7–14, 8–14).
- **The Tuskborn are the weakest people under the new core.** On mix alone they went from 4–19 to about even against two peoples. Push timing, push share, the dawn recall and a still heavier spear mix moved nothing further.
- **Timeouts and long games.** Games rarely end before minute 35 when both sides defend well: the Wellwrought's Spillgates and fast rebuilding, and gates on the Winterfold. Pushes trade evenly at a defended line while production refills both sides.
  - The late all-in (after minute 40 nobody falls back) did not end them.
  - Siege-by-time and push retargeting cut the Winterfold's timeouts (4 → 3 of 12) but not the Vale's.
  - **Since v5:**
    - siege now leads a push into a defended line, going for towers within 12 tiles of the army's centre;
    - the AI concedes a war it is clearly losing after minute 40;
    - the Wellwrought refine their gold.

    Timeouts are down in Wellwrought pairs (Wellwrought–Free Companies 1 of 24). Even Thornwild stalemates still reach the cap now and then (4–5 of 24). Mines running dry (another session's rule, coming) is the lever that ends an even war.

**Spectated** (Lionguard against Tuskborn, seed 104, Normal):
- [Minute 11](ai/march-minute-11.png): the Lionguard field army (16 strong, on its third push) marches out in column.
- [Minute 21](ai/push-minute-21.png): a push of 31 led by the Lion Knight reaches a Tuskborn mine works. The Tuskborn army stands to defend it while their raid group of four is out and two squads take a village and clear a vein.

**What moved the balance:**
- **The unit mix is the strongest lever.** The Tuskborn went from 4–19 to 9–11 against the Rimebound, and from 5–19 to 13–11 against the Lionguard, by weighting their spear-throwers 6 to the Marauders' 4. Push timing and push share moved nothing.
- **The Wellwrought were supply-bound, not gold-bound.** Wells are their supply, and the stones run out. Once the stones are gone they now raise extra Wellhouses, and that took them from 30% of the time at the cap to 2%.
