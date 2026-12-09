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
