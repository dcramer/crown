# The Rimeswarm's swarm

A Rimeswarm player (`f=rime`, docs/factions/rimebound.md) hatches everything at a Maw from its larvae: the Maw's panel counts them, several cocoons hatch side by side, an Overlorn lifts the supply cap by eight, a Drain told to build is spent on the building and the site grows by itself, Rimelings hatch two to a larva once the Spawning Floe stands, and a Rimeling spun in a cocoon comes out a Brineling.

## Sub-features

- The Maw's card: Train Drain, Train Overlorn and Hild on it; **Hatch** opens the larvae card (the soldiers), Back returns.
- The Maw's panel: "Larvae n / 3 · cocoons n".
- Cocoons in parallel, one larva each; a cancelled cocoon gives its larva back.
- Overlorn supply (+8), and a fresh Overlorn floating off behind its Maw.
- A Drain spent on a building; the site grows by itself; cancelling it gives the Drain back.
- Morph (Rimeling → Brineling, Hydrolisk → Lurcher, Overlorn → Oversneer) and Burrow (after the Burrow research; the Lurcher always).

## How to get to it (user POV)

Start a skirmish as the Rimeswarm, click the Hatchmaw, then a Drain and Build Basic Structure → Spawning Floe; click a Rimeling for Morph.

## Driving it with crown-verify

`node .claude/skills/verify-crown/crown-verify.mjs drive "$RUN" swarm`. Scaffolding, logged: fast-forward 40 s for the larvae, and gold topped up to 2000 before the Rimelings and the morph.

Not driven: Burrow (it needs the Burrow research or a Lurcher, minutes into a game), the Lurcher and the Oversneer morphs, Spawn Larvae, cancelling a cocoon or a site.

## Gotchas

- Picking is by drawn pixels: an Overlorn over the hatchlings, or a building's art beside them, takes the click. A freshly hatched Overlorn floats off behind its Maw for that reason. The journey clicks a point on the unit that `input.pick` (read only) says is that unit's (`clearPoint`).
- The first Maw starts with one larva, not three.
