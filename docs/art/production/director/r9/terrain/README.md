# R9 terrain: the peat cuttings and the opening fields

Before (left) is main at 96738f5. That commit includes the 4× opening and the hall placed mid-field. After is on the right. Seed 77, captured on the dev box's GPU. The sheets are quantised to 256 colours.

| Item | Sheets | What changed | Verdict |
|---|---|---|---|
| A. Peat cuttings | `A-peat-march` (4× day and night, 3× day and night, 1× day and night), `A-wild-base-march` (the Night Elms' opening on the Drowned March, 4× and 3×, day and night) | **Shape.** Each cutting is shorter (16–34 px) and no longer a ruler-straight box. It tilts and bends along its length, each row's ends are ragged, and the turf edge is bitten back where a turf was taken whole. **Bank.** Under a fibrous brown edge, with the moss hanging over it in places, the far wall steps down twice to brown water. The wet face is a dark brown, not black. **Beside it.** Cut turves dry in one or two small ricks (three courses, then two, lit on top), and now and then a spade stands at the other end. **Placement.** None lies within about 20 tiles across or 18 tiles down of a start. Each cutting, with its ricks and spade, stays inside its own 64×24 cell, so nothing is clipped. | They read as dug turf with ricks at 4× and 3× by day. At night the bank stays brown, never a black slab. Beside the Night Elms' base the coffin-like rows are gone. At 1× they are short brown marks. |
| B. Open fields at the opening | `B-opening-vale` (Crown), `B-opening-mire` (Company). Rows: a 4× window, a 3× window, the whole 4× screen by day and by night. | **Paths.** Worn footpaths come from map data alone (`wearTracks`): from each hall to the mines within 22 tiles, and from each hall about 34 tiles toward the middle. They bend off the straight line and wear only sward. **Props.** In open meadow on the green maps, each 4-tile cell gets one to three low things side by side (`meadow`): a stone, a stump, a log by a wood, a bush, or now and then a cairn well away from the halls. None is within 5 tiles of a hall. Each lies on its own tile, so a building or a path raised there later clears it. The existing per-tile scatter of meadow boulders and bushes is about three times denser in open meadow. **Flowers.** Wildflowers grow in loose patches in the grain: a pale head on a shaded stalk, muted yellow, white and lilac, and bog cotton on the fen. | The hall–mine track and the scatter break up the screen at 4× and 3× without clutter. Every prop is low, at most knee-high on a man, and units walk over all of it. |

All of it is view only. `node tools/mapcheck.mjs` gives the same output as main, apart from the build hash and timings. Nothing here is a sim tile, so pathing is unchanged.

## Costs

See `r8/terrain/README.md` "Costs": both rounds were measured together, against main's build. Placing the meadow scatter and paths is one pass over the map at construction. The flowers add one noise read per open sward pixel, and only on the cells that roll a flower.

## Still open

- The meadow boulders and stumps come out dark on the Vale's light sward. A lighter field-stone stamp would sit better.
- There is no shrine yet. A cairn stands in for one.
