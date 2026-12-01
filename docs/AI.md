# The computer player

How Crown's AI plays, and why. The AI is a set of habits every competent player has, plus a small plan for each people that says how a good player plays *them*. It grew by patches (wave bars, yield rules, all-ins) until it stood around; this design replaces the patches.

The AI is single-player only, but it runs in the sim. It uses `srand()`, `dmath` and unit commands, and it sees only what its side has seen (`Intel`). The AI-vs-AI determinism check and the balance sim depend on that.

## Measuring it

`node tools/balance.mjs --idle` (or `/?sim=…&idle=1`) samples each side every 10 s (`src/simIdle.ts`) and reports:

- idle workers;
- idle soldiers, not counting a deliberate hold;
- the share of soldiers idle for more than 20 s;
- gold banked after minute 8;
- the share of time at the supply cap;
- when the first soldier appears;
- production buildings with nothing queued;
- army and worker counts at minutes 6, 12, 18 and 24.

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
| **Workers are trained to need.** | The hall trains workers until the crew slots of every works, well and site going up are filled, plus two builders. |
| **Production never stops while there is gold.** | Every production building keeps one unit queued (two when gold is plentiful). Gold that piles up becomes another production building. |
| **Supply runs ahead of the cap.** | Farms (or wells, for the Wellwrought) are raised when free supply falls below what the production buildings will use in the time a farm takes to rise. Two can rise at once. |
| **Expansion is on a schedule.** | Home veins first, then the next safe vein about every five minutes. A far vein gets an escort. |
| **It scouts.** | One quick soldier looks at the foe's start by about minute 2, then makes a round of the veins, villages and stones. An air scout takes over once there is one. What it sees feeds `Intel`, which feeds counter-picks and the choice of target. |
| **Soldiers are in groups with missions.** | Every soldier belongs to one group: **guard** (home, a small deliberate hold), **army** (the field force), **raid** (quick units), or **scout**. The army always has a mission: defend, push, take an objective (a village, a lair, a ruin, a guarded vein, a foe's outlying works), escort an expansion, or regroup. A new soldier joins the army, or the guard while the guard is short. |
| **It retreats from a losing fight.** | Each group weighs its own strength against the foes near it (spatial query). Losing badly, it falls back to its people's safe ground and rejoins. |
| **It spends gold rather than banking it.** | The only gold held back is for something planned: a tier, a champion, an ultimate. Anything else is spent on units, production buildings, research and towers. |
| **It answers what it sees.** | Unit choice is the people's own mix, weighted by `counterValue` against the census of foes seen (`docs/COUNTERS.md`). |
| **It concedes a lost game.** | It yields when its seat has been gone a while and it has no army and no hope of rebuilding (unchanged). |

**Strength** is the gold-and-aether cost of a group's units, scaled by their health. The army pushes when its strength is above the people's **push share** of the foe's strength as last seen (`Intel`), or when it nears full supply.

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

- **Opening:** a mine works and a Barracks together, then a Mill. A Watchtower and a Wardstone over the approach by minute 6. The Keep at about minute 5.
- **Timing:** pushes **by day** at 0.85 of the foe's strength. At dusk the army comes home to the tower line, because lanterns give it away at night.
- **Mechanic:** halberdiers in front, longbows behind a Wardstone, Mangonels for towers. They take villages and hold them.
- **Champion and ultimate:**
  - the Lion Knight leads every push and breaches the nearest tower or seat;
  - a Herald walks at the foe's seat whenever one is spare;
  - two Friars sing at the dearest foe in reach;
  - at the Castle they lay the Colossus, four Serfs raise it, and the next push walks behind it.
- **Fears:** night raids, magic on knights, and long wars. A guard tower at each new works.

### Tuskborn: the night raiders

- **Opening:** Barracks first. Marauders out by minute 2 to harass, then a mine works.
- **Timing:** the army pushes at **dusk and through the night** at 0.7 of the foe's strength, and is home by full day (half-blind in the sun). By day it raids with Tusk Riders and takes lairs.
- **Mechanic:** cheap bodies that heal on kills, so they keep fighting, and the raid group never stops. Hexers raise the fallen in big fights.
- **Champion and ultimate:** the Old Tusk drums in the thick of every push. The Great Tusker leads the late pushes, never beside the foe's fire casters.
- **Fears:** daylight, Wardstones and walls, and fire on the Tusker.

### Thornwild: the ambush in the woods

- **Opening:** two groves and a Hunting Lodge together, then a mine works. Groves are the economy, so their first soldier comes a little later.
- **Timing:** the army waits **hidden in a deep wood** between the homes; that's its hold. It strikes at **dusk and dawn** at 0.6 of the foe's strength, and falls back into the woods, not to the hall.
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

- **Opening:** a Long Hall and a Frost Pit, then a Rime Spire toward the foe by minute 4.
- **Timing:** the rime creeps forward with Spires and Wearers, and the army fights on its edge. It pushes only in **calm weather**, at 0.7. When a storm breaks, everything shelters on the rime.
- **Mechanic:** a Spire at the front every few minutes, so the battle line moves toward the foe. Retreats go to the rime, where Rimebound mend and foes slow.
- **Champion and ultimate:** Hild with the army, Long Winter when foes close in. The Mouth's Hand is called onto the spire nearest the foe's army.
- **Fears:** ley storms, losing Spires, and quick raiders on the Pale Hands.

### Wellwrought: the storm hammer

- **Opening:** two Cisterns (supply and aether) and a conduit line, then the Wrighting Floor.
- **Timing:** a few heavy wrought. The army waits at home (that's its hold) and strikes when a **ley storm** breaks, at 0.45 (0.35 in a storm). Ashlar calls the storm when the army is ready.
- **Mechanic:**
  - hurt wrought come home and Tenders mend them, since they never heal alone;
  - a Spillgate guards each Cistern;
  - surplus gold becomes more Cisterns and Golems, never a bank.
- **Champion and ultimate:** Ashlar stays home building and only lances what comes near. The Cistern Golem walks behind the line as a powered node.
- **Fears:** swarms, cut conduits, and raids on wells.

### Free Companies: the mercenaries

- **Opening:** a Muster Post first. Sellswords take the nearest lair by minute 4 for its bounty and brood.
- **Timing:** always fighting something. The army hunts lairs and monsters and raids with Outriders. It pushes at 0.6 when ranks and bounty give it the edge.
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
| Raids | no | yes | yes, two groups |
| Casts spells | 60% of the time | always | always |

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
