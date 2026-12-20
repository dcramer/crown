# Balance

One place for the AI-vs-AI balance picture across all six peoples: the Lionguard (`crown`), the Tuskborn (`horn`), the Thornwild (`wild`), the Rimebound (`rime`), the Wellwrought (`well`) and the Free Companies (`coin`). Each people's own doc in `docs/factions/` keeps its tuning history; this page is the current table.

## How to measure

Every tool below runs the sim in Node from the current source (`tools/fastsim/`): no browser, no `npm run build`, and the same play loop as `/?sim` (`src/simCore.ts`). Games queue for machine-wide CPU slots (three quarters of the cores, first come first served across every session), so runs from several sessions share the machine instead of piling onto it; `node tools/sim-slots.mjs` shows who holds them.

**Before a sim, check the map** (seconds, no games): `node tools/mapcheck.mjs --map <id>` (all maps and seat counts without `--map`; `--teams 0,0,1,1` for alliances, `--verbose`, `--json`). For each seat, over 10 layouts, it measures on the real pathing grid:

- the walk to veins, ley stones, villages, ruins, lairs, monster packs, the centre, each foe and the nearest ally, and the walk to the nearest foe once a mere or tide has turned;
- gold and sites within 40/80/140 tiles;
- the narrowest gap you're forced through, out of the base (`chokeOut`) and to the nearest foe (`chokeFoe`), measured in straight lines so a gap reads alike at any angle;
- buildable ground near home, woods within 30 (Thornwild) and land within 16 (rime);
- what each rebuilt people needs (§3 of the plan below): `woods30` (Night Elms, at least 100 trees), `rimeRoom16` (Rimeswarm, at least 400 tiles; only a warning, since a Maw spreads its own rime), `relicTime` (Empire, at most 130 to the nearest relic source), `stakeChain` (Company, at least 3 sites linked from the hall, every link within 24 tiles), `bloomRoom` (Gnash, at least 60 open tiles round the nearest vein within 40), `exactors80` (Council, at least 2 vein points within 80), `leys<140` (Council, at least 3 ley stones within 140). The bars live in `NEEDS` (`tools/fastsim/fairness.mjs`); a map feature's own metric goes beside them in `src/mapFairness.ts`.

**FAIL** means the seats' averages differ by more than 10% and more than a floor (6 tiles, 5000 gold, one site, one gap step), or a seat falls short of a people's need on average. **warn** means only some layouts differ or fall short. The tool exits 1 on a FAIL. `--map waste:-vents` checks a map with a feature switched off.

**The balance matrix** (the table below): `node tools/matrix.mjs`, then `--write-docs` to regenerate the table here.

- **What it plays:** every pairing on every one-against-one map. `--pairs crown-horn,wild-rime` and `--maps vale,winter,ring:2v2,ring:ffa4` narrow or widen it; `--maps all` adds teams and free-for-all.
- **The neutral pool:** `--neutral` plays the Vale (and the Tourney once built) with every homage feature off: the evidence a people's numbers are tuned from.
- **Peoples on a map:** under each grid, each people's share of wins against all the others, pooled (mirrors skipped), against the 42–58% band: ✓ when its 80% interval is inside, ✗ when its 95% interval is outside.
- **A feature's A/B:** `--maps winter:-stones` (any number of `-id`s, from `MapInfo.features` in `src/world/maps.ts`) plays the map with the feature off beside the map as made, on the same seeds and pairings, and prints each people's share on less off with a 95% interval: `moved` when the interval excludes zero, `OUT OF BAND` when either side leaves 42–58%. The Cinderwaste's vents (`waste:-vents`) are the first feature with an id.
- **Halls:** on every one-against-one map, each people also plays itself 16 times (`--hall-games N`, `--no-hall-check`; not in the gate): every seed twice, once as drawn and once with the seats on each other's halls (`GameOptions.swapHalls`). The map is a half turn of itself, so neither hall should win more. A hall that does is a rule tied to a compass direction: a fixed "+z of the hall", a scan from the north-west. A seat that wins on both halls is a rule tied to seat order. Each is OFF when its 95% interval leaves a half. mapcheck can't see either: the land is fair and the rules aren't. `node tools/balance.mjs --fa x,x --swap` plays one people's swapped mirror by hand, with the seat line in its summary.
- **Mixed teams:** `--maps moot:mixed` (any two-sided team map) plays each of the 15 pairs of peoples as allies against a field that is every pair in turn, mirrors included, the same order for every pair. A cell is the pair's wins against the field, judged against 60/40.
- **Income:** per people, gold plus aether a minute over 0–5, 5–10 and 10–20 real minutes (every rise in the treasury: mining, tax, bounty, anything), with the spread across peoples (the faction target is 10%). Reported, not gated.
- **Games:** batches of 8, both seat orders. A pairing stops once its 80% Wilson interval is inside the 62/38 line (from 24 games), or once its 95% interval is past it (from 16), and otherwise at 48. `--games N` fixes the count instead.
- **Cache:**
  - Results are cached by build hash, shared by every session and worktree (`~/.cache/crown-balance`), so a game already played on these sources isn't played again.
  - After a change, each pairing replays its two longest cached games. If both end bit-identical, the pairing's results carry over and nothing else is replayed.
- **Output:**
  - a terminal grid;
  - an HTML report (`balance-report/index.html`): the grid per map with confidence by colour, the peoples' band, seat win rates, map check, income, idle report, each A/B and trends against the last run;
  - a line in `~/.cache/crown-balance/runs.jsonl`.

**The AI's use of every feature** (`node tools/ai-report.mjs`, and `--quick` in CI): after the scenario verdicts, a usage line per registered counter, pooled over the AI sides it applies to, with a floor. A counter under its floor is a FAIL: the AI ignoring a mechanic or a feature makes its balance numbers meaningless. To add one, in the module that owns the mechanic or feature:

```ts
import { count, defineUsage } from './usage';
// people: only that people's sides; maps: only those maps; feature: not judged with it switched off;
// after: judged only in games at least that many game minutes long; min: the mean a game the AI must reach (default 1;
// never 0, which the gate fails as judging nothing); scenario: judged only in that ai-report scenario's games (one built
// to show it, e.g. `wonder`); unit: the champion or ultimate it measures (the gate lists any with no counter)
const STONE_HELD = defineUsage({ id: 'stones.held', about: 'seconds a Muster Stone is held', maps: ['winter'], feature: 'stones', min: 30 });
// in sim code, where it happens:
count(g, team, STONE_HELD);        // or count(g, team, STONE_HELD, seconds)
```

The counts are a record for the tools (`src/core/usage.ts`): the sim never reads them. `grep -rn defineUsage src` lists today's counters.

**One pairing, by hand:** `node tools/balance.mjs --fa <a>,<b> --games 24 [--map id] [--idle]` prints one JSON line per game.
- `--check N` replays N games in Chromium as well and fails unless every end-state hash matches.
- `--engine browser` (or `--url`, `--dist`) plays in Chromium pages, as before.

**The CI gate:** `node tools/matrix.mjs --gate` plays three pairings on every one-against-one map, 8 games of up to 30 minutes each. A lopsided pairing ends early, and an even one runs to the limit, which doesn't count against it. The three pairings cover all six peoples once, and each map gets a different split, so five maps cover all 15 pairings. It fails on any of:
- a pairing past the line with 95% confidence;
- a map-check FAIL that `tools/balance-baseline.json` doesn't accept;
- an idle regression against that map's numbers in the baseline (idle workers or soldiers, idle producers, banked gold, the first soldier). The idle numbers are kept per map, since one map's banked gold isn't another's; a map with none yet isn't checked.

After an intended change, `--gate --update-baseline` rewrites the baseline: every map's idle numbers, and the map flags (`--maps-baseline` alone rewrites just the flags). CI runs the gate (`.github/workflows/balance.yml`) only when sim code changes, not art, UI, audio or docs. To fit a 2-core runner in about 15 minutes, each CI run checks every map's fairness but plays the pairings on one map, the next map each run (`--rotate`). A running gate finishes, and GitHub keeps only the newest waiting run behind it. The game cache carries over between runs, so a push that leaves a pairing's games bit-identical replays two of its games, not eight.

**Reading the numbers:**
- **Noise:** a 24-game set swings about ±2.5 wins on noise alone, and 48 games about ±3.5. The matrix's intervals say the same thing more precisely.
- **Target:** every pairing within about 15–9 of 24 (62/38), and games of **20–35 real minutes**, the time a player sits through at Normal: 28–49 game minutes.
- **Game and real minutes:** the sim, the AI, the HUD clock and the `--max` flags count game minutes. Normal runs 1.4 game seconds each real second (`TEMPO`, `src/core/tempo.ts`, docs/TEMPO.md), so a 34-game-minute game takes about 24 real minutes.
  - The matrix and `balance.mjs` print both, and judge the window and "past 50" in real minutes.
  - Their default cap is an hour of real time (84 game minutes).
  - The gate keeps its 30-game-minute games, which it judges on points.
  - The notes below written before 2026-12-01 judged lengths in game minutes against the window, so their "games run long" findings were judged in the wrong unit: 33–39 game minutes is 24–28 real, inside the window.
- **Seats:** seat win rates are pooled over every pairing on a map; OFF means a seat's 95% interval excludes its fair share.
  - Every pairing on a map plays the same seeds, so one window's draws (who the pedlar visits first, where the sheep graze) weigh on every cell at once. Before calling a seat lean a map's, look at it per seed and in a second window (`--seed0 1000`), and play the hall check.

## The plan after the homages: peoples, maps and map features

The user's order (2026-12-02): no balancing until the six peoples are rebuilt as homages ([factions/README.md](factions/README.md)), and then the maps lean toward games too ([MAP-HOMAGES.md](MAP-HOMAGES.md)). Three things can tilt a game: a people's numbers, a map's shape, and a map's features. If all three are tuned together, every fix breaks something else. So each has its own owner, its own evidence and its own band.

### 1. Who gets tuned, on what evidence

| Lever | Tuned from | Never tuned from |
|---|---|---|
| A people's numbers (costs, damage, timings, income) | The **neutral pool**: the Vale with no homage features, plus the Tourney once built. These are the shapes every people must handle. | One leaning map's results. A people that struggles on one map is that map's problem. |
| A map's shape (veins, chokes, distances) | `mapcheck`: every seat equal, and every people's needs met (§3) | Win rates. Shape fairness is static. |
| A map feature's numbers (a Bright Seam's rate, Rockfall's hp, a wreck's gold) | That map's A/B: the matrix with the feature on and off (§4) | Any other map |

### 2. The bands

- **Pairings, neutral pool:** every pairing within 62/38 (the matrix's line, 80% interval inside it, as today).
- **Each people on each map** (its share of wins against all five others, pooled): within **42–58%**. This "people × map" band is new.
- **On a leaning map,** the people who plays that game may sit at the top of the band, up to 58%, but not past it. The tilt is flavour and must not decide the game. Every other people stays inside 42–58% there too.
- **Teams:** on 2v2 and 4v4 maps, mixed teams as well as mirrored ones (§5). No pair of peoples on one team above 60% against the field.
- **Pace:** 20–35 real minutes, and timeouts at most a quarter on any map.
- **Income:** in AI-vs-AI games on the neutral pool, each people's gold-equivalent income at 5, 10 and 20 minutes within 10% of the others (the faction design's own target). On each map, report it, not gate it.

### 3. Static checks, before any games

`mapcheck` must also floor what each rebuilt people needs, per seat, on every map:

- **Night Elms:** woods within reach of every hall (today's `woods30`).
- **Rimeswarm:** open land for rime (today's `rimeRoom16`).
- **Empire:** walking time to the nearest relics (lairs and shrines).
- **Company:** a stake chain from the hall to at least three sites with every link within 24 tiles.
- **Gnash:** veins near the hall with room round them for Bitterium to spread.
- **Council:** the count of vein and seam points for crewless Exactors, and three ley stones in reach for its wells.

Each map feature gets its own per-seat metric, as MAP-HOMAGES says. A map that misses a floor fails before a single game is played.

### 4. A feature is measured against its own absence

Every map feature gets an id. The matrix can turn one off on a map (`--maps winter:-stones`), so a feature's effect is the difference between two runs on the same seeds, map and builds. A feature lands only when:

- `mapcheck` scores it equal per seat;
- its on/off A/B moves no people outside the band;
- the AI uses it (§6).

### 5. Teams

The matrix today plays a team of one people against a team of another. Team maps also get a sample of mixed teams: every pair of peoples as allies, against a fixed field. This catches synergies, such as two peoples whose mechanics stack. That's a sampled check, not the full grid.

### 6. The AI has to play the feature, or the numbers lie

AI-vs-AI balance is only as good as the AI's use of what's on the map. `tools/ai-report.mjs` gets a usage line per feature and per people mechanic: a stone held, rocks broken when the path is worth it, relics carried, wrecks reclaimed, larvae spent, stakes linked, power kept positive. A feature or mechanic the AI ignores is a FAIL in the AI gate, not a balance result.

### 7. Order

1. The faction redesign lands, one people at a time. CI's gates stay green, and nothing is tuned beyond that.
2. The tools gain §2's people × map band, §3's floors, §4's feature toggles, §5's mixed teams and §6's usage lines. This is tool work, allowed now.
3. **One balancing round on the neutral pool**, people numbers only, until every pairing and every people is in band.
4. Map homages, one lean at a time (the Winterfold first). Each feature goes in through §4, and only feature numbers are tuned.
5. The full matrix on every map and mode, and the band per people per map. A miss goes back to step 4 for that map; step 3 is reopened only if a people misses on most maps.

### What this can't tell us

These are AI-vs-AI numbers. Humans exploit things the AI doesn't, especially Muster Stones, the Fold Doors and harassment. Replays keep every human game's seed and commands, so a later pass can measure human games once there are enough. Until then, a feature that looks strong to people playing it gets a second look even when its AI numbers are in band.

## Current table

<!-- matrix:begin -->
Generated by `node tools/matrix.mjs --write-docs` (don't edit by hand) on 2026-12-13 at eab89bb4, build 7505c7d0ae1c: Normal against Normal, seeds from 100, each seed in both seat orders, 84-minute cap, 16–48 games per pairing with the sequential stop. Wins for the row's people first; ✓ clearly inside the 62/38 line (80% interval), ! past it but not yet sure, ✗ past it with 95% confidence; (n) games, +t timeouts.

### The Sundered Vale, without spring, doors (`vale:-spring:-doors`)

| | Gnash | Night Elms | Council | Rimeswarm | Company |
|---|---|---|---|---|---|
| **Empire** | 29–19 (48) | 16–16 ✓ (32) | 19–29 (48) | 16–16 ✓ (32) | 16–16 ✓ (32) |
| **Gnash** |  | 22–26 (48) | 20–20 ✓ (40) | 25–23 ✓ (48) | 20–28 (48) |
| **Night Elms** |  |  | 19–29 (48) | 21–26 (48, +1) | 27–21 (48) |
| **Council** |  |  |  | 21–26 (48, +1) | 27–19 (48, +2) |
| **Rimeswarm** |  |  |  |  | 24–24 ✓ (48) |

- **Peoples** (each one's share of wins against all others, band 42–58%): Company 49% ✓ (108/222), Empire 50% ✓ (96/192), Gnash 46% (106/232), Rimeswarm 52% ✓ (115/222), Council 55% (126/229), Night Elms 49% ✓ (109/223).
- **Income** (gold plus aether a minute over the windows ending at 5, 10, 20 real minutes): Company 3557/6524/7958, Empire 3662/7236/9347, Gnash 3434/6617/8538, Rimeswarm 4232/7978/8943, Council 3676/6885/8850, Night Elms 3929/6244/6994; spread 21%/25%/28%.
- **Length:** mean 31.99, median 30.38 game minutes (decided games), mean 22.85, median 21.7 real minutes at Normal (1.4 game minutes a real minute); 58% of games decided in 20–35 real minutes; 4 past 50 real; 4 timeouts in 664; pace in band.
- **Seats:** seat 0 won 336 of 660, seat 1 won 324 of 660.
- **Map check** (`node tools/mapcheck.mjs --map vale`, 2 seats): ok.
<!-- matrix:end -->

## Earlier runs, by hand

These came before the matrix and before the maps' mirror fix (d2dee9a), so their seat numbers carry the old half-tile lean; the generated table above supersedes them for the Vale and the Winterfold.

**With Old Rowan** (c7497cd, the Thornwild's ultimate), 48 games, seeds 100–123 and 200–223.

My runs, with the Rowan-stall fix below:
- Thornwild–Rimebound 17–30 (1 timeout)
- Thornwild–Wellwrought 31–17 (0)
- Thornwild–Free Companies 22–25 (1)

The asymmetry session's runs:
- Lionguard–Thornwild 20–27
- Tuskborn–Thornwild 22–25

Every pairing is within about 15–9 of 24, or its 48-game equivalent. The two closest to the line are both Thornwild pairs, and both sit inside the noise:
- **Thornwild–Rimebound:** 36% Thornwild on 48 games.
- **Thornwild–Wellwrought:** 65% Thornwild.

Mean game length is 33–39 game minutes (24–28 real at Normal). In 38–71% of each pairing's games the game finishes inside 20–35 minutes.

## Open

- **Thornwild–Rimebound** (17–30 over 48) leans Rimebound, and no lever has closed it.
  - **It's fixed by the seed:** on seeds 100–123 the same side won 22 of 24 seeds across every variant tried.
  - **What the traces show** (first 7 minutes, every 15 s):
    - The Thornwild AI plants groves before its first Hunting Lodge on every layout (a grove at 0.25 min, more up to minute 3.75), so its first soldier comes at about minute 5. That's its economic opening.
    - What varies by layout is the Rimebound's opening: 6 soldiers at minute 5 on seed 100 (a Rimebound win), 1–3 on seed 109 (a Thornwild win). Layouts are mirrored, but the two peoples need different things from them.
  - **Tried and reverted**, 48 games each unless noted (Thornwild wins first). None of these was shipped:

    | Change | Thornwild–Rimebound | Lionguard–Thornwild |
    |---|---|---|
    | Lodge before groves, every matchup | 14–32 | 14–30 |
    | Lodge before groves, against the Rimebound only | 16–29 | — |
    | Build sites near woods | 16–29 | 20–28 |
    | An early Briar Ward with no lodge needed | 18–29 | — |

    Also no better, on 24 games each (Thornwild wins first):
    - Thorn Archer 50 hp: 9–15
    - Rimebound mix without hounds: 9–15
    - Thornwild wave bar 0.75: 10–14
    - Thornwild wave bar 1.0 against the Rimebound: 10–14
    - Groves after the lodge: 7–17
    - Growth 1.0 in the open: 9–15

    Early groves are the Thornwild's economy, and every way of trading them for an earlier army made things worse elsewhere.
  - **Status:** left at about 36%, to keep the rest of the table stable.
- **Long Thornwild wars.** 3–7 of 48 Thornwild games still run past 50 minutes, but they now end; timeouts are 0–1 in 48 (see below).
- **Lionguard–Tuskborn** belongs to the asymmetry session (docs/factions/lionguard.md), as do Lionguard–Thornwild and Tuskborn–Thornwild.

## Per map

**Seats on every two-sided map were unfair before the mirror fix (2026-12-01).** duel.ts mirrored points a tile off:
- 2,100–5,400 tiles walked differently from their twins on every map, the Vale included;
- the Vale's home ley stone was 67 tiles' walk from the south-west hall and 42 from the north-east.

Every table on two-sided maps recorded before the fix carries that lean. `tools/maphash.mjs` (`asym=`) and `tools/mapcheck.mjs` now show the halves equal.

The table above is the Sundered Vale. Other maps get their own runs here (`--map <id>`, docs/MAPS.md); a flag is a pairing a map moves past the 15–9 line.

### The Winterfold (`--map winter`)

Recorded before the mirror fix (d2dee9a); the balance-tools matrix reruns the Winterfold on exact land.

**After the AI rebuild (44549b9)**, the AI-design session's 12-game check:
- Thornwild–Rimebound 6–2 and Tuskborn–Thornwild 2–6, so the Thornwild lean below is gone.
- The new issue is length: armies stalemate at the defended gates, and a third of the games reach the 60-minute cap. The AI-design session owns that (pushes don't break a gate), so the gates stay as they are.

24 games per run, frozen builds. Wins for the first-named people first:

| Pairing | Vale, same build | Winterfold, 7-tile gates | No freezing | 13-tile gates | 12-tile gates (shipped) | + spruce at the gates (shipped) |
|---|---|---|---|---|---|---|
| Lionguard–Tuskborn | (table: 12–12) | 14–10 | | | 15–9 | |
| Tuskborn–Thornwild | (table: 13–10) | 15–9 | | | 17–7 | 20–4 |
| Thornwild–Rimebound, seeds 100 | 10–14 | **6–18** | 4–16 | 9–12 | 7–17 | 9–14 |
| Thornwild–Rimebound, seeds 200 | | | | | 3–19 | 4–16 |
| Wellwrought–Free Companies, seeds 100 | 10–14 | **6–18** | 5–18 | 8–15 | 8–16 | |
| Wellwrought–Free Companies, seeds 200 | | | | | 8–16 | |

- **What it was.**
  - The mere isn't the cause: with it never freezing, the pairings didn't move.
  - The gates were. At seven tiles, armies jammed in them. Widening them brought the Wellwrought back to 16–32 over 48 games (33%, near the line), so they're now twelve tiles.
- **What's left is the Thornwild, and it's an AI matter that the map magnifies.**
  - In `tools/mapai.mjs` traces, the Tuskborn and the Rimebound field 47–57 soldiers by minute 16 on the Winterfold, against 30–42 on the Vale. Behind two gates and a long walk, the greedy openings outgrow the Thornwild's.
  - The Thornwild AI's economic opening (groves first, its first soldier at about minute 5) can't punish them through the gates.
  - Spruce at the gates gave the Thornwild cover there but no clear gain.
  - Routed to the AI-design session. The map flag stands: **Thornwild 30% or less on the Winterfold.**
- **Seats are fair:** 47 of 96 to the south-west.
- **Games run long:** means of 33–39 minutes.

### Seats: rules tied to a compass direction (2026-12-03)

The March's seat 1 (the north-east hall) won 57% in round 5, and the Vale's won 57% on seeds 1000–1047 in round 6. Both maps are exact half turns, and mapcheck read them level. The lean came from rules.

- **How it was found.** The March's halls were swapped (seat 0 on the north-east hall), and the edge followed the corner, not the seat. A Gnash mirror over 12 seeds: 236,780 gold against 255,280 as drawn, and 257,680 against 243,680 swapped.
- **The causes:**
  - **The Gnash's Bitterium fields** (`Gnash.seed`) filled each ring from the north-west tile. One seat's crystal piled up behind its vein, the other's in front, and their Hogvesters hauled unequally. Each ring now pours toward the map's middle first, then clockwise. Over 24 seeds the gap fell from 7.8% to 2%.
  - **A routed soldier** (`Tuskborn.routCheck`) and **a worker caught in the open** (`Unit.onDamaged`) ran to "+z of the hall". That is behind the south-west hall and in front of the north-east one, toward the fight. Both now go straight away from the middle (`awayFromMiddle`, src/world/GameMap.ts).
  - **The Gnash's spots** (`Gnash.spotNear`) scanned each ring from the north-west. On the far half it now scans in the half-turned order.
  - **Lair and guard packs** stood at fixed angles round their site. Each seat met its packs from a different side. They now turn with the site's bearing from the middle.
- **The March's lairs.** A drawn layout's three lairs could all lie past a 130-second walk from one seat (mapcheck's `relicTime`, the Empire's relics, warned on 4 of 10 layouts). The north island's lair moved from (22, 70) to (20, 86), so any three now hold one within reach.
- **Numbers:**
  - March matrix, seat 0's wins:

    | Build | Seeds from 100 | Seeds from 1000 |
    |---|---|---|
    | Before | 291/650 [0.41–0.49] **OFF** | — |
    | Fields, packs and lairs | 298/642 [0.43–0.50] | 296/618 [0.44–0.52] |

    Crown–Gnash, seat 0: 9/48 → 21/48.
  - Vale mirrors, seeds 1000–1047, seat 0–seat 1:

    | Build | Crown | Gnash |
    |---|---|---|
    | Before | 21–27 | 9–39 |
    | Fields | 20–28 | 17–25 |
    | Fields, rout and spots | — | 19–24 |

    Over 96 seeds, the Gnash mirror is 38–49 with the fields alone and 43–44 with all three.
  - The Crown mirror shows that neither the packs nor the spacing change of 3eaaa8c tilts the Vale.
- **So nothing tied to a compass direction gets past again:** the matrix plays a hall check on every one-against-one map (How to measure, above).
- **Left with the AI session:** the AI's own "+z of the hall" moves, each 1–3 tiles. They are in `Army` (hurt soldiers home), `Economy` (idle hands), `WellAI` (Ashlar), `LionAI` (the seeker), `Sites` (wagons and returning hands) and `Company` (the riders' muster).

### The Drowned March (`--map march`), on exact land (d035d24)

48 games per pairing (seeds 100–123 and 200–223):

| Pairing | Wins | Mean length | Timeouts |
|---|---|---|---|
| Lionguard–Tuskborn | 25–22 | 40.0 min | 1 |
| **Tuskborn–Thornwild** | **10–37** | 36.9 min | 1 |
| Wellwrought–Free Companies | 25–21 | 37.5 min | 2 |
| **Thornwild–Rimebound** | **35–11** | 39.2 min | 2 |

- **Seats are fair:** the south-west won 96 of 186.
- **The Wellwrought 4–20 was the map.** Their supply is their wells, and the March kept its ley stones and veins far apart across water: its second stone was 106 tiles away, and it held 171k gold within 140 tiles (the Vale holds 252k). Now:
  - a nearer stone, and a drawn layout places a stone and a vein more;
  - 4 ley stones and 201k gold within 140 tiles;
  - a ford nearer the middle shortens the walk between halls from 329 to 311 tiles;
  - the Wellwrought are even: 25–21.
- **Games run long:** 37–40 minutes on average, and only 3–12 of each 24 end inside 20–35. It isn't the tide. A variant with a gentler tide (40 s in every 300) and half the marsh played as long (36.6–40.3 min) and moved no pairing. It's the islands: the halls are 311 tiles apart, against the Vale's 277. Accepted as the map's character: it's the long map of the suite.
- **Flag: the Thornwild at 76%.** They walk through woods, and on islands everyone else goes round. Thinning the fen's woods didn't help (22–2 and 20–4 against the Tuskborn), so the woods stay.
  - Against the Rimebound (35–11), it's the people's terrain: a lean, like the Cinderwaste's against them.
  - Against the Tuskborn (10–37), traces show the Tuskborn AI sortieing little on every map; on the March it can't get at a Thornwild who isn't on its roads. Routed to the AI design session.

### The Cinderwaste (`--map waste`), after the mirror fix (d2dee9a)

48 games per pairing (seeds 100–123 and 200–223):

| Pairing | Wins | Timeouts |
|---|---|---|
| **Lionguard–Tuskborn** | **32–14** | 2 |
| Tuskborn–Thornwild | 22–26 | 0 |
| Wellwrought–Free Companies | 19–24 | 5 |
| **Thornwild–Rimebound** | **10–34** | 2 |

- **Seats fixed:** the south-west won 97 of 181 decided games (54%). Before the fix it was 57 of 96. It was the half-tile mirror, not the vents, which already burst in mirrored pairs.
- **Games land in the window:** 10–15 of each 24 end inside 20–35 minutes.
- **Flags:**
  - The Lionguard over the Tuskborn: 70% on open ground, where the Tuskborn's raids have nowhere to hide.
  - The Thornwild at 23%: few woods on a waste. That's the people's terrain, and it compounds the Thornwild AI's general weakness (see the cross-map note below).

### Hollowcrown (`--map crown`), on exact land

48 games per pairing (seeds 100–123 and 200–223):

| Pairing | Wins | Mean length | Timeouts |
|---|---|---|---|
| Lionguard–Tuskborn | 29–16 | 37.7 min | 3 |
| Tuskborn–Thornwild | 14–30 | 34.4 min | 4 |
| Wellwrought–Free Companies | 23–23 | 36.5 min | 2 |
| Thornwild–Rimebound | 19–25 | 39.1 min | 4 |

- **Seats are fair:** the south-west won 84 of 179.
- **Still the most even 1v1 after the Vale:** two pairings near even. The Lionguard (64%) and the Thornwild over the Tuskborn (68%) lean, but sit near the line.
- **The first build walled its drawn natural in with woods,** and the Lionguard AI never expanded. The south road now passes the natural, and `tools/maphash.mjs` checks every map's hall-to-vein walks.

### The team maps (`--seats`), after the mirror fix

Team against team, 24 games each, odd games swapping which team holds the south-west halls:

| Map | Team (listed first) | Against | Wins | Mean length |
|---|---|---|---|---|
| The Moot | Lionguard + Thornwild | Tuskborn + Rimebound | 11–13 | 33.2 min |
| The Moot | Thornwild + Rimebound | Wellwrought + Free Companies | **7–17** | 32.6 min |
| The Long Ice | Lionguard + Thornwild | Tuskborn + Rimebound | **8–16** | 31.3 min |
| The Long Ice | Wellwrought + Free Companies | Lionguard + Tuskborn | **19–5** | 30.0 min |
| The Long Ice | Thornwild + Rimebound | Wellwrought + Free Companies | **3–20** | 29.7 min |
| The Mirefields | Lionguard + Thornwild + Tuskborn | Rimebound + Wellwrought + Free Companies | **6–18** | 34.9 min |
| The Mirefields | Wellwrought + Free Companies + Rimebound | Lionguard + Tuskborn + Thornwild | **23–1** | 32.6 min |

- **Seats are fair:** the team on the south-west halls won 26 of 48 on the Moot, 35 of 71 on the Long Ice and 25 of 48 on the Mirefields. No game timed out.
- **Games land in the window:** 14–22 of each 24 end inside 20–35 minutes.
- **The Moot's fire.** At first it singed only the Thornwild (the one people who stand in woods) and burnt their home woods: their teams went 8–16 and 4–20. Now it hurts nobody and keeps 32 tiles from every hall; the same teams go 11–13 and 7–17.
- **Flags, the same on every team map:**
  - Any team with the Thornwild loses.
  - Any team with the Wellwrought and the Free Companies wins.
  - That's the AIs' pairing strength (team games reward the strongest late game), not the maps. It's routed to the AI design session. Rerun after its rebuild.

### The maps for many players (`tools/matrix.mjs`, `tools/teamsim.mjs`)

Every seat is an AI (Normal), in Node on the machine-wide sim slots. There are 24 games per map through the matrix runner:
- **The team maps:** three pairings that cover the six peoples, a team of one people against a team of another, 8 games each.
- **The Sherds and the Hearthmouth:** peoples rotating round the sides.

Seat fairness is checked apart from the peoples:
- **The Tithefields, the Wheelfen and the Sherds:** `teamsim` with the same peoples on twin seats.
- **The Hearthmouth:** `teamsim --same`, mirror matches with one people on every seat.

| Map | Games | Wins by side | Median length | Past 50 min · timeouts | mapcheck |
|---|---|---|---|---|---|
| The Tithefields (4v4) | 24 | 12 / 12 | 30.1 min (92% in 20–35) | 0 · 0 | ok |
| The Wheelfen (4v4) | 24 | 11 / 13 | 32.6 min | 0 · 0 | ok |
| The Sherds (2v2v2) | 24 | 8 / 5 / 7 | 38.2 min | 1 · 4 at 60 min | 3 grid flags (below) |
| The Hearthmouth (8 FFA) | 24 | by seat 2 1 1 3 2 5 6 4 | 58.7 min | 21 · 0 | 1 grid flag (below) |
| The Hearthmouth, mirror matches | 24 | by seat 1 3 1 4 2 3 3 2 | 71.3 min | — · 5 at 90 min | |

- **Who falls first in a team** (teamsim, 12 games a map, twin seats on the same peoples):
  - **The Tithefields:** pockets 5, flanks 7. When its halls stood on an arc it was flanks 12 of 12 (see docs/MAPS.md).
  - **The Wheelfen:** spread over all eight seats.
  - **The Sherds:** spread across both seats of each team.
- **mapcheck** (team against team, rank by rank):
  - The Tithefields and the Wheelfen pass clean.
  - The Sherds flags ley stones within 140 tiles and the narrowest way out and to a foe (5 tiles against 7). The Hearthmouth flags the way out on its diagonal seats (3 against 5). All of these come from turning a three-fold and an eight-fold map onto the tile grid. They're accepted in `tools/balance-baseline.json`, which now also records that the Ring passes at four, six and eight seats.
- **Flags:**
  - **The Hearthmouth runs long:** median 58.7 minutes, against a target under 50. No setting of the Spill or the map moved it, over seven 12-game runs: whom it targets, when it turns (minute 15 to 40), the hunt, the brood size, and wider passes all gave medians of 56–62. Eight AIs take out a side about every four to five minutes from minute 25 or so. Ending eight-way games sooner is AI pacing (pressing a won fight to the hall), not map work.
  - **Peoples on the Hearthmouth:** the Thornwild won 12 of 24 and the Rimebound 8, against 3 each expected. The mirror matches show the seats are fair, so this is the peoples. The valley woods may favour the Thornwild; for the asymmetry session.
  - **Peoples on the team maps:** Wellwrought–Free Companies went 8–0 on the Tithefields and Thornwild–Rimebound 0–8 on the Wheelfen. On the Sherds, the Wellwrought won 11 of 11 decided games they were in. These are between peoples, not seats.
  - **The Sherds** stalls three-way in 4 of 24 games (timeouts at 60 minutes).

## What moved, and why (2026-12-01)

1. **The reach fix** (c75870e): melee reach clears separation, so riders and champions land blows. On 0470d01, right after it, the Free Companies won everywhere: 20–4, 21–3, 22–2, 17–7, 16–8. The Rimebound beat everyone else: 17–5, 17–7, 18–4.
2. **Bisecting the Free Companies.** None of these moved them more than a game or two:
   - income cuts of 26% and 27%;
   - a weaker crossbow (piercing 12 → 10);
   - dearer hired trolls and wargs;
   - an omniscient Intel;
   - their wave bar at 0.75.

   Between 8f99e12, where their builder had them even, and the reach fix, crown–coin went 10–14 → 12–12 (counter web merged in) → 5–19 (reach fix).

   A kill tally found the killers: their fast cannonballs, which hit moving infantry and splash, and Nell, a champion who levels on kills. Ranks and bounty then snowball every even fight. The fix was all of those together:
   - Nell +5% per level (was 8%), 340 hp (was 400);
   - cannon splash 0.7 (was 1.2);
   - ranks ×1.1/1.2/1.35 (was ×1.15/1.3/1.5);
   - bounty 12% (was 18%).
3. **The Rimebound:** Frostbitten 70 hp (was 85; they're Mail since the counter web), wave bar 0.7 (was 0.65).
4. **Old Rowan** brought Thornwild–Free Companies from 5–19 to 21–24 over 48.
5. **Rowan stalls** (48 games each, Thornwild against the Wellwrought and the Free Companies).

   | | Timeouts | Past 50 min |
   |---|---|---|
   | Old Rowan, unfixed | 5 and 3 | 8 and 6 |
   | Recall fix only | 4 and 1 | 11 and 3 |
   | **Both fixes** | **0 and 1** | **7 and 3** |

   - **Recall:** Rowan's recall pulled the Thornwild's own attack wave home mid-strike. It now spares units out on a wave, and needs 6 seen foes near him.
   - **Yield:** the Thornwild's victims never yielded, for two reasons. They couldn't see the army beating them (it hides in the woods and in Rowan's glade). And the Wellwrought always had gold for a hall (they bank 20–60k), though they never rebuilt one. Now, 90 seconds after its seat falls, a side yields whatever it sees, and gold counts as hope only while a new seat is actually rising.

## Balance rounds on the neutral pool (2026-12-03)

People numbers only, on the Vale with no homage features, each round measured by the full matrix (the table above is the latest).

1. **Round 1** (c3e4094):
   - the Mass Exactor runs with no crew at 15 gold (at a crew's 23, the Council out-earned everyone by 40–70%) and Mark II yields ×1.3;
   - the Company's squads cost what equal-gold fights in the open say they are worth (Triflemen 875, Arbalests 750);
   - Gnash Conscripts and the Hogvester got dearer.
2. **Round 2: the Company, 78% → 53%.**
   - No single Company number moved it. Each alone left crown–coin at 13–16 of 16: gun-team cost, splash or damage, Nell's regen or rank, refills beside her, Double Pay's haste, the pin, the AI's push share, even its men at 1 hp.
   - Only all of them together did. Fights snowball: whoever wins the first one at the Empire's door keeps winning. The kill tally showed many small edges stacking:
     - Nell (92 kills in 3 games);
     - the gun team;
     - the Ribald pin, which stops a pinned man firing at all;
     - full-price men refilled in the field.
   - Moved:
     - Nell's Captain rank ×1.15, +1 armour, 0.3% regen a second (was ×1.35, +2, 1.2%: 5.5 hp a second, more than a halberd's blow through her armour);
     - the pin at 9 volleys, and a suppressed man strikes at 0.75 (was 6 and 0.5);
     - the gun team 1000 gold (was 750, for two guns);
     - Triflemen 1000, Arbalests 860.
   - crown–coin went 1–15 → 16–16, horn–coin 1–15 → 14–30, well–coin 3–19 → 23–23, wild–coin 18–18 → 32–12.
   - rime–coin is still 4–20.
3. **Round 3: one lever for each people out of band** (the Council 65%, the Gnash 37%; main's lake pathing, 74f60e0, had lifted the Council).
   - Moved:
     - the Mech Mason 115 hp and 80 aether (was 125 and 60). The aether also spends a bank that had pushed the 2v2 gate over 1500;
     - the Conscript 360 gold (was 400), the Gnash's quick, cheap line.
   - Council 65% → 57%, Gnash 37% → 42%:
     - horn–wild 12–31 → 19–19;
     - horn–well 6–24 → 16–27;
     - wild–well 3–20 → 9–31.
   - Side effect: a weaker Council lets the Company back up to 58% (well–coin 23–23 → 17–30, horn–coin 14–30 → 8–30).
4. **Round 4.** Main's AI changes moved the table before any number did:
   - the Night Elms heal at their Moonwells (53c0462);
   - the Company reinforces at its Tallyman, and pushes stop striking villages (c2ebf4a).

   On main alone (fdc9ad1): Company 58 → 65%, Empire 50 → 36%, Gnash 42 → 35%, Council 57 → 58%, Night Elms 47 → 56%, Rimeswarm 46 → 52%.
   - Moved, one lever each:
     - the Ribald team 750 gold (was 650): suppression scales against swarming infantry;
     - Mark II yields ×1.25 (was ×1.3). At ×1.2 the Council's foes ran 30-minute games with their mines dry, and the Empire's idle workers failed the ai-gate's `long`;
     - the Conscript 66 hp (was 60).
   - Against main's baseline: Company 65 → 61%, Empire 36 → 38%, Gnash 35 → 35%, Council 58 → 59%, Night Elms 56 → 53%, Rimeswarm 52 → 55%.
   - The peoples' total distance from 50% went 60 → 55 points.
5. **Round 5: the four peoples out of band, one lever each.**
   - Moved:
     - the Militia 80 hp (was 72), the Empire's sturdier line;
     - the Rocket Shoulder every 1.8 s (was 2.0);
     - Nell +3% a level (was 5%);
     - the Lobber 320 gold (was 290).
   - Peoples: Empire 38 → 47%, Gnash 35 → 44%, Council 59 → 52%, Rimeswarm 55 → 49%, Night Elms 53 → 46%, Company 61 → 63%.
   - Total distance from 50%: 55 → 29 points. Only the Company is out of band.
   - Its edge is now by matchup: it crushes the swarms (horn–coin 8–32, rime–coin 11–36) and loses to the Night Elms (4–19).
6. **Round 6: tried and dropped.** Judged on two seed windows (seed0 100 and 1000, pooled, σ about 2.4), against main measured the same way (cd9e267: unit spacing 3eaaa8c and the Gnash Refinery fix 9a29056 had both landed).
   - Tried:
     - the Mech Mason 105 hp (was 115);
     - the Wonder 3000 gold (was 4000). The Empire's army stalls about minute 18 while it banks for the Wonder; it laid one in 45% of games and won 81% of those.
   - Main → round 6: Empire 45.5 → 45.8%, Gnash 54.6 → 56.3%, Night Elms 48.0 → 47.0%, Council 57.3 → 57.6%, Rimeswarm 42.8 → 41.1%, Company 52.7 → 53.0%.
   - Distance from 50%: 28 → 33 points, all inside σ. Neither lever moved its people, so both stay at main's numbers.
   - At 105 the Mason left its worst pairing where it was: wild–well stays 15–49 (13–35 and 2–14 in the two windows), so the Council's edge on the Night Elms is elsewhere.
   - Main's pace: 70 timeouts in 1368 games. Median 24–25 real minutes, 56–62% of games inside 20–35.
   - Main's pairings furthest from even:
     - rime–coin 23–72;
     - wild–well 15–49;
     - wild–coin 64–27;
     - crown–horn 35–61.
   - Window 1000 leans to seat 1 (seat 0 wins 0.43), most of all with the Gnash in it: the Gnash win 73–35 from seat 1 and 44–63 from seat 0. Window 100 shows no lean (314–328).
   - Mapcheck finds the Vale exactly even on both windows' layouts, so the lean is in the rules. The likely causes are the compass-bound rules the maps session found on the March: the Gnash fill their Bitterium fields from the north-west, and lair packs face fixed angles.

7. **Round 7: the Lobber and the Hydrolisk.** Two seed windows (seed0 100 and 1000), pooled, on main cfb7fb0 (the Nell spell fix d617f8b and the seat fix 77afb33).
   - Moved, from a kill tally (6 games each of wild–well, rime–well and rime–coin, gold value killed by unit):
     - **The Lobber's splash 0.75 (was 1).** It was the Council's top killer by far: 296k gold of Night Elms and 331k of Rimeswarm, against the Mech Mason's 90k and 139k. That is why two cuts to the Mason left wild–well where it was.
     - **The Hydrolisk 34 hp (was 30).** It does most of the Rimeswarm's killing (613k gold of Company), and the Company's Outriders, Ribalds and guns shred it.
   - Pooled peoples (σ about 2.4): Empire 48.1%, Gnash 57.2%, Night Elms 47.2%, Council 48.6%, Rimeswarm 48.6%, Company 50.6%. Every people is inside the band. Total distance from 50%: 15 points.
   - Against main cfb7fb0, both windows pooled: Empire 48.3 → 48.1%, Gnash 55.2 → 57.2%, Night Elms 46.4 → 47.2%, Council 53.2 → 48.6%, Rimeswarm 47.5 → 48.6%, Company 49.8 → 50.6%. Distance from 50%: 17 → 15 points.
   - By pairing (main → round 7):
     - wild–well 13–51 → 30–64 and well–rime 44–45 → 29–58: the Lobber's splash was the Council's edge on both;
     - horn–rime 53–28 → 60–23: the sturdier Hydrolisk did not help the Rimeswarm against the Gnash;
     - rime–coin 28–64 → 19–59.
   - The Gnash sit at 57.2%, near the edge. Their lever waits for ai-design's compass fix, which also moves the Council.
   - Main's research guard (1d7342bc, no upgrade before the first soldier) adds about +2.6 to the Company on top, by ai-design's own two-window A/B. That is not re-measured here.
   - Timeouts: 66 of 1376 games. Median 24.4–24.9 real minutes, 63% of games inside 20–35.
   - Pairings still furthest from even:
     - horn–rime 60–23;
     - wild–coin 56–19;
     - rime–coin 19–59;
     - wild–well 30–64;
     - well–rime 29–58;
     - wild–rime 32–58.
   - Window 1000 still leans to seat 1 (294–377, about 3σ). Window 100 does not (308–331).
   - The lean is not round 7's: main leans the same way on window 1000 (294–336), and the same layouts lean in every build (1000 and 1004 most).
   - The seat fix halved the Gnash's part of it. On window 1000 the Gnash won 41% from seat 0 and 68% from seat 1 before the fix; on main it is 51% and 59%.
   - The hall check (each people's mirror, on both halls) is even on both windows: hall 0 won 36 of 77 and 34 of 72.

8. **The reference from here on: every seed in both seat orders** (e86a01ba, build 7ea5a7207390; the table above is its window 100).
   - **Why the seat numbers above don't compare.** Rounds 1–7 played seed i in one seat order only: [a, b] on even i, [b, a] on odd. Some layouts favour one people from either seat (on seeds 1000 and 1004: 8–21 in matrix order, 18–11 reversed), and in window 1000 the even and odd seeds didn't cancel. That was round 7's "seat lean"; it was never a rule. The matrix now plays game i on seed seed0 + (i >> 1), sides reversed on odd i, as the hall check does. Its cache key carries the scheme, so no older game is reused, and the trend arrows compare like with like.
   - Seats are now even: seat 0 won 301 of 613 decided games on window 100 and 298 of 620 on window 1000 (round 7: 294–377).
   - Pooled peoples (σ about 2.4): Empire 51.5%, Gnash 49.0%, Night Elms 46.8%, Council 55.2%, Rimeswarm 44.6%, Company 52.4%. Distance from 50%: 19 points. The Council and the Rimeswarm sit just past 45–55.
   - Against round 7 the Gnash went 57.2 → 49.0 and the Council 48.6 → 55.2. The only sim change between them is the research guard (ca523f37, about +2.6 to the Company by ai-design's A/B), so most of the move is the seeding: round 7's Gnash were flattered by the seeds that favoured them from seat 1. Round 7's rounds-on-rounds deltas still hold, since both sides of each were played the same way.
   - Pairings furthest from even (pooled): rime–coin 11–50, wild–coin 50–12, horn–rime 49–14, wild–well 21–50, horn–coin 26–53, wild–rime 33–56, horn–well 33–54. Only six of fifteen are ✓ in either window.
   - Income spread 35/22/20% at 5/10/20 real minutes on window 100 (35/23/23% on 1000): still past 15%. The Company earns least, the Rimeswarm most.
   - Pace: 95 timeouts in 1328 games, median 24.7–24.8 real minutes, 60% inside 20–35.
   - **The March on the same build,** both windows pooled, seeded the same way: Empire 66.4%, Gnash 40.9%, Company 45.1%, Rimeswarm 47.7%, Council 48.6%, Night Elms 50.9%. Its seats still lean (seat 0: 276 of 640 on window 100, outside its 95% interval; 304 of 652 on 1000). With each seed in both orders that is no longer seed luck, so it is the map's: a March problem, not the peoples'. The Empire's +15 against the Vale is the March's too; the old March runs (Empire 63–69, Gnash 30–37) predated the Gnash Refinery fix.
   - The Night Elms' foot units stand 3.5 from 2ff17f54 (art, was 3.25): their shots leave higher and they are taller targets. That is after this reference; runs either side of it are compared apart.

9. **Round 8's re-baseline, after the AI fix stack** (237bdfc5, build a4c4d6763528; the table above is its window 100). No people lever yet: this measures what landed since round 8's reference, all at once.
   - **What changed since 7ea5a7207390** (sim only):
     - units at half scale in the rules (0dfd970b): radius and stature halved, speeds and ranges unchanged, melee strikes a building from any tile round it;
     - the carry economies: the Empire (3c9a9786), the Rimeswarm (e737ba44, 45ffb2f1), the Gnash haul (56359765, 53eeddde);
     - home veins moved to a 10-tile walk on eight maps (2d680187);
     - new units: the Company's Shearman (ebf934b4, built by its AI from eab969ed) and the Gnash's Flame Tankard (80e0a7be);
     - the Siege Contract battery fires only on seen spots (7192130f);
     - the AI: scout reaches the foe (0bbb32eb), champion and building gold holds (72b8dcb0, 2ea1371b), the army bundle, the Monk's hymn targets (8d0f896c, bebb0291), the Rimeswarm's Lurcher Den order (c9f595f2), the tumours' veil off;
     - statures re-measured for every people's new art, the Empire's buildings by density (5446c59c).
   - **The neutral Vale is now `vale:-spring:-doors`:** the Vale has two homage features, both off. The Fold Doors cut a 6×6 clearing round each arch even when off, so the terrain differs slightly from the reference's `vale`, and the trend arrows see a new setup. The comparison here is by hand.
   - Pooled peoples, both windows (σ about 2.4), against the reference: Empire 51.5 → 56.4%, Gnash 49.0 → 41.9%, Night Elms 46.8 → 42.0%, Council 55.2 → 62.7%, Rimeswarm 44.6 → 51.1%, Company 52.4 → 46.7%. Distance from 50%: 19 → 40 points. Both windows agree on the Council (62, 63) and the Night Elms (42, 42); the Gnash differ (38, 46).
   - Out of 45–55: the Council (high), the Gnash and the Night Elms (low). The Empire is at the edge.
   - Pairings furthest from even (pooled): wild–well 6–42, crown–coin 35–5, rime–coin 16–56, well–coin 64–24, crown–horn 65–31, horn–wild 64–32, horn–coin 30–58, horn–well 36–60.
   - Per-game means against the reference: the Gnash's kills per loss fell 1.38 → 0.90 and the Council's rose 1.40 → 1.54. Income at 10 real minutes rose for every carrier (the Empire 5914 → 7468, the Rimeswarm 6322 → 7708, the Gnash 5241 → 5716) and the Council (5940 → 6792), but hardly for the Night Elms (5272 → 5500).
   - Income spread 31/34/38% at 5/10/20 real minutes (window 1000: 28/34/37%), up from 35/22/20. The Empire earns most and the Night Elms least.
   - Pace: 3 timeouts in 1288 games (was 95). Median 21.0–21.2 real minutes (was 24.7), 52–55% inside 20–35. Still in band, but near its floor: half scale and melee on buildings end games sooner.
   - Seats even (324 of 655 and 299 of 630). The Night Elms' mirror on window 1000 went 3–12 to hall 1 (7–9 on window 100); no other people's did. Watched, not acted on.
   - Next: one lever each for the Council, the Gnash and the Night Elms, and the income spread, which now has the Night Elms at the bottom.

10. **Round 8's levers: the Night Elms' Entangled Vein at 9, the Gnash's pour at 26** (measured on 7c645d23, builds 326a5ff615d3 and 938ad60e55ab; landed on the main after it, with the Muster AI changes, which the next baseline measures).
   - **Why the Gnash fell: a bisect on wins** (the Gnash against the Empire, 16 games, seed0 100, `vale`). Judge the next haul change on wins too:

     | Commit | Gnash wins of 16 |
     |---|---|
     | f2698f51^, f2698f51 (tier delay), ddd1239d^1 | 11 |
     | ddd1239d (Empire carry) | 10 |
     | c581120a, d6418eea, 0a5ff574 | 14 |
     | d8e81093 (brings 0ea28f31, the Empire's camp placement fix) | 8 |
     | a37821fe (the haul's pour 28 → 24 and the Hogvester's speed back) | 3 |
     | cbca21c3, 3d60734c, df643efb | 3 |
     | 237bdfc5 | 2 |

     0ea28f31 is a fix and stays; the haul revert took the rest. Half scale cost the Gnash nothing against the Empire, and 8 → 5 against the Council.
   - **Why the Night Elms fell:** their income at 10 real minutes rose 4% through the carry and vein changes, against 9–26% for every other people. They stay at the resource (docs/factions/thornwild.md), so nothing in those changes reached them.
   - **Why the Council rose, and why it isn't levered:** at half scale its tier 2 came sooner and its army at 10 minutes was about 30% larger, the Lobber its top killer. Then the AI town layout (5ca25897) took it from 62.7% to 44.8% on its own, so the Lobber cut tried here (splash 0.75 → 0.5) sank it to 34.5% and was dropped.
   - **The town layout moved the Empire, not the statures.** On 7c645d23 the Empire went 56.4 → 68.6%. Isolated on window 100 (48 games each, Empire–Council and Empire–Rimeswarm):
     - the old AI placement: 25–23 and 20–28, the same games as 237bdfc5;
     - the town for the Empire only: 28–20 and 33–15;
     - the town for all but the Empire: 29–19 and 26–22;
     - the town for all: 20–4 (stopped at 24) and 33–15.
     The statures of the Council, Night Elms and Rimeswarm art (52bb51cf, 951032ac, 4376dfc8) changed no game. The town lifts the Empire's own play and costs the Council's (its income at 10 minutes down 6%). That is an AI-skill gap, not a people's strength, so the Empire gets no lever for it: a person lays out their own town. The Council's loss went to the AI.
   - **Baseline on 7c645d23,** pooled (σ about 2.4): Empire 68.6% (out), Night Elms 34.3% (out), Gnash 45.3%, Council 44.8%, Rimeswarm 53.9%, Company 52.5%. Distance from 50: 51. Income spread 28/33/32% at 5/10/20 real minutes. 5 timeouts in 1288 games, median 21 real minutes.
   - **With the three levers** (the vein, the pour, the Lobber cut): Night Elms 34.3 → 50.1%, Gnash 45.3 → 53.1%, Council 44.8 → 34.5%, Empire 62.5%, Rimeswarm 48.6%, Company 50.4%. Distance 33. Income spread 23–26/27/28–30%; the Night Elms' 10-minute income 5420 → 5900.
     - The Gnash's pairings: Empire 67–29 → 61–35, Company 18–54 → 23–41, Night Elms 63–33 → 47–33 (the vein lever too), Rimeswarm 39–56 → 44–36. No overshoot; the Council's 57–39 → 72–24 is the Lobber cut's.
     - The Night Elms' pairings: Empire 34–62 → 57–39, Council 12–52 → 36–43, Rimeswarm 22–58 → 37–43, Company 47–49 → 53–43.
   - Landed: the vein and the pour, without the Lobber cut. Their sum without it was not measured on 7c645d23, since main has moved on; the next baseline measures it.

11. **The baseline after round 8** (530b8a6b, build a5222aa42559; the table above is its window 100). It has the vein and the pour, the town layout, and the Muster landing's AI changes: the guarded-vein squads, +14 Elo at Normal and +34 at Hard.
   - Pooled (σ about 2.4): Company 50.4%, Empire 64.1% (out), Gnash 53.0%, Rimeswarm 46.7%, Council 40.7% (out), Night Elms 46.5%. Distance from 50: 34, down from 51 on 7c645d23.
   - Pairings furthest from even: rime–coin 4–28, crown–coin 40–8, well–rime 29–66, crown–well 46–18, horn–well 66–30, horn–coin 36–59, crown–rime 61–35, crown–horn 62–34.
   - Income spread 21–24/29–30/32–36% at 5/10/20 real minutes. The Night Elms earn least at 10 and 20 (5940, 6770), the Empire and the Rimeswarm most.
   - Pace: 6 timeouts in 1264 games, median 21.0–22.1 real minutes, 54–58% inside 20–35.
   - Seats even. The Gnash's mirror on window 1000 went 4–12 to hall 1 (7–8 on window 100). Watched, as with the Night Elms' in item 9.
   - Next: the Council's lever waits on the AI's town fix for the Council, since the town cost it 6% of its income. The Empire's waits on the same. Nothing for the Empire's town lead goes into its numbers.

12. **The baseline after the Council's town fix** (f381d01e, with 58bbf10c; build 68d5ca854574; the table above is its window 100).
   - Pooled (σ about 2.4): Company 47.6%, Empire 58.1%, Gnash 50.0%, Rimeswarm 43.0%, Council 56.9%, Night Elms 43.3%. Distance from 50: 31.
   - The fix took the Council 40.7 → 56.9% and the Empire 64.1 → 58.1%.
   - Out of 45–55: the Empire and the Council (high), the Rimeswarm and the Night Elms (low).
   - Pairings furthest from even: rime–coin 14–48, crown–horn 61–19, wild–well 29–67, crown–coin 43–21, horn–wild 63–32, well–coin 62–34.
   - Income spread 21–23/28–30/28–32% at 5/10/20 real minutes; the Night Elms earn least, the Rimeswarm and the Empire most. Pace: 6 timeouts in 1296 games, median 20.8–21.4 real minutes.
   - The Company's mirror on window 1000 went 13–3 to seat 0 (7–9 on window 100). Watched.
   - **A cache fix behind this baseline.** The matrix carried a cell from any older build in the shared cache whose two longest games replayed the same. A patched Rimeswarm AI from an experiment tree changed only some games, passed that probe, and its rime–coin games were carried into this baseline's window 1000. That cell was replayed uncached (12–34, the experiment's 13–33). Cells now carry only from builds a matrix ran from a clean commit (`cleanBuilds` in tools/matrix.mjs).

13. **Round 9** (measured on 508ff067; each lever pooled over both windows against item 12's baseline).
   - **The Council: the Lobber's splash 0.6, not 0.75** (landed; build f3c86a6df67a). Council 56.9 → 55.5%; well–coin 62–34 → 55–40, well–rime 54–41 → 40–40, horn–well 49–46 → 43–53. Wild–well stayed 27–69: the Lobber is the Night Elms' top killer but not what decides that pairing now. Distance from 50: 31 → 29. ai-gate clean (ai.scoutFound at its floor, as on main).
   - **The Night Elms: the Entangled Vein yields 10 gold, not 9** (landed; build ea646a54bd5f, on 10bfe68c with the Lobber). Night Elms 42.8 → 51.5%; their income at 10 minutes 5.9–6.0k → 6.2–6.3k, the spread there 29 → 24–25%. Wild–well 27–69 → 35–61, horn–wild 63–32 → 56–40, crown–wild 45–51 → 36–44; wild–coin went 45–35 → 67–29 and the Company to 45.8%. Distance from 50 stays 29 (the Empire's 58.9% is most of it). ai-gate clean but ai.scoutFound at its floor.
   - **The Empire: Villeins dig 11 a second, not 13** (landed after ai-design's opening fix; item 16). Measured first on 508ff067: Empire 58.1 → 48.1%, crown–horn 61–19 → 44–36, crown–coin 43–21 → 34–30, crown–wild 45–51 → 31–65; distance 25 (build c709fdd95afa). It failed ai-gate then: the Empire AI's first soldier went from 2.7 minutes at most to 3.6–3.9 in five games, and every income cut did that (camps a tile further out: 3.8–4.1 in 18 games). The cause was the AI's (the hall trained Villeins through the first soldier while the Feudal Age waited on gold), fixed in 8c42b45d.
     - Dig 12 barely moved the income (7.4–7.6k at 10 minutes against 7.7k) or the Empire (59.1%). Militia at 70 health: 57.1%. A Mining Camp at 500: 54.2%, crown–coin still 65–31, the 20-minute income unchanged.
     - The Empire's income at 10 minutes is below the Rimeswarm's (7.7k against 7.9k); its lead shows at 20 (9.3k), in Villeins (11 → 25) and buildings (40–55), against a Gnash army that stops growing.
   - **Rime–coin (14–48) is the AI's, not the rules'** (with ai-design). Seven rules probes moved nothing past noise: the Rimeswarm in mail rather than light 19–44; no splash on the Company's guns 15–49; Hydrolisks at 40 health 3–29; no Ribald suppression (identical games); Lurchers wanted at 6 13–34; no Riders in the Company AI's mix 6–34; no Company chevrons 17–54.
     - The Rimeswarm's economy and army are the same against the Company as against the Empire (49–47). It trades about 1:2 in the field against the Company (1.3:1 for it against the Empire), loses two to three times the workers and home units to raids, and almost never reaches the Company's base.
     - Found on the way: the Company's bounty pays a Rimeling on the pair's price (550, not 275).
   - **The Night Elms float 2–3k gold at 10 minutes** in most games against the Council, their army 2–9k: the Warden's reserve (WildAI `reserve`). Their income is still the lowest (5.9–6.0k at 10 minutes).

14. **The baseline after round 9** (d66605cb: the Lobber at 0.6, the vein at 10, and ai-design's Lurcher step 5d044bbf; build f30fd190c30a; the table above is its window 100).
   - Pooled (σ about 2.4): Company 46.1%, Empire 60.1%, Gnash 47.8%, Rimeswarm 42.0%, Council 53.3%, Night Elms 50.6%. Distance from 50: 28 (31 at item 12).
   - Out of 45–55: the Empire (high; dig 11 waits on ai-design's opening fix) and the Rimeswarm (low; with ai-design, rime–coin 14–50).
   - Pairings furthest from even: rime–coin 14–50, crown–horn 61–19, wild–coin 67–29, crown–coin 43–21, horn–rime 59–35, wild–well 35–61.
   - Income spread 20–23/24–25/31% at 5/10/20 real minutes (28–30% at 10 before the vein); the Night Elms still earn least at 20 minutes (6.9k against the Empire's 9.5–9.6k). Pace: 3 timeouts in 1320 games, median 21.0–21.7 real minutes.
   - Window 100's mirrors went 37–56 to hall 0 and 58–35 to seat 0 (both past the line; window 1000's 47–41 and 44–44 are even), and the Company's mirror on window 1000 13–3 to seat 0 again. Watched, as at item 12.

15. **Round 9 continued, the Company: a staked vein pays 10.5 gold a second, not 10** (`ZERO.pay.vein`; measured on 285072ba, pooled over both windows).
   - Cause: wild–coin 67–29 after the vein, with the Company at 46.1% and earning second least (6.1–6.4k at 10 minutes). Its squads die to the Night Elms' archers, Priestesses and bears; against them it signs the Lairbreaker Contract and trains about 96 wargs a game, but signing the Riders instead left wild–coin at 61–35 (seeds 100 and 1000), so the contract isn't it. That run also puts the pairing's lean near 62–64%, at the line.
   - At 10.5: wild–coin 58–38, horn–coin 43–53, crown–coin 62–34, rime–coin 17–31 (stopped early); Company 45.4%, Night Elms 48.7%. Distance from 50: 28 → 27. ai-gate clean but ai.scoutFound at its floor.
   - At 11: Company 52.9%, wild–coin 38–42, but horn–coin 21–43 and crown–coin 48–16; Gnash and Night Elms 46.0%; distance 33. Not landed. When ai-design's rime–coin fix takes the Company's wins there, 11 is the next step.

16. **Round 9 continued, the Empire: Villeins dig 11 a second** (on 559df02a: the stake at 10.5 and ai-design's first-soldier fix 8c42b45d; pooled over both windows; build 5a6e0d425248 on d6fac550, whose window 100 is the table above).
   - Every people inside 45–55: Company 46.4%, Empire 51.0%, Gnash 51.5%, Rimeswarm 45.5%, Council 55.3%, Night Elms 49.4%. Distance from 50: 27 → 17.
   - The Empire's pairings: crown–horn 61–19 → 43–37, crown–coin 62–34 → 49–31, crown–wild 36–44 → 33–47, crown–well 47–49, crown–rime 36–36. Its income at 10 minutes 7.7–7.9k → 7.0–7.2k.
   - Still past the line: horn–rime 59–35, wild–well 35–61, rime–coin 17–31 (ai-design). Income spread 21/24–25/29–30% at 5/10/20 real minutes: the Night Elms 6.2k and 6.9k against the Rimeswarm's 8.0k and the Empire's 9.3–9.5k.
   - ai-gate passed all 17 scenarios. Pace: 2 timeouts in 1312 games, median 21.2–21.5 real minutes.

17. **The baseline after ai-design's rime–coin fix** (eab89bb4: Lurchers against shooters, a beset seat calls the army home; build 7505c7d0ae1c; the table above is its window 100).
   - Pooled (σ about 2.3): Company 45.6%, Empire 49.8%, Gnash 48.4%, Rimeswarm 53.1%, Council 53.9%, Night Elms 49.2%. Every people inside 45–55; distance from 50: 14 (17 at item 16).
   - Rime–coin 17–31 → 51–45 and horn–rime 59–35 → 51–44: both were the Rimeswarm AI's.
   - One pairing past the line: wild–well 28–60, with ai-design. Three rules probes left it where it was: the Lobber's splash (item 13), the Night Elms' vein at 10.5 (34–62, and crown–wild 6–34), the Mech Mason in mail rather than plate (36–60). The Night Elms die in the field to Lobbers (411k of 973k in 16 games) with an archer-heavy army and no answer to artillery, and lose 141k at the Council's base (61k at the Empire's).
   - A Company stake at 11 (item 15's next step) measured on it: Company 45.6 → 53.2%, but horn–coin 39–57 → 34–62 and rime–coin 51–45 → 38–58; distance 16. Not landed: the stake stays 10.5, the Company inside the band at its edge.
   - Income spread 21/25/28–31% at 5/10/20 real minutes; the Night Elms earn least (6.2k, 6.8–7.0k). Pace: 6 timeouts in 1360 games, median 21.1–21.7 real minutes.

18. **Round 10, the Night Elms: the Entangled Vein yields 8 gold, not 10** (on 6b90c54b: ai-design's 9ad3aabb, the Night Elms save for the unit they pick; f1d37208, soldiers dive splash guns; 36f62892, a pick waits for gold only; pooled over both windows).
   - The saving fix let the Night Elms build Hauntresses (27–44 a game, from 1–10) and Mountain Gaunts at last: on f1d37208 they won 69.0% (crown–wild 19–69, wild–rime 63–24, wild–coin 56–16) and the Gnash fell to 42.8%. Round 9's vein 10 had been making up for an AI that couldn't spend.
   - Vein 8: Night Elms 48.2%, Council 50.5%, Rimeswarm 51.7%, Company 47.1%, Gnash 46.2%, Empire 56.7%; distance from 50: 17. Every Night Elms cell inside the line (wild–well 41–55, wild–coin 56–39). Vein 8.5: Night Elms 55.8%, Gnash 44.3%, distance 20. Vein 9 (on 9ad3aabb): 59.6%. The Gaunt's splash at 0.8 (on 563b0671): 64.2%, too little to land.
   - Left for round 10: the Empire at 56.7%, and three cells the dive moved with neither the Night Elms nor the Council in them (e4437508 → f1d37208): crown–horn 45–35 → 60–36, crown–coin 49–31 → 56–24, horn–coin 39–57 → 34–62. The dive goes for every splash gun with a dead zone, the Gnash's Hogtillery and the Company's Powder Cart among them; ai-design kept it because the narrower dive measured weaker (SPRT −17 on Normal and Hard).
   - Income spread 22/32–33/27–30% at 5/10/20 real minutes: the Night Elms earn least again (5.7–5.8k at 10), which win shares say is fine. Pace: 3 timeouts in 1384 games, median 21.2–21.6 real minutes.

19. **Round 10 continued, the Empire: its archers step up from the Castle Age, not the Feudal** (`Player.upgraded`; on 4ba0575d, pooled over both windows).
   - Why: at 56.7% the Empire's Archers did most of the killing against the Gnash (412k of 1,060k lost in 16 games) and the Company (1,084k of 2,899k), with Longbowmen next. With +1 piercing an Age on top of the shared research they reached 11 (Longbowmen 12) where everyone else's shooters stop at 8, and every Archer has the Feudal Age, since the Archery Range waits on it: the step was a flat +1.
   - Result: Company 48.6%, Empire 49.3%, Gnash 48.5%, Rimeswarm 52.1%, Council 51.9%, Night Elms 49.7%; distance from 50: 8 (17 at item 18). crown–horn 60–36 → 41–39, crown–coin 56–24 → 57–39, crown–rime 36–44 → 42–54.
   - The other lever measured beside it: the Empire's Archer at 425 gold rather than 375, distance 9, with crown–rime 38–58.
   - One cell past the line: horn–coin 34–62, which the dive moved from 39–57 (the Gnash's Hogtillery and the Company's Powder Cart both get dived; the Company's Triflemen reach them).
   - Income spread 22/32–34/28–33% at 5/10/20 real minutes. Pace: 3 timeouts in 1384 games, median 21.2–21.6 real minutes.

20. **Round 10 continued, the Gnash: the Conscript costs 330 gold, not 360** (on 9f3692b8, whose sim is 1fafc1fd's; pooled over both windows).
   - Why: horn–coin 34–62 was the one cell past the line. At 10 real minutes the Company fielded about 43 units to the Gnash's 14 fighters on even income and even losses: the Triflemen's pierce bites the Gnash's light Conscripts and Rocket Shoulders ×1.15, and the Gnash's answer, the plate Tusk Rider, waits on the Keep and the Stables and comes at about minute 19. The Gnash AI already counter-picks Riders (ai-design); they arrive too late. So the lever is the cheap masses the Gnash are built on.
   - Result: Company 47.3%, Empire 48.9%, Gnash 51.7%, Rimeswarm 51.6%, Council 51.5%, Night Elms 49.0%; distance from 50: 10 (8 at item 19). horn–coin 34–62 → 36–52 (16–32 and 20–20 in the two windows), crown–horn 41–39 → 47–49, horn–rime 53–43 → 55–41. No cell past the line: the Vale meets the bar.
   - The other lever measured beside it: the Conscript at 72 hp, not 66, at 360 gold. horn–coin fell to 4–28 (2–14 in each window, stopped early): tougher Conscripts made the Gnash worse against the Company, not better.
   - Income spread 21–22/32–35/27–32% at 5/10/20 real minutes; the Night Elms earn least, which win shares say is fine. Pace: 4 timeouts in 1376 games, median 21.1–21.6 real minutes.

21. **The other 1v1 maps, as made** (on 1fafc1fd, before item 20's Conscript; pooled over both windows, about 1,300 games a map; band 42–58% per people; ✗ = the 95% interval outside it).
   - The Winterfold: Night Elms 66.4% ✗, Council 29.4% ✗, Rimeswarm 59.7%, Empire 54.3, Company 44.9, Gnash 43.0; distance from 50: 63. Twelve cells past the line.
   - The Drowned March: Council 67.1% ✗, Empire 58.5%, Rimeswarm 41.3%, Night Elms 37.9%, Gnash 50.1, Company 44.2; distance 52. wild–well 2–30.
   - The Cinderwaste: Company 59.8%, Council 39.2%, Rimeswarm 57.4, Gnash 51.3, Empire 50.4, Night Elms 42.2; distance 37.
   - Hollowcrown: Gnash 62.8% ✗, Company 41.6%, Council 38.5%, Night Elms 54.9, Rimeswarm 51.1, Empire 50.0; distance 39.
   - `mapcheck` finds no seat lean on any of the four, so the misses are between peoples. The Council swings most by map: 29% on the Winterfold, 67% on the March. Pace is fine on all four: median 20.0–23.5 real minutes, 2–9 timeouts a window.
   - Next (§4): each map with every feature off beside the map as made, on the same seeds, to split the features' lean from the shape's.

22. **The Drowned March: one Black Seep a side, not two** (933be2df, made by the maps session; measured on a3fd2e2f with the same one-line change, pooled over both windows, about 1,280 games each way).
   - Why: the feature A/B put the Council's lean on the seeps. With them off, the Council fell from 65% to 49%. `mapcheck` counted 5 ley stones within 140 tiles of each hall; the Council needs 3. The home moat's seep was the one too near home.
   - Result: Council 65.2 → 54.1%, Rimeswarm 40.7 → 48.1%, Night Elms 38.0 → 42.3%, Gnash 54.4 → 56.8%, Empire 57.1 → 58.3% ✗, Company 43.1 → 40.6% ✗. Distance from 50: 55 → 38. Cells past the line went from 8 to 3: crown–coin 37–3, horn–well 63–33, wild–well 12–51.
   - The other lever measured beside it: one Seep plus an outpost village by the moat bridge (40,168), which `mapcheck` showed the Company lacked (villages within 80 tiles: 1.7 against the Vale's 3.4). The Company came back to 52.5%, but the Night Elms fell to 21.9% in window 100, losing 6–26 to the Company and to the Council. The Night Elms never claim villages (they free them), so a village by every hall pays everyone else. Not landed.
   - Pace: median 24.1–24.2 real minutes, 3–5 timeouts a window.
   - Next: a Wellwright ruin at the outpost spot instead, which the Company can stake and the Night Elms take like anyone.
   - That ruin, an Old Watchfire by each moat bridge (769c665e), measured beside 933be2df on the same seeds: distance 38 → 35. The Company went 40.6 → 42.5% with no more income at 10 minutes, the Empire 58.3 → 61.2% ✗, and the cells past the line went from 3 to 6. Parked. The Empire's lean is the tide's: in the as-made A/B it was 48.0% with the tide off, 57.1% on.

23. **The Winterfold: a second ley stone a side, down the south lane** (3661b283, made by the maps session; measured as 53b945eb beside its base f12b7448 on the same seeds, pooled over both windows, about 1,300 games each way).
   - Why: the Council swung most by map, and its share followed the ley stones within 140 tiles of the hall (`mapcheck`'s leys<140) on all five 1v1 maps. The Winterfold had 3 a seat, the Council's floor; the March, where the Council led, had 5.
   - Result: Council 28.8 → 43.0%, Night Elms 66.3 → 55.9%, Rimeswarm 60.5 → 52.1%, Company 42.5 → 49.9%, Empire 52.5 → 57.7%, Gnash 47.4 → 41.6% (just out, not significantly). Distance from 50: 61 → 31. Cells past the line went from 11 to 4: crown–horn 64–32, crown–coin 62–34, horn–coin 14–50, wild–coin 61–35.
   - `mapcheck`: leys<140 3 → 4 a seat, clean. Pace: median 20.8–21.1 real minutes, 1 timeout a window.
   - Next: the same lever on the Cinderwaste (leys<140 3.4 a seat, the Council at 39%).

24. **The Vale as made, Hollowcrown after the Hireling Posts, and two map levers that didn't land** (on 1a550530 unless named; pooled over both windows, about 1,300–1,400 games each).
   - **The Sundered Vale as made** (Mending Springs da2f5c80 and the Fold Doors habit aaaf6443, no feature off): Rimeswarm 50.7%, Council 51.5, Night Elms 51.1, Gnash 49.8, Company 48.8, Empire 48.0; distance from 50: 7. No cell past the line (the widest are wild–well 38–58, wild–coin 58–38, horn–coin 39–57). Median 20.9–21.1 real minutes, 2–3 timeouts a window. It meets 42–58, and the neutral bar's 45–55 too.
   - **Hollowcrown with the Hireling Posts AI** (3bfa184a): Gnash 66.3% ✗, Night Elms 60.3%, Empire 50.0, Rimeswarm 47.2, Company 41.8%, Council 35.9% ✗; distance 52 (39 at item 21, before the Posts and item 20's Conscript). Seven cells past the line, the Gnash's horn–well 47–9 the widest. `mapcheck`: leys<140 is 3 a seat, the Council's floor, as the Winterfold's was before item 23.
   - **The Drowned March, the middle ford a sandbar the tide never covers** (a1f7af8c, beside 933be2df on the same seeds): the Empire went 58.3 → 64.9% ✗, the distance stayed 38, cells past the line 3 → 5. Parked. One ford always open helps the Empire: the tide's lean isn't the drowning of the middle.
   - **The Cinderwaste, a second ley stone a side** (f2d0aef2, beside its base 3661b283 on the same seeds): the Council 39.7 → 49.7%, but the Night Elms 41.7 → 34.4% ✗ (wild–well 42–54 → 12–52) and the Company stays at 60–61%. Distance 40 → 35, cells past the line 7 → 9. Held. The Cinderwaste has trees within 30 tiles of the hall 150 (`mapcheck` woods30), against 870–920 on the other four maps: the Night Elms gather from trees.

25. **A flatter Council ley curve, and Hollowcrown's second ley stone** (on 1a550530; pooled over both windows, about 1,250–1,400 games each).
   - **The flatten:** only the Council's first three Cisterns pay half again (×3 in a storm), and any past those pay as anyone's well (30d492af, a one-line rate in `leyPay`; not on main). Why: the Council's share had followed leys<140 across the maps, so steep a curve that one stone more moved it 10–25 points (items 22–24). Measured beside 1a550530 on all five maps, the Council's share went:

     | Map | Before | After |
     |---|---|---|
     | Vale | 51.5 | 45.7 |
     | Winterfold | 43.0 | 39.5 (out) |
     | March | 54.1 | 50.3 |
     | Cinderwaste | 39.7 | 37.3 |
     | Hollowcrown | 35.9 | 34.6 |

     The Vale's distance from 50 went 7 → 12 and the Winterfold's 31 → 37. Not landed: the Council builds wells past its third on every map, not only where four or five stones lie near home, so the cut fell everywhere. Since item 22 the March sits in band without it.
   - **Hollowcrown, a second ley stone a side** (6041cf5c, made by the maps session, on the same seeds as the map as made):

     | People | As made | With the stone |
     |---|---|---|
     | Council | 35.9 ✗ | 54.5 |
     | Gnash | 66.3 ✗ | 58.7 |
     | Night Elms | 60.3 | 50.4 |
     | Company | 41.8 | 45.5 |
     | Empire | 50.0 | 47.4 |
     | Rimeswarm | 47.2 | 42.9 |

     The distance from 50 went 52 → 28, and the cells past the line 7 → 6: horn–well 61–35, horn–rime 63–32, wild–well 26–62, wild–coin 62–33, well–coin 65–31, rime–coin 24–54. With the flatten on top the Council read 49.4 and the distance 23. The stone stands without it.
   - **The stone plus a 50,000-gold vein a side in the lane** (89165d75; gold<140 137k → 175k): the Night Elms rose to 63.5% ✗, the Council fell to 42.4 and the Gnash to 53.5. Distance 39. Not landed.
   - The Gnash's lean left on Hollowcrown is the shape's, not the ley stones'. Gnash share follows gold within 140 tiles of the hall:

     | Map | gold<140 | Gnash |
     |---|---|---|
     | Hollowcrown | 137k | 66 |
     | March | 131k | 57 |
     | Cinderwaste, Vale, Winterfold | ~165–170k | 54, 50 and 42 |

26. **The Vale at Hard against Hard, and Hollowcrown's gold** (pooled over both windows, about 1,270–1,370 games each).
   - **Hard against Hard on the Vale as made** (`matrix --d hard`, 4b476dfe):

     | People | Hard | Normal (item 24) |
     |---|---|---|
     | Rimeswarm | 69.5 ✗ | 50.7 |
     | Night Elms | 57.2 | 51.1 |
     | Gnash | 49.1 | 49.8 |
     | Council | 46.6 | 51.5 |
     | Company | 44.9 | 48.8 |
     | Empire | 33.1 ✗ | 48.0 |

     Distance from 50: 53, against 7 at Normal. Nine cells are past the line, the widest crown–wild 10–46, crown–rime 14–50 and well–rime 20–60. Seats are even (seat 0 51%), 0 timeouts, and the median is 19.0 real minutes, with only 40% of games in 20–35.
   - **Its play or its income?** Hard differs from Normal in its play (`LEVELS.hard` in src/ai/People.ts, and the earlier tiers in `Economy.tierAt`) and in ×1.35 income. Hard's play at ×1 income (scratch bb3fb341, not on main): Rimeswarm 64.5% ✗, Company 54.2, Council 51.6, Night Elms 47.3, Gnash 42.2, Empire 39.9%; distance 41. Income at 5 minutes was back to Normal's 3,500–4,200. Most of the lean is the play's, about 41 of the 53: the Rimeswarm and the Empire are out with or without the bonus. It's the AI's to split (think, focus fire, the wounded pulled back, retreat, two raids, faster expansion and tiers), not a people number.
   - **Hollowcrown's lane gold** (on the stone e206aadf, on the same seeds): richer drawn lane veins (45bd555f, `laneGold` 60–70k, gold<140 137k → 154k) took the distance 28 → 40, the Gnash 58.7 → 63.6% ✗ and the Night Elms 50.4 → 41.1%. At 70–80k (a one-line probe) the distance was 38 and the Gnash 63.3% ✗. Not landed.
     - More gold in reach helps the Gnash on Hollowcrown, so item 25's cross-map line (less gold in reach, more Gnash) was a confound, not a lever.
     - It also places item 25's woods vein (89165d75): the Night Elms' rise there came from the new tree-lined site, since gold alone sank them.

27. **Hollowcrown's hill, and where Hollowcrown stops** (beside the stone e206aadf on the same seeds; pooled over both windows, about 1,320–1,380 games each). The map is turned half round, so a hill change reaches both seats alike.

   | Change | Distance from 50 | Gnash | Night Elms |
   |---|---|---|---|
   | Third ramp a side, facing each hall (93ec5cf2) | 28 → 38 | 58.7 → 65.6% ✗ | 50.4 → 46.5 |
   | The hill flattened, a probe (8a87b292) | 28 → 34 | 58.7 → 62.8% ✗ | 50.4 → 45.4 |

   - Opening the hill helps the Gnash: its cliff and two ramps hold them back, and the lean left isn't the hill's. Neither landed.
   - After the gold (item 26) and the hill, Hollowcrown stops at e206aadf: distance 28, the Gnash at 58.7%, 0.7 past the line and not significantly. That's good enough for a secondary map; the Gnash lean left there is unexplained.

28. **Hard's Rimeswarm lean on the Vale, and Rimeling numbers** (probes on a4a7815d; Normal and Hard on the same seeds, pooled over both windows, about 1,250–1,400 games each). docs/AI.md puts Hard's lean (item 26) on the Rimeswarm's own focus fire. These probes asked whether a Rimeling number could take it out while Normal stays in band.

   | Rimeling (main: radius 0.21, basic 3, cooldown 0.8) | Normal distance | Normal Rimeswarm | Hard distance | Hard Rimeswarm | Hard Empire |
   |---|---|---|---|---|---|
   | main | 7 | 50.7 | 53 | 69.5% ✗ | 33.1% ✗ |
   | radius 0.26 | 14 | 54.4 | 55 | 69.4% ✗ | 33.2% ✗ |
   | radius 0.30 | 16 | 58.1% | 52 | 68.3% ✗ | 33.1% ✗ |
   | basic 2 (a fifth less per blow) | 18 | 57.0 | 51 | 67.8% ✗ | 32.8% ✗ |
   | cooldown 0.9 (a ninth less a second) | 12 | 54.1 | 55 | 71.7% ✗ | 33.0% ✗ |

   - No Rimeling number moves Hard. Every one pushes Normal's Rimeswarm up, away from the band. A bigger radius is longer melee reach too (`Unit.inRange`), so it's a buff. A weaker blow rising at Normal is the AI's mix answering the stats rather than the blow itself. Hard's Empire sits at 33% under all of them, so that half of the lean isn't the Rimeswarm's.
   - Nothing landed. Hard's lean goes back to the AI: a per-people Hard rule, Hard's Rimeswarm focusing as Normal's does (routed to ai-design). Normal on the Vale stays at distance 7.

## AI changes that shift every pairing

- **The AI was rebuilt** (docs/AI.md): a shared core and a plan per people. Every table above it was measured on the old AI. The rebuild's own 15-pair table, and what is still open, are in docs/AI.md under Results.

- **Intel** (`src/ai/Intel.ts`): every faction AI acts only on what its side has seen.
- **Late all-in:** after minute 38, waves go at half the foe's army.
- **Yielding:** a beaten AI yields.
- **Defence and wave bar:** only troops within 30 answer an attack, and the base wave bar is 0.75× the foe's army. Each people with its own `matchShare` keeps it: Thornwild 0.62 (0.54 at twilight), Rimebound 0.7, Free Companies 0.6, Wellwrought 0.45/0.35.
- **Honest Normal:** the Normal AI gets no income bonus. Hard keeps ×1.35 and Easy ×0.8, so Hard beats Normal and Normal beats Easy, 12–0 each.
