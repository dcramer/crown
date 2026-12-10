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
