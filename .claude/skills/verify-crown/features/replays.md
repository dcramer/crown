# Replays

Every battle a player leaves after its first minute, or finishes, is kept in the browser (the last 20). The title's Replays entry lists them, and Watch replays one in the viewer, with speed controls, a timeline and an end check against the recording. Export and Import move a replay as a file.

## Sub-features

- `replays-keep`: a battle left after one minute appears in the list.
- `replays-watch`: Watch opens the viewer, and the URL holds `replay=<id>`.
- `replays-export`: Export downloads a `.crownreplay` file.
- `replays-import`, `replays-delete`: file and list management (not covered by a journey yet).

## How to get to it (user POV)

- Title: click Replays (`.fe-more [data-m=replays]`), then Watch on a row (`.ar-row [data-a=watch]`).
- Open `/?replay=<id>` for a replay this browser has kept.

## Driving it with crown-verify

Preconditions:

- A server launched by this run, and `doctor` OK. The journey makes its own replay; a fresh context has none.

- **Keep and watch.** Run `node $V drive "$RUN" replays`. Proof:
  - the step `battle fast-forwarded past one minute (scaffolding)`;
  - `replay list` with at least one row;
  - `replay playing` with a `url` containing `replay=`;
  - one page load.
- **Export.** Run `node $V drive "$RUN" replay-export`. `replay exported` records a file name ending `.crownreplay`.

## Gotchas

- A battle shorter than a minute isn't kept. The journey fast-forwards 65 s with `game.step()` (the real fixed step) as logged scaffolding. `game.simulate()` doesn't advance the frame counter the recorder reads, so a battle fast-forwarded with it is never kept.
- Replays live in the browser context's IndexedDB. A new context starts empty, so `/?replay=<id>` from another run won't resolve.
- Import and Delete aren't covered. Report them as unverified.
