# Trees and boulders at 4×

The art director's field audit (r23, item 4) asked for the trees and boulders at 4×. It put the Winterfold, the March and
autumn first, because their trees are our 1× trees Scale2x'd. A pilot on every kind of tree showed that only the thin
and stony stamps gain. So, by the coordinator's call on 2026-12-10, this pass draws:

- **The Winterfold's four bare trees** (`public/gen/trees/winter4/`): fine twigs carrying the snow, where ours are thick
  dark sticks.
- **The boulders, nine a set** (`stone4/` for autumn and the March, `winter4/`, and laid over the forest folder's 2×
  boulders for the Vale, the Waste and Hearthmouth): crisp stone and cracks in place of round lumps.
  **Retired 2026-12-13:** r29 (7d332987) drew the boulders in code at 4× on every map, so the game stopped loading
  these. Their 27 files and `stone4/` were removed, and the autumn and March maps now load no tree art. The calls
  stay in `trees4x.json` ("retired").

The leafy crowns stay ours. They went to the art director as a question for the code side; see "What the pilot found".

## How

- **The input:** each input is our 1× stamp (`tools/gen-art/trees/ours/`, `ours-winter/`), enlarged 4× nearest. The
  boulders are packed four or five to a call, and two bare trees share one call. Packing held the quality as well as
  single calls did.
- **The call:** one `edit_image_pro_flash` on seed 7.
- **Snapping:** every pixel is then snapped to the nearest of the stamp's own colours (luma-weighted), so the theme's
  tone (`PixelTerrain.spriteColour`) maps the art exactly as it maps ours.
- **The record:** `tools/gen-art/trees/trees4x.json` records every call and `trees4x.py` installs them from `raw4/`.
- **The engine** (`src/render/TreeSprites.ts`): the atlas is built at 4 texels an art pixel (1024 wide). 4× art fills its
  cell texel for texel; the 2× forest art and our Scale2x'd stamps are doubled into it. The Vale draws as main.
- **Perf** (`tools/perf-scene.mjs --map winter --wood --night --uncapped --runs 3`, alternating main and this build, twice;
  load 50–70 from other sessions' sims): main 57.7 and 55.7 fps, this 59.5 and 58.1; GPU 1.86–1.97 ms on both. Startup
  (`--startup --runs 3`): title usable at 7.1 s cold for this, 8.8 s for main, at load 62.
- **Cost:** 120 generations. That's 84 for the pilot and 36 for the rest; 48 of it went into the bare trees and boulders.

## What the pilot found

Each try was judged in a dense wood on the Winterfold, the March and autumn, by day and at night, at 4× and at the
opening zoom (6×):

- **"Finely detailed, single-pixel leaf texture"** adds noise. Palette correction also collapses a crown to 2–4 tones,
  and the two together read as a cross-hatched lattice in a mass. That's worst on the March and at 6×.
- **"Clean clumps, no dithering"** hands back our 1× tree almost untouched.
- **Rounded leaf lobes on a Scale2x'd source** give cleaner, rounder lobes. In a wood they can't be told from ours.
- **A snowy broadleaf crown** is either ours again, or a dark lattice with speckled snow.
- **The lesson:** a 28×32 source holds too little for Pro Flash to add real 4× detail to a mass of leaves. Bare branches
  and stone gain because their detail is line and crack, not texture. Snap to the stamp's colours rather than use
  palette correction (r21's lesson holds).

## Plates

| Plate | What |
|---|---|
| `stamps.png` | The bare trees and boulders: our 1× enlarged (top) and 4× (bottom) |
| `winter-wood-6x-day.png`, `-night.png` | The Winterfold's wood at 6×, main (left) and this pass (right) |
| `boulders-6x.png` | Boulders at 6×, ours (left) and 4× (right): the Winterfold by day, then the Vale by day and at night |
| `pilot-crowns.png` | The pilot's broadleaf: ours, fine texture, clean clumps, lobed; then the Winterfold's snowy crown, ours and fine |
| `pilot-woods-4x.png` | March and autumn woods at 4×: ours, fine texture, lobed |
| `pilot-march-6x.png` | The March at 6×, ours and lobed, day over night |
| `pilot-snow-crown-6x.png` | The fine snowy crown in the Winterfold's wood at 6× (right) against ours |
