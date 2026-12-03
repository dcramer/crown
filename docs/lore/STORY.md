# Crown: the story copy

The player-facing story text: the opening, the endings, the voice lines and the field manual. The
names come from [NAMES.md](NAMES.md); the voice rules from [STYLE.md](STYLE.md). All of it is
applied in the game; where the code and this file differ, the code wins.

**The peoples' names changed (2026-12-01/02).** Examples below that name the Lionguard, the Tuskborn, the
Thornwild, the Wellwrought, the Rimebound or the Free Companies were written before the redesign; in
new text they are the Empire of Ages, the Brotherhood of the Gnash, the Night Elms, the Supreme
Council, the Rimeswarm and the Company of Zeroes ([GLOSSARY.md](GLOSSARY.md) §6). Each people's
current voice is in its own file.

---

## 1. Opening

**Title:** Crown
**Tagline (title screen):** The War for the Sundered Vale
**Footer (title screen):** The Sundered Vale · 1 versus 1 · Gold, aether & villages · Press F1 in game for the field manual
**Loading card:** Raising the realm…

### Setup

For campaign intros, a "how to play" screen, the store page or a future story panel.

> Six hundred years ago the Wellwrights tried to drink the Vale. They had raised the standing
> stones, tamed the ley and built the bridges, and in the end they wanted to be gods. The great
> pool under the valley burned through them, and through the floor of the world. The Vale cracked
> from corner to corner. The river filled the crack, and has been called the Sunder ever since.
>
> For six centuries the Vale belonged to monsters. Sour aether pooled under the old stones and
> quickened into trolls and wargs. The villagers who stayed learned to pay: sheep to the
> monsters, and coin to whoever kept the monsters away that year. Every cellar in the Vale has
> two banners in it.
>
> Now the pools are rising again. The scholars call it the Swell. Ley storms roll over the hills
> every few minutes, the veins along the crack run thick with gold, and in the lairs the essences
> that make knights into legends are forming faster than anyone has seen.
>
> The Lionguard of Wendmere have come to seal the wells under the Sun's church. The Tuskborn have
> come down from the Gnash because their own pools are dry and their dead are cold. The Night Elms
> were here first, in every wood, waiting to see who makes the bigger mess.
>
> Only one of them will hold the Vale. Whoever it is will find out what the Wellwrights found.

---

## 2. Victory and defeat

The end screen shows **Victory** or **Defeat**, the enemy's fate (already in the game: "The
Tuskborn are broken." / "The Lionguard have fallen."), then one line for the player's people
(`ENDINGS` in `src/core/defs.ts`).

| People | Victory | Defeat |
|---|---|---|
| Lionguard | The Vale is the Crown's. The Chapel is already arguing over who gets the wells. | The Lion banner comes down over the Vale. Wendmere will hear of it by spring. |
| Tuskborn | The drums beat until dawn. The Vale is the clans', and so are its goats. | The warband breaks. Kesk will be collecting for a long time. |
| Night Elms | The wood closes over the Vale. In a hundred years, nobody will know there was a war. | The woods burn. The Hush will remember this for a very long time. |

---

## 3. How each people speaks

Units in the game don't speak: they answer with wordless calls (`src/audio/calls.ts`), and the
old `VOICE` table was removed from the code. These lines are kept as the reference for any text a
character says: tutorial cards, campaign dialogue, future subtitles or barks.

### The Lionguard

Formal, loyal, clipped; they call the player "my lord".

| Kind | Lines |
|---|---|
| Select | My lord? · Your command? · At your service. · Speak, my lord. |
| Acknowledge | By your will. · At once. · For the Crown! · Moving. · As you say, my lord. |
| Ready (new unit) | Sworn and ready. |
| Work done | It's finished, my lord. |
| Under attack | The enemy is on us! |
| Low supply | The men are hungry, my lord. More farms. |
| Built | The masons are done, my lord. |

### The Tuskborn

Short, blunt, whole sentences; they call the player "warlord" or "chief".

| Kind | Lines |
|---|---|
| Select | Hrrm. · Speak. · Chief? · Warlord. |
| Acknowledge | Hrrah! · It is done. · For the warband! · We go. · Good. Hungry. |
| Ready | Point me at something. |
| Work done | Done. What next? |
| Under attack | Blood on the walls! |
| Low supply | The pens are empty. Dig more. |
| Built | It stands. |

### The Night Elms

Kept from the Thornwild's lines, which still fit the Night Elms: soft, unhurried, and they call the
player "Warden".

| Kind | Lines |
|---|---|
| Select | The wood listens. · Speak softly. · Yes, Warden? · Under the leaves. |
| Acknowledge | As the root grows. · Through the trees. · For the green! · Swift and quiet. · It shall be. |
| Ready | The wood stirs. |
| Work done | It has taken root. |
| Under attack | The wood bleeds! |
| Low supply | Grow more moonwells. |
| Built | It has grown. |

### Lines for later

For when more voice kinds exist (unit death, a hero arriving, night falling, victory):

- Lionguard, night falls: "Light the lanterns." Victory: "The Sun keeps his promises." Hero: "The Lion Knight rides."
- Tuskborn, night falls: "Now. Now we go." Victory: "Feast!" Hero: "The Old Tusk walks. Get out of her way."
- Night Elms, night falls: "Ours now." Victory: "Let it grow over." Hero: "The Warden wakes the wood." Starfell: "Look up."

---

## 4. The field manual (F1)

Applied to `buildHelp` in `src/ui/HUD.ts`. Written by a quartermaster for a new commander:
plain, practical, with the real numbers.

**Field Manual**

**Command**

| Input | Order |
|---|---|
| Left click / drag | Select units |
| Double click | Select all of a type on screen |
| Right click | Move, attack, raise works on a vein or ley stones, staff works and wells, repair |
| Command card | Buttons and their hotkeys (shown on each button) |
| Ctrl + 1-9 / 1-9 | Assign / recall group (tap twice to jump) |
| M / S / A / P / H | Move, Stop, Attack, Patrol, Stand Ground |
| Arrows, screen edge, middle drag | Scroll the map (WASD too, under the WASD camera keys) |
| Wheel | Zoom |
| Space | Center on selection |
| + / - | Game speed |
| F10 | Game menu |

**The war-chest**

Gold comes in by the second. Send a worker to a **gold vein** to raise **mine works** on it, and
every hall levies 8 gold a second in tolls besides. Right-click a works or a well with workers to
staff it: each one inside raises the yield.

**Aether** is raw magic, drawn by **ley wells** raised on the old **ley stones**. It pays for
casters, fliers and the stronger upgrades, and casters spend it in battle.

Every soldier eats: each takes one **supply**. Farms feed four (the Empire's Houses five). **Villages** feed more and pay
tribute besides: stand soldiers by one, with no enemy near, and it swears fealty to you. Its
tribute wagons roll to your nearest hall, and the enemy will try to rob them. Monsters guard the
far villages; kill them first.

Upgrade your hall to reach stronger troops, and research upgrades at your smithy, your archery
yard and your casters' hall.

**The Vale**

**Night** falls every ten minutes or so and lasts three. Sight shrinks to just over half until
dawn; buildings keep their torches lit.

A **ley storm** is announced a minute before it breaks. For a minute, wells pay double, spells
cost half, and towers shoot wild.

**Monster lairs** hold trolls and wargs. Break one and it leaves a **relic**: claim it before the
enemy does. **Strongboxes** turn up in the wilds, and the first soldier to reach one claims it.

**Bridges** burn. Workers can repair them.

**Armies**

Select as many units as you like. Past twelve, the panel groups them by type: click a group to
keep only that type, shift-click to drop it.

**Victory**

Destroy every enemy building and worker. The Vale will do the rest.
