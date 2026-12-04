# The Empire's outline pass (r13)

The shapes from docs/factions/DISTINCTNESS.md "The outline pass", in flat black, against pass 4b (795a43da). Outline and pose only: the roster, stats and mechanics are the same, the 4b palette is mapped onto the new shapes, and the 4c rulings are folded in (the head band is the Villein's alone; the bowmen keep the cross only).

- `crown-black-<unit>.png`: per unit, idle, two walk steps, the attack's wind-up and hit, facing S, SE and E, at 1x and 4x; 4b above, this pass below (`tools/audit/anim-strips.mjs --black --only <key> --frames idle,w1,w3,a1,ah --before <4b>`).
- `role-row.png`: one of each role, idle at 4x on one ground line, S over E (`--row`).
- `packed-fight.png`: an Archer, a Longbowman or a Crossbowman, and a Monk behind two ranks of the line, at 4x, S and E, idle and hit; 4b above.
- `ingame-day.png`, `ingame-night.png`: the roles in a row and a packed fight in a real game at the Castle Age. `recog-size.mjs --lineup --strip` found nothing on screen here: its open-ground spot lay under the shroud.

The shapes:
- Villein: a step under the line (16 px to the line's 20), bent about 27° under a slumped burlap sack (11 rows), a wide flat straw brim, the mattock off the sack and struck into the ground.
- Militia and Men-at-Arms: the line, unchanged (the kite forward).
- Archer: side-on, the recurve out level from the shoulder, the quiver's arrows fanned behind; span 2.9x his shoulders (SE), 2.3x (E).
- Crossbowman: the stock levelled at the shoulder, the prod across its head; 2.9-3.0x (SE).
- Longbowman: a stave taller than he is held out at arm's length, a tall-crowned hat; 2.8-3.0x (SE).
- Monk: the tallest man on foot (23 px of body), a bell habit to the ground, the crook a head over him, lifted and planted.
- Cavalry: a level horse in stride with the lance upright and its pennon high; it comes down and levels well past the horse's head.
- Powder Sapper: a man leaning 31° behind a one-wheeled barrow longer than he is tall (27 x 18 px, 1.5); the wheel turns as he pushes, he tips the keg out at the wall and runs.
- Trebuchet and Dame Isolde: unchanged.

Heights moved (src/core/stature.ts): cavalry 3.875 to 4.625, Monk 3.875 to 4.375, Sapper 3.375 to 3.875, Longbowman 3.375 to 3.875.
