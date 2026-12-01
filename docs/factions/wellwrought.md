# The Wellwrought (`well`)

Owner: the Wellwrought builder session. Status: designed, not built. Numbers here are starting points, written before the pacing pass as the other overrides are; once built, `src/core/defs.ts` holds them.

> **Few, costly stone machines on a ley power grid: cut the grid and the army loses its teeth.**

**Play style:** tech and magic. A handful of very tough constructs, an aether-heavy economy, and a base that only works where its power reaches.

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/WELLWROUGHT.md](../lore/WELLWROUGHT.md).

- **Reaching for godhood, and refusing:** the Wellwright council drank the Crown to become gods and broke the world. The Undrunk are the apprentices who said no; their whole ethic is "draw, don't drink".
- **Magic as infrastructure:** the ley as a utility grid, wells as plumbing, conduits as hand-laid ley lines.
- **Essences and weddings:** an essence is a *set*, **laid** into the breastbone like a foundation stone. The council were all **wedded** bearers; it didn't help.
- **Ranks with a cost:** rubble, coursed, dressed, keyed, capstone, crowned (said with distaste). Ashlar is capstone (Gold), six hundred years old and awake for barely two; when she falls she shatters and her stone takes her back.
- **The coin of the awakened:** the Undrunk keep their accounts in ley crystal, by the slab, and think gold is for people who can't measure.
- **Dry humour in dark places:** "Someone has built a well wrong. Again."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **StarCraft II's pylons** (the grid).
- **Total Annihilation's Commander** (Ashlar).
- **Command & Conquer's harvester** (the Drawer).
- **Protoss-style** few-but-elite armies.

## Lore fit

When the last council drank the Crown, a few hundred apprentices refused, one sworn to each ley stone by custom. They are the **Undrunk**. They bound themselves into their stones to wait, and their **wrought** (stone-and-bronze constructs built to tend the wells) kept walking the empty Vale for six centuries, mending stones nobody used. That is why the stones still stand; but a stone only gathers aether, and only a living hand can draw it, so the Vale soured anyway. The Swell warmed the stones and woke the Undrunk.

- **They want** every well in the Vale sealed and drawn properly, by them.
- **Their rival is** the Chapel of Light, which wants the same thing, so the Lionguard hate them most.
- **They hate** the Rimebound, who want the Vale's magic burned and whose Mouth waited at the crack the council made.
- **They pity** the Thornwild, their oldest kin.
- **They think** everyone else is a plumbing disaster.

How the mechanics read in lore:
- The **Undrunk Cloister** is built over a stone and wakes its sleeper: each caster trained is one fewer asleep.
- **Call the Storm:** Ashlar can't summon Thurl. She vents every sluice on the nearest stones at once; the plume draws the Cold, the Cold presses, and Thurl comes to fight it. It's the most dangerous thing an Undrunk does.
- **Shattering:** when Ashlar falls she burns everything she holds at once, and her stone takes her back to rebuild her. While it does, her grid is dark.

## Core mechanics (`src/core/Well.ts`)

1. **The grid.** Their buildings, other than the hall, mine works, ley wells and conduits, must be placed within 6 tiles of a **powered node**.
   - Nodes are halls, ley wells and **Conduits** (new, 1×1, 150 gold, 120 hp).
   - A conduit is powered when it is within 8 tiles of another powered node, in a chain back to a hall or a ley well. The grid is a flood fill, recomputed only when a node is built or dies.
   - An unpowered building pauses its production and research, and its weapon falls silent.
2. **Wrought, not born.** Combat units are constructs.
   - They take supply from power, not farms: each hall gives 6 and each ley well 8. There are **no farms**.
   - They never heal on their own; Tenders repair them like buildings (a new repair-a-unit order).
   - They leave no corpses.
3. **Overcharge.** During a ley storm, their units move and strike 25% harder, their towers never misfire, and their wells pay ×3 instead of ×2.

**Economy:** units cost about half the usual gold plus a lot of aether, and ley wells pay +50% for them. Every well is also grid, so every well is a target.

**Night:** neutral. **Magic:** engineered (wards, siphons, undertows). **Map twist:** they own the **ley storm**.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Tender | An apprentice in a leather apron. Builds, and repairs buildings and wrought (wrought at 2×). |
| `melee` | Pier Guard | A stone soldier: 140 hp, armour 6, speed 1.1, 350 gold + 40 aether. |
| `ranged` | Spout | Scalding ley-water that hits every foe in a 3-tile line. Range 4, slow. |
| `cavalry` | Strider | A long-legged bronze walker. Speed 2.2, hits air and ground, light armour. |
| `siege` | Ley Lance | A beam with range 8 whose damage climbs ×1 → ×3 over 4 s on one target. |
| `caster` | Undrunk | **Ward** (allies in 1.5 tiles absorb the next 60), **Siphon** (spell2: drains 50 aether from each foe caster in 2 tiles), **Undertow** (spell3: drags foes in 2.5 tiles to the centre). |
| `golem` (new) | Cistern Golem | 600 hp, armour 8, slow, from the Golem Pit. A walking powered node (6 tiles) that refills nearby Undrunk from its 200-aether store. |
| `air`, `scout`, `sapper` | Kite Engine, Sounding Kite, Burst Cistern | Shared stats. |

**Buildings and defences.** Wellhouse → Undercroft → Council Seat; Conduit; Cistern (`leywell`); Sluice Works (`mineworks`); Wrighting Floor (`barracks`); Mason's Lodge (`mill`); Bronze Kiln (`smith`); Strider Gantry (`stables`); Undrunk Cloister (`arcane`); Kite Loft (`aviary`); Golem Pit (`workshop`). No `farm`, no `chapel`.
- **Spillgate** (`tower`): a 2×2 beam tower with range 8, 1 aether a shot, dark when unpowered or dry.
- **Coping Wall** (`wall`): carries power, so a wall run counts as a conduit chain.

## Champion and ultimate: Councillor Ashlar, the Commander (Total Annihilation)

The last Undrunk councillor **starts the game on the field** beside the Wellhouse.
- She builds anything a Tender can at 4× speed, repairs wrought at 3 hp/s, and fires a weak bolt (range 4). 900 hp, armour 5, speed 1.2.
- **Sluice Lance** (the D-gun): a 2-tile-wide blast in a 5-tile line that deals 400 to every ground unit in it. 60 aether, recharges in 20 s.
- **Call the Storm:** the next ley storm begins in 20 s, announced to all as usual. Once per 8 minutes.
- **When she falls** she shatters: 600 to everything within 5 tiles, friend and foe, and every Wellwrought building is **unpowered for 90 s**. She can be re-woken at the Council Seat after 4 minutes (1500 gold + 400 aether).

## Homage: the Drawer (C&C harvester)

A slow construct that fills at ley stones and at the aether puddles a ley storm leaves behind, and walks the aether home to a Cistern. Their aether rides on it.

## Counters and weaknesses

- **Cut the conduits.** A broken chain silences everything beyond it.
- **Swarm them:** very few units, slow to replace, and no healing without Tenders.
- **Kill Ashlar from range:** more than 5 tiles off, out of her death-burst.
- **Raid wells and Drawers:** their aether and their supply.

## AI plan

Its own plan file beside `src/ai/WildAI.ts`:
- lay conduits along safe lines and keep a spare chain;
- hold the army until a ley storm, then strike;
- park the Cistern Golem behind the line as a power backup;
- keep Ashlar building and out of fights.

## Look and sound

- **Palette:** pale limestone and verdigris bronze, with cyan aether in the seams. Faction colour verdigris `0x2f9c8f`, accent pale stone `0xd8d0b8`.
- **Silhouettes:** square, arched and symmetrical. Ducts and sluice-gates; wrought are blocky with a glowing slot for a face.
- **Voice:** the wrought speak in tones. The Tenders and the Undrunk talk like engineers at a sluice: "Flow is good." "Pressure holding." "Someone has built a well wrong. Again." Undrunk take mason's words as names: Ashlar, Corbel, Plinth, Lintel, Coping, Culvert, Sett, Quoin. The player is the **Keeper**.

## Open questions

- Should the grid also be the design's old "ley power" for every people, or stay theirs alone? (Theirs alone keeps it an identity.)
- Supply from wells could choke them early: does the hall's 6 cover the opening?
