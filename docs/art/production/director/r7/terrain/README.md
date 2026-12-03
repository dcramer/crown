# R7 terrain: the six spots

Each PNG is a 960×540 window of the same shot, before (left, main as this pass began, b6ca5c0) and after (right). Seed 77, HUD hidden, 3× unless the name says 1×. Captured on the dev box's GPU.

| Spot | Files | What changed | Verdict |
|---|---|---|---|
| 1. Cinderwaste and March middles | `waste-mid-1x`, `waste-plain`, `march-mid-1x`, `march-field` | Waste ground now comes in zones: cart tracks (two ruts and a scuffed band), burnt scars, ash drifts with ripples, bare bedrock slabs, pale pans. New landmarks: beast bones, toppled sandstone pillars, cairns, soot-black boulders. The March gets muddy cart tracks, peat cuttings, damp hollows and cleared-field stone scatter, plus drystone field walls, stone rows, peat stacks and cairns. Each 14-tile cell gets a landmark more often toward the middle, with a few tries for a clear spot. All of it is view only: `mapcheck` output is identical to main's. | Both middles now have something every screen or two at 1×. At 3× the March centre is still mostly sward around its ruin, and a tree or pool can still crowd out a cell. Grey bedrock slabs on the Waste read as stone flats, darker than the crust but nothing like the mountains. |
| 2. Winterfold mere at night | `winter-mere-night`, `winter-mere-night-1x` | Root cause: `repaintSoon` still used the old 8-tile chunk shift (`>> 3`) with today's 4-tile chunks, so the freeze (and tides, the Tithe wall, rockfalls) repainted the wrong chunks, and the mere stayed painted as open water. Ice redrawn: frosted shore lip, contour cracks plus hairline plate seams, wind-blown snow drifts, two-scale black ice, short sheen streaks. | Fixed. It reads as ice day and night. |
| 3. Vale bridge | `vale-bridge`, `vale-bridge-night` | Kerbs with lit tops and a beam face on the camera side, posts every 14 px, plank seams, grain and nail heads, occasional warped or missing planks, a worn track down the middle, and dressed-stone landings that flare onto the bank (the span now reaches the first dry tile, so it no longer ends in water). | Much better: it reads as a built bridge. |
| 4. Opening field | `vale-base`, `vale-base-1x` | A forest-only sward ramp (`MEADOW`): deeper greens, less mint, a toned light step, finer clumps and fewer flat-dark patches. | Richer, with a wider value range. The pale ring at the base is the plateau lift, by design. |
| 5. Night ground | `vale-base-night`, `vale-mid-night` | The night grade (Renderer.ts) gives land its own moonlit map. It keeps the ground's relative value and 60% of its hue, with a cool tint, so texture and greens or greys survive. Units and tagged paint keep the old map exactly (`unit` / alpha path unchanged). | Texture is up about 15–20% by pixel difference at similar brightness. It is still night. teamcheck: 156 sprites, 0 flagged. |
| 6. Rimeswarm creep | `rime-vale`, `rime-winter`, `rime-vale-night` | New shader in RimeOverlay.ts, all in the rimeKit palette: a membrane swollen into soft lumps lit from the upper left, violet chitin in the folds, sinew veins (lit edge, the odd violet pore), fine capillaries, wet glints on lump crowns, a dark swollen lip, and tendrils reaching past the edge. | It now reads as living ground, not a smear. It could still take more swarm character: a slow pulse needs a time uniform, which this pass didn't add. |

## Costs

- Frame: `perf-scene --night`, main vs this: 52.1 vs 56.3 fps, GPU 0.90 vs 0.87 ms, draws 42 vs 46. That is run-to-run noise.
- Startup (two runs each, cold/warm title usable): main 3519/3311 and 3306/2855 ms; this 4080/3411 and 3525/2597 ms. Noise dominates.
- Whole-map repaint, all 4096 chunks in one go (the background painter's total work): vale 9.4 → 10.2 s, waste 10.1 → 11.6 s, march 9.5 → 11.1 s, winter 9.4 → 9.1 s. Well inside the one-minute budget. Nothing new allocates per pixel. Landmarks are placed once, at construction.

## Round 2: the director sent two spots back

The creep was too busy and swallowed the swarm, and the bridge's kerbs and posts vanished at night. `vale-bridge`, `vale-bridge-night`, `rime-*` above are now the round-2 versions. The `creep-units-*` files show three panels: pre-R7 | 07777fd | now. They show Rime units and buildings standing on the creep at 3× day, 3× night, 3× on snow and 1×. The `*-detail` files crop the bridge.

**Creep.** It is now one narrow band of violet-grey in four close steps, for soft lumps. The veins are thin dark-violet lines, each a continuous single pixel wide. A glint is only the odd single pixel, and the violet pores are rare. The tendrilled edge and the dark lip are kept.

The measure is the median luminance contrast between Rime unit and building pixels and the creep under them. Unit pixels are where the shot with entities differs from the one without, leaving out shadows. Texture is the mean luminance step over 3 px.

| | 3× day | 3× night | snow | 1× | creep L p10/p50/p90 (day) | creep texture (day) |
|---|---|---|---|---|---|---|
| pre-R7 (pale see-through crust) | 61.4 | 39.8 | 59.1 | 61.4 | 83/96/115 | 5.4 |
| 07777fd | 45.8 | 36.3 | 45.4 | 47.5 | 40/79/119 | 9.5 |
| now | **48.8** | **38.8** | **49.0** | **49.0** | 88/105/117 | 6.2 |

Units pop more than on main (07777fd) everywhere, and the creep is calm again.

It still falls short of pre-R7 by day. The swarm's sprites are dark: a quarter of their pixels are near-black outline (L≈13) and the median is L≈63. The pre-R7 crust was see-through, so the light dirt under the hall raised the ground to L≈114 under the units.

Darkening the creep below the bodies lowered the measure. A trial at creep L≈62 scored 42.2 by day, because the bodies then match the ground. So the band sits at a mid violet-grey, L≈105 on screen: under the swarm's pale ice, above its graphite.

**Bridge.** The night capture was real: the kerb's lit top had the deck's own value and sank with it after dark. The kerb is now a beam a step brighter than the brightest plank (`KERB` in PixelTerrain.ts). Post caps are lit on one end and dark on the other, and nail heads are bright iron on alternate planks. At night the kerbs read as two pale rails with posts.

Frame cost for round 2, `perf-scene --night`, main (6d5159e) vs this: 59.5 vs 58.8 fps, GPU 0.87 vs 0.86 ms. That is noise.
