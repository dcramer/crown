# The Empire of Ages (`crown`)

Owner: the asymmetry session. Status: playable; every part of this design is built: stage 1 (stats, Sun's Watch, Lanterns), stage 2 (defences), stage 3 (the Lion Knight, the Colossus), stage 4 (the Herald) and the homage (the Chapel Friar). Costs match the shared roster: the AI's tier-up starved when Lionguard soldiers cost more (balance runs, 2026-11-30), so their edge is armour by day and hp, paid for in speed. Numbers live in `src/core/defs.ts`; this file holds the intent.

> **A wall of steel that wins by day and builds better than anyone.**

**Play style:** turtle, then a day push. Fewer, dearer, better-armoured soldiers behind the best stone in the Vale. Push while the Sun watches, and dig in after dark.

## The redesign: the Empire of Ages, an Age of Empires homage (approved 2026-12-01)

The user approved one classic RTS per people (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). The Lionguard become **the Empire of Ages**: Wendmere counts its history in Ages and is sure it's due another. Built together with the Supreme Council, which takes the Colossus and the Wardstone in the same change. Until this is built, everything after this section describes the game as it plays today.

**Core rules**
1. **Four Ages.** The Town Sentry advances Dim → Feudal → Castle → Imperious. Each advance needs two buildings of the current Age, takes 60–90 s, and the Sentry keeps training meanwhile. Every side hears the fanfare, and the whole base redraws for the new Age (thatch, timber, stone, then white stone and gold). The unit lines rename and step up with it.
2. **The Town Sentry and the bell.** Up to 10 Villeins garrison the Sentry, which looses an extra arrow for each. **Ring the Bell** sends every Villein within 12 tiles inside; ring again and they go back to work.
3. **Monks and relics.** The Monk heals and converts (the Hymn of Turning, built). Relics (from lairs, plus two mirrored ones on any map with an Empire side) are carried by a Monk at a walk to the Monastery, where each pays a small gold trickle for good. A slain Monk drops its relic.
4. **Trebuchets, walls and the Castle.** The Trebuchet unpacks to fire (4 s) and packs to move; it outranges every tower and is poor against units. Stone walls get gates. The Castle (a fortress building) shoots and trains Longbowmen.
5. **The Wonder** (the user's decision, 2026-12-01: the Empire's own win; the shared Crown Well stays parked). In the Imperious Age: 4×4, very dear, raised by many Villeins, announced to every side when laid. Complete, it starts a 5:00 countdown on every HUD; if it stands at zero, the Empire wins.

**Keeps:** the tower line; stone walls at 1.5×; the Paladin and Sun's Mercy; Dame Isolde's cleave and Breaching Charge; the Friar's conversion (now the Monk's).
**Drops:** Sun's Watch and Lanterns; the Herald; the Magus and its spells (casters are Monks); the Chapel of Light (now the Monastery). The Colossus and the Wardstone go to the Supreme Council.

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Lionguard | **The Empire of Ages** | |
| Worker | Serf | **Villein** | the villager |
| Seat and tiers | Marshal's Hall → Keep → Castle | **Town Sentry**: Dim → Feudal → Castle → Imperious Age | the town centre and the ages |
| Melee | Halberdier | **Militia → Man-at-Arms → Long Swordsman** (by Age) | the infantry line |
| Ranged | Longbowman → Wick Ranger | **Archer → Crossbowman**; Longbowmen at the Castle | |
| Cavalry | Knight → Paladin | **Scout Cavalry → Knight → Cavalier → Paladin** | the cavalry line |
| Siege | Mangonel | **Mangonel, Trebuchet** | |
| Caster | Magus, Chapel Friar | **Monk** | |
| Supply | Farm | **House** (feeds five) | |
| Buildings | Fletchery · Smithy · Arcanum · Tinker's Workshop · Mine Works | **Archery Range · Blacksmith · Monastery · Siege Workshop · Mining Camp** | |
| Towers | Watchtower → Bow / Bombard Tower | **Watch Tower → Guard Tower → Keep**; the Castle; gates | |
| Research | (new) | **Gloom** (Villeins +15 hp) and kin | loom |
| Champion | The Lion Knight | **Dame Isolde, the Maid of Wendmere** | the campaign heroine |
| Ultimate | Colossus of Saint Oswy | **The Wonder** | the wonder victory |

**Economy:** Mining Camps (crewed, dry) and ley wells as today; Houses supply five; relics pay a small trickle that never runs dry.
**Counters:** rush before Feudal; cavalry on Monks and Trebuchets; the Wonder is public and razeable; slow tech.
**AI plan:** Feudal by about 2:30, Castle by 8:00, Imperious by 16:00; ring the bell when Villeins are raided; two Monks fetch relics; Trebuchets unpack just outside tower range; lay a Wonder only when ahead, or level at 24:00; every other AI drops everything to raze a Wonder.
**Art:** four looks per building, one per Age; the Town Sentry with a bell; brown-robed Monks; a gold reliquary; the Trebuchet packed and unpacked; the Wonder climbing out of its scaffold.

### As built, stage 1 (2026-12-02)

- **The Ages:** the **Feudal Age** is a research at the Town Sentry (`feudal`, 800 gold, 50 s), and it needs a Barracks and a House (the "two buildings of the Dim Age"). The Archery Range, the Blacksmith, the towers and the Castle Age wait on it. The Castle and Imperious Ages are the Town Sentry's two tiers. Each Age is marked on the side (`castleage`, `imperiousage`) and announced to every side with a fanfare (`ageReached` in `src/core/Lionguard.ts`). The infantry line is named by Age: Militia, Man-at-Arms, Long Swordsman, **Longer Swordsman**. The cavalry line: Scout Cavalry, Knight, **Cavalierish**, then Paladin with the Paladin Order (`unitName` in defs).
- **The Town Sentry and the bell:** a Town Sentry shoots arrows (range 6) and holds 10 Villeins (its `crew`, which the AI never staffs like a works). It shoots an arrow more often for each Villein inside (`sentryHaste`). **Ring the Bell** (`bell` command, `ringBell`) sends every Villein within 12 tiles inside; ringing again sends them out. The AI rings it when three or more foes stand at the Sentry with fewer of its own soldiers, and gives the all-clear when they've gone.
- **Monks:** the caster is the Monk. Its spells are the Hymn of Turning (the Friar's conversion), Sun's Mercy once the Paladin Order is known, and Shepherding. The Chapel trains nothing now; it holds the Paladin Order.
- **The Trebuchet** (`siege`): range 11, a minimum range of 3, and 4 s to unpack before it throws (the Powder Cart's unlimber). It needs the Castle Age and the Blacksmith.
- **Moved and dropped:** the Colossus and the Wardstone went to the Supreme Council. Sun's Watch, the Lanterns (their glow, their sight and the lantern pools drawn at night) and the Herald (out of the Barracks and the AI; its code is still there) are out of play.
- **Tests and counters:** `tests/crown.test.ts` (the Feudal Age gating, the lines' names, the bell, the Sentry's arrows, a Monk's conversion). Counters: `ages.reached`, `bell.rung`, `hymn.turned`.
- **The Wonder** (stage 2, `src/core/Wonder.ts`): in the Imperious Age (4×4, 4,000 gold and 1,000 aether, 240 s, one at a time), raised by Villeins together as the Colossus once was. Laying it out and finishing it are announced to every side. A finished Wonder starts a 5:00 countdown shown on every side's top bar while an Empire plays; if it still stands at zero, its side's alliance wins (`Game.checkEnd`). Razing it stops the clock. The AI lays one in the Imperious Age when it can pay for it, with six Villeins.
- **Relics** (stage 2, `src/core/Relics.ts`): a Monk who reaches a relic takes it up instead of its one-off boon and walks it to a Monastery, where it pays 0.75 gold a second for good. A Monk who falls drops it where he stood, and a razed Monastery spills what it held. Any map an Empire side plays gets two mirrored relics at the start. The AI sends idle Monks for the nearest and walks carriers home.
- **Counters** (stage 2): `wonder.laid`, `relics.housed`.
- **The Castle** (stage 2, `fortress`): a 4×4 fortress in the Castle Age (1,400 gold and 300 aether, 75 s), in the advanced build menu. It shoots arrows 7 tiles and trains **Longbowmen** (`longbow`: range 6, sight 8, piercing 7; the Archer is range 4), who take the archery upgrades. The AI raises it right after the Monastery and trains Longbowmen there. Counter: `longbows.trained`.
- **The lines step up with each Age** (stage 2, `ageSteps` in defs, `Player.upgraded`): for each Age past the Dim, the infantry and cavalry lines gain 1 attack and 1 armour, and the archers (and Longbowmen) 1 piercing. Only the Empire's.
- **Floors:** `relics.housed` and `longbows.trained` are judged from minute 25 (they were 20): both are Castle-Age mechanics, and the 22-minute gate game seats the Empire once, against a Council that can raze it before its Monastery stands.
- **Parked:** gates (the coordinator's decision, 2026-12-03). They want a wall tile only its own side may path through, which means a flow field per side for one detail of the homage.
- **Not built yet:** a redrawn base per Age. The other AIs dropping everything to raze a standing Wonder is ai-design's. The AI rarely reaches the Imperious Age (1.1 Ages a game in 30-minute runs), so `wonder.laid` sits under its floor there.

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/LIONGUARD.md](../lore/LIONGUARD.md).

- **Essences and awakening:** a *grace* swallowed at a dawn **kindling**. The houses match their children's essences like marriages, hoping for a **wedding**: the royal line's Lion and Oath wed into **Throne**.
- **Ranks with a cost:** a Silver knight is "Ser" even if born a serf. Dame Isolde Varrow, the Lion Knight, is Gold rank and chose to forget her mother's face.
- **Gods with churches and chosen:** paladins are Aurel's chosen, held to every word; the Chapel of Light is a rich, sincere, political church. Saint Wenna keeps the night watch.
- **The coin of the awakened:** knights carry ley-crystal chips in a purse inside the mail, and the Chapel prices a healing in chips.
- **Diamond saints:** the Colossus carries the bones of Saint Oswy the Builder, one of the Burning. The Lionguard believe he is still in there.
- **Dry humour in dark places:** clicked too often, a Serf says "My lord has a great many fingers."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **Red Alert's Allies:** a spy (the Herald), a commando (the Lion Knight), gadgets over brute force.
- **Age of Empires:** walls, towers and the monk (the Chapel Friar).
- **Supreme Commander:** the experimental raised in the field by many builders (the Colossus).
- **Warcraft II's humans:** the tower line and the paladin upgrade.

## Lore fit

They came from the west to claim the Vale for the Crown, and to seal its wells under the Chapel so no one can repeat the Sundering ([WORLD §7](../lore/WORLD.md#7-a-history-of-the-sundered-vale)). They also want the Vale's essences and its gold, because Wendmere is broke.

- **The army hates** the Tuskborn: the night, borrowed dead, and drinking the Chapel's wells for "the dead's warmth".
- **The Chapel hates** the Wellwrought more: they want the same wells, say they cut them in the first place, and call the Sworn Sun's wells "plumbing" ([lore/WELLWROUGHT.md](../lore/WELLWROUGHT.md)).
- **They despise** the Free Companies, and hire them anyway.
- **They fear** the Rimebound, who have no use for the sun.

## Core mechanics

1. **Sun's Watch.** In full day, Halberdiers have +1 armour (`src/core/Lionguard.ts`).
2. **Lanterns.** At night they keep 75% of their sight (others 60%), but they carry light. After dark every foe sees a 1.5-tile glow around each Lionguard soldier, and notices them from its full daytime sight rather than its shortened night sight. They can't sneak. Both live in the sim (per-side vision and target acquisition), so the AI pays the price too.
3. **Engineering.** Only they keep the tower line (Watchtower → Bow Tower / Bombard Tower). Stone Walls have 1.5× hp, and Serfs repair 50% faster.

**Economy:** the shared flow economy (works, wells, villages, tribute). **Night:** their weak hours. **Magic:** magi (Ashby's Fire, Frostfall, Shepherding) and paladins (Sun's Mercy). **Map twists:** they take and hold villages and bridges.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Serf | Builds, repairs 50% faster, staffs works and wells. |
| `melee` | Halberdier | The line: 72 hp, slower (1.3); Mail. |
| `ranged` | Longbowman → Wick Ranger | Shared stats; Wick Rangers add +1 range. |
| `cavalry` | Knight → Paladin | Slower (1.95); Plate. Paladins cast Sun's Mercy. |
| `siege` | Mangonel | Slower (shared range). |
| `caster` | Magus | Ashby's Fire, Frostfall, Shepherding. |
| `air`, `scout`, `sapper` | Skyhawk Rider, Ornithopter, Powder Sapper | Shared stats. |
| `herald` | **Herald** (built; Barracks, needs the Keep, 600 gold) | Foes' units, towers *and the AI* never auto-target it. Sent into a foe building it is spent: it steals 15% of the gold at a seat (at most 500), blinds a tower for 30 s, or reveals the area. | It picks no fights of its own (`infiltrate` in `Lionguard.ts`; `findTarget` and the AI's focus-fire skip it). Its deed takes 3 s at the building, and meanwhile anyone may strike it; a direct attack order always works. Each side it walks among sees it as one of its own workers (a view-only model swap: shots no longer read models).
| `friar` | **Chapel Friar** (built; homage; Chapel of Light, 700 gold + 100 aether) | **Hymn of Turning** (`convert`, 150 aether, range 5): sings at one foe for 6 s; a blow on the friar, a dead foe or one more than 7 tiles off breaks it. At the last verse the foe comes over as it is (its people, its wounds), not as a death: no corpse, no kill (`startHymn`, `hymnTick`). Champions, ultimates, beasts, the Wellwrought's machines and the summoned don't listen. 40 hp, no weapon. The AI keeps two and sings at the dearest foe it has seen in reach. |

**Buildings and defences.** Marshal's Hall → Keep → Castle, and the full tower line.
- **Wardstone** (built; 2×2; needs a Barracks; 600 gold + 50 aether). A dome reaching 2.5 tiles out from the stone, in which allies take 40% less from any blow struck from range: arrows, shot, bolts, breath, spells and towers. Melee is untouched. It drains 0.15 aether/s and goes dark when the treasury has none (`wardstoned` in `src/core/Lionguard.ts`, applied in `Entity.damage`). The sprite is a stand-in until the building art lands; the dome effect is with fx-hud.
- **Stone Wall** at 1.5× hp.

## Champion and ultimates

- **The Lion Knight** (built: `lionknight`; champion and ultimate; Red Alert's commando). Dame Isolde Varrow, Gold rank, from the hall once there's a Keep. Mounted: 420 hp, armour 6, speed 2.4. Her blows cleave: foot soldiers within a tile of her target take two-fifths (`cleave`). **Breaching Charge** (60 aether, cast at a point within 3 tiles): powder against the nearest enemy building there, bursting for 400 after 3 s (a `charge` area in Combat; refunds if there's no building). No regeneration. Plate, Blade.
- **The Colossus of Saint Oswy** (built: building and unit key `colossus`; ultimate; Supreme Commander's experimental). A walking stone cathedral with a saint's bones inside.
  - A Serf lays its stone (3×3; Castle and Chapel; 3000 gold + 600 aether), and every side hears the bells (`colossusLaid`, via `announce`) and sees the site for 20 s. One per side, rising or walking.
  - It rises over 180 s of one Serf's work; the first Serf works inside and up to seven more work from beside the site, each adding the same again (`assistColossus`). Four Serfs raise it in about 45 s.
  - Its scaffold holds only a quarter of the walker's health (750) until it rises.
  - Raised (`colossusRise`): 3000 hp, armour 10, speed 0.55, Fortified/Siege fists that can't hit fliers. Allies within 5 tiles mend 4 hp/s. It paths on a land map without bridges (`Game.heavyPath`), so it keeps to the fords.
  - **The gallery:** up to 6 Lionguard Longbowmen board it (the board order, by right-clicking it; it lets them down with Unload). Each looses at whatever its side can see within its range +1, every 1.25 s, with its own upgrades (`GALLERY`, `colossusTick`). When the Colossus falls they climb out alive.
  - **Walls are pebbles to it:** its pathfinder treats wall tiles as open (`GameMap.walls`, `Game.heavyPath`), and any wall it walks into, its own included, falls.

## Counters and weaknesses

- **Night raids:** their lanterns give them away. Tuskborn hide until 4 tiles off.
- **Slow, expensive armies** lose a war of attrition.
- **The Colossus** is announced to every side when its stone is laid, the scaffold is fragile, it is too heavy for bridges, and its fists can't hit fliers.
- **The Lion Knight** falls to massed arrows and towers.

## AI plan

The shared AI (`src/ai/AI.ts`), plus small marked additions:
- push by day and hold at night;
- build Wardstones at chokepoints;
- send Heralds at foe halls;
- lay the Colossus once the Castle stands.

## Look and sound

- **Palette:** cold steel-blue team colour, gold accent, white surcoats, grey stone.
- **Silhouettes:** upright and vertical. Polearms, kite shields, spires and crenellations. Lanterns on poles at night.
- **Voice:** formal, loyal, clipped and weary ("By your will", "My lord?"). See [lore/STYLE.md](../lore/STYLE.md). Clicked too often, a Serf says: "My lord has a great many fingers."

## Open questions

- Does Sun's Watch need to be louder than +1 armour to be felt in five minutes?
- Should Lanterns be a toggle (douse them to sneak, and lose the sight)?

## Balance log (Lionguard–Tuskborn, owned by the asymmetry session)

AI vs AI, normal, 48 games (seeds 100–123 and 200–223), `tools/balance.mjs --max 60`, on top of the counter web (c84234f) and the pacing change (7c5bed6):

| Step | crown–horn | crown–wild | horn–wild |
|---|---|---|---|
| Stage 2 as pushed (24 games, seeds 100) | 6–18 | 9–14 | 16–7 |
| Tuskborn trimmed (blood 8%, Spearhurler shared piercing) | 24–24 (pre-counter-web) | | |
| + night cover 4 tiles, Tusk Rider shared hp, Marauder Light and 10% faster, Halberdier 75 hp | 25–23 | 31–13 | 28–19 |
| + Lanterns keep 75% (was 85%), Sun's Watch on Halberdiers only, Mangonel shared range | **25–23** | **29–17** | (28–19, unchanged by these) |

| Stage 3a on main with the reach fix (c75870e), AI intel and the Thornwild buff (0470d01): Lion Knight and Old Tusk in; Knights shared hp, Halberdier 72, cleave 40%, Tuskborn blood 10%, Tusk Rider 100 hp | **27–20** | **23–25** | **30–17** |
| Stage 3b: the Colossus of Saint Oswy and the Great Tusker in (AI lays the Colossus with four Serfs, raises a Tusker at the Citadel); AI reads only its side's intel | **21–26** | **27–19** | **29–19** |
| Stage 4: Kesk's Loan (replacing Hex Bolt) and the Herald | **24–24** | **22–25** | **30–17** |
| Shots off the model (c3b0334), Herald counterplay | **26–20** | **22–26** | **29–17** |
| Homages: the Chapel Friar and the Rout | **29–19** | **23–24** | **24–23** |
| The last details: the Colossus's gallery and wall-breaking, the Great Tusker's howdah spears (with Old Rowan in) | **28–20** | **20–27** | **22–25** |

Notes: end-of-game tier in the balance output is an artifact (the loser's keep is gone by then). Dearer Lionguard soldiers (an early cut) collapsed them 1–13, so costs stay shared. Nightsight is the Tuskborn's strongest lever against the Thornwild (off: 33–15 vs on at 2.5 tiles: 41–7).
