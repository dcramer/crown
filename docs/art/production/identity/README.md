# Art drawn from IDENTITY.md: the order of work

Each people is redrawn from its sheet in docs/factions/IDENTITY.md in two stages, with the coordinator's review between:
- stage 1, every look's first figure (units turned to eight facings, buildings drawn once) with the lineups and crowd plates;
- stage 2, the walk and attack clips, then landing on main.

Each people's progress is in its own folder here (`coin/`, `crown/`, `horn/`).

## Done

- **The Company** (`coin/`): stages 1 and 2, landed 2026-12-09. Its squads wear one look each until the reset.
- **The Empire** (`crown/`): stage 1 drawn 2026-12-09, stage 2 (the clips) landed 2026-12-10, and 17 of its 19 buildings at 4× (the Castle and Bombard Tower still at 2×).

## The redraw, restarted 2026-12-10

The user chose to start now rather than wait for the 2027-01-08 reset ("Start it now", 2026-12-10). The Empire's
stage 2, its buildings at 4× and its views from behind are done. The coordinator's order since 2026-12-10, once the
procedural ground repaint landed: the biggest gap on screen is whole peoples in the old art beside the new Empire, so
the peoples get all the subscription's generations (the hold for the generated ground, item 8, is released):

1. **The Gnash** (`horn/`): stage 1 with its buildings at 4×, review, stage 2. It is the Empire's default foe
   (`e=horn`), so every first game shows it beside the new Empire.
2. **The Council**: stage 1 with its buildings at 4×, review, stage 2.
3. **The Night Elms**: the same.
4. **The Rimeswarm**: the same.
5. **The Company's stage 3** (the list in `coin/README.md`), last: polish on a people already redrawn. Its looks are
   drawn and turned (140 generations, parked on the branch `claude/coin-stage3`); the clips are left.

Stop when the subscription's generations run out; what is left waits for the 2027-01-08 reset. The $13.42 credit is
not touched without the coordinator's say.

For the new scale (units at half the field's scale, 2026-12-09; [the plates](../director/r22/scale/README.md)):

7. **Buildings at 4× density.** A unit's generated texel is 1/32 of a world unit, a building's 2× texel 1/16. At 4×,
   buildings match the units texel for texel (1.5 screen pixels at the opening 6×), and the frame already draws at
   density 4. Redraw each people's buildings at 4× as its stage 1 comes up, not as a separate pass. This is the
   near zooms' density fix: the user found the game "visually awkward, not obvious its competitive to something like
   AOE2" (2026-12-10), and today's 1× building art (4×4 frame texels an art pixel) beside the 2× units shows as big
   chunky pixels on a hall at 10×, and still at 6×.
8. **Generated ground.** Tiles per terrain, picked by today's layout map (`PixelTerrain`), at 2× or better so the
   ground's features sit at a man's size. A 2× painter in code was ruled out: one 8192² texture is about 256 MB and
   four times the paint time.

Credit: PixelLab bills its USD credit by use once the subscription's generations run out, about $0.035 for a Pro Flash
image (the Empire's 31 images and nine turns cost $0.89). Stop at about $1 left; sessions never buy more (the user tops up themselves).
