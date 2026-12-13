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
2. **The Council's and the Gnash's team cloth is one flat step.** *Routed to the PixelLab session.*
   - The generated buildings' team paint is traced onto the team ramp's six steps. The Council's sits 77% on the
     lightest step, and the Gnash's 55%.
   - So their banners and hides are flat salmon (or pale-blue) slabs, unshaded beside stone and timber shaded
     throughout, and the loudest thing in either base.
   - The Empire (29%), Rimeswarm (11%) and Company (11%) spread theirs over the ramp, and their cloth folds.
   - The pipeline already has the fix: process.mjs's `shade` re-steps a building's team field as hung cloth.
3. **Fights on snow kick up brown earth.** *This round, 1.*
   - Dust (hooves, charges, a fall, a blast) is one fixed earth brown on every map.
   - On the Winterfold a big fight churns a brown stain over clean snow, the dirtiest mark in any winter frame.
4. **The village is drawn at half grain.** *Routed to the PixelLab session.*
   - Villages are generated at 4× (public/gen/neutral/village-0.png), but redrawn from the 2× sheet. The thatch is in
     3 px clumps and its outline steps.
   - So it reads coarser than the men fighting through it. Villages are where fights happen, ten to a map.
5. **A lightning flash turns the land mauve.** *This round, 2.*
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

## The audit's frames

Columns are day, night and storm.
- [Bases, the Vale, minute 18](audit-bases-vale-m18.jpg): two rows a game, each side's hall.
- [Bases, the Winterfold, minute 10](audit-bases-winter-m10.jpg).
- [Staged fights, the Vale](audit-fights-vale.jpg) and [the Winterfold](audit-fights-winter.jpg).
- [The screens](audit-screens.jpg): loading, room, menu, codex, settings, end screen.
