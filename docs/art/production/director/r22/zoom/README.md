# Wider zoom: units bigger, ground that holds up close, blips far out

The user (2026-12-09): "we might wanna scale up units (or buildings, but total resolution of game so you can zoom
in/out and units can be visible or minor blips)". The answer is a wider camera range. Unit and building sizes keep
the ladder's ratios.

Plates come from `tools/audit/zoom-plates.mjs`: the same staged fight, every people on both sides by the home hall,
on main's build (left) and this one (right).

## Step 1: zoom 1x to 8x, opening at 5x

- **Opening zoom:** 5x at 1080p, up from 4x. The scale formula keeps its two bounds, about 216 art rows and at least
  384 columns, so the ratio is the same on every screen. 768p opens at 4x, 1440p at 7x and 4K at 10x. A phone stays
  width-bound, as before.
- **Closest zoom:** the wheel reaches about 135 art rows, which is 8x at 1080p and 16x at 4K. It was 5x.
- **Plates:**
  - `step1-open-and-closest.png`: the opening zoom and the closest the wheel goes, main beside this build;
  - `step1-2x.png`: 2x, the same on both.
- Past 6x the ground turns to mosaic, because it is still 1x art. Step 2 deals with that.

## Step 2: ground that holds up close (not landed; the coordinator is choosing the route)

- **Already there:** the ground shader draws at 2× wherever the frame has two texels per art pixel, with EPX at the
  steps and 2-texel grain from its own colours. Past 6× it still reads as blocks, because the painted shapes
  themselves are 1×: tone blobs, Bayer seams, 2px clusters, grass tufts.
- **Tried:** more synthesis at the close zooms, both heavier edge grain and shrinking lone pixels with specks inside
  blobs. Both read as noise; they speckle boulders and break the tufts. See `step2-rejected-shader-grain-8x.png`
  (main, edge grain, full grain; 8×, enlarged 2×).
- **The real fix:** paint the ground at 2×. That means an 8192² ground (256 MB, and the same on the GPU), about four
  times the paint time, and a rewrite of a painter tuned in 1× pixels. Or generated 2× ground tiles once the art
  budget resumes.

## Step 3: blips at the far zooms

At 1× and 2× a living unit draws as its strategic icon: team-coloured, one icon pixel to a screen pixel, 13 pixels
across, drawn over the bodies. It replaces the shrunken sprite.
- **The icon:** the war table's (`pixel/strategic.ts` owns the classing for both). The frame says where it fights:
  a square on the ground, a delta in the air, a diamond for a champion or an engine. The mark says what it does: a
  cross builds, a bar closes in, a dot shoots, a ring throws from afar.
- **Selection:** a selected blip takes a cream outline and its bar sits just over it. Brackets, ellipses and hero
  rings stay off at these zooms. A click or a drag box hits the icon's square.
- **Drawing:** one instanced batch (`UnitSprites.blip`), one draw for every blip. The fill is tagged as team paint,
  so the night grade keeps it whole.
- **Plates:**
  - `step3-blips-2x-1x-night.png`: main beside this at 2×, 1× and 2× at night;
  - `step3-blips-2x-close.png`: 2×, enlarged;
  - `step3-blips-selected-2x.png`: half the blue side selected, the HUD shown.
- **Perf:** `perf-scene --uncapped` against main, load 2–3.

  | Zoom | Here | Main |
  |---|---|---|
  | 1× | 1204 fps, at most 66 draws | 1061 fps, at most 79 draws |
  | 5× | level | level |

  At 8× the scene keeps 600 on screen by spawning about 2,400 units into that small field, so its 40 ms is the
  sim step. Drawing there costs about 5 ms.
