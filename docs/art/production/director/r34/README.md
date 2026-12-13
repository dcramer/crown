# r34: the player's seat (2026-12-13)

Every round before this one judged spectated frames with the map revealed. A player never sees those: they play in
fog. The showcase's HUD frame (../../../showcase/2026-12-13/12-hud-fight.png) showed what only fog draws. The edge of
explored-but-unseen ground stepped in big blocks, the coarsest thing left in a player's frame.

## How the plates were taken

The plates are from a played skirmish from side 0's seat, in its own fog: Empire vs Gnash, the Vale, seed 41, hard.
- A hard computer plays our side. It is handed the seat at the 60th step, before anyone could give an order, so every
  build plays the same game.
- The game is stepped and drawn by hand to fixed moments: 12:40 by day and 18:20 at night.
- The camera is on our unit farthest from home, where the sight edge is.
- The HUD and minimap are hidden.

A/B plates are main and this build at the same moment. **Main is always on the left.**

## 1. The fog's edge at the units' grain

The change is in `render/FogView.ts`, the fog overlay's shader. It is view only: the sim's sight is untouched.
- **Where it was cut.** The overlay was cut at the 1× art pixel, in clumps of 2 and 4. At the opening zoom that is 12
  and 24 px blocks.
- **Where it is cut now.** At the frame's own texel, read from the screen's derivative. That is 32 a world unit at
  the opening zooms, 16 at 2× and 3×, and 8 at 1×, so it follows the zoom with no wiring.
- **How the edge breaks up.** In clumps of 4, 2 and 1 fine texels, in a band about a quarter as wide as before. It
  reads as a ragged line with a few crumbs.
- **The slow wobble** keeps its shape in world terms, so remembered edges stay irregular.

Two passes that didn't land:
- Single texels over the old, wide band read as airbrush spray.
- A band of 0.06 read as a hard, clean line. The landed band is 0.10.

| | |
|---|---|
| By day, at the opening zoom | ![](fog-day.jpg) |
| The same, the right-hand edge blown up 2× | ![](fog-day-zoom.png) |
| At night | ![](fog-night.jpg) |
| The same, the top left blown up 2×: the shroud above, the veil, then sight | ![](fog-night-zoom.png) |
| At 3×, where the fog is cut at 16 texels a world unit | ![](fog-s3.jpg) |

**Perf.** `tools/perf-scene.mjs --scale 6 --uncapped`, the Vale's 600-unit fight, production builds alternated, load
29–31. perf-scene reveals the map, but the overlay still runs its shader on every fragment before it discards.

| | fps, main | fps, this | Work, main | Work, this | GPU, main | GPU, this | Draws |
|---|---|---|---|---|---|---|---|
| Day, 3 runs each | 73.7, 65.9, 70.1 | 73.6, 77.2, 73.0 | 12.3, 13.7, 12.9 ms | 12.3, 11.8, 12.4 ms | 1.62–1.79 ms | 1.62–1.77 ms | 44–56 both |
| Night, 2 runs each | 77.0, 76.7 | 64.0, 74.7 | 11.7, 11.8 ms | 14.2, 12.2 ms | 1.63, 1.64 ms | 1.62, 1.64 ms | 47–55 both |

- The GPU and the draws are even: the same mesh and pass, a few more instructions.
- fps and main-thread work swing both ways with the load. Nothing on the CPU changed.

## 2. The player's-seat pass: what else only fog shows

I shot the same played game again with the HUD on (the minimap on the live frame loop): the base at 4:00 and 8:40 (night), the
front at 12:40 by day and 18:20 at night, a remembered enemy base, and the 1× view. Findings, worst first:

1. **The fog's edge.** *Done, above.*
2. **Woods and tall buildings at the shroud's edge.**
   - The overlay lies flat on the ground. So a tree or a tall building standing on explored ground loses whatever
     of it rises over unexplored ground behind it: crowns and towers are cut off along the shroud's line.
   - The veil on each sprite's own material is already read at its foot. The overlay is what cuts it, and fixing
     that needs the sprites' feet in the overlay pass (a mask), not a shader constant.
   - A candidate for the next round.
3. **The minimap's remembered ground.**
   - The minimap's fog is right: its layer matches the fog state tile for tile, and the sight patches are bright.
   - Remembered ground is only a step lighter than unexplored over the Vale's dark woods, so a player's scouting
     barely shows. It is a small tuning, worth a look with the HUD's owner.
4. **Remembered enemy buildings.** Fine. They stand veiled and darker where they were last seen, and their units are
   gone.
5. **The 1× view.** Fine. The explored corridor reads clearly against the shroud.

**Not fog, but found from the seat.** An Empire building under construction (the scaffold stage) is drawn at 1×
and doubled: 6 px blocks at the opening zoom, the coarsest thing in its frame. r33 judged construction in motion but
shot only the barracks' stages. Next round's first candidate.

| | |
|---|---|
| A Gnash gunner in our sight at the veil's edge at night, this build | ![](seat-night-edge.png) |
| A remembered Gnash base, 12:40 | ![](seat-remembered.jpg) |
| The minimap on the live loop, every 100 ms at 8:40 (night) | ![](seat-minimap.jpg) |
| The scaffold stage of an Empire site at night, blown up 2× | ![](seat-site.png) |
