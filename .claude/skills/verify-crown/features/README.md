# Crown verification map

This directory is the maintained source for verifying Crown's player-facing behaviour. Read the index, then use the matching feature file as the recipe.

## Baseline preconditions

- A server started by this run: `RUN=$(node .claude/skills/verify-crown/crown-verify.mjs launch <id> | tail -1)`.
- `crown-verify.mjs doctor "$RUN"` prints `ok doctor`, and its build tag names the commit you mean to verify.
- A fresh browser context per journey. Each starts with no settings, no replays and no seen tips.
- Never drive a server this run didn't start.

## Driving conventions

- Drive by clicks and keys on stable handles: `data-m`, `data-a`, `.go.start`, `.modal.<kind>`. Avoid coordinates.
- Read `window.game` for state; never change it, except fast-forwarding with `game.step()` and, for the input journeys, staging units and gold, both as logged scaffolding.
- The whole session is one page. More than one page load is a failure on any journey.
- The in-match menu is F10. Esc closes the top dialog.

## Proof and skip reporting

- Each journey leaves numbered screenshots and `journey.json` under `$RUN/artifacts/<journey>/`.
- Report the journey name and the entry point it used.
- An entry point you didn't drive is unverified. Say so; don't count another path's proof.
- Report a journey that can't reach its precondition as a failure, with the reason. Never weaken it to pass.

## Feature entry contract

Each feature file has an H1, a paragraph on the player-visible behaviour, then four H2s in order: `Sub-features`, `How to get to it (user POV)`, `Driving it with crown-verify`, and `Gotchas`.

## Features

- [Match setup and starting a battle](./match-setup.md): the War Council and Start Battle.
- [In-match menu](./in-match-menu.md): F10, with codex, settings, restart, surrender and quit.
- [Codex](./codex.md): the reference book, from the title, from the in-match menu, and by link.
- [Watch a Battle](./watch-a-battle.md): spectating two computer players.
- [Replays](./replays.md): the archive of past battles, and watching one.
- [The HUD in play](./hud.md): tooltips, can't-afford and supply feedback, notices, the tray (idle workers, control groups), the selection grid (subgroups, Tab, chip clicks), the card's sweep, the alert log and Space, the resource panels, the production tab, several buildings' queues, the field's bars and cursors, the interface size.
- [Settings and the end screen](./settings-and-end.md): the settings panel, the menu's dialogs on a small screen, the end screen's graphs.
- [Battle input](./input.md): clicking and box-selecting units as drawn, wall lines, the minimap's orders.
- [The Wellwrought grid](./wellwrought-grid.md): conduits and the power field, placing at the edge of reach, a cut and its restoring.
- [The Brotherhood of the Gnash](./gnash.md): the Bitterium field, the Yurt's sidebar and placing in reach, the power cell, the Drudge's card, the Hogvester's load, packing into a Yak.
- [The Night Elms](./night-elms.md): their names on the HUD, an ancient uprooting and rooting where it is sent, a Whisp's Detonate.
- [The Rimeswarm's swarm](./rimeswarm.md): larvae at a Maw, cocoons side by side, Overlorn supply, a Drain spent on its building, Rimelings two to a larva, a morph.
- [Mobile observer](./mobile-observer.md): watching on a phone or tablet: the watch-only title, touch pan, pinch, tap and follow, the compact observer HUD, replays and rooms by touch, and the frame rate.
