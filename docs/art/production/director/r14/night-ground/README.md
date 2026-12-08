# Round 14: moonlight pools stop lighting a lilac sheet

From the round-14 pass, at the coordinator's note: at night an Elms base still sat on a pale lilac yard after the
Moonwells fix. That was the halls' and ancients' silver pools on brown dirt. A near-white light was mixed in as
strongly as a torch, with its own core added on top, so a brown yard (day 83/71/58) came out lighter at night than by
day (112/102/112). It also kept half the dirt's red, which read as lilac against the blue moonlit field.

In `render/Renderer.ts`, the night lamp pools:
- under a cool light (the Elms' silver, the Council's ley, the Mouth's violet), the ground keeps a fifth of its own
  colour, not half;
- a near-white light (moonlight) mixes in at 0.55, not 0.9, and adds less of its own core.

Amber torchlight is unchanged. At 1× the Elms base's lilac pixels go from 10,445 to 5,678. The wells and halls stand
clearer, and the base still reads moonlit.

- `elms-night-1x.jpg`: main left, branch right.
- `council-company-night-1x.jpg`: the Council and the Company at night, main left and branch right, to check the teal
  grid and the amber yards still hold. (The games differ a little from page to page; the light is what to compare.)
