# The Empire's outline pass (r13)

The shapes from docs/factions/DISTINCTNESS.md "The outline pass", in flat black, against pass 4b (795a43da). Outline and pose only: the roster, stats and mechanics are the same, the 4b palette is mapped onto the new shapes, and the 4c rulings are folded in (the head band is the Villein's alone; the bowmen keep the cross only).

- `crown-black-<unit>.png`: per unit, idle, two walk steps, the attack's wind-up and hit, facing S, SE and E, at 1x and 4x, before above (`tools/audit/anim-strips.mjs --black --only <key> --frames idle,w1,w3,aw,ah --before <url>`); `crown-black-worker.png` and `crown-black-lionknight.png` re-shot for fix 2 against main c59fa5ec.
- `role-row.png`, `packed-fight.png`, `ingame-day.png`, `ingame-night.png`: the outline pass's (main 1d3fae14 and 4b above; re-shot on 8f313837).
- `colour-row-4x.png`, `colour-row-4x-night.png`: every Empire unit idle at 4x in colour, S over E, through the game's grade by day and at night; main c59fa5ec above, the branch below.
- `isolde-vs-cavalry-4x.png`: Isolde beside the Scout and the Paladin, S, SE and E, by day, at night and in flat black, main above, with her measures.
- `villein-3x-day-night.png`: the Villein at 3x beside the Man-at-Arms and the Company's Pikeneers, idle and two steps, S, SE and E, by day and at night; main above.
- `villein-brim-3x.png`: his head at 3x and at 12x, flat black and colour, S, SE and E, the brim's ends boxed and its centre row ruled; main above.

**Fix 2, after the empire9 read** (the Villein's people read fell 13 to 7 of 14 at 3x; Isolde's read didn't move):
- Villein: head-on his head sits on the collar, not sunk to the chest, and the belt is gone from his front, so the undyed linen and its cross run from the collar to the hem (S and SE), the sack behind; it had hidden all but two rows. The straw brim droops: its ends a row under its middle in every frame facing S, SE and E (main: level in all 15). The lashed mattock stays upright inside the sack, its iron slanting at the foot, never a level bar.
- Isolde: drawn whole at 1.15 (`ISOLDE_SCALE`), horse and rider together: her horse 42 px to the cavalry's 30 (1.40x), 40 px hoof to helm to their 27-28 (1.43-1.48x), plume, crest, lance and sword left out. Stature 5.375 to 6.125, 1.32x the cavalry's 4.625: the cavalry's canvas carries 7 rows over the rider for the lance, so its stature isn't the horse and rider (1.21, stature 6.5, drew her 1.47x long and 1.54-1.59x tall, over the hero's 1.5).
- Rolecheck (crown, 146 pairs, main to branch): 0 flagged. Villein closest to the Longer Swordsman, sil 0.332 to 0.334; to the Militia and Man-at-Arms 0.31-0.33 to 0.36-0.38. Isolde against the cavalry 0.41-0.49 to 0.60-0.66.
- The Villein against the Company (every unit, idle, closest facing): Triflemen 0.237 to 0.327, the Ribald gun team 0.398 to 0.339, the Lairbreaker 0.433 to 0.429; the Pikeneers 0.381 to 0.441, Nell 0.643.

The shapes (the outline pass; DISTINCTNESS.md "The outline pass" has the rules):
- Villein: bent about 22° at the waist under a lumpy tied sack riding high, drab, slung over his left shoulder from behind; swung from the shoulder to the ground at work.
- The line: the kite forward; the Longer Swordsman's two-hander low over its rim. Archer, Crossbowman, Longbowman: a span 2.3-3.0x the shoulders. Monk: the tallest on foot, a bell habit, the crook a head over him.
- Cavalry: a level horse in stride, the lance upright. Powder Sapper: leaning 31° behind a barrow longer than he is tall. Trebuchet: unchanged.
- Isolde: the greatsword raised about 45° forward, nothing upright; her own caparison to the fetlocks under a dagged gilt hem; plume and cape.

Heights moved (src/core/stature.ts): cavalry 3.875 to 4.625, Monk 3.875 to 4.375, Sapper 3.375 to 3.875, Longbowman 3.375 to 3.875; fix 2, Isolde 5.375 to 6.125.
