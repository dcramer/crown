# Two browser RTS games

This repo holds two games built with Three.js, TypeScript and Vite. Everything is procedural (terrain, models, textures, icons, sound and music), so there are no asset files.

```bash
npm install
npm run dev        # Shardfall at /, Warbanner at /warbanner/
npm run build      # typecheck + production bundle in dist/
```

---

# Warbanner: Crown & Horn

A homage to the classic fantasy RTS of the mid-90s: two mirrored factions, one 1v1 map, and the full classic rule set.

- **Factions:** the *Kingdom of Valmire* (Serf, Halberdier, Longbowman/Warden, Knight/Paladin, Mangonel, Magus, Skyhawk Rider, Powder Sapper, Ornithopter, and ships: Oil Barge, Cutter, Cog, Galleon, Nautilus) against the *Grimhorn Warbands* (Drudge, Marauder, Spearhurler/Trapper, Tusk Rider/Bloodsworn Rider, Skullflinger, Hexer, Ember Drake, Blastkin, Skull Balloon, and ships: Oil Hauler, Longship, War Raft, Dreadhulk, Snapjaw Turtle).
- **Economy:** gold mines that run dry, trees that are chopped down one by one, offshore oil seeps worked by platforms and barges, and food from farms.
- **Building:** workers construct, repair, and can cancel for a 75% refund. Town Hall upgrades to Keep, then Castle. Watchtowers upgrade to guard or cannon towers. Walls link to their neighbours (Shift-click lays a line). Shipyards, refineries (+25% oil) and foundries (ship upgrades, heavy warships) sit on the coast. The workshop builds scouts and sappers, and the chapel turns cavalry into spellcasting riders.
- **Tech:** weapon and armor upgrades, ranged upgrades with Warden/Trapper training, siege and ship upgrades, and spell research.
- **Spells:** Fireball, Blizzard and Polymorph (Magus). Hex Bolt, Bloodrage and Plague Swarm (Hexer). Holy Light (Paladin) and Rune Trap (Bloodsworn Rider).
- **Special units:** sappers detonate powder kegs for heavy splash damage, submarines stay hidden unless an enemy scout or tower is nearby, and scouts are fast unarmed fliers.
- **Orders:** move, stop, attack, attack-move, patrol, stand ground, attack ground, harvest, return goods, repair, build, board and unload transports, and rally points.
- **Combat:** classic armor and piercing damage, units that hit ground or air, splash damage, siege minimum range, burning buildings, corpses and rubble.
- **The rest:** fog of war (shroud plus explored fog), minimap, groups of up to 9, control groups, game speed, a pause menu and an end-of-match tally.
- **AI:** builds through the tech tiers, expands when its mine runs low, runs a small navy, researches and sends escalating attack waves. Easy, Normal and Hard. The main menu shows a live AI-vs-AI battle, and "Watch the AI Battle" lets you spectate one.

See [`warbanner/docs/ART.md`](warbanner/docs/ART.md) for real-GPU captures, performance numbers and an audio sample.

Direct links: `/warbanner/?play=1&f=crown&d=normal` (`f=horn` to swap sides, `d=easy|hard`), `/warbanner/?gallery=units` or `?gallery=buildings` for the model gallery.

Code lives in `warbanner/src`: `core/` (game loop, data, player, combat, camera), `world/` (map generation, terrain, water, forest, decor, fog, pathfinding), `entities/` (units, buildings, procedural models), `ui/` (console HUD, input, icons, gallery), `ai/`, `audio/`, `fx/`.

---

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
