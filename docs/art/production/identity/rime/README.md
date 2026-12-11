# The Rimeswarm drawn from IDENTITY.md

The Rimeswarm redrawn from its sheet in docs/factions/IDENTITY.md: PixelLab calls in
`tools/gen-art/rime/spec/spec.json`, built by `PEOPLE=rime python3 tools/gen-art/spec.py`.

- **Stage 1** (`stage1/`), 2026-12-10, for review, on the subscription (281 generations: units 116, buildings 165):
  - Each of the 12 units' first figure, turned to eight facings, unanimated. The Rimeling was drawn first, in the
    Empire's Militia's line and shading; every other unit is anchored on it. The Gnash's `lift` (the darkest ramp a
    step up, a cool rim on the sun's side) keeps the graphite hide apart from the ground, as the sheet's value rule asks.
  - 12 buildings at 4× (`d: 4`): the first Hatchmaw in the Empire's 4× Barracks' line, every other anchored on it;
    the seat drawn again from it with taller horns, and the Lairmaw and Hivemaw from that. The Frost Pit is retired:
    its art is gone. The Ice Wall stays ours, as every people's but the Empire's.
  - The sheet's rulings followed: the Overlorn M; the Hand pale bone on its fingertips; the dens without doors,
    showing what they unlock (the Floe's cocoons, the Den's raked blades, the Pit's rising jaw, the Spire's curl);
    the Mute Spire under 1.4 × its width; the Drain's sickles down and its ore hump its tell. A hauling Drain wears
    its own sheet until its laden look is drawn (`alias`).
  - Rerolled to size: the Rimeling, the Drain and the Brineling (canvases too large); the Hydrolisk (25 tall, it
    outweighed the Mutelisk and the Overlorn); the Cold Maw twice (30 long, short of L; then 50, past the
    Glacialisk); the Hatchmaw (46 tall, under the Mute Spire); the Hivemaw (81, level with the Lairmaw).
- **The checks** (`report.md`): units 12 of 12 on the ladder, buildings 11 of 12. The one miss and the open calls:
  - **The Shrunken Colony** is 27.5 wide against 24: its rime skirt, which the sheet allows to 32.
  - **The Hivemaw** is 86 tall against 96. Its spiral horn makes it the tallest of the three in `town-s3`; a third
    call could stretch it, or `raise` in spec.py could lift the horn (no call).
  - Silhouette pairs over 70%: units one (the Brineling and Drain, 72% from the south: an egg against a tick with a
    white ore hump, apart by eye); buildings ten, the seat's tiers among them (Hatchmaw and Hivemaw 89%, the Lairmaw
    76% and 74%). The tiers part by their tells: the Lairmaw bone-plated, the Hivemaw's towering spiral and second
    maw. The 3×3 dens share the swarm's lobed mound and rim horns (the Floe and Pit 85%), by design one material;
    their tells, eggs, blades, a jaw, a curl, spines, vents and a halo, are each the top third.
  - The stature table measured again (the rime row); typecheck, rules tests 344/344, the determinism ban and
    determinism.mjs pass.
  - `fight`, `crowd`, `base-day/night` at scale 3 and 4 against main; `town-s3/s4` (`town-main-s4.png` on main):
    every building beside the seat.
