# What Crown still needs to be a proper RTS

A gap list, measured against Warcraft II, Warcraft III, StarCraft II, Red Alert 2 and Age of Empires II. Two read-only code audits (1 December 2026) checked every item against the source, not the docs, and this list merges them. Each row says what's there and what's missing. Sizes: **S** is about a day, **M** a few days, **L** a week or more.

The art bar is tracked separately in `ART-AUDIT.md` and by the art sessions (target: Warcraft III / StarCraft II fidelity as procedural pixel art).

## What's already solid

- **Flow economy:** hall tax, mine works staffed by workers, ley wells and village tribute. Expansions are claimed by building on a vein, and monsters guard the rich ones.
- **Map twists:** villages, lairs, relics, crates, ley storms, day and night, and bridges that burn.
- **Thornwild asymmetry:** they walk the woods, buildings grow and heal, groves, freed villages, twilight, roots and the Warden.
- **Pathing at scale:** shared flow fields, separation and stuck recovery. Stutter-step, focus fire, attack-move, patrol and hold all work.
- **Online play:** deterministic lockstep for 2–8 players, identical in Chromium, Firefox and WebKit, with reconnect inside 60 seconds.
- **UX basics:** box and double-click select, control groups, rally points, placement ghosts, tooltips with costs and requirements, under-attack alerts with minimap pings, a pause menu, game speed, the codex and in-game tips.

## Tier 1: without these it isn't a proper RTS

| # | Gap | Today | Size | Owner |
|---|---|---|---|---|
| 1 | ~~**Six asymmetric factions**~~ (the user: "no less than 6 factions") | **Done:** the Lionguard, Tuskborn, Thornwild, Rimebound, Wellwrought and Free Companies are each fully built to their design in `docs/factions/`: their own mechanics, roster, champion, ultimates and homage. Balance across all 15 pairings is in `docs/BALANCE.md`. | — | — |
| 2 | ~~**No counter web**~~ | **Done:** four armour classes (Light, Mail, Plate, Fortified) and four damage kinds (Blade, Pierce, Siege, Ley), one table in `defs.ts` applied in `Combat.roll`, shown in tooltips and the codex; every people's units placed. Design and known balance notes in `COUNTERS.md`. The AI's counter-picking (`counterValue`, `bestAgainst`) is with its owner. | M | counter-web |
| 3 | ~~**The AI cheats and doesn't think**~~ | **Done:** every faction AI sees only what its side has seen (`src/ai/Intel.ts`): it remembers sighted buildings, and searches unexplored sites when it knows nothing. Normal is honest (income ×1.0; Hard keeps ×1.35 and the end screen admits it). The AIs counter what they've seen (`counterValue`), yield when beaten, and have personalities (Hard rushes, Easy builds a farm wall). | — | — |
| 4 | **Pacing and balance** | **In progress (AI design session):** the AI was rebuilt as a shared core plus a plan per people (`docs/AI.md`), measured by `tools/ai-report.mjs` scenario sims and `tools/matrix.mjs`. Open: a few pairings past 15–9, timeouts at defended lines, and the 8-player free-for-all's length. | M | AI design |
| 5 | ~~**Core command shortcuts**~~ | **Done:** shift-queue on right-click and targeted orders (with waypoint lines), Space through recent alerts, `.` idle worker, F2 army, Tab through a mixed selection (the war table moved to `` ` ``), several barracks training together, spell autocast, right-click follow. Controls are listed in `src/ui/controls.ts`, tested by `tools/controls-test.mjs`. | M | controls session |
| 6 | ~~**Map variety**~~ | **Done:** seeded resource layouts mirrored for fairness (0aa525d), a map list by player count, the Crowned Ring for 3–8, and Wellwright ruin sites. A map picker comes with the create-match screen. | — | multiplayer, main-menu |

## Ultimates

The user wants every faction to have one or two "ultimate" units, each working totally differently and borrowing the signature mechanic of a different classic RTS: a levelling hero, an experimental, a commander, myth units, call-ins and so on. They are designed together in `docs/factions/` (one file per people), and each faction's builder implements its own.

## Tier 2: expected by players today

| # | Gap | Today | Size |
|---|---|---|---|
| 7 | ~~**Replays**~~ Done (`src/replay/`): every match is kept from its seed and command log (last 20, in IndexedDB), with export and import as a gzipped file, 1×–8×, seeking, and each side's sight or all. A replay checks its end state hash against the recording. | | M |
| 8 | ~~**Teams and alliances**, and AI for 3–8 sides~~ | **Done:** alliances, shared vision, team victory and lobby slots for people or AI with teams (2f9a292). The AI fights `game.pickFoe()` across any number of sides (c18ad4c). | — |
| 9 | ~~**Settings**~~ | **Done:** rebindable field shortcuts and command-card keys by name or by position (`src/ui/keybinds.ts`; a taken key swaps, camera keys, group digits and Esc stay fixed), interface size, health bars for the selection, the wounded or everyone, and colour-blind side colours (fixed per page load, since every sprite cache bakes them in). No graphics quality: the field already renders at art resolution, so there's nothing real to scale. | — |
| 10 | ~~Save and load~~ | Dropped by the user: "i dont know that we need save/load but replays are great". | — |
| 11 | ~~**End-game graphs**~~ | **Done:** `src/core/Timeline.ts` samples army value, income, workers, kills and tech every 10 s of game time; the end screen has a tab per series beside the tally (`src/ui/endGraphs.ts`). | — |
| 12 | ~~**High ground and line of sight**~~ | **Done:** nothing sees above its own level (fliers see all; cliff faces show from below), in the fog and in each side's lockstep vision; shots fired uphill miss a quarter of the time (`UPHILL_MISS`). | — |
| 13 | ~~**Heroes and veterancy**~~ | **Done:** every people has a champion (the Lion Knight, the Old Tusk, the Green Warden, Hild, Ashlar, Captain Nell) and its ultimates, each parodying a different RTS mechanic. Free Companies ranks are the veterancy system. | — |
| 14 | **Economy pressure** | **Veins run dry** (the user's call, 2026-12-01): a hall's own vein holds 30,000 gold (about 15 real minutes of a full works), the far ones more, and a worked-out works falls in (DESIGN-v2 "Veins run dry", `src/core/Veins.ts`). Supply and upkeep stay as they are. | S–M |
| 15 | ~~**Formation and targeting**~~ | **Done:** a gathered group marches at its slowest member's pace until it fights, fighters in front and archers, casters and workers behind; auto-targeting puts whoever is fighting your side first and, for shooters, archers and casters next, before the nearest. | — |
| 16 | ~~**Single-player surrender**~~ | **Done:** Surrender in the game menu in every match, through the same command as online. | — |

## Tier 3: polish and longevity

Campaign or scenarios · map editor · matchmaking and ranked play · ~~an observer seat online~~ · host migration · achievements · end-of-game APM.

The observer seat is built: whoever finds no seat in a room watches, up to `MAX_OBSERVERS`, optionally some minutes behind (`src/net/session.ts`, the watchers box in `src/ui/Lobby.ts`).

## Decisions only the user can make

- ~~#14 economy pressure~~: decided, mines run dry (supply and upkeep unchanged).
- **Tier 3:** is a campaign or scenario set wanted? (Coordinator's recommendation: not now.)

## Already in flight

- **Asymmetry (#1):** asymmetry session; it plans from `DESIGN-v2.md` first.
- **Balance and pacing (#3, #4):** balance session.
- **Faster sims:** CI session.
- **Seeded resource zones (#6):** multiplayer session.
- **Create-match screen, map choice and tutorial removal (the in-game tips stay):** main-menu session.
- **Art:** units, terrain and lighting, effects and HUD sessions.
