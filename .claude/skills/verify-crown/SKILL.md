---
name: verify-crown
description: Launch and drive the real Crown browser RTS (the War Council title, battles, the in-match menu, codex, Watch a Battle, replays) in headless Chromium and keep screenshot and JSON proof. Use it to prove a user-facing change works in the actual game rather than only in tests: after touching screens, menus, dialogs, the HUD or anything a player clicks.
---

# Verify Crown

Crown is a browser RTS (Vite, TypeScript, Three.js). The surface a player touches is a web page: the War Council title screen, battles with a HUD and an in-match menu (F10), and dialogs (codex, settings, About, replays). Screens swap in place: a whole session is **one page load**, and the helper fails any journey that loads the page twice.

Everything runs through one executable helper next to this file:

```bash
V=.claude/skills/verify-crown/crown-verify.mjs   # run from the repo root
```

It needs `node_modules` (launch installs them if missing) and Chromium at `~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`. Set `CHROME=` to use another.

## Launch

```bash
RUN=$(node $V launch my-check | tail -1)   # prints "ok launch <url> pid <pid>", then the run dir
```

- Starts its own Vite dev server on the first free port in 5240–5299 (`--strictPort --bypass-lock`), detached, logging to `$RUN/vite.log`.
- **Ready** means the page is served with its boot loader (`id="boot"`); launch waits up to 90 s.
- The run dir is `${CROWN_VERIFY_DIR:-/tmp/crown-verify}/<run-id>`. It holds `url`, `vite.pid`, `vite.log` and `artifacts/`.
- There is no database or seed data: a fresh browser context starts with empty localStorage and IndexedDB (no settings, no replays, no seen tips).
- Several runs can go side by side, each on its own port and browser context. Never drive a dev server you didn't launch: the user and other sessions keep their own (for example `:5199`).

## Doctor

```bash
node $V doctor "$RUN"   # ok doctor, or FAIL with every problem found
```

Read-only. It checks that:
- the recorded vite pid is alive and owns the port;
- a fresh page reaches a **usable** title (boot loader gone, Start Battle present);
- the on-screen build tag names the checkout's `HEAD`, so you know which code is being served;
- no page errors occurred.

Run it first, and again whenever a journey fails strangely.

## Drive

```bash
node $V drive "$RUN" <journey> [--gpu] [--device iphone|iphone-landscape|pixel|ipad] [--engine firefox|webkit] [--size 1920x1080]   # exit 0 = proved, 1 = failed
```

A desktop journey runs at 1600×900, where the battle opens at 3×. `--size 1920x1080` runs it where most players are: the battle opens at 4× there (`Renderer.scale`). Its proof goes to `<journey>@1920x1080`.

Journeys walk real player paths by clicking real controls:

| Journey | Player path |
|---|---|
| `title` | Page loads: boot crown, then the War Council with its menu |
| `start-battle` | Title → Start Battle → a running battle |
| `menu-codex` | Battle → F10 → Codex → Esc |
| `quit-to-title` | Battle → F10 → Quit to Main Menu → confirm → title |
| `watch` | Title → Watch a Battle → spectating two computers → a middle drag pans the view, a left drag boxes both sides' soldiers → the card's side buttons and the number keys move the watch |
| `watch-director` | Title → Watch a Battle → a staged fight far off (the camera goes there by itself) → a middle drag, a second fight elsewhere (the camera stays where the viewer put it) |
| `replays` | Battle (fast-forwarded past a minute) → quit → Replays → Watch |
| `replay-export` | As `replays`, then quit the viewer → Replays → Export (a `.crownreplay` download) |
| `setup-cyclers` | Title → change the map and seat 2's who (selectors change in place) |
| `purse` | Title → the Purse cycler through Default, High, Low and back to High (saved) → Start Battle → every side opens with 6,000 gold and 300 aether |
| `pick-mode` | Title → walk the Mode cycler through 1 v 1, 2 v 2, 3 v 3, 4 v 4, Custom teams and Free for all: each offers only its maps, its seats in team boxes; a custom seat changes box with its team |
| `start-4v4` | Title → Mode 4 v 4 → Start Battle → eight sides, four against four, every computer side building three minutes in |
| `pause-key` | Battle → Pause/Break (paused under a banner, the clock still) → F10 and Esc (still paused) → Pause again (plays on) → F1 lists the key → Enter says chat is for online games |
| `restart` | Battle → F10 → Restart Battle → confirm → a fresh battle |
| `surrender` | Battle → F10 → Surrender → confirm → end screen → Main Menu |
| `room` | Title → seat 2 to Open seat → Open the Room (the room keeps the title's mode and map) → browser Back → title |
| `click-units` | Battle (staged) → click every kind of unit on its head, sides and middle |
| `box-select` | Battle (staged) → drag a box over a champion's head and a flyer's wings |
| `wall-line` | For each people with walls: battle → box two workers → wall → Shift-drag a line of 8 → it stands |
| `input-audit` | Battle (staged) → unit over and under a building, minimap orders and rally, Shift-placed farms |
| `hud-feedback` | Battle → workers staged up to the supply cap → H selects the hall → hover Train (tooltip with gold and supply cost) → queue at the supply cap (the supply cell pulses, the queue says why) → an empty purse (poor buttons: drained art, red tab, the lacking price on the button; one notice counting ×2) → the notices hold under the menu → Ctrl+1 and the tray's group tab |
| `opening-crew` | Battle → every worker sent into the works with the idle key and right-clicks → H, Train (the stalled queue says "build a House") → nothing selected, B (a worker called out of the works, selected, its build card open) → a House Shift-placed (the build card stays while Shift is held; let go, the placement and its ghost end) → another placed without Shift (the card is the worker's own again) |
| `notice-stack` | Battle → five notices at once (three shown, the newest at the foot) → the short one in the middle runs out (no hole) → H, Train: the supply tip docks bottom left, off the field's middle |
| `selection-grid` | Battle → a staged mixed squad, box-selected → chips grouped by kind, the head names the kind with the card → Tab twice (the caster's card) → Ctrl-click keeps a kind, Shift-click drops one, Ctrl+Shift-click drops a kind, a click takes one → a drained caster's spell sweeps, its tooltip's aether in red |
| `production-tab` | Battle → a staged queue at the seat in the tab → a worker selected, the tab stays → a click selects the seat, a right-click cancels its last order → the head folds and opens it → F4 twice |
| `building-queues` | Battle → two staged barracks with orders, selected → a row each with every order → a click cancels one → a click on a building selects it alone |
| `stand-ground` | Battle → three soldiers and three archers staged, box-selected → P and a click (all patrol) → T (all stand their ground) |
| `esc-cancel` | Battle → two staged orders at the seat, H → Esc, Esc (both cancelled) → Esc deselects → a staged construction site, Esc cancels it → Esc opens the menu |
| `order-cues` | Battle → a staged squad and a foe → a right-click on the ground (a green ring shrinks onto it, about half a second) → a right-click on the foe (it blinks red, attacked) → F and a click (a red ring) |
| `war-table` | Battle → the wheel rolled out past the widest view (the minimap's unexplored ground near black; the war table, unexplored land blank vellum) → the wheel back in over unexplored ground (the camera returns where it was) → the wheel out and back in over our own ground (it descends there) → the wheel out and Esc (the view as it was); every return lands at the battle's default zoom, not 1× |
| `hotkeys` | Battle → F10 → Settings opens on Hotkeys: Standard → a staged squad's card shows A, S, H, P → A takes an attack order, H holds, a right-click and S stops → W held does not pan, the up arrow does → F1 lists the standard keys → the WASD preset: F, X, T on the card and W pans → Standard again |
| `field-bars` | Battle → thirty staged and selected: one batch of ellipses, the bars inked on the overlay → the health-bar setting's four choices → the cast cursor, and "not here" over the seat |
| `alerts` | Battle → hover the gold cell (income a minute, crews) → a staged attack in the alert log → Space looks at it → a staged finished farm in the log → Space looks at the newest → a click on an alert looks at it |
| `menu-dialogs` | At 1280×720: F10 → Field Manual (fits, Close on screen, columns scroll) → About → Settings (fits) → Quit asks a short question, focus on Cancel |
| `menu-toggles` | Battle → F10 → Game Speed, Music and Voices each change and change back → Settings from the battle rebinds the menu key to J → the Menu button says J, and J opens and closes the menu |
| `settings-panel` | Title → Settings: interface size starts on Auto, 125% sets `--ui-scale`, a key rebinds (Select army → J) and Reset keys restores it, the colour-blind box ticks |
| `end-screen` | Battle (a minute) → surrender → the winner's banner raised and the fallen's lowered, the key moments ending with who holds the field, the tally's Orders a minute → every graph tab by click, Left steps back a tab → Play Again starts a fresh battle |
| `open-games` | A host (a second page) opens a room → the title's Open Games lists it with Join → a visitor (a third page) joins by the list, and they play → a minute in, the visitor reloads and is back on its side → Open Games shows it under way → Watch (a late watcher re-runs it) → host, visitor and watcher agree on the hash (several minutes) |
| `grid` | A Wellwrought skirmish: lay a conduit chain, build at the edge of its reach, cut the chain (the building goes dark and pauses), raise it again (it comes back) |
| `gnash` | A Gnash skirmish: the Bitterium field, the Yurt's sidebar buys a Power Drum, placed refused past reach and whole in reach, the power cell, a Drudge's card, a Hogvester's load, the Yurt packed into a Yak |
| `starfell` | A Night Elms skirmish: a staged Priestess clicked → Starfell from the card → her status line says "Channelling Starfell" while the stars fall, not Idle |
| `night-elms` | A Night Elms skirmish: H selects the Tree of Strife → Uproot → the ancient walks → Root it a few tiles off → it stands there; a Whisp's Detonate |
| `swarm` | A Rimeswarm skirmish: the Maw's larvae and Hatch card, three cocoons at once, an Overlorn's supply, a Drain spent on a Spawning Floe, Rimelings two to a larva, a Brineling morph |
| `mobile-title` | A phone or tablet (`--device iphone`, `iphone-landscape`, `pixel`, `ipad`): the watch-only title and its note |
| `mobile-watch` | Phone: Watch a Battle → touch pan, pinch, minimap tap and drag, tap a unit, double-tap to follow, next side, fold the board |
| `mobile-replay` | Phone: watch a battle a minute → Menu → quit → Replays → Watch → play, pause, speed and scrub by touch |
| `mobile-room` | A desktop host's room → the phone opens its link and watches → the host starts → the phone pans the online battle |
| `mobile-many` | Phone: an eight-side battle's observer board fits, every row readable, the side button visits all eight |
| `mobile-perf` | Phone: a mid-game battle watched at 4× CPU throttle: fps and where a frame goes (gates 30 fps with `--gpu`) |

Stable handles they use:
- `.go.start` (Start Battle);
- `.fe-more [data-m=games|watch|replays|codex|settings|about]` (the title's small entries); `.open-games .og-row[data-room=CODE] button` (Join or Watch);
- F10 for the menu, then `[data-a=resume|codex|settings|restart|surrender|quit|…]`;
- `.modal.confirm .yes` (confirm buttons);
- `.modal.codex`;
- `.ar-row [data-a=watch]` (a replay's Watch button);
- `.build-tag`;
- `.card .cmd[data-cmd="Train Serf"]` (a command button by its title), `.status` (the tooltip), `.res-<id>` (a top-bar cell: `res-gold`, `res-oil`, `res-food`), `.tray .tray-idle`, `.tray .tray-group[data-g=N]`, `.info .chip` (a selection chip; `.active` has the card), `.multi-head`, `.card .cmd.cooling` (a sweep, `data-cd` the share left), `.alert-log button.attack|.done`, `.res-tip` (a resource cell's hover panel), `.messages .msg[data-n]` (a notice said N times).

Game state is read from `window.game` while a battle runs (`game.time`, `game.players[i].units/buildings`). Read it only; never drive the game through it. Battles are driven with clicks and keys. To add a journey, add a function to `JOURNEYS` in the helper and a recipe in `features/`.

`--engine firefox` (or `webkit`) drives Playwright's own build of that engine; its proof goes to `<journey>@firefox/`. WebKit needs system libraries this dev box lacks (`npx playwright install-deps`, which needs sudo), so it is unverified here.

Default rendering is software GL (`--use-angle=swiftshader`), like CI. Pass `--gpu` for real frame rates on the dev box.

## Evidence

Each journey writes to `$RUN/artifacts/<journey>/` (a mobile journey to `<journey>@<device>/`):
- numbered screenshots, one per step plus a `failure` shot on error;
- `journey.json`, holding every step's label, the game state read at that moment, the page-load count and the URL, plus the list of failures.

Proof standards:
- Drive the player's path: clicks, keys and real dialogs, never internal setters.
- The one sanctioned shortcut is fast-forwarding game time where a journey needs minutes of play, and the journey logs it as scaffolding. Use `game.step()` in a loop (the real fixed step): `game.simulate(n)` skips the frame counter the replay recorder reads.
- Capture the action and the state after it, not only the final screen.
- Check side effects too. For example, a replay row exists after leaving a battle; the URL changes with the screen and still holds exactly one page load.
- A green journey proves that path only. If `features/` lists other entry points (keyboard, title or in-match), say which ones you didn't drive.

## Cleanup

```bash
node $V stop "$RUN"   # kills only the vite process group this run started; keeps $RUN/artifacts
```

Never kill by name (`pkill vite`, `pkill node`): other sessions and the user run their own servers. Stop leaves the run dir in place. Delete old run dirs under `/tmp/crown-verify/` only when their proof is no longer wanted.

## Features

`features/README.md` is the verification map: one file per player-facing feature, with its entry points, a recipe and its gotchas. Read the matching file before verifying a feature, and keep it current when the feature changes (`/pstack:maintain-verification-skill`).
