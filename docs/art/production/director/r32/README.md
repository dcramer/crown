# r32: the wide zooms (2026-12-13)

Every fix from r28 to r31 was judged at the opening zoom: 6× at 1080p, where the frame draws 4 texels an art pixel
(`Renderer.density` 4, scales 4 and up). Players zoom out in big fights. At scales 3 and 2 the frame draws 2 texels an
art pixel, and the fine layers switch off. This round reads the same kind of frames there.

## How the frames were taken

Three spectated games on hard, each run to minute 12 and shot at scales 4, 3 and 2, by day and by night, on each
side's hall:

| Pairing | Map | Seed |
|---|---|---|
| Empire vs Gnash | the Vale | 41 |
| Night Elms vs Wellwrought | the Vale | 42 |
| Rimeswarm vs Company | the Winterfold | 43 |

- **Zoom series:** the same spot was shot from 5× down to 2× in quarter and half steps, to see the switch.
- **Staged fights:** the games had no fights at minute 12, so each pairing fought a staged one, 24 a side of every
  arm. They were shot six seconds in at 4×, 3× and 2×.
- **Fixes:** judged on frozen line-ups, spawned with the game paused so that main and the branch show the same picture.

## Does the switch pop?

Yes. Crossing from 4× to 3.75× changes two things at once:
- **The sprites (the worse of the two).** A unit's or a town's sheet is at 4 texels an art pixel. At density 2 it was
  drawn 2:1 with nearest sampling, so every other texel was dropped:
  - the Gnash's riders and wagons went to red-and-black speckle;
  - the village's timbers and fence rails broke into dashes;
  - outlines came and went.

  At 1:1 it reads as noise over every army, and it is the whole character of a fight at the wide zoom. Fixed below.
- **The ground.** The fine grain drops out, and the edges of dirt, grass and yards step in 2-texel stairs. It is
  visible, but it is a change of grain rather than noise. The ground is the maps session's.

## What hurts the frame most at the wide zooms, in order

1. **Sprites point-sampled 2:1.** *This round, 1. Done.*
2. **Scorch on snow.** *This round, 2. Done.*
   - Every blast leaves a 4-unit dark grey stain, dithered at the rim and 62% opaque.
   - On the Winterfold a gun fight leaves a field of them, like ash smudged across the snow. At scale 2 or 3 that is
     the loudest thing in the frame after the armies.
   - It is not the wide zoom's alone: the stains are there at 4× too.
3. **The ground's density-2 edges.** *For the maps session. Done there, in 374d9197* (../../ground-4x: "Edges at
   the wide zooms (r32 3)"; the yards' band edges are soft at 2× too, and their tones need no retune).
   - Patch edges, yards and cliff lips step in 2-texel stairs.
   - On the Winterfold the ridges' lips are rows of dark dashes across the snow.
4. **The yards' camouflage (r31's item 1).** *With the maps session. Done there, in 701abf17* (../../ground-4x:
   quiet grass round a start, yards worn out of it in bands). It was louder still at 2×, where whole bases stood on
   brown splats.
5. **The loading card.** *This round, 3. Done.* The weakest screen in r31.

**Fine at the wide zooms:**
- the woods, which read as masses with depth and trunks at the rim;
- the buildings' shapes, roofs and team cloth;
- team rings, which carry the sides at 2× by day and night;
- health bars;
- rain, cut at the frame's texel;
- the HUD.

| | |
|---|---|
| A fight at 4× (left) and 3× (right), the same spot at the same zoom on screen | ![](audit-switch-fight.png) |
| The same fight at 1:1, 3× and 2× | ![](audit-fight-1to1.png) |
| The ground and a hall across the switch: 4.5×, 4×, 3.75×, 3× | ![](audit-switch-ground.png) |
| An Empire base at 3× | ![](audit-vale-base-s3.png) |
| A Company base on the Winterfold at 2× | ![](audit-winter-base-s2.jpg) |
| Scorch on snow at 3× | ![](audit-scorch-snow-s3.png) |

## 1. A half level for every sprite sheet

`pixel/halfLevel.ts`. Each unit and building sheet, and the woods' atlas, carries a second mip level at half size. The
GPU takes that level wherever a sheet is drawn 2:1, and the full sheet wherever it is not
(`NearestMipmapNearestFilter`). There is no cost per frame and no switch in code: the level follows the zoom.

**How a 2×2 block becomes one texel.** It always keeps one of its own four texels, so the palette and the alpha flags
come through whole (team paint at 254; the woods' ink, leaf and bark classes):
- **on the silhouette,** the darkest, so the outline holds;
- **inside,** the darker texel of a dark line through the block (two of the four much darker than the rest: a beam, a
  rib, a seam);
- **otherwise,** the texel nearest the block's mean;
- **under two opaque texels,** the block stays clear.

The rules tried, offline, on the new village and the Gnash hall:

| | |
|---|---|
| Nearest (main), the mean's nearest texel, and the dark line kept (this) | ![](rules-village.png) ![](rules-hall.png) |

- **Box average:** blurred every colour into its neighbour's.
- **The darkest texel everywhere:** sank the sprites to ink.
- **The mean's nearest texel alone:** washed out the village's timbers.

**The unit shader's probes.** Its outline effects (the night's team edge, the flyers' halo, Shademeld's rim, wards,
Overcharge) look one texel out. They now step a texel of the level being sampled, read from the UV derivatives at the
top of `main`. At 2:1 a step of one base texel landed back on the same texel.

**Plates.** Main (left) and this (right): frozen line-ups at the same spot and zoom, blown up 3× to show the texels.

| | |
|---|---|
| Empire vs Gnash at 3×, by day | ![](half-empire-gnash-s3.png) |
| Night Elms vs Wellwrought at 3× | ![](half-elms-well-s3.png) |
| Rimeswarm vs Company on the Winterfold at 3× | ![](half-rime-company-s3.png) |
| Empire vs Gnash at 2×, by night | ![](half-night-s2.png) |

- **Better:** the Gnash's shield-bearers are round shields with rims, not speckle; the village's timbers and the fence
  hold; the Rimeswarm's spines no longer break into white specks.
- **Worse:** the Company's riflemen go a touch darker.

**Perf** (the Vale, `--scale 3 --uncapped`, alternated, two runs each, load 44 down to 36):

| | fps | Work | GPU | Draws |
|---|---|---|---|---|
| Main | 69.8, 65.0 | 12.7, 13.7 ms | 1.27, 1.28 ms | 46, 54 |
| This | 70.0, 63.0 | 12.7, 14.0 ms | 1.28, 1.29 ms | 51, 50 |

Even on the GPU and in draws.

**Memory and the CPU.**
- GPU memory: a quarter more for each sheet.
- CPU: each sheet's half level is built when the sheet is, about 7 ms a megapixel (in Node at load 46). The woods'
  2-megapixel atlas costs about 15 ms each time it is halved: when it is built, and again after each fold of 4× art.

**Startup** (`--startup`, two each, load 39):

| | Cold | Warm |
|---|---|---|
| Main | 5.90 s | 5.48 s |
| This | 6.15 s | 5.30 s |

Within the noise: the two builds swap places between cold and warm. The worst frame after startup was 67–100 ms on
both.

## 2. A blast in snow blows a crater

`fx/Effects.ts`. A blast's mark keeps its shape (the ragged heart, the ring, the rays, the lip of thrown earth) but
takes the ground's colours where it lands on the Winterfold's snow and ice, as r31's dust does:
- the heart is wet earth, the ring grey slush;
- the lip is thrown snow, a step brighter than the snow round it, and the embers are dimmer.

So a blast reads as a hole blown in the snow, not a brown-grey smudge laid on top. Everywhere else the char is as
before. The two snow stamps (the blast's and a fallen building's) are drawn the first time one is needed and packed
into the decal atlas with the rest. After ten minutes of a Winterfold game with every size of blast, the atlas's first
shelf was still half empty.

Main (left) and this (right), nine cannon blasts on open snow, three seconds on:

| | |
|---|---|
| At 3× | ![](scorch-snow-s3.jpg) |
| At 4× | ![](scorch-snow-s4.jpg) |

**Perf** (`--map winter --scale 3 --uncapped`, alternated, two runs each, load 42 down to 35; this build also carries 1):

| | fps | Work | GPU | Draws |
|---|---|---|---|---|
| Main | 80.7, 75.5 | 11.2, 11.9 ms | 1.27, 1.26 ms | 47, 46 |
| This | 82.6, 86.4 | 10.9, 10.3 ms | 1.26, 1.25 ms | 46, 42 |

Even on the GPU and in draws: the same decal batch, different texels.

## 3. The loading card

`index.html`, the boot loader (the curtain between screens is unchanged):
- **The crown** is drawn at 6 px an art pixel, not 4: 264 px wide at 1080p, where it was a small mark in a dark field.
  Phones keep 4.
- **The unlit crown** is dull bronze (#3e2e1b, was #2a2014), so its shape reads before the gold pours in. It was
  almost the background's own colour.
- **A warm light** behind the crown comes up with the gold.
- **The bar** is as wide as the crown, 6 px tall, in a bronze frame. It was a 4 px hairline.
- **The line** is 19 px and brighter (#c2b08a), with a shadow.
- **The sparks** are scaled with the crown.

Everything still animates by transform and opacity alone, so the main thread is left to load the game.

Main (left) and this (right), at 1080p with the card just begun and half full, then the middle at half full:

![](loading-card.jpg)
