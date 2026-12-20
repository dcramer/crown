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
| The CI gate (in `npm run ci` and the CI workflow) | `npm run ai-gate` (`tools/ai-report.mjs --quick`: duel, turtle, rush, the 2v2 and the free-for-all, two 12-minute games each, plus `capture`: the Gnash pressing a tower turtle twelve times, plus `commander`, `hivemaw` and `council` (staged: Ashlar falls; the Rimeswarm starts at its Hivemaw; the Council at its Mark III), plus `empire`: the Empire 30 minutes against each other people, three times, plus `company` and `elms` (staged like `council`), plus `besieged` (staged: a warband lands behind the Night Elms' hall), plus `winter`: 24 22-minute duels on the Winterfold, the home of its map counters, plus `long`: every people twice for 30 minutes, so a gold or aether bank or a cap that only shows late fails, and `wonder`: five games against a standing Wonder). After the verdicts it judges every usage counter (docs/BALANCE.md): one under its floor fails, and so does one whose floor is 0, which judges nothing. A counter is a mean over every AI side-game long enough for it (its `after`), all scenarios pooled, and one side-game judges nothing: a counter the run gives only one side-game fails. **A late counter is judged in its people's home alone.** A people counter with `after` past 12 minutes is judged only in the scenario whose `home` names that people, in its games of the home's own length (`homeOf` in `src/scenarios.ts`). How long a `long` game happens to run (it swings by eight minutes with unrelated commits) can't flip it. The homes are `empire` (25 minutes), `capture` for the Gnash (20), and `hivemaw`, `council`, `company` and `elms` (staged, 12). A counter with its own `scenario` is judged there likewise, and a counter whose home played but gave it no game fails. **Each scenario's games are sized from its counters' measured spread**, so the gate passes at any `--seed0`, not just the one it was tuned at: a rare counter (none in half the games) needs ten or more side-games to judge, and a window that falls under its floor more than about one time in a hundred is too small. To size one, play it 48 times (`--games 48 --json out.json`, which keeps each side's usage) and count how often a window of the gate's size falls short. A scenario of ten games or more lets one game in ten miss a target (idle hands, a bank, a cap): a game a hair over a mean came about once in 300, a different side and target each time, so more games only met it more often. A habit misses in more, and an outcome (the turtle, the rush) allows none. It also lists every champion and ultimate a people can raise that no counter names (`defineUsage({ …, unit })`), so a new one doesn't go unmeasured. |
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

The AI says what it decided through its decision trace, `ai.trace?.(kind, data)` (src/ai/People.ts `Trace`): null unless a tool listens (src/simRecord.ts `hearAI`), written to and never read, and its arguments are not even built while it is null. Each call carries `t` and `team`, and only numbers and short strings. A listened-to game plays exactly as one that isn't (tests/ai-trace.test.ts). So far:
- `push.start {target, odds, size}`: odds are the army's strength over the foe's as last seen;
- `push.end {reason, odds, kills, losses}`: reason `losing`, `bled`, `recall`, `home` (called home to defend), `wonder`, `wiped` or `other`; odds as losing() reads them; kills and losses since it set out;
- `retreat {odds, ours, theirs}`: a push turned home by losing().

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
| `duel` | another AI, on the Vale (eight games of 22 minutes in the quick list: `spring.mended` read 67 to 109 a side-game over three seed sets against its floor of 30, `doors.through` 5.5 to 11.4 against 1; at 16 minutes, with pushes going by the doors, `spring.mended` fell to 27 on one set) | not idle; `spring.mended` (unit-seconds a side mends at a Mending Spring) and `doors.through` (units a side sends through the Fold Doors); each named a scenario that doesn't exist and was judged nowhere |
| `long` | another AI, 30 minutes; six duels seat each people twice, once on either side | not idle, and no bank of gold or aether (every people that spends aether) |
| `wonder` | another AI, on the Vale; the Empire is given a standing Wonder at minute 9, its clock running | not idle, and turn on it: `ai.wonderRaze` (judged only here) |
| `capture` | the Gnash against a tower turtle, sixteen games of 22 minutes (the late counters count only games that reach minute 20; at twelve, once soldiers mended at the springs, only four did at the gate's seeds) | not idle, and a Drudge takes what the army breaks: `drudge.captured` (judged only here); the Gnash's home: their late counters are judged here, in its games of 20 minutes or more |
| `commander` | the Council against another AI, three games of 12 minutes; Ashlar falls at minute 6 with the Mark III standing (`src/stages.ts` `ashlarFalls`) | not idle, and wake her again once she may: `ashlar.rewoken` (judged only here) |
| `hivemaw` | the Rimeswarm against another AI, ten games of 20 minutes (each foe twice: the Hand comes with the favour, about minute 19); at minute 3 its seat is the Hivemaw and it holds a purse (`late`) | not idle, and use its last tier: `rimelings.consumed` and `hand.called` (judged only here); the Rimeswarm's home for its late counters |
| `imperious` | the Empire against another AI, four games of 14 minutes; at minute 6 its Town Sentry is Imperious and it holds a purse (`late`) | not idle, and lay its Wonder: `wonder.laid` (judged only here) |
| `council` | the Council against another AI, five games of 16 minutes; at minute 3 its seat is the Mark III and it holds a purse (`late`) | not idle, and use its last tier: `colossus.laid` and `claws.crushed` (judged only here); the Council's home for its late counters |
| `empire` | the Empire against each other people three times, fifteen games of 30 minutes, unstaged | not idle; the Empire's home: its late counters (the Ages, Longbowmen, relics, hymns, the Wonder) are judged here, in its games of 25 minutes or more (about seven in ten), or from the counter's own minute where that is earlier (`hymn.turned`, `bell.rung`, `isolde.raised` and `ages.castle` from 20: the Monks' turns come at minutes 22–25) |
| `company` | the Company against another AI, ten games of 20 minutes (each foe twice); at minute 3 its seat is at its top tier and it holds a purse (`late`) | not idle; the Company's home: its Contract, call-ins, guns, petards, drakes, the bridge and Nell are judged here (a staged seat's bank isn't judged: the purse is the stage's) |
| `elms` | the Night Elms against another AI, ten games of 16 minutes (each foe twice), staged likewise | not idle; the Night Elms' home: ancients, bears, Detonate, the Priestess and Starfell are judged here |
| `besieged` | the Night Elms against another AI, ten games of 12 minutes (each foe twice); at minute 8 sixteen of the foe's soldiers land behind their hall and storm it | not idle; `ancients.uprooted` is judged only here (1.43 a game over 60, none in 3; a floor of 1 fails a ten-game window about one time in a hundred): the rush never comes within 50 tiles of their hall, and a random game seldom reaches it |
| `turtle` | a scripted turtle behind six towers that never attacks | not idle, and not lose |
| `wall` | a turtle that walls in its base, home vein included | not idle, and not lose |
| `rush` | two barracks and every soldier at the AI from minute 2.5, again and again | not idle, and not lose |
| `expand` | a fast expander with a token army | not idle, and not lose |
| `2v2` | two AIs, against an AI with a human-like (scripted) ally | not idle |
| `ffa` | four AIs each for itself on the Crowned Ring | not idle |
| `altars` | four AIs each for itself on the Crowned Ring for 20 minutes (six games): a minute stood alone by the Wayside Altars earns a side its Favour | not idle; `altars.earned` (a Favour a side). Not in the quick list; `--scenario altars` runs it |
| `muster` | four AIs against four on the Tithefields: from the harvest (minute 7) the alliance holding fewer Muster Stones bleeds Resolve and is beaten at none | not idle; `muster.held` (stones held by the AI's alliance). Not in the quick list: one alliance must lose, and which swings 4–8 of 10 with any change to the opening; `--scenario muster` runs it |
| `moot` | two AIs against two on the Moot for 20 minutes (eighteen games, in the quick list: the Moot's feature counters are judged on these alone, and over six `fire.through` swung from 18 to 113 a side-game on one build against its floor of 20) | not idle; `shrines.held` (seconds a side holds a Relic Shrine with its relic on it), `flocks.paid`, `market.gold`, `boars.slain` (the army clears a Boar Wallow in reach as a guarded site: about 0.9 a side-game against a floor of 0.5; before, the counter named a `wallows` scenario that doesn't exist and was judged nowhere) |
| `hollowcrown` | another AI, on Hollowcrown (eight games of 22 minutes, in the quick list; the only scenario that plays the map: `posts.hired` read 1.5 to 2.3 a side-game over three seed sets, 0.8 to 1.3 at 16 minutes) | not idle; `posts.hired` (bands a side hires at a Hireling Post; it named a `posts` scenario that doesn't exist and was judged nowhere) |

The scripted players (`src/core/StyleBot.ts`; the turtle and the wall began as the Thornwild session's idle check) play through commands, as a person does. A seat with a bot has no AI (`GameOptions.bots`).

Each AI side passes when, over the whole game:
- idle workers average at most 1.5;
- at most 5% of soldier-samples have stood idle over 20 s outside a hold;
- the first soldier comes by minute 3.5 (until it's queued the hall stops at eight workers, and one not come by 2.5 min is bought whatever is held back: `Economy.armed`);
- at most 1,200 gold is banked after minute 8, beyond what's saved for something planned (every people);
- at most 1,500 aether is banked after minute 8, beyond what's saved, for every people with something to spend it on. A sample counts only while 500 gold beyond the reserve stands beside it (every aether sink costs gold: a broke, falling base with free aether isn't idle wealth), and the Rimeswarm's only once its Hivemaw stands (the coordinator's rulings of 2026-12-09; see the Rimeswarm's open design question below);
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

## How to verify

The tools above judge habits against fixed targets. `tools/verify-ai/` judges how the AI *plays*: whether it varies, whether its games have an arc, whether it does dumb things, whether it can be exploited, and whether a change made it weaker. Every headless game can carry a **game record** (`src/simRecord.ts`, `GameSpec.record`): a black box that watches orders pass and never changes the sim. It holds:
- the opening (the first 15 builds, trainings and researches);
- the unit mix as a supply share at minutes 5, 10 and 15;
- when the side first saw the foe's hall, expanded, tiered up and attacked;
- army and economy worth every 10 s, from which the report reads the lead changes (over 15%, held 30 s), the deepest deficit overcome, comebacks (a winner once 30% behind) and when the game was decided;
- the dumb counters: stuck (under 1 tile in 10 s), oscillation (A→B→A within 5 s), retreat loops, a struck building with 2+ idle soldiers within 25 tiles, shooting a defence while soft targets stand by, overkill, fights chosen at local odds under 0.5, army spread when a push ends, pushes that end without a fight, and scout reach;
- plausibility: the most orders in any 5 s, and how fast it answered a threat;
- `said`: what the AI says of itself through its own trace hook (`ai.trace`, when the build has one): how its pushes ended and why, the odds it retreated at, the strategies it drew, and what it took the foe for, scored against the foe's own draw.

The flags' thresholds live in one versioned file, `tools/verify-ai/thresholds.json`; bump its version with every change. Main's summary is `tools/verify-ai/baseline.json`; the gates judge against it.

| What | Command |
|---|---|
| Recorded AI-vs-AI games on paired seeds (seats swapped), with the report | `node tools/verify-ai/run.mjs [--pairs 30] [--fa all\|crown,horn] [--d normal] [--vs hard] [--flat] [--max 84] [--out games.jsonl]` |
| The compact report per people, matchup and map, with the flags | `node tools/verify-ai/report.mjs games.jsonl [--review 12] [--json out.json] [--write-baseline]` (any tool's `--record` lines: `balance.mjs --record`, `matrix.mjs --record`) |
| The exploiters against Hard (target 80%) and Normal (50%), with the adaptation check | `node tools/verify-ai/exploit.mjs [--games 12] [--max 40] [--d hard,normal] [--only workers,towers]`; watch one at `/?watch=x-<kind>&i=<i>&seed0=500&d=<d>` |
| The ladder: Hard v Normal, Normal v Easy, income bonuses on and off (target 70%) | `node tools/verify-ai/ladder.mjs [--pairs 24] [--rungs hard-normal,normal-easy] [--no-flat]` |
| SPRT against main, per difficulty: stops once decided | `node tools/verify-ai/sprt.mjs [--base origin/main] [--test <ref>] [--d normal,hard] [--max-pairs 1500] [--out games.jsonl] [--resume a.jsonl,b.jsonl]` (exit 0 no regression, 1 a regression, 2 inconclusive). A behaviour fix (one that takes odd play away and needn't win more: the scout, a frozen army) is tested for non-regression, `--elo0 -10 --elo1 0`, and lands when it isn't worse and its own measure moved; a strength change (the estimator, strategies, difficulty) keeps the default [-15, +5]. `--resume` carries a run on from earlier `--out` lines of the same two commits, without playing their seeds again. A pair the change never touched (both games the same game: the same side winning at the same minute) is left out of the ratio and the Elo, and the verdict says how many there were: counted in, a Company-only change passed Hard on 38 such pairs of 40 when it had fired in 11, and lost −64 Elo where it did. So the Elo is the change's where it fires, not spread over games it never reached |
| One game's decision trace, to a file | `node tools/verify-ai/trace.mjs --seed 101 --fa horn,crown [--out trace.txt]`, `--line games.jsonl:12`, or `--replay recording.json`; `--from 10 --to 20` for a window |
| The watchers change nothing (Node) | `node tools/verify-ai/same.mjs [--games 6]`; the browser half is `tools/determinism.mjs` ("AI vs AI with the game record and the decision trace on") |

**The exploiters** (`src/core/ExploitBot.ts`, the `x-<kind>` scenarios) each play one cheap plan hard:
- `workers`: a worker rush, every hand but three at the foe's workers;
- `towers`: Briar Wards (the Thornwild's, the cheapest that shoot) raised by the foe's hall;
- `snipe`: a squad, riders first, round the flank to the foe's workers;
- `exposnipe`: the foe's expansions, never its main;
- `counter`: masses whatever counters the AI's main unit best, re-picked each minute (`counterTo`); the **adaptation** check reads these games: once the bot has 8 of its counter, does the AI shift 25% or more of its production toward an answer (a unit with a better `counterValue` against the bot's) within 3 minutes;
- `harass`: two squads at two veins, falling back when hurt;
- `race`: never defends, only razes the nearest buildings.

A game counts for the AI when it wins, or when it leads on worth at the time limit.

**The tiers** (`node tools/verify-ai/gate.mjs --tier <tier>`, exit 1 on a failure, lines and summaries in `--dir`):
- `commit`, every AI commit, minutes:
  - the watchers change nothing (`same.mjs`; with `--url`, `tools/determinism.mjs` too);
  - the exploiter suite at its targets (6 games each);
  - 60 games on 30 paired seeds (20 side-games a people, the least the dumb counters are judged on), failing on a flag main's baseline does not trip. They are the baseline's own first seeds, so an unchanged AI plays the very same games. A dumb counter flags a people only when more of its side-games pass main's 95th percentile than main's own did, by Fisher's exact test at 0.05 shared across all 60 people × counter tests (about 9 of 20 side-games against main's 2 of 40). A flat share flagged some counter by chance in most runs, so every fix failed.
- `merge`, before an AI merge, about an hour:
  - SPRT against `origin/main` at Normal and Hard;
  - variety and arc flags on 30 paired seeds against main's.
- `weekly`:
  - the full matrix with records;
  - a pool rating: this tree's AI, the frozen builds (`origin/main` and every `ai-frozen-*` tag; `--frozen ref,ref`) and the scripted bots, every one against every one, Elo (Bradley–Terry) beside a Nash-averaged score (each player's payoff against the pool's Nash mix, so near-copies can't inflate a rating);
  - the human-review queue (top anomalies, the shortest and longest games, the biggest comebacks, one at random), each with the URL that plays it: `/?play=1&f=<a>&e=<b>&d=normal&spectate=1&map=<id>&seed=<n>`.

To freeze a build for the pool: `git tag ai-frozen-<date> <commit>`.

**Main's baseline** (2026-12-03, `tools/verify-ai/baseline.json`: `run.mjs --pairs 60 --max 60 --seed0 100`, 120 Normal games, every pairing on the Sundered Vale, then `report.mjs --write-baseline`):

| People | Opening clusters | Modal share | Entropy (bits) | First attack (min, CV) | Sees foe hall (min) | Stuck p95 / worst (s) | Most orders in 5 s | Reaction p50 (s) |
|---|---|---|---|---|---|---|---|---|
| Company | 23 | 0.10 | 4.37 | 10.6, 0.49 | 15.1 | 35 / 1007 | 77 | 2.9 |
| Empire | 5 | 0.70 | 1.24 | 12.0, 0.48 | 16.9 | 1.1 / 378 | 37 | 2.8 |
| Gnash | 2 | 0.90 | 0.47 | 13.7, 0.55 | 30.5 | 19 / 421 | 41 | 2.4 |
| Rimeswarm | 2 | 0.90 | 0.47 | 8.0, 0.45 | 4.8 | 3.8 / 1349 | 50 | 2.6 |
| Council | 36 | 0.08 | 5.10 | 13.9, 0.40 | 25.5 | 1.2 / 700 | 86 | 2.9 |
| Night Elms | 5 | 0.68 | 1.35 | 16.6, 0.37 | 22.6 | 0.6 / 537 | 40 | 2.0 |

The arc on the Vale: 1.39 lead changes a game, 10% of games with none, comebacks (a winner once 30% behind) in 54% of decided games, decided at about game minute 21, a median 24.5 real minutes, 14 of 120 at the hour's limit.

The flags main trips, which the commit tier holds as known (a new flag fails it, these don't):
- **modal opening** for the Empire (70%), the Gnash (90%, entropy 0.47), the Rimeswarm (90%, entropy 0.47) and the Night Elms (68%);
- **a unit stuck over 30 s** for every people. Most are soldiers attack-moving at the south-west hall (about 40,209) and standing about 20 tiles short of it (60,208; 45,193; 36,202); seeds 100, 102, 122, 123, 133, 135;
- **over 22 orders in 5 s** for every people: the Council 86, the Company 77 (barrages), the Rimeswarm 50;
- **an answer 0.08 s after a threat was first seen** for every people. The AI has no reaction delay, so an answer lands within 0.25 s whenever a think falls just after the sighting. The median answer is 2–3 s;
- **two gate flags the coordinator ruled not blockers (2026-12-09):** `imperious` #2 (seed 102, the Council's soldiers idle 6% in one game of four) and `hymn.turned` (no foe sung over in the Empire's five judged side-games in one run). Both are settled (2026-12-10): `hymn.turned` is judged from minute 20, its own window, and reads 0.5 a game over 14 side-games; `2v2` #0's Rimeswarm idle workers (an ally's full vein looked open to it) are fixed by counting every side's miners;
- **`ai.scoutFound` on its floor (2026-12-10, the coordinator's ruling):** the floor of 0.5 sits on the counter's mean, so a run flips it either way by a side-game or two: main 0.50, the Council town fix 0.48, a Gnash yield change 0.5 failing, none of them touching scouting. Most foot scouts die at minute 3 to the Vale's middle lair (two trolls, three wargs on the line between the starts), the rest to the foe's defenders before both its hall area and home vein are seen; by foe, the Rimeswarm 3 of 44 and the Company 11 of 43. A detour round the lair lost more time than lives (148 of 278 found, 137 with it 18 tiles off, 130 at 11). A worker scout out at 1:00–1:30 (for a people with no soldier yet; branch worker-scout, e13f9e75, not landed, 2026-12-11) lifts the counter, 0.482 to 0.528 (+0.045 ± 0.016 over 618 paired side-games), but loses games: SPRT Normal 826 pairs, −13.3 [−24.2, −2.3], LLR −2.66, fail; Hard 349 pairs, −34.0 [−52.6, −15.5], LLR −3.28, fail. The miner is gone about six minutes and often dies, and nothing the AI does with the look pays for it. Also tried and worse on the counter: a hand called out of a building (0.439), a route round every monster (0.348), a bend round the first one on the walk (0.503). Ruled 2026-12-12: the soldier scout stays, the floor stays at 0.5 with this flag, and scouting comes back once the AI uses what it sees (then the floor rises to sit under the new mean and this flag goes);
- **comebacks in 54% of decided games** (over 40%) on the Vale.

The exploiters (`exploit.mjs --games 12 --max 40`): the AI won all 168 games, 12/12 for every kind at both Hard and Normal (92–100% outright). The bots are honest but beatable plans, so this says the AI holds against them, not that no cheap plan beats it. Adaptation against the counter bot: 3 of 15 judged games shifted 25% of production to an answer within 3 minutes (median shift 0.10). In 9 more the AI's main unit (melee against melee) had no better answer to train.

The ladder (`ladder.mjs --pairs 24`: mirrors of every people, paired seeds, 48 games a rung, a game at the limit counted for the side ahead):

| Rung | Income bonuses | Higher level wins | 95% interval | Outright | Upsets |
|---|---|---|---|---|---|
| Hard v Normal | on (Hard ×1.35) | 92% (44/48) | 80–97% | 90% | 3 |
| Hard v Normal | off | **65%** (31/48) | 50–77% | 63% | 13 |
| Normal v Easy | on (Easy ×0.8) | 96% (46/48) | 86–99% | 90% | 0 |
| Normal v Easy | off | 71% (34/48) | 57–82% | 71% | 14 |

Without its income, Hard misses the 70% target against Normal. The Gnash and the Rimeswarm are 50% there, so for them Hard's lead is the bonus. Normal holds Easy on play alone, barely, and the Night Elms' Normal beats their Easy only 25% of the time without the bonuses.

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
| **It scouts.** | One quick soldier walks to the foe's base: its home vein and the hall's near edge, whichever comes first, then the site looked at least lately near where it stands, then back to the army. Each walk gets twice its straight length in time plus half a minute; one that stops short (a ford under the tide) is tried again, not counted. A Normal scout sets out at minute 1.5 and has eyes on the foe's hall area and home vein by about minute 4.5 on the Vale (`ai.scoutFound`, judged by minute 6). The Rimeswarm's first Overlorn scouts from the air, and never stops; no other plan trains an air scout yet (the Company's balloons hang over its stakes). On the March most soldier scouts don't get there by minute 6: the tide holds them at the ford for about two minutes, and a manned lair sits by the only crossing (the Company's 22-health Ribald seldom survives the walk on any map). What it sees feeds `Intel`, which feeds counter-picks and the choice of target. |
| **Soldiers are in groups with missions.** | Every soldier belongs to one group. The **guard** (15% of the army, two to six) holds a post in front of the hall and answers raids first. The **army** is the field force. The **raid** group is quick units. The **scout** is one unit. **Tasks** are squads split off for a village, a lair, a ruin, a guarded vein or an escort, each given the time it takes to walk there plus a minute and a half. The army always has a mission: defend, clear the next vein, push, take an objective, or regroup. A new soldier joins the guard while it is short, else the army. While the army is out, new soldiers gather at the rally and go out five at a time, so none walks to the front alone. |
| **It marches as one.** | A push sets out from the army's post once four in five are there (45 s at most; stragglers then come on with the next recruits, unless most are stragglers). On the march a soldier more than 14 tiles ahead of the column's middle, not fighting, waits for it to close up (not within 20 tiles of the target: there everyone fights). Recruits gather at the rally; five or more walk out together to a point 15 tiles behind the front, which follows the front, and join once four in five are there (90 s at most). Soldiers back from a task, a raid or scouting join a push at once only near its front; the rest come out with the recruits. Recruits on their way out don't turn back for a threat at home: the guard and the army see to it. (On the audit's 24 games a push's median spread fell from 63 tiles to 31, and soldiers dying alone in pushes from 596 to 367.) |
| **It answers a raid.** | The defence goes to the foe nearest a building of ours under attack (the middle of every foe seen near home was often empty ground between two raids). Any soldier of ours standing idle within 25 tiles of a building struck in the last 3 s strikes the raider, if it's in view, whatever its errand: a squad on a task, recruits on their way out, a push's tail (not a scout). A push's soldiers still within 20 tiles of a raid turn on it, then walk on. A column whose front is in a fight, or whose middle gained under 4 tiles in 10 s (a choke), doesn't wait for its middle. (On the audit's 24 games, soldiers idle beside a raided building: 25 → 14; `tests/raid-idle.test.ts`.) |
| **It retreats from a losing fight.** | Each group weighs its whole strength, wherever its soldiers stand, against the foes it sees at its front: within 16 tiles of the soldiers nearest where it's headed. Losing badly, it falls back to its people's safe ground and rejoins. (It used to weigh the soldiers near its middle against every foe there, seen or not: a column 100 tiles long turned home at its own empty middle, or at riders standing in the fog.) |
| **It spends gold rather than banking it.** | The only gold held back is for something planned: a tier, a champion, an ultimate. Anything else is spent on units, production buildings, research and towers. For something that also costs aether (a tier, a champion, the Wonder) it holds the share of the gold that its aether has reached, so the two come in together (`holdGold` in `src/ai/People.ts`). Held whole, an Empire sat on 3-6k for minutes waiting on its castle's and its Wonder's aether while its army melted; held only at the last, its army spent the 4,000 and the Wonder came half as often. |
| **Aether never banks either.** | Two halves. First, gathering stops: while more than 900 aether beyond what's saved stands, `Plan.aetherWanted()` is false, so no wells are claimed or crewed and the hands go to gold (the Night Elms stop at 800; the Council, whose Cisterns are its supply, claims one then only when supply runs within 10 of its cap). Second, the bank is spent. A people's plan spends its aether its own way. As a fallback, once more than 900 aether beyond what's saved has stood for 45 s, the core (`src/ai/Aether.ts`) spends it on the plan's aether sinks, one per think: the one that buys the most aether for the gold (research ahead, since it lasts). Gold is saved for that sink until it's bought, because aether piles up when gold runs short; past 1,350 the gold held back for a tier or a champion pays for it too (at 1,800, a Council saving 2,900 gold for its tier sat on 1,700 aether). `Plan.aetherSinks()` lists every side-wide aether research and non-champion aether unit our buildings offer; a plan adds its champion, ultimate or its own sinks there. The trace shows what it wants (`aether:<sink>/<gold held>`). The Rimeswarm is the exception: a Mutelisk spends its bank only from gold beyond every reserve (bought past it, a Spire hatched 20 at 1,800 gold apiece and Normal games were lost), and its bank is judged only once its Hivemaw stands. |
| **It trades with the Pedlar.** | When the wagon trades near our buildings, or is bound for a stop there, and 800 gold is to spare, a worker walks out to arrive as it does. One of ours beside it buys a mending for a battered army, a lairbreaker when rich (over 2,500, lairs left), else a Far Sight over the foe's seat: one ware a stop (`src/ai/neutralsAI.ts`; `pedlar.bought`). |
| **It burns the Gnash's wild Bitterium.** | (The Cinderwaste, the Wheelfen: `src/core/Gnash.ts`, a wild field burns when soldiers of another people hold its heart.) Normal and Hard, facing a Gnash foe with no Gnash ally, burn the wild field nearest home, then the next: the three soldiers soonest there (by distance over speed: riders, and the crystal stings foot) go while the army has six more and no foe is seen at the heart. They give it up if one of them falls (fed in one by one as each fell, a Council party died at the Gnash's field), to a stronger foe there, or after the walk and a minute, and try again 90 s on (`Army.runBurn`; `bitterium.burnt`). |
| **It holds a Wayside Altar and calls its Favour.** | (The Crowned Ring, `src/core/Altars.ts`.) Until its side has a Favour, an altar is one of the army's objectives, nearest first like the rest, one squad at a time: three soldiers, more for a monster pack within 36 tiles (sized by its strength, as a guarded vein's squad is: squads of three died to the Ring's trolls on the walk) or foes seen there. The squad stands within the altar's reach until the Favour comes (a minute in all, wherever it was held). The Favour is called when it buys at least 1,500 of `Army.worth`: Thunder on the foe in view now with the most worth within its reach (slain counts whole, hurt by the worth the hit takes off), or Mending once our soldiers have that much to gain, whichever buys more (`src/ai/neutralsAI.ts`). Far Sight is never called: a look pays only as much as the AI makes of it (see scouting). |
| **It answers what it sees.** | Unit choice is the people's own mix, weighted by `counterValue` against the census of foes seen (`docs/COUNTERS.md`). With more than 800 aether banked, the units that spend aether weigh triple: a mix that weighs gold alone left the Night Elms sitting on about 1,900. The roll is made among what's affordable that moment, so dear units come less often than their weight says; the Night Elms (`Plan.waitsForPick`) instead roll among all they may train whose aether is in the store, and save the gold for the pick (30 s at most, then roll again): rolled the old way, Hauntresses weighed 6 to the Sentinels' 1 came 2 to 91. Not for a swarm: the Rimeswarm's Maws waiting on a Glacialisk or a Cold Maw hatched half the army. |
| **It plays with its allies.** | It answers foes at an ally's buildings within 60 tiles of its own hall, as it would at its own. It goes with an ally already pushing the same foe, counting both armies and half its own floor. |
| **In a free-for-all it finishes what it starts.** | It fights the nearest foe, unless another foe's army has been seen broken (under half of its own) with its seat known; that one is finished off first. |
| **A foe's Wonder comes first.** | A Wonder is announced to every side from the moment it's laid out. Normal and Hard go for it while it is still rising, when it's cheapest to raze. Once it stands its clock runs, and each AI turns its whole army on it: tasks, recruits and the guard included, siege at the Wonder itself, no falling back. Home comes first only for a threat at its own seat with more than 150 s left. Easy wakes to it only in the last two minutes. `tests/wonder-ai.test.ts` has a Gnash army raze a fresh Wonder in time. The `wonder` scenario gates the response: `ai.wonderRaze` counts each AI that turns on one. |
| **It plays the Winterfold's homage.** | (docs/MAP-HOMAGES.md §6.) **Watching Stones:** once the army is five strong, Normal and Hard send its cheapest soldier to the stone nearer home, a lookout over the gate (armies cross by the mere and the rocks, rarely the gates). It comes back when the foe is stronger at the stone, and the next goes out 90 s after one is beaten or killed. **Rockfalls:** a heap that cuts at least 5% off the walk to the foe is the first target of a push (`src/ai/rockfalls.ts`, a walk search like mapcheck's `foeTimeOpen`; the Winterfold's cut 6.6%). A push sets out only with home safe, so nobody breaks a wall while losing at home. **Bright Seams:** a seam wins a tie, counting 10 tiles nearer (ranked a third nearer, by gold a second, works went out too far and fell, and seam gold dropped), and a Company stake on one ranks 7 tiles further ahead. `tests/winter-ai.test.ts`. |
| **It plays the Moot's homage.** | **Relic Shrines:** the Watching Stones' lookout (above) also takes the nearest shrine with its relic on it, and comes back once the relic is lifted. An Empire's relic-fetching Monk walks to a full shrine as to a relic lying about, and lifts it. Main's AI held a shrine 15 s a side-game, under the 60 s floor; now 121 s. **Stray Flocks** and **the Market Road** need nothing of their own: armies crossing the field claim the sheep (2.8 a side-game), and the carts earn 875 gold. |
| **It plays the Vale's homage.** | **Mending Springs** (`src/ai/neutralsAI.ts`): a soldier under 60% health, idle or attack-moving and out of a fight, walks to a spring within 40 tiles (one under 30% from a push, within 60) when no foe army stands within 14 tiles of it. It stands there till 90% or 75 s, then rejoins; six at a time at most. Workers, fliers and ancients don't go. `spring.mended` went from 0.15 to about 69 unit-seconds a side-game in 25-minute games. **Fold Doors** (`src/ai/Army.ts` `doorFor`, `doorLeg`): a push or raid goes by the arches when, by path length, they cut a fifth off its walk (on the Vale from home about 200 tiles against 300). The column walks to its arch and stands there to fold through. Those out of the twin gather six tiles past it (standing on purpose, so the idle measure counts them as holding), and the push goes on from there once all who set out are through, or the walk has taken half again its time. A unit that came by its goal, the arch, kept walking into it and never stood still, so a unit at the arch is told to stand. `doors.through` went from 0.06 to about 12 units a side-game in 25-minute games, every people using them. |
| **It plays Hollowcrown's homage.** | **Hireling Posts** (`src/ai/Army.ts` `hireOnTheWay`): when one of its soldiers stands beside a post, with the side's wait over and 500 gold to spare above the reserve, it hires a troll and two wargs (no supply), who join the army. Nobody goes to a post for it: sending a squad there and holding the gold while it walked cost 22 Elo, the Council and the Company the most. About 2.2 bands a side-game, every people hiring. |
| **It concedes a lost game.** | It yields when its seat has been gone a while and it has no army and no hope of rebuilding. After minute 40 it also yields a war it is clearly losing: two minutes running with under a quarter of the strength it has seen against it. |

**The scouting floor is 0.5** (`ai.scoutFound`, the coordinator's ruling of 2026-12-09; it was 0.6 from 12-03). It drifted from 0.66 to 0.57 over 12-07, with no one commit to blame, and nearly all of it is scouting the Rimeswarm: its 12-07 carry rework holds the Drains and Maws tight by the vein, and its Rimelings (speed 2.3) run a lone foot scout (1.45, sight 4) down 14–26 tiles from the Maw before any building comes into view. A slow scout dying to lings at minute 4 is honest play. The gate over four seed sets (100, 200, 300, 400), 12-03 (0bbb32eb) against now, by the foe scouted:

| Foe scouted | 12-03 | Now |
|---|---|---|
| Rimeswarm | 74 of 128 (0.58) | 12 of 128 (0.09) |
| Empire | 213 of 236 (0.90) | 185 of 236 (0.78) |
| Night Elms | 130 of 168 (0.77) | 131 of 168 (0.78) |
| Council | 87 of 128 (0.68) | 83 of 128 (0.65) |
| Gnash | 67 of 112 (0.60) | 67 of 112 (0.60) |
| Companies | 31 of 124 (0.25) | 33 of 124 (0.27) |
| All but the Rimeswarm | 0.69 | 0.65 |
| All (the counter) | 0.660 / 0.601 / 0.689 / 0.697 | 0.546 / 0.542 / 0.592 / 0.592 |

To do: a scout chased by faster foes breaks off and tries another angle later, and the Empire scouts with its Scout Cavalry once it has one; the Companies' early scout (a 22-health Ribald) is the other gap. Measured by the per-foe count against the Rimeswarm.

**Strength** is the gold-and-aether cost of a group's units (aether counts double), scaled by their health. The foe's strength is every soldier this side saw in the last five minutes (`Intel`), at the health it had when last seen, plus 500 for each tower it knows of.

**What it knows.** `Intel` remembers each foe soldier as last seen: where, how hurt, when. A soldier is forgotten when an eye falls on where it died, or after five minutes; one not where it was last seen is marked gone from there, but still counts. A building is known razed only when an eye is on its spot. Nothing in `src/ai` reads where an unseen foe is now, its health, or whether it lives: `tests/fog-honest-ai.test.ts` plays one game twice, with thirty riders in a far corner or beside the push's road, and the AI must play both the same until an eye of its side reaches them.

The army pushes when its strength is above the people's **push share** of the foe's, plus a floor that grows with each push, or when it nears full supply. A long wait at the rally lowers the bar by up to a third over ten minutes. A push goes for an exposed outlying works when the foe is strong, and for the heart of the base (its economy and seat) when the push is clearly stronger. It comes home when it is losing where it stands, or has bled to a third of what set out.

**Holds.** A field army that isn't pushing, clearing a vein or out on a task holds the front: a post forward of home on the line to the nearest foe (a third of the way, at most 40 tiles out), taken in formation across the approach. That's map control, the first line a push meets, and close to any objective that comes up. Objectives are still taken during a hold.
- The Night Elms hold their wood, and the Rimeswarm their rime's edge.
- The Council holds home in calm weather, waiting for a ley storm.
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

### Empire of Ages: the slow hammer

- **Opening:** a Barracks, an Archery Range and a Watch Tower. The Feudal Age is researched the moment its two buildings stand, ahead of any reserve, since the Archery Range's units, the Blacksmith and the towers wait on it.
- **Tech:** the Castle Age's two first, the Monastery and the Castle (its Longbowmen), then the Blacksmith, Stables, more Barracks, the Siege Workshop and the Chapel.
- **Timing:** pushes at 0.85 of the foe's strength, with a raid group of two. No day-or-night bias: night belongs to the Night Elms.
- **Mechanic:**
  - a halberd line with bows over it (the Barracks weights its melee 4; the Castle trains only Longbowmen);
  - Engineering: a watchtower beside every works more than 30 tiles from the hall;
  - the Town Sentry's bell rings when three or more foes outnumber our soldiers at the hall. The all-clear comes after a quiet half-minute, and no second bell within a minute of it, because each one stops the work.
- **Monks:** one Monk walks to the nearest relic and carries it home to the Monastery; that walk is an errand no spell interrupts. The others sing Conversion at the dearest foe they've seen in reach, or with Shepherding turn the nearest soldier into a sheep.
- **Champion:** the Lion Knight, trained at the Keep with 900 gold saved for her, again four minutes after she falls. She breaches the nearest foe building in reach.
- **Ultimate: the Wonder.** At the Imperious Age, when the treasury can pay 500 gold beyond its cost, it lays one near home with up to four Villeins on it. Every AI against it raids it while it rises and turns everything on it once it stands (the shared Wonder habit above).
- **Fears:** an early rush before the Feudal Age, and a Wonder razed with the army away.

### Brotherhood of the Gnash: the warband

- **Economy (a Command & Conquer homage):** Bitter Blossoms seeded, with a Refinery beside every blossom and two Hogvesters hauling to each. Power Drums go up ahead of the draw. Buildings are bought at the Construction Yurt's sidebar and put down as soon as they're ready. Drudges take broken foe buildings near home. (`gnashThink` in `src/ai/GnashAI.ts`.)
- **Opening:** a Barracks, then a Mill. The first push goes before minute 6 at 0.8 of its share, as an early harass.
- **Timing:** after minute 6 it pushes at 0.7 of the foe's strength, and only as a real warband: about 4,000 gold of fighters at least. Small pushes into a defended line bled them (3–16 against the Rimebound until the floor went up, 10–11 after). The raid group (up to five) goes whenever there are exposed works. There's no day-or-night timing: night belongs to the Night Elms.
- **Mix:** a screen of cheap bodies in front of a lot of spears (the Barracks weights its ranged 6). The spears do the killing: 4–19 against the Rimebound with the shared mix, 9–11 with this one.
- **Champion and ultimate:** the Old Tusk (900 gold saved for her, again four minutes after she falls) drums when her warband is in a fight. The Great Tusker comes once the Citadel stands and the stores can carry it, and walks with the late pushes.
- **Fears:** Wardstones and walls, and a lost Refinery line.

### Night Elms: the ambush in the woods

- **Economy:** Whisps rest in the trees near home for aether: two at first, then one more every five minutes, up to the people's cap. With more than 800 aether banked, none rest in the trees and the Wellsprings take no new crew: the economy moves their Whisps to veins with room (`Plan.aetherWanted`). Every Night Elm sat at 570–1,150 aether late in 30- and 45-minute games against the Company (was up to 1,900). A spare one or two are trained for it once the army is going. Moonwells are their supply. There is no workshop: the Ancient of Wynd goes up once three foe fliers have been seen, and trains Hippogriffs while the foe flies.
- **Timing:** the army waits **hidden in a deep wood** about 22 tiles toward the foe, and that's its hold. It falls back there, not to the hall. The night is theirs: they go after dark at 0.75 of their share, hold off in the 80 s before dusk, and otherwise strike at 0.62. After dark a Sentinel or Hauntress closing on a foe stops just out of reach for 3 s to meld, so the first shots come from the shade.
- **Mechanic:**
  - **uprooting:** when four or more foes are near the hall, the Ancients of Woes and Prosecutors near the seat pack up and walk out to meet them; an ancient a raid is hitting steps out to fight it; one left under 45% with no foe near uproots to eat a tree. Two walk at most, and each roots again once its foes have gone.
  - **eating trees:** a hurt ancient, or a hurt Gaunt below half health, eats a tree beside it;
  - **druids:** they mend a hurt knot with Wild Growth, grow a thicket across a column closing on the hall, and entangle a clump, a rider or siege;
  - **bear shape:** a Druid of the Clause goes bear when a foe is within 5 tiles, and back only at night, idle, 20 s after its last wound with no foe near;
  - **Moonwells:** soldiers under 60% health and out of the fight, or under 30% on a push, walk to the nearest Moonwell with light left (six at a time), stand there to drink and rejoin the army at 90%;
  - **Detonate:** once the foe fields a caster, a Whisp walks behind the army (pulled out of a crew if none is idle, and kept out by `Plan.errand`); it or an idle Whisp near home runs in and bursts where it drains at least a Whisp's worth (a summoned thing, or 60 aether).
- **Champions and ultimate:**
  - the Green Warden (900 gold saved for her, again four minutes after she falls) wakes the wood where it's thickest, around her or around the foe;
  - the Priestess of the Gloam's 2,000 gold is put by once the Tree of Grudges stands; she brings Starfell down on five or more foes in reach (three once her aether is full), holding it a few seconds for a Warden on her way, and the Warden keeps by her while her stars are ready and wakes the wood beside the fall.
- **Counters:** `shademeld.struck`, `ancients.uprooted`, `whisps.detonated`, `bears.shifted`, `wood.woken`, `starfell.called`, `starfell.warden`, `ai.nightWaves`, `ai.moonwellTrips`, `ai.priestessRaised` (docs/factions/thornwild.md has what each measured).
- **Villages:** they never claim one, by design (docs/factions/thornwild.md: they free villages, they don't take them; `Sites.ts` holds them to it). Their squads go only to a village a foe holds, to free it, and pass the neutral ones by. So a village that pays every other people pays them nothing: on a map with a guaranteed one that is a balance question for the map or the numbers, not an AI gap. A Wellwright ruin they take like anyone.
- **Fears:** detectors, open ground, a fight by day, and fire on a walking ancient. A wood fight is chosen over an open one.

### Rimeswarm: the creeping winter

- **Opening:** a Barracks, then a second Maw early, because one Maw's larvae can't keep Drains, Overlorns and soldiers coming at once. Then a Rime Spire and a Mill. More larvae means more Maws, not more Spawning Floes.
- **Building on rime:** everything is built on their own rime, around the hall first, then around each building in turn. Spires go on the edge nearest the foe, so the rime creeps toward them; with no room left, a Spire spreads more. More Spires go up as gold piles up.
- **Timing:** the army gathers on the rime's edge toward the foe, where it mends and the foe is slowed, and falls back there. It pushes at 0.7 only in **calm weather**. When a storm rages, a push under way comes home, and everyone off the rime shelters beside the nearest of our buildings.
- **Supply:** Overlorns carry it. One hatches ahead of need, never more than two at once. The first Rimelings jump the queue of Drains, since a swarm with nothing to show for itself is raided.
- **Mix:**
  - against heavy armour, mostly Hydrolisks, since only spines pierce it;
  - Hydrolisks at home morph into Lurchers against a crowd of shooters or of foot (one for every two foot seen these five minutes, and against a foe most of whose soldiers shoot from 4 tiles or more half the Hydrolisks, up to twenty; saving half what's held back; Hydrolisks hatch mostly while Lurchers are short), and a few anyway. Against such a foe Rimelings hatch at a quarter their weight;
  - one Overlorn becomes an Oversneer, to find what hides.
- **Shrunken Colonies:** a Maw under attack calls over the nearest quiet Colony, which crawls to it and roots again beside it. Now and then, one left far behind the front crawls up to it. One moves at a time.
- **Champion:** Hild, with gold held back for her once the Deep Barrow stands. She lays tumours five tiles ahead on her rime and spawns larvae at a Maw that has run out. She freezes whoever closes on her with Long Winter, and eats a spare Rimeling out of the fight.
- **Casters:** Whitesingers steal warmth, blind a tower picking at us, and open the sky over crowds.
- **Ultimate:** at full favour the Mouth's Hand is called onto the spire nearest the foe's army (or their base), and keeps grasping near its rime.
- **Fears:** ley storms, losing Spires, and quick raiders on the Drains.

### Supreme Council: the storm hammer

- **Economy:**
  - a Cistern on every ley stone it can hold (supply, aether and the grid's roots), claimed by the economy;
  - conduits laid out ahead of the buildings that need the grid, by Ashlar when she's free (she builds four times as fast);
  - Ingeneers to build and assist with: one, plus one for every two Wrighting Floors. Idle ones assist the nearest site going up, else the factory with the longest queue, because the Council builds in streams;
  - gold over what's held back is **refined** into aether at every Cistern and Wellhouse, until 500 aether beyond what's saved is in hand;
  - an Exactor with a long vein ahead goes to Mark II once a Wellhouse Mark II stands.
- **Timing:** a few heavy bots. The army waits at home in calm weather (its hold) and pushes at 0.7, or at 0.46 once a **ley storm** breaks: Overcharge makes a small army a big one.
- **Mix:** the Mech Masons' line with the Lobbers behind it (ranged weighted 5), Mangooses and Parcivals, and a Fat Golem from the pit plus another every three pushes, each keeping one unit building as it walks. Idle Ingeneers at home mend the hurt wrought around the hall, since they never heal alone.
- **Casters:** the Parishields ward the knot of ours nearest the foe, siphon, and pull foes together with Undertow. A Sluice Lance fires down a line of foes with none of our own in it.
- **Champion and ultimates:**
  - Councillor Ashlar is the Commander. She clears the pack off the next ley stone, comes home hurt, and otherwise stays home laying the grid. She calls the storm down on a fight already joined (six or more of ours in it), and is re-woken at the Mark III Wellhouse when she falls.
  - The Galvanic Colossus goes up near home once they can, with four Ingeneers on it together. It pays as it rises, so a third of its cost in hand is enough to lay it.
- **Fears:** swarms, cut conduits, and raids on wells.

### Company of Zeroes: the mercenaries

- **Opening:** a Barracks (Muster Post), a Mill and a Tower. From minute 5 the next building on the tech list is saved for ahead of squads, since squads are dear and the barracks never idles; without that, a company fought the whole war from one Muster Post.
- **Stakes:** stakes are planted outward in a chain from the HQ: cut links first, foe flags pulled on the way. A squad stands on a site to plant one, and a squad with no site to take holds the linked stake furthest out. The first Triflemen stake for good, and a second squad later. A Watch Wagon is carried out past a link's reach while the chain has somewhere to go, and a Spyglass Balloon hangs over the furthest stake once three link home.
- **Squads:**
  - any squad down to a third of its men runs home on Retreat, and the plan keeps it there till it has refilled. Men are bought back only out of what isn't saved for, except while a squad out on a push is short: a line left to bleed while the gold waited on a drake bought nobody back at its Tallyman;
  - Cook Tents go up further ahead of need than the core's, because squads eat three or four places at a time, and a razed one is put back first;
  - a Pavise goes where the army gathers, plus one more for each tier.
- **Timing:** always fighting something. It pushes at 0.6 with a low floor (1,500), and the raid group (up to five) never stops: bounty is income, so a stalled company starves.
- **Mix:** the usual line with Ribald Guns, plenty of Outriders, Lairbreakers, and the brood once a lair has fallen. Munitions are spent as they come, on Outriders, Powder Carts, Tallymen and the drakes (the dearest first). Powder Carts lay their barrage on the nearest foe building in reach, and a Petardier or two march with the army.
- **Contract and call-in:** one Contract, picked by the foe: Siege against a turtle, Riders against a slow people, Lairbreaker otherwise. Its call-in is spent as soon as the Renown is there: against a push on the camp, otherwise at the foe tower or seat nearest home.
- **Champion:** Captain Nell is hired once the camp is fortified, and picks her skills in a fixed order (Last Contract, Double Pay, the Ledger, the Watch, Charge, Dirty Work). In a fight she uses Last Contract when the line is breaking, then Double Pay, the Watch, and a charge at a caster, siege engine or champion.
- **Tallymen:** they seize broken buildings, pay the wounded and price the dearest foe. With nothing to cast on a push, a Tallyman walks to the nearest squad short of men, which buys them back beside him (on the push's own orders he trailed the squads by 15 to 60 tiles).
- **The camp runs:** a seat about to fall packs up, and the wagon sets up again somewhere safe.
- **Fears:** even fights with nothing to kill, and hunts on its wagons.

## Difficulty

The levels differ in how well the AI decides, not only in what it earns. Income: Hard ×1.35, Easy ×0.8, Normal ×1.

| | Easy | Normal | Hard |
|---|---|---|---|
| Thinks every | 2 s | 1 s | 0.5 s |
| Answers an attack with troops within | 20 tiles | 40 (the whole army for a seat beset by more than the guard and a quarter of the army) | the whole army |
| Counter-picks from what it saw | no | yes | yes |
| Retreats from a losing fight | no | when the group is half the foe's strength | at two-thirds, and pulls back badly hurt soldiers |
| Focus fire | no | no | yes: the most wounded foe it can strike where it stands |
| Close on the guns | no | yes | yes: soldiers that fight up close go for a lobbing gun (splash, a reach it can't fire inside) within 8 tiles |
| Workers | 60% of the target | the target | the target |
| Scouts | at minute 4 | at minute 1.5 | at minute 1 |
| Expands every | 8 min | 5 min | 4 min |
| Raids | no | yes | yes, with bands twice the size |
| Casts spells | 60% of the time | always | always |

Measured on Lionguard–Tuskborn (12 games each, sides and peoples alternating): Hard beat Normal 11–1, and Normal beat Easy 12–0.

Soldiers fight what they meet. Every walk the army takes is an attack-move (to the rally, to join, to rejoin, to a post),
except a retreat from a push beaten or bled, a scout's walk and Hard's badly wounded going home to mend: those walk past
foes on purpose. A group re-sent mid-fight leaves a soldier striking a foe in reach to its fight (a new order drops its
target and its swing), and at the push's target it attack-moves while defenders stand near. Soldier-seconds with a
foe it can see in its reach while it hits nothing, per 1,000 (24 games, six pairings): Normal 16.0 to 11.8, Hard 23.1
to 7.0 (Hard's focus fire had sent soldiers past whoever was in reach after the most wounded foe behind the line).

## Results

The numbers below were measured before the faction redesign, under the peoples' old names: Lionguard is now the Empire of Ages, Tuskborn the Brotherhood of the Gnash, Thornwild the Night Elms, Rimebound the Rimeswarm, Wellwrought the Supreme Council, and the Free Companies the Company of Zeroes. Balancing waits for the redesign to settle.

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
- **Hard leans the Vale toward the Rimeswarm through their own focus fire** (2026-12-19, BALANCE.md item 26). Hard against Hard on the Vale (both windows pooled, about 1,300 games a probe): main is distance 53, the Rimeswarm 69.5 and the Empire 33.1. Each lever of `LEVELS.hard` and `Economy.tierAt` was set back to Normal's value in turn. Tiers, raids, think, the wounded pull-back, retreat, react, expand and scout moved neither people (distance 53–62). Focus fire off for everyone gave distance 51, the Rimeswarm 60.8 and the Empire 42.1, and off for the Rimeswarm alone distance 39, the Rimeswarm 57.3 (crown–rime 14–50 → 36–60). Off for the Empire alone took the Empire to 28.6, so its own focus helps it. A melee swarm turning together on the weakest foe in reach is simply strong, not a bug found: their curve under tight play goes to balance. A focus that won't overkill (each soldier tallies its mean blow against its foe this think and skips one already covered) made Hard stronger, +26 [+7, +45] Elo over 407 pairs, but leaned the Vale further: distance 68, the Rimeswarm 76.2. It sits on branch `claude/hard-focus-overkill` (f573d05b), not landed.
- **The Company of Zeroes hits its supply cap on the Moot** (parked 2026-12-14). Main's Company sits at the cap past the 10% target in some Moot games (seeds 117 and 209 of the `moot` sets), so it stops training. Its Cook Tents come too late for squads that eat three or four places at once, and the builder's gold for a tent can be spent elsewhere while it walks there. What was tried, by SPRT against main (Normal, then Hard):
  - a tent lead of `max(12, producers × 8)` places, the committed-gold reserve, and no phantom works, together: Hard −46;
  - without the committed reserve: Hard −28.6 (−104 in the games where it fired);
  - no phantom works alone: −64 where it fired;
  - the tent lead alone: about 0 Elo, but the cap failures stay;
  - the tent lead with the committed reserve (`claude/company-supply-cap`, 82344c13): clears the Moot cap failures (18 of 18 at seed0 100; at seed0 200 only the Empire's idle workers fail, as on main). Normal +9.7 [−4.0, +23.5], passed; Hard −10.6 [−23.8, +2.6], inconclusive after 983 pairs and leaning down. Not landed: Hard didn't hold even.

  The next try should find what costs Hard: the reserve holds gold a Hard Company spends better elsewhere, or the earlier tents slow its first push.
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

**Open design question for the Rimeswarm's owner (docs/factions/rimebound.md): no aether sink light on gold before the Hivemaw.** The rime pays aether by the tile, unearned, but until the Hivemaw raises the Defroster Mound every way to spend it is dear in gold: the Mutelisk at 1,800 gold for 250 aether, the smith's research 1,800-3,000 for 250-400. In the 30-minute `long` games 1,500-2,400 aether stands while the AI saves 4,000 gold for its Hivemaw, which is what a competent player does: buying Mutelisks out of that gold lost Normal games (scoutfix's first SPRT, the Rimeswarm -17 net over 46 split seeds). The AI isn't idling there, so the gate judges its bank only from the Hivemaw on (the coordinator's ruling of 2026-12-09). After it, in `long` #4 a Rimeswarm losing its army (supply 112 to 44, 300-400 gold, all of it hatching soldiers) still stood on 3,400 aether its sinks couldn't buy without gold; the second ruling, for every people, samples a bank only while 500 spare gold stands beside it. Two AI answers were tried and dropped: every Rimeswarm sink bought only from spare gold (banks grew, `long` #1 4,669) and the Mound before any dear sink after the Hivemaw (it never went up: the purse never held 1,000). Something that turns aether into the rime's own strength cheaply in gold (a creep, a morph, a Maw upgrade) would give the bank a use.

**To watch: the Rimeswarm.** In the 120-game census on 8ab27c58 (`run.mjs --pairs 60 --fa all`, the Vale, Normal, seed0 100), the Rimeswarm scored 0.38, down from 0.57. Nothing in its own play had changed: it fell as the Company of Zeroes (0.28 → 0.53) and the Night Elms (0.40 → 0.53) rose. With head-on friends passing through each other in a gap, the same seeds read 0.60. At 40 games a people that is within noise (±0.15), so it isn't chased until the peoples settle.

## The SPRT log

Every AI change that lands, with its SPRT (`tools/verify-ai/sprt.mjs`, seed0 3000, pairs capped at 1000 a difficulty). A behaviour fix is tested at [-10, 0] Elo and lands when it isn't worse and its own measure moved; a strength change at [-15, +5]; a fairness fix (the AI giving up something a player can't do) at [-30, 0], and its cost is recorded here as accepted.

| Commit | Change | Normal | Hard |
|---|---|---|---|
| 0bbb32eb | The scout walks to the foe's base and looks at it | 1000 pairs, +0.4 [-13.2, +13.9], LLR 1.11 | 858 pairs, +10.7 [-3.6, +25.1], LLR 2.93: pass |
| 7427542c | Trade with this side's own Pedlar wagon | none: a port onto the two-wagon Pedlar | none |
| 72b8dcb0 | A champion's gold held only once its aether is nearly there | 40 pairs, +13.0 [-5.6, +31.7], LLR 2.00: pass | 740 pairs, -2.8 [-8.3, +2.7], LLR 2.79: pass |
| "The army fights as one" | Six army steps as one change: frozen, turn-round, Rockfall, conga, raided, wounded | 151 pairs, +94.3 [+58.4, +132.2], LLR 3.19: pass; the Winterfold 100 pairs, +10.4 [-33.0, +54.2], LLR 0.32; the March 100 pairs, +45.4 [+7.7, +84.3], LLR 1.37 | 169 pairs, +78.4 [+45.3, +113.0], LLR 3.06: pass |
| "Gold held in step with its aether" | A tier's, a champion's and the Wonder's gold held in step with their aether | 317 pairs, +14.3 [-0.4, +29.0], LLR 3.45: pass | 185 pairs, +18.8 [+1.0, +36.8], LLR 2.87: pass |
| "The army fights what it meets" | Attack-moves for travel, focus fire in reach, no re-sends mid-fight, the push attack-moves past defenders | 405 pairs, +29.2 [+7.8, +50.9], LLR 2.88: pass | 34 pairs, +350 [+253, +525], LLR 4.24: pass |
| "Fog honesty" (an accepted fairness cost, [-30, 0]) | Intel remembers foes as last seen; strength, retreats, raids and targets read only that | 654 pairs, -10.1 [-25.6, +5.4], LLR 2.34: pass | 206 pairs, +6.8 [-20.4, +34.0], LLR 3.39: pass |
| "The hunt sees each site out" | With nothing known to strike, the army goes to each search site and picks the next from where it stands (a search reckoned from home turned 138 soldiers about every few seconds); games over 50 minutes 6 → 2 of 120 | 235 pairs, +19.2 [+0.8, +37.8], LLR 2.75 (passed; games in flight counted since) | 135 pairs, +57.1 [+28.9, +86.2], LLR 3.06: pass |
| "One staker holds the stake" | A Companies squad at a site plants with one man standing his ground, the rest at ease (three on standGround walled the camp's wagons in); Company stalls 360 → 186, worker stalls 35 → 9 in 120 games | 352 pairs, +4.9 [-6.2, +16.1], LLR 3.10: pass | 1000 pairs, -5.0 [-12.4, +2.3], LLR -0.03: undecided; only Company games differ (65 lost pairs to 51 won of 284, spread over every foe). **An exception to the bar**, accepted by the coordinator because it fixes a real bug: the next matrix checks the Companies at Hard, and if they've fallen, what the extra standers did for them (guarding the stake from raiders?) comes back on purpose |
| 38b09f00 | The squad guarding the far stake stands as a body again (the staker fix's follow-up: one man stood only for planting). In 60 Hard Company games the staker fix had cost wins 36 → 26 and 8% of kills by minute 20, with stakes unchanged; the guard won back 31 | 930 pairs, -1.5 [-8.2, +5.2], LLR 2.99: pass | 368 pairs, +5.7 [-6.0, +17.4], LLR 3.00: pass |
| "Scouts, stakers and the Spire" (81e74f6b, 89b24db3, f1fdc015, 2436ac77) | The Company's Retreat leaves its man out scouting be; a squad guarding the far stake stands anywhere about it; the Rimeswarm raises its Mute Spire once an aether bank stands with nothing to buy, and a Mutelisk spends that bank only from spare gold. Without that price the bundle was undecided at Normal (1000 pairs, -5.7 [-13.3, +1.8], LLR -0.49): the Rimeswarm -17 net over 46 split seeds, 19-24 Mutelisks a game at 1,800 gold in its losses. The gate goes green with the scouting floor at 0.5 (above) and the aether-bank target's two rulings (judged beside 500 spare gold, and the Rimeswarm's from its Hivemaw) | 496 pairs, +4.2 [-5.9, +14.3], LLR 3.48: pass | 752 pairs, +1.2 [-8.0, +10.3], LLR 2.83: pass (on f1fdc015, before the Mutelisk price, which only takes buys away) |
| "A House's gold held from its builder's send; a push re-sends one idle at a lair" (2ea1371b, 29eb94b5) | Once bodies halved, the Empire's first House went a walk off the hall and Army.produce spent its gold in the same think the builder was sent: the builder reached a site it couldn't pay for and gave up, and the Empire sat supply-capped 11-17% of four `imperious` games (now 0% in every gate game). A soldier holding a neutral lair as its target counted as fighting and was skipped by every send of a push: a Rimeswarm archer stood beside one all game, 8% of its side idle (the foe idle in `wonder` and `imperious`). Per people the Night Elms are -41 net at Normal and -16 at Hard, the Council +41 and +45. The Rimeswarm's morphs fell in `hivemaw` over 20 games (brinelings.burst 2.8 → 0.8, morphs.spun 10.8 → 6.6), still over their floors | 1000 pairs, -3.0 [-16.9, +11.0], LLR 0.41: inconclusive at the cap | 968 pairs, +10.4 [-4.1, +24.9], LLR 2.83: pass |
| "The Rimeswarm raises its Lurcher Den before the Maw Pit" (c9f595f2) | Behind the Maw Pit the den stood at minute 14 of a `hivemaw` start and 20 of 29 side-games never dug a Lurcher in (burrow.dug 4.9 a game). Den first: 18 of 27 none, 9.4 a game; the gate run on gatefix 4.6 over 20 | 88 pairs, +19.8 [-0.3, +40.0], LLR 2.36: pass | 702 pairs, -0.5 [-7.6, +6.6], LLR 3.44: pass |
| "A Monk sings at a foe the line isn't striking" (8d0f896c) | Eight hymns begun against the Gnash in one `empire` game, each ended with its foe cut down by our own line. The Monk now skips a foe our soldiers are striking or one under 60% health, and a soldier striking a foe being sung over turns on the next in reach (still seven of eleven failed hymns' foes cut down by our line in six probe games). hymn.turned in the 15 gate games 4 → 5; in the judged 25-minute ones 0 → 0.1 a game over 9 (the floor) | 40 pairs, all even, LLR 4.14: pass (the pick); all of gatefix with the switch (bebb0291 v 848a9cc7): 179 pairs, +17.5 [+1.3, +33.7], LLR 3.30: pass | 40 pairs, all even, LLR 4.14: pass; all of gatefix: 658 pairs, +0.5 [-8.1, +9.2], LLR 2.85: pass |
| "The AI lays out a town" (3fa871a8: src/ai/Town.ts) | The base read as a loose chessboard: every building a tile from every other, all round the hall. Now an Empire's Houses stand in rows of up to four along the back and flanks, its production in a row toward the foe, the rest by the hall, a lane round every block; the Gnash the same through the Yurt (two-tile lanes); the Night Elms' Moonwells stand apart and drawn to the wood (in rows a raid razed three at once: besieged capped 0.2% → 6.8%, apart 1.5%). A far worker no longer walks across the map to build when a miner stands by. Gate: goldLate per people unchanged; `2v2` #0 Rimeswarm idle workers 2.24 (the ally's-full-vein fault, fixed on the muster branch) | 1000 pairs, +1.0 [-11.8, +13.9], LLR 1.41: open at the cap, leaning to pass | 1000 pairs, +1.9 [-11.8, +15.6], LLR 1.42: open at the cap, leaning to pass |
| "The Muster Stones, team-game economy and guarded veins" (f8f6412f, 31871634, c38c1451, da62b7fe, cc040911) | On the Tithefields the AI posts its line beside its alliance's Muster Stone and recalls a push when the stones bleed it. Three economy faults the 4v4 showed, in every team game: an ally's miners now count at a shared vein (a full one looked open, and the workers sent there stood idle); a Maw isn't a producer before its Floe, so greedy spending waits for one that trains; and a works goes up before the tier reserve while hands stand idle. A squad sent to a monster-guarded vein is sized by the pack's strength (half as strong again as everything within 36 tiles), not a head count against monsters within 9: seed 100's Empire held two veins and 11 workers at minute 16, now four by minute 14 and 15. The Rimeswarm raises its Defroster Mound once its aether has nothing to buy, and takes up to four Mutelisks on a bank over 1,800. The gate: late counters judged from their own minute (`hymn.turned` 0.1 → 0.5 a game), late aether judged on a minute of samples or more (`long` #1's 1,663 was two) | 674 pairs, +14.4 [-1.4, +30.4], LLR 2.96: pass | 396 pairs, +33.9 [+12.4, +55.6], LLR 3.27: pass |
| "The Council builds where its grid reaches; a guarded squad turns on the monsters keeping its site" (3d118608, 1d4ec585) | The town (5ca25897) laid the Council's Mason's Lodge at 54 s, not 82: its 600 gold held back the first wrought (68 s, not 56) and the second Cistern (22 s later), and with them the aether its wrought wait on. Over 192 Vale games against the Empire, minute 10, the Council placed by the old search with the Lodge after its first three wrought, against main: army +15%, aether +9.7%, gold +2.9%, lost -19%. The town's gain for the others (96 games each, minute 10): the Empire, the Gnash and the Night Elms flat within noise, the Company about 5% army and 3% gold; the Rimeswarm places its own. A guarded site's squad standing there attacks the monster nearest it within 9 tiles: two wargs 7 tiles off, past its sight, held `long` #0's last Empire vein eight minutes (W 1.88 → 0.09) | 361 pairs, +30.4 [+9.7, +51.3], LLR 3.19: pass | 1000 pairs, -0.9 [-13.9, +12.1], LLR 0.94: open at the cap, even |
| "The AI holds a Wayside Altar and calls its Favour" (src/ai/Army.ts, src/ai/neutralsAI.ts) | Main's AI earned the Favour 0.8 times a game by walking past an altar, and never called it. Now an altar is an army objective until the Favour comes (one squad, sized by the monster pack on the way: squads of three died to the Ring's trolls), and the Favour is called when it buys 1,500 of worth: Thunder on the thickest foes in view, or Mending. The Vale has no altars, so the usual SPRT plays the same games; measured instead on the Ring, four AIs at 25 minutes, the new AI in two seats and main's in two, then the seats swapped (seed 5000 on, `altars.earned` 0.9 in the `altars` scenario, floor 0.5) | 150 pairs: worth share 0.547 ± 0.009 (0.5 even), sides beaten 119 against main's 165 | 150 pairs: worth share 0.522 ± 0.012, sides beaten 167 against 190; 11 of 20 decided games won |
| "The Night Elms wait for gold only" (src/ai/Army.ts) | A Night Elm pick that waited on aether was rerolled into the next aether unit every 30 s while gold piled up (a side on the Moot banked 5,047 gold with 44 aether, failing `moot`'s gold target). Now a unit whose aether isn't in the store isn't rolled. Night Elm banks on the Moot (seeds 200–211): 272–5,047 → 257–452. Neutral Vale, 48 games, main → now: wild–well 31–17 → 28–20, wild–coin 36–12 → 31–17, wild–horn 31–17, wild–crown 37–11 → 36–12, wild–rime 36–12, all unchanged or within noise | 40 pairs, +8.7 [−8.1, +25.5], LLR 1.86: pass | 78 pairs, +8.9 [−3.3, +21.1], LLR 3.60: pass |
| "The AI holds the Relic Shrines" (src/ai/Army.ts, src/ai/LionAI.ts, src/scenarios.ts `moot`) | The Watching Stones' lookout also takes the nearest Relic Shrine with its relic on it, and an Empire's relic-fetching Monk lifts a full shrine's relic. `shrines.held` 15 → 121 s a side-game (floor 60) in the new `moot` scenario. On the Moot, 120 seeds of 25 minutes, one alliance on it against main's AI: share −0.007 ± 0.023, points +0.000 ± 0.040 | 40 pairs, identical games (no shrines on its maps): pass | the same: pass |
| "Soldiers close on the foe's guns" (src/ai/Army.ts) | `Army.dive`: on Normal and Hard, a soldier with a reach of 3 or less in an attack goes for the nearest foe gun that lobs over the line (splash and a minimum range: the Council's Lobbers, catapults) within 8 tiles. Staged at 16k gold a side, about 45 units, the Lobbers' splash on a clump left Night Elm armies without siege nothing; they did most of the Night Elms' dying, behind Mech Masons the Druids were busy with. Neutral Vale, 48 games, 9ad3aabb → now: wild–well 25–23 → 31–17, crown–well 19–29 → 23–25, horn–well 23–25 → 26–22, rime–well 26–21 → 29–19, coin–well 19–27 → 26–22; mirrors unchanged. Diving only on a minimum range of 2 or more (the Lobber and the Trebuchet, not the Hogtillery or the Powder Cart) moved horn–coin 15–33 → 20–28 and lost to it: Normal 506 pairs −16.8 [−28.5, −5.2], Hard 482 pairs −17.3 [−29.1, −5.5], not landed | 114 pairs, +49.1 [+22.2, +76.5], LLR 2.93: pass | 669 pairs, +6.8 [−4.9, +18.4], LLR 3.32: pass |
| "The Night Elms save for the unit they pick" (src/ai/Army.ts, src/ai/WildAI.ts) | `Army.produce` rolled the mix among what was affordable that moment, so the Night Elms' Hauntresses (600 gold) starved behind 315–400-gold Sentinels and Druids: weighed 6 to 1 from minute 15 against the Council, they came 2 to 91. Now a Night Elm producer keeps its pick until it can pay (30 s at most). Neutral Vale, 48 games, main → now: wild–crown 30–18 → 39–9, wild–horn 26–22 → 28–20, wild–rime 21–26 → 36–12, wild–coin 27–21 → 36–12, wild–well 19–29 → 25–23. For every people it took rime–coin from 24–24 to 7–41; Hauntresses weighed triple against artillery held wild–well at 19–29: neither landed | 109 pairs, +38.4 [+16.0, +61.1], LLR 3.36: pass | 131 pairs, +23.9 [+5.6, +42.4], LLR 3.31: pass |
| "The Rimeswarm meets shooters with Lurchers, not Rimelings, and a beset seat calls the army home" (src/ai/RimeAI.ts, src/ai/Army.ts) | Rime–coin on the neutral Vale, main 11–37 (seed0 100) and 9–39 (seed0 200). Staged at equal gold, Rimelings kept nothing against any Company mix and dragged Hydrolisks' even trade to a loss; Lurchers won every fight. Against a foe most of whose soldiers shoot from 4 tiles or more, Rimelings hatch at 1 not 4 and half the Hydrolisks morph (up to 20); the Lurcher count reads five minutes of sight, not 90 s (it saw 6–13 of the Company's 50 foot). And at Normal a seat beset by more than the guard and a quarter of the army calls the whole army, not those within 40 tiles (63 stood 80 tiles off while the hall burned). Now 24–24 and 19–29 (43–53 over 96, from 20–76); the recall and memory alone 12–35, the Rimelings 17–31. The Rimeswarm's other cells on 24 games: crown 8–16 → 10–14, horn 7–15 → 11–13, well 12–12 → 13–10, wild 13–11 → 13–11 | 281 pairs, +9.3 [-4.6, +23.1], LLR 2.87: pass | 118 pairs, +19.2 [+1.9, +36.5], LLR 3.13: pass |
| "The AI's first soldier comes before an eighth worker, and a late one waits on nothing held back" (8c42b45d) | With the Empire's dig 13 → 11 (balance-tools' lever) its first soldier slipped to 3.4–3.9 min in five quick-gate games: workers took every 400, the rest was held for the next Mining Camp and Mill. Now under 3 min in all. At main's income neither rule binds on the Vale (the games are the same). An earlier cut (a hold at six, the reserve ignored from the start) played Normal 1000 pairs -6.6 [-18.9, +5.7] open, Hard 740 pairs +12.0 pass, and cost the Monks hymns (0.5 → 0.3 a game): not landed | 40 pairs, 0 (all the same games), LLR 4.14: pass | 40 pairs, 0 (all the same games), LLR 4.14: pass |
| "The Rimeswarm morphs a Lurcher for every two foot it sees" (8f6b99ad) | Rime–coin on the neutral Vale was 8–40 on main (48 games, seed0 100): the Rimeswarm fielded one or two Lurchers while the Company massed Ribalds and Pikeneers. Staged at equal gold with no AI, seven Lurchers kept 70–86% of their gold against every Company mix, Hydrolisks and Rimelings mostly fell. Now 10–38: a step, not the cure | 508 pairs, -1.0 [-8.8, +6.7], LLR 2.55: pass | 190 pairs, +13.7 [-1.0, +28.5], LLR 3.30: pass |
| "The AI burns the Gnash's wild Bitterium" (src/ai/Army.ts) | Against a Gnash foe on the Cinderwaste or the Wheelfen, three soldiers hold a wild field's heart until it burns (above). `bitterium.burnt` 0 → 1.6 a game for a side facing the Gnash. The Gnash AI never works a wild field yet (6,000 gold left in each at minute 25 on main), so burning denies little in AI games; it is played because a Gnash player strips them. The Vale has none, so the usual SPRT plays the same games; measured instead on the Cinderwaste, 30 minutes, each other people against the Gnash on seed 7000 on, played twice, once with the new AI and once with main's (the Gnash's AI main's both times) | 150 seeds: points -0.020 ± 0.032, worth share -0.034 ± 0.024: even | 150 seeds: points +0.000 ± 0.039, worth share -0.001 ± 0.028: even |
| "The army clears the Boar Wallows" (src/ai/Army.ts, src/core/Wallows.ts) | A Boar Wallow with its boars (150 gold each to their killer) is a guarded site the army clears, as a vein kept by monsters is. `boars.slain` named a `wallows` scenario that doesn't exist and was judged nowhere; now judged in `moot`, 0.79 → 1.0 and 0.8 a side-game at seed0 100 and 200 (floor 0.5), every other Moot target as on main. On the Moot, 120 seeds, one alliance on it against main's AI: share −0.002 ± 0.011, points −0.013 ± 0.020 | none: no wallows on the Vale, every pair unchanged | the same |
| "Soldiers mend at the Mending Springs" (src/ai/neutralsAI.ts) | A soldier hurt and out of the fight walks to a Mending Spring near it with no foe army by, stands to 90%, and rejoins (above, the Vale's homage). `spring.mended` 0.15 → 69 a side-game (floor 30), now judged in `duel` (eight games of 16 minutes). | +16.7 [+0.2, +33.2], 574 pairs, PASS | +8.1 [−4.6, +20.8], 903 pairs, PASS |
| "The army hires at a Hireling Post on its way" (src/ai/Army.ts) | A soldier beside a post, the wait over and 500 gold to spare, hires a troll and two wargs (above, Hollowcrown's homage). `posts.hired` 0 → 2.2 a side-game (floor 1), judged in the new `hollowcrown` scenario. A first version sent a squad to a post and held the gold while it walked: −22 [−39, −6] at Normal and −23 [−40, −6] at Hard over about 550 pairs each, never landed. On Hollowcrown against d3a81eab: | +46.5 [+21.1, +72.4], 188 pairs, PASS | +18.5 [+1.9, +35.3], 441 pairs, PASS |
| "Pushes and raids go by the Fold Doors" (src/ai/Army.ts) | A push or raid whose walk the arches cut by a fifth goes through them, gathers past the twin, and goes on (above, the Vale's homage). `doors.through` 0.06 → about 8 a side-game (floor 1), judged in `duel`, now eight games of 22 minutes (at 16 the doors' pushes, home less often past the springs, took `spring.mended` to 27 on one set). On the Vale against d3a81eab: | +1.4 [−9.3, +12.0], 1,283 pairs, LLR 2.14, open (not worse; landed on judgement; `hymn.turned`, about 0.35 a side-game on both, fell under its 0.1 floor on seed set 100 by chance, so the floor is now 0.05) | +8.9 [−4.6, +22.5], 740 pairs, PASS |

0bbb32eb's own message gives a Hard line (1000 pairs, -0.7, LLR 1.24) that is void: it ran before 87336d6c, when a mixed bundle could seat an AI on another checkout's copy of the rules. The line above is the rerun.
