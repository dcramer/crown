# Map homages

**Status:** approved by the user (2026-12-01), with the decisions in section 4 and the audit's in section 5 (2026-12-02). The first lean, the Winterfold as StarCraft, is built (section 6, 2026-12-02) with its planned numbers and placeholder looks. Its on/off A/B and any tuning wait until the people numbers are settled, and the AI's use of it belongs to the AI-design session. The rest are being built cheapest first (2026-12-09), each recorded in section 7 as it lands. The page: https://claude.ai/artifact/XEN8EhYp5PHXbW8f8QE6H1 (source `docs/design/map-homages.html`).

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
- **Every feature says how each people takes part** (section 2a), or that it is not for them. Three gaps catch most features: the Gnash have no builders (they build from the Yurt), the Company has no mining workers (it stakes sites instead), and the Rimeswarm has no ley wells.
- **No people may depend on what only some maps have.** Where a people's mechanic needs something from the map, every map offers it, and `mapcheck` floors it:
  - **Night Elms** (Whisps draw aether from trees): woods within 30 tiles of every hall (`woods30`). The Cinderwaste's sparse snags need a home grove each.
  - **Empire of Ages** (relics): lairs drop relics on every map, and any map with an Empire side places two mirrored relics.
  - **Company of Zeroes** (stakes linked home within 24 tiles): every hall needs a stake chain out to at least three sites (`stakeChain`; met on every 1v1 and team map since 2026-12-02, section 2c).
  - **Brotherhood of the Gnash** (Bitterium grows from gold veins): every map has veins. **One crystal rule** (section 5): a Bitterium field regrows slowly and can be stripped; only Hogvesters harvest it; any other people can burn it. Wild Bitterium (below) is a neutral field the Gnash may claim, a bonus, never a need. The field rules belong to the Gnash session (`src/core/Gnash.ts`).
  - **Rimeswarm** (rime room): floored by `rimeRoom16`.
  - **Supreme Council:** vein points for Mass Exactors (`exactors80`, at least 2 within 80 tiles), and at least 3 ley stones within a 140-tile walk for its wells (`leys<140`).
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
  - **Wild Bitterium** fields in the Scar: neutral fields the Gnash may claim and anyone else may burn; they regrow slowly and sting infantry.
  - The Wellwright ruins re-dress as tech buildings: the Pumphouse as a **Tar Derrick** (gold trickle), the Mending House as a **Field Infirmary**.
  - Strongboxes drop twice as often here (the crates).
  - The vents stay.
- **Hollowcrown.** Lean: Warcraft III.
  - The warg pack is already the roaming creep.
  - Lairs get the three den grades: **Quiet, Restless, Hungry Dens** (creep camp levels by danger, shown by the bones round the mouth).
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
  - Stray Flocks in the reeds.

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
| **The Pedlar** | The goblin merchant | Built, and stays as built (section 5): it tours the villages on every map. No map parks it. | Anyone with gold | The painted wagon | `Pedlar.ts` | walk to its stops | S |
| **The Hireling Post** | The mercenary camp | Hire 2–3 brood (wargs, a troll) for gold, once every few minutes per side, if a soldier stands by it. | Gold-rich sides; weak to none | A palisade with a hanging shield and a bench | The Lairbreaker hire, `WARES` | walk to the post | M |
| **The Mending Spring** / **the Still Pool** | Fountains of health and of mana | Anyone's units within 4 tiles mend 3 hp/s; casters regain aether. No capture, so whoever stands there gets it, foes included. | Armies that fight near it; casters (Night Elms, Council) at the Pool | A stone basin, pale or violet water | The ruins' Mending House rule, without capture | walk to each | S–M |
| **The Fold Doors** | The Way Gate | A pair of arches. A unit that stands in one for 3 s comes out of its twin; a group can follow. Either side may use either door. | Raiders (Gnash, Company); hurts turtles | Two stone arches, each a dark blur inside | A new shared rule (two tiles, one channel) | walk to each door | M |

### From StarCraft

| Our name | Mocks | In Crown's rules | Favours / hurts | Reads as | Reuses | mapcheck | Effort |
|---|---|---|---|---|---|---|---|
| **Bright Seams** | High-yield gold | Rich veins whose loads come out at 1.5 times the rate, and run dry sooner. | Fast economies (Rimeswarm, Gnash) | A vein streaked bright yellow | Vein richness | gold rate within 80/140 tiles | S |
| **The Watching Stone** | The watchtower held by standing beside it | A standing stone: any side with a unit within 2 tiles sees 14 tiles round it, contested by presence. | Scouting; hurts hiding (Shademeld) only within its ring | A tall grey menhir with a ring of worn grass | The ruins' Old Watchfire sight, without the capture time | walk to the stones | S |
| **Rockfall** | Destructible rocks blocking a path | Boulders across a narrow pass, 2,000 hp and armour 10. Once broken, the pass is open for good. Any side may break them. | Rushers once open; turtles while shut | A pile of boulders across a gap | `Shifts` `truce` (rock to dirt once), with hp | both walks, rocks shut and open | M |
| **Island halls** | Island bases | A map layout, not a feature: veins on islands reached by fords or bridges. | Hurts the Gnash's Hogvesters and the Company's stake chains | Land ringed by water | duel.ts channels | `stakeChain`, `chokeOut` | S |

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
| **Wild Bitterium** | Tiberium fields that spread and hurt infantry | Neutral Bitterium fields under the one crystal rule (the Gnash's, `Gnash.ts`): a field regrows slowly and can be stripped. Only Hogvesters harvest it, so the Gnash may claim a field; any other people may burn one to deny it. Infantry standing in a field take its harm. | The Gnash (a bonus, never a need); the others only by burning it; hurts infantry armies (the Company's squads) | Sickly green crystal on the ground | The Gnash's Bitterium (when built), `Shifts`-like growth | patch gold within 140, per seat | M |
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

The L features (Muster Stones, Wayside Altars) are built: §7.

## 2a. How each people takes part

Every feature names what each people does with it, or says it is not for them. A feature a people can't use is a fair loss only when its foes can't lean on it either; one that leaves a people out in the cold on a map it leans on needs a way in (most often a stake for the Company, or a field or a Drudge for the Gnash).

| Feature | Empire of Ages | Brotherhood of the Gnash | Night Elms | Supreme Council | Rimeswarm | Company of Zeroes |
|---|---|---|---|---|---|---|
| Dens | army clears them; Monks carry the relic home | army clears them | army clears them | army clears them | army clears them | army clears them; bounty and Renown; Nell's items |
| The Pedlar | buys wares | buys wares | buys wares | buys wares | buys wares | buys wares |
| Hireling Post | hires | hires | hires | hires | hires | hires (beside the Lairbreaker Contract) |
| Mending Spring · Still Pool | mends; Monks at the Pool | mends | mends; casters and the Priestess at the Pool | the only field mending wrought get; casters at the Pool | mends (on top of regeneration); Defrosters at the Pool | mends men (lost men are bought back at camp, not here) |
| Fold Doors | any unit | any unit, the Yak too | any unit, an uprooted ancient too | any unit | any unit | any squad |
| Bright Seams | Villeins mine them | a blossom on one grows a richer field | Whisps crew them | Exactors, no crew | Drains work them from a Frost Pit | a stake on one pays 1.5× |
| Watching Stone | a unit beside it | a unit beside it | a unit beside it | a unit beside it | a unit beside it, an Overlorn too | a squad beside it |
| Rockfall | army; Trebuchets | army | army; ancients | army; the Colossus | army | army; the Siege barrage |
| Island halls | Villeins cross to mine | Hogvesters ford to the fields; the Yak deploys on an island | Whisps cross | Exactors need no crew there | Drains cross; rime spreads over fords | a chain must reach over the water within 24 tiles |
| Relic Shrines | Monks carry them home for a trickle | holds one for +10% sight | holds one for +10% sight | holds one for +10% sight | holds one for +10% sight | a held relic becomes Nell's item |
| Stray Flocks | any unit claims; led to a Town Sentry | led to the Yurt | led to a hall | led to the Council Seat | led to a Maw | led to the HQ Camp |
| Boar Wallows | army hunts | army hunts | army hunts | army hunts | army hunts | army hunts, with bounty |
| Market Road | carts between held markets | carts between held markets | not for them (they take no villages) | carts between held markets | carts between held markets | stakes both markets; carts run while both are staked |
| Wild Bitterium | burns it | claims and harvests it (Hogvesters) | burns it | burns it | burns it | burns it; squads keep out (infantry) |
| Tar Derrick · Field Infirmary | holds it | holds it (a Drudge may capture) | holds it | holds it | holds it | stakes it |
| Strongboxes | opens them | opens them | opens them | opens them | opens them | opens them at +50%; they become Nell's items |
| Shallow Seams | Villeins with a Mining Camp | blossoms make only small fields (a little short) | Whisps crew them | Exactors: their homage | Frost Pits | a stake on each, links in the chain |
| Old Battlefield | Villeins reclaim | Drudges reclaim | Whisps reclaim | Ingeneers reclaim twice as fast | Drains reclaim | Pikeneers reclaim |
| Muster Stones | hold by presence | hold by presence | hold by presence | hold by presence | hold by presence (burrowed units count) | hold by presence |
| Bocage · Craters | a bank to walk round | a bank to walk round | a bank to walk round | a bank to walk round | a bank to walk round | cover for squads: their homage |
| Something under the dunes | keep moving | keep moving | keep moving | keep moving | keep moving; burrow is no shelter | keep moving |
| Black Seeps | Villeins raise a Tar Rig | a Tar Rig from the sidebar, if within 6 tiles of a Gnash building (the Yak can bring one) | Whisps raise a Tar Rig | Ingeneers raise a Tar Rig (Energy) | not for them (no ley wells) | a stake on the seep pays Munitions |
| Wayside Altars | hold to earn a Favour | hold to earn a Favour | hold to earn a Favour | hold to earn a Favour | hold to earn a Favour | hold to earn a Favour |
| The Hungry Road | towers and the Castle | Tusla Coils and the Obelisk (power permitting) | ancients rooted on the road | towers on the grid | Shrunken Colonies | Watch Wagons; bounty on every kill |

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
| `pedlar` | The Pedlar (as built, touring) | walk to its stops | wares bought (`pedlar.bought`, built) |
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
| `bitterium` | Wild Bitterium | patch gold within 80/140 | gold hauled by Hogvesters; fields burnt |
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

## 2c. Stake-chain and ley floors (built 2026-12-02)

`mapcheck`'s `stakeChain` floor asks for a Company stake chain from every hall out to at least three sites, each link within 24 tiles. A stake on a village or ruin is a link like any other (only a claimed village or ruin no longer counts as a camp building, audit decision 2). Before the rebuilt Company, five of these maps came up at about two: the home vein and the home ley stone, then a gap. The fix gives each hall a **home village** in every layout, mirrored like the home ley stone and within about 20 tiles of the home vein (`DuelSpec.seats[].village`).

The Supreme Council's floor (`leys<140`: at least 3 ley stones within a 140-tile walk) came at the same time. The Vale and the Cinderwaste were short (2.7 and 2.4), and each now draws three contested ley stones a half instead of two.

| Map | Fix | `stakeChain` before → after | `leys<140` before → after |
|---|---|---|---|
| The Sundered Vale | home village; three drawn ley stones a half | 2 → 5.3 | 2.7 → 3.7 |
| The Winterfold | home village | 2 → 4.6 | 3 |
| The Drowned March | home village, on the home island | 2.8 → 4.3 | 4 |
| The Cinderwaste | home village; three drawn ley stones a half | 3.1 (short on 3 of 10 layouts) → 4.8 | 2.4 → 3.4 |
| Hollowcrown | home village | 2 → 4.3 | 3 |
| The Mirefields | a home village for each corner hall, on the reflection line (the flanks already reached 5) | 2 → 5.5 at the corners | 4.9 |

Every seat still matches its twin under mapcheck, and every map stays an exact mirror (`tools/maphash.mjs`, `asym=0`). The Crowned Ring at three sides was short too: its home village is drawn a share of the sector round the ring, which at three sides put it about 60 tiles from the hall. There it now stays within 20 tiles (`realm.ts`), and `stakeChain` goes from 2 to 3.3; at four, six and eight sides the Ring is unchanged, so its replays still play. The Sherds were short too (about 2). On 2026-12-03 each shard's canyon-side ruin moved up beside the home vein, so the chain runs hall, home vein, ruin, canyon vein: `stakeChain` 2 → 4. Their `leys<140` was uneven (5.9 to 7.9 by shard): three ley stones sat right at a 140-tile walk. The basin ley stones moved in to 34 tiles from the middle, and each home ley stone went to the canyon side of its hall, so every seat has 9. The Ring at three sides had the same trouble with gold (two veins at 130–141 tiles); its halls now stand 90 tiles from the middle instead of 98, and every seat has them all. No map flag is accepted in `tools/balance-baseline.json` now.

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
   - Only the Gnash's Hogvesters harvest it; every other people may burn it (the one crystal rule, section 5, replacing "gathered by hand").
   - Why not every map: it would wear down each map's identity, put an infantry hazard everywhere, and blunt the veins running dry. The Gnash already make Bitterium from veins on every map.
3. **Stray Flocks and the Market Road: only on the maps that lean toward Age of Empires** (the Moot and the medleys).
4. **Order:**
   - Building starts after the faction redesign lands, one lean at a time, beginning with the Winterfold as StarCraft.
   - The large maps' leans go to whoever owns those maps then.

## 5. The audit's decisions (2026-12-02)

From the design-and-sim audit, the user approved these for the maps:

- **The stake chain matters now** (the Company of Zeroes is rebuilt): every hall reaches three sites. Built for the 1v1 and team maps, the Crowned Ring at three sides and the Sherds (section 2c).
- **The Council's ley floor:** at least 3 ley stones within reach of every seat (`leys<140` in mapcheck). Built (section 2c).
- **One crystal rule.** A Bitterium field regrows slowly and can be stripped. Only Hogvesters harvest it, and any other people can burn it. Wild Bitterium on the maps that lean toward Command & Conquer becomes neutral fields the Gnash may claim. The Gnash session owns the field rules; the map feature waits for the homage phase.
- **Every feature says how each people takes part,** or that it is not for them (section 2a).
- **The Pedlar stays as built:** it tours the villages on every map, and no map parks it.

## 6. The first homage: the Winterfold as StarCraft (built, 2026-12-02)

**Built** with the numbers below, behind `winter:-stones`, `winter:-rocks` and `winter:-seams`: `src/core/Stones.ts`, `Rockfall.ts` and `Seams.ts`, laid by `src/world/winterfold.ts`, tested in `tests/winter-lean.test.ts`, and staged in the determinism check. The looks are placeholders while the art is paused (a grey menhir, a snowed boulder heap, a vein streaked yellow). Each one shows its rule: the stone wears its holder's colour, the heap cracks at two thirds and one third of its health, and a seam's panel says "Bright Seam". Not done yet: the on/off A/B (after the people numbers settle) and the AI's use of the features (the AI-design session). The plan as written follows, with what building changed marked **Built:**. The lean is §1's: a **Watching Stone** at each gate, a **Rockfall** backdoor behind each natural, and the rich veins as **Bright Seams**. The Hoarmere stays. Its homage people is the Rimeswarm, which must finish at 58% at most on the Winterfold with the lean on.

### What gets built

- **Watching Stones** (`stones`), one at each gate of the Rimewall.
  - The stones stand at the north gate (about [58, 58]) and the south gate (its mirror), on the crease, each a 1×1 menhir in the middle of its 12-tile slot. Its twin is the other gate's stone, so each seat has a nearer stone and a farther one, and its foe has the same two the other way round.
  - **Rule:** a side with a unit within 2 tiles, and no foe unit within 2, sees 14 tiles round the stone. With units of both sides there, nobody holds it. This is the Old Watchfire's sight (`Sites`) without the capture time.
  - **Tell:** a held stone flies its holder's colour, seen by everyone who sees the stone. A hidden holder (Shademeld, burrow) still holds it but shows its colour, so holding the stone gives the hider away.
  - **Reads as:** a tall grey menhir, frost on its north face, in a ring of trampled snow.
- **Rockfall** (`rocks`), a backdoor into each natural.
  - A second slot, about 4 tiles wide, through the lane ridge (`ridges[1]`) behind the natural, near [76, 191], joining the north lane to the natural under the east ramp, and its mirror on the far half. The exact spot gets fixed against mapcheck when it's built.
  - **Rule:** the slot is shut by a pile of boulders, a neutral building of 2,000 hp and armour 10 that blocks the slot's tiles. Any side may attack it. When it falls, the slot is open for good: its tiles become dirt and the paths relink, as the Tithe Wall's `truce` does today. Every side is told: "The rocks behind the natural are down".
  - **Reads as:** boulders heaped across the gap, snow on top, a crack line that widens with damage.
  - **Built: moved into the Rimewall.** The spot behind the natural changed nothing. The natural ([72, 226]) is open lowland, and the lane ridge ends 15 tiles short of the base plateau, so the north lane already walks round it. A slot there saved no walk; mapcheck's `foeTimeOpen` matched `foeTime`. The Rockfall is now a third, narrow way through the Rimewall itself, beside the Hoarmere: five diagonals at x + z = 204 (its heap's top-left [101, 100], and its mirror [151, 152]). With the rocks down, the walk to the foe by day drops from 290.8 to 271.6. One mid-spine spot was tried and dropped: at x + z = 172 the walk didn't drop at all. The heap is 4×4 on the spine's middle, with open ground up to it from either side and nothing round it. Broken, every side is told: "A Rockfall is broken: there is a third way through the Rimewall".
  - **Why it's StarCraft:** shut, the natural is safe behind its ramp. Open, the north lane has a short way into it, and a defender must choose to break their own rocks for a quick road out or keep them as a wall.
- **Bright Seams** (`seams`), the rich veins.
  - These are the classic layout's rich vein on the Hoarmere's shore ([104, 112], 60,000) and, in a drawn layout, the vein under the lair. There is one a half, mirrored.
  - **Rule:** each load comes out at 1.5 times the gold, from the same total, so a Bright Seam runs dry sooner. A Company stake on one pays 15 gold a second instead of 10.
  - **Reads as:** a vein streaked bright yellow through the ice.
- **The Hoarmere stays** (`mere`), with its metric and counter as in §2c.

### Ids, mapcheck metrics and usage counters

| Id | Switch | mapcheck metric (equal per seat) | Usage counter | Floor (to set from the first runs) |
|---|---|---|---|---|
| `stones` | `winter:-stones` | `stoneNear`, `stoneFar`: walk to the nearer and the farther stone | `stones.held`: seconds a side holds a stone (`after: 12`) | about 60 a game |
| `rocks` | `winter:-rocks` | `foeTimeOpen`: the walk to the foe with the rocks down (shut, the slot is rock, so today's `foeTime` stands); `rocksNear`, `rocksFar`: the walk to each heap. **Built:** `chokeOutOpen` dropped, since the slot lies far past a base's way out and could never change it | `rocks.broken`: rocks a side broke (`after: 20`) | about 0.3 a game (rocks are a choice, not a must) |
| `seams` | `winter:-seams` | `seamGold80`, `seamGold140`: Bright Seam gold within 80 and 140 tiles | `seams.mined`: gold a side took from Bright Seams (`after: 20`) | about 5,000 a game |
| `mere` | `winter:-mere` (built) | `twistGround` (built) | `mere.crossed` (built) | 50 (built) |

**Built, first numbers** (mapcheck, layouts 100–109, every metric equal per seat with each switch on and off; maphash `asym=0`): `stoneNear` 160.6, `stoneFar` 175, `rocksNear` 148.9, `rocksFar` 151.6, `foeTime` 290.8 against `foeTimeOpen` 271.6, `seamGold80` 0, `seamGold140` 33,110. The first AI duel on the Winterfold, six games of up to 30 minutes with no AI work on the features yet (`ai-report --scenario duel --map winter`), gave `stones.held` 83.9 a game, `seams.mined` 10,276 and `rocks.broken` 0. **Floors set** (2026-12-02) from the AI-design session's runs with the AI using the features (1dc43ed; `ai-report --scenario duel --map winter`, 12 games of 30 minutes, several runs). `stones.held` 606 a game (606–901 across runs) gets a floor of 200. `rocks.broken` 0.8 (0.8–1.0) keeps 0.3. `seams.mined` 10,164 (5,772–10,164) gets 3,000, because it swings with who keeps the seam through the fights and 5,000 sat at the bottom of what was seen. The quick gate plays no Winterfold scenario, so these counters are judged only on a `--map winter` run.

Each switch's `off(map)` removes the feature and leaves the land alone. Without its stones, the gate is the bare slot. Without its rocks, the backdoor is solid rock, which is today's map. Without its seams, the rich veins are plain veins. As for the twists, a test checks each switch, and the land's hash with every feature off matches today's Winterfold. **Built:** with all three off, the ground, woods, levels, roads and sites match main's for layouts 0, 1, 2, 77 and 4242.

### How each people takes part

| Feature | Empire of Ages | Brotherhood of the Gnash | Night Elms | Supreme Council | Rimeswarm | Company of Zeroes |
|---|---|---|---|---|---|---|
| Watching Stone | any unit holds it; a Monk is cheap to park | any unit, a Drudge too | any unit; a Shademelded one holds it but shows its colour | any unit, an Ingeneer too | any unit, an Overlorn floating over it; burrowed units hold it but show | any squad; an Outrider pair is quick to take it |
| Rockfall | army; Trebuchets unpack out of the rocks' way and break them fastest | army; the Mammoth Tusker | army; an uprooted ancient | army; the Ley Lance's ramp suits a rock's hp; the Colossus | army; Cold Maws and the Glacialisk | army; a Petardier's petard (×1.5 on buildings); the Siege barrage |
| Bright Seam | Villeins with a Mining Camp | a blossom on it grows its field faster | Whisps crew it | Exactors, no crew, Mark II | Drains and a Frost Pit | a stake on it pays 15 gold a second |
| The Hoarmere | crosses at night | crosses at night | crosses at night, and Shademeld works on the ice | crosses at night | crosses at night; rime doesn't spread on the ice | crosses at night |

No feature here is "not for them". The rocks and the stones are open to any army, and every people has a way to work a vein.

### The AI (for the AI-design session)

- **Stones:** an idle cheap unit (a worker, an Overlorn, an Outrider) stands at the nearer stone once its army is near that gate, and it leaves the stone when its own army is beaten there.
- **Rocks:** break the rocks when the walk to the foe is at least 20 s shorter through them and the army is already attacking. Never break your own while losing at home. The Company sends a Petardier.
- **Seams:** an expansion is ranked by gold a second, not gold, so a Bright Seam wins a tie.
- Each counter's floor is set after the first AI runs, then the gate holds it.
- **Built** (the AI-design session, 1dc43ed):
  - **Stones:** "once its army is near that gate" never fired, because the armies cross by the mere and the rocks and never come within 60 tiles of a gate. Instead, on Normal and Hard, once the army is five strong, its cheapest soldier (450 at most) holds the stone nearer home. It rejoins the army when the foe is stronger at the stone, and the next goes 90 seconds after one is beaten or killed.
  - **Rocks:** `src/ai/rockfalls.ts` measures the walk to the foe with each heap shut and open. A heap that cuts at least 5% (the Winterfold's cuts 6.6%) is a push's first target, if the army can break it within 45 seconds. A home threat always comes first.
  - **Seams:** a Bright Seam ranks 10 tiles nearer than a plain vein, so it wins a tie. Ranking it a full third nearer, by gold a second, sent works too far out and cut seam gold by a fifth.
  - **Judged in the gate** (2026-12-03): the `winter` scenario (six AI duels of 22 minutes on the Winterfold, in `npm run ai-gate`) is the home of `stones.held`, `rocks.broken`, `seams.mined` and `mere.crossed`, since no other gate scenario plays the map. First run: 330, 0.5, 5,932 and 397 a side-game against floors of 200, 0.3, 3,000 and 50.
  - **Floors from six seed windows** (2026-12-03, AI design): the gate's six games swing far. Over windows of seed 100, 106, 112, 118, 124 and 130 (72 side-games), `seams.mined` ran 1,437 to 5,759 (3,000 failed four windows of six), `rocks.broken` 0.3 to 0.7 (at its 0.3 floor in one), and `stones.held` 406 to 583. So the floors are 1,000 for seams and 0.2 for rocks, under every window's lowest, and still far above a side that never works a seam or breaks a heap (0).
  - **Open:** in the Winterfold duel, the Gnash against the Wellwrought (seeds 101 and 107) now fails on the Wellwrought's supply cap (17–29%), because those games run 2–6 minutes longer. That is a people number, left alone while balancing is paused.

### Checks before it lands

- `node tools/mapcheck.mjs --map winter` equal per seat, and each of `winter:-stones`, `winter:-rocks` and `winter:-seams` too.
- `node tools/maphash.mjs --only winter`: `asym=0`.
- `tests/winter-lean.test.ts`:
  - a stone is held by presence and contested by two sides;
  - the rocks block until broken and then the path relinks;
  - a Bright Seam pays 1.5 times per load and runs dry sooner;
  - each switch removes its feature.
- A determinism stage on the Winterfold that breaks the rocks and holds a stone (`src/determinismMaps.ts`).
- `node tools/ai-report.mjs --scenario duel --map winter`: each counter at or above its floor.
- The on/off A/B on the same seats (`node tools/matrix.mjs --maps winter:-stones,winter:-rocks,winter:-seams`):
  - every people stays within 42–58% on the Winterfold;
  - the Rimeswarm stays at 58% or less;
  - a feature's own numbers are tuned, never a people's.
- A 1920 capture of each feature, before and after (`tools/audit/map.mjs`).

## 7. Built after the Winterfold

Each feature below is behind its own switch, scored per seat by `mapcheck`, tested, and staged in the determinism check. The looks are first passes in the ruins' style (`src/pixel/hero/ruins.ts`).

### The Cinderwaste's tech buildings (`waste:-tech`, 2026-12-09)

- **What:** the map's ruins stand as tech buildings instead of the Wellwrights'. The Pumphouse becomes the **Tar Derrick**, a timber lattice tower over a tar pit that pays its holder 4 gold a second (the Pumphouse pays 0.4 aether). The Mending House becomes the **Field Infirmary**, a canvas tent under an oxblood-and-bone banner that mends exactly as the Mending House does. The Old Watchfire stays.
- **How:** `GameMap.tech` (set by `cinderwaste.ts`) picks `TECH` over `RUINS` by kind (`defs.ts`); the ruins' spots, kinds and capture are unchanged. The Wheelfen's derrick stands on its own instead (`GameMap.derricks`, below).
- **mapcheck:** the ruins already score per seat (the spots don't move): every metric is identical to main's on layouts 100–109, and every seat matches its twin.
- **Usage counter:** `tech.held`, seconds a side holds a Derrick or an Infirmary (`after: 12`, floor 60 until the first AI runs set it).
- **Test:** `tests/waste-lean.test.ts` (the switch puts the Wellwrights back on the same spots, a held Derrick pays 4 gold a second, a held Infirmary mends its holder's soldiers and not the foe's).
- **Determinism:** the Cinderwaste's vents stage also takes a Derrick, a Watchfire and an Infirmary with hurt soldiers, one of them contested.
- **Every people:** a Derrick or an Infirmary is held by presence, as every ruin is (section 2a's row): the Gnash's Hogvesters and Yaks don't hold one, and the Company stakes one.

### The Cinderwaste's strongboxes (`waste:-crates`, 2026-12-09)

- **What:** strongboxes turn up twice as often on the Cinderwaste, and up to eight may lie about at once instead of four (`map.crates`, read by `Sites.tendPickups`). They are still drawn in mirrored pairs by the sim's own stream.
- **mapcheck:** nothing to score, as §2b says: the draw is the sim's and mirrored.
- **Usage counter:** `crates.opened`, strongboxes a side opened on the Cinderwaste (floor 1).
- **Test:** `tests/waste-lean.test.ts`: after 12 minutes untouched, 6–8 boxes lie about, against at most 4 with `waste:-crates`.
- **Determinism:** the vents stage runs two minutes on the Cinderwaste, so its first pair (at 45 s now) is drawn there.

### The Moot's Relic Shrines (`moot:-shrines`, 2026-12-09)

- **What:** two stone daises on the Moot Hill, each with a relic on it from the start: a black-iron reliquary under the pale shaft every relic shows.
  - **Held** as a Watching Stone is held: a side with a unit within 2 tiles, and no foe there, holds it, with no capture time. Held, it flies the holder's pennant.
  - **The boon:** while its relic rests there, the holder's units (and allies') within 12 tiles see a tenth farther.
  - **The Empire:** a Monk who comes to it lifts the relic and walks it to a Monastery for its gold (`Relics.ts`). The shrine stands bare after, and holding it gives nothing. A map with shrines seeds no loose relics: the shrines are its two.
- **Where:** `moot.ts`, at [124, 130] and its half turn [130, 124], 8.5 tiles apart on the hill top. Both lie on the line between the corners, so a side's two halls walk alike to each. Clear of every site on layouts 0–11 (`tests/moot-lean.test.ts`).
- **mapcheck** (layouts 100–109, no flags with the shrines on or off): `shrineNear` 109.7 / 107 / 109.7 / 107 and `shrineFar` 116.9 / 115 / 116.9 / 115 by seat; each seat matches its twin. `relicTime` (the Empire's floor) now counts shrines: 76.1 / 75.7, was 76.1 / 76.
- **Usage counter:** `shrines.held`, seconds a side holds a shrine with its relic on it (`after: 12`, floor 60 until the first AI runs set it). The AI's use of the shrines is the AI-design session's.
- **Test:** `tests/moot-lean.test.ts` (placement and the switch, holding and contesting, the sight boon, a Monk lifting the relic and the bare shrine giving nothing).
- **Determinism:** the Moot's wildfire stage also has side 0 hold one shrine while its Monk lifts the relic, and side 1 hold the other while a band of side 0 marches on it.
- **Every people:** any unit holds it (section 2a). Only an Empire Monk lifts the relic; anyone else holds it for the sight.
- **Not yet:** the Crowned Ring's shrines by the lake (§1), one a sector, after the Moot's are seen in play.

### The Vale's Mending Springs (`vale:-spring`, 2026-12-09)

- **What:** a round stone basin of pale water on each half's hill, east of the road over it. Every side's units within 4 tiles heal 3 health a second, foes included. Nobody holds it and it can't be attacked.
- **Where:** `mapgen.ts`, at [106, 160] and its half turn [148, 94]. It stays on open ground off the road, clear of every site, on layouts 0–11 (`tests/vale-lean.test.ts`).
- **mapcheck** (layouts 100–109, no flags): `springNear` 95.6 and `springFar` 208.3 for both seats; every other metric matches main's.
- **Usage counter:** `spring.mended`, unit-seconds a side mends at a spring (`after: 12`, floor 30). The AI walks hurt soldiers to a spring (ai-design, docs/AI.md "It plays the Vale's homage"): about 69 a side-game, judged in `duel`.
- **Test:** `tests/vale-lean.test.ts` (placement and the switch; ours and the foe's mend beside it, and nobody beyond its reach).
- **Determinism:** the map homages stage on the Vale also sends hurt soldiers of both sides to fight at each spring.
- **Every people:** any unit mends there: the Council's wrought (the only field mending they get), the Rimeswarm on top of their regeneration, and the Company's men.
- **Not yet:** the Still Pool (casters regain aether) and the Mirefields' spring on the Rush Bridge island.

### The Sherds' Watching Stones (`sherds:-stones`, 2026-12-09)

- **What:** the Winterfold's Watching Stone (`Stones.ts`, unchanged) on the Sherds, a twin pair on each shard's rim either side of the basin ramp's head: six stones. A holder sees 14 tiles round its stone, over the ramp and down into the basin.
- **Where:** `sherds.ts` `after`: [123, 187] and its twin [132, 187] on the south shard, each turned to the other shards and snapped to the nearest open mesa tile off the road. A 1×1 stone can't stand on the shard's middle line, which falls between two tiles, so each shard has a pair.
- **mapcheck** (6 seats, layouts 100–109, no flags): `stoneNear` 42.7–44.8 and `stoneFar` 156.5–160.1 by seat, each seat matching its twin rank by rank. Every other metric is as main's but `relicTime` on one seat (85.7 → 86).
- **Usage counter:** the Winterfold's `stones.held`, now on the Sherds too (still judged only in the `winter` scenario).
- **Test:** `tests/sherds-lean.test.ts` (six stones on open mesa ground off the road, the switch, holding).
- **Determinism:** the Sherds' large-map stage also has a band hold the south shard's west stone while a foe's band comes for it.

### The Hearthmouth's Bright Seams (`hearth:-seams`, 2026-12-09)

- **What:** the Winterfold's Bright Seam (`Seams.ts`, unchanged) on every vein inside the crater wall: the eight Hearth floor veins between the mouths, the richest ground on the map, now paying half again a load (and drawn bright).
- **Where:** `hearthmouth.ts` `after`: every vein within `HEARTH.wall` of the middle.
- **mapcheck** (8 seats, layouts 100–109, no flags): `seamGold80` 100,870 and `seamGold140` 403,480 for every seat; every other metric as main's.
- **Usage counter:** the Winterfold's `seams.mined`, now on the Hearthmouth too (still judged only in `winter`).
- **Test:** `tests/hearth-lean.test.ts` (the eight floor veins and only they, the switch, the yield in play).
- **Determinism:** the Hearthmouth's large-map stage plays with the seams on.

### The Mirefields' Mending Springs and Still Pools (`mire:-spring`, `mire:-pool`, 2026-12-09)

- **What:** the Vale's Mending Spring (`Springs.ts`), and its twin the Still Pool: a basin of violet water where anyone's casters within 4 tiles regain 3 aether a second (on top of their own 0.9), foes included.
- **Where:** the plan said "on the Rush Bridge island", but there is none: the channel runs the crease between the sides, crossed by two Rush Bridges (half-turned twins). So by the near bridge a spring on the south-west bank and a pool on the north-east, each beside the bridge's foot, upstream; the far bridge has their twins. Each side has a spring at one bridge and a pool at the other, on its own bank. `mirefields.ts` snaps each to the nearest 2×2 of open land off the road, clear of sites, whose twin is too.
- **mapcheck** (6 seats, layouts 100–109, no flags), by seat: `springNear` 126.7/96.5/114.9, `springFar` 148.5/148.2/132, `poolNear` 128.3/119.2/92.7, `poolFar` 146.9/134.7/145.3, the same for the far team rank by rank. Within a team the west hall is nearer the spring and the south hall nearer the pool. `chokeFoe` 3.2–3.3 → 3.1–3.2 (a basin narrows a bank a little); every other metric as main's.
- **Usage counters:** `spring.mended` now on the Mirefields too (judged in the Vale's `duel`); `pool.drunk` (caster-seconds, floor 10) waits for a `springs` scenario: the AI doesn't take its casters to a pool yet.
- **Test:** `tests/mire-lean.test.ts` (twins on open land over seeds and layouts, a spring on one bank and the pool across, the switches; a pool fills both sides' casters, not one out of reach; a spring mends).
- **Determinism:** the Mirefields' bog-lights stage also brings hurt soldiers and spent casters of both sides to every spring and pool.

### The Moot's Boar Wallows (`moot:-boars`, 2026-12-09)

- **What:** the plan named no map for the huntables; the Moot leans on Age of Empires, where hunting boar is the classic, so they are here. A mud pit with two wild boars (`Wallows.ts`): a boar keeps to its wallow and leaves passers-by alone; struck, it goes for whoever struck it, never more than 8 tiles from its mud, for 10 s after the last blow. Slain, it pays its killer's side 150 gold (on top of a Free Company's bounty: it is a monster). Boars don't come back. Anyone's idle army takes a boar in sight for a monster and hunts it.
- **Where:** `moot.ts`: one wallow in each side's half of the field, on the line between the corners (so a side's two halls walk alike to it), the open 2×2 nearest [92, 162] clear of sites, and its half-turned twin.
- **Look:** a new `boar` unit (`monsters.ts`, drawn on the warg's frame and gait kit): a wedge-shaped brown-grey body under a near-black bristle ridge, a long low head, a pale snout and hooked tusks. A step lighter than the warg so the two never read alike. The wallow is churned mud with a puddle and hoof-scuffs. Checked at the 10× opening zoom beside half-size soldiers.
- **mapcheck** (4 seats, layouts 100–109, no flags): `wallowNear` 76/77.5/76/77.5, `wallowFar` 162.2/160.3/162.2/160.3; every other metric as main's.
- **Usage counter:** `boars.slain` (floor 0.5), waiting for a `wallows` scenario as the springs' wait for theirs.
- **Test:** `tests/moot-lean.test.ts` (twins on the line over seeds and layouts, two boars each, the switch; a passer-by is let be, a struck boar fights back, and its killer is paid).
- **Determinism:** the Moot stage sends each side at a boar in its half, and the far side's archer at the other.

### The Long Ice's Shallow Seams (`longice:-shallow`, 2026-12-09)

- **What:** a row of three small veins on each side, 8,000 gold each before the vein scale (6,160 in play, a fifth of a bank vein), worked out in a few minutes. They are ordinary 3×3 veins, so every people's works sit on one as on any vein (Villeins' Mining Camps, Gnash blossoms, Whisps, the Council's Exactors, Frost Pits, the Company's stakes); the plan's "a third of a vein's size" footprint would have meant a second vein shape in every people's gathering, so it waits. The look is the thin vein's from the start: it says, truly, that it won't last.
- **Where:** `longice.ts`: on each side's own line from its corner to the middle (tx + tz = 252, a 3×3 footprint's own reflection), so the side's two halls walk alike to each; the nearest spots to [92, 161], 7 tiles apart, kept to tx 70–112 so a row stays its side's; spruce under a seam is cut back. The far side's are turned half round.
- **mapcheck** (4 seats, layouts 100–109, no flags): every seat gains two veins and 12,320 gold within 80 tiles, four veins and 24,640 within 140; `exactors80` +2 (the Council's homage); `vein3` 52.2 → 51.7 on the west seats. The west and south seats differ by what they did on main.
- **Usage counter:** none new: the veins count as veins.
- **Test:** `tests/longice-lean.test.ts` (three twins on the line over seeds and layouts, clear of trees, the switch; a seam's vein holds a fifth of the gold).
- **Determinism:** the Long Ice's thin-ice stage plays with the seams on.

### The Wheelfen's Tar Derrick on the pier (`wheel:-tech`, 2026-12-09)

- **What:** one Tar Derrick on the Wellwrights' Wheel's pier at the heart of the mere, held and paid as the Cinderwaste's are (4 gold a second, `Sites.ts`). The plan asked for derricks "on the causeways", but a causeway is under water half the time; the pier is where both causeways meet, so whichever pair of corners the wheel joins can walk out and take it, and the next bell hands the road to the other pair. It joins the sluice twist rather than adding a second one.
- **Where:** `wheelfen.ts` pushes it to `GameMap.derricks` at the pier's centre (127, 127), the four-fold turn's own centre, so every corner stands as far from it as every other. `Game.setup` raises it neutral.
- **mapcheck** (8 seats, layouts 100–109): nothing else moves, no flags. `derrickNear`/`derrickFar` read "—": the pier is reachable only over a drained causeway, and mapcheck walks the map as it is at the start, with both causeways flooded.
- **Usage counter:** `tech.held` now counts the Wheelfen too (floor 60 seconds a game).
- **Test:** `tests/wheel-lean.test.ts` (on the pier at the centre over layouts, the switch; three men beside it take it and are paid).

### The Crowned Ring's Relic Shrines (`ring:-shrines`, 2026-12-09)

- **What:** a Relic Shrine by the lake shore in each sector, held as the Moot's are (`Shrines.ts`): a quarter of a sector round from the shore ley stone, so each sits between a side's ley stone and its left neighbour's, and a side fights its neighbour for it.
- **Where:** `realm.ts` places it with the ring's own `place` (every sector's copy, on open land, cleared round), at 7 tiles out from the lake's rim. It doesn't move with the layout, so every layout keeps it.
- **mapcheck** (3, 4, 6 and 8 seats, layouts 100–109, no flags): `shrineNear` 64–75 tiles and `shrineFar` 122–146, even across seats; on 8 seats `shrineNear` warns on 3 of 10 layouts (63.6–66.6, within the spread the Ring's other sites already show). The trees cleared round the shrines move `vein3`, `ley2` and `chokeOut` by 0.1 at most.
- **Usage counter:** `shrines.held` now counts the Ring too; it waits for a `shrines` AI scenario before it is judged (the Moot's 2v2 held them 40–54 seconds a game against the floor of 60, on main and here alike).
- **Test:** `tests/ring-lean.test.ts` (one per sector, on open land by the lake, at 3, 5 and 8 sides and two layouts, the switch; a man beside one holds it).

### The Moot's Stray Flocks (`moot:-flocks`, 2026-12-09)

- **What:** a flock of three sheep grazing in the field before each hall. The first side to bring a land unit within 3 tiles claims a sheep; it trots home by itself to that side's nearest hall and pays 100 gold there, once. A claimed sheep that a foe reaches with none of its owner's side beside it is rustled and turns for the foe's hall. The sheep stays the world's (`NEUTRAL`): no one commands it and no army counts it, so the AI needs nothing to take part, and its scouts claim what they pass. The sheep that had enough still pops. A claimed sheep wears a ribbon in its herder's colour and stands on its team base.
- **Where:** `moot.ts` `flockAt`: the spot nearest [62, 120] (about 45 tiles out from the west hall, toward the hill) with walkable land of one level three tiles round, off the road and clear of sites, as are its reflection (the south hall's) and both their half-turned twins (the far side's); wood under a flock is cut. [62, 120] on every seed and layout tried.
- **mapcheck** (4 seats, layouts 100–109, no flags): `flockNear` 54.6 / 57.5 / 54.6 / 57.5, `flockFar` 177.5 / 176.4; nothing else moves but `fireWoods60` on the south seats (1,393 → 1,352: the glade cut under their flock), which narrows the gap to the west seats' 1,290.
- **Usage counter:** `flocks.paid` (floor 1 a game), judged in a `flocks` scenario when ai-design adds one.
- **Test:** `tests/moot-lean.test.ts` (four twins on open land over seeds and layouts, three sheep each, the switch; claimed by the first side, kept while guarded, rustled when not, walked home and paid).
- **Determinism:** the Moot stage stands a soldier of each side by a flock at frame 3·60 and sends a rider of side 1 out toward side 0's.

### The Mirefields' Stray Flocks (`mire:-flocks`, 2026-12-09)

- **What:** the Moot's rule (above), with a flock of three sheep in the reeds before each of the six halls.
- **Where:** `duel.ts` `strayFlocks`, shared with the Moot: the flank halls' flock nearest [56, 116] with its reflection and twins; the corner hall's on the line itself nearest [62, 193], where the road may run by (the corner hall's road keeps to the line). On layout 100 the line's vein moves and the corner flock with it, to [72, 183].
- **mapcheck** (6 seats, layouts 100–109, no flags): `flockNear` 38.8 for the corner seats, 37.8 for the flanks; `flockFar` 234.7 / 208.4 / 203.3; `foeNear` and `springFar` move by 0.1 (the glades cut).
- **Test:** `tests/mire-lean.test.ts` (six flocks over seeds and layouts: the flanks' four twins, the corner's pair on the line, all on cleared land; the switch).

### The Long Ice's Old Battlefield (`longice:-wrecks`, 2026-12-09)

- **What:** the last war's engines frozen along each bank, three to a hall's quarter: a broken trebuchet with 150 gold, another with 250, and a toppled golem with 400. Workers standing beside a wreck strip it for their own side as they stand there, 4 gold a second each (the Council's Ingeneers 8), up to three at a wreck, unless a foe stands there too. Stripped bare, it is gone; past half, it is drawn picked over. There is no new order: a worker moved beside a wreck works it, and the wreck belongs to no one. The plan's "reclaim shimmer" waits; the wreck's picked-over look shows the work instead.
- **Where:** `longice.ts` `wreckAt`: the 2×2 spot nearest each mark ([44, 62], [60, 80], [74, 94]) on firm land of one level off the road and the ice, wood cut, clear of sites and of the other wrecks, kept off both creases, whose three twins (turned half round, reflected for the south hall, and that turned) are open too. On most seeds and layouts that is [44, 62], [58, 81] and [74, 94]. The golem lies within reach of the bank's warg lair on every quarter, so the richest wreck is guarded.
- **mapcheck** (4 seats, layouts 100–109, no flags): `wreckNear` 59.1 / 63.8 and `wreckFar` 199.5 / 196.4 for the west and south seats; `foeNear` 160.4 → 161.9 on every seat; `ley2` and `woodFoe` move by 0.1–0.3.
- **Usage counter:** `wrecks.gold` (floor 100 gold a game), judged in a `wrecks` scenario when ai-design adds one.
- **Test:** `tests/longice-lean.test.ts` (twelve wrecks in their four-twin sets, the same gold across a set, on open land, over seeds and layouts; the switch; two workers strip at twice one's rate, an Ingeneer as fast as two, a foe stops them, stripped bare it is gone).
- **Determinism:** the Long Ice stage puts two workers of side 0 at one wreck and one of side 1 at another, and walks a side-1 soldier up to contest the first.

### The Moot's Market Road (`moot:-market`, 2026-12-09)

- **What:** each side's two field villages, the west hall's and the south hall's, are markets, drawn with two stalls under awnings striped in the holder's colour where the well was. While one alliance holds both, a Tribute Cart runs between them; each time it reaches one it pays that market's holder 5 gold for every tile between the two markets (about 400 a leg on the classic layout), then turns back. It is a wagon, raidable on the road (the Company's wagon bounty included); a lost cart is sent again 30 seconds later, and when the markets stop being one alliance's, it is called off. The holders are usually the two allies, one market each, so the road pays both. A foe who takes either market stops the trade, which makes the field villages worth raiding. No road is painted: the cart takes the walk the pathfinder gives it.
- **Where:** `moot.ts`: the first side's pair of villages nearest the middle, each the other's reflection as the generator reflects a village (give or take its drift, up to 8 tiles on a drawn layout); the far side's are the same pair turned half round. On layouts without the field villages, the lane villages serve (a longer road, so a richer trip): 74 to 161 tiles apart over layouts 0–11, always the same for both sides.
- **mapcheck:** nothing moves (the markets are villages already there); both sides' roads are equal by construction, which the test holds.
- **Usage counter:** `market.gold` (floor 200 gold a game), judged in a `market` scenario when ai-design adds one.
- **Test:** `tests/moot-lean.test.ts` (a pair on every layout, both on the first side's half, the far pair turned; the switch; held by two allies a cart sets out, pays a leg's gold to the far end's holder, and is called off when a foe takes a market).
- **Determinism:** the Moot stage stands side 0 and its ally at the two markets at frame 60.

### The Drowned March's Black Seeps (`march:-seeps`, 2026-12-09)

- **What:** four tar pools welling up in the water at the bank, drawn black and glossy with a violet ley sheen (`hero/neutral.ts` `seep`). Each is a ley site like the stones, so a worker raises its people's ley well on one, from the bank, and the well stands in the water. Each side gets one in its home moat, and a contested one at each end of the crease.
- **Where:** `drownedmarch.ts` `seepAt`: the nearest 2×2 of water to a mark, with two land tiles beside it to build from, away from the crossings (7 tiles) and every site (a gap of 4), whose half-turned twin qualifies too. The four tiles become Shallow. Every seed and layout tested gets all four.
- **mapcheck:** no flags. leys<140 goes from 4 to 5 per seat; seepNear 104.2 and seepFar 233.4, alike on both seats.
- **Art note:** the ley stone has generated 2× art, so a seep skips it (`genArt.ts`). `sprites.ts` `FEATURE_LOOKS` now passes links for `leystone` and `village`. Without that, a market held by anyone but the Crown lost its stalls.
- **Usage counter:** none of its own. The ley wells' yield counts as it already does.
- **Test:** `tests/march-lean.test.ts`: placement on every seed and layout tested, the twins, the switch, and a Crown, Wellwrought and Thornwild worker each raising a well on a seep (a Gnash worker raises none on any ley site in the scenario, seep or not: not this feature's).
- **Determinism:** the tide stage has each side raise a well on its nearer seep.
- **2026-12-13, one a side:** the home moat's pair is gone; each side keeps the crease's. Two wells so near home tipped
  the March to the Council (balance tooling's matrix, pooled over two windows: Council 65 to 54, Rimeswarm 41 to 48;
  distance from 50 down from 55 to 38). leys<140 goes from 5 to 4 a seat. mapcheck: no flags.

### The Tithefields' Bocage and Craters (`tithe:-bocage`, 2026-12-09)

- **What:** the hedgerows between the lanes are earth banks, a tile or two wide, turfed with a thorn hedge along the crest: walked round by everyone (Thornwild too) and shot over, as the hedgerows of trees were walked round. Sixteen old shell craters lie in the fields, open ground. Beside a bank or in a crater, a Company man is in cover (`Company.ts`: the same 60% of a ranged blow as beside trees or a wall). For every other people a bank is only a bank to walk round.
- **Where:** `many.ts`: a hedge with `bank` lays `GameMap.banks` along its line (half-width 0.75) instead of trees, open at its gaps and the roads; `craters` (sector 0's centres, turned with the rest) lay `GameMap.craters` in discs of 1.6 tiles on firm ground off the roads and banks, taking any tree there. `GameMap.generate` counts every bank into `occupied`, so nothing walks, builds, plants or grows crystal on one. `tithefields.ts`: the three hedges as banks, and eight craters a half, mirrored east to west, in the fields between the sites.
- **Look:** code-drawn until the art comes (`props.ts` `bankStamp`, `craterStamp`, placed by `PixelTerrain.placeDecor`): a bank tile knows which sides go on, so a run of them reads as one bank; a crater is a scorched dish in a ring of thrown earth.
- **Usage counter:** `bocage.blows`, ranged blows a Company side's men took softened behind a bank or in a crater (the Tithefields, floor 1).
- **Test:** `tests/tithe-bocage.test.ts`: banks and sixteen craters on every seed and layout tested, turned half round, a bank walked by nobody, a crater open ground, neither on a site, and the switch (the hedgerows are trees again). `tests/company.test.ts`: a man in a crater and a man beside a bank in cover, and the count.
- **mapcheck:** cover tiles are open ground in a crater or beside a bank, as `Company.ts` counts them. `bocageNear` is the walk to the nearest; `bocage<80` and `bocage<140` count the cover within those walks. Even team against team, rank by rank, with no flags (pocket halls 49.2 / 58.2 / 200, flank halls 66.4 / 12 / 120.5). Within a team, the pockets have more cover near home than the flanks: the banks run between the pockets' lanes. Nothing lies within 40 of a hall.
- **Not yet:** craters left by fights (siege shells, the Moot's char). Nor does the Company's AI step into a bank's lee on its own (its squads take cover where they stand).

### The Vale's Fold Doors (`vale:-doors`, 2026-12-09)

- **What:** a pair of old stone arches, a dark blur folded inside each (`hero/neutral.ts` `foldDoor`). Anything on the ground that stands still, idle, within 2.5 tiles of one for 3 seconds steps out in front of the other with a violet burst. Anyone may use either. A group goes through as each member's own wait ends, and the only order needed is a move to the arch. A unit that came through can't go back until it steps away from the arch; units walking past, fighting or busy never go. Workers count too: a raid can bring its own builder.
- **Where:** `mapgen.ts` `doorAt`: one arch in the clearing of the first half's north lane, near [40,114], with a two-tile ring of land at one level, off the road and clear of every site (trees cut); its twin is the same arch turned half round (214,140), in the far half's own north lane. A raider at one comes out at the same distance from the enemy hall as it stood from its own: about 99 tiles from each hall, against a walk of some 300 between them.
- **mapcheck:** no flags; doorNear 99.2 and doorFar 223.7, alike on both seats.
- **Usage counter:** `doors.through` (one unit a game), judged in `duel`. The AI sends a push or raid by the arches when they cut a fifth off its walk (docs/AI.md, "It plays the Vale's homage"): about 12 units a side-game.
- **Test:** `tests/vale-lean.test.ts`: placement on every seed and layout tested, the twins, the cleared ring, the switch; a unit standing at an arch comes out of its twin, a walker going past doesn't, one that came through stays put, and after stepping away and back it goes again.
- **Determinism:** the homages stage stands a band of each side at an arch at 34 s, and each comes out among the other's.

### Hollowcrown's den grades (`crown:-dens`, 2026-12-09)

- **What:** each lair is a Quiet, Restless or Hungry Den (`src/core/Dens.ts`).
  - A Quiet Den keeps three wargs. Whoever breaks it gets a purse of 300 gold and no relic.
  - A Restless Den is the lair as it was: two trolls, three wargs and a relic.
  - A Hungry Den keeps three trolls and four wargs. It leaves its relic plus an item laid at its mouth (a Hoard Purse, the Old Colours, a Mending Stone or a Troll's Collar, by the sim's draw) for the first to reach it: a champion keeps it, any other side keeps it for one or sells it (`items.ts`).
  - The mouth shows the grade: Quiet is the plain lair, Restless adds two skull stakes, Hungry adds four stakes, a heap of skulls and two torn red banners. They're drawn in code, laid over the lair's generated art.
- **Where:** `hollowcrown.ts`. Each half-turned pair of lairs is ranked by its distance from the nearer hall: the nearest pair Quiet, the next Restless, the farthest Hungry. A lair up on the hill always ranks farthest, past the cliff and up a ramp, so the hill's prize is Hungry. Every layout gets one pair of each grade.
- **mapcheck:** nothing moves (the lairs are where they were); no flags.
- **Usage counter:** `dens.razed` (a den a game), judged in a `dens` scenario when ai-design adds one.
- **Test:** `tests/hollow-lean.test.ts`:
  - the grades on every seed and layout tested, alike in twins, a hill lair Hungry, and the switch;
  - the broods against the same map with the grades off;
  - a Quiet Den paying its purse without a relic, and a Hungry Den laying its item along with its relic.
- **Determinism:** the warg stage also sends side 0 to break its Quiet Den and side 1 its Hungry Den.

### Hollowcrown's Hireling Posts (`crown:-posts`, 2026-12-09)

- **What:** a Hireling Post at the foot of each of the hill's four ramps (`src/core/Hirelings.ts`). A side with a soldier within 4 tiles may pay 500 gold for a troll and two wargs, who sign on at the post in its colours (no supply: the brood eats nothing). Then that side waits 150 seconds before it may hire again, at any post. Hiring is the new `hire` command; selecting a post shows the band on the command card (`src/ui/postCard.ts`).
- **Look:** a short palisade of sharpened stakes, a round shield quartered red and ochre hung on its rail, a bench with a jug before it. Drawn in code (`neutral.ts hirelingPost`).
- **Where:** `hollowcrown.ts postAt`: the nearest 2×2 to a mark 9 tiles out from the hill's foot, on level ground off the road and clear of every site, with its half-turned twin; the trees round it are cut. Every layout tested gets all four.
- **mapcheck:** postNear 90.6, postFar 184.4, alike for both seats; no flags.
- **Usage counter:** `posts.hired` (floor 1), judged in `hollowcrown`, the AI's scenario on the map. The AI hires when one of its soldiers passes a post with the wait over and 500 gold to spare (docs/AI.md, "It plays Hollowcrown's homage"): about 2.2 bands a side-game.
- **Test:** `tests/hollow-lean.test.ts`: four posts on every seed and layout tested, twinned, at the hill's foot, and the switch; a hire refused without a soldier, then the band and the price, the wait at the other post, and a hire again after it.
- **Determinism:** the warg stage stands a soldier of each side by its nearer post and hires at two seconds.

### Wild Bitterium on the Cinderwaste and the Wheelfen (`waste:-bitterium`, `wheel:-bitterium`, 2026-12-09)

- **What:** fields of Wild Bitterium, laid with the Gnash's own `wild` (`Gnash.ts`, the one crystal rule).
  - The field is nobody's, and holds 6,000 gold in all: a fifth blooms at once, and the rest regrows into what's stripped at 2 gold a second.
  - It stings any infantry standing in it, whatever the match. Only a Gnash side's Hogvesters strip it.
  - A field in the match wakes the crystal sim even with no Gnash side, so it stings in a Crown-against-Thornwild game too.
  - Burning one to deny it (the other peoples' way in, `Gnash.torches`, 2026-12-09): soldiers of any other people holding its heart, with no Gnash soldier and no foe of theirs beside them, for 12 soldier-seconds (three of them hurry it to 4). Burnt, it is gone for good. A non-Gnash AI facing a Gnash foe burns the field nearest home, then the next (`Army.runBurn`, 2026-12-12; docs/AI.md). The Gnash AI doesn't yet work wild fields (no Refinery by one), so in AI games burning denies little: on the Cinderwaste it was even, about 1.6 fields burnt a game. A Gnash AI that sends a Yak out to them was tried and not landed (docs/factions/tuskborn.md, 2026-12-13): a field's bloom and 2 gold a second barely pay for the camp.
- **Where:** `src/world/bitterium.ts layWild`: the tile nearest a mark whose 7×7 lies on open ground off the road, with no site's middle within 10 tiles, and so do all its images under the map's symmetry. The trees in each field are cut (crystal grows under none).
  - **The Cinderwaste:** two fields, the mark [106, 138] and its half-turned twin. They land at [107, 137] and [148, 118] on every layout tested, between the rich vein and the vents.
  - **The Wheelfen** (the user's 2026-12-01 decision: the maps that lean C&C): eight fields. The mark is [70, 160], in each corner's fen toward a hall's ford, mirrored across the corner's diagonal and turned a quarter at a time, so every hall has one 36 tiles' walk out.
- **Look:** the Gnash's crystal overlay (`render/CrystalOverlay.ts`), unchanged.
- **mapcheck:** the Cinderwaste: bitteriumNear 106 and bitteriumFar 149.5, alike for both seats. The Wheelfen: bitteriumNear 35.9 for all eight seats, bitteriumFar 217–217.8. No flags.
- **Usage counter:** `bitterium.burnt`, fields a side burnt (the Cinderwaste and the Wheelfen, floor 0.25). Gold hauled from a wild field isn't counted yet.
- **Test:** `tests/waste-lean.test.ts`: the pair on every seed and layout tested, twinned, in the Scar, and the switch; a field blooming and stinging with no Gnash side, and nothing with the switch off. `tests/wheel-lean.test.ts`: eight on every seed and layout tested, closed under the turn and the mirror, the switch, and every field blooming.
- **Determinism:** the Cinderwaste's vent stage walks both bands across the Scar's fields, and the Wheelfen's sluice stage sends a third band through a corner's field. The Gnash stage already strips a wild field.

### The Tithefields' Muster Stones (`tithe:-muster`, 2026-12-09)

- **What:** an optional win by the ticket bleed (`src/core/Muster.ts`), built into the Tithefields (the user's decision of 2026-12-01). The usual win still stands.
  - Each alliance starts with 500 Resolve.
  - Once the harvest is in (the Tithe Wall down, seven minutes), every alliance holding fewer stones than the most-held loses 0.6 Resolve a second for each stone short. All three against none bleeds a side out in under five minutes; one stone ahead takes about fourteen.
  - An alliance at none is beaten: every side in it, as a defeat. A warning comes at 150.
  - A stone is a ruin by the rule (`capturable`): taken by standing soldiers beside it with nobody else there (`Sites.tendVillages`, ten seconds for one alone), and held until a foe takes it in turn. Every people holds by presence. The Company can also stake one, paying as a ruin.
  - The top bar shows the Resolve, ours first then the foe's, in red while we are short of stones.
- **Where:** `tithefields.ts`: three 2×2 stones on the Tithe Wall's own line (row 127), at [36, 127], at the hill's middle [127, 127], and at [218, 127]. The hill stone is its own half-turned twin; the two ends are each other's. Inside the wall, they are fought over only once the harvest is in, though a side can stand by one from its own side of the wall before then.
- **Look:** a ring of three grey menhirs on trodden turf, a levy's banner pole among them in the holder's colours (a grey rag while nobody holds it). Drawn in code (`ruins.ts muster`).
- **mapcheck:** musterNear and musterFar, walked with the wall down: 90.8 and 153.2 from the pocket halls, 80 to 80.4 and 211.1 from the flanks, alike rank by rank across the teams; no flags.
- **Usage counter:** `muster.held` (seconds a side holds a stone), judged in a `muster` scenario when ai-design adds one. The AI doesn't seek the stones yet, so in AI games one only bleeds a side that happens to stand by a stone.
- **Test:** `tests/tithe-lean.test.ts`: three stones on every seed and layout tested, twinned, on the wall line, and the switch; a stone taken, no bleeding before the harvest, the short alliance bleeding 0.6 a second while the holder keeps its own, and beaten at none.
- **Determinism:** the Tithefields stage sends a third band to take the hill's stone as the wall comes down.

### The Crowned Ring's Wayside Altars (`ring:-altars`, 2026-12-09)

- **What:** Age of Mythology's god powers, done as a once-a-game boon (`src/core/Altars.ts`).
  - A side holds altars by standing soldiers within three tiles of one with no foe there (workers and fliers don't count; allies may share). Seconds held add up over any altars. At 60, the side earns its Favour for the game.
  - It calls the Favour when it likes, from any altar's command card (the `favour` command), as one of three:
    - **Far Sight** (F): the whole realm seen for 20 seconds;
    - **Mending** (M): every soldier of ours mended by half their strength, wherever they stand;
    - **Thunder** (T, aimed): 120 to every foe within three tiles of a spot, 200 to their buildings.
  - Every side may earn one; none earns two. Calling it tells every side which one was called.
- **Where:** `realm.ts`: one 2×2 altar between each pair of neighbours, on the line between their sectors, seven tiles short of the ridge's inner end (between the ridge and the lake). Each sector's copy of one, so every seat has one altar a little to its left and one a little to its right.
- **Look:** a low slab of old stone on two squat legs, a carved band along its face, worn offerings at its foot and a bronze bowl on top where a flame gutters (a fire emitter). Drawn in code (`ruins.ts altar`).
- **mapcheck:** altarNear and altarFar. Even on average at every seat count: 83.5 to 85 at three seats, 75.3 to 78.4 at four, 68.3 to 71.6 at six, 61.2 to 63.8 at eight. Some layouts warn, like the shrines and ruins: each sector's copy is rounded to the tile grid and pushed to the nearest open spot.
- **Usage counter:** `altars.earned`, judged in the `altars` scenario (`ai-report --scenario altars`): 0.9 a side, floor 0.5. The AI holds one and calls its Favour (2026-12-12, docs/AI.md).
- **Test:** `tests/ring-lean.test.ts`: one altar per neighbour pair at three, five and eight seats, on open land, at one radius, and the switch. Also: earning after a minute, a contested altar counting for nobody, each Favour working, and none twice.
- **Determinism:** a four-side Crowned Ring stage. Three sides hold altars; the fourth marches on the third's and fights there. A minute on, Thunder falls on that fight, Mending is called, and a second Favour is refused. It is watched as side 0 and side 3.

