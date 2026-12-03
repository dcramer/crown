# Map homages

**Status:** approved by the user (2026-12-01), with the decisions in section 4. Nothing is built yet: building starts after the faction redesign lands, one lean at a time. The page: https://claude.ai/artifact/XEN8EhYp5PHXbW8f8QE6H1 (source `docs/design/map-homages.html`).

The user: "some maps maybe should lean more towards a specific game. Various things on the map should parody various features from games. Some maps could be a medley."

The peoples already play as homages, one classic RTS each (`docs/factions/README.md`). This file does the same for the board:
- each map leans toward one game, or is a medley;
- a palette of neutral map features, each a parody of a feature many players know;
- new maps for the games the current suite doesn't evoke.

## Rules every feature keeps

- **Parody rules** (`docs/PARODY.md`):
  - sound-alike names only, never another game's names, art, quotes or maps;
  - never explain the joke;
  - fair first: a feature reads at play size and shows its edge and its tell;
  - buildings and props have no faces or personas.
- **Fair by seat:**
  - every feature on a map is mirrored (or turned, on a map for many) with its twin;
  - any timer or draw treats every seat alike (twin features fire together, as the vents and bog lights do);
  - `tools/mapcheck.mjs` gets a metric for each feature (the column below) and must score every seat equal.
- **No people may depend on what only some maps have.** Where a people's mechanic needs something from the map, every map offers it, and `mapcheck` floors it:
  - **Night Elms** (Whisps draw aether from trees): woods within 30 tiles of every hall (`woods30`). The Cinderwaste's sparse snags need a home grove each.
  - **Empire of Ages** (relics): lairs drop relics on every map, and any map with an Empire side places two mirrored relics.
  - **Company of Zeroes** (stakes linked home within 24 tiles): every hall needs a stake chain out to at least three sites (new metric `stakeReach`).
  - **Brotherhood of the Gnash** (Bitterium grows from gold veins): every map has veins. Wild Bitterium (below) is a bonus open to everyone, never a need.
  - **Rimeswarm** (rime room) and **Supreme Council** (veins for Mass Exactors): already floored by `rimeRoom16` and `vein1`/`vein2`.
- **Gold veins run dry** (since the redesign), so features that pay over time matter more than they did.

## 1. The maps today: what each leans toward

Each map keeps its layout and twist. A lean is two or three features that sell its game, mostly what the map already has under a sound-alike name and a new prop.

**The 1v1 maps**

- **The Sundered Vale.** Lean: Warcraft II, the home map.
  - The sheep that had enough stays.
  - Each half's Watching Hills get a **Mending Spring** (the health fountain).
  - The Old Piers become the **Fold Doors**: a linked pair of stone arches, each half's arch leading to its twin.
- **The Winterfold.** Lean: StarCraft.
  - Each gate gets a **Watching Stone** (the watchtower held by standing beside it).
  - Behind each natural, a narrow backdoor pass is blocked by a **Rockfall** any side can break.
  - The rich veins become **Bright Seams**.
- **The Drowned March.** Lean: medley, Warcraft II's islands and Dune's worm.
  - **Something in the Sunder** already lives in every ford (the worm).
  - **Black Seeps** in the shallows (the oil-patch nod): tar pools a worker taps for aether.
  - The isle's rich veins are already the islands' prize.
- **The Cinderwaste.** Lean: Command & Conquer.
  - **Wild Bitterium** fields in the Scar regrow and sting infantry.
  - The Wellwright ruins re-dress as tech buildings: the Pumphouse as a **Tar Derrick** (gold trickle), the Mending House as a **Field Infirmary**.
  - Strongboxes drop twice as often here (the crates).
  - The vents stay.
- **Hollowcrown.** Lean: Warcraft III.
  - The warg pack is already the roaming creep.
  - Lairs get the three den grades: **Quiet, Restless, Hungry Dens** (creep camp levels by danger, shown by the bones round the mouth).
  - The Pedlar camps on the hill.
  - A **Hireling Post** sits at each ramp's foot.

**The team maps**

- **The Moot.** Lean: Age of Empires.
  - **Relic Shrines** on the hill (two mirrored relics).
  - **Stray Flocks** to lead home in the open field (the herdables).
  - The **Market Road**: a trade route between the two pockets' villages.
  - The fire stays.
- **The Long Ice.** Lean: Supreme Commander.
  - The **Old Battlefield**: wrecks of the last war frozen along the banks, reclaimed by workers.
  - **Shallow Seams** in rows (mass points).
  - Thin ice already punishes the doom-blob.
- **The Mirefields.** Lean: medley, "a bit of everything in a bog".
  - The bog lights stay.
  - A **Mending Spring** and a **Still Pool** (mana) on the Rush Bridge island.
  - Stray Flocks in the reeds, and the Pedlar.

**The maps for many players** (proposals for the large-maps session, which owns them)

- **The Crowned Ring.** Lean: Age of Mythology.
  - **Wayside Altars** between neighbours (a once-a-game boon, the god-power nod).
  - Relic Shrines by the lake.
- **The Tithefields.** Lean: Company of Heroes.
  - The hedgerows become **Bocage** (cover, below).
  - **Muster Stones** on the Tithe Barn hill and the field ends (the victory points), as an optional win.
- **The Wheelfen.** Lean: medley, Command & Conquer's tech buildings and the Wellwrights' Wheel.
  - **Tar Derricks** on the causeways.
- **The Hearthmouth.** Lean: tower defence, and the wave-survival games.
  - The Spill already walks the valleys.
  - The Hearth floor's veins become **Bright Seams**.
- **The Sherds.** Lean: StarCraft II.
  - The Slides already are the rocks.
  - A **Watching Stone** on each mesa's rim.

## 2. The palette: neutral map features

Each row gives:
- **Our name** and **Mocks** (sources, for us only);
- **In Crown's rules:** what it does;
- **Favours / hurts:** which peoples it helps or hinders;
- **Reads as:** what it looks like at play size;
- **Reuses:** what's already built;
- **mapcheck:** what the fairness check measures;
- **Effort:** S is data or a re-skin, M is new behaviour in an existing system, L is a new module.

### From Warcraft

| Our name | Mocks | In Crown's rules | Favours / hurts | Reads as | Reuses | mapcheck | Effort |
|---|---|---|---|---|---|---|---|
| **Quiet, Restless and Hungry Dens** | Creep camps graded by level, with item drops | A lair's pack and relic scale with its grade, shown by the bones and banners at the mouth. A Hungry Den drops an item for a champion (Nell, the Priestess, Ashlar). | Company of Zeroes (bounty); champions | Three den sizes, more bones the worse it is | Lairs, relics, `items.ts` | den grades by walk, per seat | S–M |
| **The Pedlar** | The goblin merchant | Built. Some maps park it (Hollowcrown's hill) instead of touring the villages. | Anyone with gold | The painted wagon | `Pedlar.ts` | walk to its stops | S |
| **The Hireling Post** | The mercenary camp | Hire 2–3 brood (wargs, a troll) for gold, once every few minutes per side, if a soldier stands by it. | Gold-rich sides; weak to none | A palisade with a hanging shield and a bench | The Lairbreaker hire, `WARES` | walk to the post | M |
| **The Mending Spring** / **the Still Pool** | Fountains of health and of mana | Anyone's units within 4 tiles mend 3 hp/s; casters regain aether. No capture, so whoever stands there gets it, foes included. | Armies that fight near it; casters (Night Elms, Council) at the Pool | A stone basin, pale or violet water | The ruins' Mending House rule, without capture | walk to each | S–M |
| **The Fold Doors** | The Way Gate | A pair of arches. A unit that stands in one for 3 s comes out of its twin; a group can follow. Either side may use either door. | Raiders (Gnash, Company); hurts turtles | Two stone arches, each a dark blur inside | A new shared rule (two tiles, one channel) | walk to each door | M |

### From StarCraft

| Our name | Mocks | In Crown's rules | Favours / hurts | Reads as | Reuses | mapcheck | Effort |
|---|---|---|---|---|---|---|---|
| **Bright Seams** | High-yield gold | Rich veins whose loads come out at 1.5 times the rate, and run dry sooner. | Fast economies (Rimeswarm, Gnash) | A vein streaked bright yellow | Vein richness | gold rate within 80/140 tiles | S |
| **The Watching Stone** | The watchtower held by standing beside it | A standing stone: any side with a unit within 2 tiles sees 14 tiles round it, contested by presence. | Scouting; hurts hiding (Shademeld) only within its ring | A tall grey menhir with a ring of worn grass | The ruins' Old Watchfire sight, without the capture time | walk to the stones | S |
| **Rockfall** | Destructible rocks blocking a path | Boulders across a narrow pass, 2,000 hp and armour 10. Once broken, the pass is open for good. Any side may break them. | Rushers once open; turtles while shut | A pile of boulders across a gap | `Shifts` `truce` (rock to dirt once), with hp | both walks, rocks shut and open | M |
| **Island halls** | Island bases | A map layout, not a feature: veins on islands reached by fords or bridges. | Hurts the Gnash's Hogvesters and the Company's stake chains | Land ringed by water | duel.ts channels | `stakeReach`, `chokeOut` | S |

### From Age of Empires

| Our name | Mocks | In Crown's rules | Favours / hurts | Reads as | Reuses | mapcheck | Effort |
|---|---|---|---|---|---|---|---|
| **Relic Shrines** | Relics | Two mirrored plinths each hold a relic from the start (more come from lairs). For the Empire, a Monk carries one home for a trickle. For anyone else, holding one gives a small bonus: +10% sight to nearby units. | The Empire most; everyone a little | A reliquary on a plinth, the pale loot beam | Relics, the Empire's Monastery | walk to each shrine | S |
| **Stray Flocks** | Herdables found and claimed | Sheep (they exist) belong to whoever's unit comes within 3 tiles first. Walked to a hall, each pays a one-off 100 gold. The sheep that had enough still pops. | Early scouts (Company, Gnash raiders) | Sheep, in the claimer's team colour on a ribbon | `Sheep.ts` | flocks by walk, per seat | M |
| **Boar Wallows** | Huntables | A boar or two that fights back; slain, it pays 150 gold to the killer. | Bounty peoples (Company) | A mud pit with a boar | Brood units, bounty | walk to each wallow | S |
| **The Market Road** | The trade route between two markets | Two market villages at opposite ends of a road. A side holding both sends a Tribute Cart between them for gold that scales with the distance walked. | Long maps; the Empire's carts; hurts if raided | Two villages with stalls and a beaten road | Villages, the Tribute Wagon | equal road length per side | M |

### From Command & Conquer and Red Alert

| Our name | Mocks | In Crown's rules | Favours / hurts | Reads as | Reuses | mapcheck | Effort |
|---|---|---|---|---|---|---|---|
| **Wild Bitterium** | Tiberium fields that spread and hurt infantry | Green crystal patches that grow slowly. Any side's workers gather them as gold by hand; the Gnash's Hogvesters gather them three times as fast. Infantry standing in a patch lose 2 hp/s. | The Gnash (a bonus, never a need); hurts infantry armies (the Company's squads) | Sickly green crystal on the ground | The Gnash's Bitterium (when built), `Shifts`-like growth | patch gold within 140, per seat | M |
| **Tar Derrick** and **Field Infirmary** | Capturable tech buildings (the oil derrick, the hospital) | Re-dress the Wellwright ruins by map. The Pumphouse becomes the Derrick, paying a gold trickle. The Mending House becomes the Infirmary. The Old Watchfire stays. | Holders of the middle | Ruins re-dressed: a tar rig, a tent with a red-and-white banner | `ruins` kinds 0–2 | already scored (ruins) | S |
| **Strongboxes** | Crates | Built. A map may double their rate. | Scouts | The iron-banded chest | `Sites` crates | — | S |

### From Supreme Commander and Total Annihilation

| Our name | Mocks | In Crown's rules | Favours / hurts | Reads as | Reuses | mapcheck | Effort |
|---|---|---|---|---|---|---|---|
| **Shallow Seams** | Mass points, metal spots | Many small veins (8,000 gold each, no crew needed, quick to dry) laid in rows. | The Council's Exactors; the Company's stakes; hurts the Gnash a little (small fields) | A small grey-gold scar, a third of a vein's size | Veins, with a small size | gold within 80/140 | S |
| **The Old Battlefield** | Reclaimable wrecks | Wrecks of the last war (the Vale resets, but the reset missed a few): broken trebuchets, a toppled golem. A worker reclaims one for 100–400 gold, once. | Everyone with workers; the Council's Ingeneers twice as fast | Dark wreck props, a reclaim shimmer when worked | Props (`src/pixel/props`), a work order | wreck gold within 80/140 | M |

### From Company of Heroes and Dawn of War

| Our name | Mocks | In Crown's rules | Favours / hurts | Reads as | Reuses | mapcheck | Effort |
|---|---|---|---|---|---|---|---|
| **Muster Stones** | Victory points and the ticket bleed | An optional win for a map: each team starts with 500 Resolve, and holding more stones than the foe drains the foe's. At 0 they lose. The usual win still stands. | Mobile armies (Company, Gnash); hurts turtles (Empire, Council) | A ring of three standing stones with a team banner when held | Villages' capture by presence; `checkEnd` hook | walk to each stone | L |
| **Bocage** and **Craters** | Hedgerows and shell craters as cover | Hedgerows: a low earth bank that blocks walking but not shooting, and counts as cover. Craters: a shallow scar that counts as cover. Old fights leave craters, and the Moot's burnt woods leave char that does the same. | The Company (cover); hurts big blobs | A green bank with a thorn line; a scorched ring | Tithefields hedgerows, `scorch` decals | cover tiles within 30 | M |

### From elsewhere

| Our name | Mocks | In Crown's rules | Favours / hurts | Reads as | Reuses | mapcheck | Effort |
|---|---|---|---|---|---|---|---|
| **Something under the dunes** | Dune's sandworm | The eel's rule on open sand or ash: more than 12 units standing still in the flats for 5 s, and it takes up to 4. | Hurts sieges and parked blobs | Ripples in the sand | `Eel.ts` with a tile set | equal flats per seat | S–M |
| **Black Seeps** | Warcraft II's oil patches | A tar pool in the shallows. Any side may raise a **Tar Rig** on it, a ley well that stands in water. | Aether peoples | A black glossy pool | Ley wells, a placement rule | walk to each seep | M |
| **Wayside Altars** | Age of Mythology's god powers | Hold an altar 60 s to earn one Favour for the game: a 20 s reveal of the map, a mending of your army, or lightning on a spot. Every side may earn one. | Comebacks; nobody most | A low stone table with a guttering flame | Ley storms' announce, `announce.ts` | walk to each altar | L |
| **The Hungry Road** | Tower defence (PARODY-BACKLOG #20) | On a map event, lairs spill a wave down the road to the nearest hall, and towers pay bounty while it lasts. | Tower builders (Empire, Council) | The brood walking the road in single file | The Spill (`Spill.ts`), Wargs | equal road walk per seat | M |

**Which to build first.** The cheap re-skins and data (S) come first:
- Bright Seams, the Watching Stone, Relic Shrines, Tar Derrick and Field Infirmary, Shallow Seams, Strongbox rates and Boar Wallows.

Then the M features that make the leans land:
- Rockfall on the Winterfold;
- Stray Flocks and the Market Road on the Moot;
- the Old Battlefield on the Long Ice;
- Wild Bitterium on the Cinderwaste;
- the Fold Doors on the Vale.

The L features (Muster Stones, Wayside Altars) wait for the people redesign to settle.

## 2b. Feature ids, checks and counters

The balancing rules for map features (BALANCE.md, "The plan after the homages") say a feature lands only when it passes three gates:
- `mapcheck` scores it equal per seat;
- an on/off A/B on the same seats (`--maps <map>:-<id>`) keeps every people inside 42–58% on that map, and the map's homage people at 58% at most;
- the AI uses it, shown by a usage counter in the AI report.

Only a feature's own numbers are tuned per map, never a people's.

Each feature carries its id, its fairness metric and its usage counter from the start:

| Id | Feature | mapcheck metric (equal per seat) | Usage counter (AI report) |
|---|---|---|---|
| `dens` | Quiet, Restless and Hungry Dens | walk to each grade of den | dens cleared, by grade |
| `pedlar` | The Pedlar (parked) | walk to its stop | wares bought |
| `hireling` | The Hireling Post | walk to the post | hires |
| `spring` | Mending Spring · Still Pool | walk to each | unit-seconds mended at each |
| `doors` | The Fold Doors | walk to each door | units through |
| `seams` | Bright Seams | gold rate within 80/140 | loads from Bright Seams |
| `stones` | The Watching Stone | walk to each stone | seconds held |
| `rocks` | Rockfall | walk to the foe with rocks shut, and with them open | rocks broken, and the minute |
| `shrines` | Relic Shrines | walk to each shrine | relics taken home, relics held |
| `flocks` | Stray Flocks | flocks within 40/80 by walk | sheep claimed, sheep led home |
| `boars` | Boar Wallows | walk to each wallow | boars slain |
| `market` | The Market Road | road length per side between the markets | cart trips, gold earned |
| `bitterium` | Wild Bitterium | patch gold within 80/140 | gold gathered, by hand and by Hogvester |
| `tech` | Tar Derrick · Field Infirmary | walk to each (as ruins today) | seconds held, gold paid |
| `crates` | Strongbox rate | — (drawn fairly by the sim) | crates opened |
| `shallow` | Shallow Seams | seam gold within 80/140 | Exactors and mine works on seams |
| `wrecks` | The Old Battlefield | wreck gold within 80/140 | wrecks reclaimed, gold earned |
| `muster` | Muster Stones | walk to each stone | seconds held, Resolve drained |
| `bocage` | Bocage · Craters | cover tiles within 30 | shots taken in cover |
| `dunes` | Something under the dunes | flats within 40/80 | units taken |
| `seeps` | Black Seeps | walk to each seep | Tar Rigs raised |
| `altars` | Wayside Altars | walk to each altar | Favours earned, Favours used |
| `road` | The Hungry Road | road walk per seat | waves met, bounty paid |

## 2c. Planned with the rebuilt Company: stake-chain floors

`mapcheck`'s `stakeChain` floor asks for a Company stake chain from every hall out to at least three sites, each link within 24 tiles. Five maps come up short, at about two: the home vein and the home ley stone, then a gap. They are accepted in `tools/balance-baseline.json` until the Company of Zeroes is rebuilt, so the floor gets tuned against the real mechanic.

| Map | Planned fix |
|---|---|
| The Sundered Vale | a mirrored village or ruin between each hall and its next site |
| The Winterfold | the same |
| The Drowned March | the same, on the home island |
| Hollowcrown | the same |
| The Mirefields | the same, for each of the three halls a side |

The Crowned Ring at 3 and the Sherds are short too; they belong to whoever owns the large maps then.

**The twists are switchable already.** Each has a feature id in `MapInfo.features`, so the A/B can turn it off:
- `winter:-mere`
- `march:-tide`
- `waste:-vents`
- `crown:-wargs`
- `moot:-fire`
- `longice:-thin`
- `mire:-wisps`

`tests/twists.test.ts` checks that each switch removes its twist and leaves the land alone. With every twist on, the maps' `stateHash` sequences match the build before the ids, second for second.

**Each twist has a mapcheck metric and a usage counter.** The metric (`src/mapFairness.ts`) shows that every seat has the same reach to the twist. The counter (`src/core/usage.ts`) shows that the AI actually plays it; `tools/ai-report.mjs` judges each counter against its floor.

| Twist | Metric (per seat) | Counter | Floor | AI, 4 games |
|---|---|---|---|---|
| `winter:mere` | `twistGround`: walk to the mere's shore | `mere.crossed`: unit-seconds on the frozen mere | 50 | 269 |
| `march:tide` | `twistGround`: walk to a tide ford | `tide.forded`: unit-seconds in the fords at low water | 200 | 1032 |
| `longice:thin` | `twistGround`: walk to the thin ice | `thin.crossed`: unit-seconds on the frozen river | 400 | 1874 |
| `crown:wargs` | `runRoad`: walk to the low road | `wargs.met`: seconds with soldiers within 8 tiles of a pack | 30 | 133 |
| `moot:fire` | `fireWoods60`: trees within 60 tiles that can burn | `fire.through`: unit-seconds on burnt ground | 20 | 81 |
| `mire:wisps` | `marsh60`: marsh within 60 tiles | `wisps.lured`: soldiers a bog light leads astray | 2 | 8 |
| `waste:vents` | none yet | none: a burst is a hazard to stay out of, and a counter holds only a floor | | |

Measured by `node tools/ai-report.mjs --scenario duel --map winter --games 4 --max 20`: `duel` for the 1v1s, `2v2` for the Moot and the Long Ice, and `3v3` (new, on the Mirefields) for the bog lights. In every map metric the opposing seats come out equal.

## 3. New maps

The current suite doesn't evoke Dune, Total Annihilation or a true greatest-hits board.

- **The Ashsea** (1v1, wasteland).
  - Lean: Dune.
  - Open ash dunes where something under the dunes takes whoever parks.
  - Building only on rock shelves (islands of firm ground in the ash).
  - Wild Bitterium **blooms** that burst open in the flats every few minutes (the spice bloom).
  - The halls sit on rock; the riches are out in the open.
- **The Ironfield** (2v2, wasteland or autumn).
  - Lean: Total Annihilation and Supreme Commander.
  - A wide, flat map strewn with Shallow Seams and the Old Battlefield's wrecks, and few full veins.
  - It plays as economy by expansion and reclaim, and suits the Council and the Company.
  - Twist: **the Salvage Storm**, a ley storm that also uncovers a new wreck field in the middle.
- **The Many-Fingered's Board** (2v2 or 4-player free for all, a medley).
  - Each quarter of the map is a different game's corner:
    - a Warcraft corner (a Hungry Den, the Hireling Post, a Mending Spring);
    - a StarCraft corner (a Bright Seam behind Rockfall, a Watching Stone);
    - an Age of Empires corner (a Relic Shrine, Stray Flocks);
    - a Command & Conquer corner (a Tar Derrick, Wild Bitterium).
  - Every seat's quarter reaches all four by the same walk. It's built for team play, and every corner is a reason to move.
  - Twist: Muster Stones in the middle, as an optional win.
- **The Tourney** (1v1, a medley).
  - A short ranked map: the Vale's river, the Winterfold's gates, the Moot's open field, one of each, in a row from hall to hall.
  - Twist: none of its own; it's the sampler.

## 4. The user's decisions (2026-12-01)

1. **Muster Stones: on a few maps first.**
   - They're an optional win built into the Tithefields and the Many-Fingered's Board.
   - A lobby mode for any map can come later.
2. **Wild Bitterium: only on the maps that lean toward Command & Conquer.**
   - That means the Cinderwaste, the Wheelfen and the Board's C&C corner.
   - Every people may gather it by hand; the Gnash's Hogvesters gather it faster.
   - Why not every map: it would wear down each map's identity, put an infantry hazard everywhere, and blunt the veins running dry. The Gnash already make Bitterium from veins on every map.
3. **Stray Flocks and the Market Road: only on the maps that lean toward Age of Empires** (the Moot and the medleys).
4. **Order:**
   - Building starts after the faction redesign lands, one lean at a time, beginning with the Winterfold as StarCraft.
   - The large maps' leans go to whoever owns those maps then.
