# Watch a Battle

From the title, Watch a Battle starts a spectated match between two computer players. The observer console replaces the player's command card, and the HUD follows the side being watched.

## Sub-features

- `watch-start`: the title dissolves into a battle where both sides are computer players.
- `watch-console`: the spectator console shows each side's stats.
- `watch-leave`: F10 then Quit to Main Menu returns to the title.
- `watch-director`: the camera goes where things happen on its own (`src/ui/director.ts`): every 2.5 s it looks for the thickest fight, else the biggest army on the march (four or more), else each side's seat in turn every 12 s. A move of the view by the viewer (a drag, keys, the edge, the minimap, a side's button, following a unit) makes it stand back for 30 s after the last such move. Also in replays and online observer seats.
- `watch-drag`: with a mouse, SC2's observer: a middle drag pans the view, a left drag boxes units of any side to look at (an army over its workers); a click shows a unit, a double click follows it. Touch and the compact HUD: [mobile-observer.md](./mobile-observer.md).

## How to get to it (user POV)

- Title: click Watch a Battle (`.fe-more [data-m=watch]`).
- Open `/?play=1&f=<people>&e=<people>&d=<difficulty>&spectate=1`.

## Driving it with crown-verify

Preconditions:

- A server launched by this run, and `doctor` OK.

- **Watch.** Run `node $V drive "$RUN" watch`. The step `spectating two computers` records a `url` containing `spectate=1`, there is one page load, and its screenshot shows the spectator console. The step `middle-dragged the view` records the camera before and after a middle drag, and an empty selection; `boxed both sides` records a left-drag box over three staged soldiers of each side (scaffolding) selecting all six, the view unmoved.

- **Director.** Run `node $V drive "$RUN" watch-director --size 1920x1080`. Two squads are spawned fighting far from the view (scaffolding); the step `the camera went to the fight` records the camera on them. A middle drag moves the view, a second fight is spawned elsewhere, and seven seconds on the camera is where the drag left it.

## Gotchas

- The two peoples are chosen at random, so don't assert specific factions.
- Leaving a watched battle isn't covered by its own journey. `quit-to-title` covers the same menu path, from a played battle.
