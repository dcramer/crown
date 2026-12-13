# The Night Elms (`wild`), once the Thornwild

Owner: the asymmetry session until another session takes it (the AI-design session owns `src/ai/WildAI.ts`). Status: **rebuilt as the Night Elms and playable** (2026-12-02): Whisps, uprooting ancients, Moonwells, Shademeld, the Druid of the Clause's bear shape, the Hippogriff and Starfell. Champion: the Green Warden. Ultimate: the Priestess of the Gloam's Starfell. Numbers live in `src/core/defs.ts` and `ELMS` in `src/core/Elms.ts`; mechanics in `src/core/Wild.ts` (the night, living buildings, roots, Eat a Tree) and `src/core/Elms.ts` (Moonwells, Whisps at the trees, Detonate, Starfell). Uprooting is the Free Companies' pack and unpack (`src/core/Companies.ts`).

> **The old wood walks after dark: they hide in the trees, rest their lights in the branches, and bring the stars down.**

**Play style:** ambush and the night. A living base that grows, heals and walks, an army that vanishes into any wood by day and anywhere by night, and an ultimate that rains on a clump.

## The redesign: the Night Elms, a Warcraft III homage (approved 2026-12-01)

The user approved one classic RTS per people (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). The Thornwild become **the Night Elms**: the old wood that walks after dark. They keep the Hush, their bargains and their grudges. Built 2026-12-02: "Core mechanics (built)" below is how it plays.

**Core rules**
1. **Whisps.** Floating lights for workers. They crew Entangled Veins (their mine works) like anyone's crew. A Whisp parked at a tree draws a little aether from it without felling it. A Whisp can **Detonate**, spending itself to drain the aether of every foe within 2 tiles and send summoned units home.
2. **Ancients uproot.** The seat (the Tree of Strife, Aches or Grudges), the Ancients of Woes, Lure and Wynd and the Ancient Prosecutor can **Uproot** into a slow melee walker that can **Eat a Tree** (built) to mend, then **Root** again anywhere in 5 s. Its queue pauses while it walks. This reuses the Companies' pack and unpack (`Companies.packed`).
3. **Moonwells.** They replace farms: 6 supply each, plus a store that tops up the health and aether of their own units nearby, and the health of their ancients, rooted or walking. The store fills twice as fast at night.
4. **They own the night, and only they.** No night sight penalty, and no other people keeps its sight after dark. At night, a Night Elm who stands still for 1.5 s is hidden anywhere (**Shademeld**) until it moves or strikes; a cast gives it away for 3 s. In the woods they hide at any hour (built).
5. **Starfell** (the user's choice of ultimate, 2026-12-01). The **Priestess of the Gloam**, a mounted archer and their ultimate, from the Tree of Grudges, channels Starfell: 45 damage every 1.5 s to every foe unit within 7 tiles for up to 25 s, through armour and never to buildings. She can't move while it falls, and 150 damage breaks it. The sky darkens 2 s before the first star, for everyone.

6. **The Druid of the Clause takes bear shape** once the seat is a Tree of Aches: two seconds either way, a tougher, slower brawler that is too big to hide.
7. **The Hippogriff** is their flier, and strikes fliers only.

**Keeps:** living buildings that grow and heal; forest walking and woods cover; the Green Warden (their champion) and Wake the Wood; Entangle, Thicket, Eat a Tree.
**Drops:** Groves (Whisps on trees replace them); the twilight bonus (the whole night is theirs); Old Rowan, his cloak field and recall (his walking-tree art goes to the uprooted ancients); the Rotbloom and the Rot Garden (the user's call, 2026-12-02: the Night Owl comes from the Ancient of Wynd).

**Gathering** (the user, 2026-12-07: each people gathers as its homage does, and the peoples differ): **stay at the resource.** Whisps enter the Entangled Vein and draw its gold from inside, as Warcraft III's wisps work an entangled mine; nobody walks a load. Since nobody walks a load, the Vein yields more on its own than anyone's mine works: 8 gold base, against 7 (9 in balance round 8 and 10 in round 9, when the Night Elms earned least; back to 8 in round 10, once their AI saved for the Hauntresses it had been starving and they won two games in three).

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Thornwild | **The Night Elms** | the night elves |
| Worker | Seedtender | **Whisp** | the wisp |
| Melee | Briarkin | **Druid of the Clause**, and in bear shape the **Bear of the Clause** (the fey keep every clause) | the druid of the claw |
| Ranged | Thorn Archer | **Sentinel** | the archer |
| Cavalry | Elk Rider | **Hauntress** (bouncing glaive) | the huntress |
| Siege | Stoneroot | **Mountain Gaunt** (still eats trees) | the mountain giant |
| Caster | Druid | **Druid of the Talion** (an eye for an eye: they keep grudges) | the caster druid |
| Air · scout | Moss Drake · Night Owl | **Hippogriff · Night Owl** | the hippogryph |
| Sapper · workshop | Rotbloom · Rot Garden | (none) | |
| Seat and tiers | Heart Oak → Elder Oak → Mother Tree | **Tree of Strife → Tree of Aches → Tree of Grudges** | tree of life, ages, eternity |
| Supply | Berry Bower | **Moonwell** | the moon well |
| Ley well | Moonwell | **Wellspring** | |
| Mine works | Rootdelve | **Entangled Vein** | the entangled mine |
| Barracks · arcane · aviary | Hunting Lodge · Moonwell Circle · Drake Hollow | **Ancient of Woes · Ancient of Lure · Ancient of Wynd** | the ancients |
| Tower | Briar Ward | **Ancient Prosecutor** (it holds a grudge, and a foe) | the protector |
| Forge · stables · chapel | Thornwright · Elk Paddock · Standing Stones | **Haunter's Hall · Nightsabre Den · Altar of Elderly** (named after the build) | the hunter's hall, the altar of elders |
| Hiding | (woods cover) | **Shademeld** | shadowmeld |
| Champion | Green Warden | **Green Warden** (kept) | the keeper of the grove |
| Ultimate | Old Rowan Walks | **Priestess of the Gloam: Starfell** | the priestess's ultimate |

**Economy:** Entangled Veins worked by Whisps (dry); Wellsprings plus Whisps in the woods for aether; Moonwells for supply.
**Counters:** push by day with detectors; fire (an uprooted ancient takes double); kill Whisps in the woods; open ground; rush the Priestess while she channels.
**AI plan:** Whisps to the woods near home; uproot ancients to meet a rush or a raid, or to mend by eating a tree, and root them after; waves at nightfall from Shademeld lines; Starfell on a clump of five or more (three with her aether full), with the Warden waking trees beside it; Detonate among foe casters; the hurt to a Moonwell; gold put by for the Priestess.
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

- **Warcraft III's night elves:** wisps that gather from trees without felling them and detonate, ancients that uproot, walk and eat trees, moon wells, shadowmeld, the priestess's falling stars.
- **The Zerg:** a base that grows rather than gets built.

## Lore fit

They were here first, in every wood, through the Sundering: they don't tell that story because they were there ([WORLD §7](../lore/WORLD.md#7-a-history-of-the-sundered-vale)). They watch to see which of the newcomers makes the bigger mess.

- They **never claim villages**; they free them. (The Wellwright ruins are stone, not people: those they take like anyone.)
- **They hate** anyone who cuts trees: everyone, but the Lionguard most (stone and engineering).
- **They are kin to the Wellwrought**, and both sides know it: the Wellwrights were wildfolk who chose stone over root ([lore/THORNWILD.md](../lore/THORNWILD.md#their-secret-about-the-sundering)). Neither brings it up.
- **They fear** the Rimebound: frost on the roots is the one thing a wood can't wait out.

## Core mechanics (built)

**How it's built.** All the peoples share unit and building *keys*, so the tech tree, HUD and AI stay one system. A people's own stats, costs and rosters are overrides merged on top (`FACTION_UNITS`, `FACTION_BUILDINGS`, `unitDef`, `buildingDef` in `src/core/defs.ts`). Three keys are their own: `ancient` (an uprooted ancient), `priestess` (the Priestess of the Gloam) and `bear` (the Druid of the Clause in bear shape).

| Key | Night Elms | Notes |
|---|---|---|
| worker | **Whisp** | Builds (plants and walks on), crews Entangled Veins, rests in trees for aether, can **Detonate**. |
| melee | **Druid of the Clause** | Quick (1.55), armour 3, 400 gold. Takes bear shape (the `morph` command). |
| `bear` | **Bear of the Clause** | Shifted into, never trained (`Elms.shift`, 2 s either way, the Tree of Aches first): 115 hp, armour 4, plate, 9+3, speed 1.25. Doesn't walk or hide in the woods, nor meld. The smith's melee and armour upgrades count. |
| ranged | **Sentinel** | 45 hp, 315 gold. **Glade Stalker** after ranger training. |
| cavalry | **Hauntress** | Fast (2.3), mail. Her **moon glaive** leaps from its mark to two more foes within 2.5 tiles, at 0.6 and then 0.36 of the blow (`Wild.moonGlaive`). **Wild Hunters** with Entangle after The Wild Hunt. |
| siege | **Mountain Gaunt** | 150 hp, armour 2, range 7, hits for 70; can **Eat a Tree**. |
| caster | **Druid of the Talion** | **Entangle**, then **Thicket** and **Wild Growth**. |
| air | **Hippogriff** | Strikes fliers only: 90 hp, armour 2, claws 14+4 at 1.5 tiles, speed 2.6, 900 gold + 100 aether; the Ancient of Wynd and the Tree of Grudges. |
| scout | **Night Owl** | From the Ancient of Wynd (which they may raise from the Tree of Aches), since there is no workshop. |
| `warden` | **Green Warden** | Their champion, from the Tree of Aches. **Wake the Wood**. |
| `treant` | **Woken Oak** | Woken by the Warden for 30 s. |
| `ancient` | **Uprooted Ancient** | A seat, Ancient of Woes, of Lure or of Wynd, or Prosecutor walking: 0.6 speed, its building's health, melee 18+4, fortified, fire does double. Eats a tree. |
| `priestess` | **Priestess of the Gloam** | Their ultimate, from the Tree of Grudges: 750 hp, a mounted archer (range 5), 2000 gold + 500 aether, 2 supply, one at a time. **Starfell**. |
| farm | **Moonwell** | 6 supply and a store (below). |
| tower | **Ancient Prosecutor** | Built with its weapon; its roots hold a foe for 2.2 s. |

What each mechanic does in the code:

- **Whisps at the trees** (`Elms.whispAether`). Each second, every Whisp standing idle on a tree tile (they walk the woods) draws 0.12 aether for its side; each tree counts once, up to 10 trees a side. The tree is never felled. They crew Entangled Veins like anyone's workers (the veins run dry).
- **Detonate** (`Elms.detonate`, no aether). The Whisp bursts: every foe unit within 2 tiles with aether (a caster, a champion, anything) loses all of it, and every foe summoned thing (a Woken Oak, the Borrowed Dead) goes home at once. The Whisp dies. On the HUD it takes the spell slot of a selected Whisp (one at a time).
- **Ancients uproot** (`Companies.pack` and `unpack`, the `pack` and `unpack` commands). The Tree of Strife, Aches and Grudges, the Ancients of Woes, Lure and Wynd and the Ancient Prosecutor can **Uproot** (2 s) into an `ancient` that carries the building, its health, queue and rally. Its work waits while it walks. **Root** sends it to a spot and it stands again in 5 s (it doesn't regrow faster near trees while rooting). A seat on the move levies no tax and gives no supply.
- **Moonwells** (`Elms.moonwells`). A grown Moonwell gives 6 supply and holds a store of up to 300 (it starts at 100). It gathers 1.2 a second, 2.4 at night. Once a second it gives every own unit within 4 tiles of its edge up to 10 health and 5 aether, and every grown ancient there (the seat, the Ancients, the Prosecutor, an uprooted walker) up to 10 health, paid point for point from the store.
- **The night is theirs.** No night sight penalty (`nightEyed`). **Shademeld** (`shademeld`): after dark, a Night Elm on the ground (not an ancient) that has stood still 1.5 s is concealed anywhere, as under the trees: found only by a named detector in sight (the Empire's Watch, Guard and Bombard towers, the Gnash Lookout while powered, the Rimeswarm's Shrunken Colony while rooted, a scout that detects such as the Night Owl, the Oversneer; no other tower) or by a foe within 1.6 tiles; a blow or a cast reveals it for 3 s (`CAST_SEEN`), and moving ends it. A bear and an ancient are too big to meld. The night text (the dusk notice, the Field Manual) tells a Night Elm player the dark is theirs.
- **Woods cover** (built, kept). Land units path through woods (`woodPath`, a tree tile costs 1.5), move at 70% in them and are concealed under the trees.
- **Living buildings** (built, kept). A planted building grows by itself at 0.8× (to 1.6× with trees within three tiles) and mends 0.6% a second once left alone for 6 s.
- **Roots, Thicket, Wild Growth, Wake the Wood, Eat a Tree** (built, kept): as before; Eat a Tree (60 aether) fells the nearest tree within 1.5 tiles and mends 40%.
- **Starfell** (`Elms.starfell`, 150 aether). Every side is told and sees the ground around her; the sky darkens over 2 s for everyone (`Elms.dark`, read by the night grade). Then every 1.5 s, for up to 25 s, every foe unit within 7 tiles of her takes 45, straight through its armour; buildings take nothing. She can't move meanwhile (held as if stunned, and she doesn't shoot); an order to move ends it, and so does 150 damage taken since it began.
- **Bear shape** (`Elms.shift`, the `morph` command, the HUD's Bear Shape and Druid Shape): the druid is swapped for a `bear` in place with the same share of wounds and held still 2 s; back the same way.
- **The Hippogriff** (`air`, an override): claws, `hitsGround: false`.
- **Dropped:** groves, the twilight bonus, Old Rowan with his cloak field and Gather to the Glade, the Rotbloom and the Rot Garden.

**The AI** (`WildPlan`, minimal hooks for the AI-design session):
- Rests a few Whisps (two, one more every five minutes, up to ten) in trees within 13 tiles of the hall, training a spare Whisp for it once the army is going.
- Waits in a deep wood between the homes; strikes outnumbered (0.62× the foe), at 0.47× after dark, and holds a wave that is ready within 80 s of nightfall.
- Uproots when walking pays, up to two walking: a rush at home (four or more foe soldiers within 16 tiles of the seat) brings out the Ancient of Woes or a Prosecutor near the seat; an ancient a raid is hitting (two or more foes beside it) steps out to fight; one under 45% with no foe within 15 tiles and trees beside it uproots to eat one (one a minute), walking up to six tiles to the tree. Each roots again where it stands once its foes have gone.
- Puts the Priestess's 2000 gold by once the Tree of Grudges stands (`reserve`), trains her as soon as the aether is there, and calls Starfell on five or more foes in reach, or three once her aether is full (she shoots from five tiles back, so six inside her stars seldom happens); with the Warden a short walk off (9 to 24 tiles) she holds the stars up to 6 s while the Warden comes. The Warden keeps by her while her stars are ready and wakes the wood beside the fall.
- Raises the Green Warden; druids entangle, mend and wall off as before.
- A push that sets out after dark leaves from the Shademeld line it held in the wood. After dark, a Sentinel or Hauntress closing on a foe stops just out of reach and stands 3 s to meld, so its first shots come from the shade, then goes on.
- Soldiers under 60% health, out of the fight and not out on a push, walk to the nearest Moonwell with light left, up to six at a time.
- Once the foe fields a caster, one Whisp walks a few tiles behind the army while it pushes: an idle one, else one out of a crew (late on, every hand is at work). The economy leaves it alone (`Plan.errand`). It, or any idle Whisp within 30 tiles, runs in and Detonates where a burst is worth a Whisp: a summoned thing counts one, aether a sixtieth a point (a champion or caster with 60 aether is enough).
- Druids of the Clause take bear shape when a foe is within 5 tiles; a bear shifts back to meld only at night, idle, 20 s after its last wound and with no foe within 12 tiles.
- With more than 800 aether banked, rests no Whisps in the trees, claims and crews no more Wellsprings, and moves the Wellsprings' Whisps to veins with room (`aetherWanted`): its gold can't follow that much aether out, so the hands go to gold.
- Raises the Ancient of Wynd once it has seen three foe fliers, and Hippogriffs while they fly.

**Measured.** Rules tests in `tests/elms.test.ts`; the determinism check's "Night Elms ambush at night" plays Shademeld, a Moonwell, Whisps, Detonate, an uproot and root, Starfell and Eat a Tree, watched from either side. Usage counters for the AI gate (`src/core/usage.ts`), with what the AI did in 30-minute duels (`tools/ai-report.mjs --scenario duel,long --games 8 --max 30`, a game): `whisps.aether` (260), `whisps.detonated` (0.4), `ancients.uprooted` (2.4), `shademeld.struck` (22 blows from the shade), `bears.shifted` (86), `wood.woken` (6.4, the Warden's), `starfell.called` (2, the Priestess's), `starfell.warden` (1.5), and the AI's own `ai.nightWaves` (1.2), `ai.moonwellTrips` (0.4) and `ai.priestessRaised` (2.5). The floors sit under those numbers. In those duels the Night Elms won all five of their games against the Empire and the Rimeswarm and lost both to the Company: the AI's new habits moved the matchups, and the balance pass that waits on the six rebuilds should start from a fresh matrix.

**Baseline, not yet balanced** (the user's call: no balancing until every people is rebuilt). `tools/matrix.mjs`, 24 games a cell at build 3c052cab86b4 (after the Rimeswarm merge, before the Council and Empire), wild's wins first:

| | Vale | Winterfold | Marches | Waste | Crowned Ring |
|---|---|---|---|---|---|
| crown | 13–10 | 9–11 | 19–5 | 11–12 | |
| horn | 9–9 | 6–16 | 15–3 | | |
| well | | | | | 1–21 |
| rime | 7–16 | 13–9 | | | 3–17 |
| coin | 6–15 | 8–12 | | | 4–15 |

(The run stopped part-way; before the merge the Vale, the Marches and the Waste had well at 23–1, 22–2 and 23–1.) The Wellwrought outlast them: in long games (50 to 70 minutes) the Night Elms field the larger army and still lose. The first thing to try when balancing opens is income. With the Entangled Vein at five Whisps drawing 5 gold each, against four drawing 4, the Vale went from 1–23 to 17–7 against well, 21–3 against coin and 24–0 against horn: too much, so the answer is a smaller step.

**Balance log (the Thornwild).** Kept for history: early runs used `?sim=6`, then `tools/balance.mjs`, 24 fixed-seed games, normal, max 60 minutes.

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

## Champion (built): the Green Warden (Warcraft III's keeper of the grove)

The Green Warden walks out of the Tree of Aches (900 gold, 100 aether, one at a time) and **Wakes the Wood**: the trees around her target fight as Woken Oaks for 30 s. The AI keeps her beside the Priestess, so the oaks hold a clump under the stars.

## Ultimate (built): the Priestess of the Gloam, Starfell (Warcraft III's priestess)

She rides out of the Tree of Grudges on a pale great-cat when the wood has run out of patience. Starfell is described above. **Counter:** rush her while she channels (150 damage breaks it), or get more than seven tiles off: a side that sees the sky darken has two seconds to pull back.

## Homage (built): Eat a Tree and the walking ancients (Warcraft III ancients)

A Mountain Gaunt or an uprooted ancient casts **Eat a Tree** (`eattree`, 60 aether): it eats the nearest tree within 1.5 tiles (`Game.fellTree`) and mends 40% of its health. The tree is gone for good, so feeding thins the woods they hide in.

## Counters and weaknesses

- **Detectors:** only named ones see into the woods and through Shademeld: Night Owls and the other scouts that detect, the Oversneer, the Empire's tower line, the Gnash Lookout while its side has power, and the Rimeswarm's Shrunken Colony while rooted. An ordinary tower doesn't, so a side without one of these has to walk up to a hidden Elm.
- **Push by day:** Shademeld needs the dark; by day only the woods hide them.
- **Open ground** strips the woods' cover, and a wide clearing is a wall to them.
- **Fire:** an uprooted ancient takes double.
- **Kill Whisps in the woods:** they are the aether.
- **Rush the Priestess** while she channels.

## Look and sound

- **Palette:** moss-green team colour, lichen accent, bark, berry-red and pale ash.
- **Silhouettes:** rounded and organic. Hoods and antlers, Whisps as soft lights, the Priestess on a pale great-cat, and buildings that are trees (never scaffolds) and walk.
- **Voice:** soft, unhurried, a little too calm ("The wood listens." "As the root grows."). See [lore/THORNWILD.md](../lore/THORNWILD.md#how-they-sound).

## Open questions

- Art: most of the roster still wears Thornwild art (docs/factions/ART-TODO.md).
- No recorded Night Elm voice clips.
- Balance waits until all six peoples are rebuilt (the user's call). The baseline above was taken before the Hippogriff, the bear shape, the Rot Garden's removal and the AI's new habits, so it needs a fresh run when balancing opens.
