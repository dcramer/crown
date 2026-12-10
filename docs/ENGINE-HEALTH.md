# Engine health

An audit of the core game systems against the AGENTS.md quality bar ("Quality bar", "Hot paths", "Rules the
simulation depends on"), December 2026. It covers `src/core/` (Game, Commands, the per-people modules), `src/entities/`,
combat, `src/world/` (FlowField, Pathfinder, FogOfWar, GameMap), the economy, production, research and supply, and the
replay and lockstep paths. Findings are ranked by risk within each section. **Status** says what became of each:
*fixed* (with a rules test where one can catch it), *handed off* (to the session that owns the code), or *open*.

The rules tests (`npm test`, `tests/`) are the other half of this: see "Testing" at the end.

## 1. Correctness bugs

| # | Risk | Where | What | Status |
|---|---|---|---|---|
| 1 | High | `Commands.ts` `validCommand` | A peer could freeze an online match. `u` was optional (`{k:'stop'}` passed and threw in `applyCommand`), `move.m` was unchecked (`m:'attack'` made an attack order with no target, which threw inside `tick` on every machine), and order fields were only checked when present (`{type:'move'}` with no x/z passed). On the host a throw leaves `pending` uncleared, so every later frame threw too. | Fixed: a validator per command kind and per order type, every field `applyCommand` reads. `tests/commands.test.ts` lists the refusals and fuzzes 4000 random commands through `applyCommand`. |
| 2 | Medium | `Building.queueCheck`, `Unit.updateBuild`, `Unit.updateBoard` | The sim enforced almost none of the production rules; only the HUD did. A forged command could queue a destroyer at a hall, upgrade a farm into a gold vein (changing its footprint), have a soldier lay a castle or a shipyard, or board an enemy Colossus. Deterministic, so a cheat rather than a desync. | Fixed: a building queues only what its def `trains`, `researches` or `upgradesTo`; a new site needs a worker (or Ashlar laying a conduit), a building in its people's `BUILD_MENU`, and its `requires`; boarding needs the same side. `tests/production.test.ts`, `tests/build.test.ts`. |
| 3 | Medium | `Building.onDeath` | A cancelled (or razed) construction site was laid again by its builder at full price: Cancel refunded 75%, the builder's `build` order survived, and on the next step it found no site, passed `canPlace` and paid again. | Fixed: a site that dies sends its builders idle. `tests/build.test.ts`. |
| 4 | Medium | `Unit.stats` | Every neutral unit fought with `{basic: 0, piercing: 0, armor: 0, range: 0, sight: 2}`, a literal written for critters before monsters existed. Lair trolls and wargs hit for the floor of 1, had no armour, and noticed nobody beyond 2 tiles. | Fixed: the neutral world fights with its def's numbers. **A gameplay change**: lair packs and guards now fight as their defs say. The AI gate (8 games per scenario) was 5/8 duel, 8/8 turtle on main and 4/8, 7/8 with this pass, the failures split across idle soldiers and supply cap; main's own quick gate already fails duel #1. `tests/combat.test.ts`. |
| 5 | Medium | `Player.food`, `Building.updateQueue` | Supply for a unit in training read the shared `UNITS[key].food`, not the people's own: a Wellwrought Tender (food 0) waited at the cap, and the Free Companies' hired trolls and wargs (food 2 and 1, base 0) trained past it. | Fixed: `unitDef(faction, key).food`. `tests/production.test.ts`. `Pedlar.refusal` has the same slip for hired units (handed off below). |
| 6 | Low | `Game.tick` | Scripted players' (StyleBot) commands were applied mid-tick, after the AIs but before the economy, fog and the end check, while a replay applies logged commands between ticks: the `?watch=` scenario games kept as replays could drift. | Fixed: bots command at the top of the tick, logged at the frame playback applies them. `tests/replay.test.ts` replays bot and AI games to the same hash. |
| 7 | Low | `Combat.ts` runes | An ally's unit set off a side's runes (only the rune's own side was skipped), and the splash then spared the allies, so the rune was wasted. | Fixed: `g.allied`. `tests/combat.test.ts`. |
| 8 | Low | `Pedlar.ts` | Only `targetable` protected the Pedlar's wagon. Area damage that skips it (Ashlar's Sluice Lance at 400 against the wagon's 400, vent bursts, Entangle) could kill it, and the Pedlar then traded from a corpse for the rest of the match. | Fixed: the wagon takes no damage and can't be turned into a sheep. `tests/combat.test.ts`. |
| 9 | Low | `items.ts` | The Troll's Collar's troll came back the moment it died if it had lived a minute (the wait was measured from its birth, not its fall). | Fixed: measured from its fall. |
| 10 | Low | `Game.visionSources` | The drawn fog of any side took the *local* side's site sights (`allied(s.team, localTeam)` instead of the side asked about); a replay viewing another side showed the wrong watchfires. View only. | Fixed. |
| 11 | Medium | per-people modules | Area spells that ignore alliances: Siphon and Undertow (`Well.ts`) and Long Winter (`Rime.ts`) hit allies; Open Sky (`Rime.ts`) heals every Rimebound entity, a foe's included; `Rime.moveMul` slows allies on an allied side's rime. Rime tile ownership went stale where two sides' rime overlaps (`Rime.ts` `inc`/`dec`; fixed since: cover is counted per side, `tests/rimegrid.test.ts`). The Writ of Seizure (`Companies.ts` `seize`) re-creates a works with no gold, so a seized works pays nothing and its vein is lost, and never calls `powerChanged`. The Great Tusker's trample (`Tuskborn.ts`) iterates the shared `spatial.near()` array while `damage` → `routCheck` refills it. The Chapel Friar's hymn kills without `onDeath`, orphaning side tables (a converted camp wagon loses its packed camp). | Fixed (2026-12-09, faction-homages): Siphon and Undertow, Long Winter, Open the Sky and the rime's slow all ask `g.allied`; the Writ carries the vein's gold over and releases the old works (`powerChanged`); the trample copies its hits out of the shared array before any blow lands (no test catches the old order: the rout's wider query only put more candidates ahead, so the loop re-visited rather than skipped; `tests/gnash.test.ts` pins the trample itself); the hymn goes through `Game.vanish` (below), and a camp packed on the road doesn't hear it. `tests/well.test.ts`, `tests/rime.test.ts`, `tests/crown.test.ts`, `tests/rimegrid.test.ts`. |
| 12 | Low | `replay/viewer.ts` | Overlapping forward seeks: a second seek during a catch-up captures the already-silenced `fx` and sound, and restores that when the first finishes, leaving the replay silent; both catch-ups stepped the same game. | Fixed: one catch-up at a time, a newer seek retargets it. |
| 13 | Low | `Sites.ts`, `Shifts.ts` | Breaking or mending a bridge, and the mere, tide and thin-ice shifts, change what is land without `map.relink()`, so `landReachable` (Drawers, `nearestMine`, the AI) can answer from stale components (and a rockfall relink picked up whatever the tide was doing). | Fixed: every change of ground relinks. `tests/terrain.test.ts` (a burnt and a mended bridge, a Sherds stair, the March's fords). |

## 2. Determinism hazards

No live hazard found. Every `Math.random`, `isVisible`, `localTeam` and fog read in the sim gates only effects, sound,
notices or alerts; `findTarget` uses per-side `vision` online and the local `sight` single-player; Set and Map iteration
follows sim events. `npm run determinism:ban` passes. Two traps worth knowing:

- **Two games in one page share the sim's random stream and entity ids** (`rng.ts`, `resetEntityIds`): module state,
  "one game at a time". The title's backdrop is disposed before a match is built, so it holds today; the rules tests
  build their games one at a time for the same reason.
- **Aim points and muzzles** read `core/stature.ts` (`e.height`, `Unit.muzzle`): the art's numbers as plain data,
  the same on every machine and headless, whatever look a disguised Herald wears. Only x/z feed rules and `pos.y`
  isn't hashed; still, don't let a projectile's `y` decide anything.

## 3. Hot-path allocations

Measured after this pass's fixes. In Node, 400 units fighting (tests' scenario, a bench not kept): a sim step went
from 1.10 to 1.02 ms mean (p50 0.96 to 0.87) over five interleaved pairs, with the same state hash at the end, on a
machine at load 26 to 42. `tools/perf-scene.mjs --uncapped`, three alternating runs each against main's build: 363 to
482 fps and 2.5 to 1.8 ms of main-thread work a frame, at load 26 to 32. Runs varied by half on each side, so read
that as "no worse", not as a gain this size. Draw calls didn't change (137 to 175 a frame on both).

| Where | What | Status |
|---|---|---|
| `Unit.stats` → `Player.unitStats` | A fresh object per call: two per unit per step from `acquire(this.seeing, this.sight)` alone, more from `reach()`, standGround and `armor` per hit; ~50–70k objects a second at 400 units. | Fixed: cached per side per unit def, invalidated when research is learnt. |
| `Game.tick` | `spatial.rebuild(this.entities.filter(...))` copied the entity list every step; `alerts.filter` every step. | Fixed: the grid skips hidden units itself; stale alerts are dropped from the front. |
| `Game.tick` | Every step set every foreign model's `visible` from `isVisible` (a fog read, `detected` scans for veiled units, a `buildings.some` per unit): view work in the sim step, done even headless and several times per drawn frame at speed. | Fixed: once per drawn frame, in `frame()`. |
| `Game.teamSees` (online) | `alliesOf(team).map(...)` and a closure per candidate in every `findTarget`. | Fixed: a loop over the allies' sight. |
| `Unit` | `this.path = []` each step while engaged (`updateFollow`, `updateRepair`, `updateCast`, `engageGround`); a `free` closure per land unit per step in `move()`; `onDamaged` filters and sorts the buildings on every hit to a worker. | Fixed: one shared frozen empty path, a method for the step's walkability, `Player.update` and the removal sweep prune in place. The worker-flee sort is open (per hit, not per step). |
| `Combat` | Each projectile built a Mesh, material and texture (`objectSprite`), even headless, and wasn't disposed; each was a draw call. | Fixed: shots are data in the sim; `src/fx/Shots.ts` draws them all in two instanced batches (shots, shadows) from one atlas. |
| `Ward.wardstoned`, `Rime.seenBy`, `Rime.walk` | A closure and a query copy per ranged hit when a Council side plays; a query copy per entity in a whiteout. | Handed off (per-people modules). |
| `FlowField`, `Pathfinder` | A fresh 1 MB heap per flow field; four Pathfinders a game at 2 MB each, one of them `seaPath` for the parked navy. | `seaPath` deleted with the navy; the heaps open. |

## 4. O(n²) and repeated scans

No entity-against-entity loop in the per-unit step; everything goes through `spatial`. Repeated full scans:

- `Unit.updateBuild` called `g.siteAt` (a scan of the side's buildings) every step for every builder, walking or not. Fixed: asked once at the site.
- `Well.powered` → `golemNear` scans the side's units for every off-grid Wellwrought building every step. Handed off.
- `Sites.tick` makes four full entity scans a second (pickups, villages, mending, bridges). Open: cheap at today's counts.
- `Game.siteFor`, `nearestMine`, `canPlace` for a hall scan every entity; called on orders and by the AI, not per step.

## 5. Dead and half-wired code

- **The navy** was retired by the user's decision but wired through live code. *Deleted*: the five sea units, the
  shipyard, oil rig, oil seep, refinery and foundry, the ship research, `Domain`'s `'sea'`, `seaPath`, `seaFree`,
  `touchesWater`, the `coast` and `oil` placements, `GameMap.oil`, the sea branches in `Unit.ts` (transports, docks,
  wakes, sinking), the tanker and transport cards in `HUD.ts` and `Input.ts`, `src/pixel/ships.ts` (1377 lines), the navy
  building art in `hero/crown.ts` and `hero/horn.ts` (~460 lines) and `mwBuildings.ts`, the batch's wet and foam
  modes, and seven MiniWorld sheets no longer loaded. Git keeps all of it.
- **The gather pipeline** (workers carrying gold and lumber home; tankers oil): *deleted* (`updateGather`, `deliver`,
  `depotFor`, `updateReturn`, `adjacentTree`, `carry`, `Building.accepts`, the `gather` and `return` orders) with the
  workers' carrying frames and `Cost`'s and the player's `lumber` (`C` still folds a legacy lumber price into gold).
- **Building.ts:** `makeScaffold`, `makeScaffold3d`, the code after `applyProgress`'s and `updateDamageLook`'s early
  returns, and the rubble meshes and materials only they used. *Deleted.*
- **GameMap:** `heightAt` returns 0 before its body, so `heights`, `minH`/`maxH`, `shore`, `computeHeights`,
  `computeShore` and `deepness` were computed for every map (previews included) and never read. *Deleted.*
- **Small:** `thinRing`/`ringTex` (Entity), `Player.game_`, unused `Unit` fields (`UP`, `nrm`, `q1`, `q2`, `tilt`, `tick`).
  *Deleted.* Exports nothing imports (18, from `Veins.veinGold` to `textures.makeTerrainDetail`): *deleted*; 73 more
  used only in their own file: no longer exported. Unused locals (45, among them a per-pixel read in
  `PixelTerrain.repaint` and the terrain painter's unread tile set, built at startup): *deleted*, and `noUnusedLocals`
  is on in tsconfig so they don't come back.

## 6. Duplicated rules

- Which pathfinder a unit walks by was written out three times. Fixed: `Unit.walker()` (`Game.flowField` picks by domain).
- The walkable ground list is written three times in `GameMap` (`isLandTile`, `landFree`, `woodFree`). Open.
- "Remove without a death" (`hp = 0; dead = true; setSelected(false); deselect; dispose`) was hand-copied in six
  per-people places; the hymn bug above is one copy drifting. Fixed: `Game.vanish` (gone without dying: no corpse, kill,
  loss or Thinning pay, but the Company's tables, items, the rime's slaps, the Gnash's books and the AIs let it go) for
  the hymn, morphs, Drudge captures, camps set up and hired arbalests going home; `Game.perish` (a death at no one's
  hand, nothing left behind) for withering, Sappers, sheep, Starfell and polymorph. The Thinning's death pay moved from
  `released` to `onDeath`, so only a death pays it.
- Supply per unit read two tables that disagreed. Fixed (bug 5).

## 7. Modules too big to change safely

`HUD.ts` (1969 lines), `Unit.ts` (1574), `Game.ts` (1418), `PixelTerrain.ts` (1855). None was split in this pass:
three sessions are editing `Game.ts` and `HUD.ts` and a reshuffle would cost them more than it saves. When they settle,
the natural seams are `Unit.ts`'s orders (gather, build and repair, transport, cast: each a self-contained
`updateX`), `Game.ts`'s sight (`updateVision`, `seeAround`, `teamSees`, `visionSources`, `seenIn`: one module beside
`FogOfWar`), and `Game.ts`'s placement (`canPlace`, `placementTiles`, `freeTileNear`, `landNear`).

## Testing

`npm test` runs `tests/*.test.ts` in Node from source (tools/test/run.mjs: Vite bundles them as tools/fastsim/ bundles
the sim, then `node --test` runs a process per file). `tests/scenario.ts` is the helper: a headless game with no AI,
each side seeing as an online seat does, and `spawn`, `building`, `issue`, `order`, `step`, `until`, `units`,
`buildings`, `clearing`, `site`. It runs in CI (`rules-tests` in `.github/workflows/ci.yml`) and in `npm run ci`.

What it covers: commands and their validation (with a fuzz), movement and pathing (arrival, a wall to go round, a group
in formation, an unreachable goal), combat (the counter web, the armour roll, attack orders, acquiring, allies, the
neutral world), production (cost, time, the queue cap, refunds, what a building offers, supply, each people's supply),
research and upgrades, build placement and the build rules, fog and per-side sight (allies share it, a third side's
doesn't count), veins draining, collapsing and coming back, victory and defeat (alliances, surrender, three sides),
`stateHash` stability, replays re-playing to the same hash, and land reachability following the ground (bridges, stairs, tides).

## Sim and view

The sim is meant to run with no graphics at all. `npm run sim:boundary` (tools/sim-boundary.mjs) fails any sim file
(`src/core`, `src/entities`, `src/ai`, `src/world` other than the terrain painter) that imports `three` or anything under
`src/pixel`, `src/render`, `src/fx`, `src/audio` or `src/ui`. Type-only imports are allowed. Today's offenders are on
an allowlist that can only shrink.

- **Positions** are `core/vec.ts`'s `Vec3`, not `THREE.Vector3`. Its methods do the same float operations in the same
  order, so the hash didn't move. The view takes any `{x, y, z}`.
- **The view** is `render/GameView.ts`: the renderer, scene, camera, painted terrain, drawn fog, effects, shots, sky
  (`render/Sky.ts`, Weather's drawing half), camera rig and audio. `Game` builds none of it. A drawing page calls
  `dressGames()` once (main.ts). A headless game has no view at all: `g.view` is null, and `g.renderer`, `g.camera`,
  `g.scene` and `g.rig` (getters onto the view, for the UI and tools) aren't there.
- **Presentation calls** from rules (`g.fx.*`, `g.sound.*`, `g.terrain.*`) are recorded by `core/outbox.ts` and
  replayed by the view before it draws.
  - Positions are copied when a call is made.
  - Headless records nothing.
  - A replay's catch-up switches recording off.
  - Nothing is returned, so no rule can read the view back.
- **Things on the ground** are plain records in the rules: Combat's runes, Companies' caltrops, items lying where they
  fell, and Rime's crust and clouds. `render/Props.ts` matches meshes to those records each frame, and puts rank pips
  on Free Company soldiers.

- **Entities hold no model.** `render/Looks.ts` makes each entity's look (`pixel/art.ts`: a sprite model and a
  selection mark) the first frame it is drawn, poses it every frame from plain sim state, and lets it go when the sim
  does:
  - a unit: where it stands (snapped to the art grid there), inside or not, in sight or not, its pose, veil, hit flash
    and motes; its corpse is left lying when a fallen unit is let go;
  - a building: its stage from progress, gold or a Moonwell's store (as last seen), its soot, smoke and fire, its
    crumbling from `dying`, and a new model when it upgrades or its walls join;
  - selection marks follow `e.selected`. A Herald's disguise is the view's choice.
  The UI asks `g.view.look(e)` and `g.view.shown(e)`.
- **How tall things stand** is `core/stature.ts`: a unit sprite's anchor and a building's top, measured from the art
  by `tests/stature.test.ts`, which fails when the art moves (`STATURE=write npm test -- stature` rewrites it).
- **Worded notices** (the people's random lines, `ui/notices`) go through `g.herald` (`ui/Herald.ts`), another outbox
  presenter, so the words are picked in the view.

Measured against main before the split (bb874fe), on a 400-unit headless fight in Node, three interleaved runs each:

| Measure | Before | After |
|---|---|---|
| State hash | 3927803666 | 3927803666 |
| Spawn, per unit | 181–249 µs | 16–23 µs |
| Step p50 | 1.15–1.21 ms | 1.09–1.15 ms |
| Game creation | 409–449 ms | 383–510 ms |

Game creation is noise: map generation is most of it. The perf-scene night fight, uncapped, six runs each: 148.5 fps
and 5.8 ms of main-thread work before, 150.1 fps and 5.8 ms after. The box was at load 35–43, so take both within noise.

Round 4 finished the split: no rule sets or reads a model, the view owns every Three.js object, headless builds no
model, scene, camera or rig (the `nullPresenter` and `bareArt` stand-ins are gone), the attack alarm's camera check
moved into `ui/Herald.ts`, and `sim:boundary` allows 0 imports. The Node sims no longer load the art sheets. Measured
against main just before it (e211995), headless in Node, three interleaved runs each:

| Measure | Before | After |
|---|---|---|
| State hash (400-unit fight; six AI-vs-AI pairings, 240 s) | same | same |
| Spawn, per unit | 7 µs | 1–5 µs |
| Step p50 (400 units) | 0.57–0.62 ms | 0.57–0.60 ms (0.90 in a run under load) |
| Game creation | 239–262 ms | 246–260 ms |
| Of which map generation | 228–252 ms | 209–373 ms |

Creation is map generation, all but about 15 ms: a map cache would make a headless game nearly free to create, but the
map is mutated in play (trees, veins, occupancy), so it would have to copy, not share. The perf-scene night fight
(uncapped, real GPU) is within noise: 1165 vs 748 fps with main's build run first in each pair, 1263 vs 1577 fps with
this build first, at load 12–25. Main-thread work per frame was 0.7–0.8 ms before and 0.5–1.2 ms after.
