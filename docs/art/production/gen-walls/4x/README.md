# Walls at 4×

The walls of the Thornwild (the hedge), the Rimeswarm (the Ice Wall), the Wellwrought (the Coping Wall) and the Company
(the Pavise) are drawn at 4×, texel for texel with the units at density 4. Each is `public/gen/<people>/wall-<mask>.png`,
one per joint mask (N=1 E=2 S=4 W=8), 64×72 (the Pavise 64×96). `genArt.ts` keys a wall's sheet by its mask. The
Empire's walls are drawn in code per Age and keep that, and a people without these files wears ours.

## How

- **Inputs:** `tools/gen-art/walls/render.mjs` renders our 1× tile for every mask (`src/`). Masks drawn alike share one
  tile: 9 hedge tiles, 16 Ice Wall, 13 Coping Wall and 9 Pavise.
- **Calls:** `walls4x.py pack` lays the distinct tiles six to a call, enlarged 4× (`in/`). Each call is one
  `edit_image_pro_flash` on seed 7, without palette correction (`raw4/`; every call and prompt is in `walls4x.json`).
- **Install:** `walls4x.py install` snaps each texel to the nearest colour ours has within a pixel of it. That way the
  Coping Wall's aether glow stays on its seam, not scattered over pale stone, and team paint (the placeholder ramp) stays
  exactly where ours has it. Where a run leaves a tile east or west, its outer 2 texels are ours: our pieces join
  seamlessly, and two redrawn edges side by side stepped (the Coping Wall's coping notched at every join). It then cuts
  the tiles out and adds them to each people's `meta.json` with `d: 4`.
- **The hedge calmed** (`CALM` in `walls4x.py`, the coordinator's note): at 6×, under the grade, its three palest
  steps glittered all over it as single texels: the blossoms' near-white, the thorn tips' pale lilac and the leaves'
  sage. Each now takes the step below it, so the hedge reads as bramble mass with lilac blossom in it.
  `hedge-calm-6x.png` shows the ring before (left) and after (right).
- **Cost:** 59 generations: nine calls of 6 and one of 5.

## How they read

- **`runs-6x.png`:** the long straight runs up close. The joins don't show. The hedge's crown beats once a tile, as
  ours does, since its arches are drawn a tile apart.
- **`rings-*-6x.png`:** (and `-night`) each people's wall laid as a ring with a cross, T joints, a spur and an end, at the opening
  zoom: main on top, these below (`rings.mjs`).
  - At 6×, ours are 1× art and read as dithered noise.
  - These show the hedge's canes, thorns and blossoms, the ice's glassy shards, the Coping Wall's dressed courses, and
    the Pavise's planks and heaped sacks.
  - Runs join across tiles with no visible seam.
- **`tiles-<people>.png`:** every mask, ours (top) over the new (bottom).

## Cost to run

- Each piece is one sprite, as before. Its texture is 64×72 rather than 16×18.
- Startup, main against this build (`perf-scene --startup --runs 3`, load 57–78): cold 7.1 s against 6.7 s, and warm
  15.4 s against 6.1 s (main's warm runs took a load spike). Art loading took 530–630 ms cold on main and 580–849 ms
  here, so it is the same within the noise. The 64 tile files load with the rest of `gen/`.
