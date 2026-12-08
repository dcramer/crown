# Round 13: the Gnash mineworks at work (FX-AUDIT item 11)

The Bitter Blossom (`mineworks`, `blossom(t)` in `src/pixel/hero/gnash.ts`) now has three work frames after its built frame, played at 6 fps `always`: a blossom pours its field while its vein holds gold, and it has no queue to say it works.

- **The motion:** a bellows of tarred board, bronze strap and pleated smoked hide on the rocks at its foot, piped in bronze to the heart. The board is open, pressing, shut, then lifting. The heart swells, flares past its rim with sparks thrown into the petals, then sinks dim. A slug of green runs down a crack in the rock and spills as grit at the lip, toward the field.
- **The outline holds:** everything that moves is inside the rocks. The alpha mask is identical across all four frames, the top is unchanged, and the stature test passes untouched.
- `frames-3x.png`, `frames-1x.png`: in game (Vale, seed 7, Gnash home blossom), built then work 1–3, by day (top row) and at night (bottom row). The 1× frames are shown as captured and at 3×. Frames are forced one at a time. The night glow layer comes from the built frame, as with every works.
- `ingame-strip.png`: a running match 75 s in, at the default zoom, a Hogvester at the field. The four frames are forced in turn, 0.7 s of play apart.
