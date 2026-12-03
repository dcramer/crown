# r9: the Ultimates read as game-enders

The Galvanic Colossus (Council), the Great Tusker (Gnash) and the Overmaw's Hand (Rimeswarm) were drawn at about champion size: the Hand was shorter than Hild, and the Colossus was a thin 22 px in profile. Each is now the largest non-building on the field, with its own silhouette and value structure, and a titan's death lasts longer and lands bigger.

## Sheets

On every sheet, before is on the left or top and after is on the right or bottom.

- `lineup.png`: every people's cavalry, champion and biggest unit, side by side at 3×, by day and at night, with the titans selected.
- `colossus.png`, `tusker.png`, `hand.png`: each Ultimate in a real fight (`tools/audit/ultimate-plate.mjs`) at 4×, 3× and 1×, by day and at night.
- `death.png`: the three dying, at 0.1 to 5 s of real time.

## Drawn size

These are the idle frame's opaque bounds, in art px (8 px = 1 tile).

| Unit | Front, before → after | Side, before → after | Its cavalry (front / side) | Stature (`unitHeight`) |
|---|---|---|---|---|
| Galvanic Colossus | 48×46 → **71×84** | 22×46 → **43×84** | 21×30 / 25×32 | 7.875 → 11.375 |
| Great Tusker | 36×46 → **52×83** (with standard) | 43×38 → **64×71** | 18×30 / 29×26 | 6.125 → 10.375 |
| Overmaw's Hand | 29×34 → **49×62** | 26×34 → **44×62** | 26×19 / 33×20 (a low beast; Hild is 35×40) | 5.25 → 9.625 |

Each titan now stands 2.6 to 3.2 times its people's cavalry, and 1.5 to 2 times the tallest champion. `STATURE=write npm test -- stature` changed only these three rows. No footprint, radius or rule was touched.

## What changed

- **Colossus** (`councilUnits.ts`: `colossusSpec(k)`). The Colossus is drawn at 1.45× and has become a walking ley engine:
  - a bronze reactor drum on its back, which gives the profile depth;
  - ley coil masts whose rings pulse in turn.
  - The scaffold in the 3-tile site (`colossusSpec(1, false)`) keeps the old size with no engine, because its teal ley read as seat 7's team colour.
  - `fall()` scales its lean to the height, so the wreck topples rather than slumps.
- **Tusker** (`gnash/beasts.ts`). The style-frame mammoth is drawn at 1.5× with:
  - the howdah;
  - a bone war standard flying a team pennant;
  - a tusk finial.
  - The gunners still fire from `height * 0.9`.
- **Hand** (`rimeUnits.ts`). The Hand is drawn at 1.8× on new ramps:
  - graphite flesh with violet-black shadows and a lilac rim;
  - glowing veins running from the wrist out to each finger, with a bead travelling along them (this is the living sheen);
  - fingers that curl while idle;
  - the Mouth's eye in the palm.
  - The shadow ramps were desaturated until teamcheck passed against seat 4's royal violet.
- **Death** (`sprites.ts` `TITANS`, `Looks.ts`, `ultimateFx.ts` `titanFalls`, plus a one-line pass-through in `Effects.ts`). The die frames play over 1.5 s instead of about 0.4 s, and the body fades from 2.2 s instead of 0.6 s. As a titan falls it gets an effect in its people's colours: blood for the Tusker, ley for the Colossus, maw for the Hand. A second later comes a ground slam: a ring of dust, chips and a heavier shake.

## Verdict by eye

These were judged on the real GPU.

- **4× and 3×:** all three tower over the fight and each reads as its own thing:
  - the Colossus as a tall bronze tower with teal coils;
  - the Tusker as a broad brown mass under the standard;
  - the Hand as a near-black fist with lilac veins.
  - The Hand no longer reads grey, by day or at night.
- **1×:** they are the biggest shapes on screen. Within its own fight each titan's value structure is distinct (bright coils, a mid-brown hulk, a dark mass with a cool rim).
- **Deaths:** these read as an event. The topple, then the slam ring.
- **Attacks:** these still read. Swings, the tusk gore and the Hand's slam keep their frames.

## Other peoples

None was undersized, so no fourth unit changed.

- The other peoples' ultimates are not units: the Wonder is a building, Starfell is a spell, and the Company's call-in is a set of squads.
- Champions are 27 to 42 px tall. None is a game-ender, and none should outsize the titans.

## Still open

- **Selection mark:** the ring stays at the sim radius, so on a titan it sits round the feet and is narrower than the sprite. The HP bar does rise with the stature. If the ring should scale with drawn width, that belongs to whoever owns `SelectMarks.ts`. It was not edited here.

## Gates

| Gate | Result |
|---|---|
| typecheck | clean |
| `npm test` | 231 pass (art and stature included) |
| `determinism:ban`, `sim:boundary`, `tools/determinism.mjs` | pass |
| teamcheck | 0 flagged of 156 sprites |
| smoke | pass |

Perf A/B (`perf-scene --night`, two runs each):

| Build | fps | Main-thread work | Draws |
|---|---|---|---|
| main | 48.9 | 13.2 ms | 41–50 |
| this change | 49.9 | 13.5 ms | 44–46 |

The difference is within run-to-run noise.

## Reshoot

The capture scripts live outside the repo, in the session scratchpad (`r9/ult/`):

- `lineup.mjs`: the lineup, the titans selected, and the death sequence, which unpauses the game and waits in real time;
- `shoot.sh`: runs `lineup.mjs` and `tools/audit/ultimate-plate.mjs --only hand,tusker,colossus` at 1×, 3× and 4×, by day and at night;
- `sheet.py`: pairs before and after.
