# The Lionguard (`crown`)

Owner: the asymmetry session. Status: playable; asymmetry stage 1 (stats, Sun's Watch, Lanterns) is being built, and stages 2–4 are planned. Numbers live in `src/core/defs.ts`; this file holds the intent.

> **A wall of steel that wins by day and builds better than anyone.**

**Play style:** turtle, then a day push. Fewer, dearer, better-armoured soldiers behind the best stone in the Vale. Push while the Sun watches, and dig in after dark.

## Inspiration

- **World lore.** The sworn army of Wendmere ([lore/LIONGUARD.md](../lore/LIONGUARD.md)). Aurel the Sworn Sun and Saint Wenna of the Wick ([WORLD §5](../lore/WORLD.md#5-the-gods-and-their-churches)). Their magic is *learned* (magi) and *given* (paladins' oaths).
  - From the *He Who Fights with Monsters*-inspired layer: essences taken by **kindling** at dawn (a *grace*), the five ranks (a Brand knight is "Ser"), gods who act through churches and their chosen, and power held "in trust" with a price (the Lion Knight chose to forget her mother's face).
- **RTS games it borrows from:**
  - **Red Alert's Allies:** a spy (the Herald), a commando (the Lion Knight), gadgets over brute force.
  - **Age of Empires:** walls, towers and the monk (the Chapel Friar).
  - **Supreme Commander:** the experimental raised in the field (the Colossus).
  - **Warcraft II's humans:** the tower line and the paladin upgrade.
- **Touchstones:**
  - Anglo-Norman England: parish registers and "Ser"; Hundred Years' War longbowmen behind a hedge of bills.
  - Cathedral-building guilds and saints' relics carried to war.
  - Arthurian oath-knights, with the shine worn off.
  - Lantern guilds and night watches.

## Lore fit

They came from the west to claim the Vale for the Crown, and to seal its wells under the Chapel so no one can repeat the Sundering ([WORLD §7](../lore/WORLD.md#7-a-history-of-the-sundered-vale)). They also want the Vale's essences and its gold, because Wendmere is broke.

- **The army hates** the Tuskborn: the night, borrowed dead, and drinking the Chapel's wells for "the dead's warmth".
- **The Chapel hates** the Wellwrought more: they want the same wells, say they cut them in the first place, and call the Sworn Sun's wells "plumbing" ([lore/WELLWROUGHT.md](../lore/WELLWROUGHT.md)).
- **They despise** the Free Companies, and hire them anyway.
- **They fear** the Rimebound, who have no use for the sun.

## Core mechanics

1. **Sun's Watch.** In full day, Lionguard units have +1 armour (`src/core/Lionguard.ts`).
2. **Lanterns.** At night they keep 85% of their sight (others 60%), but every foe sees a 1.5-tile glow around each Lionguard soldier after dark. They can't sneak. This lives in the sim's per-side vision.
3. **Engineering.** Only they keep the tower line (Watchtower → Bow Tower / Bombard Tower). Stone Walls have 1.5× hp, and Serfs repair 50% faster (stage 2).

**Economy:** the shared flow economy (works, wells, villages, tribute). **Night:** their weak hours. **Magic:** magi (Ashby's Fire, Frostfall, Shepherding) and paladins (Sun's Mercy). **Map twists:** they take and hold villages and bridges.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Serf | Builds, repairs (faster, stage 2), staffs works and wells. |
| `melee` | Halberdier | The line: 70 hp, armour 3, slower, 500 gold. |
| `ranged` | Longbowman → Wick Ranger | Range 5, the longest bow in the Vale. |
| `cavalry` | Knight → Paladin | 100 hp, armour 5, 700 gold. Paladins cast Sun's Mercy. |
| `siege` | Mangonel | Range 9. |
| `caster` | Magus | Ashby's Fire, Frostfall, Shepherding. |
| `air`, `scout`, `sapper` | Skyhawk Rider, Ornithopter, Powder Sapper | Shared stats. |
| new | **Herald** (stage 4) | Foes' units, towers *and the AI* never auto-target it. Sent into a foe building it is spent: it steals 15% of the gold at a seat (at most 500), blinds a tower for 30 s, or reveals the area. |
| new | **Chapel Friar** (homage) | Converts a foe after a 6 s chant. Damage breaks it; champions, ultimates and monsters can't be turned. 40 hp. |

**Buildings and defences.** Marshal's Hall → Keep → Castle, and the full tower line.
- **Wardstone** (stage 2; 2×2; needs a Barracks; 600 gold + 50 aether). A dome 5 tiles across in which allies take 40% less damage from missiles and spells. It drains 0.15 aether/s and goes dark when the treasury has none.
- **Stone Wall** at 1.5× hp.

## Champion and ultimates

- **The Lion Knight** (champion and ultimate; Red Alert's commando). Dame Isolde Varrow, Blaze rank, from the hall once there's a Keep. Mounted: 420 hp, armour 6, speed 2.4. Her blows cleave the infantry beside her target. **Breaching Charge:** powder on a building that bursts for 400 after 3 s. No regeneration.
- **The Colossus of Saint Oswy** (ultimate; Supreme Commander's experimental). A walking stone cathedral with a saint's bones inside.
  - A Serf lays its stone (3×3; Castle and Chapel; 3000 gold + 600 aether). It rises over 180 s of one Serf's work; each extra Serf adds the same again (up to 8).
  - Once raised: 3000 hp, armour 10, speed 0.55. It garrisons 6 Longbowmen (+1 range), heals allies within 5 tiles 4 hp/s, and walks through walls.

## Counters and weaknesses

- **Night raids:** their lanterns give them away. Tuskborn hide until 3 tiles off.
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
