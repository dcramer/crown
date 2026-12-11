# The Council drawn from IDENTITY.md

The Supreme Council redrawn from its sheet in docs/factions/IDENTITY.md: PixelLab calls in
`tools/gen-art/well/spec/spec.json`, built by `PEOPLE=well python3 tools/gen-art/spec.py`.

- **Stage 1** (`stage1/`), 2026-12-10, on the subscription's generations (about 380, 2,791 left), for review:
  - Each of the 12 units' first figure, turned to eight facings, unanimated. The Mech Mason was drawn first, in the
    line and shading of the Empire's Militia; every other unit call is anchored on the Mason. `shift` 1 turns the
    facings of a look drawn from the front-right (the Lobber, Fire Beadle, Mangoose, Humming Kite, Torcher, Parcival
    and Fat Golem).
  - All 16 buildings drawn at 4× (`d: 4`) by create_image_pro: the Wrighting Floor with the Empire's 4× Barracks as
    its style image (outline, detail, shading only), every other building with the Wrighting Floor as its style image.
    The Wellhouse's Marks II and III take the Mark I as their reference too, so the seat grows one, two and three
    bronze bands, then corner piers and the lantern with its ley slot. The Mass Exactor's Mark II takes its Mark I as
    reference and adds the second beam.
  - The sheet's rulings followed: the Fat Golem a walking factory (a table-legged hull, bay hatch and ramp, the
    cistern tank, two jibs), Ashlar's head in an open cockpit, the Bronze Kiln a square stepped stack, the Mark III
    without the ring.
  - Team colour: the drawn enamel plates are small (about 1% of each figure, and the Ingeneer's turn lost his), so the
    spec's `team` lays a `band` of team paint across the pale limestone at chest height (rows 30–42% of the figure;
    the Colossus's on its shoulder deck, the Fire Beadle's lower and deeper). Each unit carries 6–13%, against the
    Gnash's 8–16%. No generations.
  - Rerolled (spec.json `rerolled`): the Mason (the first seed's slot read dark), the Fat Golem (28.5 long, short of L),
    the Humming Kite (15 long, short of M), the Galvanic Colossus (54.5 tall and outweighed by the new Golem; drawn
    bulkier, with five deck slots, not six), the Wellhouse and its Mark II (55 and 62.75 tall; drawn taller), the
    Undrunk Cloister (its ring small), the Conduit (12 × 16), the Ward Generator (27 × 29.5, then 38 × 54), the Mass
    Exactor (a gantry crane, not the walking beam).
  - The checks (`report.md`): units 10 of 12 on the ladder, buildings 12 of 15. The misses, for a ruling:
    - **The Parishield** 26.5 tall against S's 10–22: the ladder table's row (20 × 11) is stale against the sheet's
      own row for it (27 × 14, "the tallest on foot"), which it matches.
    - **The Galvanic Colossus** 25 long side-on against XL's 36–73: a biped measured side-on, like a man on foot.
      68.5 tall, mass 1,251, the heaviest of the Council.
    - **The Wellhouse** 62 tall against 72 and **its Mark II** 70 against 84: each tier steps up (62, 70, 90), and the
      Mark III passes at 89.75. Mark I and II read alike at scale 3; Mark II is the tall drum.
    - **The Undrunk Cloister** 50.5 tall against 58: its ring stands over the arcade; two calls drew it near 50.
  - Silhouette pairs over 70%: units 0, buildings 15, most of them the 3×3 sheds, each parted by its tell above.
  - `units.png`, `buildings.png`, `icons.png`: the lineups; `fight-s3/s4`, `crowd-s3/s4`, `base-day/night-s3/s4`: the
    plates against main on the same seed; `town-s3/s4`: all 16 buildings beside the seat (`town-s4-main.png` on main).
  - The building cloths take the team colour's light steps: a paler blue than main's plates.

**Approved** by the coordinator, 2026-12-10, as the base to animate: the limestone and verdigris-dome town reads as a
civic power, apart from the Empire and the Gnash, and the team band was the right fix. Rulings: the Parishield
(26.5) passes and the ladder's stale row now reads the sheet's 27 × 14; the Colossus is graded by height, like a man
on foot (identity.mjs `ON_FOOT`); the Cloister passes at 50 tall; the paler cloth steps are fine. The Wellhouse Marks
I and II were near twins, and a player must see the tier change at a glance: Mark I redrawn squat and plain.

- **Stage 2** (`stage2/`), 2026-12-10, landed: every look walks and most attack (PixelLab pixminimax clips, 4 frames,
  the five drawn facings, the west ones mirrored; about 110 generations from the subscription).
  - Walk and attack: the Ingeneer, Mech Mason, Fire Beadle, Parishield, Mangoose, Fat Golem, Ashlar and the Galvanic
    Colossus. Walk only, recoiling when they fire (the game draws the shot): the Lobber, Torcher and Parcival. The
    Humming Kite bobs. Every machine sinks when it falls (`wreck`); the Ingeneer falls.
  - Takes (spec.json `takes`): the Mason's east, north-east and north attacks are a low shove; two swings drew a white
    arc, a flame pillar and starbursts. The Mangoose's attack drawn from the front and the north-east lost its bolt
    streak. Parcival's and the Golem's walk away: the turret swung sideways and a plank swung under the hull. A look
    drawn from the front-right (`shift` 1) takes each facing from the drawn one a step round, so its takes name
    PixelLab's facing, not ours.
  - **The Wellhouse Mark I** redrawn from text as a squat single-storey hall, the dome on a low drum (one call):
    39 tall against the Mark II's 70 and the Mark III's 90. The sheet carries the drawn sizes.
  - **A mine works on a thinning or worked-out vein** drew our hand art again (the generated look has no 'thin' or
    'spent' stage), for any people's drawn mine works on a vein. It now keeps its drawing (pixel/sprites.ts). The town plates
    raise one Exactor to Mark II on a live vein and leave one on a worked-out vein; both wear the drawing.
  - The checks (`report.md`): units 12 of 12 on the ladder, buildings 15 of 15; silhouette pairs over 70%: units 0,
    buildings 15 (the 3×3 sheds, parted by their tells). Rules tests 344/344, the stature table measured again, the
    determinism ban and determinism.mjs pass.
  - `clips-1.png`, `clips-2.png`: every sheet as the game loads it (rows S to N, columns idle, walk, attack, die).
    `fight`, `crowd`, `base-day/night` at scale 3 and 4 against main; `town-s3/s4` (`town-s4-main.png` on main).
  - Perf (perf-scene, 600 on screen, uncapped, alternated against main's production build; load 24 to 42, the box busy
    for over an hour, so only A/B pairs compare): by day 121 fps against main's 117; at night, over the two pairs
    nothing else of ours overlapped, 69.3 against 68.4 (a first pair that overlapped an identity run was dropped).
    GPU 1.70 ms on both; draws 63 at most (main 65).
