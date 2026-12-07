# Round 13, Gnash buildings: main above, the branch below

- `flat-black-1x.png`: every building in flat black at 1×, labelled by role.
- `colour-1x-{day,night}.png`, `colour-3x-{day,night}.png`: colour through the game's grade.
- `base-{day,night}.png`: a real base (seed 7, 14 minutes, a storm), main on the left.
- `stages-site-3x.png`, `stages-frame-3x.png`: the construction stages follow the new shapes.

What changed (DISTINCTNESS, "Buildings: what each must show at 1×"):
- **Hall:** a round felt yurt (a dome, not a gable), its crane mast behind the left shoulder and the boom out past the right with a crate swung clear. The great skull over the tusk-arched door is the seat mark. It stands 92 px against the barracks' 69 (1.33×).
- **Raven Tower:** the yurt with a log tower astride its dome and the hide ear on top. **Temple:** the yurt tarred black on night stone, with a Bitterium spire through its crown. The crane stays through every tier.
- **Hand of Gnash:** the fist kept, the hut squat under it (81 → 69 px).
- **Boar Pens:** a pen fence, a low stall, and a boar's head (snout and tusks, 16 px across) on two gate posts above the roof, at the fence's left end. Centred, it matched the fist on its hut (tests/art.test.ts).
- **Alchemist Den:** a leaning still, its round boiler and tall neck over the shed, the swan-neck pipe arched to a condenser.
- **Team colour:** swallowtail hide pennants on poles (the hall tiers, pens, den, Blossom) instead of square hides on huts.

Stature (`src/core/stature.ts`, horn buildings): hall 10.5 → 11.75, keep 11.5 → 13.25, castle (and fortress, wonder) 11 → 12.75, barracks 10.25 → 8.75.
