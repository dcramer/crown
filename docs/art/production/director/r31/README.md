# r31: the whole frame, one tier down (2026-12-13)

r30 fixed the worst five things in the frame. This round reads the same kind of frames again, more of them, and adds
the screens a player sees outside the field. Frames are judged against Warcraft 2 for fidelity and AoE2 for
readability.

**How the frames were taken.** Three spectated games on hard, each on both the Vale and the Winterfold:

| Pairing | Seed |
|---|---|
| Empire vs Gnash | 41 |
| Night Elms vs Council | 42 |
| Rimeswarm vs Company | 43 |

- At minutes 10 and 18, the camera was set on each side's hall and on the biggest fight, if there was one.
- Each spot was shot by day (phase 150), by night (495) and in a raging storm by day. 156 frames in all.
- Real games had few fights at those exact minutes, so each pairing also fought a staged battle on each map: 30 a side
  of every arm, shot seven seconds in.
- The screens were driven through verify-crown at 1920×1080: title, loading, room, in-match menu, codex, settings and
  the end screen.

## What hurts the frame most, in order

1. **Bases stand on camouflage.** *Routed to maps.*
   - Every base's trampled yards, and the patches of a second grass round them, are flat fields of two or three tones
     with stepped edges. On the Vale they are brown and two greens; on the Winterfold, mud-grey and white.
   - Together they read as a camouflage pattern under every base, the largest area of any frame at the opening zoom.
   - AoE2's town ground is one tone with soft wear. The buildings and units should carry the frame, not the ground.
2. **The Council's and the Gnash's team cloth is one flat step.** *Routed to the PixelLab session. Done there, in
   44019c8b* (../../r31-pixellab: tools/gen-art/cloth.py; lightest step Council 78→26%, Gnash 55→19%, Elms 39→13%).
   - The generated buildings' team paint is traced onto the team ramp's six steps. The Council's sits 77% on the
     lightest step, and the Gnash's 55%.
   - So their banners and hides are flat salmon (or pale-blue) slabs, unshaded beside stone and timber shaded
     throughout, and the loudest thing in either base.
   - The Empire (29%), Rimeswarm (11%) and Company (11%) spread theirs over the ramp, and their cloth folds.
   - The pipeline already has the fix: process.mjs's `shade` re-steps a building's team field as hung cloth.
3. **Fights on snow kick up brown earth.** *This round, 1. Done.*
   - Dust (hooves, charges, a fall, a blast) is one fixed earth brown on every map.
   - On the Winterfold a big fight churns a brown stain over clean snow, the dirtiest mark in any winter frame.
4. **The village is drawn at half grain.** *Routed to the PixelLab session. Done there, in 44019c8b* (redrawn at 4×,
   standing on the map's own ground).
   - Villages are generated at 4× (public/gen/neutral/village-0.png), but redrawn from the 2× sheet. The thatch is in
     3 px clumps and its outline steps.
   - So it reads coarser than the men fighting through it. Villages are where fights happen, ten to a map.
5. **A lightning flash turns the land mauve.** *This round, 2. Done.*
   - The flash adds violet in proportion to each colour, so for an instant dirt goes pink, grass grey-blue and snow
     lilac.
   - It reads as a colour filter, not as light. A storm flashes several times a minute.

**Fine as they are:**
- the units of all six peoples, and the team rings;
- the woods, both maps (after r30);
- the buildings, but for 2;
- night without a storm;
- the screens: the title, room, menu, codex, settings and end screen are clear, in one look, and read at 1080p. The
  loading card is the weakest (a faint crown and a line on black), but it shows for a second or two.

Crops of each:

| | |
|---|---|
| 2, team cloth: a Gnash hall and a Council forge, by day | ![](z-team-cloth.png) |
| 3, dust on snow: a fight on the Winterfold | ![](z-dust-snow.png) |
| 4, the village in a fight | ![](z-village.png) |
| 5, a flash over the Empire's base | ![](z-flash.png) |

## 1. Snow kicks up snow

`fx/Effects.ts`: what a hoof, a charge, a fall, an arrow in the ground or a blast throws up takes the colour of the
ground under it:
- on the Winterfold, snow spray off the snow and ice, grey slush off its roads and yards;
- everywhere else, the same dry earth as before.

The spray is set at the snow's own value, so its lit side lifts a little and its shaded rim carries the form. Whiter
than that, it read as cotton balls.

Main (left) and this (right), a staged fight in a clearing on the Winterfold:

| | |
|---|---|
| Empire vs Gnash, by day | ![](dust-winter-day.png) |
| The same at 2× | ![](z-dust.png) |
| Rimeswarm vs Company, by day | ![](dust-winter-day2.png) |
| Empire vs Gnash, by night | ![](dust-winter-night.png) |

**Perf** (`--map winter --scale 6 --uncapped`, alternated, two runs each, load 45 down to 36):

| | fps | Work | GPU | Draws |
|---|---|---|---|---|
| Main | 52.0, 51.6 | 17.6, 17.6 ms | 1.57, 1.57 ms | 50, 49 |
| This | 50.4, 44.6 | 17.9, 20.3 ms | 1.58, 1.57 ms | 45, 49 |

Even on the GPU and in draws. It adds one tile lookup per dust spawn; the second run's work came with the load.

## 2. Lightning lights the land in its own colours

`Renderer.ts`, the blit's flash:
- **Before:** the land was lifted by itself times (0.8, 0.7, 1.1), plus a violet (0.05, 0.04, 0.09). That is red and
  blue up and green down, so dirt went pink, grass grey-blue and snow lilac.
- **Now:** it is lifted by itself times (0.8, 0.82, 0.9), plus (0.05, 0.055, 0.07). That is the land's own hues,
  a breath cold.

The bolt, the rain and the sky keep their violet. The cap on bright ground is as before.

Main (left) and this (right), a flash held at full strength over a staged fight:

| | |
|---|---|
| The Vale, a storm by day | ![](flash-vale-day.png) |
| The Vale, a storm by night | ![](flash-vale-night.png) |
| The Winterfold, a storm by day | ![](flash-winter-day.png) |

**Perf** (`--storm --scale 6 --uncapped`, alternated, two runs each, load 47 down to 38; this build also carries 1):

| | fps | Work | GPU | Draws |
|---|---|---|---|---|
| Main | 63.3, 56.2 | 14.3, 16.2 ms | 1.71, 1.70 ms | 46–54 |
| This | 69.3, 68.2 | 13.1, 13.3 ms | 1.69, 1.72 ms | 49–52 |

Even: three constants in the shader.

## 3. The dead tree at 4×, on every theme

The coordinator's lead: maps' shadow plate (../../ground-4x/shadow-6x-day-detail.png) showed coarse trees on the
themes r28–r31 hadn't shot. So every map's sprite kinds were listed for art without 4×, and a wood's edge was shot at
the opening zoom on the Drowned March, Tithefields, Wheelfen, Hearthmouth and Cinderwaste.

**What was found.** Every tree, prop and stone kind on every map has 4× art but one: the lone dead tree (`tree-6`).
- It stands at a wood's rim and in the bogs.
- On the Vale, Cinderwaste, Hearthmouth and Sherds it was PixelLab's 2× PNG (`public/gen/trees/forest/tree-6.png`),
  a flat dark-brown fork. That is the "bare branched shapes" in maps' plate.
- Everywhere else, our 1× stamp was doubled into 6 px steps.

The Tithefields' round trees in that plate are 4× in crown and trunk on main. Shot on both builds below, they are
the same. The blocks in maps' plate were most likely the 1× stamp before the 4× art folded in, a second or two
after the first frame.

**What changed.** `pixel/trees.ts`: `deadTreeHi` draws the dead tree at 4×:
- the trunk as `trunkHi` draws the others, furrowed and lit from the left;
- the same five limbs, tapering out from the trunk, each ending in a fork of twigs;
- two snapped stubs low on the trunk.

The 1× stamp is unchanged. Our 4× art now takes the place of PixelLab's 2× dead tree, which is left unused for the
PixelLab session to remove, as r29 did with the boulders.

Main (left) and this (right), at the opening zoom by day:

| | |
|---|---|
| The Vale (PixelLab's 2× on main) | ![](dead-vale.png) |
| The Winterfold (1× doubled on main) | ![](dead-winter.png) |
| The Drowned March | ![](dead-march.png) |
| The Tithefields: a dead tree among the round autumn trees | ![](dead-tithe.png) |
| The Vale and the Winterfold at 2× | ![](z-dead.png) |
| The stamp at 1× and at 4×, drawn in Node | ![](dead-sheet.png) |

**Perf** (`--scale 6 --uncapped`, the Vale, alternated, two runs each, load 45 down to 34):

| | fps | Work | GPU | Draws |
|---|---|---|---|---|
| Main | 64.7, 70.4 | 14.0, 12.8 ms | 1.62, 1.62 ms | 51, 49 |
| This | 64.4, 61.6 | 14.0, 14.6 ms | 1.62, 1.62 ms | 50, 51 |

Even on the GPU and in draws: the same atlas cell and batch, different texels. The art builds with the trees' 4× art,
after the first frame.

## The audit's frames

Columns are day, night and storm.
- [Bases, the Vale, minute 18](audit-bases-vale-m18.jpg): two rows a game, each side's hall.
- [Bases, the Winterfold, minute 10](audit-bases-winter-m10.jpg).
- [Staged fights, the Vale](audit-fights-vale.jpg) and [the Winterfold](audit-fights-winter.jpg).
- [The screens](audit-screens.jpg): loading, room, menu, codex, settings, end screen.
