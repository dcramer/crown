# Crown: the name and term audit

Every word a player can see in the game, checked against the lore. Done 2026-11-30, after
[NAMES.md](NAMES.md) renamed the units, buildings, spells and notices.

Sources swept: `src/core/defs.ts`, `src/core/Game.ts`, `src/entities/Unit.ts`,
`src/entities/Building.ts`, `src/ui/HUD.ts`, `src/ui/Input.ts`, `src/ui/dialogs.ts`,
`src/ui/WarTable.ts`, `src/ui/Tutorial.ts` and `src/main.ts`. Not audited: internal ids (`crown`,
`horn`, `wild`, `oil`), which players never see, and `src/sim.ts`, a developer tool.

Each verdict is one of:

- **Keep**: on theme, or plain enough that a lore word would only cost clarity.
- **Changed**: renamed or rewritten in this pass.
- **Handed off**: owned by another session, which was sent the fix.

---

## 1. The big terms

The words the whole game rests on. Each was weighed against alternatives.

| Term | Verdict | Why |
|---|---|---|
| **Ley storm** | **Keep** | "Ley" is the lore's own word for the cracks aether rises through (WORLD §2). It ties the storm to the ley stones, ley wells and ley crystals, so the player learns one word for one system and a storm that doubles the wells' pay makes sense on sight. The alternatives tried (Skyfire, Kilnstorm, Thurl's Wrath, the Sky-War) are more colourful but hide the link, or depend on lore nobody reads mid-game. The flavour goes in the text instead: the storm is the storm god fighting the Cold, which is why towers shoot wild. |
| **Ley stones, ley well, the ley** | **Keep** | Same family. "Ley" reads as old-world folklore, which suits the Wellwrights' stones. |
| **Aether** | **Keep** | The lore's raw magic, and now also the caster's pool (mana is gone). A Kiln-flavoured word ("heat", "firing") would collide with fire spells and "Ember" rank. |
| **Gold** | **Keep** | |
| **Supply** | **Keep**, and finish the switch | Food is gone from the HUD; the info panel and the tutorial still said "food" (fixed below). |
| **The Sundered Vale** | **Keep** | The lore was built around it. |
| **Crown** (the game's title) | **Keep, with a meaning** | With three peoples, "Crown" can't just mean the Lionguard. In the lore it now means the prize: the Wellwrights called the great ley crossing under the Vale **the Crown**, where the lines meet like the points of one. Whoever holds the Vale wears it. Added to WORLD §7. |
| **Monster Lair** | **Keep** | Plain, and the notices, tutorial and manual all say "lair". The lore name (a sour pool and its brood) lives in its tooltip. |
| **Relic** | **Keep** | |
| **Village** | **Keep** | "Holdfast" or "sworn village" was considered; "village" is clearer, and "swears fealty" carries the flavour. |
| **Day, Dusk, Night, Dawn, Storm** (clock) | **Keep** | |

## 2. Names

Units, buildings, research and spells were audited in [NAMES.md](NAMES.md); 18 were renamed there
(Marshal's Hall, Bow Tower, Wick Ranger, Drum Hall, Spirit Well, Strongbox, Ashby's Fire, Sun's
Mercy, Kesk's Flies and the rest). A second look turned up no more renames. The plain medieval
names (Barracks, Farm, Smithy, Stables, Keep, Castle, Watchtower, Knight, Mangonel) stay
because they are plain English, not anybody's trademark, and a player reads them instantly. The
parked navy keeps its oil names until it returns (GLOSSARY §7).

## 3. The HUD

| Where | Before | After | Verdict |
|---|---|---|---|
| Ledger (nothing selected) | Seat / Workers / Warriors / Buildings / **Food** | Seat / Workers / Warriors / Buildings / **Supply** | Changed |
| Building stats | **Food** +4 | **Supply** +4 | Changed |
| Unit and building stats | **Armor** | **Armour** | Changed: the rest of the text is British ("armoured", "Plate Armour") |
| Research tooltip | +2 **armor** for infantry and cavalry | +2 **armour** … | Changed |
| Smithy tooltip | Researches weapons and **armor** | … and **armour** | Changed |
| Owner, neutral things | **Neutral** | **Unclaimed** (villages, veins, stones, strongboxes, bridges) / **The wilds** (trolls, wargs, lairs) | Changed |
| Detonate tooltip | Blow the **powder keg** right here. | Burst right here, taking whatever is near with it. | Changed: the Blastkin and the Rotbloom carry no powder keg |
| Command card | Move, Stop, Attack, Patrol, Stand Ground, Repair, Raise Works, Return Goods, Set rally point, Release crew, Cancel | same | Keep: commands must be instant to read |
| Command card | Build Basic Structure / Build Advanced Structure | same | Keep: the tutorial names this button |
| Queue | Training / Researching / Upgrading to | same | Keep |
| Errors | Busy, Requires …, Cannot build there, Queue full, Already researched | same | Keep |
| Game menu | **How to Play** | **Field Manual** | Changed: the panel it opens is titled Field Manual |
| Game menu | **Restart Scenario** | **Restart Battle** | Changed: its confirm dialog already says "Restart the battle?" |
| Game menu | Game Menu, Return to Game, Game Speed, Music, Voices, Settings, Quit to Main Menu | same | Keep |
| End screen | Victory / Defeat, Play Again, Main Menu | same | Keep |
| End screen stats | **Units trained** / **Units lost** | **Troops mustered** / **Troops lost** | Changed |
| End screen stats | Enemies slain, Buildings raised, Buildings razed, Gold earned, Aether drawn | same | Keep: already in voice |

## 4. Notices from units and buildings

| Where | Before | After | Verdict |
|---|---|---|---|
| `Unit.ts` cast | Not enough **mana** | **Too drained** | Changed: the last "mana" in the game |
| `Unit.ts` repair | Not enough **resources** to repair | Not enough **gold** to repair | Changed: repairs cost gold, and "resources" is a developer word |
| `Unit.ts` | The [works] is fully crewed | same | Keep |
| `Unit.ts` | Cannot reach building site | same | Keep |
| `Unit.ts` (navy) | Oil platform has run dry, Cannot find a landing site | same | Keep: parked |
| `Building.ts` | Only one Green Warden may walk the land | same | Keep: already in voice |
| `Input.ts` | Group 3 assigned | same | Keep |

## 5. Menus and screens

| Where | Before | After | Verdict |
|---|---|---|---|
| Title buttons | **Watch the AI Battle** | **Watch a Battle** | Changed: "AI" breaks the fourth wall; the button already says what it does |
| Title buttons | Begin Skirmish, Tutorial, Settings; Against: Either; Difficulty: Easy, Normal, Hard | same | Keep |
| Loading card | Raising the **realm**… | Raising the **Vale**… | Changed |
| Settings | Master volume, Music, Effects, Voices, Scroll speed, Scroll at the screen edge | same | Keep: settings should be plain |
| War table | The Sundered Vale | same | Keep |
| System | Graphics set to Medium for smoother play | same | Keep: a system notice, not a world one |

## 6. The tutorial (`src/ui/Tutorial.ts`)

**Handed off** to the onboarding session, which owns the file and is still editing it. The fixes it
was sent:

| Before | After |
|---|---|
| Food and Steel | Supply and Steel |
| Every soldier eats one **food** | Every soldier takes one **supply** |
| adds six **food** / (four **food**) | adds six **supply** / (four **supply**) |
| Out of **Food** | Out of **Supply** |
| (**Treasure chests** in the wilds work the same way.) | (**Strongboxes** in the wilds work the same way.) |
| destroy it and its beasts | break it and kill its brood *(optional)* |

The rest of the tutorial (The Lay of the Land, Gold from the Veins, Staff the Works, Aether from
the Ley, Raise an Army, Claim a Village, The War Table, Clear the Lair, Nightfall) is already on
theme.
