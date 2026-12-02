# The Wellwrought grid

The Wellwrought (`f=well`) power their buildings from a grid, a parody of StarCraft II's pylons. Halls and Cisterns are always live. A Conduit or Coping Wall is live within 8 tiles of another live node. Every other building except the Sluice Works has to stand within 6 tiles of a live node, and off the grid its training, research and weapon stop. While placing one of their buildings, or with a hall, Cistern, conduit or wall selected, the player sees the field on the ground: a faint aether wash with a bright cyan edge. A conduit's ghost also shows the field it would cover. A building off the grid dims, its windows go dark, and a struck-through bolt pulses above it. Its HUD panel says "Off the grid: …" and why. When a cut takes buildings off, a notice names them, and "The grid is whole again" follows when power is back. A refused placement says why ("Off the grid: build within 6 tiles of a live Conduit").

## Sub-features

- `grid-field`: the field shown while placing (a needs-power building shows the 6-tile field, a conduit or wall the 8-tile chain reach plus its own prospective field) and while a node is selected.
- `grid-place`: placement is refused off the grid, with the reason in the notice. A conduit that links to nothing may still be laid, with a warning.
- `grid-cut`: a node falls and the flood fill cuts power downstream (through later conduits). Off-grid buildings dim and get the mark, the HUD line and the notice.
- `grid-restore`: raising the node again restores power and work, with "The grid is whole again".
- `grid-dark`: Ashlar's fall darkens the whole grid for 90 s. The HUD line counts it down, and cut notices are held during it.

## How to get to it (user POV)

- Title → seat 1's people to the Wellwrought → Start Battle, or open `/?play=1&f=well&e=crown&d=normal`.
- Select a Tender, then Build Basic Structure (B) → Conduit, Wrighting Floor and so on.
- Click a conduit, Cistern or the Wellhouse to see the field.

## Driving it with crown-verify

Preconditions:

- A server launched by this run, and `doctor` OK.

- **The whole loop.** Run `node $V drive "$RUN" grid`. It opens the skirmish URL, selects a Tender by clicking it, and lays a conduit about 8 tiles from the hall (`01-…` shows the field and the ghost's reach). It lays a second conduit linked only through the first. It places a Wrighting Floor at the edge of the second conduit's reach (`02-…`), then clicks one two tiles farther out and expects a refusal with "Off the grid" in the notice (`03-…`). It queues a Pier Guard and checks that training advances (`04-…`). Then it strikes down the first conduit. `05-…` must show the second conduit and the Wrighting Floor dimmed under the struck-through bolt, the notice "Wrighting Floor is off the grid", the HUD line "Off the grid: raise a Conduit within 6 tiles", and training frozen. Finally it raises the conduit again with a Tender. `06-…` must show "The grid is whole again", no HUD line, and training advancing.

Scaffolding, logged in the journey: fast-forwarding with `game.step()`, camera jumps (`rig.jumpTo`, where a player would scroll), a gold top-up before the Wrighting Floor, and the first conduit struck down with `damage()`, standing in for a raid (a player can't attack their own building). Spots are chosen with read-only `canPlace` queries.

## Gotchas

- The title entry (choosing the Wellwrought on the War Council) isn't driven: the journey uses the skirmish URL.
- `grid-dark` (Ashlar's blackout) and golem power have no journey. Determinism check 1d covers the blackout in the sim only.
- The field is drawn only on explored tiles, and placement refuses unexplored ground. A conduit sees 9 tiles (as far as it links) and a Cistern 7 (its field), so a node's reach is always in sight. A Coping Wall sees only 1 tile, so its field can run into fog.
- A probe that `import()`s `/src/core/Well.ts` after an HMR edit gets a second copy of the module with an empty grid. Take the module's URL from `performance.getEntriesByType('resource')` instead.
- A unit is clicked at its body (`pos.y + model.height * 0.45` through `hud.input.toScreen`), not at its feet. `game.camera` is the view's own camera, not the one three.js renders with.
