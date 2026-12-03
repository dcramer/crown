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

**The Cinderwaste's grey speckle** in the director's `d-cinderwaste` sheet is not the terrain painter. With the gravel recoloured pure red as a test, no red appeared on that screen. The painter's stamp pixels on the Waste match the build before round 8 (14,012 in a 40×40-tile block). The speckle lies round the Rimeswarm's works, so it is most likely their frost overlay (`src/render/RimeOverlay.ts`).

All of it is view only. `node tools/mapcheck.mjs` gives the same output as main, apart from the build hash and timings. Nothing here is a sim tile, so pathing is unchanged.

## Costs

See `r8/terrain/README.md` "Costs": both rounds were measured together, against main's build. Placing the meadow scatter and paths is one pass over the map at construction. The flowers add one noise read per open sward pixel, and only on the cells that roll a flower.

## Still open

- Bushes in the meadow are still dark, though there are far fewer of them.
- The Rimeswarm's frost speckle on the Waste (above) belongs to that overlay's owner.
- There is no shrine yet. A cairn stands in for one.
