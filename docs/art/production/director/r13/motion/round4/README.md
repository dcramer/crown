# Round 13 motion, round 4: the Fire Beadle walks

Round 11 found the Council sapper gliding on one walk pose. Its six legs swung ±1 px under a shell that hid them, so side-on nothing moved: drawn feet covered 1 px a cycle against 12 px travelled (sweep `ratioW` 12).

`councilUnits.ts` `beadle`: the legs walk in two tripods, each foot planted three frames and sliding back a quarter stride a frame, then lifted forward. Side-on, the end legs reach past the shell's rim (the far side's a row up, from the other tripod), as the head-on legs already did. The shell, cistern, plates and colours are unchanged.

| | walk frames distinct | foot travel | slide | steps/s |
|---|---|---|---|---|
| main | 3 | 1 px | 12 (glides) | 2.45 |
| branch | 4 | 13 px | 1.11 | 2.04 |

- `fire-beadle-frames-8x.png`: all eight facings' walk frames, main left, branch right.
- `fire-beadle-ingame-2x.png`: in game at 4× zoom, columns main E, branch E, main SE, branch SE.
- Stature unchanged. teamcheck and `--cb`: 0 flagged.
