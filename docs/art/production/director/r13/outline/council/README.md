# Council outline pass (r13, `well`), for the owner's sign-off

DISTINCTNESS "The outline pass": shape and pose only, today's palette, no defs, rules or movement. Branch `r13-council-outline`.

- `well-black.png`: every unit, flat black, idle, two walk steps, wind-up and hit, S/SE/E at 1x and 4x, main's row above.
- `role-row.png`: every wrought at 4x, S over E, main above the branch.
- `guns.png`: the Lobber, the Parcival and the Mangoose, flat black at 4x, each facing.
- `colour-row-4x.png`, `colour-row-4x-night.png`: idle S over E at 4x through the game's grade, main above.

**Shapes:** the Ingeneer under a stone wider than his shoulders and over his cap, his head sunk and, in profile, thrust out under it. The Mason is an upright block on short legs, its maul head out over the near shoulder (forward of the brow in profile). The Lobber is a squat block with no arms under a fat mortar, its round mouth up. The Mangoose is one long level block on two long legs, its bolt-thrower one level band on its back, inside the block's length, no muzzle; head-on a square, flat-topped block on two straight legs (2026-12-04 fix). The Parcival is a low wide hull on four short square legs under a level cannon on a pedestal; head-on its barrel end-on, a bronze muzzle wider than tall sat square on the hull's centre, no neck, the hull 32 wide (2026-12-04 fix). The Parishield is a stepped bell of plates (verdigris) under a ring on a mast. The rest are unchanged.

**Measures** (px at 1x, idle):

- Height against the Mason's 30: Ingeneer 0.73, Lobber 0.87, Mangoose 0.97, Parcival 0.73 head-on (the muzzle) and 0.93 in profile, Parishield 1.40.
- Profile length over height: Parcival 43×28 = 1.54 (main 0.67), Mangoose 32×29 = 1.10 (main 0.78).
- Edge check (outline pixels on straight runs of 3+, 15 frames): Ingeneer 0.59→0.74, Mason 0.733→0.739, Lobber 0.56→0.72, Mangoose 0.55→0.76, Parcival 0.82→0.88, Parishield 0.58→0.69; the others are unchanged.

**rolecheck** (sil, main → branch; 0 flagged, least sil 0.41, Mason~Mangoose, main 0.40): Mangoose~Parcival 0.42→0.51 (read 0.76→0.84), Parcival~Parishield 0.45→0.56, Mason~Parcival 0.36→0.56, Mason~Lobber 0.34→0.44, Lobber~Parcival 0.48→0.49. The square Mangoose head-on costs Ingeneer~Mangoose 0.75→0.58, Mangoose~Humming Kite 0.59→0.47 and Lobber~Mangoose 0.47→0.45; Ingeneer~Mason 0.53→0.52 (read 0.80→0.84).

**Stature** (`stature.ts`, the cell's anchor): Parcival 4.875→3.625, Parishield 3.875→5.375 (the tallest on foot), Mangoose 3.875→4.125. The Mason holds 3.625 in a wider, non-square cell (`BotSpec.H`).

**Gates:** typecheck; `npm test` 245/245, art.test included; teamcheck and `--cb` 0 flagged. palette-split against the Elms, main → branch (well in wild / wild in well / both): vale-day 82/83/58→71/75/56, vale-night 54/80/53→54/79/52, vale-meld 62/71/55→54/69/50, winter-night 63/81/54→60/79/52. Determinism (`determinism:ban`, `tools/determinism.mjs`) passes. Perf at night (`--fa well,horn`, three runs, production builds): main 48.5 fps, 16.4 ms main-thread work; branch 54.0 fps, 14.2 ms; up to 134–169 draws on main, 146–165 on the branch. Flat.
