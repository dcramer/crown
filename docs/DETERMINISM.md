# Determinism notes

Status report as of 2026-11-30, written for the multiplayer work to come. Nothing here has been changed yet.

Lockstep multiplayer needs every client to run the same simulation from the same inputs: a seeded RNG, a fixed step, and no state that depends on wall-clock time or on what the local player can see. Today the simulation has none of these, though it is not far off.

## What is already deterministic

- **The map.** `new GameMap(7)` (`src/core/Game.ts:92`) generates terrain from `mulberry32(seed)` and seeded simplex noise (`src/world/mapgen.ts`, `src/world/GameMap.ts`). It is the same vale every time.
- **`game.simulate(seconds, step = 1/30)`** advances with a fixed step. The balance sim and the smoke test use it.

## Wall-clock time in the simulation

| Where | What | Effect |
| --- | --- | --- |
| `Game.run()` (`src/core/Game.ts:1091`) | `tick(dt * speed)` with `dt` taken from `performance.now()` between animation frames, capped at 0.05 s | **The main problem.** Live play advances by the frame time, so a 60 Hz client and a 144 Hz client take different steps. Movement, cooldowns, AI timers and economy all integrate over this `dt`. |
| `Game.speak()` (`:982`) | `performance.now()` throttles voice lines | Presentation only |
| `Game.frame()` (`:1128`) | `terrain.update(performance.now()/1000)` | Water and terrain animation only |
| `PixelTerrain` (`src/world/PixelTerrain.ts:948`) | time-budgeted chunk repaint queue | Rendering only |
| `Game.autoQuality` | frame rate drops the quality setting | Rendering only, but it can change what is drawn mid-game |

`game.time` is the sum of the steps taken, so it is only as deterministic as the step.

## `Math.random()` in the simulation

All randomness goes through the global `Math.random()`, either directly or through `rand()`/`pick()` in `src/core/util.ts:39-40`. None of it is seeded.

**Gameplay outcome (must be seeded and shared):**
- **Combat:** `rollDamage()` (`src/core/defs.ts:390`) rolls 50–100 % on every hit. A unit's area damage rolls 75–100 % (`src/entities/Unit.ts:256`). Initial attack `cooldown` and target-`scanT` jitter are random (`Unit.ts:82, 86, 512`).
- **AI** (`src/ai/AI.ts`): rally and move offsets (`:55, 176, 244, 596`), tower choice (`:375`), build-spot scoring jitter (`:426`), "easy" skipping turns (`:544`), the unit-mix roll (`:570`), wave tactics (`:593`), build choice (`pick`, `:519`) and raid target choice (`:633`).
- **Spawns and world events** (`src/core/Game.ts`): critter placement and facing (`:186-190`), starting worker jitter (`:169`), storm timing (`:236, 257`) and lightning-strike timing and position (`:269-272`), supply-crate timer and placement (`:371, 381-382`), crate reward roll (`:395, 426`), `freeTileNear` tie-breaking (`:767`), rally-point scatter (`:648`).
- **Units:** guard wander timer and target (`Unit.ts:96, 492-494`), harvest-spot scatter (`:1076`), separation nudge when two units overlap exactly (`:1160`).
- **Buildings:** farm facing (`src/entities/Building.ts:93`).

**Presentation only (can stay unseeded, but must not share the sim RNG):**
- `src/fx/Effects.ts` and `src/fx/Particles.ts`: particles, sparks and splashes.
- `Building.ts:100, 217, 298-301, 459-494, 555`: fire points, smoke and rubble meshes.
- `Combat.ts:256-257`: ice-shard and plague particles. `Unit.ts:1235`: bloodrage sparks. `model.ts:30`: animation phase offset. `Game.ts:585`: splashes. `Game.ts:989`: voice line choice.
- `src/audio/Sound.ts` and `src/ui/*`.

Several of these cosmetic rolls run inside `tick()` and are gated by `isVisible()`, for example `Math.random() < dt * 6 && this.game.isVisible(this)` in `Building.ts:298`. If they drew from a shared sim RNG, two clients with different fog would draw different numbers and desync. Give them their own unseeded RNG.

## Other hazards

- **Per-player view state in the sim.** `localTeam`, `isVisible()` and the fog are evaluated inside `tick()`. Today they only gate effects, notifications and sounds (`Combat.ts:79, 211, 255`, `Unit.ts:296, 332, 620, 745, 813, 870, 968`). Keep it that way: no gameplay decision may read the local player's fog.
- **Iteration order.** The AI keeps `Map`/`Set` keyed by `Unit` objects (`AI.ts:24-30, 71`). Insertion order is deterministic if the sim is, so this is fine, but nothing should iterate over anything keyed by object identity *hash*, or sort with an unstable or tie-breaking comparator that differs between clients. `targets.sort(...)` in `AI.ts:633` has ties.
- **Floating point.** `Math.hypot`, `sin` and `cos` are not guaranteed bit-identical across JS engines (V8, SpiderMonkey, JavaScriptCore). Lockstep between Chrome and Firefox/Safari may drift even with a seeded RNG and a fixed step. The options are to accept same-engine play only, to quantise positions each tick, or to use fixed-point for movement and range checks.
- **Effects in the step.** `simulate()` also runs `fx.update(step)`. Effects should stay out of sim state.

## Suggested path (later, not now)

1. Add a `Game` seed option and one `simRng = mulberry32(seed)` on `Game`. Route the gameplay-outcome list above through it, and give `rand`/`pick` an explicit RNG argument.
2. Add a separate `fxRng` (or keep `Math.random`) for everything presentational.
3. Run `Game.run()` on a fixed-step accumulator (for example 1/30 s, the step `simulate()` already uses) and interpolate rendering between steps.
4. Add a determinism check to `tools/smoke/`: two `simulate(600)` runs with the same seed must produce the same hash of entity positions, HP and resources.
