# The lobby: game modes, teams and watchers

How Crown sets up a match, on the title's War Council (a local skirmish) and in an online room. What we took from
the lobbies players already know, what we left, and why. Code: `src/world/modes.ts` (the rules),
`src/ui/council.ts` (the shared board), `src/ui/title.ts` (local), `src/ui/Lobby.ts` and `src/net/session.ts`
(online). Netcode is in `MULTIPLAYER.md`.

The room in [1 v 1](lobby/room-1v1.png), [4 v 4](lobby/room-4v4.png) (a guest ready, a one-minute watch delay,
two watching) and [free for all](lobby/room-ffa.png); the home screen's council in [4 v 4](lobby/title-4v4.png); a phone watching a room, [the map and its facts](lobby/phone-facts.png).

## What the others do

**StarCraft II** (custom and versus lobbies). A *Mode* list leads (1v1, 2v2, 3v3, 4v4, FFA, Custom), and the
map list filters to the maps that mode plays. Slots stand under team headings; each is a player, Open, Closed
or a computer at a difficulty, with race, colour and handicap. Observers have their own list, and a custom lobby
can hold referees. There is no ready check: the host starts.

**Age of Empires II and IV, Definitive Editions.** A list of players with civilisation, colour, team and *start
position* columns, and a ready tick that every player sets before the host may start; changing a setting clears
everyone's tick. The host's settings sit beside the list: map, map size, game speed, *Lock teams* (players can't
change their own team), *Teams together* (allies spawn next to one another; off, they're scattered), *Lock speed*,
and a spectator section: whether spectating is allowed, and a **spectator delay** (two minutes in ranked) so a
watcher can't scout for a friend.

**Beyond All Reason / SpringRTS.** Teams are **boxes**, "Team 1", "Team 2", …, with a Spectators box after them.
A player joins a team by dragging themselves (or clicking *Join*) into its box; the host can move anyone. Each
row shows a ready mark, the faction and the colour. The map preview shows each team's start box. Spectators
are a long list; the big games have dozens.

**Warcraft III Reforged.** *Forces* (Force 1, Force 2) hold the slots; each slot is Open, Closed, a computer
(Easy, Normal, Insane) or a player, with race, colour, team and handicap. Options: lock teams, full shared unit
control, random races, observers (none, on defeat, allowed, referees).

## What we adopted

- **The mode leads.** One *Mode* cycler, SC2's list: **1 v 1**, **2 v 2**, **3 v 3**, **4 v 4**, **Custom
  teams** and **Free for all**. The mode decides which maps are offered (`fits` in `modes.ts`, from each map's
  `min`, `max`, `sides` and `ffa`), how many seats show, and every seat's alliance id (`TEAM_BASE + team`, or
  the seat's own index when it stands alone). The map still owns its seat count, as the user decided before: a
  preset's count is fixed, custom teams and free for all walk the map's range, and anyone past the last seat
  watches.

  | Mode | Maps | Seats | Teams |
  |---|---|---|---|
  | 1 v 1 | the five duel maps | 2 | one a side |
  | 2 v 2 | the Moot, the Long Ice, the Crowned Ring | 4 | first half against second |
  | 3 v 3 | the Mirefields, the Crowned Ring | 6 | the same |
  | 4 v 4 | the Tithefields, the Wheelfen, the Crowned Ring | 8 | the same |
  | Custom teams | every map of three seats or more but the Hearthmouth | the map's range | each seat picks Team 1–4 (the map's own sides to start: the Sherds open 2 v 2 v 2) |
  | Free for all | the Crowned Ring, the Hearthmouth | the map's range | none |

  A preset offers its own team maps first and the Ring (n-fold, so any split is fair) after them. The
  Hearthmouth is made for eight on their own (`ffa: true`), so it is offered for free for all only.
- **Team boxes** (BAR, SC2, WC3's forces). The seats stand in a box per team, one box for free for all. Each
  row is a colour chip (its side's colour, and the shield on the preview at the hall it takes), who sits there
  (you, a person, the computer at Easy, Normal or Hard, Open, Closed), their people, and in a custom split their
  team. Changing a seat's team moves it to that team's box.
- **Start positions you can see before the start.** The seats take the halls in *side order* (`sideOrder`):
  teams together, each team in a run of neighbouring halls; apart, the teams alternate round the map. The order
  is fixed, not shuffled, so every chip's colour and every shield on the preview is where that seat will be.
  *Teams together* is offered only where it means something: a team mode on a map without fixed sides (the
  Ring). On a team map the halls already split by side.
- **Ready** (AoE). Online, each seated guest says Ready; the host's Start waits for all of them, and the head
  says who it's waiting for. Any change to the settings clears every Ready, so nobody is started into a match
  they didn't agree to.
- **Sit** (BAR's join-a-team, AoE's click-a-slot). Every open seat shows a *Sit* button to anyone in the room
  not in it, seated or watching: that's how a player changes team in a preset, or a watcher takes a seat.
- **The host's settings**, at the right under the map and its preview: mode and players over the seats; then
  the map, its layout, **Speed** (every machine plays at the host's), **Purse** (each side's opening gold and
  aether: Low half, Default, High three times; `GameOptions.purse`, so a replay keeps it), **Teams together**, **Lock teams** (online:
  guests can't change team or Sit across teams; the host still can) and **Watch delay**.
- **The map's facts under its preview** (AoE's and SC2's map panel): who plays it (the range, and its split:
  4 v 4, three teams of two, each for themselves), its size and land, its veins (and how many a hall), villages,
  lairs and ley stones, its twist (a mere that freezes, fords the tide drowns, a pit that spills monsters…), and its
  ground (bridges, fords, high ground, marsh). All of it is read from the map as generated for the preview
  (`mapFacts` in `council.ts`), so it can't drift from the map; only each twist's wording is written down. The map's
  one-line description moved to the preview's tooltip, to keep the board on a 1600×900 screen.
- **A clear watchers list** (BAR, SC2): its own box under the teams, "Watching · 3 of 16", with names. A phone
  or tablet joining a room still lands there (`touch.ts`: the title is watch-only on a touchscreen).
- **A watch delay** (AoE, SC2 tournaments): none, 1, 2 or 5 minutes. The host holds the command stream back
  from the watchers by that much (`hostUpdate` in `session.ts`), so a watcher's client never has what it isn't
  meant to see yet; this is enforced at the source, not by the watcher's own client.
- **Open Games** (SC2's custom-game browser, AoE's lobby browser): the title's list of rooms their hosts have
  listed, each with its host, mode, map, seats filled and open, and watchers, and a Join (an open seat) or Watch
  (full, or under way) button. A room is listed by default; the host's **Listed** option makes it invite only
  (`Open Games` / `Invite only`). A match under way stays listed, for late watchers. The list lives in the signalling
  store (`MULTIPLAYER.md`, "The public list").
- **Back after a refresh** (AoE's rejoin): a player whose tab reloads or drops comes back to their own seat, and
  anyone can watch a match already under way; both re-run the match so far from its command log
  (`MULTIPLAYER.md`, "Rejoining").

## What we skipped, and why

- **Choosing a colour.** A side's colour is its index (`TEAM_CSS`), read all through the renderer, the minimap
  and the war table. Free colours would be a renderer-wide change for little; the chip and shield already tie a
  seat to its colour and its hall.
- **Choosing a start position by hand.** The side order puts allies together or apart, which is the choice
  that matters; a per-seat position picker is more UI than it's worth until a map has positions that differ.
- **Drag and drop between boxes.** BAR's drag is great with a mouse and poor on touch; the team cycler and Sit
  do the same with the controls the council already has (and the keys walk them).
- **Handicap, random-civ rules, shared unit control, referees, a "lock speed" separate from the host's.** None
  is asked for yet; each is a line of options away when it is.
- **A lobby chat.** Players arrange a match in whatever they used to send the link.
- **Spectating as a match option ("observers allowed").** Watching is always allowed, late comers included;
  an invite-only room keeps strangers out.

## How many can watch

`MAX_OBSERVERS` (`signal-protocol.ts`) started at 4, a guess. In the star every watcher is one more WebRTC link
from the host carrying only the command stream: tens of bytes per frame. The signalling store also capped a room
at `MAX_PLAYERS + 2` peers, so an eight-player match could in fact take only two watchers; `MAX_PEERS` now
counts the watchers too.

Measured with `tools/online-test.mjs --players 8 --observers 16`, which now logs what the host sends, the share
of its time spent sending, and the most bytes ever left waiting in a data channel (the first sign of a link that
can't keep up). Eight players and sixteen watchers passed: 23 links from the host, 2.7 KB/s sent, 0.22% of the
host's time sending, never more than 270 bytes queued, no desync (`MULTIPLAYER.md` "Observers: the measured
limit"). The host's cost grows by one small send per update per watcher and nothing else (watchers are never
waited on), so the cap is set by what one home upload carries, not by the host's CPU. **`MAX_OBSERVERS` is 16.**

### Past the cap: a relay (designed, not built)

If rooms ever want more watchers than one host can feed (a tournament, a streamed match), two designs fit the
lockstep stream, which is the same bytes for every watcher:

1. **Watchers feed watchers.** The host feeds the first *k* watchers; each of those relays the bundles it gets
   to *k* more (a tree). The bundles are already ordered and complete, so a relay is a forward, plus the
   handshake (a watcher offers to a relay instead of the host). Cost: each relay's upload, one more hop of
   latency per level, and a relay leaving drops its subtree until they re-link.
2. **A delayed broadcast through the signalling store.** The host appends each second's bundles to a list in the
   store (`api/net`), and watchers poll it. That suits a delayed stream exactly (the delay hides the polling),
   needs no WebRTC per watcher, and scales with the store, at the cost of store writes for the match's length.

Option 2 is the smaller and fits the watch delay; neither is built, because one host carries the current cap.
