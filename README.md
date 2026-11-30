# Shardfall

A browser real-time strategy game in the classic base-building mould: harvest glowing Lumenite crystals, build a base, train an army and wipe out the Crimson Ascendancy.

Built with Three.js, TypeScript and Vite. Everything is procedural — terrain, models, textures, icons and sound — so there are no asset files.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production bundle in dist/
```

## Controls

| Input | Action |
| --- | --- |
| Left click / drag | Select units (double-click: all of that type on screen) |
| Right click | Move, attack, harvest crystals, return cargo to a refinery |
| F then click, or Ctrl + right click | Attack-move |
| X | Stop |
| Ctrl+1–9 / 1–9 | Assign / recall control group (tap twice to jump) |
| WASD, arrows, screen edges | Pan |
| Q / E, middle-drag | Rotate camera |
| Wheel | Zoom |
| Space / H | Jump to selection / HQ |
| G | Cycle graphics quality (high / medium / low) |
| M / V | Mute sound / announcer voice |
| F1 | Controls overlay |

Sidebar: left-click a cameo to build or queue it, right-click to cancel. Finished structures show **READY** — click them again to place.

## Layout

- `src/core` — game loop (`Game.ts`), definitions/balance (`defs.ts`), players & production, combat, camera
- `src/world` — terrain generation, water, crystals, props, fog of war, A* pathfinding
- `src/entities` — units, buildings and their procedural 3D models
- `src/fx` — instanced particle system and effects (explosions, lasers, debris, decals)
- `src/render` — renderer and post-processing (N8AO, bloom, ACES, SMAA)
- `src/ui` — HUD, input, minimap, icon rendering
- `src/ai` — enemy AI

`window.game` is exposed for debugging (e.g. `game.fog.revealAll = true`, `game.simulate(30)`).
