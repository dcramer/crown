# r28: what's still drawn at 1× beside the 4× art (2026-12-13)

The ground and the water are now at the frame's own texel (the maps session: 78990718, cdf11c15), so the field's
remaining coarse things stand out. This round lists them from real games and redraws them at the units' grain, in code
and in existing batches (no new per-instance meshes).

**How they were found.** Three spectated games on hard (Wellwrought vs Gnash, Company vs Rimeswarm, Empire vs Night
Elms, seeds 31 to 33), each shot at the opening zoom (6× at 1080p) at minutes 8 and 16, the camera on the biggest
fight (`spec-*.png`). Each suspect was then checked at 3× and traced to its code.

The texel ladder, in texels a world unit (at 6×, a texel is 48 / n screen px):

| Texels a unit | Screen px a texel | What |
|---|---|---|
| 32 | 1.5 | units, the 4× towns, trees, blood, scorch, the ground's fine layer |
| 16 | 3 | the men's own art pixel: their sprites, rubble, the Rimeswarm's husks, impact sprites |
| 8 | 6 | **before:** bones, a wrought's wreck and oil leaks, and every prop painted into the ground |

## Found, ranked by how much of a game's screen it takes

1. **Upright props painted into the ground.** *Code; done.* Stumps, fallen logs, bushes and shrubs by every wood;
   fences, the villages' clutter (cart, sacks, signpost, standard), milestones, cairns, peat stacks and stone rows.
   The ground's fine layer leaves stamps whole, so they stayed 6 px blocks with a black outline, next to 4× trees.
   - They now stand as sprites in the woods' batch (TreeSprites), sorted with the units by their foot, with only
     their cast shadow still painted.
   - Stumps, logs, bushes, shrubs, fences, the villages' sacks and standard carry art drawn at 4 texels an art pixel:
     - a bush is a small crown, in leaf clusters by `crownHi`;
     - stumps have furrowed bark, a cut face of rings, and roots that taper out;
     - logs are a round section ridged along, with moss on top and rings at the cut end;
     - fences have rough-hewn posts and split rails, sagging, grained and pegged;
     - the sacks are two grain sacks tied at the neck against a hooped barrel (at 1× the three ran into one grey boot);
     - the standard's cloth hangs in folds, torn and frayed at its foot.
   - The rest (the cart, the fingerpost, milestones, cairns, peat, stone rows, charred boulders) are Scale2x'd for
     now: half the block size, smoothed diagonals. **Next:** 4× painters for these.
2. **Bones, a wrought's wreck, its oil leaks.** *Code; done.* All three were stamps at 8 texels a unit. They're now at
   the men's own pixel (16), so a corpse crumbles into bones of the same grain:
   - a new bones painter (`pixel/bones.ts`): a skull on its side, a long bone, broken ribs and loose bones, four heaps;
   - `wroughtRemains`, with its plate, chips and edge grown to the new size.
   - **A bug found on the way:** a fallen man's blood pool was laid up to 0.2 units south of his bones, and decals
     draw north to south, so the pool covered the bones about half the time (on main too). The pool now always lies
     north of them.
3. **Flat doodads still painted at 1×.** *Code; next round.* Tithefields banks and craters, Wheelfen boardwalks, lair
   bones, vein spoil, field walls, ruins' foundations, fallen pillars, beast bones, vents, the Wheel. They lie flat,
   so as sprites they'd stand up wrongly. They need a fine painted layer: the ground shader's, or a stamp pass at the
   texel. That's the painter's owner's call (the maps session).
4. **Boulders.** *Corrected in r29:* every theme had generated boulders (64 px, `public/gen/trees/`), not our 1×
   Scale2x'd; but they read as blobs at about twice our pixel. r29 draws them in code at 4× (../r29).
5. **The order ping** (the ring a right-click leaves) was a 32-texel ring shown up to 2.6 units wide: 12 texels a unit,
   in uneven blocks. It's now drawn at 84. *Done.*
6. **Mountain faces** (a range at minute 8) are cut at the fine texel at their edges, but inside they're broad flat
   planes with a few streaks: coarse in a different way. *Routed to the maps session: texture, not density.*
7. **Fine already**:
   - blood, scorch, Starfell's burns (32);
   - rubble and the Rimeswarm's husks (16, the men's pixel; r23);
   - impact and death sprites (on the men's grid);
   - smoke and dust (r23);
   - waypoint lines and the selection's marks (screen-drawn);
   - projectiles (MiniWorld's 16 px, on the men's grid: small, and they move).

## Plates

Main on the left, this round on the right, at 6×.

| | |
|---|---|
| Remains laid at the same spots on both, by day and night (bones in their blood, wrecks, oil) | ![](remains-day.png) ![](remains-night.png) |
| The same at 2× | ![](zoom-remains-day.png) ![](zoom-remains-night.png) |
| A wood's edge on the Vale (bushes by the wood, as sprites at 4×) | ![](wood-vale.png) ![](z-wood.png) |
| A village (sacks and standard at 4×, the cart and fingerpost Scale2x'd) | ![](village.png) ![](z-village.png) |
| Each prop at 1× and at 4×, at the opening zoom | ![](props.png) |
| The audit's captures (this build before the redraws) | ![](spec-well-horn-m8.png) ![](spec-well-horn-m16.png) ![](spec-coin-rime-m16.png) ![](spec-crown-wild-m16.png) |

## Checks

Load was 28 to 70 during this round, so every A/B alternated builds in one run and is a rough read. Main is
563b0671's build, served as a preview beside this branch's.

- **Remains** (the night fight, 2×, load 57 to 62): main 64.4 fps, 13.5 ms of work; this 62.4 fps, 13.8 ms. GPU
  1.71 ms on both, 56 to 66 draws. Even: the same decal batch, bigger textures.
- **Props as sprites, 1× art** (`--wood --scale 6 --uncapped`, the Vale, load 33 to 47): main 20.3 fps, 47.1 ms of
  work; this 18.3 fps, 52.2 ms. The sim step is 36 to 46 ms of that and swung by 8 ms run to run.
- **The same with 4× art** (load 28 to 30): main 21.1 fps, 45.7 ms; this 22.7 fps, 42.5 ms. Sprite batches 0.54 to
  0.63 ms on main, 0.52 to 0.57 here; GPU 1.79 to 1.94 ms on both; draws 52 to 61 on main, 57 here. No measurable
  cost: the props join the woods' one instanced batch.
- **Startup** (`--startup`, two each): cold, main 5.72 s and this 5.48 s; warm, 4.84 s and 4.86 s. The 4× art
  folds into the atlas after the first frame, as the trees' does.
