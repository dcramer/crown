# In-match menu

During a battle, F10 or the HUD's Menu button opens the game menu. It offers Return to Game, Game Speed, Music, Voices, Settings, Field Manual, Codex, About, Restart Battle, Surrender and Quit to Main Menu. Dialogs opened from it own the keyboard until Esc closes them. Quit returns to the title without loading a page.

## Sub-features

- `menu-open`: F10 opens the menu, and Esc or Return to Game closes it.
- `menu-codex`: Codex opens the codex over the battle.
- `menu-quit`: Quit to Main Menu asks to confirm, then returns to the War Council.
- `menu-restart`, `menu-surrender`: each asks to confirm, then restarts the battle or ends it on the end screen.
- `pause-key`: Pause/Break (rebindable in Settings, `pause`) pauses a single-player battle under a "Paused" banner (`.pause-banner`) and plays on when pressed again. A dialog opened and closed over it leaves it paused. An online match can't be paused: the key shows a notice instead (`src/ui/pause.ts`).

## How to get to it (user POV)

- Press F10 in a battle.
- Click Menu at the top right of the HUD (`[data-a=menu]`).
- Press Pause/Break in a battle to pause it without the menu.

## Driving it with crown-verify

Preconditions:

- A server launched by this run, and `doctor` OK. Each journey starts its own battle from the title.

- **Codex from the menu.** Run `node $V drive "$RUN" menu-codex`. The steps `in-match menu open`, `codex open from the in-match menu` and `codex closed` each have a screenshot, and there is one page load.
- **Quit.** Run `node $V drive "$RUN" quit-to-title`. The step `back on the title` records a path without `play=`, and there is one page load.
- **Restart.** Run `node $V drive "$RUN" restart`. `battle restarted` records a game time lower after than before.
- **Surrender.** Run `node $V drive "$RUN" surrender`. The end screen shows (`[data-a=again]`), and Main Menu returns to the title.
- **Pause key.** Run `node $V drive "$RUN" pause-key`. `Pause pressed` records the state `paused`, the banner, and the same game time 1.5 s apart; `the menu opened and closed over it` is still paused; `Pause again` plays on with the banner gone; the field manual lists the key; then `Enter in a single-player battle` opens no chat box and notes chat is for online games. The online pause notice and chat itself are driven by `tools/online-test.mjs`, not here.

## Gotchas

- The confirm dialog's button is `.modal.confirm .yes`. Its focus starts on Cancel, so pressing Enter cancels.
- A player once saw Codex do nothing after a redeploy (a stale chunk). The game now warms its chunks after boot and, if a load fails, shows "Crown has been updated". If that note appears in a journey, report the server as stale; don't count it as a pass.
- `menu-dialogs` covers Field Manual, About, Settings and Quit's confirmation from the menu (at 1280×720). `menu-toggles` covers Game Speed, Music and Voices, and rebinding the menu key from Settings inside the battle.
- A confirmation splits its text at the first `?`: the question is the `h2`, the rest `.confirm-body`.
