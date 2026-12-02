# The Thornwild (`wild`)

Owner: the asymmetry session until another session takes it (the balance session owns `src/ai/WildAI.ts` and Thornwild balance). Status: **built and playable**, with the ultimate (Old Rowan Walks) and the homage (Eat a Tree). Numbers live in `src/core/defs.ts`; mechanics in `src/core/Wild.ts` and, for Old Rowan and the Stoneroot's meal, `src/core/Rowan.ts`.

> **The woods walk: they hide in the trees, grow their halls, and strike at dusk.**

**Play style:** ambush and guerrilla. A living base that grows and heals itself, an army that vanishes into any wood, and the twilight hours.

## The redesign: the Night Elms, a Warcraft III homage (approved 2026-12-01)

The user approved one classic RTS per people (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). The Thornwild become **the Night Elms**: the old wood that walks after dark. They keep the Hush, their bargains and their grudges. Until this is built, everything after this section describes the game as it plays today.

**Core rules**
1. **Whisps.** Floating lights for workers. They crew Entangled Veins (their mine works) like anyone's crew. A Whisp parked at a tree draws a little aether from it without felling it. A Whisp can **Detonate**, spending itself to drain the aether of foe casters within 2 tiles and send summoned units home.
2. **Ancients uproot.** The Tree of Strife, the Ancient of Wars, the Ancient of Lure, the Ancient of Wynd and the Ancient Prosecutor can **Uproot** into a slow melee walker that can **Eat a Tree** (built) to mend, then **Root** again anywhere in 5 s. Its queue pauses while it walks. This reuses the Companies' pack and unpack (`Companies.packed`).
3. **Moonwells.** They replace farms: 6 supply each, plus a store that tops up the health and aether of their own units nearby. The store fills twice as fast at night.
4. **They own the night.** No night sight penalty. At night, a Night Elm who stands still for 1.5 s is hidden anywhere (**Shademeld**) until it moves or strikes. In the woods they hide at any hour (built).
5. **Starfell** (the user's choice of ultimate, 2026-12-01). The **Priestess of the Gloam**, a mounted archer champion from the Tree of Grudges, channels Starfell: about 45 damage every 1.5 s to every foe within 7 tiles for up to 25 s. She can't move while it falls, and 150 damage breaks it. The sky darkens 2 s before the first star, for everyone.

**Keeps:** living buildings that grow and heal; forest walking and woods cover; the Green Warden and Wake the Wood; Entangle, Thicket, Eat a Tree.
**Drops:** Groves (Whisps on trees replace them); the twilight bonus (the whole night is theirs); Old Rowan, his cloak field and recall (his walking-tree art goes to the uprooted ancients).

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Thornwild | **The Night Elms** | the night elves |
| Worker | Seedtender | **Whisp** | the wisp |
| Melee | Briarkin | **Druid of the Clause** (bear-shaped; the fey keep every clause) | the bear druid |
| Ranged | Thorn Archer | **Sentinel** | the archer |
| Cavalry | Elk Rider | **Hauntress** (bouncing glaive) | the huntress |
| Siege | Stoneroot | **Mountain Gaunt** (still eats trees) | the mountain giant |
| Caster | Druid | **Druid of the Talion** (an eye for an eye: they keep grudges) | the caster druid |
| Air · scout | Moss Drake · Night Owl | **Hippogriff · Owl Scout** | |
| Seat and tiers | Heart Oak → Elder Oak → Mother Tree | **Tree of Strife → Tree of Aches → Tree of Grudges** | tree of life, ages, eternity |
| Supply | Berry Bower | **Moonwell** | the moon well |
| Ley well | Moonwell | **Wellspring** | |
| Mine works | Rootdelve | **Entangled Vein** | the entangled mine |
| Barracks · arcane · aviary | Hunting Lodge · Moonwell Circle · Drake Hollow | **Ancient of Wars · Ancient of Lure · Ancient of Wynd** | the ancients |
| Tower | Briar Ward | **Ancient Prosecutor** (it holds a grudge, and a foe) | the protector |
| Hiding | (woods cover) | **Shademeld** | shadowmeld |
| Ultimate | Old Rowan Walks | **Priestess of the Gloam: Starfell** | the priestess's ultimate |

**Economy:** Entangled Veins worked by Whisps (dry); Wellsprings plus Whisps in the woods for aether; Moonwells for supply.
**Counters:** push by day with detectors; fire (an uprooted ancient takes double); kill Whisps in the woods; open ground; rush the Priestess while she channels.
**AI plan:** Whisps to the woods near home; uproot ancients to defend against a rush and root them after; waves at nightfall from Shademeld lines; Starfell on a clump of six or more, with the Warden waking trees beside it.
**Art:** the Whisp (a soft light mote with a trail); walking ancients from the Old Rowan art; a Moonwell pool that dims as it empties; the Priestess on a pale great-cat; Starfell streaks; a Shademeld silhouette.

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/THORNWILD.md](../lore/THORNWILD.md).

- **Essences and awakening:** a *seed* pressed into the palm and left to take (**rooting**). Their bearers don't burn, they grow: the same cost, paid slowly.
- **Ranks with a cost:** unrooted, sapling, greenwood, oakheart, old growth, heartwood. A heartwood druid hasn't left his glade in a century; the Green Warden gave her name to the Hush for the title.
- **Pocket realms:** the Hush is the oldest **fold** in the world, a forest bigger inside than out, where sound dies.
- **Powers that bargain:** the fey keep every promise exactly as worded, and never quite as you heard it. The Gloaming Hart is "not a god, just older".
- **A world that grew, not fired:** they reject the Kiln story, and the Wellwrights were their kin who chose stone over root.
- **Dry humour in dark places:** "They have cut down a tree. It will be remembered. For a very long time."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **Warcraft III's night elves:** hidden in the trees, buildings that heal, ancients that eat trees (Eat a Tree).
- **StarCraft II's Protoss Mothership:** a cloak field and recall (Old Rowan).
- **The Zerg:** a base that grows rather than gets built.

## Lore fit

They were here first, in every wood, through the Sundering: they don't tell that story because they were there ([WORLD §7](../lore/WORLD.md#7-a-history-of-the-sundered-vale)). They watch to see which of the newcomers makes the bigger mess.

- They **never claim villages**; they free them.
- **They hate** anyone who cuts trees: everyone, but the Lionguard most (stone and engineering).
- **They are kin to the Wellwrought**, and both sides know it: the Wellwrights were wildfolk who chose stone over root ([lore/THORNWILD.md](../lore/THORNWILD.md#their-secret-about-the-sundering)). Neither brings it up.
- **They fear** the Rimebound: frost on the roots is the one thing a wood can't wait out.

## Core mechanics (built)

**How it's built.** All six peoples share unit and building *keys*, so the tech tree, HUD and AI stay one system. A people's own stats, costs and rosters are overrides merged on top: `FACTION_UNITS`, `FACTION_BUILDINGS`, `unitDef(f, k)` and `buildingDef(f, k)` in `src/core/defs.ts`. Thornwild mechanics live in `src/core/Wild.ts`, their AI in `src/ai/WildAI.ts`, and their art in `src/pixel/wildUnits.ts` and `src/pixel/hero/wild.ts`.

| Key | Thornwild | Notes |
|---|---|---|
| worker | **Seedtender** | Plants a building and walks away (see below). |
| melee | **Briarkin** | Quicker than a halberdier (speed 1.55), and a little cheaper (425 gold). |
| ranged | **Thorn Archer** | Cheaper (350 gold), a little frailer. Becomes the **Glade Stalker** after ranger training. |
| cavalry | **Elk Rider** | Fast (2.3), armour 3. After **The Wild Hunt** they become **Wild Hunters** and can cast Entangle. |
| siege | **Stoneroot** | A walking stone-tree: 150 hp, armour 2, range 7, hits for 70. |
| caster | **Druid** | Spells: **Entangle**, then **Thicket** (spell2) and **Wild Growth** (spell3). |
| `warden` (new) | **Green Warden** | Hero, trained at the Elder Oak (tier 2). Only one at a time. Casts **Wake the Wood**. |
| `treant` (new) | **Woken Oak** | Summoned by the Warden: 190 hp, fights for 30 seconds, then sleeps again. |
| tower | **Briar Ward** | Built with its weapon (no upgrades). Its roots strike and hold a foe in place for 2.2 seconds. |
| `grove` (new) | **Grove** | Economy (see below). |
| `thicket` (new) | **Thicket** | A druid's thorn wall, 1×1 tiles, 90 hp each, withers after about 25 seconds. |

What each mechanic does in the code:

- **A living base.** A Seedtender pays, plants a seed and walks on. The site grows by itself at 0.8× the normal build speed in the open, rising to 1.6× with many trees within three tiles (`growthRate`). The art grows with it: a seed mound, then a half-grown shape, never a scaffold. Once grown, a Thornwild building left alone for six seconds heals 0.6% of its health a second.
- **Forest walkers.** Thornwild land units path through woods: a third pathfinder, `woodPath`, where a tree tile costs 1.5. Shared flow fields are keyed `wood`. In the trees they move at 70% speed and are **concealed**: enemies can't see, target or auto-acquire them. They are found by detectors, towers in sight range, or any enemy unit within 1.6 tiles. A walker who strikes is revealed for 3 seconds. Your own hidden units draw faintly.
- **Roots.** The Briar Ward and Entangle root land units (`rootedUntil`): rooted units can't move but can still fight. **Entangle** (70 mana) roots every foe in 1.8 tiles for 4 seconds and deals 10 damage. **Thicket** (80 mana) grows thorn tiles over open ground within about 1.8 tiles, bridges included, but never on a unit; it refunds its mana if there's no room. **Wild Growth** (110 mana) heals allies in the area 9 hp a second for 6 seconds.
- **Twilight.** At dusk and dawn (`game.phase`), Thornwild units move ×1.2 and see ×1.3. Full day and full night are neutral for them.
- **The Green Warden.** **Wake the Wood** (100 mana) wakes up to four trees within 4 tiles of the target point as Woken Oaks. With no trees in reach it refunds its mana.
- **Economy.** **Groves** (450 gold, 2×2) are planted within 5 tiles of a gold vein or mine works (3.8 gold/s), or of ley stones or a ley well (0.28 aether/s), whoever owns the site. They need no crew, and up to two groves can draw on one site. The Thornwild **never claim villages**. Their presence contests a capture, and standing alone at a village a foe holds sets it free (it goes back to neutral). They still raise mine works and ley wells.

**The AI** (`WildPlan`):
- Plants groves beside its own works and wells and beside free sites near home.
- Rallies new troops in a deep wood between home and the enemy.
- Strikes outnumbered: a wave goes at 0.62× the foe's army (0.54× at dusk or dawn), where the other peoples wait for 0.75×. Without that, the Thornwild never attacked.
- Times waves to twilight: a wave that is ready close to dusk or dawn waits for it, and one that is three-quarters ready at twilight goes anyway.
- Raises the Green Warden early and has her wake trees in fights.
- Has druids entangle clumps (or cavalry and siege), mend hurt knots with Wild Growth, and grow thickets across a column closing on the hall.
- Frees foe-held villages instead of claiming neutral ones.

**Balance log.** Early runs used `?sim=6`; from the second table on, `tools/balance.mjs`, 24 fixed-seed games, normal, max 60 minutes. A 24-game set swings about ±2.5 wins on noise alone.

| Step (6-game sims) | Lionguard–Thornwild | Tuskborn–Thornwild |
|---|---|---|
| First pass: groves 3.5 gold, three a site, AI planting up to 14 | 0–6 | (not run) |
| Groves 2 gold, two a site, cost 450 | 4–2 | 4–2 |
| Warden needs the Elder Oak (her retraining cost the tier-up gold) | (not run) | 4–1, 1 timeout |

| Step (balance.mjs, 24 games) | Lionguard–Thornwild | Tuskborn–Thornwild |
|---|---|---|
| main's 0.9×-foe wave gate: the Thornwild never attacked | 0–10 (coordinator's run) | — |
| `matchShare`, cheaper and tougher tier-I (Briarkin armour 3, 400 gold; Thorn Archer 45 hp, 325; Elk Rider 100 hp, 550), no wave staging (it lengthened games) | 7–4, 1 timeout (12 games) | 8–4 (12 games) |
| Rune Trap cut to two runes at 22 (horn–wild was 16–8 with three runes at 30, 11–11 with none) | 16–8 | 13–10 |
| Groves 3.3 → 4.0 gold | 8–15 | 8–13 |
| **Groves 3.8** (on main with high ground and formations) | **10–13**, 1 timeout | **12–11**, 1 timeout |

Note: the loser always shows tier 1 at the end of a run. That's because its keep or castle is razed by then, not because it never teched.

## Ultimate (built): Old Rowan Walks (StarCraft II Mothership)

Old Rowan of the Low Brake, the heartwood druid who speaks once a season, uproots, and his glade walks with him. Called at the Mother Tree; 2000 gold + 500 aether, 2 supply. One at a time (`rowan`, Plate/Blade).
- 1600 hp, armour 5, speed 0.7. Root slams (30, splash 1.2).
- **Cloak field:** twice a second, every Thornwild soldier within 4 tiles of him is marked as under his glade (`gladeUntil`), so `Unit.inWoods` holds and it is concealed anywhere, under the forest's rules. He walks the open ground himself (not a forest walker), so he is never hidden.
- **Gather to the Glade** (`recall`, 120 aether, about once every two minutes): every Thornwild soldier within 6 tiles of the mark sinks into the ground and rises in rings around Rowan 3 s later, on open land; refunds if none of his are there.
- **Counter:** Rowan is never hidden and takes double damage from fire (the shared fire tag, `src/core/fire.ts`). One Ornithopter or Skull Balloon over the field shows everything under it.

AI (`RowanPlan` in `src/ai/ChampionAI.ts`): calls him at the Mother Tree; facing foes it has seen, he gathers a far-off band of six or more. Art: art-audit's walking rowan (monsters.ts).

## Homage (built): Eat a Tree (Warcraft III ancients)

A Stoneroot casts **Feed on the Wood** (`eattree`, 60 of its 100 aether): it eats the nearest tree within 1.5 tiles (`Game.fellTree`) and mends 40% of its health. The tree is gone for good, so feeding thins the woods they hide in. The AI feeds a Stoneroot below half its health that stands by a tree.

## Counters and weaknesses

- **Detectors:** towers, Ornithopters and Skull Balloons see into the woods.
- **Open ground** strips their main trick, and a wide clearing is a wall to them.
- **Fire** hurts Old Rowan double.
- **Full day and full night** are neutral for them: the Lionguard's day and the Tuskborn's night are both bad hours to start a fight.

## Look and sound

- **Palette:** moss-green team colour, lichen accent, bark, berry-red and pale ash.
- **Silhouettes:** rounded and organic. Hoods, antlers, straw hats on the Seedtenders, and buildings that are trees (never scaffolds).
- **Voice:** soft, unhurried, a little too calm ("The wood listens." "As the root grows."). See [lore/THORNWILD.md](../lore/THORNWILD.md#how-they-sound).

## Open questions

- Art is owned by the art session. Shipyard-line buildings still borrow Tuskborn art.
- The menu's key art shows only two peoples.
- No recorded Thornwild voice clips.
- Balance rests on small samples. Long games (timeouts at 50 minutes) hide the result of most Lionguard–Thornwild games.
