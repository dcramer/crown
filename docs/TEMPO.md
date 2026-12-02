# Tempo

How fast Crown feels in real seconds, against Warcraft II and StarCraft II. Two changes followed (2026-12-01): Normal now runs 1.4 game seconds each real second, and every unit moves a quarter faster.

## The tempo

Every rule, cost, cooldown and timer in Crown is in **game seconds**. The sim steps by a fixed 1/60 s (`Game.STEP`). **`TEMPO`** (`src/core/tempo.ts`) sets how many of those steps run each real second at Normal. It never changes what a step does.

| Speed | Game seconds per real second | Steps per real second |
|---|---|---|
| Slow | 0.7 | 42 |
| **Normal** (the default) | **1.4** | **84** |
| Fast | 2.1 | 126 |
| Fastest | 2.8 | 168 |

- **Before (2026-12-01):** Normal was 1.0. The menu ran Slow 0.5, Normal 1, Fast 1.5 and Fastest 2.
- **The steps:** the menu keeps its four speeds and their ratios, and the same keys (`=` and `-`) move between them.
- **The precedent:** StarCraft II made "Faster", 1.4× its Normal, the ladder default. Since Legacy of the Void it quotes every time in real seconds at Faster.

**What follows from it:**

- **Online:** every machine runs at Normal. The host's clock paces the steps (`src/net/session.ts`), and the speed menu is closed in an online match.
- **Replays:** a replay is a command log by frame, so it doesn't depend on the tempo. In the viewer, 1× plays at Normal.
- **Balance and determinism don't change:** the steps are identical, and only more of them run each second. A game's state hash on a seed is unchanged.
- **The clock:** the HUD's clock, the codex and every tool still count game time. At Normal a game minute passes in about 43 real seconds.

## Crown before and after, against the classics

Crown figures are measured in game seconds (the Vale, the classic layout, a Lionguard footman, 1080p at the default zoom of 3) and converted to real seconds at the old Normal (1.0) and the new Normal (1.4).

- **StarCraft II:** figures are Legacy of the Void's at Faster, in real seconds (Liquipedia).
- **Warcraft II:** lists build times in its own game time. It has no published real-second rate for its speeds, so only its proportions compare.

| | Crown, game s | Crown real, before (1.0) | **Crown real, now (1.4)** | StarCraft II, Faster (real s) | Warcraft II (listed time) |
|---|---|---|---|---|---|
| Basic soldier's train time | 15 | 15 s | **10.7 s** | Marine 18 s | Footman 60 |
| Worker's train time | 12 | 12 s | **8.6 s** | SCV 12 s | Peasant 45 |
| Barracks build time | 30 | 30 s | **21.4 s** | Barracks 46 s | Barracks 200 |
| Hall build time | 52.5 | 52.5 s | **37.5 s** | Command Center 71 s | Town Hall 255 |
| First soldier (AI, Normal vs Normal, 8 games) | Lionguard 173, Tuskborn 146 | 2:53, 2:26 | **2:04, 1:45** | first Reaper or Marine ≈ 1:50–2:00 in a standard opening | — |
| One worker earns a basic soldier | 112 (a crewman adds 4 gold/s; footman 450) | 112 s | **80 s** | ≈ 70 s (≈ 42 minerals a minute; Marine 50) | 6 trips (100 gold a trip; footman 600) |
| Footman across one screen (40 tiles at zoom 3) | 26.8, now 21.4 (+25% speed) | 26.8 s | **15.3 s** | Marine ≈ 9–10 s (≈ 30 cells at 3.15 a second; the view width is an estimate) | — |
| Footman hall to hall, the Vale (≈ 270 tiles walked) | 174, now 140 (+25% speed) | 2:54 | **1:40** | Marine ≈ 45–55 s on a two-player ladder map | — |
| A whole game (AI vs AI, mean) | 33–36 min | 33–36 min | **24–26 min** | — | — |
| Camera scroll (keys or edge, setting 1×) | — | 1.1 screens/s | **1.1 screens/s** (it doesn't follow the tempo) | — | — |

**Proportions** (each time divided by the basic soldier's) are speed-free, so all three games compare:

| | Crown | StarCraft II | Warcraft II |
|---|---|---|---|
| Worker / soldier | 0.8 | 0.67 | 0.75 |
| Barracks / soldier | 2.0 | 2.6 | 3.3 |
| Hall / soldier | 3.5 | 3.9 | 4.25 |

## What the numbers say

- **Production was never the slow part.** At the old Normal, a footman (15 s) and a hall (52.5 s) already trained faster than StarCraft II's Marine (18 s) and Command Center (71 s), in proportions close to both classics. At the new Normal they are brisker still.
- **Movement is the slow part.** A footman took 27 real seconds to cross a screen, against about 10 for a Marine. It took nearly three minutes to walk hall to hall. The map is meant to be big (Supreme Commander scale), but the screen is what the player watches.
  - The tempo takes those to 19 s and 2:05.
  - Every unit a quarter faster takes them to 15 s and 1:40 (below).
  - A footman still walks a screen more slowly than a Marine, as it should on a map of this scale.
- **Starting to move isn't sluggish.**
  - A land unit reaches full speed in about 0.07 game seconds (acceleration 40 world units/s², `Unit.move`), and turns 180° in about 0.3.
  - It slows only over its last 1.5 world units.
  - A worker inside a vein comes out after 2.2 s.
  - Walk cycles and effects play in game time, so they speed up with the tempo and stay matched to the ground speed.
- **The camera is fine.** It scrolls 1.1 screens a second at any zoom, in real time, and the settings take it to 2×.

## Movement: every unit a quarter faster

The tempo alone left a footman crossing a screen in 19 s. **Every unit's speed is now ×1.25** (the pacing pass in `defs.ts`: `paceUnit`, ×1.15 → ×1.4375), so the order of quick and slow is unchanged and no role flips. Flyers, siege, monsters and each people's overrides are scaled with the rest.

| A Lionguard footman | Before both | Tempo only | Tempo and +25% |
|---|---|---|---|
| Speed (tiles per game s) | 1.50 | 1.50 | 1.87 |
| Across one screen | 26.8 s | 19.1 s | **15.3 s** |
| Hall to hall, the Vale | 2:54 | 2:05 | **1:40** |

**Micro fights**, on the same seed, the same open ground and the same orders, before and after the speed change:

| Fight | Before | After |
|---|---|---|
| 10 Lionguard footmen charge 10 Tuskborn archers (8 tiles apart) | footmen win in 21.6 s, 6 left (278 hp) | footmen win in 20.0 s, 6 left (317 hp) |
| 10 Lionguard footmen against 10 Lionguard archers | footmen win in 17.3 s, 7 left (367 hp) | footmen win in 16.8 s, 7 left (370 hp) |
| 6 Lionguard knights chase 6 fleeing archers | caught and killed in 18.4 s | caught and killed in 13.6 s |
| 6 footmen chase 6 fleeing archers | caught and killed in 21.9 s | caught and killed in 20.2 s |

- **Melee closes slightly better:** a charge spends 20% less time under fire (4 tiles of archer range at 2.08 tiles/s, against 1.67), about 1.5 volleys instead of 1.9. Footmen keep a little more health, and no matchup turns over.
- **Chases end sooner,** in the same proportion, because both sides sped up together.
- **Siege dodging:** boulders, skulls and cannon shots land where the target was. Faster targets get further out of the splash, so siege against a moving column is a little weaker. Against buildings and standing fights it is unchanged.
- **Balance:** the Vale matrix before and after is in docs/BALANCE.md and the commit.

## Cost

There are 1.4× as many sim steps each real second. On the 600-unit fight (`tools/perf-scene.mjs`, the Radeon 8060S box, which was under load 45–50 during the runs), the old Normal against the new:

| | main (1.0) | tempo (1.4) |
|---|---|---|
| fps | 58.0 | 57.6 |
| main-thread work per frame | 9.0 ms | 10.2 ms |
| sim steps per frame | 4.0 ms | 5.1 ms |
| most draws (night) | — | 139 (gate 400) |

- **Normal stays inside the 60 fps budget.**
- **Fastest is heavier:** it runs 168 steps a second (the old Fastest ran 120), roughly 10 ms of sim steps per frame in a 600-unit fight.
- **A machine that can't keep up slows down rather than stuttering:** single-player play earns at most 0.05 real seconds of steps per frame, so the game stretches.

## How these were measured

- **Footman, screen and hall to hall:** spawn a footman beside the south-west hall, order a move to the north-east hall, and step `game.step()` until it arrives. It walks 270 tiles in 174 game seconds at 1.495 tiles/s, with roads. The screen is the view at zoom 3 and 1080p (`rig.r.viewSize`: 80 world units, 40 tiles).
- **First soldier:**

  ```bash
  node tools/balance.mjs --games 8 --fa crown,horn --idle --max 40
  ```
- **Build and train times:** `defs.ts` (`time`, scaled by `T = 0.75`).
- **The online tempo:** `node tools/online-test.mjs` counted 421 frames per 5 real seconds on both peers (84 a second), and 120 matching hashes.
- **Perf:**

  ```bash
  node tools/perf-scene.mjs --url <main build>,<tempo build> --runs 2
  ```

Sources:

- StarCraft II speed and times: [Liquipedia, Game Speed](https://liquipedia.net/starcraft2/Game_Speed).
- StarCraft II mining rates: [Liquipedia, Mining Minerals](https://liquipedia.net/starcraft2/Mineral) and [TL.net, A treatise on the economy of SC2](https://tl.net/forum/legacy-of-the-void/482775-a-treatise-on-the-economy-of-scii).
- Warcraft II stats: [classic.battle.net, Footman](http://classic.battle.net/war2/units/footman.shtml) and [Wowpedia, Warcraft II units](https://wowpedia.fandom.com/wiki/Warcraft_II_units).
