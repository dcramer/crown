# The six peoples

One design doc per people. Each file is the single owner of its people's design: identity, inspiration, lore fit, mechanics, roster, champion, ultimates, homages, counters, AI plan, look and sound. Numbers live in `src/core/defs.ts`; the files hold the intent. The game-wide direction (pillars, decisions, map twists, pace) stays in [DESIGN-v2.md](../DESIGN-v2.md), and the world in [docs/lore/](../lore/).

The user's decisions behind all six: every people is asymmetric, with no traditional superweapons ("asymmetry is required in our game"); at least six peoples; one or two ultimates each, each one parodying a different classic RTS; and the parody as a layer across the whole game.

| People | Id | One line | Plays as | File | Owner |
|---|---|---|---|---|---|
| The Lionguard | `crown` | A wall of steel that wins by day and builds better than anyone. | Turtle, then a day push | [lionguard.md](lionguard.md) | asymmetry session |
| The Tuskborn | `horn` | A landslide with a drum in it, out of the dark. | Swarm and brawl | [tuskborn.md](tuskborn.md) | asymmetry session |
| The Night Elms | `wild` | The old wood walks after dark: hidden in the trees and the night, with halls that grow, heal and uproot. | Ambush and guerrilla | [thornwild.md](thornwild.md) | asymmetry session (until taken) |
| The Wellwrought | `well` | Few, costly stone machines on a ley power grid. | Tech and magic | [wellwrought.md](wellwrought.md) | Wellwrought builder |
| The Rimebound | `rime` | They freeze the map, bleed you slowly, and eat the magic you spend. | Attrition and area denial | [rimebound.md](rimebound.md) | Rimebound builder |
| The Free Companies | `coin` | Sellswords paid by the head: fast, greedy, and gone before you arrive. | Mobile raiders | [free-companies.md](free-companies.md) | Free Companies builder |

The lore session reviews all six for lore fit. Their art direction (palettes, silhouettes, buildings, team colour, and the order to draw them in) is [ART-BIBLE.md](ART-BIBLE.md), with style frames at `/?gallery=pixel&frames`.

## The redesign: one classic RTS per people (approved 2026-12-01)

The user: "ideally we'd have one race per game", "the core behavior of the faction should be recognizable", "each faction should play differently tho, an homage to its game", with names "a little more on the money vs just being medieval themed". Each people now plays as a homage to one classic RTS; it may parody other games inside itself, but its core is its game. The design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf (source `docs/design/six-homages.html`). Each file below opens with its people's redesign section; the rest of each file describes the game as it plays until that people is rebuilt.

| Id | Today | Becomes | Game | What a player of it recognises first | Build order |
|---|---|---|---|---|---|
| `rime` | The Rimebound | **The Rimeswarm** | StarCraft | Larvae at a Maw; Drains morph into buildings; rime as creep; Overlorns for supply; burrow | 1 (**built** 2026-12-01) |
| `horn` | The Tuskborn | **The Brotherhood of the Gnash** | Command & Conquer | Bitterium crystal and Hogvesters; the Construction Yurt sidebar and its Yak; power; Tusla Coil | 2 |
| `wild` | The Thornwild | **The Night Elms** (built) | Warcraft III | Whisps on trees; ancients that uproot; Moonwells; Shademeld at night; Starfell | 3 |
| `well` | The Wellwrought | **The Supreme Council** (stage 1 built) | Supreme Commander | The Councillor on the field; assist and build beams; spend as you earn (Mass, Energy); shields; the Galvanic Colossus | 4 (with `crown`) |
| `crown` | The Lionguard | **The Empire of Ages** (stage 1 built) | Age of Empires | Four Ages; the Town Sentry and its bell; Monks and relics; Trebuchets; the Wonder | 4 (with `well`) |
| `coin` | The Free Companies | **The Company of Zeroes** | Company of Heroes | Squads; stakes linked home; cover and suppression; Retreat; Contracts and call-ins | 5 |

The user's calls on it (2026-12-01): the Gnash alone build from a sidebar (an exception to "workers keep building"); the six names stand; the Wonder is the Empire's own win and the shared Crown Well stays parked; Starfell is the Night Elms' ultimate. **Names are sound-alikes only:** a coined name from another game (Drone, Huntress, Pioneer, Druid of the Talon) is out; generic words and history (Monk, Trebuchet, Paladin) are fine.

What moves between peoples: the night goes to the Night Elms (Nightsight, Lanterns and Sun's Watch drop); the Colossus and the Wardstone go from `crown` to `well` in one change; the Drawer, groves, Old Rowan and the Herald drop. The matrix and "Ultimates and homages" tables below are today's game until each people lands (the Night Elms have).

## The matrix

The first three split the clock and the map: the day, the night, and the woods (and, for the Night Elms, the night too). The three new peoples each own something else the map already has.

| | Lionguard | Tuskborn | Night Elms | Wellwrought | Rimebound | Free Companies |
|---|---|---|---|---|---|---|
| **Owns** | The day | The night | The night and the woods | Ley storms | Spent magic (the Thinning) | Lairs, bounties, loot |
| **Base** | Stone; the best towers | Timber; cheap palisades | Planted, grows and heals; its ancients uproot and walk | Must sit on a power grid | Must sit on rime it spreads | Packs into wagons and moves |
| **Economy twist** | (shared) | (shared) | Whisps draw aether from trees; Moonwells (six supply, mend their own); no villages | Aether-heavy; supply from wells, no farms | No ley wells; aether from every spell cast and every death on rime | Gold for every kill; weaker mines and tax |
| **Army** | Few, armoured | Many, cheap, self-healing | Quick, hidden in trees and, at night, anywhere they stand still | Very few, very tough, never self-heal | Slow, chill on hit, regenerate on rime | Fast, fragile, rank up with kills |
| **Magic** | Learned (magi) | Given (blood, the dead) | Grown (roots) | Engineered (wards, siphons) | Taken (warmth, the open sky) | Bought (gold for healing, writs) |
| **Champion** | Lion Knight | Old Tusk | Green Warden; Priestess of the Gloam | Councillor Ashlar | Hild Who Gave the Sun | Captain Nell Fourteen-Shares |
| **Signature** | Wardstone, Herald | Storm Totem, Borrowed Dead | Ancient Prosecutor, Woken Oak | Cistern Golem, Ley Lance | Wearer, Rime Spire | Outrider, Lairbreaker |
| **Weak to** | Night raids | Daylight, Wardstones | Detection, open ground, a fight by day, fire on a walking ancient | Cutting the grid | Ley storms | A real fight at a bad time |

## Ultimates and homages at a glance

Each ultimate borrows the signature trick of a different classic RTS, and has a counter you can see coming. Details are in each people's file.

| People | Ultimate (borrowed from) | Homage (borrowed from) |
|---|---|---|
| Lionguard | Colossus of Saint Oswy (Supreme Commander); the Lion Knight (Red Alert) | Chapel Friar (Age of Empires monk) |
| Tuskborn | Great Tusker (Command & Conquer Mammoth Tank) | The Rout (Total War morale) |
| Night Elms | The Priestess of the Gloam's Starfell (Warcraft III Priestess of the Moon) | Eat a Tree and Uproot (Warcraft III ancients) |
| Wellwrought | Councillor Ashlar, the Commander (Total Annihilation) | The Drawer (Command & Conquer harvester) |
| Rimebound | The Mouth's Hand (Age of Mythology) | The Speaker's Slap (Dungeon Keeper) |
| Free Companies | Captain Nell (Warcraft III hero); the Second Bridge Company (Company of Heroes) | Squads (Dawn of War, Kohan) |

**The rule on parody** (the user: Crown is openly an RTS parody, as slag is a platformer parody): parody openly, in mechanics *and* text, by trope and spoof: never another game's names, quotes, characters, art, music or maps. Never explain the joke; fair first. The only game named in the game is Warcraft II, once, in the About credits. Rules and the full sheet: [docs/PARODY.md](../PARODY.md). The "borrowed from" columns name sources for us, never for the UI.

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
