# Match setup and starting a battle

The home screen is the War Council: a player chooses a mode (1 v 1, 2 v 2, 3 v 3, 4 v 4, Custom teams, Free for all; `src/world/modes.ts`), which picks the maps offered and the seats; then a map (custom teams and free for all walk its range of seats), who sits in each seat (You, Easy/Normal/Hard AI, Open seat, Closed), each seat's people (and in a custom split, its team), the speed, Teams together (a team mode on the Ring), and a seeded layout. The seats stand in team boxes. Start Battle then dissolves the title into a running battle without loading a page. docs/LOBBY.md has the design.

## Sub-features

- `setup-title`: the page boots (pixel crown loader), then shows the War Council, the build tag and the small entries.
- `setup-cyclers`: the Map, Players, Who, People and Team cyclers change their values in place.
- `setup-mode`: the Mode cycler; each mode's maps, seat count and team boxes; a custom seat's team moves it between boxes.
- `setup-facts`: under the map preview, its facts (players and split, land, veins and sites, twist, ground), read from the generated map; `pick-mode` steps record them per mode.
- `setup-4v4`: a 4 v 4 starts with eight sides, allied four and four, and the computer plays on both teams.
- `setup-purse`: the Purse cycler (Low, Default, High: half, the usual and three times `START`'s 2,000 gold and 100 aether, `PURSES` in defs.ts) is saved with the council and sets every side's opening purse (`GameOptions.purse`). An open room takes it to the room, whose guests get the host's.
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
- **Mode.** Run `node $V drive "$RUN" pick-mode`. One `mode …` step per mode records its maps (walked round with the map cycler), its seat count and its boxes; `custom teams: seat 2 moved…` records the boxes before and after.
- **4 v 4.** Run `node $V drive "$RUN" start-4v4`. `the 4 v 4 battle` records eight sides, alliances `[101×4, 102×4]` and seven computer seats; the fast-forwarded step records every side's units and buildings.
- **Purse.** Run `node $V drive "$RUN" purse`. `the Purse cycler walked` records Default, High, Low, Default; `back two` records Low then High and `crown.match` keeping `high`; `battle on a High purse` records every side's gold and aether (6,000 and 300) and the gold cell.
- **Room.** Run `node $V drive "$RUN" room`. Seat 2 becomes `Open seat`, the button reads `Open the Room`, `room opened` records `?room=`, and Back returns to the title, with one page load.

## Gotchas

- The boot loader covers the page until the title has drawn. Wait for `#boot` to be gone *and* `.go.start` to exist before clicking (`titleReady` does this).
- The War Council's default opponent is a Normal AI with a Random people, so the enemy faction varies run to run. Don't assert it.
- The mode is saved with the rest of the council (`crown.match` in localStorage), but every run starts with a fresh context, so the title opens on 1 v 1.
- The room journey proves opening and leaving a room, and that the room keeps the title's mode and map. Joining it from a second browser (online play: Ready, Sit, watchers) is covered by `mobile-room` (a phone watching) and `tools/online-test.mjs` (`--mode`, `--observers`, `--delay`, and `--purse high`, which checks every machine starts on the host's purse).
