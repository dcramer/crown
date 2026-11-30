# Crown: A War of Kingdoms

A browser RTS homage to the classic fantasy strategy games of the mid-90s, built with Three.js, TypeScript and Vite. The world is hand-drawn pixel art (in the style of the CC0 MiniWorld pack, credited in `public/mw/LICENSE.txt`).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production bundle in dist/ (deploys as a static site, e.g. Vercel)
```

A homage to the classic fantasy RTS of the mid-90s: two factions (more can be added), one 1v1 map, and the full classic rule set.

- **Factions:** *The Lionguard* (Serf, Halberdier, Longbowman/Warden, Knight/Paladin, Mangonel, Magus, Skyhawk Rider, Powder Sapper, Ornithopter, and ships: Oil Barge, Cutter, Cog, Galleon, Nautilus) against *The Tuskborn* (Drudge, Marauder, Spearhurler/Trapper, Tusk Rider/Bloodsworn Rider, Skullflinger, Hexer, Ember Drake, Blastkin, Skull Balloon, and ships: Oil Hauler, Longship, War Raft, Dreadhulk, Snapjaw Turtle).
- **Economy:** gold mines that run dry, trees that are chopped down one by one, offshore oil seeps worked by platforms and barges, and food from farms.
- **Building:** workers construct, repair, and can cancel for a 75% refund. Town Hall upgrades to Keep, then Castle. Watchtowers upgrade to guard or cannon towers. Walls link to their neighbours (Shift-click lays a line). Shipyards, refineries (+25% oil) and foundries (ship upgrades, heavy warships) sit on the coast. The workshop builds scouts and sappers, and the chapel turns cavalry into spellcasting riders.
- **Tech:** weapon and armor upgrades, ranged upgrades with Warden/Trapper training, siege and ship upgrades, and spell research.
- **Spells:** Fireball, Blizzard and Polymorph (Magus). Hex Bolt, Bloodrage and Plague Swarm (Hexer). Holy Light (Paladin) and Rune Trap (Bloodsworn Rider).
- **Special units:** sappers detonate powder kegs for heavy splash damage, submarines stay hidden unless an enemy scout or tower is nearby, and scouts are fast unarmed fliers.
- **Orders:** move, stop, attack, attack-move, patrol, stand ground, attack ground, harvest, return goods, repair, build, board and unload transports, and rally points.
- **Combat:** classic armor and piercing damage, units that hit ground or air, splash damage, siege minimum range, burning buildings, corpses and rubble.
- **The rest:** fog of war (shroud plus explored fog), minimap, groups of up to 9, control groups, game speed, a pause menu and an end-of-match tally.
- **AI:** builds through the tech tiers, expands when its mine runs low, runs a small navy, researches and sends escalating attack waves. Easy, Normal and Hard. The main menu shows a live AI-vs-AI battle, and "Watch the AI Battle" lets you spectate one.

See [`docs/ART.md`](docs/ART.md) for real-GPU captures, performance numbers and an audio sample.

## Balance sim

Open `/?sim=20` (dev server or deployed) to run 20 AI-vs-AI games back to back without drawing. Sides alternate each game, so map position is balanced out. The page reports win rates per faction, average game length, per-side averages (units trained and lost, kills, buildings, resources) and the units each faction trained per game. Options: `d=easy|normal|hard`, `vs=easy|normal|hard` to pit a second difficulty against the first (the report then adds wins by difficulty), and `max=<minutes>` per game (default 60). The raw results are on `window.simResults` (and logged as JSON when the run finishes) for scripting.

Direct links: `/?play=1&f=crown&d=normal` (`f=horn` to swap sides, `d=easy|hard`), `/?gallery=pixel` for the model gallery.

Code lives in `src`: `core/` (game loop, data, player, combat, camera), `world/` (map generation, terrain, water, forest, decor, fog, pathfinding), `entities/` (units, buildings, procedural models), `ui/` (console HUD, input, icons, gallery), `ai/`, `audio/`, `fx/`.
