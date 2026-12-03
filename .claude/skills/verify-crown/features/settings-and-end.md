# Settings and the end screen

Settings opens from the title and from the in-match menu: sound, camera, the interface (size, health bars, colour-blind side colours) and the keys, saved between visits. The menu's other dialogs (Field Manual, About) and the confirmations fit a 1280×720 screen. The end screen shows Victory or Defeat, the tally and a graph per series, with Play Again and Main Menu.

## Sub-features

- `ui-size`: Interface size offers Auto (the default; the screen's height over 1080), 85%, 100%, 125% and 150%. It sets `--ui-scale` on the root; a narrow screen holds it down and says so.
- `keys`: click a key, press the new one; taking another shortcut's key swaps the two; Reset keys restores every default.
- `preset`: Hotkeys, Standard (the default, every modern RTS's: A attacks, S stops, H holds, P patrols, M moves; the arrows, the screen edge and a middle drag scroll, WASD do nothing) or WASD camera (WASD scroll too; F attacks, X stops, T holds). A note under it says what the chosen one means; the card, its tooltips and the field manual and codex's Controls show the live keys (`orderKey` in `src/ui/keybinds.ts`).
- `checkboxes`: Scroll at the screen edge and Colour-blind side colours, drawn in the slot look. The colour-blind note says the change waits for the next load.
- `field-manual`: on a short screen its columns scroll and its title and Close stay on screen.
- `confirm`: a question (`h2`, ending in `?`) and what it costs (`.confirm-body`); focus starts on Cancel.
- `end-tabs`: Tally, then one graph per series; click a tab, or Left and Right step through them. The panel keeps one height across the tabs.

## How to get to it (user POV)

- Title → Settings; or a battle → F10 → Settings.
- A battle → F10 → Field Manual, About, Quit to Main Menu.
- A battle → F10 → Surrender → confirm.

## Driving it with crown-verify

Preconditions: a server launched by this run, and `doctor` OK.

- **Settings from the title.** Run `node $V drive "$RUN" settings-panel`. Steps: `interface size 125%` (`scale` is `1.25`), `select army rebound` (`before` F2, `after` J), `colour-blind ticked`.
- **The menu's dialogs at 1280×720.** Run `node $V drive "$RUN" menu-dialogs`. Steps: `field manual at 1280×720`, `about from the menu`, `settings from the menu`, `quit asks first` (its title, body and the focused button).
- **The hotkey presets in a battle.** Run `node $V drive "$RUN" hotkeys`. Steps: `the default keys` (Settings' choice and note, the card's keys), `A, H and S pressed`, `W and the up arrow held` (the camera), `the WASD preset`, `Standard again`.
- **The end screen.** Run `node $V drive "$RUN" end-screen`. Steps: `end screen` (the tab ids), `banners and key moments` (the raised and fallen banners' names, every moment's line), `last tab`, `an arrow key steps the tabs`, `play again: a fresh battle`.

## Gotchas

- Settings from the in-match menu: `menu-dialogs` opens and closes it; `menu-toggles` rebinds the menu key there and proves the new key works in the battle.
- The end screen's graphs need a minute of match: the journey fast-forwards with `game.step()` as scaffolding.
- Settings persist in localStorage; each journey starts a fresh context, so they never leak between journeys.
