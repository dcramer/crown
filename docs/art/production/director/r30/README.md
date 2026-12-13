# r30: the whole frame, against the bar (2026-12-13)

r28 and r29 swept the field for things still drawn at 1×. This round reads whole frames instead: each people's base
and a big fight, by day and by night, on the Vale and the Winterfold, at the opening zoom (6× at 1080p). Each frame is
judged against Warcraft 2 for fidelity and AoE2 for readability.

**How the frames were taken.** Six spectated games on hard, each on both maps:

| Pairing | Seed |
|---|---|
| Empire vs Gnash | 41 |
| Night Elms vs Council | 42 |
| Rimeswarm vs Company | 43 |

- Each game ran to minute 10. The camera was fixed on each side's base (the mean of its buildings, weighted by size)
  and on the biggest fight.
- Each spot was shot at mid-day (phase 150 of the 630 s day) and mid-night (495), with the weather as it was. Minute
  10 itself is dawn, which a first pass mistook for day.
- Three more games ran to minute 18 for bigger fights.
- The sheets are below.

Fixes are judged on staged fights. Eighteen a side are spawned at one spot, then shot on main and on the branch at the
same moment and side by side.

## What hurts the frame most, in order

1. **The storm's rain was drawn at the art pixel.** *Done.*
   - A streak was a 6 px bar, 36 to 54 px long, at the opening zoom. That's four times the men's grain.
   - The bars covered the whole frame through every storm. A storm gathers and rages for two minutes in every six to
     eight, so a fifth of a match.
   - On the dark Vale they were the brightest marks on screen, brighter than team colour.
   - Rain is now cut at the frame's own texel. It keeps the same count, slant, length on screen and speed, so a streak
     is a 1.5 px line.
2. **The storm's cast drained the land to one value.** *Done.*
   - By day the Vale goes a dark grey-green, with roads, grass and woods all within a step of each other.
   - On the Winterfold the snow goes lavender.
   - Units hold, but the ground stops telling you anything: where a road runs, where the wood starts, whose ground is
     whose.
   - At night the same cast pushes the Vale violet.
3. **The snowy crowns' shade is near black.** *Done.* On the Winterfold the lit half of each crown is snow and the shaded half a
   solid dark mass with no leaves in it. Against white ground every wood reads as black voids, the heaviest thing in
   any Winterfold frame.
4. **Trunks are still 1×.** *Done.* Under every 4× crown, a trunk is a flat two-tone bar in 6 px steps, with a square foot.
   They're at every wood's edge, on every map. The crown's 4× art is drawn over the doubled 1× stamp, and the trunk
   is the part of that stamp left showing.
5. **The ground was still 1× in places.** This is the painter's, so it was *routed to the maps session*. *Done there, in
   a09c8f6a* (docs/art/production/ground-4x):
   - yards and trampled pads under buildings, with 6 px stair edges and a fringe of loose 1× pixels;
   - the lips of cliffs and high ground;
   - trees' cast shadows on snow;
   - the edges of large patches (dirt on grass, earth on snow).

   The river's ripple was listed too, wrongly. At 4× its crests are cut at the frame's texel (cdf11c15). What read as
   blocks was its broad bands of tone.

**Fine as they are:**
- team rings, which carry the sides at night and in storms as intended;
- the buildings of all six peoples;
- the generated neutral sites (mine, lair, rockfall), crisp enough at this zoom;
- the HUD;
- night without a storm, which reads cool and clear on both maps.

## 1. Rain at the frame's texel

`Renderer.ts`, the blit's rain: the grid is `world × PPU × uDen` instead of `world × PPU`. The cell, length and speed
scale by the density, so nothing changes on screen but the grain.

Main (left) and this (right), a staged fight by a village (the right shot caught a lightning bolt):

| | |
|---|---|
| The Vale, a storm by day | ![](rain-vale-day.png) |
| The Vale, a storm by night | ![](rain-vale-night.png) |
| The Winterfold, a storm by day | ![](rain-winter-day.png) |
| The Vale by day, at 2× | ![](z-rain.png) |

**Perf** (`--storm --scale 6 --uncapped`, alternated, two runs each, load 53 down to 38):

| | fps | Work | GPU | Draws |
|---|---|---|---|---|
| Main | 54.3, 62.3 | 16.6, 14.5 ms | 1.63, 1.65 ms | 46–48 |
| This | 67.1, 71.5 | 13.4, 12.6 ms | 1.63, 1.63 ms | 43–45 |

Even on the GPU. The same hash per pixel, on a finer grid. The fps gap is the load falling through the run.

## 2. An overcast, not a filter

`Renderer.ts`, the storm's cast:
- **Before:** the land lost 38% of its colour, then was multiplied by (0.74, 0.70, 0.90) by day and (0.88, 0.82, 1.12)
  by night.
- **Now:** it loses a quarter, then is multiplied by (0.86, 0.86, 0.91) by day and (0.92, 0.92, 1.04) by night.

The storm still reads as a storm: the rain, the lightning, and a dimmer, cooler, flatter land. But the Vale keeps its
greens and browns, snow stays snow, and a night storm is the night's own cool rather than violet. Team colour and
glows hold whole, as before.

Main (left, with rain 1 already landed) and this (right):

| | |
|---|---|
| The Vale, a storm by day | ![](cast-vale-day.png) |
| The Vale, a storm by night | ![](cast-vale-night.png) |
| The Winterfold, a storm by day | ![](cast-winter-day.png) |
| The Winterfold, a storm by night | ![](cast-winter-night.png) |

**Perf** (`--storm --scale 6 --uncapped`, alternated, two runs each, load 42 down to 34):

| | fps | Work | GPU |
|---|---|---|---|
| Main | 68.6, 72.8 | 13.2, 12.4 ms | 1.63, 1.64 ms |
| This | 65.0, 68.8 | 13.9, 13.1 ms | 1.61, 1.63 ms |

Even: three constants in the shader. The work swings with the load; nothing on the CPU changed.

## 3. Leaves in the snowy crowns' shade

`pixel/trees.ts`. Under snow, the lit half of a crown goes white, so only the ramp's darkest steps were left for the
rest. Two changes:
- `crownHi` lifts the leaves the snow leaves showing by one step;
- the snowy ramp is dimmed to 0.9, not 0.72.

The shaded half of a crown now has leaf clusters in it, and a wood on snow reads as trees, not holes. It is still the
darkest mass in a Winterfold frame, as a wood should be.

Main (left) and this (right):

| | |
|---|---|
| A staged fight at a wood on the Winterfold, by day | ![](crowns-winter-day.png) |
| The same at 2× | ![](z-crowns.png) |
| By night (with 4's trunks) | ![](trees-winter-night.png) |

## 4. Trunks at 4×

`pixel/trees.ts`. The trunks had no 4× art. A broadleaf's and a pine's 4× art was drawn over the doubled 1× stamp, trunk
included. Now the stamp is doubled from before the trunk went on, and the 4× art draws its own:
- `trunkHi`: a column that narrows as it rises, flares at the foot into root wedges, and has wobbling edges, furrows and
  four bark steps lit from the left;
- `limbHi`: on the big broadleaves, two tapered limbs into the crown, lit on their upper side.

The 1× stamp is unchanged.

Main (left) and this (right):

| | |
|---|---|
| A wood's edge by a village on the Vale, by day | ![](trunks-vale-day.png) |
| The same at 2× | ![](z-trunks-vale.png) |
| A wood on the Winterfold, by day (with 3) | ![](trees-winter-day.png) |
| The same at 2× | ![](z-trunks-winter.png) |

Each kind of tree, plain and under snow, drawn in Node:

![](trunks-sheet.png)

## Checks for 3 and 4

The trees' 4× art changes; the atlas, its batch and its cells don't.
- `--wood --map winter` stalled under load, with no output after 2 h 40 min.
- So both fixes were measured together on the standard fight on the Winterfold, which has trees at its edges:
  `--map winter --scale 6 --uncapped`, alternated, two runs each, load 35 down to 31.

| | fps | Work | GPU | Sprite batches | Draws |
|---|---|---|---|---|---|
| Main | 78.0, 65.0 | 11.6, 14.0 ms | 1.47, 1.47 ms | 0.28, 0.34 ms | 52, 48 |
| This | 72.3, 63.6 | 12.6, 14.4 ms | 1.47, 1.49 ms | 0.30, 0.34 ms | 51, 49 |

Even on the GPU and in the batches. The work gap is in the sim step (7.05 against 6.21 ms in the first pair), which
neither fix touches.

## The audit's frames

- [The Vale by day](audit-dsheet-vale.jpg). Rows are the three games; columns are base, base, fight. Four of the six
  were in a storm.
- [The Winterfold by day](audit-dsheet-winter.jpg).
- [Four bases at night](audit-nsheet.jpg).
- [Minute 18's fights](audit-sheet-m18.jpg): as they fell, already night (left), and at mid-night (right).
