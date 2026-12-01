# Balance

One place for the AI-vs-AI balance picture across all six peoples: the Lionguard (`crown`), the Tuskborn (`horn`), the Thornwild (`wild`), the Rimebound (`rime`), the Wellwrought (`well`) and the Free Companies (`coin`). Each people's own doc in `docs/factions/` keeps its tuning history; this page is the current table.

## How it's measured

    node tools/balance.mjs --games 24 --fa <a>,<b> --url <a frozen build> --jobs 6 --quiet

- **Settings:** normal against normal, seeds 100–123, a different map layout per seed, sides alternating, 60-minute cap (a game still going then counts as a timeout).
- **Frozen builds:** measure against a `vite build` served with `vite preview`, never the dev server, which hot-reloads mid-run.
- **Noise:** a 24-game set swings about ±2.5 wins on noise alone, and 48 games about ±3.5. A change worth a game or two needs 48 games, or two seed sets (`--seed0 100` and `--seed0 200`), before it means anything.
- **Target:** every pairing within about 15–9 of 24 (62/38), and games of 20–35 minutes.

## Current table

On main at 22c027d: the reach fix, Intel, and the Free Companies and Rimebound trims, before Old Rowan. Wins for the row's people first.

| | Tuskborn | Thornwild | Rimebound | Wellwrought | Free Companies |
|---|---|---|---|---|---|
| **Lionguard** | 12–12 | 12–11, 1 timeout | 13–11 | 14–8, 2 | 11–13 |
| **Tuskborn** | | 13–10, 1 | 11–13 | 13–10, 1 | 9–15 |
| **Thornwild** | | | 9–15 | 13–10, 1 | 11–11, 2 |
| **Rimebound** | | | | 10–13, 1 | 11–13 |
| **Wellwrought** | | | | | 10–14 |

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

- **Thornwild–Rimebound** (17–30 over 48) is **decided by the map layout**, not by anything tunable in the fight. On seeds 100–123 seven single levers each landed at 7–10 Thornwild wins, and 22 of 24 seeds had the same winner every time:
  - Thorn Archer hp;
  - the Rimebound unit mix;
  - the Thornwild wave bar at 0.75, and at 1.0 against the Rimebound;
  - groves only after the first lodge;
  - Thornwild growth 1.0 in the open;
  - (and, before these, the Free Companies fixes).

  The Rimebound win seeds 100–108, 110, 112, 114, 115, 117 and 123. The Thornwild win 109, 111, 113, 116 and 118–122. In a Rimebound seed the Thornwild have no army at minute 5 and 4 soldiers at minute 7, against the Rimebound's 6 and 11; in a Thornwild seed they have 6 at minute 7 and 20 by minute 11. The next step is a per-seed comparison of the layouts (expansions near each start, guarded sites, room for grown buildings), not another stat.
- **Long Thornwild wars.** 3–7 of 48 Thornwild games still run past 50 minutes, but they now end; timeouts are 0–1 in 48 (see below).
- **Lionguard–Tuskborn** belongs to the asymmetry session (docs/factions/lionguard.md), as do Lionguard–Thornwild and Tuskborn–Thornwild.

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
