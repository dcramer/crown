# Match setup and starting a battle

The home screen is the War Council: a player chooses a map (which fixes the number of seats), who sits in each seat (You, Easy/Normal/Hard AI, Open seat, Closed), each seat's people and team, and a seeded layout. Start Battle then dissolves the title into a running battle without loading a page.

## Sub-features

- `setup-title`: the page boots (pixel crown loader), then shows the War Council, the build tag and the small entries.
- `setup-cyclers`: the Map, Players, Who, People and Team cyclers change their values in place.
- `setup-start`: Start Battle opens a battle with your hall and workers; the URL names the match.
- `setup-room`: with an Open seat, the primary button becomes Open the Room, and opening it moves to the room screen; browser Back returns to the title.

## How to get to it (user POV)

- Load the site root: the War Council is the home screen.
- Click Start Battle (`.go.start`), or press Enter when it has focus.
- Use the ‹ › arrows on each cycler, or the arrow keys once the War Council has focus.

## Driving it with crown-verify

Preconditions:

- A server launched by this run, and `doctor` OK.

- **Title.** Run `node $V drive "$RUN" title`. Its screenshots show the boot crown, then the War Council. `journey.json` lists `more: [watch, replays, codex, settings, about]` and the build tag.
- **Start.** Run `node $V drive "$RUN" start-battle`. The step `battle running` records `url` containing `play=1`, `units > 0` and `buildings > 0`, with one page load.
- **Cyclers.** Run `node $V drive "$RUN" setup-cyclers`. `cyclers changed` records the map and seat 2's who before and after; both differ.
- **Room.** Run `node $V drive "$RUN" room`. Seat 2 becomes `Open seat`, the button reads `Open the Room`, `room opened` records `?room=`, and Back returns to the title, with one page load.

## Gotchas

- The boot loader covers the page until the title has drawn. Wait for `#boot` to be gone *and* `.go.start` to exist before clicking (`titleReady` does this).
- The War Council's default opponent is a Normal AI with a Random people, so the enemy faction varies run to run. Don't assert it.
- The room journey proves opening and leaving a room only. Joining it from a second browser (online play) is not covered; `tools/online-test.mjs` does that.
