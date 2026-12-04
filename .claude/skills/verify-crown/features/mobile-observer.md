# Mobile observer

A phone or tablet with no mouse (`src/ui/touch.ts`: a coarse pointer and no fine one) watches rather than plays. The title offers Watch a Battle, Replays, the codex, settings and About, and a room code to watch, with a note that a seat needs a mouse and keyboard. A room joined from such a device gives up its seat for a watcher's place. In every observer context (Watch a Battle, replays, an online observer seat, `/?watch=`), touch drives the view (`src/ui/ObserverControls.ts`): a one-finger drag pans and glides on when flicked, two fingers pinch the zoom (scale 1 to 5), a tap shows a unit or building read-only, a double tap follows a unit, and the minimap jumps on a tap and scrubs on a drag. On a small screen or a touchscreen the observer HUD goes compact (`.hud.compact`): no command card, the minimap and a five-column observer board share a short bar, the board folds away (▾), and the top strip holds the clock, the watched side's button (a tap moves the camera to the next side's seat) and Menu. A replay's bar wraps to a fingertip-sized row with the timeline across the screen, and a finger scrubs it. Desktop observers keep their keys, pan with a middle drag and box units of any side with a left drag (SC2's observer); players' controls are unchanged.

## Sub-features

- `mobile-title`: the watch-only title, its note, and the room code that watches; the viewport meta (`viewport-fit=cover`, no page zoom).
- `mobile-pan`, `mobile-pinch`: one-finger drag with glide; two-finger pinch zoom within the scale range.
- `mobile-minimap`: tap to jump, drag to scrub.
- `mobile-info`, `mobile-follow`: tap a unit for its read-only panel; double tap to follow; a drag stops following.
- `mobile-side`, `mobile-fold`: the watched side's button cycles sides; the board folds and unfolds.
- `mobile-replay`: play and pause, speed and timeline scrubbing by touch.
- `mobile-room`: a room joined from a phone watches, and its battle gets the same controls.
- `mobile-many`: an eight-side battle's board: every side's row, none cut off, upright (a taller bar) and on its side (two halves); the side button visits all eight.
- `mobile-perf`: frame rate watching mid-game at 4× CPU throttle.
- `observer-drag` (desktop): a middle drag pans a watched battle; a left drag boxes units of any side.

## How to get to it (user POV)

- On a phone or tablet: open the site, tap Watch a Battle (`.fe-more [data-m=watch]`), or Replays then Watch (`.ar-row [data-a=watch]`), or type a room's code and tap Watch (`.mp-join`), or open a room's link (`/?room=<CODE>`).
- In a watched battle: drag, pinch and tap the field; tap or drag the minimap (`.minimap`); tap the side button (`.obs-side`) and the fold (`.obs-fold`); Menu (`.menu-btn`).
- In a replay: `.rp-play`, `.rp-speeds [data-s]`, and a drag along `.rp-tl`.
- On a desktop, a watched battle: middle-drag the field to pan, left-drag a box over units.

## Driving it with crown-verify

Preconditions: a server launched by this run, and `doctor` OK. The mobile journeys take `--device iphone` (default, iPhone 13 upright), `iphone-landscape`, `pixel` (Pixel 7) or `ipad` (iPad Pro 11), from Playwright's descriptors (viewport, touch, mobile, pixel ratio). Touches are real: Chrome's touch input over CDP (`Input.dispatchTouchEvent`), one finger to drag, two to pinch. Proof lands in `artifacts/<journey>@<device>/`.

- **Title.** `node $V drive "$RUN" mobile-title --device <d>`. The step `title on <d>` records the note, that Start Battle and the seats are hidden, the offered entries and the viewport meta; every control is at least about 44 px.
- **Watch.** `node $V drive "$RUN" mobile-watch --device <d>`. Steps: `one finger dragged the view` (camera before and after), `pinched apart` and `pinched together` (scale), `tapped the minimap` and `dragged along the minimap` (camera target as a share of 512), `tapped a unit: its info` (selection and the panel's name, no command buttons), `double-tapped: following the unit`, `next side`, `board folded`.
- **Replay.** `node $V drive "$RUN" mobile-replay --device <d>`. Watches a battle, fast-forwards 65 s (scaffolding), leaves through Menu, opens it from Replays; steps `play, pause and speed by taps`, `scrubbed forward by touch`, `scrubbed back by touch` (the frame against the timeline's end).
- **Room.** `node $V drive "$RUN" mobile-room --device <d>`. A second, desktop context hosts `/?room=<code>` over the dev server's signaling; the phone opens the link and `the room, watching` shows it among the watchers; the host seats a Normal AI and starts; `watching the online battle` shows the compact HUD and a pan.
- **Many sides.** `node $V drive "$RUN" mobile-many --device <d>`. A watched eight-side Hearthmouth (`?map=hearth&n=8`) run two minutes (scaffolding); the step `8 sides watched` records the rows, the shortest row's height (at least 18 px) and how many fall outside the board (none), and the sides the button visited. Run it on `iphone` and `iphone-landscape`: the two lay the board out differently.
- **Frame rate.** `node $V drive "$RUN" mobile-perf --device <d> --gpu`. A Hard AI battle on seed 4242 is run eight minutes without drawing and the terrain painted (scaffolding), the camera put on the biggest army, then 8 s measured at 4× CPU throttle (CDP `Emulation.setCPUThrottlingRate`): fps, p50/p95 frame times, and the per-frame split (sim, AI, HUD, render…). It gates 30 fps only with `--gpu`: software GL rasterises on the throttled CPU too.
- **Desktop drag.** `node $V drive "$RUN" watch`: the step `click-dragged the view`.

## Gotchas

- `touchOnly()` reads media queries: Playwright's mobile descriptors report a coarse pointer and no fine one, so `html.touch` is set. A plain desktop context with a small viewport gets the compact HUD (`.hud.compact` also follows width ≤ 900 or height ≤ 520) but not the watch-only title.
- Workers duck into mines and building sites, so the unit tapped is chosen afresh on each try among units drawn on screen.
- A flick glides only if the finger lifts within two drawn frames or 80 ms of its last move. The journey sends its last move and the lift together, so no frame falls between them.
- A double tap whose second tap misses a walking unit still follows the unit the first tap hit; the journey tries the double tap up to three times, as a busy frame can hold a tap back past 400 ms.
- Scrubbing a replay backwards rebuilds it at that frame under the curtain; the journey waits for it to lift before its screenshot.
- Frame rates on the shared dev box swing with its load: read `mobile-perf` numbers with the load average in mind.
- Not covered: Settings, the codex and About on a phone (they open, but no journey proves their layout); `/?watch=<scenario>` by touch (same controls as Watch a Battle); a room with no watcher's place left (the note says so; untested).
