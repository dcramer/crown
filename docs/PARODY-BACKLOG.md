# Parody backlog

Ranked candidates: real-time strategy tropes Crown doesn't parody yet.

**Status** (2026-12-01):
- **Built:** #1, #2, #3, #4, #6, #8 (the notice), #10, #11, #14, #16 in `src/ui/notices.ts` and `src/ui/quips.ts`; #12, #13, #15, #17, #21 in the lore files the codex reads. They're now rows in [PARODY.md](PARODY.md) ("Notices and quips").
- **With the balance/AI session (low priority):** #7 the farm wall, #8 the rush's AI half.
- **Built since:** #9, a worker idle for a minute sits down (`src/pixel/sprites.ts`, the `sit` pose; the idle-worker button is on the HUD); #18, a ping's nearest soldier salutes it (`src/ui/Pings.ts`).
- **With art-audit:** #19 standing straighter.
- **Parody pass, 2026-12-01:** shared-trope lines built (the "Not enough gold" asides, four go hungry, as advertised, nobody moved out, floating gold, the menu confirms, tooltip second lines, loading lines; rows in [PARODY.md](PARODY.md)), and three prop gags (gold bars at the vein, the mine works' queue rope, the relic's loot beam). Per-people renames and lines went to the faction-homages session, which owns each people's game homage. Further art gags are paused with the rest of the visuals: forge "+1" plates, a scaffold progress banner, supply-crate farms, a barracks tally, a two-tile strongbox with a "?" (on one tile it is four pixels and reads as noise).
- **Awaiting owner:** #5 old words (needs an Input owner and a typed-input design; a strong Warcraft II nod), #20 tower defence (a map-event system, after balance and pacing settle), #22 the Tuskborn work grunt (audio).
designed is in [PARODY.md](PARODY.md). Everything here is a proposal for the owner to pick from.

Every row follows the PARODY.md rules: ours only (the source is named here, for us, never in the
game), never explain the joke, fair first, people talk and buildings don't, and the grim stays
grim. The premise that makes these belong is [lore/WORLD.md §0](lore/WORLD.md#0-the-premise-the-vale-is-a-board):
the Vale runs on the Rules, and the people in it have noticed.

**Scores.** **R** is recognisability (1–5: would an RTS player get it in a second?). **F** is fun in
Crown (1–5: does it make a match or a moment better, not just a smirk?). **E** is effort: **S** is
text or data only (a line, a notice, a tooltip); **M** is new behaviour inside an existing system;
**L** is a new module or system. **Score** = R × F ÷ E, with S = 1, M = 2, L = 3.

## 1. Ranked candidates

| # | Our name | Trope (sources, for us) | What it is in Crown | Kind | Gag | E | R | F | Score |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **"Work complete."** | The peasant who announces every finished job (Warcraft's) | A worker's line on finishing a building, as a notice in its people's voice: the Serf's "It's finished, my lord.", the Drudge's "Done. What next?", the Pale Hand's "It is done. We waited." | text | Every worker in the Vale says it, and they hate that they say it | S | 5 | 4 | 20 |
| 2 | **"We require more farms."** | The supply-capped "you require more…" warning (StarCraft's, Warcraft's) | The out-of-supply notice gets each people's own wording: "The men are hungry, my lord. More farms." / "The pens are empty. Dig more." / Rimebound: "The Mouth can keep no more of us." | text | The Rule everybody knows: no army may outgrow its farms | S | 5 | 4 | 20 |
| 3 | **Click-spam lines** | The unit that gets annoyed when you click it again and again (Warcraft's, StarCraft's) | After many clicks on one unit in a few seconds, its people's escalating lines as a floating text: "My lord has a great many fingers." (designed; see DESIGN-v2 Flavour) | text + small hook | The cast knows the Many-Fingered is up there | M | 5 | 5 | 12.5 |
| 4 | **The announcer** | "Our base is under attack", "construction complete", "research complete" (every RTS) | The neutral narrator notices already exist; give each people one sardonic variant on repeat alarms: the third "Our town is under attack" in a minute becomes "Yes. Still under attack." | text | Even the herald is tired | S | 5 | 3 | 15 |
| 5 | **Old words** (spoof cheat codes) | Typed cheat codes (Warcraft's, StarCraft's, Age of Empires') | Chat words in single-player that grant a small, silly, harmless thing and say so in-world: "The Vale remembers a word. Your sheep are now very confident." Never in online matches. | text + small hook | Spoof phrases only, never the real codes | M | 5 | 4 | 10 |
| 6 | **The prerequisite** | The tech tree that demands a building for no reason (every RTS) | Tooltip flavour on requirement failures: "Requires a Fletchery. Nobody knows why." on one, and only one, absurd prerequisite | text | Never explain; just the one shrug | S | 4 | 3 | 12 |
| 7 | **The farm wall** | Walling in with supply depots and farms (Warcraft II's, StarCraft's) | Farms already block; a codex line and an AI habit: Easy AI walls its base with farms, badly | text + AI | "Feeds four. Stops a cart." | M | 5 | 4 | 10 |
| 8 | **The rush** | The early all-in (every RTS, "zerg rush") | A notice when a foe's first wave arrives before minute 4: "That was quick." Hard AI tries it once a game | text + AI | Nobody likes it, everybody does it | M | 5 | 4 | 10 |
| 9 | **Idle workers** | The idle worker button and lazy peasants (Age of Empires', StarCraft II's) | An idle-worker count on the HUD with a worker sitting on a barrel; idle for a minute, a worker sits down for real | UI + art | They sit down. On the job. In a war. | M | 4 | 4 | 8 |
| 10 | **Ctrl+A** | Selecting the whole army and right-clicking the enemy base (every RTS) | Select-all-army hotkey; when more than 60 units are ordered at once, one soldier's line: "All of us? Really?" | text + small hook | The APM-free approach, mocked gently | M | 4 | 4 | 8 |
| 11 | **The APM flex** | Clicking very fast to look skilled | Clicking the same empty patch of ground many times in a second plants a tiny flag that says "Busy." and nothing else | small hook + art | No effect on play, ever | M | 4 | 4 | 8 |
| 12 | **Pathing** | Units walking around the whole map because one tile is blocked (every RTS) | A codex line on the Halberdier ("Will take the long way. Has never once been told why.") and a notice when a unit gives up on a path: "One of ours has gone the long way round." | text | Honest about a real flaw | S | 5 | 2 | 10 |
| 13 | **The ghost building** | Fog that remembers buildings that have since been destroyed | Already true in the fog; a codex line on the war table: "What you last saw is what you think is there." | text | | S | 3 | 2 | 6 |
| 14 | **GG** | Typing "gg" before leaving | On defeat, the beaten side's champion says a two-word line in its people's voice ("Good war." / "Good meat." / "We will wait.") | text | | S | 4 | 3 | 12 |
| 15 | **The hero who carries** | One hero worth an army (Warcraft III's) | Nell already is; give every champion's codex card a stat line that's slightly too proud: "Kills: most of them." | text | | S | 4 | 3 | 12 |
| 16 | **The cheating AI** | Hard AI that gets free resources (most RTS) | Hard AI's income bonus, if any, is shown on the end screen as "Hard: they had help.", and the codex admits it | text | Honesty as the joke | S | 4 | 3 | 12 |
| 17 | **The build order** | Memorised opening build orders | The codex has a "Field Notes" card per people: an in-world build order written by a quartermaster with crossings-out and a doodle | text + art | "Serf. Serf. Farm. Serf. Do not build a fourth farm. (You will build a fourth farm.)" | S | 4 | 3 | 12 |
| 18 | **The minimap ping** | Alert pings and "attack here!" markers | A ping places a tiny flag in the world that a soldier nearby salutes | small hook + art | The salute is half-hearted | M | 3 | 3 | 4.5 |
| 19 | **Selection circles** | The green circle under selected units | Selected units stand very slightly straighter | art | So subtle it's almost a rumour | M | 3 | 2 | 3 |
| 20 | **Tower defence** | A whole genre built on towers and paths | A ley-storm variant event: lairs spill a wave along the road to the nearest hall, and towers pay bounty while it lasts | event | The brood walks the road in single file, as if it knows the Rules too | L | 4 | 4 | 5.3 |
| 21 | **The super unit trap** | Spending everything on one unit that dies to cheap counters | A codex line on every ultimate naming its counter in the people's own voice ("Mind the fire. It does.") — already the house style; extend to all ultimates | text | | S | 3 | 3 | 9 |
| 22 | **"Zug zug" grunts** | Iconic acknowledgement grunts (Warcraft's) | The Tuskborn's wordless calls get one recurring two-syllable work-grunt of our own | audio | Never the real phrase | S | 4 | 2 | 8 |

## 2. Recommended first batch

All text-only (S) and high-scoring: **#1 "Work complete."**, **#2 "We require more farms."**, **#4
the tired announcer**, **#6 the one absurd prerequisite**, **#14 GG**, **#15 proud champion stat
lines**, **#17 build-order field notes**. They need no new systems, change no rules, and make
every match say "this is a parody" in the first five minutes. Then **#3 click-spam lines** (a
small input hook) and **#5 old words**.
