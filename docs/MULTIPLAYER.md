# Online play

Crown's multiplayer copies the architecture of slag (`~/src/slag`, `docs/NETCODE.md` there), which works well. This page summarises slag's design, says how Crown maps onto it and where it differs, and explains how to run, test and deploy it.

## slag's design, in brief

- **A room is its URL.** Everyone who opens `/r/<CODE>` is in the same room. There is no matchmaking (slag adds a public lobby list on top).
- **Transport: WebRTC data channels in a star around the host.** The host is the member with the lowest join order. Guests link only to the host. Each link has a reliable ordered channel and an unreliable one.
- **Signaling is serverless.** Small Next.js route handlers on Vercel (`POST /api/net/<op>`: join, beat, poll, signal, members, gone, leave) keep presence and handshake mailboxes in Redis. Redis comes from the Vercel Marketplace (Upstash, free tier, REST API). Local dev uses an in-memory store behind the same handlers. A handshake costs one offer and one answer, each carrying all its ICE candidates (no trickle). Once links are up, the API sees only a 20 s heartbeat.
- **Authority: host-sequenced lockstep.** The sim is a pure function of `(seed, inputs)`. Every machine runs the whole match. The host stamps everyone's inputs into per-frame bundles and sends them out. Guests apply bundles strictly in frame order. Nothing but inputs and sequenced actions crosses the wire, except snapshots for joins, resyncs and host migration.
- **Tick rate and input delay.** 60 Hz ticks, driven by a worker timer so a hidden tab keeps ticking. The host plays with zero input delay. Guests predict (rollback and re-simulate, which matters for a platformer). A per-guest jitter buffer keeps guest frames arriving just in time.
- **Desync detection.** Every 60 frames each guest sends an FNV-1a hash of its state; the host compares. On a mismatch the host sends that guest a full snapshot, backing off up to 30 s if it keeps drifting.
- **Determinism discipline.** A seeded RNG in the sim. No wall clock, timers or DOM in deterministic code, enforced by lint. Transcendental `Math` functions are replaced by fdlibm ports (`dmath.ts`), because they differ between browser engines.
- **Disconnects.** 2.5 s of silence means a peer is suspect. A guest keeps its seat for a 5 s grace, then is marked `away`, then dropped after 40 s. When the host dies, each guest elects the next-lowest order on its own, links to it, and the new host resumes from the furthest snapshot. Fencing and store checks prevent split brain.
- **Testing.** Unit tests over a fake RTC network and clock, plus `pnpm online-test`: real WebRTC between headless Chromium pages against the real routes, with crashes, migrations and latency.

## How Crown maps onto it

| | slag | Crown |
|---|---|---|
| Room | `/r/<CODE>` | `/?room=<CODE>` (static site at the root, so no rewrite needed) |
| Transport | WebRTC star, `rel` + `rt` channels | WebRTC star, one reliable ordered channel (`src/net/transport.ts`) |
| Signaling | Next route handlers + Upstash | A Vercel Function (`api/net/[op].ts`) + Upstash; the same handlers run as Vite dev/preview middleware on an in-memory store (`src/net/server/`) |
| Per-frame data | every player's input bits, every frame | only **commands** (move, attack, build, train, …): an RTS player acts a few times a second, not every frame |
| Authority | host-sequenced lockstep | the same: the host stamps commands with a frame and bundles them (`src/net/session.ts`) |
| Prediction | rollback for the guest's own runner | none: a guest simulates only frames a bundle has covered, so its orders take a round trip. Fine for an RTS |
| Tick | 60 Hz, worker timer when hidden | 60 Hz (`Game.STEP`), worker timer when hidden |
| Desync | hashes every 60 frames → snapshot resync | hashes every 60 frames → the match ends for everyone. Crown can't snapshot its Three.js-backed entities yet |
| Disconnect | grace, away, drop; host migration | silence pauses everyone, a minute later the player surrenders and the rest play on; a guest back within the minute (a refresh, a dropped tab) rejoins by re-running the command log; losing the host ends the match (no migration yet) |
| Players | up to 8 plus watchers | 2 to 8 in a mode (1 v 1, 2 v 2, 3 v 3, 4 v 4, custom teams, free for all; `LOBBY.md`), plus up to 16 watchers |

### The pieces

```
browser ── WebRTC data channel ── host browser        commands, bundles, hashes
   └───── POST /api/net/<op> ── Redis (Upstash)      finding the host, the handshake, a heartbeat

src/core/rng.ts          the sim's seeded random stream
src/core/Commands.ts     the command layer: serialisable player actions, applyCommand, validCommand
src/core/ScriptBot.ts    a scripted player that acts only through commands (tests)
src/determinism.ts       /?determinism=<min>: replay a command log, AI vs AI; tools/determinism.mjs
src/net/signal-protocol.ts  wire types and limits shared with the server
src/net/server/          handlers.ts (one function per op, plus the HTTP edge), store.ts (Upstash REST, in-memory)
src/net/transport.ts     WebRtcTransport, BroadcastTransport (&net=bc: tabs of one browser, no server)
src/net/session.ts       NetSession: lobby, lockstep, hashes, pause and drop
src/ui/Lobby.ts          the room screen
api/net/[op].ts          the Vercel Function
tools/online-test.mjs    a whole match between headless browsers over real WebRTC
```

### Determinism in Crown

- **Randomness.** Everything that changes game state draws from `srand()` (`src/core/rng.ts`), seeded by `GameOptions.seed`: the AI, damage rolls, crates, storms, critters, wander, where shots land and the Thornwild's groves. Purely visual randomness keeps `Math.random()`: sparks, debris, voice lines, farm facing, lightning. The split matters because visual code often runs only when the local player can *see* something, and two players see different things. A sim draw inside `if (isVisible(…))` would desync. Building `aimPoint` takes the random source as an argument for this reason: projectiles pass `srand`, effects use the default.
- **Sight.** The drawn fog is this machine's alone. Single player makes the local player's soldiers target only what the local fog shows. In a networked game (`GameOptions.online`), `Game` keeps a per-side vision grid on the sim clock, and every side's soldiers target by their own side's sight.
- **Clock.** Every game steps in fixed `Game.STEP` (1/60 s) ticks counted by `game.frameNo`: lockstep, single player (since the replays work) and the headless runs alike. No game logic reads the wall clock (`performance.now` is used only for voice throttling, terrain paint budgets and frame timing).
- **Ids.** Entities are numbered from 1 in every game (`resetEntityIds`), and commands name entities by id.
- **Commands.** Input, the HUD and the war table never call a unit's or building's mutating methods. They build a `Command` and call `game.issue`. Single player applies it at once. A networked game sends it to the host, which applies it on every machine at the frame it stamps. `smartOrder` remembers the orders it just gave, because in a networked game `u.order` doesn't change until the command lands.
- **Drawing never feeds the sim.** Entities hold no model: the view's `render/Looks.ts` makes each look and poses it from the sim's plain state every frame (snapped to the pixel grid for the eye), and nothing it does is read back. Where a shot leaves a unit and how tall a body stands are plain numbers (`src/core/stature.ts`, the art measured), the same on every machine and headless. A shot once left from a model's muzzle, so a snapped root made machines that draw at different rates drift (fixed in 9addae8); that whole class is gone. Rules code reads no `game.fx`, `game.terrain` or anything of the view.
- **The hash.** `Game.stateHash()` is FNV-1a over the frame, the RNG state, every side's treasury and every entity's id, team, health, position, heading, order and queue, exact to the bit.
- **Across browser engines.** `Math.sin/cos/atan2/hypot/exp/pow` are implementation-approximated: before the fix, the same seeded game hashed differently in Chromium and Firefox from its first second. Sim code uses `src/core/dmath.ts` instead (slag's fdlibm ports, built from exact IEEE operations). `+ - * /`, `Math.sqrt/floor/round/abs/min/max`, stable `sort`, and `Map`/`Set` order are exact everywhere already. `tools/determinism-ban.mjs` (`npm run determinism:ban`, part of `npm run ci`) fails on transcendental `Math`, `**` or the wall clock in the sim files: `src/core` (bar the camera, settings, `util` and `dmath`), `Unit`/`Building`/`Entity`, `src/ai`, and the map generators, pathfinder and flow fields, since every machine generates the map too. A line of view code inside a sim file opts out with `// determinism: view (why)`. `Math.random` isn't banned there, because those files hold their own sparks and debris, but sim randomness is `srand()`, and the determinism check catches a slip. Chromium and Firefox now match on every check, and a Chrome host and a Firefox guest played two minutes on production with no desync (`tools/online-test.mjs --engines chromium,firefox --url https://crown.cramr.dev`). CI's `determinism-engines` job runs every check in Chromium, Firefox and WebKit (under `xvfb-run`, which headless Firefox needs for WebGL on a GPU-less runner) and they all match, so Safari is covered too.

### The lockstep, concretely

- The host runs at real time in fixed steps at the room's speed (Normal unless the host picks another; every machine paces by it), catching up at most 8 steps per frame. For each step it applies the commands that arrived since the last one, stamped with that frame, then steps. After each update it sends every guest `{t:'b', f, c}`: "frames up to `f` are final, with these commands".
- A guest simulates frame `f` only once a bundle has covered it. It keeps a frame or two of slack, catches up faster when it's further behind, and acks its frame ten times a second. The host stops if it gets 3 s ahead of the slowest guest.
- A guest's commands go to the host as soon as they're given (`{t:'c'}`). The host stamps them for that guest's own side, whatever they claim. `validCommand` is the trust boundary: nothing a peer sends can throw. `applyCommand` ignores commands naming another side's entities.
- Every 60 frames each guest sends its state hash (`{t:'h'}`). The host compares it with its own; a mismatch ends the match for everyone and logs both hashes.
- Everyone pings every 500 ms. A player silent for 2.5 s pauses the match (a banner says who and for how long). After 60 s the host sequences a `surrender` for that side, so every machine drops it at the same frame. A guest that hears nothing from the host for 60 s declares the match over.
- **Rejoining.** A guest that refreshes or loses its tab keeps its peer id (sessionStorage), so when it comes back to `?room=<CODE>` and says hello, the host knows its seat. The host answers with the match's start and its whole command log so far (`{t:'log'}` in parts of about 48 KB, then `{t:'resume', f}`), and holds the match for it as it held it through the silence: the banner reads "Name (catching up, 40%)", with no drop countdown while its acks climb. The guest builds the game from the seed and re-runs the log without drawing or sound (`NetSession.catchUp`, under the loading curtain), as fast as its machine steps, posting its hashes as it goes, then joins the stream at the frame the host stopped at. The host checks the hashes it still holds (the last two minutes), so a rejoin that came out different ends the match as any desync does. A player the match has already dropped (a minute gone: its side yielded) comes back to watch. A guest whose link drops and reconnects without a refresh still has its game, says so in its hello, and just carries on. The rejoining machine keeps the whole log, so its replay is the whole match.
- **Late watchers.** Anyone who opens a room whose match is under way watches it, if the room has a watcher's place: the same log and resume, up to where the watch delay has the stream, and the match never waits for them. With a watch delay the host now holds the watchers' stream back even when nobody watches yet, so a late watcher picks it up exactly there.
- Surrender (game menu) is a command like any other. Quitting surrenders first.
- **Chat** (Enter in a battle, `src/ui/chat.ts`) never touches the lockstep: a guest sends `{t:'say'}` to the host, which rate-limits it (five lines in five seconds) and relays `{t:'chat', side}` to each machine that hears it: every player and watcher, or (`/t `, or Tab in the box) the speaker's allies only. Nothing in the replay log, nothing the sim or the hash reads. Watchers listen but don't speak, and hear the watch delay late: the host holds each line until its watchers' stream passes the frame it was said at, then sends it stamped with that frame, and a watcher still catching up shows it when its view gets there (so a plan said aloud never reaches them before the play). Lines are at most 120 characters, shown as text. The pause key says an online match can't pause. `tools/online-test.mjs` checks it every run.
- **Observers.** Up to sixteen people per room (`MAX_OBSERVERS` in `signal-protocol.ts`) can watch instead of play: someone joining a room with no open seat watches, and anyone can switch in the lobby (`session.watch(on)`), or take an open seat back (`session.sit(i)`).
  - The start message names them. An observer runs the whole game from the seed and the host's bundles, as a spectator with every side revealed, and gives no orders (`send` drops them).
  - The host never waits on an observer: not for its acks (the lead limit counts seats only), nor its silence. An observer that falls out of step is told alone, and the players play on.
  - **The watch delay.** The room can hold the watchers 1, 2 or 5 minutes behind the battle, so nobody can scout for a friend. The host enforces it: the players get each bundle as it's played; the watchers get bundles only up to `frameNo − delay`, with the commands stamped before that, so a watcher's machine never holds what it may not see yet. Hashes are kept the delay longer, so a watcher's late hashes are still checked.
  - Joining a match already under way replays the command log from frame 0 ("Late watchers" above).
  - `tools/online-test.mjs --observers N [--delay S] [--drop]` checks it: the observers' hashes match the players', with a delay they run that far behind, and when one leaves the players never pause.
  - **What one host carries** (the cap): see "Observers: the measured limit" below.

### Observers: the measured limit

`MAX_OBSERVERS` was 4, a cautious guess, and the signalling store held only `MAX_PLAYERS + 2` peers a room, so an
eight-player match took two watchers at most. Each watcher is one more data channel from the host carrying the
command stream, and the host never waits on one, so its cost is one small send per update per watcher.

Measured on the dev box (`tools/online-test.mjs --players 8 --observers 16 --minutes 2`, a production build under
`vite preview`, every page in headless Chromium with software GL, the box at load average ~45 from other work):

| | 2 v 2: 2 players, 2 computers, 2 watchers | free for all: 8 players, 16 watchers |
|---|---|---|
| Links from the host | 3 | 23 |
| Sent by the host | 1 KB/s, 40 messages/s | 2.7 KB/s, 112 messages/s |
| Host time spent sending | not measured | 0.22% |
| Most bytes ever waiting in a channel | 175 | 270 |
| Result | pass: 1 min, 63 hashes compared | **pass**: 2 min of game time, 87 hashes compared, no desync |

(The host steps slower than 60 a second on a machine this loaded, so it sends fewer messages than a real host would; the per-send cost and the backlog are what carry over.)

What that means for a real host: a bundle is about 30 bytes of JSON, sent once per update to every link; at 60
updates a second and ~70 bytes of UDP, DTLS and SCTP framing on each, a link costs about 6 KB/s. Eight players and
sixteen watchers is ~150 KB/s (1.2 Mbit/s) of upload and about 1,400 sends a second, a few percent of one core
at the 25 µs a send measured above. The cap is set at **16**, what was measured end to end; the arithmetic leaves
room for more on a good uplink, and past that the relay in `LOBBY.md` is the way, not a bigger star. The test
machine, not the host, was the limit: twenty-four browsers each simulating the whole match.

## Up to eight sides

A match holds two to eight sides (`MAX_SIDES` in `src/core/defs.ts`), each player their own.

- **Team numbers.** `Team` is `0`–`7`. Everything nobody plays (monsters, critters, mines, villages, crates, bridges) is `NEUTRAL` (8), and `Side` is either. *Neutral used to be team 2*; new code must use `NEUTRAL`, never a literal 2.
- **Sides.** `GameOptions.sides` lists each side's people in order. `faction`/`enemyFaction` remain for two. Anything that addressed "the other side" now loops over `game.teams()`. Villages go to whichever single side holds one; two or more contest it.
- **The end.** The match ends when one side (or none) stands. A side beaten earlier sees its defeat screen with **Watch the Battle**, and the map is revealed. Its machine keeps simulating, because a lockstep peer can't stop while others play on.
- **The map.** Two sides play the Vale (`mapgen.ts`). Three to eight play the Crowned Ring (`src/world/realm.ts`), which is n-fold symmetric so every seat is alike. Halls sit on a ring near the edge, each with a home vein, a second vein and a ley stone. A ridge with a pass splits each pair of neighbours. Each gap holds a village, then a lair beside a rich vein. A lake at the heart gives the shipyards water. Noise is read in each sector's own mirrored angle.
- **Colours.** Sides 0 and 1 keep the art pack's blue and red. Sides 2–7 (gold, green, violet, orange, pink, black) wear side 0's sprites with the cyan team paint turned to their hue (`toTeamHue` in `src/pixel/mw.ts`). Hero art's magenta placeholders take `TEAM_RAMPS[side]` as before. `TEAM_CSS` and `TEAM_RAMPS` in `src/pixel/palette.ts` list the eight sides, then neutral at index 8.
- **Teams.** Alliances (`GameOptions.alliances`): allies never fight, share sight, take villages together and win together. The lobby's mode sets them (`src/world/modes.ts`, `LOBBY.md`).
- **Single player** holds up to eight sides too: a skirmish fills any seat with the computer, ally or foe. The AI picks the nearest foe that isn't an ally (`Game.pickFoe`).

## Maps, player counts and layouts

- **Which map.** `src/world/maps.ts` lists the maps and the players each holds (`min`, `max`, a team map's `sides`), and `GameMap` generates through it. A new map is a generator `(map, seed, sides, layout)` plus an entry in `MAPS`. The lobby offers the maps the room's mode plays (`mapsFor` in `src/world/modes.ts`).
- **Layouts.** The land keeps its tuned seed (`TERRAIN_SEED`). Where the expansions lie (veins and their richness, villages, ley stones, lairs) comes from `GameOptions.layout`, which defaults to the match seed, so every battle draws its own. Layout 0 is the classic hand-placed map.
  - On the Vale, each start always keeps its home vein and ley stone. A drawn layout then picks:
    - a natural vein, two lane veins, and three lairs, one of them guarding a rich vein;
    - four villages and two contested ley stones;
    - each from candidate zones (`VALE_ZONES` in `mapgen.ts`), with a spot inside the zone and a richness.
  - Every pick is checked on both halves and mirrored. Veins are placed after the roads and before the woods.
  - On the Ring, one draw places each sector's sites, and every sector gets the same.
  - Picks come from the layout's own `mulberry32` stream and use `dmath`, so every machine and browser draws the same map.
- **Previews.** `mapLayout(layout, sides)` (`GameMap.ts`) builds just the map, with no renderer and no units, for menus. Over 40 layouts each at 2, 3, 4 and 8 sides, every site was placed, every site and hall was reachable, and every Vale site had its mirror.

## Running it

- `npm run dev` serves the game and the signaling API on an in-memory store. Open the game, choose **Multiplayer → Create a Game**, and send the link (or the five-character code) to the others. They choose **Multiplayer → Join**, or just open the link.
- `?room=<CODE>&net=bc` skips the server: tabs of one browser talk over BroadcastChannel.
- `&bot=1` hands this machine's side to the scripted player.

## Testing

- `node tools/determinism.mjs [--minutes 5] [--seed N] [--engines chromium,firefox,webkit]` needs a server on `:5206`. With several engines, every check's hash sequence must also match across them. It plays a game with two scripted players acting only through commands, records the command log, and replays the log alone on the same seed. It does the same with four sides on the ring map. It also plays AI against AI twice for twice as long. It compares state hashes every second. Putting `Math.random()` back into the damage roll makes it fail (checked).
- `node tools/online-test.mjs [--minutes 5] [--players N] [--ai normal,hard] [--mode 4v4] [--teams 1,1,2,2] [--observers N] [--delay S] [--drop] [--rejoin] [--late N] [--shots dir] [--engines chromium,firefox]` runs a real networked match between headless Chromium pages over WebRTC, through the dev server's signaling API. Each side is a scripted player. The host's own hash check runs throughout, and at the end the script compares every per-second hash the pages share. `--drop` closes a guest a minute in, and checks the rest wait for it and then play on. `--rejoin` reloads a guest a minute in and checks the host holds for it, it comes back to its own side, and every machine's hash agrees after; `--late N` has N watchers join the match under way. It logs the host's load: bytes and messages sent a second over every link, the share of its time spent sending, its update time, and the most bytes left waiting in any data channel.

## Deploying

The game stays a static Vite build at the site root. The only server part is the signaling function.

1. **The function.** `api/net/[op].ts` is a Vercel Function (Node runtime, Web `Request`/`Response`). Vercel builds anything in `api/` alongside a Vite site with no configuration, so `/api/net/join` and friends just work on the same origin. It runs as Node ESM (`"type": "module"`), so every relative import it reaches (`src/net/server/*`, `src/net/signal-protocol.ts`) must name its `.js` extension; extensionless ones crash every call with `FUNCTION_INVOCATION_FAILED`. Production is `https://crown.cramr.dev`; `node tools/online-test.mjs --url https://crown.cramr.dev --minutes 1` plays a match against it.
2. **The store.** In Vercel, go to the project's **Storage** tab, connect an **Upstash Redis** store from the Marketplace, enable it for Production and Preview, and redeploy. The integration sets `KV_REST_API_URL`/`KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`; either pair works). Without a store, every op answers `503 unconfigured` and the lobby says online play is unavailable. Single player is unaffected.
3. **TURN (optional).** Public STUN (Google, Cloudflare) is built in. Roughly 10–20% of player pairs sit behind NATs that need a relay. Set `CROWN_ICE_SERVERS` to a JSON array of `RTCIceServer`, e.g. `[{"urls":"turn:turn.example:3478","username":"u","credential":"c"}]`. It reaches every browser, so use credentials meant for that.
4. **Abuse limits** (slag's): every op checks origin (same site only), size (20 KB) and a per-instance rate limit of 600 requests a minute per client IP before touching Redis. The Vercel Firewall is the real defence against a determined caller; the store's free tier is a hard cap, so the worst case is online play stopping, not a bill.
5. **Budget.** Each op is one or two Redis pipelines. A joining guest polls twice a second until linked (a few seconds). A host polls once a second for the whole match, so a late guest or a reconnect is admitted quickly. Everyone beats every 20 s. A two-player hour is roughly 3,600 host polls plus a few hundred other commands, well inside Upstash's free 500K commands a month for casual play. To stretch it, slow the host's poll once the match has started.

Keys: `crown:<ROOM>:n` (join counter), `crown:<ROOM>:m` (members by join order), `crown:<ROOM>:p:<peer>` (liveness, 50 s), `crown:<ROOM>:b:<peer>` (handshake mailbox, 30 s). Everything expires by itself.

**The public list** (the title's **Open Games**). A room is listed unless its host sets it to invite only (the room's **Listed** option). The host advertises it with `advert` (`RoomAd` in `signal-protocol.ts`: host name, mode, map, seats filled and open, watchers, under way or not): when the lobby changes, at most once every 3 s, and with every beat; the match's end, invite only, or the host leaving takes it off. Only the room's host may advertise it (the API checks the lowest live member), and the last member to leave removes it. Keys: `crown:rooms` (a sorted set of rooms by their last advert, at most 40) and `crown:ad:<ROOM>` (the advert, 50 s). `list` sweeps adverts older than 50 s and returns the newest 40 in two pipelines; the title's Open Games reads it every 4 s while it is open. Budget: a listed room costs about five commands an advert (two to check the host, three to write), roughly fifteen a minute; each person reading the list costs three every 4 s, about 45 a minute, only while the dialog is open. The list is open to anyone on the site: it names the host and the room code, nothing else.

## Next steps

- **More watchers than one host carries:** a relay (watchers feeding watchers, or a delayed broadcast through the signalling store), designed in `LOBBY.md`.
- **Balance the ring map**: it is laid out, symmetric and walkable everywhere, but untuned.

- **Host migration:** every guest holds the full state up to its last bundle, so the next in line could take over from the common frame.
- **Render interpolation:** lockstep steps at 60 Hz; on high-refresh screens units step visibly every other frame.
- **A faster rejoin for long matches:** re-running the log costs the whole match's sim time. Headless, a 10-minute AI-against-AI game (134 units at its end) re-ran in 5.8 s on the dev box (about 0.16 ms a frame; `tools/determinism.mjs`), so a 30-minute match with bigger armies is perhaps half a minute to a minute, and everyone waits that long for a returning player. A snapshot every few minutes would bound it, once entities can be snapshotted. Measured end to end (`online-test.mjs --rejoin --late 1`, the box at load ~90): a guest reloaded a minute in was back on its side 80 s later. Nearly all of that was the page booting (about 30 s) and building its world (about 40 s) under that load; the re-run itself took 0.4 s for 1,548 frames.
