# Determinism notes

Status as of 2026-11-30, after the multiplayer work landed a seeded simulation. The first version of this note (earlier the same day) listed every `Math.random()` call in the sim. Most of that list is now fixed, and this version records what is done and what is still open.

Lockstep multiplayer needs every client to run the same simulation from the same seed and commands: a seeded RNG, a fixed step, and no gameplay state that depends on wall-clock time or on what the local player can see.

## Done

- **Seeded sim RNG.** `src/core/rng.ts` (`seedSim`, `srand`, `srange`, `spick`, mulberry32). `Game` seeds it from `opts.seed`, or a fresh random seed when none is given. Combat rolls, AI choices, spawns, crates, storms, critters, unit wander and the Thornwild all draw from it.
- **Visual randomness kept apart.** Sparks, debris, rubble, motes, lightning, splashes, animation phase and farm facing still use `Math.random()` and `rand`/`pick` from `src/core/util.ts`. These draws often run only when the local player can see something, so they must never use the sim stream. Every `Math.random()` left in `src/core`, `src/entities`, `src/ai` and `src/world` is in this visual group. Keep it that way: new gameplay randomness goes through `srand`.
- **Fixed step for lockstep.** `Game.STEP = 1/60`. A lockstep match runs on the real clock in fixed steps and catches up after a stall (`Game.run()`, `Lockstep.update`).
- **Per-side sight.** In an online match each side's sight is simulated (`Game.vision`), and soldiers only target what their own side sees (`Game.ts`, the target scan). Single player still uses the local fog there, which is fine with one human.
- **The map.** `new GameMap(7)` comes from seeded noise.
- **A determinism check.** `/?determinism=<minutes>` (`src/determinism.ts`) records two scripted players, replays the command log alone on the same seed, and plays AI against AI twice, comparing state hashes every second. `node tools/determinism.mjs` runs it headless, and the smoke test (`npm run smoke`) runs it in CI on every push, 6 minutes per run on seed 12345.

## Still open

- **The step in single player and the headless tools.** Single player steps by frame time (`tick(dt * speed)`, capped at 0.05 s). That's fine for one player, but it means two runs never match. `game.simulate(seconds, step = 1/30)` defaults to 1/30, while lockstep steps at 1/60. So the balance sim (`/?sim`) and the smoke test measure games at a different step from online play. Movement, cooldowns and combat integrate over the step, so balance numbers can drift from what multiplayer players see. Making `simulate()` default to `Game.STEP` would fix the mismatch but doubles the cost of every headless run (see Performance).
- **One global RNG stream.** `rng.ts` holds a single module-level state ("one game at a time owns it"). Two `Game`s in one page, such as the menu backdrop beside a game or several balance games at once, would interleave draws. Moving the stream onto the `Game` instance (or a future `Sim`) would allow parallel games in one page or worker.
- **Floating point across engines.** `Math.hypot`, `sin`, `cos` and friends are not guaranteed bit-identical across V8, SpiderMonkey and JavaScriptCore. A seeded fixed-step match between Chrome and Firefox or Safari can still drift. The options are to allow same-engine matches only, quantise positions each tick, or use fixed-point for movement and range checks. The determinism check runs in one engine, so it cannot catch this.
- **Sort ties.** Any `sort` in the sim with ties (for example the AI's target sort by distance) is stable in every modern engine. It stays deterministic only as long as the input order is.

## Performance: the sim is coupled to rendering

A CPU profile of `game.simulate(600)` mid-game (about 200 entities, step 1/30, dev build, software GL) took about 1 ms per step:

| Share | What | Needed headless? |
| --- | --- | --- |
| 38% | `FogOfWar.update`: vision from every source, then a 3×3 blur of the full 256×256 fog texture every 0.12 s | Vision yes; the blur and texture only feed the renderer |
| 13% | `Spatial.rebuild` and `query`: an `entities.filter()` copy every tick, 4,096 cells cleared, a `Map` stamp and `slice()` per query | Yes, but it could be much cheaper |
| ~15–20% | Sprite animation and sync, terrain repaint, chimney smoke and other effects inside `tick()` | No |
| rest | Movement, AI, combat, economy, pathfinding | Yes |

`new Game()` always builds the renderer, terrain painter, effects, camera and sound. The rules code calls them directly: about 75 `game.fx` calls, 34 `sound` calls, 46 `entity.model` references and about 37 HUD or notify calls across `Game.ts`, `Combat.ts`, `Unit.ts` and `Building.ts`. `Entity.pos` is a `THREE.Vector3`. `AI.ts` and `Player.ts` are already free of rendering.

Splitting a pure `Sim` from a `GameView` would let balance runs happen in Node, one game per core, with no browser. It would also make the per-step cost roughly 2–3× lower, and give replays and lockstep a clean core. The proposed steps:

1. Route effects, sound and HUD calls through an events or view interface, with a null view when headless.
2. Move the sprite models off the entities into the view, keyed by entity id.
3. Split `Game` into `Sim` (no Three.js or DOM, fixed step, command queue, its own RNG) and `GameView` (rendering, fog texture, interpolation).
4. Add a Node entry point for balance runs and the determinism check.

This overlaps the multiplayer work, so whoever owns lockstep should sequence it.
