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

### Hollowcrown (`--map crown`), at the first build

| Pairing | Wins | Mean length | Timeouts |
|---|---|---|---|
| Lionguard–Tuskborn | 11–13 | 33.2 min | 0 |
| Tuskborn–Thornwild | 11–13 | 35.6 min | 0 |
| Wellwrought–Free Companies | 12–12 | 32.6 min | 0 |
| Thornwild–Rimebound | 8–14 | 36.4 min | 2 |

- **The most even map so far.** Every pairing is inside the line.
- **Seats:** the south-west won 39 of 96, under two standard deviations off even. A second seed set should look before anyone digs.
- **What changed it.** The first build walled the drawn natural in with woods, and the Lionguard AI never expanded. The south road now passes the natural, and `tools/maphash.mjs` checks every map's hall-to-vein walks.

### The Moot (`--seats`, 2v2), at the first build

Team against team, 24 games each, odd games swapping which team holds the south-west halls:

| Team (south-west halls first) | Against | Wins | Mean length |
|---|---|---|---|
| Lionguard + Thornwild | Tuskborn + Rimebound | 8–16 | 32.9 min |
| Wellwrought + Free Companies | Lionguard + Tuskborn | 16–8 | 31.8 min |
| Thornwild + Rimebound | Wellwrought + Free Companies | 4–20 | 32.7 min |

- **Every game ends inside 25–40 minutes, and none timed out.**
- **Flag: teams with the Thornwild lose.** The fires burn the woods they hide and walk in. That adds to the Thornwild AI's late-game weakness the AI-design session is rebuilding; rerun after it lands.
- **Seats:** the team on the south-west halls won 40 of 72.

### The maps for many players (`tools/manyai.mjs`), at the first build

These are team and free-for-all maps, so the 1v1 sim doesn't apply. Each game has every seat an AI (Normal), seeds 400–405.

- **Mirrored peoples:** on the team maps (`--mirror`), both teams field the same peoples on twin seats, rotated by seed, so a team's wins measure its seats.
- **Peoples on every seat:** the earlier unmirrored runs, and the free-for-all, put a different people on every seat.

| Map | Games | Wins by team | Timeouts | Lengths |
|---|---|---|---|---|
| The Tithefields (4v4) | 6 | south 3, north 2 | 1 at 45 min | 29–41 min |
| The Wheelfen (4v4) | 6 | first pair of corners 2, second 3 | 1 at 45 min | 32.5–40 min |
| The Sherds (2v2v2) | 6 | first shard 1, second 0, third 1 | **4 at 45 min** | 40–42.5 min when one ends |
| The Hearthmouth (8 FFA) | 2 | seats 5 and 3 | none at 80 min | 65 and 77 min |

- **Seats are fair:**
  - The team maps split their games as evenly as six games can show.
  - On the Sherds, each pair's summed walk to its natural vein (84–87 tiles) and to the basin's rich vein (167–171) agree within 3%. The first shard's better record (2 seats fallen against 4 and 5) is noise at six games.
- **Flag: the Sherds run long.** Three teams stall: two fight while the third builds, and four of six games were still going at 45 minutes. The Slides narrow the ways between shards in turn, which slows it further. Candidate levers, if a longer run confirms it:
  - a richer basin;
  - shorter shut turns;
  - closing only one stair in two cycles.
- **Free for all runs long.** An eight-way free-for-all on the Hearthmouth ends at 65–77 minutes, past the 20–35-minute target. The Ring with eight was still running at 35 minutes in the same harness. That's the shape of an eight-way free-for-all as much as of either map.
- **Stuck movers** (an order that went nowhere in 20 s) per side per minute:

  | Map | Stuck per side per minute |
  |---|---|
  | Tithefields | 0.63 |
  | Wheelfen | 0.90 |
  | Sherds | 0.81 |
  | Hearthmouth | 1.31 |
  | Crowned Ring, eight sides | 1.19 |

  None of the new maps adds stuck pathing beyond the Ring's.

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
