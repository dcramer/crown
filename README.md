# Crown: A War of Kingdoms

A browser real-time strategy game set in a grim medieval world of essences, ley-magic and monsters. It began as a homage to the mid-90s fantasy RTS and is heading toward Red Alert's pace and asymmetry with Supreme Commander's scale. Everything on screen, from the sprites to the terrain, is pixel art drawn in code (with CC0 MiniWorld tiles; see `public/mw/LICENSE.txt`).

```bash
npm install
npm run dev      # play at the printed localhost URL
npm run build    # typecheck + static bundle in dist/ (deployed to Vercel)
npm run ci       # typecheck, build and the headless smoke test
```

## The game

- **One map, the Sundered Vale:** 256×256 tiles split by a river with bridges you can burn and fords you can wade. It has plateaus and cliffs, mountain ridges, marsh and deep woods.
- **Three peoples:** the Lionguard, the Tuskborn and the Thornwild, each with its own units, buildings and relation to day, night and the woods.
- **Economy:** gold flows from mine works raised on gold veins and staffed by workers. Aether flows from ley wells. Villages swear fealty to whoever holds the ground beside them, and send tribute wagons that can be raided.
- **A living map:**
  - monster lairs and their guards hold the richest sites, and drop relics when razed;
  - treasure chests turn up in the wilds;
  - a day–night cycle shrinks sight after dark;
  - ley storms periodically flood the wells with magic.
- **Scale:** armies in the hundreds, group pathing on flow fields, and a war-table strategic map. Zoom out past the widest view, or press Tab.
- **AI** on Easy, Normal and Hard; online 1v1 (in progress, see `docs/MULTIPLAYER.md`); a guided first game; settings and a field manual.

## For contributors

Start with **[AGENTS.md](AGENTS.md)**: commands, test and sim URLs, the determinism rules the netcode relies on, the code map, and how parallel work merges to `main`. Design is in `docs/DESIGN-v2.md`, art direction in `docs/ART-DIRECTION.md`, and lore and naming in `docs/lore/`.
