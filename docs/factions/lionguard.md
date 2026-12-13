# The Empire of Ages (`crown`)

Owner: the faction-homages session (on the asymmetry session's Lionguard). Status: **built** (2026-12-02), the Age of Empires homage, with the decisions of 2026-12-02 (5, 6, 11, 12, 17, 20, 21) in. Numbers live in `src/core/defs.ts`; this file holds the intent and says what is built.

> **Four Ages of a town that builds better than anyone, and a Wonder to end it.**

**Play style:** boom and tech. A Town Sentry that shoots and shelters its Villeins, an army that steps up with every Age, Monks walking relics home, and a public Wonder as the last word.

## The Empire of Ages, as built

The Lionguard became **the Empire of Ages** in the redesign of 2026-12-01 (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf): Wendmere counts its history in Ages and is sure it's due another.

1. **Four Ages** (`ageReached` in `src/core/Lionguard.ts`). The **Feudal Age** is a research at the Town Sentry (800 gold, 50 s) that needs a Barracks and a House (the "two buildings of the Dim Age"). The Archery Range, the Blacksmith, the Watch Tower and Scout Cavalry wait on it. The **Castle** and **Imperious Ages** are the Town Sentry's two tiers. Every side hears the fanfare. For each Age past the Dim, the infantry and cavalry lines gain 1 attack and 1 armour, and from the Castle Age the archers 1 piercing (`ageSteps`, `Player.upgraded`; balance round 10 took away the Feudal Age's), and the lines rename: Militia → Man-at-Arms → Long Swordsman → Longer Swordsman; Scout Cavalry → Knight → Cavalierish → Paladin (with the Paladin Order).
2. **The Town Sentry and the bell.** The Sentry shoots arrows (range 6) and holds up to 10 Villeins, shooting faster for each inside. **Ring the Bell** sends every Villein within 12 tiles inside; ringing again sends them back out. **Gloom** (the Loom, at a Town Sentry of any Age: one Villein's price, 400 gold, 25 s) gives every Villein, those standing included, +15 health and +1 armour (2026-12-09).
3. **Monks and relics** (`src/core/Relics.ts`). The Monk heals without research (decision 17), sings the **Hymn of Turning** (a converted worker joins the converter's people and builds from their menu; a camp packed on the road is a building and doesn't hear it) and, with the Monastery's research, casts **Shepherding**. Relics come from lairs, plus two mirrored ones on any map with an Empire side. On such a map **only Monks lift relics** (decision 12): a Monk walks one to a Monastery, where it pays 0.75 gold a second for good. A fallen Monk drops it; a razed Monastery spills what it held.
4. **Trebuchets and the Castle.** The Trebuchet (trained at the Barracks once the Castle Age and a Blacksmith stand) has range 11 and a minimum of 3, takes 4 s to unpack before it throws, and once set up takes 4 s to pack up where it stands before it rolls (2026-12-09). The **Castle** (`fortress`, Castle Age, 1,400 + 300) shoots 7 tiles and trains **Longbowmen** (range 6, sight 8), who take the archery upgrades.
5. **The Wonder** (`src/core/Wonder.ts`; the Empire's ultimate, decision 5). In the Imperious Age: 4×4, 4,000 gold and 1,000 aether, 240 s of one Villein's work, one at a time, with **at most 4 builders** (decision 11). Laying it out and finishing it are announced to every side. A finished Wonder starts a countdown on every side's top bar: **5 minutes in a duel, 8 with more than two sides.** If it still stands at zero, its alliance wins. Razing it stops the clock. It can't be captured.
6. **No air** (decision 17): no Skyhawk, Ornithopter or Eyrie. The Siege Workshop makes Powder Sappers. The **Watch, Guard and Bombard Towers detect** what hides (decision 4).
7. **Houses feed 5** (decision 6), the Town Sentry 4 at every Age.
8. **Engineering:** stone walls, and Villeins repair half again as fast.

**Gathering** (the user, 2026-12-07: each people gathers as its homage does, and the peoples differ): **carry.** A Villein digs a load at a vein and walks it to the nearest Town Sentry or Mining Camp. The Mining Camp is a drop site put down beside a vein to shorten the walk (Age of Empires); it raises no gold itself and nothing stands on the vein. A vein takes four miners; the rest go to the next vein near home. The rule is `CARRY.crown` in `src/core/Carry.ts`. A Villein digs 11 gold a second and carries 40 (balance round 9 cut the dig from 13: the Empire earned the most of the six and won 58–60% on the neutral Vale).

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Lionguard | **The Empire of Ages** | |
| Worker | Serf | **Villein** | the villager |
| Seat and tiers | Marshal's Hall → Keep → Castle | **Town Sentry**: Dim/Feudal → Castle-Age → Imperious | the town centre and the Ages |
| Melee | Halberdier | **Militia → Man-at-Arms → Long Swordsman → Longer Swordsman** (by Age) | the infantry line |
| Ranged | Longbowman | **Archer**; **Longbowmen** at the Castle | |
| Cavalry | Knight → Paladin | **Scout Cavalry → Knight → Cavalierish → Paladin** | the cavalry line |
| Siege | Mangonel | **Trebuchet** | |
| Caster | Magus, Chapel Friar | **Monk** | |
| Supply | Farm | **House** (feeds five) | |
| Buildings | Fletchery · Smithy · Arcanum · Tinker's Workshop · Mine Works | **Archery Range · Blacksmith · Monastery · Siege Workshop · Mining Camp** | |
| Towers | Watchtower → Bow / Bombard Tower | **Watch Tower → Guard Tower / Bombard Tower** | |
| Champion | The Lion Knight | **Dame Isolde, the Maid of Wendmere** | the campaign heroine |
| Ultimate | Colossus of Saint Oswy | **The Wonder** | the wonder victory |

**Dropped:** Sun's Watch and Lanterns (the night is the Night Elms', decision 1); the Herald and the Chapel Friar (their code is gone too); the Magus and its spells; the air units (decision 17); the Colossus and the Wardstone (now the Supreme Council's); the Crown Well (decision 21). **Parked:** gates (a wall tile only its own side may path through needs a flow field per side).

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/LIONGUARD.md](../lore/LIONGUARD.md).

- **Essences and awakening:** a *grace* swallowed at a dawn **kindling**. The houses match their children's essences like marriages, hoping for a **wedding**: the royal line's Lion and Oath wed into **Throne**.
- **Ranks with a cost:** a Silver knight is "Ser" even if born a serf. Dame Isolde Varrow, the Lion Knight, is Gold rank and chose to forget her mother's face.
- **Gods with churches and chosen:** paladins are Aurel's chosen, held to every word; the Chapel of Light is a rich, sincere, political church. Saint Wenna keeps the night watch.
- **The coin of the awakened:** knights carry ley-crystal chips in a purse inside the mail, and the Chapel prices a healing in chips.
- **Dry humour in dark places:** clicked too often, a Villein says "My lord has a great many fingers."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **Age of Empires:** the Ages and their fanfare, the town centre that shelters its villagers, monks who convert and carry relics, the Trebuchet, the Castle and its unique archer, the Wonder.
- **Warcraft II's humans:** the tower line and the paladin upgrade.
- **Red Alert's commando** in Dame Isolde's Breaching Charge.

## Lore fit

They came from the west to claim the Vale for the Crown, and to seal its wells under the Chapel so no one can repeat the Sundering ([WORLD §7](../lore/WORLD.md#7-a-history-of-the-sundered-vale)). They also want the Vale's essences and its gold, because Wendmere is broke.

- **The army hates** the Gnash: crystal, fire and drinking the Chapel's wells for "the dead's warmth".
- **The Chapel hates** the Supreme Council more: they want the same wells, say they cut them in the first place, and call the Sworn Sun's wells "plumbing" ([lore/WELLWROUGHT.md](../lore/WELLWROUGHT.md)).
- **They despise** the Company of Zeroes, and hire them anyway.
- **They fear** the Rimeswarm, who have no use for the sun.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Villein | Builds, repairs half again as fast, mines gold and carries it to the Town Sentry or a Mining Camp, shelters in the Town Sentry. |
| `melee` | Militia line | The line: 72 hp, slower (1.3); steps up and renames with each Age. |
| `ranged` | Archer | Shared stats, +1 piercing for the Castle and Imperious Ages. From the Archery Range (Feudal). |
| `longbow` | Longbowman | From the Castle: range 6, sight 8, piercing 7. |
| `cavalry` | Scout Cavalry line | From the Feudal Age; slower (1.95). Paladins cast Sun's Mercy. |
| `siege` | Trebuchet | Range 11, minimum 3, unpacks in 4 s and packs up in 4. From the Barracks, with the Castle Age and a Blacksmith. |
| `caster` | Monk | Heals (no research), the Hymn of Turning, Shepherding (the Monastery's research). Lifts and carries relics. |
| `sapper` | Powder Sapper | From the Siege Workshop. |
| `lionknight` | Dame Isolde | The champion (below). |

**Buildings and defences.** Town Sentry (three tiers); House (`farm`); Mining Camp; Ley Well; Barracks; Archery Range (`mill`); Blacksmith (`smith`); Stables; Monastery (`arcane`, Castle Age); Siege Workshop (`workshop`); Chapel (holds the Paladin Order); Castle (`fortress`); the Wonder.
- **Watch Tower** (`tower`, Feudal) → **Guard Tower** / **Bombard Tower**: all three detect.
- **Stone Wall:** 90 hp, repaired fast.

## Champion: Dame Isolde, the Maid of Wendmere

From the Town Sentry once the Castle Age stands (900 + 100), one at a time. Mounted: 420 hp, armour 6, speed 2.1. Her blows cleave: foot soldiers within a tile of her target take two-fifths (`cleave`). **Breaching Charge** (60 aether, at a point within 3 tiles): powder against the nearest enemy building there, bursting for 400 after 3 s. No regeneration. The AI saves 900 gold for her and trains her again four minutes after she falls.

## Ultimate: the Wonder (Age of Empires)

Rule 5 above. It is the Empire's battlefield ultimate only in the sense that it ends the game: a public clock every side can see, which every other AI drops everything to raze (`ai.wonderRaze`, ai-design's).

## Homage: the Town Sentry's bell, and Monks with relics

Rules 2 and 3 above.

## Counters and weaknesses

- **Rush before the Feudal Age:** the Dim Age has only Militia and Villeins under a Sentry.
- **Cavalry on Monks and Trebuchets:** both are slow and soft.
- **The Wonder is public** and razeable while it rises; a finished one gives everyone at least five minutes.
- **Slow tech:** every Age costs a minute and a building or two.

## AI plan (`src/ai/LionAI.ts`)

- Researches the Feudal Age as soon as it can, ahead of any reserve; then the Castle and Imperious Ages with the shared tier-up.
- Rings the bell when three or more foes stand at the Sentry with fewer of its own soldiers there, and gives the all-clear when they've gone.
- Sends idle Monks for the nearest relic and walks carriers home; Monks heal, sing at the dearest foe within 9 tiles (walking into the hymn's 5), and shepherd. It keeps three Monks (one fetching relics, two to sing), saving their 900 gold unless the Imperious Age or the Wonder is being saved for. Before (2026-12-02), the army's spending left the Monastery idle most of a game, about one Monk stood at a time, and `hymn.turned` came from a single game in ten. Now hymns come in three or four games of the ten.
- Doesn't learn Gloom yet (2026-12-09): taken with the other research it tipped the AI gate's `imperious` games (the foes' soldiers idled past the target in two of four), so it waits for ai-design to fit it into the plan.
- Raises the Castle right after the Monastery and trains Longbowmen there.
- Once the Imperious Age stands, saves the Wonder's gold and aether, lays it near home and puts its four Villeins on it.
- A watchtower beside every works away from the hall.

**Usage counters** (the AI gate; floors per AI side-game):
- `ages.reached`, `ages.castle`, `ages.imperious`;
- `bell.rung`, `hymn.turned`, `relics.housed`, `longbows.trained`;
- `isolde.raised`;
- `wonder.laid` (floor 0.5), judged only in the `imperious` scenario: its Town Sentry is Imperious and it holds a purse at minute 6 (`late`), and it lays the Wonder in every game. In `empire`, the Imperious Age comes too late for one in most games, so the counter rested on a single game.

The Empire's late counters are judged in the `empire` scenario: ten 30-minute games, two against each other people. In `long`, both of the Empire's games end before minute 20, when the Council wins, so they judged nothing. The `empire` scenario showed the Empire stuck in the Castle Age. Its tech list opens with its two dearest buildings, the Monastery (1,000 gold) and the Castle (1,400 gold), and the soldiers spent every coin first, so the Blacksmith and Stables the Imperious Age needs came near minute 22, or never. The core now saves for a building the list has waited two minutes on (2026-12-02). In 12 probe games, Imperious went from 4 to 5 and the Wonder stayed at 2. The Empire reaches 30 minutes in two or more of the gate's ten.

## Look and sound

- **Palette:** cold steel-blue team colour, gold accent, grey stone. **Every unit wears the white surcoat with the team cross, collar to hem** (the people mark, [DISTINCTNESS.md](DISTINCTNESS.md)): the Villein's in undyed linen, the Monk's as a scapular over his brown habit, the cavalry's as a white caparison, the Trebuchet's as a mantlet.
- **Silhouettes:** upright and vertical. Polearms, kite shields, spires and crenellations; a bell on the Town Sentry.
- **Four Age looks** (the user's call, 2026-12-02; ART-BIBLE §5): every Empire building is drawn four ways, one per Age its side has reached: thatch (the Dim Age), timber and rubble stone (Feudal), dressed stone (Castle), white stone and gold (Imperious). A building changes look the moment its side ages up, sites and ruins included. The rules never need it: the view reads the side's Age from its researched set (`ageSteps` in `defs.ts`, plain sim state), and nothing is stored on the building.
- **Voice:** formal, loyal, clipped and weary ("By your will", "My lord?"). See [lore/STYLE.md](../lore/STYLE.md). Clicked too often, a Villein says: "My lord has a great many fingers."

## As built

Where it lives:
- **Mechanics:** `src/core/Lionguard.ts` (the Ages, the bell and the Sentry's arrows, Gloom, Isolde's cleave and charge, the Hymn); the Trebuchet's pack-up in `Unit.packingUp`, `src/core/Relics.ts`, `src/core/Wonder.ts`.
- **Hooks:** `Game` (the Wonder in `checkEnd`, the Ages, relics on the map); `Player` (`ageSteps`); `Autocast.knowsSpell` (the Monk's heal); `Sites` (only Monks lift relics on an Empire map). Command: `bell`.
- **AI:** `src/ai/LionAI.ts`.
- **Art:** what's still borrowed is in [ART-TODO.md](ART-TODO.md); a redrawn base per Age is not built.
- **Tests:** `tests/crown.test.ts`.

**Balance:** none until all six peoples are rebuilt (the user's call). The Lionguard-era log is in this file's git history before 2026-12-02.

**Not built yet:**
- a redrawn base for each Age.

## Open questions

- Should the AI plan for the Wonder earlier (an aether reserve from the Castle Age)? In unstaged games it lays one in about one game in ten.
