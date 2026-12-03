# The Night Elms

The Night Elms (`f=wild`), a Warcraft III night-elf homage (docs/factions/thornwild.md). Their seat is the Tree of Strife and their worker the Whisp. A seat, an Ancient of Woes, Lure or Wynd, or an Ancient Prosecutor offers **Uproot** (K): two seconds later an Uprooted Ancient walks, selected in the building's place, carrying its health and queue; its card offers **Root the …** (U) and **Eat a Tree**. Rooting asks for a spot like placing a building; the ancient walks there and stands again in five seconds. A selected Whisp offers **Detonate** (E), which spends that one Whisp. At night, a Night Elm standing still is hidden anywhere (Shademeld); the Priestess of the Gloam's Starfell darkens the sky for everyone.

## Sub-features

- `elms-names`: the HUD shows their names (Tree of Strife, Train Whisp).
- `elms-uproot`: Uproot, the walker, Root at a picked spot.
- `elms-detonate`: a Whisp's Detonate.
- `elms-starfell`: the Priestess channels on an idle order for Starfell's whole length; her status line says "Channelling Starfell", not Idle. `node $V drive "$RUN" starfell` stages her by the seat, clicks her, casts by the card, and reads the line while the stars fall. The rules (`tests/elms.test.ts`) and the determinism check's "Night Elms ambush at night" cover the spell itself.
- `elms-shademeld`, `elms-moonwell`: no journey; rules tests (`tests/elms.test.ts`) and the determinism check's "Night Elms ambush at night" cover them.

## How to get to it (user POV)

- Title → seat 1's people to the Night Elms → Start Battle, or open `/?play=1&f=wild&e=crown&d=normal`.
- H selects the seat; its card has Uproot. Click a Whisp for Detonate.

## Driving it with crown-verify

Preconditions: a server launched by this run, `doctor` OK, and nobody editing the checkout under it (a file change makes Vite reload the page, a second page load).

- **The loop.** `node $V drive "$RUN" night-elms`. It opens the skirmish URL, presses H and checks the card says Tree of Strife with Train Whisp and Uproot (`01-…`). It clicks Uproot, fast-forwards 2.5 s and checks an Uprooted Ancient carrying the seat is selected, offering Root the Tree of Strife and Eat a Tree (`02-…`). It clicks Root, points at open explored ground 6–15 tiles off and clicks; it fast-forwards until the seat stands and checks it stands on the tile aimed at (`03-…`). It clicks a Whisp, checks Detonate is offered, clicks it and checks the Whisp is gone (`04-…`, `05-…`).

Scaffolding, logged in the journey: fast-forwarding with `game.step()`, camera jumps (`rig.jumpTo`), and a read-only `canPlace` query for the spot.

## Gotchas

- The title entry (choosing the Night Elms on the War Council) isn't driven.
- The Root button sits in slot 5 for an ancient (its spell keeps the spell slots); a camp wagon's Set up stays in slot 6.
- Detonate shares its title with a sapper's Detonate; select only Whisps.
