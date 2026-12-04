# Council outline pass (r13, `well`), for the owner's sign-off

DISTINCTNESS "The outline pass": shape and pose only, today's palette, no defs, rules or movement. Branch `r13-council-outline`.

- `well-black.png`: every unit, flat black, idle, two walk steps, wind-up and hit, S/SE/E at 1x and 4x, main's row above.
- `role-row.png`: every wrought at 4x, S over E, main above the branch.
- `guns.png`: the Lobber over the Parcival, flat black at 4x, each facing.
- `colour-row-4x.png`, `colour-row-4x-night.png`: idle S over E at 4x through the game's grade, main above.

**Shapes:** the Ingeneer under a stone wider than his shoulders and over his cap, his head sunk and, in profile, thrust out under it. The Mason is an upright block on short legs, its maul head out over the near shoulder (forward of the brow in profile). The Lobber is a squat block with no arms under a fat mortar, its round mouth up. The Mangoose is one long level block on two long legs, a bolt rail out past its front. The Parcival is a low wide hull on four short square legs under a level cannon on a pedestal. The Parishield is a stepped bell of plates (verdigris) under a ring on a mast. The rest are unchanged.

**Measures** (px at 1x, idle):

- Height against the Mason's 30: Ingeneer 0.73, Lobber 0.87, Mangoose 1.03, Parcival 0.60 head-on and 0.93 to the cannon's top, Parishield 1.40.
- Profile length over height: Parcival 43×28 = 1.54 (main 0.67), Mangoose 39×31 = 1.26 (main 0.78).
- Edge check (outline pixels on straight runs of 3+, 15 frames): Ingeneer 0.59→0.74, Mason 0.733→0.739, Lobber 0.56→0.72, Mangoose 0.55→0.64, Parcival 0.82→0.88, Parishield 0.58→0.69; the others are unchanged.

**rolecheck** (sil, main → branch; 0 flagged, least sil 0.43): every pair among the six moved roles rose, except Ingeneer~Mason 0.53→0.52 (read 0.80→0.84). Parcival~Parishield 0.45→0.67, Mason~Parcival 0.36→0.56, Mason~Lobber 0.34→0.44.

**Stature** (`stature.ts`, the cell's anchor): Parcival 4.875→3.625, Parishield 3.875→5.375 (the tallest on foot), Mangoose 3.875→4.125. The Mason holds 3.625 in a wider, non-square cell (`BotSpec.H`).

**Gates:** typecheck; `npm test` 245/245, art.test included; teamcheck and `--cb` 0 flagged. palette-split against the Elms, main → branch (well in wild / wild in well / both): vale-day 82/83/58→71/75/56, vale-night 54/80/53→54/79/52, vale-meld 62/71/55→54/69/50, winter-night 63/81/54→60/79/52. Determinism (`determinism:ban`, `tools/determinism.mjs`) passes. Perf at night (`--fa well,horn`, three runs, production builds): main 48.5 fps, 16.4 ms main-thread work; branch 54.0 fps, 14.2 ms; up to 134–169 draws on main, 146–165 on the branch. Flat.
