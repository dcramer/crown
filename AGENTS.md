# AGENTS.md

Guidance for coding agents (and humans) working on **Crown**, a browser real-time strategy game: Vite, TypeScript and Three.js, with most sprites and terrain drawn procedurally in code. Checked-in or generated sprite sheets are allowed too: the bar is art that looks cohesive and great (the user, 2026-12-03). Several agents usually work on `main` at once. The rules below keep that from breaking.

## Commands

```bash
npm install
npm run dev            # dev server (pick a free port when others are running: npx vite --port 52xx --strictPort)
npm run typecheck      # tsc --noEmit, src and tests (must pass before every push)
npm test               # the rules tests (tests/*.test.ts) in Node, ~15 s; `npm test -- combat` runs the matching files
npm run build          # typecheck + production bundle in dist/ (Vercel serves dist/ at the site root)
npm run smoke          # headless smoke test of the production build (tools/smoke/smoke.mjs)
npm run ci             # what CI runs: typecheck, rules tests, build, smoke
node tools/mapcheck.mjs [--map id]                     # static map fairness per seat, seconds, no games: run it before any sim on a map
node tools/matrix.mjs [--pairs a-b] [--maps id|id:-feature|id:mixed] [--neutral] [--write-docs]   # the balance matrix: cached by build, stops early, people band, feature A/B, mixed teams, HTML report (docs/BALANCE.md "How to measure")
node tools/balance.mjs --games 40 --fa a,b --seed0 100   # one pairing's AI-vs-AI games, in Node from source; JSON per game + summary (--check N vs Chromium)
node tools/perf-scene.mjs [--url a,b] [--night] [--uncapped] # the frame budget: a fixed fight with 600 units on screen, on the real GPU, fps, frame-time percentiles, ms per part (docs/PERF.md); --startup for the title's cold and warm startup
```

Useful URLs on any server:

| URL | What |
|---|---|
| `/` | Home: the match setup (seats, map, Start; an open seat opens an online room), a live battle behind it |
| `/?play=1&f=crown&e=horn&d=normal` | A skirmish (`f`/`e` = `crown`, `horn`, `wild`; `d` = `easy`, `normal`, `hard`; `&spectate=1` to watch two AIs; `&map=winter` for another map, ids in `src/world/maps.ts`) |
| `/?sim=10&d=normal&max=60` | Balance sim: N AI-vs-AI games, no rendering, results on `window.simResults` (`vs=` pits two difficulties; `seed0=` fixes seeds; `tools/balance.mjs` runs many in parallel) |
| `/?determinism=5&seed=12345` | Determinism check (run it with `tools/determinism.mjs`) |
| `/?audio=1` | Audio lab: every sound, call, score layer, ambience bed and battle to play by ear, metered offline against its loudness target (`tools/audio-mix.mjs` prints the same table; see `docs/AUDIO.md`) |
| `/?gallery=pixel` | Sprite gallery (`&proportions` lines units, trees and buildings up at 1×, 2× and 3×) |

**Restart your dev server after every checkout or merge, before any browser gate** (determinism.mjs, teamcheck, plates, perf-scene against a dev server). With many worktrees on one box the file watcher runs out of inotify watches and a long-running vite keeps serving old modules, and a file added under `public/` after it started isn't served at all (the URL falls through to `index.html`; restart after adding art); node-side gates (typecheck, `npm test`, the bans) read the disk and are unaffected.

Headless Chromium for scripts and tests is at `~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`. For the real GPU, pass `--ignore-gpu-blocklist --enable-gpu --use-angle=vulkan --enable-features=Vulkan`. In a page, `window.game` exposes the running game: `game.simulate(seconds)`, `game.spawnUnit(key, team, faction, x, z)`, `game.rig.jumpTo(x, z)`, `game.rig.r.setScale(n)`.

**`GameOptions.headless`** (`new Game(host, { ...opts, headless: true })`) is for anything that steps the sim without showing it: the balance sim, the determinism check, benchmarks and future tools. It builds no view at all: no renderer, scene, camera, rig, model, effects, sound or terrain painter (`src/render/GameView.ts` draws a game, registered by `dressGames()` in `main.ts`; `game.view` is null and `game.rig` and the like aren't there). It must never change the sim. A headless game's `stateHash()` sequence has to match a drawn game's on the same seed. So headless guards may only skip presentation, and rules code reads nothing of the view: how tall a unit or building stands and where its shots leave come from `src/core/stature.ts`.

The shell is **zsh**: quote globs (`--include='*.ts'`).

## Working alongside other agents

- **Commit at every stable point, then push to `main`:** `git fetch origin && git merge origin/main`, typecheck (and re-test if the merge touched your area), `git push origin HEAD:main`. Never push a broken typecheck, and never force-push.
- **Keep edits to shared files surgical:** `defs.ts`, `Game.ts`, `AI.ts`, `HUD.ts`, `style.css`. Put new systems in new modules (`src/core/Wild.ts` is the pattern) and call into them in a line or two.
- **CSS:** add a new `/* ==== section ==== */` block at the end of `src/style.css` instead of editing someone else's rules. Use the tokens (`--ink`, `--text`, `--gold`, `--gold-hi`, `--gold-lo`, `--board` …) and the existing `.modal .panel` and `.shell-modal` styles.
- **When merging,** resolve conflicts by keeping both sides' intent. If a peer's change conflicts with yours, message that session rather than overwriting it.
- **Commit messages** end with the attribution line the harness gives you, e.g. `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Quality bar

The engine should stay small, clean, fast and easy to change. Developer velocity is the point.

- **Don't overbuild.** Build what the design needs now. No speculative abstractions, plugin systems, config layers, or generic "frameworks" for one caller. Three similar lines beat a premature helper. Delete code that becomes dead: a parked feature (the navy) stays isolated, not half-wired.
- **One owner per concept.** Data lives in `defs.ts`, match rules in `Game.ts` or a focused module beside it (`Wild.ts`), drawing in `src/pixel/`, and text from `docs/lore/`. Don't fork a second copy of a rule, a name or a palette.
- **Performance budgets** (1080p, the Radeon 8060S dev box, the 256×256 map):
  - 60 fps with 600 units fighting on screen;
  - a sim step under about 4 ms with 400 units;
  - startup under about 3 s to the first frame, with background terrain painting finished within a minute.
  - Measure before and after anything on a hot path, and say so in the commit (`tools/perf-scene.mjs` A/B against main's build, docs/PERF.md).
- **Hot paths** are `Unit.update` and `move`, `Combat`, `Spatial`, the fog update, `FlowField`, `PixelTerrain.repaint` and the AI think. They allocate nothing per frame, never scan every entity for every entity (use `game.spatial.query`), and cache what doesn't change.
- **Draw calls, not pixels, are the frame's cost** (the GPU needs about 1 ms). Anything drawn once per unit, lantern, mark or effect goes through an instanced batch (`src/render/QuadBatch.ts`, as `src/pixel/unitBatch.ts` and `src/fx/Brood.ts` do), never a mesh and material each. CI holds the 600-unit night fight under 400 draws.
- **Screens and dialogs.** The page never reloads between screens (only the "Something Broke" card's Reload does, and the stale-page note's Refresh, never in a battle): `show()` in `src/main.ts` swaps the title, a room and a battle in place, and the HUD and lobby leave through `shell.toTitle()` / `shell.again()` (`src/shell.ts`), never `location.*`. The title and the room share one live backdrop; a change of world holds the old one's last frame as a curtain with real progress and dissolves it onto the new one (`src/ui/curtain.ts`), and the first screen does the same from the boot loader inline in `index.html` (`crownBoot`). Each screen is a history entry, so the browser's Back stays in the game: it closes the top dialog, asks before leaving a battle, and the codex's and About's hashes are entries of their own (`hashDialog` in `src/shell.ts`). Audio crossfades on its own (`Sound.dispose` fades out). Lazy chunks load through `chunks` in `src/ui/chunks.ts`, warmed after the first screen: a deploy renames them, and one that fails to load says Crown was updated rather than doing nothing. Every mount returns an unmount. A battle's listeners pass `{ signal: game.life.signal }` and `game.dispose()` aborts them, stops the frame loop and closes the audio, so a disposed game leaves nothing running. Every modal goes through `pushLayer` (`src/ui/layer.ts`): it owns Esc and stops every other key reaching the game, and a game's key handlers return early while `layersOpen()`.
- **Comments say why, not what.** Keep them short. A function that needs a paragraph to explain probably needs splitting.
- **Before every push**, run:
  - `npm run typecheck`;
  - `npm run smoke` if you touched loading, menus or the build;
  - `tools/shell-test.mjs` (against a dev server, `--gpu` for real frame rates) if you touched screens, dialogs or what a game sets up and tears down;
  - `tools/tips-test.mjs` if you touched the tips;
  - `npm test` if you touched sim code (a new rule gets a test: `tests/scenario.ts` spawns, issues, steps; docs/ENGINE-HEALTH.md "Testing");
  - `tools/determinism.mjs` if you touched sim code;
  - a balance sim (`/?sim=…`) if you touched numbers or the AI;
  - `tools/perf-scene.mjs` if you touched rendering, effects, the HUD or a hot path;
  - before/after captures (`tools/audit/`) if you touched visuals.
- **The coordinating session reviews what lands on `main`** and routes fixes back to the session that owns the code. If you're asked to fix something in your area, fix it before starting new work.

## Rules the simulation depends on

Crown plays online by deterministic lockstep (see `docs/MULTIPLAYER.md`): a game must be a pure function of its seed and the players' commands.

- **Player actions go through commands.** Input, the HUD, the war table and test bots build a `Command` (`src/core/Commands.ts`) and call `game.issue(...)`. UI code never calls a unit's or building's mutating methods directly. A new player action needs a new command type.
- **Simulation math uses `src/core/dmath.ts` (`dsin`, `dcos`, `datan2`, `dhypot`, `dexp`, `dpow`), never `Math.sin/cos/atan2/hypot/exp/pow` or `**`:** browser engines approximate those differently, and a Chrome player and a Firefox player must agree to the bit. `npm run determinism:ban` checks the sim files; view code inside one may opt out with `// determinism: view (why)`.
- **Simulation randomness uses `srand()` from `src/core/rng.ts`, never `Math.random()`.** Purely visual randomness (sparks, debris, voice picks) keeps `Math.random()` / `rand()` from `util.ts`. Never draw from the sim stream in code that runs only when something is on screen: the two players see different things.
- **No wall-clock time in game logic.** Use `game.time` and the fixed `simulate` step. `performance.now()` is for rendering, audio and UI only.
- **Nothing the local player sees may change what the sim decides.** Fog, `isVisible`, `localTeam` and FX gating are this machine's view; the other machines see differently. Sim code that needs sight uses the side's own (per-side vision when `opts.online`). Don't cache sim answers in a store that render, audio or UI calls can fill (that's how a detection memo once desynced matches).
- **Neutral is `NEUTRAL` (8), not team 2.** `Team` is 0–7 (up to eight sides, `MAX_SIDES`); `Side` is a `Team` or `NEUTRAL`. Loop over `game.teams()` rather than assuming two sides; only the single-player AI may assume one foe.
- **The AI is single-player only;** it isn't present in online matches. Keep it deterministic anyway (it uses `srand()`), because the AI-vs-AI determinism check and the balance sim rely on it.
- **The sim runs without graphics** (`npm run sim:boundary`, in CI). Sim code (`src/core`, `src/entities`, `src/ai`, `src/world` but the terrain painter) imports no `three` and nothing from `src/pixel`, `src/render`, `src/fx`, `src/audio` or `src/ui`. Rules call `g.fx`, `g.sound`, `g.terrain` and `g.herald` fire-and-forget: those are recorders (`src/core/outbox.ts`) that the view replays before it draws and that record nothing headless, so nothing a rule calls there runs mid-step or returns a value. Entities hold no model or selection mark: `render/Looks.ts` owns them and poses them each frame from plain sim state (`g.view.look(e)`, `g.view.shown(e)` for the UI). New presentation is sim state the view reads, or a call on one of the recorders; never an import. `tools/sim-boundary.mjs`'s allowlist is empty; keep it that way.
- **After touching sim code,** run `npm run determinism:ban` and `node tools/determinism.mjs --url http://localhost:<port>` (add `--engines chromium,firefox` to compare browsers), which plays the same games twice and compares state hashes.

## Where things live

| Path | What |
|---|---|
| `src/main.ts` | Routes (`play`, `room`, `sim`, `determinism`, `gallery`) and the title screen |
| `src/core/Game.ts` | The game loop and match rules: economy tick, villages and tribute, pickups, lairs, ley storms, day/night, bridges, win/loss |
| `src/core/defs.ts` | All data: units, buildings, research, spells, costs, faction names and voice text |
| `src/core/Commands.ts`, `rng.ts`, `ScriptBot.ts` | The command layer, the seeded RNG, and a scripted player for tests |
| `src/net/`, `api/net/[op].ts`, `src/ui/Lobby.ts` | Online play: transport (WebRTC star, BroadcastChannel), lockstep session, signaling handlers and store, the Vercel function, the room screen |
| `src/core/Wild.ts` | Thornwild-only mechanics (living buildings, groves, thickets, twilight) |
| `src/core/Well.ts` | Wellwrought-only mechanics (the power grid, mending wrought, Overcharge, Ashlar) |
| `src/ai/AI.ts` | The computer opponent (Easy, Normal, Hard) |
| `src/entities/` | `Unit` (orders, movement, combat), `Building` (production, crew, damage), `Entity` |
| `src/world/` | `maps.ts` (the maps, the players each holds and its terrain theme), `duel.ts` (the two-sided generator: a 1v1 map is a `DuelSpec`), `mapgen.ts` (the Sundered Vale's spec), `winterfold.ts` (the Winterfold's), `realm.ts` (the Crowned Ring, three to eight sides), `modes.ts` (game modes: the maps, seats and teams each allows; docs/LOBBY.md), `GameMap`, `PixelTerrain` (terrain painter), `FlowField`/`Pathfinder`, `FogOfWar` |
| `src/pixel/` | Procedural sprite art: dolls (`doll.ts`, `dollUnits.ts`, `mounts.ts`, `monsters.ts`), buildings (`hero/*`), `trees.ts`, `terrainPalette.ts`, `sprites.ts` |
| `src/render/Renderer.ts` | Pixel renderer and the screen-wide grade (night, storm) |
| `src/ui/` | `HUD`, `Input`, `WarTable` (strategic map), `dialogs` (settings, confirm, loading), `Tips` (one-time tips, the onboarding), `title` (the home screen: match setup), `council` (the War Council board the title and the room share) |
| `src/audio/Sound.ts` | Procedural WebAudio SFX and score; settings-driven volumes |
| `src/sim.ts`, `src/determinism.ts` | Balance sim and determinism check |
| `src/replay/` | Replays: every match's seed, options and command log (`log.ts`), kept in IndexedDB (`store.ts`), watched in `viewer.ts`, listed from the title in `archive.ts` |
| `tests/` | The rules tests (`npm test`, run by `tools/test/run.mjs`) and `scenario.ts`, their helper: a headless game to spawn into, command and step |
| `tools/` | `smoke/` (CI smoke test), `determinism.mjs`, `online-test.mjs` (a networked match between headless browsers), `tips-test.mjs`, `audit/` (visual capture tools) |

## Design, art and words

- **The peoples:** `docs/factions/` holds one design doc per people (identity, inspiration, lore fit, mechanics, roster, champion, ultimates, homages, AI plan, look). Each file has one owner, named in `docs/factions/README.md`.
- **Game design:** `docs/DESIGN-v2.md` is the current direction: Red Alert pace and asymmetry with Supreme Commander scale. It records the user's decisions: workers keep building; factions are asymmetric with no traditional superweapons; map twists; 20–35-minute games; a third faction (the Thornwild). `docs/DESIGN.md` records v1 and what was built from it.
- **Art direction:** `docs/ART-DIRECTION.md` (grim, muted; saturation only for team colour, blood, fire and magic). Open issues are in `docs/ART-AUDIT.md`.
- **Lore and naming:** `docs/lore/`, an original world inspired by *He Who Fights with Monsters*, and openly an RTS parody (`docs/PARODY.md`: mock tropes with our own names, never another game's). Any player-facing name or line should come from `NAMES.md`, `GLOSSARY.md` and `STYLE.md`.
- **Other docs:** `docs/MULTIPLAYER.md` (netcode), `docs/TEMPO.md` (game speed in real seconds, against the classics), `docs/DETERMINISM.md` (the determinism audit), `docs/AUDIO.md`, `docs/MAPS.md` (the maps, how one is built, and the plan for more).

## Don'ts

- Don't commit Warcraft II (or any other game's) reference art; keep reference images outside the repo.
- Don't reintroduce lumber, oil, the navy or the nine-unit selection cap without a design decision: all four are retired or parked.
- Don't add a second definition of a name or cost. `defs.ts` is the single source, and the UI reads from it.
- Third-party art is CC0 MiniWorld, credited in `public/mw/LICENSE.txt`; keep the credit when adding assets.
