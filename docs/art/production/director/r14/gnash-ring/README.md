# Round 14: the Gnash's blood ring as a pulse of teeth, not a range circle

From the round-14 fight pass: the Gnash's spell ring (Blood Drum, Bloodrage, the Rite and Kesk spells, the fireball) was
a solid three-pixel zigzag in saturated blood with a dark rim. It stayed whole for most of its 1.6 s. At 1× it read as a
UI range circle laid over the melee, louder than the fighters inside it (`in-a-fight-main-2x.jpg`, three frames 350 ms
apart). The other five peoples' rings are thin and dashed, and they read fine.

With the Gnash owner's OK, in `src/fx/spellFx.ts` (style 1): the teeth stay, as the Gnash's mark against the others'
dashes and ticks. Now they are two pixels thick, each tooth set apart from the next. The dark rim shows only while the
ring spreads, and the ring starts breaking up at 0.35 of its life, not 0.5. Its life is still 1.6 s; give RITE 1.0 if
it still dominates.

- `blood-ring-1x.jpg`: Blood Drum, Bloodrage and Kesk's Loan cast together, at 150, 450, 800 and 1200 ms. Main at night
  on top, then the branch at night and by day.
