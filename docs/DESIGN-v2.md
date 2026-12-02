# Crown — design v2: Red Alert with a crown

Status: **decisions recorded below** (2026-12-01). It supersedes the open questions in [DESIGN.md](DESIGN.md), which stays as the record of what's built: the big map, the flow economy, staffed works, villages, day/night and the war table.

## Decisions (2026-12-01)

- **Workers keep building.** Building does not move to a sidebar; workers walk out to build, staff works, repair and capture.
- **Every playable faction is asymmetric.** There are **no traditional superweapons**: the Doom Comet, Waygate and Bloodrage Drum below are out as superweapons. Each faction instead gets signature units, defences, a hero, and its own relation to night and magic (Lanterns, Nightsight, Necromancy, Heralds, Storm Totems, Wardstones).
- **Map twists come first:** monster lairs and relics, treasure crates, ley storms, burnable bridges.
- **Pace: 20–35-minute games.**
- **Monsters guard what's worth taking** (2026-12-01): besides lairs, packs guard the contested villages, the far ley stones and the richest veins. A guarded village can't be claimed while its guards live.
- **Veins run dry** (2026-12-01, RTS-GAPS #14): gold veins hold a finite amount, as in Warcraft II. See "Veins run dry" below.
- **A third faction, also asymmetric** (2026-12-01): the Thornwild, now built.
- **One classic RTS per people** (2026-12-01): each people plays as a recognisable homage to one game, with names that are sound-alikes of it: the Rimeswarm (StarCraft), the Brotherhood of the Gnash (Command & Conquer), the Night Elms (Warcraft III), the Supreme Council (Supreme Commander), the Empire of Ages (Age of Empires) and the Company of Zeroes (Company of Heroes). The Gnash alone build from a Construction Yurt sidebar; the Wonder is the Empire's own win (the shared Crown Well stays parked); Starfell is the Night Elms' ultimate. See [factions/README.md](factions/README.md#the-redesign-one-classic-rts-per-people-approved-2026-12-01).
- **At least six peoples** (2026-11-30), each with one or two ultimates that parody a classic RTS, and parody as a layer across the game. See [docs/factions/](factions/README.md).

## The six peoples

**Being rebuilt (approved 2026-12-01)** as one classic RTS per people, in this order: the Rimeswarm (was the Rimebound), the Brotherhood of the Gnash (the Tuskborn), the Night Elms (the Thornwild), the Supreme Council and the Empire of Ages together (the Wellwrought and the Lionguard), then the Company of Zeroes (the Free Companies). The table below is the game as it plays until each lands; each faction file opens with its redesign.

Every people has its own design doc in [docs/factions/](factions/README.md): the index, the matrix of how they differ, their ultimates and homages at a glance, the build order, and the template. Each file is the single owner of its people's design.

| People | One line | File |
|---|---|---|
| The Lionguard (`crown`) | A wall of steel that wins by day and builds better than anyone. | [lionguard.md](factions/lionguard.md) |
| The Tuskborn (`horn`) | A landslide with a drum in it, out of the dark. | [tuskborn.md](factions/tuskborn.md) |
| The Thornwild (`wild`, built) | The woods walk: they hide in the trees, grow their halls, and strike at dusk. | [thornwild.md](factions/thornwild.md) |
| The Wellwrought (`well`) | Few, costly stone machines on a ley power grid. | [wellwrought.md](factions/wellwrought.md) |
| The Rimebound (`rime`) | They freeze the map, bleed you slowly, and eat the magic you spend. | [rimebound.md](factions/rimebound.md) |
| The Free Companies (`coin`) | Sellswords paid by the head: fast, greedy, and gone before you arrive. | [free-companies.md](factions/free-companies.md) |

The first three split the clock (day, night, twilight); the three new peoples each own another map twist (the ley storm, spent magic, the lairs and loot). Each has one or two **ultimates** that parody a different classic RTS's signature trick, each with a visible counter. Ultimates are units, or something a unit does: no superweapons.

## Homages (design, 2026-11-30)

The user, after the ultimates: "we can do the parody for more than just these ultimate units". So affectionate parody of classic RTS games is a deliberate layer across the whole game.

**The rule** (the user, replacing "systems only": Crown is openly an RTS parody, the way slag is a platformer parody, inside the same grim world): parody openly, in mechanics *and* text, by trope and spoof: never another game's names, quotes, characters, art, music or maps. Never explain the joke; fair first. The only game named in the game is Warcraft II, once, in the About credits. Rules and the full sheet: [docs/PARODY.md](PARODY.md). The premise that makes it belong is [lore/WORLD.md §0](lore/WORLD.md#0-the-premise-the-vale-is-a-board). Which game is being parodied is for us to know, never for the UI to say.

Each people's own homages are in its file under [docs/factions/](factions/README.md).

### The map and neutrals (owner: map, routed by the coordinator)

- **The Pedlar's Wagon** (Warcraft III's goblin merchant and tavern). A neutral wagon wanders between villages. Anyone beside it can buy a one-off scroll (sight over an area, a quick mend, a burst of speed) or hire a lairbreaker. Purchases are commands. *Built:* `src/core/Pedlar.ts`, the `buy` command, wares in defs `WARES`. It rolls in at 3:00, trades 45 s at each village in turn, and each side has its own restocking stock.
- **Wellwright ruins** (Red Alert 2 tech buildings). Neutral ruins that change hands by presence, like villages:
  - the **Pumphouse** (+0.4 aether/s);
  - the **Old Watchfire** (sight 14);
  - the **Mending House** (allies within 5 tiles heal 2 hp/s).

  *Built:* `Sites.tendVillages` tends every capturable site; placement is `map.ruins` from mapgen; art in `src/pixel/hero/ruins.ts`.
- **The Sunder's eel** (Dune's sandworm). Something big lives in the river. When more than 12 units stand in ford tiles at once, ripples show for 5 s, then it takes whoever is still in the water (up to 4). Ford in small groups, or quickly. *Built:* `src/core/Eel.ts`.
- **The sheep that had enough** (the Warcraft II easter egg). Selecting the same sheep 10 times in a few seconds sends a `pester` command; the sheep pops in a puff of wool and the notice reads "That sheep had had enough." It harms no one. *Built:* `src/core/Sheep.ts`.
- **The Crown Well**, far future (Age of Empires' Wonder and Northgard's lore victory). Raise a well over the Crown at the river's heart and hold it for 10 minutes against a countdown everyone can see. *Hooks only, not built.* When it is built:
  - **Site:** mapgen and realm add `map.crown` (one 4×4 site at the river's heart, the Ring's lake shore on three or more sides), placed from the layout like every other site. The multiplayer session owns that.
  - **Data:** a `crownwell` building in defs (buildable only on that site, very costly, long to raise, high hp, not capturable), and its name and line from `docs/lore/`.
  - **Rule:** one module, `src/core/CrownWell.ts`, ticked from `Sites.tick` like the Pedlar and the eel. Raising one, and its completion, go through `announce()` (`src/core/announce.ts`) with `reveal`, so every side sees it. A completed well starts a 10-minute hold; razing it stops the clock, and a new well starts over.
  - **Win:** `Game.checkEnd` asks `CrownWell` for a winning alliance before its standing-sides test. That is the only change to the win rule.
  - **View:** the countdown reads from `CrownWell` in the HUD's top bar (fx-hud's), and the minimap marks the site.
  - **AI:** `src/ai/neutralsAI.ts` sends every army at a foe's well and starts one only when well ahead. Determinism gets a staged case that raises a well and plays out the clock.

### Flavour (owner: each people's builder; codex and tooltips via fx-hud)

- **Acknowledgements when clicked too often**, in each people's own voice (STYLE.md), never quoting another game. A Serf: "My lord has a great many fingers." A Drudge: "Still here. Still a drudge." A Pale Hand: "…" (then, on the tenth click, "We are patient. You are not.").
- **Codex field notes**, written entirely in-world: what a Vale soldier, priest or tallyman would set down about the thing, drawn from `docs/lore/`. On the Colossus: "Saint Oswy's bones are in the bell-chamber. The engineers say he hums when it walks." Codex entries may mock the genre's tropes (the Rules of the Vale) in the people's own voice; they never name another game.
- **Tooltips that underplay**, as the house style already does. On the Great Tusker: "Mind the fire. It does."


> **Red Alert's pace and personality, Supreme Commander's scale, a dark medieval world where magic is industry.**

| Take from | What |
|---|---|
| **Red Alert** | Two factions that play nothing alike; signature units that define them (Tanya, Tesla coils, the Mammoth); superweapons with a public countdown; building from a sidebar; power that switches off your defences when it runs short; capturing and infiltrating; fast, aggressive games of 20–35 minutes. |
| **Supreme Commander** | Armies in the hundreds, the strategic zoom (our war table), experimentals that end turtles, engineers who assist and capture, the flow economy. |
| **Our own** | Dark fantasy: ley lines are the power grid, magic is the industry, night belongs to monsters. Every Red Alert idea gets a fantasy answer, never a reskin. |

## Pillars

1. **Two peoples, two ways to win.** Asymmetry over mirror balance: you should know which side you're facing within ten seconds of seeing them.
2. **Everything has a counter you can see coming.** Superweapons count down publicly, night is announced, a Waygate opening flares. Drama comes from the answer, not from surprise.
3. **Pressure from minute two.** Cheap raiders, villages and staffed works give you something worth hitting early, and the map's lanes make raids possible.
4. **Scale without micro.** Big armies come from cheap production and group orders (flow fields, the war table), not from clicking faster.

## The peoples (superseded)

The original two-people sketch (Red Alert's Allies and Soviets, with Waygate, Doom Comet and Bloodrage Drum superweapons and a shared ley power grid) is superseded. The superweapons are out by decision; Wardstones, Storm Totems, Lanterns, Nightsight, Necromancy, Heralds, the Lion Knight, the Colossus and the Great Tusker live on in [lionguard.md](factions/lionguard.md) and [tuskborn.md](factions/tuskborn.md); the power grid became the Wellwrought's ([wellwrought.md](factions/wellwrought.md)).

## Building: Red Alert's sidebar, inside a build radius

Today workers walk to sites and build them one by one. Red Alert builds from a **sidebar**: pick a structure, it builds while you play, then you place it within reach of your existing base.

| Option | What it means |
|---|---|
| **A. Sidebar (recommended)** | Structures queue at the castle and build there. When done, place them anywhere within 8 tiles of your buildings. Workers become engineers: they staff works, repair, capture enemy buildings and neutral sites, and raise forward camps that extend the build radius. |
| B. Keep workers | Workers keep walking out to build. More WC2, less Red Alert. |

The sidebar is what makes Red Alert feel fast, and it fits scale: less worker babysitting, more army.

## Map-wide twists (our own gimmicks)

- **Day and night** (built): night shortens sight. With Lanterns versus Nightsight, the clock becomes faction strategy: the Tuskborn raid at night, the Lionguard push by day.
- **Ley storms**: every so often a storm sweeps the map. Spells cost half and wells pay double, but towers misfire. It's announced a minute ahead.
- **Monster lairs**: neutral camps (trolls, wyverns) guard the richest veins and relics. Clearing one drops a relic: a one-off power such as a free Waygate, a scroll of fireballs, or a banner that adds a morale aura.
- **Bridges can be burned** (and rebuilt by engineers), so the river crossings become decisions.
- **Crates** (Red Alert): rare chests in the wilds hold gold, a free veteran unit, or map reveal.

## Pace and scale targets

- **First contact by minute 2–3** (scouts and raiders), the first real fight by 6–8, and games decided in 20–35 minutes.
- Cheap tier-I units in quantity, plus a small number of signature units per side.
- 200–400 soldiers at the peak, with the war table for command.

**Pacing in the AI** (2026-12-01; Lionguard–Tuskborn, `tools/balance.mjs`, 24 fixed seeds):
- **Where the time went.** Almost nothing was decided before minute 16–18. Waves waited to match 0.9× the foe's army, so both sides grew in step. AIs banked 20–50k gold they couldn't spend, and after the deciding battle the winner needed 6–9 more minutes to raze every last building.

| Change | Mean | Median | In 20–35 |
|---|---|---|---|
| Baseline | 36.9 | 36.6 | 42% |
| A rich treasury builds barracks at once; a side 40% ahead (+4) counter-pushes at once | 35.8 | 35.5 | 46% |
| + only troops within 30 answer an attack (was 50: every defender piled on, and attackers died 2:1); waves go at 0.75× the foe (was 0.9×) | 36.3 | 34.5 | 54% |
| + **a beaten AI yields**: its seat has been gone 45 s, it has under 6 soldiers against at least 20 (and four times its own), and it can't afford a new hall | 34.8 | 32.9 | 54% |
| Earlier tier-ups (keep at 200 s, castle at 400 s) | no effect; not kept | | |

Still open: about one game in eight is a stalemate of 50+ minutes, which pulls the mean up.
- **AI personalities:** a Hard AI may try one early rush per game (seeded chance and timing, minute 3–4). An Easy AI rings its hall with farms, badly, with gaps.

## Veins run dry

The user's call on RTS-GAPS #14 (2026-12-01): every gold vein holds a finite amount, and a worked-out vein is gone. The point is to make expansion matter by mid-game and to give late games a reason to end. Rule: `src/core/Veins.ts`; numbers: `VEIN` in `defs.ts`.

- **How much.** A hall's own vein holds **30,000**, about fifteen real minutes (22 game minutes at Normal's 1.4×) for a full works at 23 gold a game second. Every other vein holds its map richness × 0.77: a natural 27–35k, a lane vein 35–42k, a rich or guarded one 42–54k. The prizes lie away from home, and a map's gold lasts past most games (a first try at 21,000 and × 0.55 starved both sides by game minute 45, and the long starved tail went to whoever had income that never runs out).
- **Where it sits.** The gold is on the neutral vein, moves onto the works raised there, and goes back to the vein if the works is razed (a razed works no longer leaves a bottomless vein).
- **Running dry.** At 2,800 gold left (about two minutes) the owner hears "running thin" and the minimap marks it. At 0 the works falls in and leaves a **spent vein**: a husk nothing can be raised on. No loss is counted. Its crew walk to the nearest works with room, or stand idle with a notice to raise works on a new vein.
- **Seen.** Selecting a vein shows the gold left. Selecting a works shows the gold left and about how many minutes it lasts at its crew, in amber once thin.
- **The peoples:**
  - **Thornwild groves** feed on a vein's life, not its ore: a grove pays while the vein beside it (or the works on it, anyone's) holds gold, and takes none of it. A grove beside a spent vein starves until replanted. Groves by ley stones pay aether as before. (Measured: groves that drained the vein too killed Thornwild veins twice as fast, and they lost 1–24 to several peoples. Groves that kept paying beside a spent vein evened the Thornwild out but made them an endless income, the pattern the one-levy tax removed.)
  - **Wellwrought** aether (ley wells, the pools of a storm, Drawers) is untouched. Only gold runs dry.
  - **Free Companies** bounty is untouched. A vein gives up gold at the same pace whoever works it, so a Claim, paying 22% less, wastes the rest. (Measured: with veins lasting 22% longer for them, the yield penalty that balances bounty vanished, and they won 22–3 and 24–3.)
  - **Rimebound** rime and their sky-trickle of aether are untouched.
  - **Hall tax** stays as a trickle so a mined-out side is poor, not dead, but it is **one levy a side** (8 gold a second, from its best seat), not one a hall. Measured: with veins running dry, the Wellwrought AI (whose supply comes from halls, having no farms) raised ten halls and lived on 80 gold a second of tax, winning 29 of 32 against the Lionguard, Tuskborn and Rimebound.
  - **Village tribute** stays. Villages become worth more.
- **Determinism.** Depletion is a function of the economy tick and sim state only. The gold left is in `stateHash`, and `tools/determinism.mjs` covers a works running dry mid-game.
- **The AI** reads the gold left (`b.gold` on a `goldmine` or `mineworks`) and plans its next works before the current one runs out. Spent veins (`goldmine` with `gold <= 0`) are not sites.
- **Measured** (2026-12-01, `tools/matrix.mjs`, the 15 pairings on the Vale, Winterfold and March, 16 games each a map, the same seeds with and without; real minutes at Normal):

| | Mean | Median | Decided in 20–35 | Timeouts | Idle workers |
|---|---|---|---|---|---|
| Veins never run dry | 30.8 | 29.2 | 52% | 6% | 0.9 |
| Veins run dry | 29.8 | 27.1 | 61% | 5% | 2.5 |

  Balance moved: gold scarcity favours the peoples whose limits lie elsewhere. The Wellwrought (short of aether, not gold) went from about 26–74 to 4–96 for their foes, and the Free Companies (bounty) gained against the Tuskborn (36–10 → 38–6) and the Thornwild (26–18 → 36–10). The Thornwild, strong before, came back to about even. The idle workers are crews released by a works that falls in with no works with room: the AI's next claim falls due when a works has under 150 s of gold left (the AI session, next).

## What changes from today

| Keep | Change |
|---|---|
| Big map, river, lanes, day/night, war table, flow economy, staffed works, villages | Workers move from building to engineering (sidebar construction) |
| Pixel art, grim grade, HUD shell | Factions stop mirroring: separate rosters, defences and superweapons |
| AI framework and balance sim | The AI learns superweapons, power and night timing |
| Ley wells | They also power the base grid |

## Suggested order

1. **Sidebar construction and the ley power grid.** These change how the whole game feels.
2. **Signature defences and superweapons:** Storm Totem, Wardstones, Doom Comet, Waygate, Bloodrage Drum.
3. **Faction-specific rosters and night asymmetry:** Lanterns, Nightsight, Necromancy, Heralds, heroes.
4. **Map twists:** monster lairs and relics, ley storms, burnable bridges, crates.
5. **Experimentals.**
6. **Pacing pass:** cheaper tier-I units, earlier raids, a 20–35-minute target, with the sim measuring.
