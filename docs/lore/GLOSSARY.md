# Crown glossary

The words the game uses: in the UI, in tooltips, in notifications and in voice lines. For the
lore behind each term see [WORLD.md](WORLD.md); for how to write with them see
[STYLE.md](STYLE.md).

**How to read this file.** Each term has a status:

- **Keep**: the current in-game word is right. Use it everywhere, and don't invent synonyms.
- **Rename**: the current word is wrong or legacy. The table gives the new word and where the old
  one appears. The renames have been applied to the game (see [NAMES.md](NAMES.md) for every name).
- **Lore**: a world word for flavour text, the manual, names and future features. Don't put it on a
  button or a resource counter.

The game is the source of truth for mechanics: if a rule here disagrees with the code, fix this
file.

---

## 1. Resources

| Internal id | Shown today | Status | Use | Notes |
|---|---|---|---|---|
| `gold` | Gold | **Keep** | **gold** | Comes from mine works, hall tax and village tribute. Lore: the leftover of the world's firing-heat, cooked out of the rock; veins never die, only run thin. |
| `oil` (the `Cost.oil` field, `Player.oil`) | Aether (HUD), but "oil" in `costString()` | **Keep "aether"; rename the leaks** | **aether** | Raw magic, the world's leftover firing-heat. `costString()` in `src/core/defs.ts` still prints `"N oil"`; it should print `"N aether"`. Never show "oil" to a player. |
| `lumber` | Lumber (manual, worker command, `costString`) | **Rename (retire)** | *(nothing)* | Lumber is retired. Remove it from the manual ("chop trees"), the worker's "Harvest Lumber / Mine Gold" button and `costString`. |
| `food` (`foodUsed` / `foodCap`) | Supply (HUD tooltip), food (notifications, manual, Thornwild "Plant more" notice) | **Rename to one word** | **supply** | Farms and sworn villages add supply; each soldier uses one. "Not enough food" → "Not enough supply". |
| `mana` (caster pool) | Mana (info panel, spell tooltips, "Not enough mana") | **Rename** | **aether** | A caster's store is the same substance as the treasury's. Info panel: "Aether 120 / 255". Spell cost: "(100 aether)". The failure reason becomes **"Too drained"** so it can't be mistaken for the treasury's "Not enough aether". Lore: a caster who runs out is *drained*. |

## 2. The map and its sites

| Internal id | Shown today | Status | Use | Notes |
|---|---|---|---|---|
| *(map)* | The Sundered Vale | **Keep** | **the Sundered Vale**, or **the Vale** | Capitalise "Vale" whenever it means this place ("the whole Vale is revealed"). |
| *(river)* | — | **Lore** | **the Sunder** | The river in the Vale's crack. Usable in campaign text and future notifications ("Enemy crossing the Sunder"). |
| `goldmine` | Gold Vein | **Keep** | **gold vein** | Its tooltip ("Workers carry gold from here to your hall") is stale. Use: "A gold vein. Build Mine Works on it." |
| `mineworks` | Mine Works / Bitter Blossom (the Gnash) / Rootdelve (Thornwild) | **Keep** | **mine works** (plural form, like "ironworks") / **Bitter Blossom** / **rootdelve** | Staffed by workers (a blossom isn't: it pours its vein out as Bitterium). A worked-out vein "runs thin". |
| **Bitterium** | The Gnash's green crystal, grown from a gold vein by a Bitter Blossom | **New** | **Bitterium** (no article: "Bitterium on the road") | Hauled by Hogvesters to the Bitterium Refinery; hurts infantry who stand in it. |
| `leystone` | Ley Stones | **Keep** | **ley stones** | Wellwright standing stones where aether pools. Build a well on them. |
| `leywell` | Ley Well / Spirit Stones (Tuskborn) / Moonwell (Thornwild) | **Keep Ley Well and Moonwell; rename Spirit Stones** | **Ley Well** / **Spirit Well** / **Moonwell** | "Spirit Stones" sits on top of "Ley Stones" and reads as the same thing. "Spirit Well" keeps the Tuskborn flavour (their dead are warmed by it) and says what it is. |
| *(ley lines)* | — | **Lore** | **the ley** | The cracks aether rises through. "Ley" is always lower case except at the start of a sentence. |
| `village` | Village | **Keep** | **village** | A village **swears fealty** when claimed and **pays tribute**. When it changes hands, it now **pays the enemy**. |
| `wagon` | Tribute Wagon / Tribute Cart | **Keep** | **tribute wagon** / **tribute cart** | |
| `bridge` | Bridge | **Keep** | **bridge** | Bridges **burn** and are **rebuilt**. Lore: timber decks on Wellwright piers that never burn. |
| `crate` | Treasure Chest (every people) | **Rename** | **Strongbox** | A cache left in the wilds by dead lairbreakers or lost tribute. "Treasure chest" is a toy word; "strongbox" sounds like someone died guarding it. |
| `grove` | Grove (Thornwild) | **Keep** | **grove** | Planted beside a vein or ley stones, anyone's. Pays a little, needs no crew, can't be captured. |
| `thicket` | Thicket | **Keep** | **thicket** | A druid's wall of thorns, gone in half a minute. |
| `relic` | Relic | **Keep** | **relic** | An object steeped in a lair's pooled aether. Claiming one is "claiming a relic". |
| `lair` | Monster Lair | **Keep** | **monster lair** / **lair** | A pool gone sour, with a brood around it. Razing one "breaks" it. |
| *(watchtower, mercenary camp, ruin)* | — *(DESIGN.md §4)* | **Lore, for later** | **watch post**, **lairbreakers' camp**, **Wellwright ruin** | Suggested names if these neutral sites are built. |

## 3. Hazards, time and events

| Game thing | Shown today | Status | Use | Notes |
|---|---|---|---|---|
| Ley storm (`Game.storm`) | "A ley storm gathers…", "The ley storm breaks", "The storm passes"; clock tag "Storm" | **Keep, complete the text** | **ley storm**: it **gathers**, **breaks**, **passes** | The notices say wells pay double and spells cost half, but not that **towers shoot wild** (tower cooldown ×1.6 in `Building.ts`). Add it. See STYLE rewrites. |
| Night (`Game.phase`) | "Night falls: sight is short until dawn", "Dawn breaks"; clock tags Dusk / Night / Dawn | **Keep** | **day**, **dusk**, **night**, **dawn** | Sight falls to 60% at full night; buildings keep theirs. |
| Hill troll (`troll`) | Hill Troll | **Keep** | **hill troll** | Stoneborn, Bronze rank. **They don't mend**: "heals nothing" is canon. |
| Warg (`warg`) | Warg | **Keep** | **warg** | A quickened wolf, Iron rank. Runs with trolls. |
| Monster pack guarding a site | — | **Lore** | **guards** / **the brood** | "A guarded village can't swear fealty." |
| *(spill)* | — | **Lore, for later** | **spill** | Monsters pouring out of an overflowing pool. Candidate for a future map event: "A pool spills: monsters pour from the [place]". |
| *(the Swell)* | — | **Lore** | **the Swell** | Why the Vale's pools are filling now. Campaign and menu text. |
| Relic boons (`Game.ts` pickup) | dragon's hoard, war banner, healing spring, trolls bend the knee | **Rename two** | **drake's hoard**, **war banner**, **mending stone**, **the brood bends the knee** | Dragons aren't in the world (drakes are). A "spring" isn't an object you pick up. |

## 4. Magic, essences and ranks

These are **lore** words today: nothing in the UI uses them yet. They are the vocabulary for any
future veterancy, hero or upgrade system, and for tooltips that want flavour.

| Term | Meaning | Where to use |
|---|---|---|
| **aether** | Raw magic; the world's leftover firing-heat. | Resource, caster pool, flavour. |
| **essence** | A stone of set aether with an aspect (Lion, Frost, Tusk…). Swallowed, cut in or planted to awaken. | Hero backstories, relic text, a future essence pickup. Peoples' own words: Lionguard *grace*, Tuskborn *tooth*, Thornwild *seed*. |
| **awaken / awakened** | Take an essence and become able to hold and spend aether. | Lore, unit descriptions ("an awakened knight"). |
| **unlit** | Not awakened. Most people. | Lore and descriptions of levy troops. |
| **drained** | A caster with no aether left. | The "can't cast" reason: "Too drained". |
| **burn** | To draw and spend aether; how bearers grow in rank. | Lore, and a future veterancy system ("burned enough to rank up"). |
| **Iron, Bronze, Silver, Gold, Diamond** | The five ranks, lowest to highest. Used for people *and* monsters. | A future veterancy system (a unit that survives enough fights goes Iron → Bronze), monster tooltips ("Bronze-rank"), hero titles. Never "level", never "tier". |
| **twice-woken**, **thrice-woken** | Bearers of two or three essences. | Hero lore only. |
| **learned / given / grown magic** | Lionguard magi / god-given (paladins, hexers' rites) / Thornwild druids. | Manual and descriptions. |
| **quicken** | What sour aether does to beasts and stone: makes monsters. | Monster descriptions. |
| **wed / wedding** | Two essences in one bearer setting a third aspect by themselves (Lion and Oath wed into Throne). | Hero lore, future champion upgrades. |
| **heartstone** | The knot of set aether a dead monster leaves where its heart was; proof of a kill, burned for rank. | Bounty notices ("A heartstone: 60 gold"), monster tooltips. |
| **pennyweight** | A tiny, weak essence from a lair-runt. | Free Companies text. |
| **chip**, **slab** | Ley crystal as the coin of the awakened: a fingernail's worth; a hundred in a brick. | Flavour and prices for magic. |
| **fold** | A lair (or a forest, like the Hush) bigger inside than out. | Lair tooltips; a future fold map feature. |
| **rime**, **chill**, **frozen** | Rimeswarm: the frost crust their buildings spread; the slow their blows stack; the hold at three stacks on rime. | Rimeswarm tooltips and notices. |
| **the Thinning** | The sky-skin wearing thin as magic is spent; the Rimeswarm feed on it. | Rimeswarm economy text. |
| **powered**, **the grid**, **conduit** | Wellwrought: a building near a live node works; one cut off goes dark. | Wellwrought tooltips ("Unpowered: build a Conduit within 6 tiles"). |
| **bounty**, **shares** | Free Companies: gold paid per kill; their rank by kills (Iron, Bronze, Silver). | Free Companies tooltips. |

Each people's names for the ranks are in their own file (Tuskborn: pale, blooded, redhand,
bloodsworn, old tusk, drumheart; Thornwild: unrooted, sapling, greenwood, oakheart, old growth,
heartwood; Wellwrought: rubble, coursed, dressed, keyed, capstone, crowned; Rimeswarm: warm,
frosted, rimed, hollowed, sunless, the Mouth's own; Free Companies: day-hire, half-share, full
share, double share, captain's share, the whole ledger). Use the common names in UI and the
people's own in their voice lines.

## 4a. Armour and damage (the counter web)

**Keep** terms, shown in tooltips and the codex. Capitalised as class names; the rules are in
[../COUNTERS.md](../COUNTERS.md).

| Term | Means |
|---|---|
| **Light**, **Mail**, **Plate**, **Fortified** | What a unit wears: cloth or nothing; the line's rings; heavy horse, champions and the big Unfired; every building and wall. Write "Mail armour", not "medium" or "heavy". |
| **Blade**, **Pierce**, **Siege**, **Ley** | What a weapon does: swords, tusks and teeth; arrows and spears; boulders, cannon and powder; aether loosed as a weapon. "Ley" stays capitalised here as a class name. Never "magic damage" or "normal". |

## 5. Gods and powers

All **lore**. Use them in voice lines, descriptions and the manual's flavour; never as a
mechanic's name unless a building or spell is already named for them.

| Name | Who | In game |
|---|---|---|
| **Aurel, the Sworn Sun** | Lionguard god of light and oaths. | Chapel of Light, Sun's Mercy, Paladin Order. |
| **Saint Wenna of the Wick** | Lionguard saint of lanterns and night watches. | Lanterns *(planned)*. |
| **Ghura, the Red Mother** | Tuskborn mother-god of blood and kin. | Altar of Blood, Blood Oath, Bloodrage. |
| **Kesk, the Lender** | God of death and debts; patron of hexers. | Kesk's Loan (necromancy: the Borrowed Dead), Kesk's Flies. |
| **Orm, the Tally** | God of coin, mines and contracts. His priests are **tallymen**. | Gold, tribute. |
| **Thurl, the Warden of the Sky** | Storm god who fights the Cold. | Ley storms. |
| **The Gloaming Hart** | The Thornwild's not-a-god of dusk and dawn. | Twilight bonus, Standing Stones. |
| **The Kilnwrights** | The world's makers, long gone. | Menu and campaign text only. Keep them offstage. |
| **The Wellwrights** | The vanished people who raised the ley stones and caused the Sundering. | Ruins, ley stones, bridge piers. |
| **The Cold**, **the Unfired**, **Mouths** | What's outside the world; what lives there; the great ones. | Ley storm flavour; a future outer-threat event or campaign. |

## 6. Peoples, titles and forms of address

| Term | Status | Use |
|---|---|---|
| **the Lionguard** (`crown`) | **Keep** | The people and army of the kingdom of **Wendmere**. Adjective: Lionguard ("a Lionguard knight"). |
| **the Tuskborn** (`horn`) | **Keep** (lore) / **the Brotherhood of the Gnash** (in play) | The tusked clans of **the Gnash**, behind the Prophet Ruk as one Brotherhood. Singular "a Tuskborn"; short "the Gnash". Never "orc". |
| **the Thornwild** (`wild`) | **Keep** | The forest covenant of **the Hush**. Never "elf". |
| **the Wellwrought** (`well`) | **Planned** | The Wellwrights' constructs (**wrought**) and the few Wellwrights who refused to drink the Crown (**the Undrunk**). Never "golems" as a people; the Cistern Golem is one machine. |
| **the Rimeswarm** (`rime`) | Built | The clan of **the White Stair**, above the Gnash's Cold Stair, who gave their warmth to a Mouth (**the Overmaw**) and are hatched again from its **Maws** as **larvae**. Called the Rimebound until 2026-12-01. Never "undead", "ice elves" or "zerg". |
| **the Free Companies** (`coin`) | **Planned** | Lairbreaker companies under Orm's charter. Singular "a company"; a soldier is "a companyman" or "a sellsword". |
| The player (Wellwrought / Rimeswarm / Free Companies) | **Planned** | **Keeper** / **the Speaker** / **Paymaster** ("boss"). |
| The player (Lionguard) | **Lore** | **Marshal**, addressed as "my lord". |
| The player (Tuskborn) | **Lore** | **Warlord**, addressed as "warlord" or "chief". |
| The player (Thornwild) | **Lore** | **Warden**, as the game's voice lines have it ("Yes, Warden?"). Not the same as the Green Warden, the hero. |
| Heroes | **Lore** | **the Green Warden** (Thornwild, in game), **the Lion Knight** (Lionguard, planned), **the Prophet Ruk** (the Gnash, in game; once the Old Tusk). The Green Warden's UNIT_DESC opens with "Hero.": fine as a class label there, but prefer "champion" in running text. Call the class "champion" in UI text, not "hero". |
| **lairbreaker** | **Lore** | Sellswords who clear lairs. Future neutral units. |
| **villagers**, **sworn villages** | **Lore** | Vale folk who pay whoever protects them. |

## 7. Units and buildings: proposed renames

Most unit and building names in `src/core/defs.ts` already fit the world and should stay. Only
these need changing:

| Where | Current | Proposed | Why |
|---|---|---|---|
| `BUILDING_NAMES.horn.leywell` | Spirit Stones | **Spirit Well** | Collides with "Ley Stones", the site it is built on. |
| `BUILDING_NAMES.*.crate` | Treasure Chest | **Strongbox** | Tone (§2). |
| `BUILDING_NAMES.wild.mill` | Bowyer’s Glade (curly apostrophe) | **Bowyer's Glade** (straight) | The pixel font has no `’` glyph (STYLE §5). |
| `UNIT_DESC.caster` | "Wields spells. Requires mana." | "Spends aether on battle-spells. Fragile." | Mana → aether. |
| `HUD.ts` upgrade desc, keep | "Unlocks stables, rangers and battleships." | Faction names: "Unlocks the Stables, the Tinker's Workshop and The Wick's Watch." | The navy is parked; "rangers" is the wrong name. |
| `HUD.ts` upgrade desc, castle | "Unlocks mages and flyers." | "Unlocks the Arcanum and the Eyrie." (Tuskborn: "the Hex Altar and the Drake Roost.") | "Mages" is wrong (magi, hexers); use the buildings' names. |
| Worker command card | "Harvest Lumber / Mine Gold" | **"Staff"**, with desc "Send workers into mine works or a ley well to raise its yield." | Lumber is retired; staffing is what the order does now. Check the `harvest` input mode before renaming. |

Naval units (`tanker`, `destroyer`, `transport`, `battleship`, `submarine`) and their buildings
(`shipyard`, `oilrig`, `refinery`, `foundry`) are **parked**. When the navy returns, rename
everything with "oil" in it (Oil Barge, Oil Hauler, Oil Rig, Oil Derrick, Oil Refinery, Oil Seep,
Tar Pits): ships should run on aether or on nothing.

## 8. Words to keep out of the UI

These hold for **labels and mechanics text** (buttons, stats, tooltips' first sentence). Parody flavour (WORLD §0, PARODY.md) may play with genre words in a people's own voice (a Serf grumbling about "supply" is fine), but never names another game.

| Don't write | Write instead | Why |
|---|---|---|
| oil | aether | Legacy id. |
| lumber, wood (as a resource), chop | *(nothing)* | Retired. |
| food | supply | One word for one thing. |
| mana | aether; "drained" when empty | One substance. |
| mage, wizard | magus / magi (Lionguard), hexer (Tuskborn), druid (Thornwild) | Each people names its own casters. |
| orc, goblin, elf, fairy | Tuskborn, Thornwild, fey | Ours, not stock. |
| level, level up, XP, tier (of a unit) | rank, Iron/Bronze/…, "ranks up" | The world's ladder. ("Tier" is fine for buildings and in design docs.) |
| hero | champion (or the hero's title) | Fits the voice. |
| spawn, mob, aggro, DPS, HP | appear/arrive, monster/brood, attack, damage, health | Developer words. |
| treasure chest, loot | strongbox, plunder | Tone. |
| dragon | drake | There are no dragons. Yet. |
| superweapon | *(nothing)* | Superweapons are out (`DESIGN-v2`). |

See also STYLE.md's list of the inspiration's words to avoid.
