# Maps

What each map is, how a map is built, and what comes next. The maps session owns this file and `src/world/` generation. The terrain-light session owns `PixelTerrain` and the palettes, including each theme's look.

## The rules every map keeps

- **Seeded.** The land comes from `TERRAIN_SEED` and is tuned by hand. The expansions (veins, villages, ley stones, lairs, ruins) come from the match's `layout`, and 0 is each map's classic layout. Every machine and every preview of a match draws the same map from its options.
- **Fair by symmetry.**
  - A 1v1 map is 180° rotationally symmetric, and every placement is mirrored.
  - A team map is symmetric between the teams: each seat has a twin on the other team.
  - The Ring is n-fold.
  - Noise is read symmetrically (`sym`), so roughened edges stay fair too.
- **Every people's AI plays it.** No map rule the AIs can't read. The AIs find their way by `map.starts`, `map.mines`, `landReachable` and the flow fields, never by coordinates. A map twist that changes passability bumps `map.version`, as a burning bridge does.
- **Within the budgets** in AGENTS.md: 256×256 tiles, no new per-frame work in the hot paths, and terrain edits repainted in queued chunks instead of all at once.
- **Words from `docs/lore/`.** Names are places in or near the Vale, in the house voice. Gags follow `docs/PARODY.md`: mock the map trope, never name the map it comes from.

## How a map is built

- `src/world/maps.ts` lists the maps: id, name, blurb, the players each holds, its terrain theme, and its generator.
  - A match plays `GameOptions.map`, or, when that's absent, the first map that holds its player count.
  - The War Council's map cycler, the online room, replays and the sim all carry the id.
- `src/world/duel.ts` is the two-sided generator's machinery. A 1v1 map is data for it: the divide (a river with its crossings, or a mountain spine with passes), massifs, ridges, lakes, plateaus and ramps, roads, woods, and the zones a layout draws its expansions from. The Vale and the Winterfold are both specs for it.
- **A theme** is a palette transform in `src/pixel/terrainPalette.ts`. `PixelTerrain.put` runs every pixel it writes through the theme, so the painter has no theme branches. Forest is the identity. The war table and minimap read the painted colours.
- **A twist** that is a rule lives in its own module in `src/core/` (like `Wild.ts`), started from Game in a line when the map asks for it.

## The maps today

| Map | Players | Theme | Layout | Twist |
|---|---|---|---|---|
| **The Sundered Vale** (`vale`) | 2 | Forest | A river corner to corner. Three bridges and two fords cross it. Plateau bases, three lanes split by massifs. | Bridges burn and can be rebuilt. The eel takes crowds in the fords. |
| **The Crowned Ring** (`ring`) | 3–8 | Forest | Halls on a ring round a lake, with a ridge and a pass between each pair of neighbours. | None of its own. |
| **The Winterfold** (`winter`) | 2 | Winter | A mountain spine down the crease, crossed by two narrow gates and a long way round at each end. The Hoarmere sits at its heart. | The Hoarmere freezes at nightfall and thaws at full light. |

## Proposed, in order

Warcraft II's four tilesets become four themes: forest (the Vale), winter, swamp and wasteland. Its classic layouts each get a map: river crossings (the Vale), chokepoint passes, an open plain for two against two, and islands with fords.

### 1. The Winterfold: 1v1, winter, chokepoint passes (built)

*A second fold, under the Cold Stair, where the Vale's crease froze shut. Same Rules, colder.*

- **Layout:**
  - Bases on plateaus in opposite corners, as on the Vale.
  - The crease is a mountain spine, the Rimewall, cut by two narrow gates, plus a long way round past each far corner.
  - Each half has a north and a south lane under its own ridge.
- **Twist: the Hoarmere.** A lake fills the spine's heart.
  - By day it is open water, and the only ways across are the gates.
  - At nightfall it freezes: a broad, direct road across the middle for the three and a half minutes the dark lasts. That is when the Tuskborn and the Thornwild want to strike anyway.
  - At dawn a notice warns that the ice groans. At full light it goes: anyone still on it is hauled out at the nearest shore, a third of their health lighter.
- **Theme:** snow for grass, dark spruce with snow on the crowns, frozen umber roads, slate water, and pale ice with cracks.
- **Checked (2026-12-01):**
  - The walk between the halls is 336 tiles by day and 275 by night, 18% shorter over the ice.
  - In headless AI-vs-AI runs (Lionguard–Tuskborn, Thornwild–Rimebound, Wellwrought–Free Companies, 24 minutes each), every AI takes 4 to 7 veins, crosses into the other half by minute 8–12, and marches over the ice in each night.
  - The south-west seat won 42% of the balance games, inside the noise.
  - Balance flags are in `docs/BALANCE.md`.
- **Not done:** the online room plays the map the home screen chose, but the host can't change it inside the room.

### 2. The Moot: 2v2, forest, open central plain

*Where the Vale's councils met, before they found fighting quicker.*

- **Layout:**
  - Four seats, two to a side, each pair sharing a back plateau.
  - The two sides are mirrored, so each seat's twin is the seat across the plain.
  - An open plain in the middle: few woods, the Pedlar's villages round its rim, the ruins on it.
- **Twist: the Moot Hill.** A single high hill at the plain's centre, with one ramp facing each side. Whoever holds it sees the whole plain from high ground, which the sight rules already give. It holds a rich vein under a strong lair.
- Needs: four starts with alliances 0/0/1/1 by default, and the War Council to offer the map at four players.

### 3. The Drowned March: 1v1, swamp, islands with fords

*Low country the Sunder floods every spring and never quite gives back.*

- **Layout:**
  - Bases on two large islands.
  - Smaller islands between, each holding a vein or a site, linked by fords and a few bridges.
  - Marsh everywhere the water isn't.
- **Twist:** the eel lives in every ford, not just the Vale's two. Crossings stay fords, so moving an army means moving it in small groups.
- **Theme:** brown-green water, sallow moss for grass, black willows and dead trees, reeds.

### Later

- **The Cinderwaste** (wasteland theme): a scar the Sundering burnt open, red earth and ash, with an open centre around a crater. A twist with ash vents that burn the ground is to be designed.
- **Themes for the Ring:** the Ring could take any theme by seed, so a free-for-all isn't always green.
- **Themed variants:** a theme is independent of layout, so the Vale in winter is one line in `maps.ts` once it's worth offering.

## Checks for a new map

- `node tools/maphash.mjs`: every map's land hash for a few layouts. A refactor leaves the old hashes alone; a new map shows it's seeded.
- `node tools/determinism.mjs`: the determinism check plays a case on every map (`map=` in `/?determinism`).
- `node tools/balance.mjs --map <id>` for a few pairings. Per-map flags go in `docs/BALANCE.md`.
- An overview capture at 1920 (`tools/audit/`), and an AI-vs-AI spectate run to watch the AIs path, expand and attack.
