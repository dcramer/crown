# Round 13: the creep's edge creeps

The crust (r13/creep/) ended in a hard cut against grass and snow, so it read as pasted on the map rather than spreading.
Its edge was also unreliable: the crust is drawn through a lobe warp of up to two tiles, so in places it fell a tile
short of where a Rimeswarm building may stand (`Rime.tileOk`), and elsewhere it ran past it.

- The warp is now under half a tile, and a wobble about a tile long breaks up the grid's staircase. The broken dark lip
  tracks the legal edge.
- Ahead of the crust, up to a tile out, the veins reach over the ground and frost lies in broken drifts. The frost is
  single crystals, each a lit pixel over its own shadow, so it shows on grass and on snow. It is specks, never a tone
  the eye takes for more crust.

- `legal-edge-4x.jpg`: the legal edge, the first tile the ghost refuses, drawn in magenta over the shot; main left,
  branch right; the Vale, then the Winterfold.
- `edge-8x.jpg`: an edge on grass and dirt, then on snow.
- `rim-4x.jpg`: the Vale and the Winterfold by day and at night, with a Lurcher, Rimelings and a Drain on the crust.

GPU cost, with the whole map under crust and the frame rate uncapped (production builds, alternating): main 1.13/1.12 ms
at 1× and 0.48/0.48 at 3×; branch 1.16/1.16 and 0.48/0.51. The four extra samples cost about 0.03 ms at 1×.

After landing (faction-homages): on the Winterfold the fringe read as soot and ink blots, more than frost, because on
snow the crystal's light half is lost. On snow maps the drifts are now a third sparer and the reaching veins are 40%
thinner, so their tips stay spindly. The lip and the line are unchanged, and so is every other map. `snow-4x.jpg`: as
landed left, thinned right; by day, then at night.
