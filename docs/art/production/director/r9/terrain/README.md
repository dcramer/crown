# R9 terrain: the peat cuttings and the opening fields

Before (left) is main at 96738f5. That commit includes the 4× opening and the hall placed mid-field. After is on the right. Seed 77, captured on the dev box's GPU. The sheets are quantised to 256 colours.

| Item | Sheets | What changed | Verdict |
|---|---|---|---|
| A. Peat cuttings | `A-peat-march` (4× day and night, 3× day and night, 1× day and night), `A-wild-base-march` (the Night Elms' opening on the Drowned March, 4× and 3×, day and night) | **Shape.** Each cutting is shorter (16–34 px) and no longer a ruler-straight box. It tilts and bends along its length, each row's ends are ragged, and the turf edge is bitten back where a turf was taken whole. **Bank.** Under a fibrous brown edge, with the moss hanging over it in places, the far wall steps down twice to brown water. The wet face is a dark brown, not black. **Beside it.** Cut turves dry in one or two small ricks (three courses, then two, lit on top), and now and then a spade stands at the other end. **Placement.** None lies within about 20 tiles across or 18 tiles down of a start. Each cutting, with its ricks and spade, stays inside its own 64×24 cell, so nothing is clipped. | They read as dug turf with ricks at 4× and 3× by day. At night the bank stays brown, never a black slab. Beside the Night Elms' base the coffin-like rows are gone. At 1× they are short brown marks. |
| B. Open fields at the opening | `B-opening-vale` (Crown), `B-opening-mire` (Company). Rows: a 4× window, a 3× window, the whole 4× screen by day and by night. | **Paths.** Worn footpaths come from map data alone (`wearTracks`): from each hall to the mines within 22 tiles, and from each hall about 34 tiles toward the middle. They bend off the straight line and wear only sward. **Props.** In open meadow on the green maps, each 4-tile cell gets one to three low things side by side (`meadow`): a stone, a stump, a log by a wood, a bush, or now and then a cairn well away from the halls. None is within 5 tiles of a hall. Each lies on its own tile, so a building or a path raised there later clears it. The existing per-tile scatter of meadow boulders and bushes is about three times denser in open meadow. **Flowers.** Wildflowers grow in loose patches in the grain: a pale head on a shaded stalk, muted yellow, white and lilac, and bog cotton on the fen. | Sent back. The paths and flowers were right. The scatter littered every field: near-black stones every 60–100 px, as dark as a fallen body, busier than the armies. See B2 below. |

## B2: the meadow in drifts (second pass)

Before (left) is main at a018a23, with B's first scatter. After is on the right. The director's scenes are `director.mjs --f crown --e horn --map vale --select` and `--f horn --e well --map moot`, with seed 7. The openings and the Waste use seed 77.

| Sheets | What changed | Verdict |
|---|---|---|
| `B2-vale-director`, `B2-moot-director` (3× whole screen, a 3× window at full size, 3× at night, 1×), `B2-opening-vale`, `B2-opening-mire` (4× whole screen by day and at night, 3×), `B2-waste-mid` (3× window, 3× at night, 1×) | **Value.** Stones lying in grass use field stones (`fieldStones`): the boulder stamps lifted toward the sward's middle values (×0.8 + 40), each still lit on top. The near-black underside is gone. Boulders on rock keep their own stamps. **Placement.** The meadow's things now lie in drifts of two to four, each with a reason to be there. Stones gather at the foot of a cliff, an outcrop or a level step. Stumps, a log and bushes gather at a wood's edge or round a lone tree. A stone, a bush or a rare cairn sits on a track's verge. One cell in 12×12 tiles tries for a drift (60% of them), and only where it finds an anchor. Within 0.18 of the map's width from the middle, three drifts in four are dropped, so the open ground where armies meet stays calm. **Density.** The per-tile scatter of meadow boulders and bushes goes back to main's rate before round 9; that tripling was also what added stones on the Cinderwaste. **Waste gravel.** Its stones are a step lighter (the crust's mid tones, not its darks), and gravel flats hold about 30% fewer. | At 3× most screens show a couple of small groups by a wood or a track, some show none, and the mid-field is calm. Units are again the darkest, busiest marks. At night nothing on the grass reads as a body. The hall–mine paths, the flowers and the rare cairn stay. |

Reviewed: the stones were calm, but the opening was now an even emptier flat field. See B3.

## B3: an opening busy with things (third pass)

Before (left) is main at dff2699, which includes B2 and the opening camera from 96738f5. After is on the right. These are the openings `open.mjs` shoots: the Vale as Crown, the Mirefields as Company, the Drowned March as the Night Elms, at seed 77, with the workers walking out to the mine. Rows: 4× whole screen, 4× at night, a 4× window at full size, 3× whole screen, and 1× (the explored ground only, as the player sees it).

**The frame.** Each start's dressing is laid out in its own frame (`seatFrames`): the hall's centre, turned to face the map's middle. A seat and its mirror (point-symmetric duels, the ring maps) get the same opening. Where the map itself differs between seats, so do the anchors. The Vale's surroundings agree 77% tile for tile between its two seats; the March's agree 86%. The count of dressing per seat matches: on the Vale, 406 and 408 stamps. All of it is view only, and `mapcheck` is unchanged.

| What | How |
|---|---|
| Footpaths | From the hall to its mines, and toward the middle, as before. New: a fainter one (wear 0.42) from the hall to the nearest wood 7–16 tiles out. It is drawn as trampled, drier sward with earth scuffs, with soft edges. Each path's bend is seeded by its end's place in the start's frame, so mirrored seats bend alike. |
| Clumps | Each 3-tile cell within 24 tiles of the hall (from 5 tiles out) tries three places. The first with a reason (a verge, a wood's edge, a rock or cliff), or else an open spot about half the time, gets a clump of 3–8 things: grass tufts, tufts in flower (bog cotton on the fen) and lifted low shrubs. Shrubs stand only from 8 tiles out. Clumps thin toward the edge of the opening. |
| By the woods | Up to five logs or stumps per start, where a tile has grass toward the hall and trees 1.5 tiles behind, 9–24 tiles out. |
| By the roads | Where a path from the hall first meets a road, 8 or more tiles out: a waymark stone, a cairn, or a short broken fence. The March has 3 and the Mirefields 6; the Vale's paths meet no road. |
| Tonal patches | Within 28 tiles of each start, patches 4–12 tiles across with a half-tone edge, in the start's frame: darker clover, drier straw and a damp hollow. Each is a step in value as well as hue, so it survives the fen's tone. They fade out from 18 to 28 tiles, so the middle stays calmer than the bases. |

Nothing raised lies within 8 tiles of the hall, the ground its first buildings take. A building or a path raised later clears whatever lies on its tiles. Every stamp is low and in the sward's own values, and units walk through all of it.

**Undifferentiated grass** (`plain.py`). The screen is cut into 16×16-pixel cells, leaving out the HUD, the top bar and fog-black cells. Plain grass is defined from the before shot: the median luma and the median luma deviation of its green cells. A cell is undifferentiated when it is green, its mean is within 6 of that median, and its deviation is at most 1.25× the median. The same reference is used for both shots.

| Opening | 4× before → after | 3× before → after |
|---|---|---|
| Vale | 15.0% → 11.5% | 13.4% → 10.7% |
| Mirefields | 28.8% → 25.7% | 32.1% → 27.0% |
| Drowned March | 36.5% → 27.9% | 34.8% → 26.5% |

The Vale's sward is already grainy, so few of its cells count as plain even before; the patches move it most. The fen's moss tone flattens hue, so the March and the Mirefields gain mostly from the clumps and the damp hollows.

**Costs** (main's build vs this, loaded box, load 45):

- Startup, title usable, median of 3: cold 3732 vs 3711 ms, warm 3053 vs 3223 ms. That is inside the run-to-run swing of 2.5–3.7 s.
- Whole-map repaint, median of 4:
  - Vale: 12.6 vs 13.4 s, noise reads 222M vs 223M;
  - March: 12.7 vs 12.9 s;
  - Mirefields: 13.3 vs 13.3 s.
- Night perf: 56.0 vs 58.8 fps, 11.4 vs 9.7 ms main-thread work, 47 vs 48 draws.

**The Cinderwaste's grey speckle** in the director's `d-cinderwaste` sheet is not the terrain painter. With the gravel recoloured pure red as a test, no red appeared on that screen. The painter's stamp pixels on the Waste match the build before round 8 (14,012 in a 40×40-tile block). The speckle lies round the Rimeswarm's works, so it is most likely their frost overlay (`src/render/RimeOverlay.ts`).

All of it is view only. `node tools/mapcheck.mjs` gives the same output as main, apart from the build hash and timings. Nothing here is a sim tile, so pathing is unchanged.

## Costs

See `r8/terrain/README.md` "Costs": both rounds were measured together, against main's build. Placing the meadow scatter and paths is one pass over the map at construction. The flowers add one noise read per open sward pixel, and only on the cells that roll a flower.

## Still open

- Bushes in the meadow (outside the openings) are still dark, though there are far fewer of them.
- The fen's openings gain less than the Vale's: its tone flattens the patches. A fen-specific patch (sedge, standing water) would read better.
- No shrine yet: a cairn or waymark stands in for one.
- The Rimeswarm's frost speckle on the Waste (above) belongs to that overlay's owner.
