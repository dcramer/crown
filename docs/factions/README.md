# The six peoples

One design doc per people. Each file is the single owner of its people's design: identity, inspiration, lore fit, mechanics, roster, champion, ultimates, homages, counters, AI plan, look and sound. Numbers live in `src/core/defs.ts`; the files hold the intent. The game-wide direction (pillars, decisions, map twists, pace) stays in [DESIGN-v2.md](../DESIGN-v2.md), and the world in [docs/lore/](../lore/).

The user's decisions behind all six: every people is asymmetric, with no traditional superweapons ("asymmetry is required in our game"); at least six peoples; one or two ultimates each, each one parodying a different classic RTS; and the parody as a layer across the whole game.

| People | Id | One line | Plays as | File | Owner |
|---|---|---|---|---|---|
| The Empire of Ages | `crown` | Four Ages of a town that builds better than anyone, then a Wonder. | Boom and tech, then a Castle push | [lionguard.md](lionguard.md) | faction-homages session |
| The Brotherhood of the Gnash | `horn` | Crystal, a sidebar and a war mammoth, out of a yurt. | Harvest and brawl | [tuskborn.md](tuskborn.md) | Gnash session |
| The Night Elms | `wild` | The old wood walks after dark: hidden in the trees and the night, with halls that grow, heal and uproot. | Ambush and guerrilla | [thornwild.md](thornwild.md) | Night Elms session |
| The Supreme Council | `well` | Few, costly machines on a power grid, paid for as they rise. | Tech and an army that walks with its factory | [wellwrought.md](wellwrought.md) | faction-homages session |
| The Rimeswarm | `rime` | Larvae, cocoons and creep: a swarm that eats its own to grow. | Macro and swarm | [rimebound.md](rimebound.md) | faction-homages session |
| The Company of Zeroes | `coin` | Squads that stake the map and fight from cover. | Hold ground and bleed the foe | [free-companies.md](free-companies.md) | faction-homages session |

(The files keep their old names: `lionguard.md` is the Empire's, `wellwrought.md` the Council's, `rimebound.md` the Rimeswarm's.)

The lore session reviews all six for lore fit. Their art direction (palettes, silhouettes, buildings, team colour, and the order to draw them in) is [ART-BIBLE.md](ART-BIBLE.md), with style frames at `/?gallery=pixel&frames`. How each unit is told apart from its neighbours and from the other peoples (body, size tier, signature prop, the role rules) is [DISTINCTNESS.md](DISTINCTNESS.md).

## The redesign: one classic RTS per people (approved 2026-12-01)

The user: "ideally we'd have one race per game", "the core behavior of the faction should be recognizable", "each faction should play differently tho, an homage to its game", with names "a little more on the money vs just being medieval themed". Each people now plays as a homage to one classic RTS; it may parody other games inside itself, but its core is its game. The design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf (source `docs/design/six-homages.html`). Each file below opens with its people's redesign section; the rest of each file describes the game as it plays until that people is rebuilt.

| Id | Today | Becomes | Game | What a player of it recognises first | Build order |
|---|---|---|---|---|---|
| `rime` | The Rimebound | **The Rimeswarm** (built) | StarCraft | Larvae at a Maw; Drains morph into buildings; rime as creep; Overlorns for supply; burrow | 1 |
| `horn` | The Tuskborn | **The Brotherhood of the Gnash** | Command & Conquer | Bitterium crystal and Hogvesters; the Construction Yurt sidebar and its Yak; power; Tusla Coil | 2 |
| `wild` | The Thornwild | **The Night Elms** (built) | Warcraft III | Whisps on trees; ancients that uproot; Moonwells; Shademeld at night; Starfell | 3 |
| `well` | The Wellwrought | **The Supreme Council** (built) | Supreme Commander | The Councillor on the field; assist and build beams; spend as you earn (Mass, Energy); shields; the Galvanic Colossus | 4 (with `crown`) |
| `crown` | The Lionguard | **The Empire of Ages** (built) | Age of Empires | Four Ages; the Town Sentry and its bell; Monks and relics; Trebuchets; the Wonder | 4 (with `well`) |
| `coin` | The Free Companies | **The Company of Zeroes** | Company of Heroes | Squads; stakes linked home; cover and suppression; Retreat; Contracts and call-ins | 5 |

The user's calls on it (2026-12-01): the Gnash alone build from a sidebar (an exception to "workers keep building"); the six names stand; the Wonder is the Empire's own win (the shared Crown Well it replaced is cut, decision 21); Starfell is the Night Elms' ultimate. **Names are sound-alikes only:** a coined name from another game (Drone, Huntress, Pioneer, Druid of the Talon) is out; generic words and history (Monk, Trebuchet, Paladin) are fine.

What moves between peoples: the night goes to the Night Elms (Nightsight, Lanterns and Sun's Watch drop); the Colossus and the Wardstone go from `crown` to `well` in one change; groves, Old Rowan and the Herald drop, and so does the Drawer (cut, decision 21). The matrix and the tables below describe the game as built (2026-12-02).

## The matrix

Each people owns one thing its homage is known for, and a weakness you can see coming.

| | Empire of Ages | Gnash | Night Elms | Supreme Council | Rimeswarm | Company of Zeroes |
|---|---|---|---|---|---|---|
| **Owns** | The Ages and the Wonder | Power and crystal | The night and the woods | Ley storms and the flow | Rime (creep) | Stakes and cover |
| **Base** | Stone; Town Sentry with a bell; walls, Watch, Guard and Bombard Towers | Bought from the Construction Yurt's sidebar and put down; needs power | Planted, grows and heals; ancients uproot and walk | Must sit on the grid; wrought never heal on their own | Drains become buildings; stands only on rime | Packs into wagons and moves |
| **Economy** | Villeins crew mining camps; relics in the Monastery; Houses | Hogvesters harvest Bitterium to the Refinery | Whisps draw aether from trees; Moonwells; no villages | Spend as you earn: Mass Exactors (Mark II), Cisterns, Fabricate | Larvae at Maws; Drains spent on buildings; Overlorns for supply | Stakes on veins and ley stones that pay while they link home |
| **Gathering** (2026-12-07) | Carry: Villeins walk loads to the Town Sentry or a Mining Camp put beside the vein | Carry: Hogvesters haul crystal to the Refinery | Stay: Whisps work the Entangled Vein from inside | Stay: Mass Exactors pump their veins, no crew | Carry: Drains stream loads to the nearest Maw | Stay: stakes pay while linked, nobody gathers |
| **Army** | Per-Age soldiers, Monks, Trebuchets, Longbowmen; no air | Many and cheap; Tusla Coils and an Obelisk at home | Quick, hidden in trees and, at night, anywhere they stand still | Very few, very tough; built at factories or by a walking Fat Golem | Rimelings in pairs, morphs, burrow; regenerate, faster on rime | Squads bought back man by man; chevrons; suppression |
| **Champion** | Dame Isolde | The Prophet Ruk | The Green Warden | Supreme Councillor Ashlar | Hild, Queen of Shards | Captain Nell Fourteen-Shares |
| **Ultimate** | The Wonder (a win by holding it) | Mammoth Tusker | The Priestess of the Gloam's Starfell | Galvanic Colossus | The Overmaw's Hand | The Contract's call-in |
| **Weak to** | An early rush, before the Ages | Losing the Yurt and the Yak, or the power | Detection, open ground, a fight by day | Cutting the grid; raids on Exactors | Ley storms; burning the rime's sources | A real fight at a bad time; a cut chain |

## Supply

One table for every people (decision 6). The cap is 200.

| People | From | Each |
|---|---|---|
| Empire of Ages | Town Sentry (every Age); House | 4; 5 |
| Gnash | Construction Yurt; Power Drum | 4; 4 |
| Night Elms | Tree of Strife (every tier); Moonwell | 4; 6 |
| Supreme Council | Wellhouse (every Mark); Cistern | 6; 8 |
| Rimeswarm | Maw (every tier); Overlorn (a unit) | 6; 8 |
| Company of Zeroes | HQ Camp; Cook Tent | 4; 6 |
| Anyone | A held village | 6 |

A Rimeling pair costs both its supplies and can't hatch over the cap. A Company call-in may go over the cap on purpose.

## Ultimates and homages at a glance

Each people has one champion and one ultimate (decision 5). Details are in each people's file.

| People | Champion | Ultimate (borrowed from) | Homage (borrowed from) |
|---|---|---|---|
| Empire of Ages | Dame Isolde | The Wonder (Age of Empires) | The Town Sentry's bell; Monks and relics (Age of Empires) |
| Gnash | The Prophet Ruk | Mammoth Tusker (Command & Conquer's Mammoth Tank) | The sidebar and the Yak (Command & Conquer) |
| Night Elms | The Green Warden | The Priestess's Starfell (Warcraft III's Priestess of the Moon) | Eat a Tree and Uproot (Warcraft III ancients) |
| Supreme Council | Supreme Councillor Ashlar (Total Annihilation's Commander) | Galvanic Colossus (Supreme Commander) | The Fat Golem, a walking factory (Supreme Commander) |
| Rimeswarm | Hild, Queen of Shards | The Overmaw's Hand (Age of Mythology) | The Speaker's Slap (Dungeon Keeper) |
| Company of Zeroes | Captain Nell (Warcraft III hero) | The Contract's call-in, e.g. the Second Bridge Company (Company of Heroes) | Squads (Dawn of War, Kohan) |

**The rule on parody** (the user: Crown is openly an RTS parody, as slag is a platformer parody): parody openly, in mechanics *and* text, by trope and spoof: never another game's names, quotes, characters, art, music or maps. Never explain the joke; fair first. The only game named in the game is Warcraft II, once, in the About credits. Rules and the full sheet: [docs/PARODY.md](../PARODY.md). The "borrowed from" columns name sources for us, never for the UI.

## Decisions (2026-12-02)

The user approved the design-questions page as recommended (https://claude.ai/artifact/LdGJqhB7p59P55n4nPJ6AM). Each decision went to the session that owns the code; "built" marks the ones in the game.

**Across every people**
1. **The night** belongs to the Night Elms alone. The Gnash own power and crystal: no night bias in their AI, no night text.
2. **Captured villages and ruins** are neutral holdings that pay tribute. They never trigger a people's own rules: no rime, no grid, no sidebar reach, no Company link node.
3. **Neutrals** (lair monsters, wargs, villages, relics, crates, the Pedlar) have their own faction, and no people's rules apply to them.
4. **Detection:** only named detectors detect: the Oversneer, the Night Owl, the Empire's Watch, Guard and Bombard Towers, and their counterparts. A defence without power doesn't detect.
5. **One champion and one ultimate** for every people (the table above). Elms: the Warden; the Priestess's Starfell. Empire: Dame Isolde; the Wonder.
6. **Supply** is written down once (the table above). A House feeds 5. Call-ins may go over the cap; Rimeling pairs may not (built).
7. **Gifts** spawn the people's own version: a Company squad, or a Rimeling pair counted as one pick.

**Maps**
8. **Stake chains:** a mirrored stake-able site per hall on the Vale first, then the other maps. The Company stays out of neutral balancing until the Vale passes.
9. **One rule for the crystal:** Bitterium fields regrow slowly and can be stripped. Only Hogvesters harvest them, and other peoples can burn them. Wild Bitterium becomes neutral fields the Gnash may claim.
10. **Map features** name a way in for each people, or say "not for them", before they're built.

**Per people**
11. **The Wonder** (built): at most 4 builders; a 5-minute hold in a duel, 8 with more than two sides; it can't be captured. The AI raids one that's still rising.
12. **Relics** (built): on maps with an Empire side, only Monks lift them.
13. **The Gnash can lose their base for good,** as in C&C. The AI guards its Yurt and keeps a spare Yak; the codex says so.
14. **Gnash details:** the Tusla Coil costs power only; a power table; sidebar reach only from their own buildings; the Stealth Boar at the Boar Pens; Ruk returns at the Temple; Hogvesters and Yaks can't hold villages; no healer and no anti-air tower, by design.
15. **Rimeswarm details** (built): regeneration 0.5 anywhere and 2 on rime; only Maws, Colonies and Tumours spread rime; a Lurcher is revealed for 2 s after it strikes and counts as ranged for upgrades; the Hydrolisk has its own long-range, fragile stats; the AI builds Mutelisks against air; Tumours bud on their own. Hiding them waits on decision 4.
16. **Council details** (built): losing Ashlar doesn't lose the game; the Ward Generator needs power; no Colossus healing aura; repairs and mending pay as they go; a storm pays ×3; the Fat Golem is a mobile factory. The maps session enforces 3 or more ley stones in reach.
17. **Empire details** (built): no air (no Skyhawk, Ornithopter or Eyrie), and the Watch Tower detects (with decision 4); Monks heal without research; Scout Cavalry from the Feudal Age; a converted worker joins the converter's people.
18. **Night Elms details:** ruins but not villages; casting breaks Shademeld for 3 s; Starfell hits units only and ignores armour, on its card; Moonwells mend ancients too; Rotbloom and the Rot Garden go; the Hippogriff becomes their anti-air flyer.
19. **Company details:** squads of up to 5; a real pin (prone, no fire); one veterancy ladder (chevrons, shares folded in); cover for all Company infantry; a barrage credits its kills and spares villages and bridges; a packed HQ isn't a link node; the brood only from the Lairbreaker Contract.

**Housekeeping**
20. **The AI must use everything:** a usage counter with a floor above 0 for every champion, ultimate and signature mechanic, before balancing.
21. **Parked items:** the Crown Well and the Drawer are cut. Gates stay parked. The faster-movement branches wait for the first balancing round. The Pedlar stays as built.
22. **Docs and dead code:** the faction docs, this README, the AI notes and the art checklist match what's built; the audit's leftover code goes.

## How a people is built

The Night Elms' pattern (built first, as the Thornwild):
- shared unit and building keys, with overrides in `FACTION_UNITS`/`FACTION_BUILDINGS` (`src/core/defs.ts`);
- new keys only for what's truly new;
- the people's mechanics in one module (`src/core/<People>.ts`), with surgical hooks in `Game.ts`, `Unit.ts` and `Building.ts`;
- an AI plan file beside `src/ai/WildAI.ts`;
- its own sprite files.

The rules that matter most:
- **Per-side vision:** anything that hides or reveals goes through the sim's per-side vision, never view-only code.
- **Determinism:** add a determinism case for each new rule. Draw `srand()` only in sim code, never on a frame path.
- **Balance:** 24-game balance runs (`tools/balance.mjs`) against every other people.

**Shared pieces** land once, in small shared helpers rather than a faction module. The session that first needs one writes it and notes its home here:
- a "seen by all" announcement (the Colossus, the Mouth's Hand, the call-in): **`src/core/announce.ts`** (`announceToAll(g, text, x, z)` for a plain line; `announce(g, { x, z, text, textFor?, reveal?, r? })` for per-side words and a per-side reveal kept in `Sites.sights`);
- a fire tag on damage (the Great Tusker, the Night Elms' uprooted ancients): `src/core/fire.ts`. Wrap damage that burns in `burning(() => ...)`; read `isFire()` inside a damage hook. Ashby's Fire and drake breath are tagged;
- items on a unit (Nell): **`src/core/items.ts`** (`g.items`: `give`, `has`, `of`, `keep`/`collect` for a strongroom; a carrier's items drop where it falls and the first unit over one takes it).

**Build order:**
1. Plumbing: the three new ids in every `Record<Faction, …>` table, the menu, and the shared AI as fallback.
2. The Free Companies, the Wellwrought and the Rimebound, each by its own builder.
3. The Lionguard and the Tuskborn in four stages, by the asymmetry session:
   1. rosters and stats, Sun's Watch, Lanterns, Nightsight, blood given back;
   2. Wardstone, Storm Totem, walls and Palisades;
   3. the Lion Knight, the Old Tusk, the Colossus and the Great Tusker;
   4. necromancy and the Herald.
4. Then the Night Elms' ultimate (built as Starfell; Old Rowan was dropped in the redesign).

## Template for a people's file

```
# The <People> (`id`)
Owner, status.
> One line.
Play style.

## Inspiration
### Lore: from docs/lore/ and the He Who Fights with Monsters ideas it recasts (WORLD §10)
### Systems: the RTS games and tropes it parodies, in mechanics and text (PARODY.md)

## Lore fit (where it sits in WORLD.md's history, what it wants, who it hates)
## Core mechanics (economy; night, magic and map twists)
## Roster (with roles); buildings and defences
## Champion; ultimates; homages
## Counters and weaknesses
## AI plan
## Look and sound (palette, silhouettes, voice)
## Open questions
```
