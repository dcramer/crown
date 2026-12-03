# Crown voice and style guide

How in-game text should sound: unit voice lines, notifications, tooltips, menus and the F1 field
manual. The world is in [WORLD.md](WORLD.md), the words are in [GLOSSARY.md](GLOSSARY.md), and
each people's voice is in its own file.

**The peoples' names changed (2026-12-01/02).** Examples below that name the Lionguard, the Tuskborn, the
Thornwild, the Wellwrought, the Rimebound or the Free Companies were written before the redesign; in
new text they are the Empire of Ages, the Brotherhood of the Gnash, the Night Elms, the Supreme
Council, the Rimeswarm and the Company of Zeroes ([GLOSSARY.md](GLOSSARY.md) §6). Each people's
current voice is in its own file.

The rewrites in §6 and the manual in §7 have been applied to the game; [STORY.md](STORY.md) has the
final copy and [NAMES.md](NAMES.md) every name. Units no longer speak: they answer with wordless
calls (`src/audio/calls.ts`), so the voice lines below are a guide to how each people talks in
written text, not audio.

---

## 1. The voice in one line

**Deadpan parody inside a grim world.** People in this world are tired, competent, and used to
terrible things, including the fact that their war is a game played from above (WORLD §0). They
joke the way soldiers do: under their breath, about the mud, about the Rules, about the sky that
clicks, while the troll is still coming.

- **Mock the genre, not the player.** The joke is on RTS conventions (supply caps, build times,
  workers who answer every click, towers that cost less than walls), told by people who live
  inside them. A line never mocks the person playing, and never breaks a real threat.
- **Never explain the joke.** Nobody says "like in a strategy game". The Serf just sighs.
- **Fair first.** A gag never costs clarity: the mechanic in a tooltip or notice still lands in
  the first five words.
- **Ours only.** Mock the trope; a nod at one game gets a sound-alike or a spoof, never its real
  names, quotes or characters. The only game named anywhere in the game is Warcraft II, once, in
  the About credits, as the homage source. Full rules: [docs/PARODY.md](../PARODY.md).

## 2. Principles

1. **Clear first, flavour second.** A player reads a notification in half a second, mid-battle.
   The mechanic has to land even if they skip the flavour. If a line can't be both clear and
   in-voice, be clear.
2. **Event, then consequence.** Notifications follow the pattern the game already uses well:
   *what happened: what it means for you*. "Night falls: sight is short until dawn."
3. **Understate.** Danger reads bigger when nobody shouts about it. "The ley storm breaks" beats
   "WARNING: LEY STORM!". Save exclamation marks for battle cries and alarms (under attack).
4. **Concrete over grand.** Sheep, carts, mud, wells, bridges. Not "destiny", "ancient evil" or
   "the fate of the realm". The cosmic stuff (Kilnwrights, the Cold) stays offstage.
5. **Everything costs.** Magic is *spent*, villages *pay*, bridges *burn*, ranks are *paid for*.
   Use verbs of cost and exchange.
6. **Each people sounds like itself.** You should be able to tell who's talking from one line
   with no name attached (§4).
7. **Grim, not gory.** Blood, fire and death are fine and frequent. Lingering gore, cruelty for
   effect and edgy nihilism are not. A world where people keep their promises and look after
   their sheep is grimmer than one where nobody does.
8. **Our words, not borrowed ones.** Use the GLOSSARY's terms. Don't reach for the inspiration's
   vocabulary (§8) or stock fantasy words (orc, elf, mana, level up).

## 3. Surfaces

### Voice lines (written speech)

- **Length:** select and acknowledge lines are **one to four words**. They repeat hundreds of
  times a game; short lines wear well, long ones grate.
- **Select** answers "you called?". **Acknowledge** confirms an order. **Ready** is a new unit
  arriving. **Attacked** is an alarm and may use "!". **lowFood** and **built** are status.
- **No two lines in a set should start with the same word.**
- **No audio.** Recorded voices were dropped (2026-11-30): units answer with wordless calls (a
  bugle and bell for the Lionguard, grunts and drums for the Tuskborn, pipes for the Night Elms),
  and the `VOICE` table is gone from the code. These rules apply to any line a character *says in
  text*: tutorial cards, campaign dialogue, a future subtitle or bark.

### Notifications (`Game.notify`, `HUD.message`)

- Narrator voice: neutral, past the fourth wall by one step, like a herald reading the day's
  news. Not a faction voice.
- **Sentence case, no full stop, no exclamation mark.** "A village swears fealty".
- **Event: consequence**, with the consequence in game terms when there is one.
- **Under 70 characters** where possible. They sit in a narrow strip over the battle.
- Mirror pairs: when one side gains, the other side's notice should say the same event from their
  side ("A village swears fealty" / "A village now pays the enemy").

### Tooltips and descriptions (`UNIT_DESC`, `SPELL_DESC`, `buildingDesc`, `researchDesc`)

- **First sentence: what it does, with exact numbers.** "Yields 7 gold a second, plus 4 for each
  of up to four workers inside." The current mine works and ley well descriptions are the model.
- **Optional second sentence: flavour**, at most ten words. "Easy prey for raiders." "Hits hard,
  heals nothing." "Baa."
- Name requirements with the building's faction name ("Requires Fletchery"), never a generic
  ("requires archery building").
- Full stops on sentences.

### Menu copy (title screen in `src/main.ts`, the game menu, dialogs)

- Plain verbs on buttons: Begin, Watch, Resume, Restart, Quit. Title Case for buttons.
- Faction cards: one sentence, what they are and how they fight, in the world's terms.
- The title screen is the one place a little grandeur is allowed. Keep it to a phrase.

### The F1 field manual (`buildHelp` in `src/ui/HUD.ts`)

- It's a **field manual**: written by a quartermaster for a new commander. Second person,
  imperative, practical. Mechanics in plain words with the real numbers.
- One line of flavour per section at most, and never in the middle of an instruction.
- It must match the current game. A manual that mentions lumber is worse than no manual.

### End screen

- "Victory" / "Defeat", then one sentence about the other side. The current
  "The Tuskborn are broken." / "The Lionguard have fallen." is right; keep it.

## 4. The peoples' voices

| | Lionguard | Tuskborn | Night Elms |
|---|---|---|---|
| **Register** | Formal, loyal, clipped. Weary competence. | Blunt, short, whole sentences. Menace in what's left unsaid. | Soft, unhurried, too calm. Speaks as "we". |
| **Addresses the player as** | "my lord" (the Marshal) | "warlord", "chief" | "Warden" |
| **Swears by** | the Sun, the Crown, Saint Wenna | the Mother, blood, the drum | root and branch, the season, the dark |
| **Humour** | Polite complaint. "Another bridge, my lord?" | Literal statements. "The goats have opinions." | Unsettling patience. "It will be remembered." |
| **Never** | Grovelling, modern slang. | **Broken English.** No "What you want?", no "Need more pens". | Elvish lilt, "thee/thou", anything twee. |

**On the Tuskborn's broken grammar.** The current Tuskborn lines ("What you want?", "Need more
goat pens.") read as comic and dim. That works against the faction's design: heavy, brutal,
frightening at night. The Tuskborn should speak short, correct sentences. "We go." and "It is
done." (both already in the game) are the model: blunt, complete and a little ominous. Grunts
("Hrrm.", "Hrrah!") are fine as one select and one acknowledge line each.

## 5. Mechanical conventions

- **Apostrophes:** the in-game pixel font (`src/ui/pixelFont.ts`) has **no glyph for the curly
  apostrophe `’`** and falls back to `?`. Several current strings use it ("The lair’s beasts…",
  "A dragon’s hoard", "A seer’s glass", "an ally’s damage", "a village’s tribute", "Bowyer’s Glade"), so they likely
  render with a `?` in game. Until the font gains the glyph, **use the straight apostrophe `'`**
  in any text the HUD draws. (The title screen uses a web font and can take either.)
- **Dashes:** the font has `—`; prefer a colon in notifications and a full stop in tooltips.
- **Numbers:** digits for every game value ("500 gold", "30 seconds", "four workers" is fine in
  prose but "4 supply" on a stat). Thousands get a comma: "2,000 gold".
- **Capitals:** proper names of units, buildings, spells and research are Title Case ("Mine
  Works", "Sun's Mercy"). Generic references are lower case ("your mine works", "a ley well",
  "aether"). Always capitalise the Vale, the Lionguard, the Tuskborn, the Night Elms.
- **Resources** are always lower case in running text: gold, aether, supply.
- **Time:** "for three minutes", "in a minute", "until dawn". Seconds as digits ("30 seconds").

## 6. Before and after

Twenty current strings, rewritten. Each gives where it lives, the current text, the proposed
text and why. Notifications stay in the neutral narrator voice.

### Notifications (`src/core/Game.ts`)

**1. Ley storm warning** (`tickStorm`)
- Before: `A ley storm gathers: in a minute wells pay double and spells cost half`
- After: `A ley storm gathers: in a minute, wells pay double, spells cost half and towers shoot wild`
- Why: the storm also slows tower fire (`Building.ts`, cooldown ×1.6). Long for a notice, but the warning should name
  every effect the player has a minute to plan around.

**2. Ley storm breaks** (`tickStorm`)
- Before: `The ley storm breaks`
- After: `The ley storm breaks: towers shoot wild`
- Why: the one effect that hurts. A reminder at the moment it starts.

**3. Storm ends** (`tickStorm`)
- Before: `The storm passes`
- After: `The ley storm passes`
- Why: name the thing. "The storm" could be weather.

**4. Village lost** (`claimVillage`)
- Before: `A village has been taken`
- After: `A village now pays the enemy`
- Why: says what it costs you (tribute and supply), in the world's terms (villages pay whoever
  holds them). Pairs with "A village swears fealty", which stays.

**5. Under attack** (`alertAttack`)
- Before: `Our town is under attack!` / `Our forces are under attack!`
- After: `Our town is under attack` / `Our soldiers are under attack`
- Why: narrator notices don't shout (the voice line already does). "Soldiers" is concrete;
  "forces" is a press release.

**6. Out of supply** (`warnFood`)
- Before: `` Not enough food. ${Plant|Build} more ${BUILDING_NAMES[f].farm}s. ``
- After: `` Not enough supply: ${plant|build} more ${BUILDING_NAMES[f].farm}s or claim a village ``
- Why: one word for one thing (GLOSSARY: supply), the game's colon pattern, and it teaches the
  second answer (villages add supply).

**7. Vein worked out** (`depleteMine`)
- Before: `Gold mine depleted`
- After: `A gold vein runs thin`
- Why: the map calls it a gold vein; in lore veins never die, they run thin. (This notice only
  fires on the legacy worker-carry path in `Unit.ts`; mine works never drain a vein. If that path
  is retired, retire the notice with it.)

**8. Relic: gold** (`claimPickup`)
- Before: `A dragon’s hoard: 2,000 gold`
- After: `A drake's hoard: 2,000 gold`
- Why: there are drakes in the world, not dragons; and the straight apostrophe renders (§5).

**9. Relic: healing** (`claimPickup`)
- Before: `A healing spring: your army is made whole`
- After: `A mending stone: your army is made whole and your buildings half-mended`
- Why: a relic is an object, not a spring; and the boon also repairs buildings by half, which the
  text left out.

**10. Relic: trolls** (`claimPickup`)
- Before: `The lair’s beasts bend the knee: two trolls join you`
- After: `The brood bends the knee: two hill trolls join you`
- Why: drops the apostrophe the font can't draw; "brood" is the world's word; "hill trolls" is the
  unit's name.

**11. Crate: soldiers** (`claimPickup`)
- Before: `Two veterans answer the call`
- After: `Two lost veterans were guarding it: they join you`
- Why: explains why soldiers come out of a box (they were sitting on it), and says the mechanic.

### Voice lines (the former `VOICE` table; now a reference for written speech)

**12. Tuskborn select**
- Before: `['Hrrm?', 'What you want?', 'Yes, chief?', 'Yes, warlord.']`
- After: `['Hrrm.', 'Speak.', 'Chief?', 'Warlord.']`
- Why: no broken grammar (§4); shorter; each starts differently.

**13. Tuskborn ready / lowFood / built / workDone**
- Before: `Ready to smash.` / `Need more goat pens.` / `Building finished.` / `Work is done!`
- After: `Point me at something.` / `The pens are empty. Dig more.` / `It stands.` / `Done. What next?`
- Why: whole sentences, blunt, and a little funny without being dim.

**14. Lionguard workDone and built**
- Before: `Work complete!` / `Construction complete.`
- After: `It's finished, my lord.` / `The masons are done, my lord.`
- Why: people, not a status bar. The current lines are what the notification already says.

### Descriptions and HUD (`src/core/defs.ts`, `src/ui/HUD.ts`)

**15. Caster description and mana** (`UNIT_DESC.caster`; HUD spell tooltip and reason)
- Before: `Wields spells. Requires mana.` / `(100 mana)` / `Not enough mana`
- After: `Spends aether on battle-spells. Fragile.` / `(100 aether)` / `Too drained`
- Why: one substance (GLOSSARY); "drained" is the world's word and can't be confused with the
  treasury's "Not enough aether".

**16. Castle upgrade description** (`HUD.ts`, command card)
- Before: `Unlocks mages and flyers.`
- After (Lionguard): `Unlocks the Arcanum (Magi) and the Eyrie (Skyhawk Riders).`
- After (the Gnash): `Unlocks the Shrine of the Hand (Blackened Hands) and the Hellipad (Porcas).`
- Why: "mages" is the wrong word for both peoples; name the buildings the player will look for.

**17. Gold vein tooltip** (`HUD.ts`, info panel)
- Before: `Workers carry gold from here to your hall.`
- After: `A gold vein. Build Mine Works on it to draw gold.`
- Why: the old shuttling economy is gone; this tells the player what to do now.

**18. Worker command** (`HUD.ts`, command card)
- Before: `Harvest Lumber / Mine Gold`
- After: `Staff` (desc: `Send workers into mine works or a ley well to raise its yield.`)
- Why: lumber is retired and nobody carries gold any more. Check what the `harvest` input mode
  still does before renaming.

### Title screen (`src/main.ts`)

**19. Tagline**
- Before: `A War of Kingdoms`
- After: `The War for the Sundered Vale`
- Why: the Tuskborn and the Night Elms aren't kingdoms; the Vale is what they're all fighting over.

**20. Faction cards**
- Lionguard before: `A sworn kingdom of knights, longbowmen and arcane magi, holding the realm behind stone walls.`
- Lionguard after: `The sworn army of Wendmere: knights, longbows and magi who build in stone and fight by day.`
- Tuskborn before: `Tusked clans of marauders, boar riders and hexers who answer only to the war drum.`
- Tuskborn after: `The tusked clans of the Gnash: marauders, boar riders and hexers who come at night.`
- Thornwild before: `Fey folk of the deep woods. They grow their halls, walk hidden through the trees and rule the twilight.`
- Thornwild after: `The covenant of the deep woods: briarkin, elk riders and druids who grow their halls and strike at dusk.`
- Night Elms (the redesign, 2026-12): `The old wood that walks after dark: Whisps, Sentinels and druids who grow their halls, uproot them, and own the night.`
- Why: each card now says where they come from and their relation to the clock, the asymmetry
  the design is built on.

## 7. The F1 field manual, rewritten

A drop-in replacement for the prose in `buildHelp` (`src/ui/HUD.ts`). Keep the Command section's
key list; change its "Right click" line and replace the rest.

> **Right click:** Move, attack, build mine works on a vein, staff works and wells, repair.

> **Economy**
>
> Gold flows by the second. Build **Mine Works** on a gold vein (right-click the vein with a
> worker). Every hall also levies 8 gold a second in tolls. Right-click a works or a well with
> workers to staff it: each worker inside raises its yield.
>
> **Aether** is raw magic. It comes from **Ley Wells** built on ley stones and pays for magic,
> fliers and the stronger upgrades. Casters spend it too.
>
> **Villages** swear fealty to whoever holds the ground around them. Stand soldiers beside one,
> with no enemy near, to claim it. A claimed village adds supply and sends tribute wagons to your
> nearest hall. Wagons can be raided. Monsters guard the far villages; kill them first.
>
> Every soldier uses one **supply**. Farms add four, villages more. Upgrade your hall to unlock
> stronger troops, and research upgrades at the smithy, the archery yard and the arcanum.

> **The Vale**
>
> **Night** comes every ten minutes or so and lasts three. Sight shrinks to just over half until
> dawn; buildings keep their torches lit.
>
> A **ley storm** is announced a minute before it breaks. For a minute, wells pay double, spells
> cost half, and towers shoot wild.
>
> **Monster lairs** hold trolls and wargs. Break one and it leaves a **relic**: claim it before
> the enemy does. **Strongboxes** turn up in the wilds; the first soldier to reach one claims it.
>
> **Bridges** can be burned, and rebuilt by workers.

> **Armies**
>
> Select as many units as you like. Past twelve, the panel groups them by type: click a group to
> keep only that type, shift-click to drop it.

> **Victory**
>
> Destroy every enemy building and worker.

(Check the bridge-rebuild and village-claim rules against `Game.ts` before shipping; the manual
must describe the game as it is.)

## 8. Borrowed words to avoid

Crown takes its ideas from *He Who Fights with Monsters* (every concept recast in our own words: see
WORLD §10 for the map), never its vocabulary. It parodies RTS games openly, in mechanics and in
text, but by trope and spoof, never by another game's names or quotes (docs/PARODY.md). So that our text
doesn't read as a copy, keep these out of names, UI and lore:

- *(The rank ladder is the one exception: Iron, Bronze, Silver, Gold and Diamond are the books' metals, adopted by the user's decision. Their costs, forge reading and each people's own names are ours.)*
- "astral" anything (astral king, astral space, astral beings): ours is **the Cold** and **the
  Unfired**;
- "adventure society" / "adventurer" as an institution: ours are **lairbreakers** and Orm's
  **tallymen**;
- "monster core", "spirit coin", "awakening stone", "confluence (essence)": ours are **relics**,
  **ley crystal**, the **kindling/biting/rooting** rites, and **twice-woken**;
- "natural array" and "monster surge": ours are **ley stones** and **spills**;
- any character, god or place name from the series.

"Essence" and "awaken" are generic enough to keep (the brief asks for them), and our system
works differently: one essence is the rule, and there is no fixed set.

## 9. Checklist for any new string

1. Does the mechanic land if the player reads only the first five words?
2. Are the numbers exact and in digits?
3. Does it use GLOSSARY words (aether, supply, magi, ley stones…), with no oil, lumber, food or
   mana?
4. Is it in the right voice: narrator for notices, the people's own voice for voice lines?
5. Straight apostrophes only, in HUD text?
6. Under 70 characters for a notice, under four words for a voice line?
7. Would a tired sergeant say it? If it sounds like a trailer, cut it down.
