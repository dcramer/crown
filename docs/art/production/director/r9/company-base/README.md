# Round 9: the Company of Zeroes' base

**Brief.** The Company's camp was the weakest of the six bases. Its HQ was a small ridge tent, a wagon and sacks, and at night it sank into the ground. Review shots: `30_base_coin.png` and `53_ley_storm_raging.png`.

**Method.** `tools/audit/base-plate.mjs` stages every people's base in a real game under the real grade, with units moved off:
- `start`: the HQ as dealt;
- `mid`: one plot laid out the same for all six peoples (the second-tier seat and six works).

It shoots each base by day and at night, at 1×, 3× and 4×, on the Vale and the Mire. It also shoots each at 3× with the buildings lifted off. `tools/audit/base-sheet.py` uses those pairs to measure the buildings against the ground they cover:
- **pop:** the mean |ΔL\*| per building pixel;
- **contrast:** the buildings' mean L\* minus the ground's.

It also composes the sheets. Before is main 23ac112; after is this change.

## What changed (`src/pixel/hero/coin.ts`)

- **HQ Camp:**
  - a great command pavilion: a peaked marquee on a king pole, with a scalloped valance in the owner's colour and ochre, canvas walls, guy lines, and an open front on the lamplit map table;
  - the **company standard** on a tall pole: a crossbar banner in the owner's colour with an ochre border and a big coin;
  - the covered wagon drawn up at its side;
  - two lanterns on poles at the door, a cook fire with a kettle on a tripod, and crates and kegs.
- **Fortified Camp:** a laager. A palisade of sharpened logs runs round the back, with the pavilion inside it, the standard on the west corner, two covered wagons either side of the gate, a breastwork of sacks, and lanterns and a brazier in the gate.
- **Counting House:** the standard now flies from the lookout instead of the small pennant.
- **Cook Tent:** a ridge tent with a lamplit door. It replaces the open fly on poles, which read as a prop, and keeps the cauldron and fire.
- Every lamp is a 2×3 lamplight block, and every fire has a white core, so `pixel/lighting.ts` throws their pools into the night light map.
- Unchanged: footprints and the other works. The dead `bellTent` and `stakes` are removed. The stature table is rewritten: Company hall 11.5→12, keep 12.25→12.75, castle 13.5→15.

## Drawn size (art px: bounding box, opaque pixels)

| Building | Before | After |
|---|---|---|
| HQ Camp | 64×91, 2628 | 64×95, 3253 |
| Fortified Camp | 64×97, 3404 | 64×101, 3564 |
| Counting House | 64×103, 4001 | 64×119, 4259 |
| Cook Tent | 32×49, 1100 | 32×50, 1203 |

The other peoples' HQs hold 2888 to 3934 pixels. Most of the HQ Camp's 3253 is now one solid pavilion; before, much of it was a pole and loose props.

## Night and day (3×, the start scene)

| Scene | Before: pop, contrast, area | After: pop, contrast, area | Others' pop |
|---|---|---|---|
| Mire, night | 14.4, +0.6, 2677 | **16.6**, +3.0, 3504 | 14.3 to 17.1 |
| Vale, night | 20.1, −12.8, 3074 | **20.9**, −10.7, 3742 | 18.3 to 25.5 |
| Mire, day | 17.3, −10.7, 2587 | 19.0, −7.9, 3489 | |
| Vale, day | 25.9, −28.8, 3125 | 25.2, −27.4, 3874 | |
| Mire, mid plot, night | 15.2 | 15.3 | 16.3 to 18.8 |

The mean L\* over the whole view changed by less than 1 everywhere. The lamps light the yard; they don't brighten the map. All numbers are in `numbers-before.json` and `numbers-after.json`.

## Sheets

- `six-*-before.png` and `six-*-after.png`: the six peoples side by side.
- `coin-*.png`: the Company only, before on top or on the left.
- `sprites-before-after.png`: the sprites, before on top.

## Verdict by eye

- **1×:** the HQ is now a building, a tall pavilion with a banner, and it stands with the Empire's town hall and the Council's Wellhouse in the six-peoples sheet.
- **Night on the Mire:** it no longer dissolves. The valance, the dark door, three lamps and the fire mark it. It is still mid-valued canvas, so it pops less than the Empire's black timber.
- **Mid plot:** the Cook Tents now read as tents, not cauldrons.

## Still open

- Mid-plot night pop on the Mire (15.3) is the lowest of the six. The Watch Wagon, Armourer's Wagon and Bolt Yard are unchanged and stay light on mass.

## Gates

- typecheck: pass.
- `npm test`: 235 pass.
- teamcheck: 156 sprites, 0 flagged.
- determinism ban, sim boundary and `tools/determinism.mjs`: pass.
- Perf at night (main vs this change): 58.0 vs 58.1 fps, work 11.2 vs 10.8 ms, 46 vs 47 draws.
