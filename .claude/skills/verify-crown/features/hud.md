# The HUD in play

The battle's chrome: the top bar (clock, a cell per resource, Menu), the minimap, the selection panel, the command card and its tooltip, the notices at the top left, and the tray over the bar beside the minimap. It tells the player what a command costs, why it can't run, and when training waits on supply. Its size follows the screen (Settings, Interface size, Auto).

## Sub-features

- `tooltip`: hovering a command shows its title, hotkey, gold and aether cost, the supply a unit takes, its description, and why it is disabled. A cost you can't meet is red.
- `cant-afford`: a command you can't afford is marked `.poor` (muted art, red hotkey tab). Clicking it says so in a notice and plays the error sound.
- `supply-block`: a unit queued at the supply cap waits. The queue says "Needs supply", and the top bar's supply cell (`.res-food.blocked`) pulses red until a farm or village feeds it.
- `notices`: the same notice again, by its first sentence, counts up on one line (`data-n="×2"`) instead of stacking copies.
- `tray`: the idle-worker button (`.tray-idle`, the count of idle workers; a click is the idle key, Ctrl-click takes them all) and a tab per control group (`.tray-group[data-g]`, the most common kind's face and the count; a click recalls, twice looks). Hidden while spectating and on the compact console.
- `top-bar`: the cells come from `src/ui/topbar.ts` (`resourceCells`). A people renames, re-icons or adds a cell through `peopleCells[faction]`. Spectating, the bar follows the watched side's people.
- `ui-scale`: Auto (the default) zooms the chrome in quarter steps of the screen's height over 1080 (1.25 at 1440p, 2 at 2160p), held so the console always lays out 1280 px wide.

## How to get to it (user POV)

- Start a battle. Select something; hover a button on the command card.
- With nothing selected, H selects the hall; the card's first button trains a worker.
- Ctrl + a number makes a control group; its tab appears over the bar.

## Driving it with crown-verify

Preconditions: a server launched by this run, and `doctor` OK.

- Run `node $V drive "$RUN" hud-feedback`. Steps: `tooltip over Train` (the tooltip's text and how many cost parts it shows, one red), `queued at the supply cap` (the cell pulses, the queue's label), `purse emptied (scaffolding)` (`poor` is true), `can't afford, twice` (one gold notice with `n: "×2"`), and `group tab clicked` (the hall selected again).
- Interface size is driven by `settings-panel` (features/settings-and-end.md).

## Gotchas

- A new battle starts at 4/4 supply with four workers, so one more worker is supply-blocked at once: the journey relies on it. If the starting supply changes, stage a full supply first.
- Emptying the purse is scaffolding through `window.game`, logged as a step.
- The tray is rebuilt on the HUD's slow tick (every 0.12 s): wait a few frames after a key before reading it.
- The notice text varies (each people grumbles differently); match on its first sentence, never the whole line.
