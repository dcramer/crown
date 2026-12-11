# The Night Elms drawn from IDENTITY.md

The Night Elms redrawn from their sheet in docs/factions/IDENTITY.md: PixelLab calls in
`tools/gen-art/wild/spec/spec.json`, built by `PEOPLE=wild python3 tools/gen-art/spec.py`.

- **Stage 1** (`stage1/`), 2026-12-10, for review, on the subscription (270 generations):
  - Each of the 12 units' first figure, turned to eight facings, unanimated. The Druid of the Clause was drawn first, in
    the Empire's Militia's line and shading; every other unit is anchored on it. Each of the seven Uprooted Ancients is
    its own building redrawn as a walker on four root legs, in the Clause's style (`ancient-hall` … `ancient-tower`).
  - All 14 buildings at 4× (`d: 4`): the Ancient of Woes in the Empire's 4× Barracks' line, every other anchored on it,
    the seat's second and third tiers drawn from the first. The Moonwell's waning pools and the Bramble Hedge stay ours.
  - The sheet's rulings followed: the Whisp a mote under S, the Priestess mounted, the Gaunt hunched and wider than
    tall, the Woken Oak olive and faceless, the Glade a sapling bower with its bow and butt, the Altar round arches, the
    Wellspring a stone ring with a root hoop, the Haunter's Hall crossed moon-glaives and no antlers.
  - Rerolled: the Clause (two seeds; the second, its claw higher, is the anchor); the Gaunt twice (it stood upright,
    then came out short of L; the third fills the sheet's 42 × 34); the Tree of Aches once (its moss too faint).
- **The checks** (`report.md`): units 4 of 13 on the ladder, buildings 12 of 14. The misses, and what I'd ask:
  - **The Night Owl** is drawn front-on in its plank glide, as the sheet asks, so side-on it is 11.5 long and weighs
    119. Every line unit then "outweighs" a M flier (the Clause, Talion and Sentinel fail only on that). Measure a
    front-on flier by its span (36 here), or redraw it side-on?
  - **The Woken Oak** (15 long side-on) stands on two legs: measure it like a man, as the Colossus is?
  - **The Hauntress** (29.5) and **Hippogriff** (32) top M's 29: the raised glaive and the wings in a V. **The Gaunt**
    (36.5) is half a pixel over L's 36. **The Uprooted Ancient** (34.5 long) is 1.5 short of XL's 36 side-on.
  - **The Wellspring** is 28 wide (32) and **the Ancient of Lure** 48 (40): the lantern's reach, as the sheet says.
  - Silhouette pairs over 70%: units none; buildings 18, among them the seat's three tiers (97%, 92%, 90%): one tree
    by design, parted by their tells. The Grudges' dead fork reads at a glance in `town-s4.png`; the Aches' moss does
    not yet. If it should, its crown's fringe could be lightened a step in spec.py (no call), as the Council's Mark I
    darkening was offered.
  - `fight`, `crowd`, `base-day/night` at scale 3 and 4 against main; `town-s3/s4` (`town-main-s4.png` on main):
    every building beside the seat.

**Approved** by the coordinator, 2026-12-10, as the base to animate. Rulings: the Night Owl is measured by its span,
since the sheet asks for it front-on (identity.mjs `FRONT_ON`); the Woken Oak like a man on foot, as the Colossus
(`ON_FOOT`); the Hauntress (29.5), Hippogriff (32), Gaunt (+0.5) and the Ancient's length (−1.5) pass. The seat's
three tiers still read as one tree at a glance in `town-s4`, and a player has to see the tier change: part them in
spec.py, without generations.

- **Stage 2** (`stage2/`), 2026-12-10, landed: every look walks and attacks (PixelLab pixminimax clips, 4 frames, the
  five drawn facings, the west ones mirrored; about 200 generations from the subscription).
  - Walk and attack: the Whisp, Clause, Sentinel, Talion, Bear, Hauntress, Hippogriff, Woken Oak, Green Warden, the
    Priestess and all seven Uprooted Ancients. The Night Owl glides (walk only). The Mountain Gaunt walks, and its
    boulder throw is its kick from the idle (`recoil`; the game draws the boulder). Living things fall; none sinks.
  - Takes (spec.json `takes`): swings drew arcs. The Clause's south, south-east and east attacks are a jab; the
    Talion's south and north-east plant the staff without its bolt; the Hauntress thrusts her glaive (and its east,
    drawn in PixelLab's v3, points forward); the Warden's south is a staff thrust and its other four v3 jabs, where
    two pixminimax rounds kept drawing purple crescents. The Whisp's south-east walk lost its sparkles.
  - **The seat's tiers parted in spec.py** (no calls): `crown` scales the crown about its middle, eased back over
    its trunk (the Tree of Strife's at 85%, the Grudges' at 110%); `fringe` hangs the Tree of Aches' pale moss
    strands and three moon lanterns from its crown's lower edge; `raise` lifts the Grudges' dead fork, its outline
    with it, half again higher, so it breaks the crown. The silhouette pairs drop from 97% and 90% to 78% and 82%.
    IDENTITY.md carries the drawn sizes (54 × 78, 64 × 84, 70 × 105).
  - The checks (`report.md`): units 8 of 13 on the ladder, buildings 12 of 14; every miss is one ruled above
    (the Owl's 39 is its span). Rules tests 344/344, the stature table measured again (the wild row), the
    determinism ban and determinism.mjs pass.
  - `clips-1.png` to `clips-3.png`: every sheet as the game loads it (rows S to N, columns idle, walk, attack, die).
    `fight`, `crowd`, `base-day/night` at scale 3 and 4 against main; `town-s3/s4` (`town-main-s4.png` on main).
  - Perf (perf-scene, 600 on screen, at night, uncapped, alternated against main's production build; load 22 to
    49 from other work on the box, so only A/B pairs compare): of three pairs, the first was dropped (main at 166 fps
    with a 2.7 ms median frame, ours with the GPU at 2.56 ms against 1.7 everywhere else); the two others 94.8 and
    80.8 fps against main's 76.1 and 72.9. GPU 1.71 ms on both; draws 63 at most (main 62).
