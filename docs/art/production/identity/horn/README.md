# The Gnash drawn from IDENTITY.md

The Brotherhood of the Gnash redrawn from its sheet in docs/factions/IDENTITY.md: PixelLab calls in
`tools/gen-art/horn/spec/spec.json`, built by `PEOPLE=horn python3 tools/gen-art/spec.py`.

- **Stage 1** (`stage1/`), 2026-12-10, on the subscription's generations, for review:
  - Each of the 15 units' first figure, turned to eight facings, unanimated. The Conscript was drawn first, in the
    line and shading of the Empire's Militia; every other unit call is anchored on the Conscript. `shift` turns the
    facings of a look drawn from the front-right (1) or side-on (2, the Rocket Shoulder and the Sabotusk).
  - All 21 buildings drawn at 4× (`d: 4`) straight from text by create_image_pro: the Construction Yurt with the
    Empire's 4× Barracks as its style image (outline, detail, shading only), every other building with the Yurt as its
    style image, and the Raven Tower and the Temple with the Yurt as their reference too, so the seat grows its yurt
    and crane through the tiers. The Power Drum's four plots are the four candidates of one call.
  - The coordinator's rulings followed: Ruk modelled on the Blackened Hand (the bell mantle and the drum), the Recon
    Bladder a sausage, the Sabotusk's keg in front, the crane at every seat tier, the Hellipad on stilts, the Power
    Drum's stacks.
  - The Rocket Spotter and the Hogvester's empty and part-full sledges wear the first look (`alias`) until drawn.
  - Rerolled (spec.json `rerolled`): the Tusk Rider (a bigger draw came out 31 tall, over M), the Hogvester (too
    light at first, then an ox), the Temple (no taller than the Raven Tower), the Tusla Coil (as low as the Lookout),
    the Power Drum (23 wide).
  - The checks (`report.md`): units 15 of 15 on the ladder, buildings 17 of 18. The Power Drum is 27 wide against 32:
    a drum is round. Silhouette pairs over 70%: units 1 (the Flame Tankard and Ruk facing south, 72%), buildings 30,
    most of them the 3×3s, which each stand in a fenced yard and part by their tell above it.
  - `units.png`, `buildings.png`, `icons.png`: the lineups; `fight-s3/s4`, `crowd-s3/s4`, `base-day/night-s3/s4`: the
    plates against main on the same seed; `town-s3/s4`: all 21 buildings beside the seat (`town-s4-main.png` on main).

**Approved** by the coordinator, 2026-12-10, as the base to animate: the Power Drum at 27 wide and the buildings'
silhouette overlaps pass. To fix in stage 2: the soot-black units dark on forest ground and at night (without
generations), Ruk's dark bell, the Porca's loose turns, the Tusk Rider's stray white pixels.

- **Stage 2** (`stage2/`), 2026-12-10, landed: every look walks and most attack (PixelLab pixminimax clips, 4 frames,
  the five drawn facings, the west ones mirrored; 145 generations from the subscription, 3,170 left).
  - Walk and attack: the Conscript, the Peon, the Rocket Shoulder, the Sabotusk, the Borrowed Dead, the Hand, Ruk, the
    Tusk Rider, the Flame Tankard, the Tusker. Walk only: the Porca and the Hogtillery (each recoils when it fires; the
    game draws the shot), the Hogvester and the Yak. The Recon Bladder bobs. The machines sink when they fall.
  - spec.py's `lift` (spec.json, the whole people; Ruk's and the Hand's own darker thresholds): the darkest ramp raised
    one value step and a one-texel cool rim laid inside the outline on the sun's side, so the soot-black figures part
    from forest floor and night. Mean value: the Conscript 0.42 to 0.47, the Hand 0.30 to 0.38, the Tusk Rider 0.24 to
    0.30, the Tusker 0.32 to 0.39.
  - Ruk: the black bell edited (the hood pushed back, the face and grey braids showing, a grey-brown mantle; Ruk 0.46
    to 0.53 without the lift) and turned again. The Porca turned again at seed 8: its first turns swapped the fans and
    the snout between facings.
  - PixelLab drew effects into nearly every attack: swooshes, rocket flame and smoke, starbursts, and a drum set on
    the ground beside Ruk. spec.py's `nofx` now takes a number: a texel further than that (summed RGB) from every colour
    the idle wears goes as fire and white already did. 18 facings were redrawn as plain thrusts (spec.json `takes`,
    copied over the clip at install, as the Empire's were): the Rocket Shoulder's five, the Hand's five, Ruk's south,
    south-east and east, the Borrowed Dead's south, the Conscript's east, the Tusk Rider's south-east.
  - The Tusk Rider's near-white texels are its tusks: the idle has none apart from them at game size.
  - The Rocket Spotter and the Hogvester's sledges still wear the first look (`alias`).
  - The stature table (`src/core/stature.ts`) is the art measured again: the Gnash's units and their 4× buildings stand
    as drawn (the Yurt 6.9 tall, not 11.75). Rules tests 344 of 344, the determinism check passes.
  - `clips-1.png`, `clips-2.png`: every sheet as the game loads it (rows S to SW, columns idle, walk, attack, die).
    `fight`, `crowd`, `base-day`, `base-night` at scale 3 and 4: main (left) against here on the same seed.
    `report.md`: units 15 of 15 on the ladder, buildings 17 of 18, as at stage 1.
  - Perf (perf-scene, 600 on screen, uncapped, three alternated runs a side, production builds): by day 999 fps against
    main's 984 (load 4 to 9); at night 956 against 880 (load 5 to 10; a first night run at load up to 36 was dropped);
    draws 64 at most (main 67).
