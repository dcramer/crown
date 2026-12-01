# Balance

One place for the AI-vs-AI balance picture across all six peoples: the Lionguard (`crown`), the Tuskborn (`horn`), the Thornwild (`wild`), the Rimebound (`rime`), the Wellwrought (`well`) and the Free Companies (`coin`). Each people's own doc in `docs/factions/` keeps its tuning history; this page is the current table.

## How to measure

Every tool below runs the sim in Node from the current source (`tools/fastsim/`): no browser, no `npm run build`, and the same play loop as `/?sim` (`src/simCore.ts`). Games queue for machine-wide CPU slots (three quarters of the cores, first come first served across every session), so runs from several sessions share the machine instead of piling onto it; `node tools/sim-slots.mjs` shows who holds them.

**Before a sim, check the map** (seconds, no games): `node tools/mapcheck.mjs --map <id>` (all maps and seat counts without `--map`; `--teams 0,0,1,1` for alliances, `--verbose`, `--json`). For each seat, over 10 layouts, it measures on the real pathing grid:

- the walk to veins, ley stones, villages, ruins, lairs, monster packs, the centre, each foe and the nearest ally, and the walk to the nearest foe once a mere or tide has turned;
- gold and sites within 40/80/140 tiles;
- the narrowest gap you're forced through, out of the base (`chokeOut`) and to the nearest foe (`chokeFoe`);
- buildable ground near home, woods within 30 (Thornwild) and land within 16 (rime).

**FAIL** means the seats' averages differ by more than 10% and more than a floor (6 tiles, 5000 gold, one site, one gap step). **warn** means only some layouts differ. The tool exits 1 on a FAIL.

**The balance matrix** (the table below): `node tools/matrix.mjs`, then `--write-docs` to regenerate the table here.

- **What it plays:** every pairing on every one-against-one map. `--pairs crown-horn,wild-rime` and `--maps vale,winter,ring:2v2,ring:ffa4` narrow or widen it; `--maps all` adds teams and free-for-all.
- **Games:** batches of 8, both seat orders. A pairing stops once its 80% Wilson interval is inside the 62/38 line (from 24 games), or once its 95% interval is past it (from 16), and otherwise at 48. `--games N` fixes the count instead.
- **Cache:**
  - Results are cached by build hash, shared by every session and worktree (`~/.cache/crown-balance`), so a game already played on these sources isn't played again.
  - After a change, each pairing replays its two longest cached games. If both end bit-identical, the pairing's results carry over and nothing else is replayed.
- **Output:**
  - a terminal grid;
  - an HTML report (`balance-report/index.html`): the grid per map with confidence by colour, seat win rates, map check, idle report and trends against the last run;
  - a line in `~/.cache/crown-balance/runs.jsonl`.

**One pairing, by hand:** `node tools/balance.mjs --fa <a>,<b> --games 24 [--map id] [--idle]` prints one JSON line per game.
- `--check N` replays N games in Chromium as well and fails unless every end-state hash matches.
- `--engine browser` (or `--url`, `--dist`) plays in Chromium pages, as before.

**The CI gate:** `node tools/matrix.mjs --gate` plays three pairings on every one-against-one map, 8 games of up to 30 minutes each. A lopsided pairing ends early, and an even one runs to the limit, which doesn't count against it. The three pairings cover all six peoples once, and each map gets a different split, so five maps cover all 15 pairings. It fails on any of:
- a pairing past the line with 95% confidence;
- a map-check FAIL that `tools/balance-baseline.json` doesn't accept;
- an idle regression against that baseline (idle workers or soldiers, idle producers, banked gold, the first soldier).

After an intended change, `--gate --update-baseline` rewrites the baseline. CI runs the gate (`.github/workflows/balance.yml`) only when sim code changes, not art, UI, audio or docs, and a newer push cancels an older run. The game cache carries over between runs, so a push that leaves a pairing's games bit-identical replays two of its games, not eight.

**Reading the numbers:**
- **Noise:** a 24-game set swings about ±2.5 wins on noise alone, and 48 games about ±3.5. The matrix's intervals say the same thing more precisely.
- **Target:** every pairing within about 15–9 of 24 (62/38), and games of 20–35 minutes.
- **Seats:** seat win rates are pooled over every pairing on a map; OFF means a seat's 95% interval excludes its fair share.

## Current table

<!-- matrix:begin -->
<!-- matrix:end -->

## Earlier runs, by hand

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

Mean game length is 33–39 minutes. In 38–71% of each pairing's games the game finishes inside 20–35 minutes.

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

The table above is the Sundered Vale. Other maps get their own runs here (`--map <id>`, docs/MAPS.md); a flag is a pairing a map moves past the 15–9 line.

### The Winterfold (`--map winter`)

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

### The Drowned March (`--map march`), at the first build

| Pairing | Wins | Mean length | Timeouts |
|---|---|---|---|
| Lionguard–Tuskborn | 15–6 | 40.7 min | 3 |
| **Tuskborn–Thornwild** | **5–19** | 36.5 min | 0 |
| **Wellwrought–Free Companies** | **4–20** | 42.1 min | 0 |
| Thornwild–Rimebound | 10–11 | 40.9 min | 3 |

- **Seats are fair:** 44 of 96 to the south-west.
- **Flags:**
  - Games run long: only 4–11 of each 24 end inside 20–35 minutes. Slow marsh and the tide's closings both stretch the walk.
  - The Thornwild do best in the fens: their woods walking ignores the marsh.
  - The Tuskborn and the Wellwrought do worst.

### The Cinderwaste (`--map waste`), at the first build

| Pairing | Wins | Mean length | Timeouts |
|---|---|---|---|
| **Lionguard–Tuskborn** | **17–7** | 34.3 min | 0 |
| Tuskborn–Thornwild | 9–15 | 31.6 min | 0 |
| Wellwrought–Free Companies | 10–13 | 32.9 min | 1 |
| **Thornwild–Rimebound** | **7–17** | 37.1 min | 0 |

- **Games land in the window:** 13–19 of each 24 end inside 20–35 minutes, the best of any map.
- **Flag: seats.** The south-west seat won 57 of 96, nearly two standard deviations off even. The land is mirrored and the vents burst in mirrored pairs, so this wants a second seed set before anyone digs.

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

## AI changes that shift every pairing

- **Intel** (`src/ai/Intel.ts`): every faction AI acts only on what its side has seen.
- **Late all-in:** after minute 38, waves go at half the foe's army.
- **Yielding:** a beaten AI yields.
- **Defence and wave bar:** only troops within 30 answer an attack, and the base wave bar is 0.75× the foe's army. Each people with its own `matchShare` keeps it: Thornwild 0.62 (0.54 at twilight), Rimebound 0.7, Free Companies 0.6, Wellwrought 0.45/0.35.
- **Honest Normal:** the Normal AI gets no income bonus. Hard keeps ×1.35 and Easy ×0.8, so Hard beats Normal and Normal beats Easy, 12–0 each.
