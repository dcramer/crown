# The Empire's outline pass (r13)

The shapes from docs/factions/DISTINCTNESS.md "The outline pass", in flat black, against pass 4b (795a43da). Outline and pose only: the roster, stats and mechanics are the same, the 4b palette is mapped onto the new shapes, and the 4c rulings are folded in (the head band is the Villein's alone; the bowmen keep the cross only).

- `crown-black-<unit>.png`: per unit, idle, two walk steps, the attack's wind-up and hit, facing S, SE and E, at 1x and 4x; 4b above, this pass below (`tools/audit/anim-strips.mjs --black --only <key> --frames idle,w1,w3,a1,ah --before <4b>`).
- `role-row.png`: one of each role, idle at 4x on one ground line, S over E (`--row`); main 1d3fae14 above since the blind-read fixes (as `crown-black-worker.png` and `crown-black-lionknight.png`).
- `packed-fight.png`: an Archer, a Longbowman or a Crossbowman, and a Monk behind two ranks of the line, at 4x, S and E, idle and hit; 4b above.
- `colour-row-4x.png`, `colour-row-4x-night.png`: the role row in colour, idle at 4x on role-row.png's ground, S over E, main (1d3fae14) above and the branch below, each sprite through the game's own screen grade by day and at night.
- `isolde-vs-cavalry-4x.png`: Isolde beside the Scout and the Paladin, S, SE and E, by day, at night and in flat black.
- `ingame-day.png`, `ingame-night.png`: the roles in a row and a packed fight in a real game at the Castle Age. Re-shot on 8f313837. `recog-size.mjs --lineup --strip` found nothing on screen here: its open-ground spot lay under the shroud.

The shapes:
- Villein (fixed after the first read): bent about 22° at the waist, the torso mostly upright and the head just ahead of his toes (bent near level, he was a four-legged beast at SE and E). The sack rides high, its foot above his hips and its top 5 px over his hat (19 px with it, his body 14 to the line's 20); one plain flat brim with no dark tips; swung from the shoulder to the ground at work. After the blind read (he read as a crossbowman): the mattock rides head-down inside the sack's outline, and the sack is a lumpy load tied at the neck with a turnip's top in its mouth, drab olive-brown (saturation on the Empire is team colour's, and green is the Elms'); from behind it is slung over his left shoulder.
- The line: the kite forward. The Longer Swordsman (`melee:3`, fixed) carries his two-hander low over the kite's rim to his shoulder at idle and walk; only the wind-up lifts it.
- Archer: side-on, the recurve out level from the shoulder, the quiver's arrows fanned behind; span 2.9x his shoulders (SE), 2.3x (E). Facing S (fixed): one point on top, the hood; the recurve a D with its string out at arm's length on one side, the quiver behind that shoulder.
- Crossbowman: the stock levelled at the shoulder, the prod across its head; 2.9-3.0x (SE).
- Longbowman: a stave taller than he is held out at arm's length, a tall-crowned hat; 2.8-3.0x (SE).
- Monk: the tallest man on foot (23 px of body), a bell habit to the ground, the crook a head over him, lifted and planted.
- Cavalry: a level horse in stride with the lance upright and its pennon high; it comes down and levels well past the horse's head.
- Powder Sapper: a man leaning 31° behind a one-wheeled barrow longer than he is tall (27 x 18 px, 1.5); the wheel turns as he pushes, he tips the keg out at the wall and runs. Facing S (fixed, a lesser read): the wheel under the keg before his legs and the handles out to his hands.
- Trebuchet: unchanged.
- Dame Isolde (after the blind read, where she read as cavalry): her greatsword raised about 45° forward, nothing upright; a caparison of her own, white with the side's cross, hung to the fetlocks under a dagged gilt hem; a larger plume. The cape is unchanged.

Heights moved (src/core/stature.ts): cavalry 3.875 to 4.625, Monk 3.875 to 4.375, Sapper 3.375 to 3.875, Longbowman 3.375 to 3.875.
