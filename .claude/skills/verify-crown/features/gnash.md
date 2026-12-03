# The Brotherhood of the Gnash

The Gnash (`f=horn`, a Command & Conquer homage; `src/core/Gnash.ts`) grow their gold as **Bitterium**: a Drudge seeds a Bitter Blossom on a vein and the vein pours out as green crystal round it, which hurts infantry standing in it. **Hogvesters** fill at the field and haul to the **Bitterium Refinery**. They build from the **Construction Yurt's sidebar**: select the Yurt, Build Basic or Advanced, the building builds at the seat, and when ready the card's Place button puts it down whole within 6 tiles of another Gnash building. Drudges don't build: their card offers "Seed a Bitter Blossom", and a right-click on a foe building under half health captures it (the Drudge is spent). **Power** is a top-bar cell, drawn over made; short of it, the Tusla Coils and Obelisks go silent and every queue runs at half speed. The Yurt packs into a **Mobile Construction Yak**.

## Sub-features

- `gnash-field`: the crystal field drawn round a blossom, and a Hogvester working it.
- `gnash-sidebar`: Build Basic/Advanced at the Yurt (no blossom on it), the building's progress on the Cancel button, "ready to place" notice and Place button.
- `gnash-place`: the ghost is refused past 6 tiles from every Gnash building and accepted in reach; the building stands built and at full health.
- `gnash-power`: the power cell (`.res-power`) reads drawn / made, red when short.
- `gnash-drudge`: a Drudge's card: Seed a Bitter Blossom, no Build buttons; capture by right-click (not driven by the journey; covered by `tests/gnash.test.ts` and the determinism case).
- `gnash-hog`: a selected Hogvester's panel says "Bitterium aboard n / 300".
- `gnash-yak`: Pack into a Yak turns the Yurt into a Mobile Construction Yak.

## How to get to it (user POV)

- Title → seat 1's people to the Brotherhood of the Gnash → Start Battle, or open `/?play=1&f=horn&e=crown&d=normal`.
- Click the Yurt → Build Basic Structure (B) → Power Drum; wait; Place Power Drum (G) → click near your base.

## Driving it with crown-verify

Preconditions: a server launched by this run, and `doctor` OK.

- **The whole loop.** `node $V drive "$RUN" gnash`. `01-…` the field round the home blossom with a Hogvester in it; `02-…` the Yurt's basic sidebar (no blossom); `03-…` the Power Drum ready; `04-…` the ghost far from every Gnash building is refused; `05-…` the ghost in reach; `06-…` the Drum stands whole and the power cell reads `0 / 16`; `07-…` a Drudge's card; `08-…` a Hogvester's load and 40 s of hauling (at least one load in); `09-…` the Yurt packed into a Yak.

Scaffolding, logged in the journey: fast-forwarding with `game.step()` and camera jumps (`rig.jumpTo`, where a player would scroll). Spots come from read-only `canPlace` and `gnash.inReach` queries.

## Gotchas

- The power cell's text is "drawn / made" (`0 / 6` at the start: the Yurt makes 6).
- The Place button only shows with the Yurt selected; the journey clicks the Yurt again after fast-forwarding.
- The Raven Tower is the Yurt's upgrade, not a sidebar building; the Obelisk of Night needs it.
