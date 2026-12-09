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
- **Lands after the 2027-01-08 reset**, with its walk and attack clips (stage 2), as the Company did. Not on main until
  then: this branch's `public/gen/crown/` is a preview (every Age variant wears the one look drawn).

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
