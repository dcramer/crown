# Round 16: what still looked bad (the coordinator's audit)

The coordinator took 1080p captures of AI-vs-AI games, around 7 and 11 minutes in, for all six peoples. This round
fixes the worst things they showed. Every plate below puts main on the left (or above) and the branch on the right
(or below).

## 1. The side's colour as paint, not placeholder blocks

**The Supreme Council.**
- **Plates.** Its enamel plates were near-flat squares of one team step, and read as placeholder paint at play size
  (`enamel` in `src/pixel/hero/well.ts`). Each plate now has:
  - a bronze rim lit along its top and left;
  - enamel lit along its top and left;
  - on a plate broad enough, the Council's ring struck into the middle in the ramp's dark step: a hollow 3×3 square
    that echoes the Parishield's and the Cloister's rings, and is never lit, because the slot stays a wrought's one
    light (the owner's rule). A plate too small for it stays plain.
  It reads as a crest.
- **Chest plates.** The walkers' chest plates (`plate` in `src/pixel/councilUnits.ts`) have a lit top row and a sunk
  stud.

**The Gnash.** Their dye (`hero/gnash.ts`) was a Bayer dither between team steps, which read as a diagonal hatch.
- It is now clean bands of the ramp (`dye`).
- Hides turn more from left to right and from top to bottom.
- The Power Drum's band goes round its drum, with a lit lip and a dark seam.

**Weathering, all weathered peoples** (the Empire, the Gnash, the Council). The bake-time weathering
(`src/pixel/weather.ts`) dithered soot, mud and stains over small team pieces. Team paint is now left clean; the
Companies, drawn worn and never weathered, always kept theirs clean.

**Audit.** `tools/audit/teamcheck.mjs` flags 0 of 156 sprites, with the usual side colours and with `--cb`. The Council's first bevel, a dark right edge and foot,
sat too near one side's colour at night on the Wellspring, so the broad plates keep only their light edges.

Plates:
- `council-buildings-3x.png`, `gnash-buildings-3x.png`: the sprites at 3×;
- `council-base-{day,night}-{1x,2x}.jpg`: the Wellhouse, the factories, Mech Masons and Parishields;
- `gnash-base-day.jpg`, `gnash-base-night.jpg`: a base at play size.

## 2. The Hand of Gnash's fist

The bronze fist on its roof was four straight dithered columns, and read as timber. Each finger is now a rounded bar
lit from the upper left:
- it turns darker as it curls under to its tip;
- it is parted from the next by a dark crease;
- it has a shine on its knuckle and a glint at its middle joint.
The thumb is a thick lit form folded across the fingers, with a bone nail. Deep in the creases a few green-brown
pixels tarnish the bronze (the Gnash owner's touch). The silhouette and size are unchanged.
Plate: `hand-of-gnash-6x.png`.

## 3. The Council's build beams

The coordinator read the bright green lines across the works as power lines. They are the Ingeneers' build beams
(`src/fx/Beams.ts`), lit whole in a bright ley step, and they looked like a rendering fault. The line between pulses is
now a dark ley thread, and the white-hot pulses still run down it to the work. Only a uniform's colour changed: no
draws were added and the shader is the same. Plates: `council-beams-day.jpg`, `council-beams-night.jpg`.
