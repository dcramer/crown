# Round 13, Empire buildings: main above (or left), the branch below (or right)

- `flat-black-1x.png`: every building in flat black at 1×, labelled by role, one row per Age.
- `sprites-3x.png`: the built frames in colour, every Age.
- `colour-1x-{day,night}.png`, `colour-3x-{day,night}.png`: every building spawned round the seat, Dim and Castle Age, through the game's grade.
- `base-{day,night}.png`: the AI's own base (`land-shot.mjs`, crown vs horn, seed 7, 14 minutes; live runs, so the bases differ).

What changed (`src/pixel/hero/empire.ts`, DISTINCTNESS "Buildings: what each must show at 1×"). Each prop stands clear of its roof in every Age:
- **Barracks:** the gate tower goes; a long low hall with the war flag at its gable, and a quintain (post, swinging arm, shield and sandbag) with a polearm rack in the drill yard to the west.
- **Archery Range:** the popinjay and straw bales go; two ringed butts on trestle legs (pale and dark red rings, 9 px) stand clear of a shorter shed.
- **Stables:** the range of stalls is shorter; a big horse stands in the railed paddock, head up over the rails, legs apart.
- **Siege Workshop:** the crane goes; a trebuchet on its trestle, the arm raised past the barn's ridge with its sling, the counterweight box and the winding wheel.
- **Blacksmith:** the waterwheel goes; a great anvil on a stump out front. The chimney and the forge's glow stay.
- **Monastery:** the bell tower goes; a low church under a small pierced bell-cote, one round window lit (the caster's light), and a cloister walk open between its columns.
- **Chapel:** the belfry and bell go; one tall spire with a gilded sun disc on its staff.
- **Kept:** the Town Sentry (the only tall belfry), towers, House, Mining Camp, Ley Well.

The hall now stands 1.33× the barracks (76 to 57 px in the Dim Age; 1.49 in the Castle Age; main 1.12). No canvas `top` moved, so stature is unchanged.
