# The HUD in play

The battle's chrome: the top bar (clock, a cell per resource, Menu), the minimap, the selection panel, the command card and its tooltip, the notices at the top left, and the tray over the bar beside the minimap. It tells the player what a command costs, why it can't run, and when training waits on supply. Its size follows the screen (Settings, Interface size, Auto).

## Sub-features

- `tooltip`: hovering a command shows its title, hotkey, gold and aether cost, the supply a unit takes, its description, and why it is disabled. A cost you can't meet is red.
- `cant-afford`: a command you can't afford is marked `.poor`: the art drained to grey and darkened, a red slot, the hotkey on a red tab, and the price it lacks (`.need`) in red across the button's foot. Clicking it says so in a notice and plays the error sound.
- `supply-block`: a unit queued at the supply cap waits. The queue names the remedy in the people's words ("No supply: build a House", `supplyRemedy` in `src/ui/notices.ts`), and the top bar's supply cell (`.res-food.blocked`) pulses red until a farm or village feeds it.
- `opening-crew`: with nothing selected, the card offers Build Basic Structure (B) and Build Advanced Structure (V) to every people whose workers build (not the Gnash). They pick the idle worker nearest the view, else any outside, else call one out of the nearest crew (`{ k: 'release', b, n: 1 }`) and select it with its build card open: the opening that sends all four workers into the works is no longer a dead end.
- `notices`: the same notice again, by its first sentence, counts up on one line (`data-n="×2"`) instead of stacking copies. Their clocks stop while a dialog is up. Three at most stand over the field (the oldest goes); one that runs out fades and folds away wherever it stands, so the rest close up with no hole.
- `tip-dock`: a one-time tip (`src/ui/Tips.ts`) docks in the field's bottom left corner over the minimap's wing, off the field's middle and clear of the notices and the production tab.
- `tray`: the idle-worker button (`.tray-idle`, the count of idle workers; a click is the idle key, Ctrl-click takes them all) and a tab per control group (`.tray-group[data-g]`, the most common kind's face and the count; a click recalls, twice looks). Hidden while spectating and on the compact console.
- `top-bar`: the cells come from `src/ui/topbar.ts` (`resourceCells`). A people renames, re-icons or adds a cell through `peopleCells[faction]`. Spectating, the bar follows the watched side's people.
- `ui-scale`: Auto (the default) zooms the chrome by the screen's height over 1080 (1.33 at 1440p, 2 at 2160p), held so the console always lays out 1280 px wide. The shell's dialogs follow it on big screens. The camera's south margin is the console's drawn height (`CameraRig.setHud`), so the map's last rows clear the bar at every size.
- `selection-grid`: several selected, one chip per unit (SC2's wireframes), each kind's chips together, biggest kind first. The kind the card follows (Tab moves it on) is lit and named in the head line with the key. A click takes that one; Shift drops it; Ctrl keeps only its kind; Ctrl+Shift drops its kind. A chip is tinted amber when hurt and red when low. A selected building's chip shows what it is making. Over twelve, a chip per kind.
- `card-sweep`: a command still waiting (a reload, a spell's aether still gathering) wears a dark sweep (`.cmd.cooling`, `--cd` the share left). A spell's tooltip shows its aether cost, red while the caster is short.
- `alerts`: an attack and finished work (a building, an upgrade, a research) go in the alert log over the minimap (`.alert-log`, newest first, six kept for two minutes). Finished work rings gold on the minimap; attacks keep their red brackets. Space looks at the newest, again for the one before; a click on one looks at it. The idle card's Last alert button does the same.
- `production-tab`: SC2's tab under the top bar (`.prod-tab`, `src/ui/prodTab.ts`), up whatever is selected: Making, Research and Army rows of tiles. A click on a job selects its building, a right-click cancels that building's last order, and a click on an army kind selects them all. The head (`.pt-head`) or F4 folds it to its head; it stays folded (`settings.prodTab`). Its tiles are 48 px (the card's 64 px icons drawn smaller), inset from the screen's edge. Hidden while spectating and on the compact console. Nothing selected, the info panel no longer lists jobs: the tab owns them.
- `building-queues`: two to eight of our buildings with work selected: a row each (`.q-row`), the building (`.q-b`, a click selects it alone) then its whole queue (`.q-it`, a click cancels that order).
- `field-bars`: the bars over the field (`src/ui/fieldBars.ts`, on the HUD's 2D overlay, no draw per unit). Health in a muted ramp, a Ward's shield as a pale line over it, our casters' aether under it. The setting: Selected & hurt (default), Hurt, Always, Never. In a crowd (over 24 selected) or at 1×, a selected unit's thin bar is its mark: `g.view.looks.compact`, and units draw no bracket box.
- `cursors`: a spell's sigil while choosing its target (`canvas.cur-cast`); "not here" (`canvas.cur-no`) over a site that won't take the building or a target order off the map.
- `resource-panel`: hovering a resource cell shows its title and its lines (`.res-tip`): gold and aether a minute and the workers in their works, supply room or the remedy.
- `esc-cancel`: Esc backs out one step: a targeting mode, the war table, then the card's `[Esc]` button when it has one (a submenu's Back, Cancel construction, Cancel last order), then the selection, then the menu.
- `stand-ground`: in a mixed selection, the card follows one kind, but Stop and Stand Ground reach every unit (Stand Ground every fighter); Move, Attack and Patrol already did.
- `phone-card`: on a phone (`(max-width: 600px), (max-height: 520px)` and the compact console) a small group is one card (`.single.group`): "3 Pikeneers" or "3 selected", the owner, pooled health, damage and armour. Where the card is too narrow for three columns (`.hud.stack-card`: upright, or on its side beside the command card) the stats sit in one row under the health and the blurb goes. `mobile-watch` step 8 shows it on `--device iphone` and `iphone-landscape`.
- `single-card`: one unit or building selected: its stats with their names (Damage, Armour, Range, Sight, Speed), and what it is doing with the order's glyph and the orders queued after it. Two to four selected, where the bar has room: a wide chip each, the face then its name, health and what it is doing.
- `war-table`: the wheel rolled out past the widest view opens the war table (`src/ui/WarTable.ts`). Unexplored land is washed-out vellum over the inked map (rivers, woods, hills), not blank. The wheel back in descends where the cursor points if that ground is explored, else returns the camera to where it was before the wheel-out. Either way, and on Esc or the ` key, the zoom is the one the player rested at before the wheel-out (held a second or more, `CameraRig.restView`), not the 1× the wheel passed through on the way.
- `observer-card`: watching on a desktop, the card is a button per side (number keys 1–8) and Next side (N); the watched side is lit.

## How to get to it (user POV)

- Start a battle. Select something; hover a button on the command card.
- With nothing selected, H selects the hall; the card's first button trains a worker.
- Ctrl + a number makes a control group; its tab appears over the bar.

## Driving it with crown-verify

Preconditions: a server launched by this run, and `doctor` OK.

- Run `node $V drive "$RUN" hud-feedback`. Workers are staged up to the supply cap first (scaffolding). Steps: `tooltip over Train` (the tooltip's text and how many cost parts it shows, one red), `queued at the supply cap` (the cell pulses, the queue's label), `purse emptied (scaffolding)` (`poor` is true), `can't afford, twice` (one gold notice with `n: "×2"`), `notices held under the menu` (8 s with F10 open, the notice still there), and `group tab clicked` (the hall selected again).
- Run `node $V drive "$RUN" opening-crew --size 1920x1080`: the idle key and a right-click on the works until every worker is inside, H and Train (the queue says "build a House"), a click on open ground, then B (one worker out, selected, its build card open with the House).
- Run `node $V drive "$RUN" notice-stack --size 1920x1080`: five notices at once (scaffolding: `hud.message`), three kept; the short one in the middle runs out and the stack closes up; H and Train raise the supply tip, docked bottom left.
- Run `node $V drive "$RUN" selection-grid`: a mixed squad is staged by the seat (scaffolding), box-selected by a real drag, then Tab, Ctrl-, Shift- and Ctrl+Shift-clicks on chips, a plain click, and a drained caster (scaffolding) whose spell sweeps.
- Run `node $V drive "$RUN" alerts`: the gold cell's hover panel, a staged attack (scaffolding: foes spawned and steps run), Space, a staged finished farm (scaffolding: the raid's foes are killed first), Space again, and a click on the farm's alert. Space again is checked against the newest alert in the log, read from the game (`hud.input.alerts.list`), not the farm. A raid left running moves on to the next worker or building and raises a fresh attack alert there, about 25 units from the first, and that one is the newest. The journey waits 3 s before the second Space, because a press within 3 s steps back one alert.
- Run `node $V drive "$RUN" production-tab`: three workers queued at the seat (scaffolding), a worker selected (the tab stays), a click and a right-click on the job, the head folds and opens it, F4 twice.
- Run `node $V drive "$RUN" building-queues`: two barracks with two orders each (scaffolding), a click cancels one order, a click on a building selects it alone.
- Run `node $V drive "$RUN" esc-cancel`: two orders at the seat (scaffolding), H selects it, Esc twice cancels both, a third Esc deselects; a staged construction site (scaffolding), Esc cancels it; Esc again opens the menu.
- Run `node $V drive "$RUN" stand-ground`: three soldiers and three archers (scaffolding), box-selected, P and a click on the ground (all patrol), T (all stand their ground, the archers too).
- Run `node $V drive "$RUN" order-cues`: a squad and a held foe (scaffolding); a right-click on the ground leaves a green ring (`looks.marks.cues`, kind 0) for about half a second of real time; a right-click on the foe blinks it red (`looks.blink`) and the squad attacks; F and a click leave a red ring (kind 2).
- Run `node $V drive "$RUN" war-table`: the wheel out until the table opens; a block of the sheet far from home has many tones (blank vellum had one); the wheel back in over it returns the camera to where it was; after the camera is jumped to the middle (scaffolding), the wheel out and back in near the seat descends there, as near as the map's edge lets it; the wheel out again and Esc returns to that view. Each return is checked at the battle's default zoom (3× here, 4× with `--size 1920x1080`).
- Run `node $V drive "$RUN" field-bars`: thirty selected (scaffolding): one batch of selection ellipses (`looks.marks.batch.n`), the overlay inked; the setting's four choices; the cast cursor and "not here" over the seat in build mode.
- Interface size is driven by `settings-panel` (features/settings-and-end.md).

## Gotchas

- A new battle starts supply-blocked, but the opening supply is a balance number that may change, so `hud-feedback` and `tools/tips-test.mjs` spawn workers up to the cap before queuing one more (a no-op at today's cap). Set `p.foodStale = true` after each spawn: supply is cached for the tick.
- Emptying the purse is scaffolding through `window.game`, logged as a step.
- The tray is rebuilt on the HUD's slow tick (every 0.12 s): wait a few frames after a key before reading it.
- On a narrow screen the docked tip (Tips.ts) sits where the production tab docks and the tab moves below it on the next slow tick (on a wide one the tip moves left of the top bar on that tick), so wait a beat after a tip shows or goes before reading either one's place.
- A fight still going keeps moving its attack alert to the front of the log: read the log's order before asserting which alert Space looks at.
- The camera looks a little south of a spot (`lookAt(x, z + 6)`, and the rig settles further): compare a jump loosely.
- The dev server's file watcher can run out of inotify watches on this box (`ENOSPC` in `vite.log`); then it serves stale modules. Stop and relaunch after editing.
- The notice text varies (each people grumbles differently); match on its first sentence, never the whole line.
