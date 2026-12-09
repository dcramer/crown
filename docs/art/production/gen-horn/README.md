# The Brotherhood of the Gnash in generated art, at 2× density

Every Gnash unit look and every Gnash building, switched on 2026-12-08 with the owner's and the coordinator's OK. The owner's redos: the Hand of Gnash's fist clenched with the thumb across, and its band as hung cloth (`shade` in `process.mjs`: seams, a lit top edge, two folds, a shadowed hem); the Bitterium Refinery's hood as clean cloth (`fill` closes the pinholes the take's background removal punched). PixelLab drew them from our own sprites, at twice our pixel density,
and the game shows them at the size ours have, as the Empire's are (`docs/art/production/gen-crown/`, which explains
the engine side). The Palisade stays ours, as the Empire's wall does. The HUD busts stay ours.

## Plates

Each plate is one scene staged twice on seed 7: main's build on the left, this build on the right, under the real
grade. The HUD is hidden except in the 1280×720 shot. Rebuild them against two servers with:

```
node tools/gen-art/plates.mjs --people horn --main <main's server> --url <this build's server>
PEOPLE=horn python3 tools/gen-art/sheets.py docs/art/production/gen-horn
```

| Plate | What |
|---|---|
| `base-{day,night}.png` | The base at the 1080p default zoom (4×): the Construction Yurt, a Hand of Gnash, two Power Drums, Conscripts and Rocket Shoulders |
| `town{a,b,c}-{day,night}.png` | Every Gnash building over three plates: the Raven Tower, Temple, Boar Pens, Shrine, Altar and Hellipad (a); the Hand, Rocket Pit, Alchemist Den, Bloodforge, Refinery and Bitter Blossom (b); the Spirit Well, two Power Drums and the three towers (c) |
| `fight.png` | Gnash vs Empire, 24 a side, four seconds into the clash. The Gnash field Conscripts, the Borrowed Dead, Tusk Riders and a Mammoth Tusker in front; Rocket Shoulders, a Blackened Hand, a Flame Tankard and the Hogtillery behind |
| `fight-teams.png` | The same fight on this build alone, the Gnash in red against a red Empire, then in teal (`--only teams`, on a dev server) |
| `crowd.png` | The whole roster mixed, half of them walking, for telling the roles apart at play size |
| `shot-1280x720.png` | A 1280×720 window as played, HUD on |
| `sheets-units-*.png`, `sheets-buildings-{a,b}.png` | The sheets themselves in team blue, for the Gnash owner to rule on |

## How it's made

The method is the Empire's (`gen-crown/README.md`, "How it's made"); what's new here:

- **Source.** `tools/gen-art/horn/prompts.json` records every call: the edits, the imports, the clips, each reroll
  and why, the facings dropped from a reroll that came out worse (`drop`), and each team pass (`team`, with the
  look it replaced under `superseded`).
- **The art director's bar for the Gnash.** Values capped at our ramp's second-lightest step; team colour at least
  ours, on broad hide drapes and banners; a one-texel ink outline; light from the upper left; Bitterium a sour
  chartreuse (hue 90–100°); silhouettes compact, broad and low.
- **Clips in pixminimax.** v3 clips kept drawing muzzle smoke, flashes and swooshes on the Gnash's rockets, guns and
  engines, rerolled to no end. PixelLab's pixminimax mode (a `subject_description` and the action) comes back clean,
  costs one generation a facing for any four-frame clip at any size, and was used for every reroll after the first
  few units and every team-pass clip. Its walks move about as much as v3's. Facing north it tends to turn the figure
  to the camera: those clips say "seen from behind… it never turns around".
- **Team pass.** Eight looks came out under three quarters of our team share (`share.py` in the scratch tooling:
  the placeholder's share of the figure over idle, walk and attack, against ours). Five were edited again for one
  broad field of the side's colour, imported and animated anew in pixminimax:
  - the Conscript's shield face (0.59 → 1.15 of ours);
  - the Drudge's sack, a broad band round its middle (0.55 → 2.06; a whole red sack topped with crystal read as a
    strawberry);
  - the Sabotusk's harness drape (0.54 → 1.53);
  - the Borrowed Dead's tabard (0.61 → 1.18);
  - the Hogvester's boar blanket on both sledges (0.56 and 0.53 → 0.85 and 0.92).

  The Tusk Rider (0.59) and the Hogtillery (0.62) stay: both read at 0.8–0.9 standing, and lose it in their deaths.
- **Buildings.** One look each (the Gnash have no Ages), drawn from our sprite at 2× the Empire's way. The Power Drum
  has four rigs (`hornfarm-<n>`, `links` mod 4); `genArt.ts` mirrors them on every other run, as ours are. A working
  building's work frame is its gen look with what our own work frame changes laid over it, doubled (`genWork`), so
  a drum keeps its beat and a vat its boil.
- **Processing.** `tools/gen-art/process.mjs` with `PEOPLE=horn`. A piece cut off the figure that's a quarter its
  size or more now stays, whatever its colour: the Hogvester's grey iron sledge came loose from its chain by a texel
  in one frame and was taken for dust.
- **Spend.** The Gnash took about 905 generations of the Tier 2 subscription's 5,000 for the cycle (1,956 used in
  all, the Empire's 1,051 included), the team pass about 190 of them. Credits untouched ($14.31).

## Known gaps

- **Building values.** `PEOPLE=horn python3 tools/gen-art/value.py` holds most within 15% of ours. The outliers:
  the Alchemist Den (1.49 of ours) and the Boar Pens (1.29) paler; the Bitterium Refinery (0.56), the Spirit Well
  (0.65) and the Temple (0.72) darker. None passes the cap.
- **Work frames.** Our 1× work-frame changes are laid on doubled, so a drum's beater or a vat's boil is coarser than
  the 2× art round it.
- **Clip faults left in.** What's left reads at play size:
  - Porca: a pale first death frame facing south and north-east; her hide lost in the north death.
  - Flame Tankard: a pale pour on the north and north-east attacks; small pale bits in the north-east death.
  - Hogvester: dust and specks in the north-east and east deaths.
  - Conscript: a small arc on one east attack frame.
  - Hogtillery: the east death only half falls.
  - Pixminimax deaths sometimes lose the team blanket.
- **The Sabotusk** carries more team colour than ours (1.53 overall, 3.0 facing south).
- **Construction.** A building's site and frame are ours, doubled, as the Empire's.
- **The Bitter Blossom running dry.** Its `thin` and `spent` looks (its vein low and worked out) are ours, doubled.
