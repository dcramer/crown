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
- `src/world/many.ts` is the many-sided generator: a map for six or eight with k-fold rotational symmetry (halves, thirds, quarters, eighths) is a `ManySpec`. The spec gives one sector's share in tiles (seats, water, rivers and their crossings, massifs, ridges and passes, plateaus and ramps, marsh, roads, woods and hedgerows, the classic sites, and how far a drawn layout may move them); the generator draws every turned copy of each feature, then copies sector 0's wedge to every other sector. Halves and quarters come out exact, because a quarter turn maps tiles onto tiles; thirds and eighths as near as the grid allows. `order` lists the sectors in seat order so a team's seats run together (`MapInfo.sides`), and `after` is where a map's twist marks its tiles. The Ring keeps its own older code (`realm.ts`), so its replays still replay.
- `src/world/duel.ts` is the two-sided generator's machinery. A 1v1 map is data for it: the divide (a river with its crossings, or a mountain spine with passes), massifs, ridges, lakes, plateaus and ramps, roads, woods, and the zones a layout draws its expansions from. The Vale and the Winterfold are both specs for it.
- **A theme** is a palette transform in `src/pixel/terrainPalette.ts`. `PixelTerrain.put` runs every pixel it writes through the theme, so the painter has no theme branches. Forest is the identity. The war table and minimap read the painted colours.
- **A twist** that is a rule lives in its own module in `src/core/` (like `Wild.ts`), started from Game in a line when the map asks for it.

## The maps today

| Map | Players | Theme | Layout | Twist |
|---|---|---|---|---|
| **The Sundered Vale** (`vale`) | 2 | Forest | A river corner to corner. Three bridges and two fords cross it. Plateau bases, three lanes split by massifs. | Bridges burn and can be rebuilt. The eel takes crowds in the fords. |
| **The Crowned Ring** (`ring`) | 3–8 | Forest | Halls on a ring round a lake, with a ridge and a pass between each pair of neighbours. | None of its own. |
| **The Winterfold** (`winter`) | 2 | Winter | A mountain spine down the crease, crossed by two 12-tile gates. The Hoarmere sits at its heart. | The Hoarmere freezes at nightfall and thaws at full light. |
| **The Drowned March** (`march`) | 2 | Swamp | Islands: a channel down the crease splits round the Moot Isle, each hall inside a moat, two islands a half. | The tide drowns the fords for 50 s in every four minutes; at high water the only way over is bridge to bridge across the isle. |
| **The Cinderwaste** (`waste`) | 2 | Wasteland | An open plain round the Scar, a crater ringed by rock with four breaches and the rich veins inside. | Mirrored pairs of vents smoke, then burst, every 55–90 s. |
| **Hollowcrown** (`crown`) | 2 | Forest | A great hill fills the middle, a cliff all round and four ramps up, the richest veins on top; a low road rings its foot. | A warg pack from each of two mirrored dens runs laps of the low road from 2:30, and comes back 3 minutes after it's wiped out. |
| **The Moot** (`moot`) | 4: 2v2 | Forest | Each side's west and south halls share a back pocket; an open field round the Moot Hill, a ramp toward each hall. | Lightning sets a mirrored pair of woods alight every couple of minutes; the fire creeps and burns them away. |
| **The Long Ice** (`longice`) | 4: 2v2 | Winter | A frozen river down the crease, each side's two halls on terraces, lanes of spruce and outcrops down to the ice. | The river holds anywhere, but a stretch with more than 12 soldiers on it cracks, breaks and refreezes 90 s later. |
| **The Mirefields** (`mire`) | 6: 3v3 | Swamp | Three halls a side (a corner hall between a west and a south hall), a channel down the crease with fords and the Rush Bridge, marsh everywhere else. | Bog lights drift over the marsh in mirrored pairs; whoever walks into one stands lost for 5 s. |
| **The Tithefields** (`tithe`) | 8: 4v4 | Autumn | North against south. Each team's four halls in a row, each with the same kit of sites and straight across from a foe's; a team front with a gate before each hall; harvest fields with hedgerows, rich veins at both ends and on the Tithe Barn hill at the middle. | The Harvest Peace: the Tithe Wall closes the middle for the first seven minutes, then comes down for good. |
| **The Wheelfen** (`wheel`) | 8: 4v4 | Swamp | Two halls to each corner, allies in opposite corners. Four rivers from a mere at the heart quarter the fen, each crossed by a bridge and a ford. | The Wellwrights' Wheel: at each bell it drains one causeway across the mere and floods the other, joining one team's corners at a time. |
| **The Hearthmouth** (`hearth`) | 8: free for all | Volcanic | Eight valleys walled apart like spokes, a back pass between neighbours near the rim, every valley opening through the crater wall onto the rich Hearth floor. | The Spill: until minute 40 the pit raids the strongest at nightfall; after, it hunts the weakest at dusk, nightfall and dawn. |
| **The Sherds** (`sherds`) | 6: 2v2v2, 3v3 or free for all | Wasteland | Three mesas, two halls on each, canyons between them walled down the middle and crossed at a stair, the basin at the heart rich and guarded. | The Slides: from minute five each canyon's stair is shut by rockfall in turn, four minutes each. |

## The two-sided maps, 1v1 to 3v3 (built)

Each is a `DuelSpec` for `duel.ts`. A team map writes one hall's quarter and reflects it across the line from the south-west corner to the middle, so a side's halls are alike; `duel.ts` mirrors the half by a half turn, so every seat is. Warcraft II's four tilesets are the four themes (forest, winter, swamp, wasteland), and its classic layouts each have a map: river crossings (the Vale), chokepoint passes (the Winterfold), islands with fords (the Drowned March), an open plain (the Cinderwaste), high ground (Hollowcrown), and team maps from two to three a side.

- **The Winterfold** (1v1, winter). *A second fold, under the Cold Stair, where the Vale's crease froze shut.*
  - **Layout:** a mountain spine, the Rimewall, down the crease, cut by two gates, with the Hoarmere at its heart.
  - **Twist:** the Hoarmere is open water by day. At nightfall it freezes into a road across the middle, groans at dawn, and goes at full light, hauling anyone on it out a third of their health lighter.
  - **The gates are 12 tiles wide.** At seven, armies jammed in them and two pairings went 6–18 (BALANCE.md).
- **The Drowned March** (1v1, swamp). *Low country the Sunder floods every spring and never quite gives back.*
  - **Layout:** islands. Each hall is inside a moat, with a bridge north and a ford south; two islands a half join by a ford; the Moot Isle at the heart holds the rich veins.
  - **Twist:** the tide (`Shifts` `tide`). At high water the fords drown, and the only way across is bridge to bridge over the isle. The eel lives in every ford.
- **The Cinderwaste** (1v1, wasteland). *A scar the Sundering burnt open.*
  - **Layout:** open ground broken by mesas and outcrops, and the Scar, a crater whose rim has four breaches, the rich veins and lairs inside.
  - **Twist:** vents (`src/core/Vents.ts`). A mirrored pair smokes for 6 s, then bursts for 40% of full health on anyone near.
- **Hollowcrown** (1v1, forest). *A hill with its top hollowed like a crown, and nobody wears it long.*
  - **Layout:** the hill fills the middle, a cliff all round and four ramps up, the richest veins on top; a low road rings its foot.
  - **Twist:** the warg run (`src/core/Wargs.ts`). Two packs from mirrored dens run laps of the low road, fighting whatever they meet.
- **The Moot** (2v2, forest). *Where the Vale's councils met, before they found fighting quicker.*
  - **Layout:** a side's west and south halls share a back pocket vein; an open field round the Moot Hill, a ramp toward each hall.
  - **Twist:** dry woods (`src/core/Wildfire.ts`). Lightning lights a mirrored pair of woods; the fire creeps tree to tree (60 a blaze), and what burns is gone.
- **The Long Ice** (2v2, winter). *The river froze the winter the Rimebound came down, and hasn't quite thawed since.*
  - **Layout:** the river runs the crease, frozen; each side's two halls stand on terraces, with lanes down to the ice between spruce and outcrops.
  - **Twist:** thin ice (`Shifts` `thin`). Each of the eight stretches breaks under more than 12 soldiers, 4 s after it cracks, and refreezes 90 s later.
- **The Mirefields** (3v3, swamp). *Fen the Wellwrights never drained.*
  - **Layout:** a corner hall between a west and a south hall; a channel down the crease, crossed by fords and the Rush Bridge; backwaters, and marsh everywhere else.
  - **Twist:** bog lights (`src/core/Wisps.ts`). Mirrored pairs drift over the marsh; a side's soldiers who walk into one stand lost for 5 s.
- **Checked:**
  - A determinism case for each twist.
  - `tools/mapai.mjs` AI runs: every people expands, sorties and uses the twist's ground.
  - Hall-to-vein walks under 1.43× the straight line across 40 layouts (`tools/maphash.mjs`).
  - 1920 captures (`tools/audit/map.mjs`).
  - Balance rows in BALANCE.md.
- **Not done:**
  - The new terrain looks (ice, swamp, wasteland) are first passes for the terrain session to tune.

## The maps for many players (built)

Four maps for six and eight, each a `ManySpec` for `many.ts`, each a shape the Ring is not, and each with a twist that's ground changing on a clock (`src/core/Shifts.ts`, kinds `truce`, `sluice`, `slide`) or a rule of its own (`src/core/Spill.ts`). All are 256×256, as every map is: the tile count stays the one the budgets were set on.

- **The Tithefields** (4v4, autumn). *The fields the Vale's villages farm for whoever's protecting them this year. Both sides tax the harvest, so both sides wait for it.*
  - **Layout:** north against south, mirrored by a half turn and, within each half, left to right.
    - Each team's four halls stand in a row along its back edge: two pockets and two flanks.
    - Every hall has the same kit about it, turned over for the west halls: home vein and ley stone, a natural vein in front, a field vein, a village and a ley stone past its gate, and one ruin of each kind.
    - The team front runs the map's width, with a gate before each hall and a team road behind.
    - Past the gates are the fields: open ground, hedgerows between the lanes, and rich veins under lairs at the fields' two ends (the flanks' lanes) and on the Tithe Barn hill at the very middle (the pockets').
    - **Why a row.** Each hall stands straight across the fields from a foe's, pocket facing pocket and flank facing flank, so every seat's nearest foe is a different seat. The AI marches on its nearest foe. An arc of halls round the middle, tried first, made both enemy flanks every seat's nearest, and a flank was the first of its team to fall in 12 of 12 games.
    - **Pockets and flanks.** No symmetry of a north-against-south map makes a pocket and a flank alike. `tools/mapcheck.mjs` still flags the roles: a pocket has its neighbours' kits and the hill within 80 tiles and is nearer the middle, and a flank has more room and an easier way out. The games check whether the role decides who falls (docs/BALANCE.md).
  - **Twist: the Harvest Peace.** A rock wall, the Tithe Wall, runs right across the middle for the first seven minutes, so no army on foot can cross it. A minute's warning, then it comes down to rubble for good. Fliers were never party to it. It's the no-rush-for-N-minutes lobby rule, enforced by the map.
  - **Theme: autumn.** Stubble and straw for grass, woods turned rust and oxblood, peatier water.
- **The Wheelfen** (4v4, swamp). *The Wellwrights drained this fen with a wheel. The wheel still turns; nobody remembers how to stop it.*
  - **Layout:** four corners turned a quarter at a time, two halls to a corner. Allies hold opposite corners (seats 1–4 are the south-west and north-east), so every team is split by the fen and its neighbours are the foe. Four rivers run from the mere at the heart to the middle of each edge, each crossed by a bridge near the edge and a ford halfway in (the bridges burn and the eel lives in the fords, as on the Vale). There's marsh along the rivers, a natural vein in each corner shared by its pair, and a rich vein under a lair on each corner's shore of the mere. The rivers run straight, and every site in a corner has a twin across the corner's diagonal (`mirror` in the spec), so a corner's two halls are mirror images of each other, in every drawn layout too.
  - **Twist: the Wellwrights' Wheel.** A pier in the mere carries the wheel, and two causeways cross the mere on the diagonals. From minute five, at each bell (three minutes) the wheel drains one causeway and floods the other. So one team's corners are joined straight through the middle while the other's are cut, then the other way round. Which team goes first is the layout's draw. Anyone on a causeway when it floods is hauled out at the shore, a third of their health lighter.
- **The Hearthmouth** (8, free for all, volcanic). *Where the Deep Hearth's heat leaks up through a crack nobody draws off. It sours, and it spills.*
  - **Layout:** eight valleys like a wheel's spokes, a hall on a shelf at the back of each, walled from its neighbours by long ridges with a back pass near the rim. Every valley opens through a gap in the crater wall onto the Hearth floor, which holds the richest veins (one between every two mouths) and a contested ley stone each. The pit is at the very heart. The Ring keeps its halls on a ring round a lake and its fights between neighbours; this map pulls every fight into the middle.
  - **Twist: the Spill.** The pit spills a brood of trolls and wargs, in two moods by the clock.
    - **Until minute 40**, it spills at each nightfall, a raid on whoever has the most supply in use: it strikes once and goes home. Nobody runs away with an eight-way war.
    - **From minute 40**, it spills at dusk, nightfall and dawn on whoever has the least, and the brood hunts its mark until that side falls, then the next weakest. A pack culls the herd, and the war ends: the free-for-all's vultures, played by the map.
    - Each spill's brood is bigger than the last, with at most 40 abroad. A tie is settled by lot, never by seat.
    - **What was measured** (12 games each):
      - Going for the strongest all game: 65–90 minutes.
      - Going for the weakest from the first night: a median of 56, but it piles onto whoever is already behind.
      - Turning at minutes 30, 25, 20 or 15, with or without the hunt, and with wider passes: a median of 56–59 each time.
      - So when the cull starts doesn't change the length. Eight AIs take a side out about every four to five minutes from minute 25 or so, and that sets it. The turn sits at 40, where it's kindest to a player who's behind.
  - **Theme: volcanic.** Ash for grass, black snags for woods, red cinder roads, basalt, and the pit's water is the Hearth's melt.
- **The Sherds** (6, wasteland). *The world was fired like a pot; here it cracked like one. Three shards of the old crust, and the rubble between.*
  - **Layout:** three-fold. Each shard is a broad mesa with two halls, a ramp to the basin and one toward each canyon. The canyons between the shards are walled down the middle, so neighbours meet at a stair or in the basin, where the rich veins lie under lairs. By default it's two against two against two, a pair to each shard (`sides: 3`). It also plays 3v3 or each for themselves. A shard's two halls are mirror images across its middle line: the pair's natural vein and the basin's rich vein stand on that line, and every other site has a twin.
  - **Twist: the Slides.** From minute five, one of the three stairs is shut by rockfall at a time, four minutes each, with a warning before. Which shards border each other changes as the match goes on, and three teams keep having to pick a new neighbour to fight. Anyone on a stair when it comes down is thrown clear, a third of their health lighter.
- **Seats.** Each map holds exactly its count (8, 8, 8, 6): seats are fair only when every one is filled. The Ring stays the map for any count from three to eight.
- **Whom the AI attacks** (2026-12-01). `Game.pickFoe` sends each AI at its nearest foe's hall, and broke exact ties toward the lower seat. On an evenly spaced ring both neighbours tie, so the low seats were attacked from both sides and the high seats by nobody. On the Hearthmouth, seats 6 and 7 won 8 of 24 games and seats 0 and 2 none. A near tie (within 4 units) now goes to the next seat round the table, so each seat has one attacker; the next 12 games spread their wins 1–2 per seat. It touches every free-for-all and the Ring.
- **The Ring's half turn** (2026-12-01). `realm.ts` turned about 127.5 instead of 128, the map's real centre, as duel.ts did. It also read its woods noise at `x + 40`, and added its road wander in map coordinates rather than each sector's own. At eight sides, 4,516 tiles differed from their half-turn twin; now 9–46 do. Its outer forest now goes by distance from the middle alone, so a hall facing an edge has the same woods behind it as one facing a corner. `tools/mapcheck.mjs` passes the Ring at four, six and eight seats. At three it still flagged gold within 140 tiles and one seat's way out (3 tiles against 5), fixed on 2026-12-03 (below). The land changed, so a Ring replay recorded before this no longer replays.
- **The Winterfold as StarCraft** (2026-12-02), the first map homage (docs/MAP-HOMAGES.md §6). It adds a Watching Stone in each gate of the Rimewall: a side with a unit beside it, and no foe there, sees 14 tiles round it, and the stone wears the holder's colour. It adds a Rockfall beside the Hoarmere on each half: a 4×4 heap of 2,000 health and armour 10 shuts a narrow third way through the Rimewall until someone is ordered to break it. And it makes the richest vein in each half beyond the halls' own a Bright Seam: half again a load from the same gold, and 15 a second to a Company stake. The switches are `winter:-stones`, `winter:-rocks` and `winter:-seams`. The land is cut for the Rockfalls, so a Winterfold replay recorded before this no longer replays.
- **Home villages and a third ley stone** (2026-12-02). The rebuilt Company of Zeroes links stakes home within 24 tiles, and on the Vale, the Winterfold, the Drowned March, Hollowcrown and the Mirefields' corner halls the chain stopped at two sites. Each of those halls now has a home village in every layout, about 20 tiles from its home vein (`DuelSpec.seats[].village`), mirrored like the home ley stone. The Vale and the Cinderwaste, short of the Council's three ley stones within 140 tiles, draw three contested ley stones a half instead of two. The numbers are in docs/MAP-HOMAGES.md §2c. The Crowned Ring at three sides drew its home village about 60 tiles round the ring; there it now stays within 20 tiles of the hall. The sites changed, so a replay of these maps (and of the Ring at three) recorded before this no longer replays.
- **Every map passes mapcheck** (2026-12-03). Two of the old flags were the measure's own: it read a gap's width by counting steps eight ways, which reads a gap at 45° at 1/√2 of its width. So on the Hearthmouth the diagonal valleys looked 3 tiles wide against 5, and on the Ring and the Sherds the turned seats looked narrower too. Gap widths are now straight-line (`clearance` in `src/mapFairness.ts`, `tests/gap-width.test.ts`), and those maps read alike. The rest were real, and the shapes changed. The Ring at three sides had two veins right at a 140-tile walk that one seat reached and another didn't; its halls now stand at 90 from the middle instead of 98. The Sherds' ley stones moved (the basin's nearer the middle, each home one to the canyon side of its hall) and the canyon-side ruin moved up beside the home vein, so every seat has 9 ley stones within 140 and a Company stake chain of 4. The land changed, so a replay of the Ring at three sides or of the Sherds recorded before this no longer replays.
- **Seats and compass directions** (2026-12-03). The March's north-east seat won 57%, and the Vale's on one seed window. The land was exact; rules weren't. The Gnash filled Bitterium and placed works from the north-west, routed soldiers and caught workers ran to "+z of the hall" (behind one hall, in front of the other), and lair packs stood at fixed angles. Each now goes by the map's middle. The March's north-island lair moved from (22, 70) to (20, 86), so any three drawn lairs hold one within the Empire's 130-second relic walk. The matrix's hall check (docs/BALANCE.md) plays each people's mirror on both halls, so a new rule like that shows. The numbers are in docs/BALANCE.md "Seats: rules tied to a compass direction". The packs, the March's lairs and the Gnash fields changed, so a replay of any map recorded before this no longer replays.
- **The March's seat 1, again** (2026-12-07). After the compass fixes the March's seat 1 still won 53%. Its land checks equal per seat (`mapcheck`, every metric the same on both halls, before and after). Three rules weren't the same for both halls:
  - **The Gnash sidebar's spots.** `spotNear` scanned each ring in one fixed order, so a half-turned query landed a tile off its twin and put a Refinery on the wrong side of one hall. It now scans the far half in the half-turned order.
  - **The Pedlar.** One wagon traded on one seat's half or the other's as the draw fell, which on the March alone tipped whole seeds to a hall. It now comes as two wagons on opposite stops, one per half, on every map with a Pedlar (`wagonFor` picks a side's own).
  - **The Gnash haul rate.** A bare ten-second count of Hogvester loads read 8, 38 or 68 as a load fell inside the window, and the AI's second Hand before its Mill turned on it. On seed 100, hall 0 bought the Hand at 161 s, its Mill at 276 s and no Yak by 560 s. The rate now eases over about half a minute, and both halls go Mill 161 / 156 s, Smithy 280 / 249 s, Yak 325 / 327 s.
  - **Measured** (`tools/matrix.mjs --maps march`, every pairing on paired seeds, hall check on, ≤24 games a pairing). Seat 0, main (0bbb32eb) → the fix:

    | Window | Main | Fixed |
    |---|---|---|
    | seed0 100 | 298/624 (47.8%); hall check: hall 0 29/76, the Night Elms mirror 1–9, both flagged | 322/640 (50.3%) |
    | seed0 1000 | 272/595 (45.7%), flagged; the Company mirror 12–4, flagged | 324/622 (52.1%) |
    | Both | 570/1219 (46.8%) | 646/1262 (51.2%) |

    With the fix, no hall flag is left in either window. The peoples on the March, main → the fix: the Empire 73.4 → 68.6%, the Gnash 38.1 → 41.6, the Company 41.6 → 45.7, the Rimeswarm 49.2 → 46.0, the Council 52.8 → 54.5, the Night Elms 46.4 → 46.6.
  - **The other maps.** The two wagons change every map with a Pedlar, so the Vale, the Winterfold, the Cinderwaste and Hollowcrown were measured too. `mapcheck` reads every seat the same on each, before and after. On the matrix, seat 0 on seed0 100, main → the fix: the Vale 172/342 → 185/332, the Winterfold 162/327 → 184/334, the Cinderwaste 148/338 (flagged) → 171/345, Hollowcrown 155/312 → 153/315. The Vale and the Winterfold had leaned past 55%, so they were run again with the getters gone (4a0be152): the Vale 182/342 on seed0 100 and 159/331 on seed0 1000 (50.7% over both), the Winterfold 166/332 on seed0 1000. No hall flag is left on any of them. Seat shares held.
  - **The Empire's March edge is a balance lever, not a seat.** It wins about 88% of the games in which it lays its Wonder, and on the March it lays one in 70% of games against 53% on the Vale. The March is long (a 308-second walk to the foe against 256 on the Vale, three chokes against 1.8) and first contact comes at 8.0 minutes against 6.3. With the tide off, the Empire's share drops from 67% to 60% (+7 [−2, 17]). That's for whoever balances the peoples (docs/BALANCE.md).
  - The spots, the trade and the AI's build changed, so a replay recorded before this no longer replays where any of them took part.
- **The home vein a walk from the hall** (2026-12-07). The user: "the gold mine should probably be a little farther from base?" A hall's own vein stood 6 tiles' walk from it on the 1v1 maps (`vein1` in mapcheck, ring to ring), 4–7 on the Ring and 6–7 on the Tithefields. It now stands about 10 on every map that was under 9:
  - **The 1v1s** (the Vale, the Winterfold, the March, the Cinderwaste, Hollowcrown) share one seat: the vein moves from [37, 202] to [37, 198], straight on from the hall, still on its plateau or in its clearing and clear of the March's road. 6 → 10.
  - **The Ring:** 15 tiles round the ring from the hall at any radius (it was 0.11 of a turn), with a clearing of 6 of its own, so every turned seat's Bitterium has the same room. 4–7 → 9.5–11.
  - **The Moot:** its hall's plateau has no room north, so the vein stands east of the hall at [33, 137] (and its reflection). The old vein's clearing kept the top of the hall's north ramp free of trees, so a field now does. 8 → 10, and the narrowest way out widens from 3.5 to 4.7.
  - **The Tithefields:** each kit's vein at (12, 11) instead of (9, 8). 5.7–6.7 → 9.9–10.9.
  - The Long Ice (8), the Mirefields (8–10), the Wheelfen (12), the Hearthmouth (13) and the Sherds (9–11) were already a walk and stay. The Long Ice's plateau has no room for a farther vein that is still behind its cliff.
  - **Fair:** `tools/mapcheck.mjs` on every map, every seat count, layouts 100–109: no systematic flags, before or after. The Gnash's `bloomRoom` on the 1v1s went from 106 to 97 (112 → 105 on the Cinderwaste), equal per seat and well over its floor of 60.
  - **What it costs:** almost nothing. A works stands on its vein from the start and its crew pays from inside, so the walk is the crew's first one and nobody's trips. Gold a minute per worker over the real minute before minutes 3 and 6, AI mirrors on Normal, 12 seeds a people on each of the eight moved maps, pooled: −1.4% to +2.1% at minute 3 and −0.5% to +1.0% at minute 6, by people. The Gnash alone moved past their error at minute 3 on the team maps (the Ring −17%, the Moot −19%, the Tithefields +14%), with none clearly apart by minute 6: their first Refinery stood halfway to the vein, and the Gnash session's own haul change moves it. The first soldier (24 games a pairing on the Vale) comes 1–5 game seconds later, and the idle report reads the same: idle workers 0.01–0.38 before and after.
  - The land changed, so a replay of these maps recorded before this no longer replays.
- **Checked (2026-12-01):**
  - **Fair by symmetry.** The Tithefields and the Wheelfen are exact (a half and a quarter turn map tiles onto tiles). On the others, walks agree to the grid's limit. On the Hearthmouth, both neighbours of a hall are the same walk away (151 or 145 tiles), and the opposite hall is 199–206. On the Sherds, every hall is 102–110 tiles from the basin. Trees block in these walks; twist ground counts as open.
  - **Determinism.** Each map's twist is staged under a fight in `/?determinism` (`src/determinismLarge.ts`), every seat filled, watched as the first side and the last.
  - **Seat fairness:** `node tools/mapcheck.mjs --map <id> --teams …`, the static check. See docs/BALANCE.md for what it still flags and why.
  - **The AI.**
    - Runs: `node tools/manyai.mjs --map <id>` puts every side on an AI in a browser and reports idle and stuck units; `node tools/teamsim.mjs --map <id>` plays seed sets in Node for wins, who falls first and game lengths.
    - Health: there were no page errors, and idle workers and soldiers, and movers stuck for 20 s, were in the Crowned Ring's range on the same harness.
    - Game lengths: the team maps end in 23–39 minutes, the Sherds in 39.5–58.5, and an eight-way free-for-all on the Hearthmouth in 43.5–78 (median 56).
  - **Budgets.** `node tools/perf-maps.mjs` on a production build, the real GPU, about 500–600 soldiers from every side brought together in the middle. The new maps sit with the Ring and the Vale on the same harness:

    | Map | Units | fps | Sim step, mean / p95 | Fog update | Flow-field build, p95 | Startup | Terrain painted |
    |---|---|---|---|---|---|---|---|
    | Vale (2) | 679 | 39 | 5.3 / 9.3 ms | 0.06 ms | 17 ms | 9.9 s | 24 s |
    | Ring (8) | 621 | 49 | 7.8 / 15.7 ms | 0.17 ms | 28 ms | 7.4 s | 21 s |
    | Tithefields | 549 | 41 | 7.3 / 15.8 ms | 0.16 ms | 31 ms | 7.7 s | 23 s |
    | Wheelfen | 583 | 53 | 6.6 / 12.5 ms | 0.19 ms | 32 ms | 7.3 s | 22 s |
    | Hearthmouth | 519 | 47 | 6.5 / 11.8 ms | 0.16 ms | 23 ms | 7.4 s | 22 s |
    | Sherds (6) | 499 | 45 | 6.6 / 13.0 ms | 0.24 ms | 49 ms | 7.4 s | 22 s |

    - **Frame rate and startup.** This harness (headless Chromium on a machine shared with other sessions' runs) misses the 60 fps and 3 s budgets on the Vale too, so read those columns map against map.
    - **Sim step.** With eight AIs thinking, the Ring and the new maps all run 6.5–8 ms a step at 500–620 units. That's over the 4 ms-at-400 budget, and the Ring is too. It's the cost of eight AIs, not of any one map, and an open item for whoever owns the AI and the hot paths.
    - **The twists.** They add no per-frame work: they tick once a second, and land connectivity is recomputed only when a wall, a stair or a causeway changes.

## Map homages

Each map leaning toward one classic RTS, or a medley, and a palette of neutral map features that parody them: `docs/MAP-HOMAGES.md`, approved by the user on 2026-12-01. Built so far, each behind its own feature id:
- the Winterfold as StarCraft (`winter:-stones`, `-rocks`, `-seams`): Watching Stones, Rockfalls and Bright Seams;
- the Cinderwaste's tech buildings (`waste:-tech`): its Pumphouses stand as Tar Derricks, paying gold, and its Mending Houses as Field Infirmaries.
- the Cinderwaste's strongboxes (`waste:-crates`): twice as often, up to eight at once.
- the Moot's Relic Shrines (`moot:-shrines`): two relics on the hill, held for sight or lifted by an Empire Monk.
- the Vale's Mending Springs (`vale:-spring`): a basin on each hill that mends anyone beside it.
- the Sherds' Watching Stones (`sherds:-stones`): a pair on each shard's rim, by the basin ramp.
- the Hearthmouth's Bright Seams (`hearth:-seams`): the Hearth floor's eight veins.
- the Mirefields' Mending Springs and Still Pools (`mire:-spring`, `mire:-pool`): one of each by each Rush Bridge.
- the Moot's Boar Wallows (`moot:-boars`): two boars in a mud pit in each side's half of the field, 150 gold each.
- the Moot's Stray Flocks (`moot:-flocks`): three sheep before each hall, claimed by the first side to reach them, walked home for 100 gold each.
- The Cinderwaste's Wild Bitterium (`waste:-bitterium`): a field on each half of the Scar, nobody's, stinging infantry, stripped only by Hogvesters.
- The Tithefields' Muster Stones (`tithe:-muster`): three stones on the Tithe Wall's line; once the harvest is in, the side holding fewer bleeds Resolve, and at none is beaten.
- The Wheelfen's Wild Bitterium (`wheel:-bitterium`): a field toward each hall's ford in every corner's fen.
- Hollowcrown's Hireling Posts (`crown:-posts`): a troll and two wargs for 500 gold at the foot of each hill ramp, once every 150 seconds a side.
- Hollowcrown's den grades (`crown:-dens`): Quiet, Restless and Hungry Dens, by how far out they lie, each with its own brood and spoils.
- the Vale's Fold Doors (`vale:-doors`): two arches, each stepping out of the other, for anyone who stands still at one for 3 seconds.
- the Drowned March's Black Seeps (`march:-seeps`): ley sites in the water at the bank, raised from the shore.
- the Moot's Market Road (`moot:-market`): a Tribute Cart between a side's two field villages while one alliance holds both.
- the Mirefields' Stray Flocks (`mire:-flocks`): the same, in the reeds before each of the six halls.
- the Long Ice's Shallow Seams (`longice:-shallow`): a row of three small veins on each side's line to the middle.
- the Long Ice's Old Battlefield (`longice:-wrecks`): wrecks along each bank, stripped of their gold by workers standing beside them.
- the Wheelfen's Tar Derrick (`wheel:-tech`): on the Wheel's pier, reached over whichever causeway is drained.
- the Crowned Ring's Relic Shrines (`ring:-shrines`): one by the lake shore in each sector.
- the Crowned Ring's Wayside Altars (`ring:-altars`): one between each pair of neighbours. A minute held earns a side one Favour for the game: Far Sight, Mending or Thunder.

The rest are built in the order MAP-HOMAGES.md gives, cheapest first.

## Later

- **Themes for the Ring:** the Ring could take any theme by seed, so a free-for-all isn't always green.
- **Themed variants:** a theme is independent of layout, so the Vale in winter is one line in `maps.ts` once it's worth offering.

## Checks for a new map

- `node tools/maphash.mjs`: every map's land hash for a few layouts. A refactor leaves the old hashes alone; a new map shows it's seeded.
- `node tools/determinism.mjs`: the determinism check plays a case on every map (`map=` in `/?determinism`).
- For a map for many players: `node tools/manyai.mjs --map <id>` (every seat an AI; idle, stuck and who fell when), and `node tools/perf-maps.mjs` for the budgets against the Vale and the Ring.
- For a two-sided map: `node tools/mapai.mjs --map <id>` (AI-vs-AI: works, army, sorties, use of the twist's ground), and the `veins=` column of `tools/maphash.mjs` (worst hall-to-vein walk).
- `node tools/balance.mjs --map <id>` for a few pairings, or `--seats a,b,c,d` for a team map. Per-map flags go in `docs/BALANCE.md`.
- An overview capture at 1920 (`tools/audit/`), and an AI-vs-AI spectate run to watch the AIs path, expand and attack.
