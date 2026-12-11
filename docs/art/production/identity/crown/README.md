# The Empire drawn from IDENTITY.md

The Empire of Ages redrawn from its sheet in docs/factions/IDENTITY.md: PixelLab calls in
`tools/gen-art/crown/spec/spec.json`, built by `PEOPLE=crown python3 tools/gen-art/spec.py`.

- **Stage 1** (`stage1/`), 2026-12-09, on the PixelLab credit ($0.89 of $14.31, $13.42 left; the subscription's generations were spent):
  - Each of the nine units' first figure, turned to eight facings, unanimated. The Militia was drawn first, in the line
    and shading of the Company's Triflemen; every other Empire call is anchored on it (the buildings on the House).
  - All 19 buildings, each drawn once in the Age it first appears in (the Town Sentry's three tiers drawn apart, the
    rest of the Ages' materials at the reset).
  - The coordinator's rulings: Isolde on a dark dappled charger (mean value 0.33, the sheet's cap 0.40), the Castle broad
    and squat, the Monastery's lantern tower (no bell), the Town Sentry one shape through its tiers.
  - Rerolled: the Barracks (its pike rack under the eaves), the Stables (the horse under the eave line), the Bombard
    Tower (23 × 47 against 30 × 64).
- **Stage 2** (`stage2/`), 2026-12-10, landed: every look walks and attacks (PixelLab pixminimax clips, 4 frames, the five
  drawn facings, the west ones mirrored; 90 generations and 15 for redraws, from the subscription).
  - Redrawn facings (spec.json `takes`): PixelLab drew every sword cut with an opaque white swoosh, so the Militia's east
    and Isolde's south, north and south-west thrust instead; the Militia's south and north kept the shield dark on a
    second take; the Archer's east lost a drawn arrow streak; the Trebuchet's south-west threw its mantlet with the stone.
  - spec.py's `strays`: loose bits drawn clear of the figure (arrows in flight, sparks) are dropped from clip frames.
  - Isolde turns toward the viewer while she thrusts facing north: every take turned her.
  - From behind (the coordinator's review): the cream tunics read as bare bodies at game size, so spec.py's `rear` darkens
    the back facings' (NE, N, NW) cream cloth into mail (the Militia, the Scout) or a dark gambeson (the archers, the
    Villein), and paints the cross on the back where no team paint shows there. `rear-s4.png`: the same spot of the fight,
    main (left) and here; `fight-s4.png` and `crowd-s4.png` are reshot against main. The Monk's stole already reads.
  - Each Age's other looks still wear the first figure (spec.json `alias`) until they are drawn.
  - `clips-1.png`, `clips-2.png`: every sheet as the game loads it (rows S to SW, columns idle, walk, attack, die).
    The fight and crowd plates against main at scale 3 and 4, day and night.
  - Perf (perf-scene, 600 on screen, uncapped, three alternated runs a side, load 3 to 16): day 728 fps against main's
    670, night 282 against 192; draws 50 at most on both. The checks: units 9 of 9, buildings 19 of 19.

- **Buildings at 4×** (`buildings-4x/`), 2026-12-10, for review: 17 of the 19 redrawn at 4× (spec.json `d: 4`), so a
  building's texel is a unit's texel. Each was redrawn by create_image_pro from its own stage 1 drawing, given as both
  reference and style image, at twice that drawing's size. The designs are the approved ones, with one-texel outlines
  and finer grain.
  - The loader: a building's gen meta carries `d` (texels per 1× pixel, 2 when left out). sprites.ts reads its geometry
    at 1× from that density and scales our site and frame stages to match, so 2× and 4× buildings mix. The HUD portrait
    halves a 4× look twice where it doesn't fit.
  - Fixed on the way: a building's later Ages (`hall-3`, `barracks-2` and so on) were stage 1 copies made by hand, so
    every Empire building past its first Age kept the old look. spec.py's `ages` now makes them from the last look drawn.
  - Pro often copied the reference at its own size instead of redrawing it, so most buildings took two to four calls:
    776 generations against the estimated 250.
  - The **Castle** and the **Bombard Tower** first stayed at 2× on their stage 1 art: six create_image_pro calls failed
    the ladder (four copied stage 1 at its own size, two came out too narrow or too low). Redrawn at 4× on
    2026-12-10 the way the Company's big buildings were: the stage 1 drawing enlarged 2× and redrawn by
    `edit_image_pro_flash` in overlapping windows (`tools/gen-art/coin/spec/tile4x.py`: four for the Castle, two for
    the Tower; spec.json `x4`), 36 generations. Their 1× sizes are unchanged (67 × 66 and 28 × 67), as is the
    stature table. The Castle gained three small team banners on its towers and curtain wall; the right two came out
    at hue 336, past spec.py's magenta key, and were shifted into it. `castle-town{a,b}-age3-{day,night}-s4.png` and
    `-day-s3.png`: the last Age beside the HQ, main left.
  - The checks (`report.md`): buildings 18 of 19 on the ladder. The Watch Tower is 22.25 wide against 26; stage 1 drew it
    23. Silhouette pairs over 70%: 14, against stage 1's 18.
  - `town-s3.png`, `town-s4.png`: all 19 in the last Age beside the HQ; `town-s4-main.png` is the same on main, and
    `keep-zoom-s4.png` is the Castle-Age Town Sentry's gate on main (left) and here (right).
  - Perf (perf-scene, 600 on screen, uncapped, alternated, load 7 to 13): by day 499, 501 and 560 fps against main's 493,
    473 and 478; at night 609 and 545 against 558 and 317; draws 58 at most (main 62).

**Approved** by the coordinator, 2026-12-09, as the base to animate after the reset: by eye it beats main (the
bell-tower Town Sentry unmistakably the seat, the cottages houses, the riders above the men, Isolde apart at a glance).

The checks (`stage1/report.md`, re-run with identity.mjs measuring height on the body): units 9 of 9 on the ladder,
buildings 19 of 19. The coordinator's rulings on the first run's misses:
- **The Longbowman** (25 tall to the stave's tip) passes: the bow above his head is reach; his body, 19.5, sits in S.
  identity.mjs now measures height on the body and reports reach apart.
- **The Scout Cavalry** (30.5 to the pennon, 28.5 the body) passes as M: a man on a horse should top every man.
- **The Castle** (66 against 76) passes; ruled squat, so the sheet's size was stale and now reads 67 × 66.
- **The House, Mining Camp, Ley Well, Stables and Archery Range** pass: they read right in the base and keep the
  archetype order (supply < production < seat). The sheet now carries their drawn sizes.
- **The Trebuchet and Isolde** (71% overlap facing south) pass: her gold ring, her mount's colour and their sizes part them.
- Buildings, 18 pairs over 70%, most by design (the Town Sentry's three tiers keep one shape; the seats and the Castle
  are 4×4 masses). The 3×3 sheds overlap as filled boxes (Barracks and Stables 82%), but each has its tell above the
  roofline.
