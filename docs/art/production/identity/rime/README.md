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

**Approved** by the coordinator, 2026-12-10, as the base to animate. Rulings: the Brineling and Drain pass; the
building overlaps are accepted, the tiers parting by their tells. Two fixes, both in spec.py, without generations:
- **The Hivemaw's horn** raised (`raise` {box, by 1.3}, the membranes told apart by the people's `hue`): 96.5 tall,
  the tallest seat; Hatchmaw and Hivemaw now 87%.
- **The units washed out on pale rime** (near-white bone on pale grey): the Gnash's `lift` dropped for `deepen`, its
  reverse: the shading under value 0.6 a step darker, and a one-texel dark line outside the outline on the shadow
  side (right and below; on the left for frames mirrored after). `deepen.png`: after (left two, on rime and on dirt
  and grass) against before; `*-s4.png` shot again with it.

- **Stage 2** (`stage2/`), 2026-12-10, landed: the swarm moves (PixelLab pixminimax clips, 4 frames, the five drawn
  facings, the west ones mirrored; 117 generations from the subscription).
  - Walk and attack: the Drain, Rimeling, Hydrolisk, Defroster, Lurcher, Cold Maw, Glacialisk, Hild and the Hand. The
    Brineling waddles (its burst is the game's) and the Overlorn drifts; neither has an attack of its own. The
    Mutelisk bites, and hovers on `bob`: two rounds of wingbeats banked and curled it in three facings.
  - Takes (spec.json `takes`): the Hydrolisk's south-east and east attacks spat a team-coloured stream that `nofx`
    can't take out (its hood wears the colour), so they are a closed-mouth jab; the Mutelisk's south and
    south-east attacks spat a blob, so they are a bite.
  - **`slump`** in spec.py (no calls): the shared fall dropped a body to its knees and laid it down, which stood a
    low beast on its end. A slumping look sags flat instead, spreading and darkening over three frames.
  - The checks (`report.md`): units 12 of 12 on the ladder, buildings 11 of 12 (the Colony's skirt, ruled). The
    stature row measured again; typecheck, rules tests 344/344, the determinism ban and determinism.mjs pass.
  - `clips-1.png` to `clips-3.png`: every sheet as the game loads it (rows S to N, columns idle, walk, attack, die).
    `fight`, `crowd`, `base-day/night` at scale 3 and 4 against main; `town-s3/s4` (`town-main-s4.png` on main).
  - Perf (perf-scene `--fa rime,crown --night --uncapped --runs 3`, alternated with main's build, load 29-37): pairs
    54.6/50.1, 59.7/59.7, 53.8/51.0 fps (mean 56.0 against 53.6), GPU 1.74-1.76 ms both, at most 61 draws. (The
    scene fields the Empire and the Gnash unless told `--fa`: the Night Elms' stage 2 perf line measured neither people.)
