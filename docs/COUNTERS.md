# The counter web

RTS-GAPS #2. Before this, the only difference between weapons was the basic/piercing split, so the
best army was simply the biggest one and the AI's random mix was as good as any. Now every unit
wears an **armour class** and strikes with a **damage kind**, and one small table decides how hard
each kind bites each class. The aim is that every army has one hard counter and one soft one, and a
mixed army beats a pure one.

The data is in `src/core/defs.ts` (`COUNTER`, `UNIT_CLASS`, and the `armourClass` / `damageKind`
fields of `UnitDef`). It is applied once, in `Combat.roll`, which every unit's and tower's weapon goes
through. The HUD's tooltips and the codex read the same fields.

## Classes and kinds

**Armour** (what a unit wears):

- **Light**: cloth, leather or nothing. Workers, archers, casters, siege engines, fliers and
  quick beasts.
- **Mail**: the line. Infantry, and anything that has to hold a fight hand to hand.
- **Plate**: heavy horse, champions, trolls and the big Unfired.
- **Fortified**: every building and wall.

**Damage** (what a weapon does):

- **Blade**: swords, axes, tusks, teeth and clubs. Melee.
- **Pierce**: arrows, spears, crossbow bolts. Most missiles, and arrow towers.
- **Siege**: boulders, cannon, powder and the Cold Maw's bite.
- **Ley**: aether loosed as a weapon. Casters' bolts, drake fire and the Rime Spire.

Spells (Ashby's Fire, Frostfall, Steal Warmth and the rest) deal their stated damage and sit
outside the web; so does a sapper's blast.

## The table

Multipliers on a weapon's damage, after armour points are taken off:

| | Light | Mail | Plate | Fortified |
|---|---|---|---|---|
| **Blade** | **1.25** | 0.75 | 1 | 0.75 |
| **Pierce** | **1.25** | **1.25** | 0.5 | 0.5 |
| **Siege** | 0.75 | 1 | **1.25** | **1.5** |
| **Ley** | 1 | 1 | **1.5** | 0.5 |

Read it by row: Blade runs down the light troops; Pierce shreds anything not in plate; Siege
breaks buildings and heavy, slow things; Ley burns through plate. Read it by column: Light dies to
blades and arrows; Mail shrugs off blades but not arrows; Plate shrugs off arrows but not magic or
siege; Fortified falls only to siege.

## The loop

| Role | Wears / strikes | Beats | Hard counter | Soft counter |
|---|---|---|---|---|
| Infantry | Mail / Blade | Cavalry (takes 0.75 from them, deals 1), siege engines, casters | Archers (Pierce ×1.25) | Siege splash |
| Archers | Light / Pierce | Infantry, fliers, casters, light raiders | Cavalry (Blade ×1.25, takes Pierce ×0.5) | Other archers, Outriders |
| Cavalry | Plate / Blade | Archers, casters, siege engines | Casters (Ley ×1.5) | Infantry, siege (×1.25) |
| Casters | Light / Ley | Cavalry, champions, plate heavies | Cavalry raids (Blade ×1.25) | Archers |
| Siege | Light / Siege | Buildings, clumped heavies | Cavalry (Blade ×1.25) | Archers |
| Fliers | Light / Ley | Plate | Archers and arrow towers | Casters |

So an all-cavalry army loses to casters behind infantry, an all-archer army to cavalry, an
all-infantry army to archers, and a plate army to casters, and none of them takes a town without
siege.

## Who sits where

The shared roster (Lionguard and Tuskborn today, and any key a people doesn't override):

| Key | Armour | Damage |
|---|---|---|
| `worker` | Light | Blade |
| `melee` | Mail | Blade |
| `ranged` | Light | Pierce |
| `cavalry` | Plate | Blade |
| `siege` | Light | Siege |
| `caster` | Light | Ley |
| `air` | Light | Ley |
| `sapper`, `scout` | Light | Siege, none |
| champions (`warden`, `captain`, `hild`), `troll`, `treant`, `lairbreaker`, `wearer` | Plate | Blade |
| `warg` | Light | Blade |
| Towers | Fortified | Guard Tower: Pierce; Cannon Tower: Siege |

Each people's own placements, set in its `FACTION_UNITS` overrides:

- **Lionguard:** the shared roster: a Mail line, Plate knights, Light bows. Their weakness is magic
  on their knights; their Wardstone answers it.
- **Tuskborn:** the shared roster. Cheap Mail bodies and Plate Tusk Riders: archers carve the line
  and casters burn the riders.
- **Thornwild:** the **Elk Rider is Mail** (quick, not heavy), so their army has no plate until
  the Warden and the **Stoneroot (Plate / Siege)**, a hardy beast that shrugs off arrows. Archers
  are their hard counter; their Briar Ward strikes with **Blade**.
- **Wellwrought** (their builder sets these): a plate army. **Pier Guard Plate / Blade**,
  **Spout Light / Ley**, **Strider Mail / Pierce**, **Ley Lance Light / Siege**, **Undrunk Light / Ley**,
  **Cistern Golem Plate / Siege**, Spillgate Ley. Casters are the hard counter and swarms of
  archers the soft one ("swarm them").
- **Rimebound:** **Barrow Hounds Light / Blade** (two cheap biters), **Cold Maw Plate / Siege**,
  **Wearer Plate / Blade**, **the Mouth's Hand Plate / Siege**, Rime Spire **Ley**. Their heavies want
  casters against them, and every spell cast feeds them: the counter costs.
- **Free Companies:** **Outrider Light / Pierce** (a horse archer that hunts light troops, and dies
  to archers in turn), **Lairbreaker Plate / Blade**, the hired **Hill Troll Plate** and **Warg Light**,
  the Watch Wagon **Pierce**, and a packed **Camp Wagon is Mail**, a soft target for archers.

## For the AI

The AI reads the same table: `counterScore(kind, cls)` in `defs.ts` gives the multiplier, and
`bestAgainst(f, keys, foes)` picks which of a list of trainable unit keys does the most against a
scouted mix of armour classes. Scouting and choosing what to build are the AI's (`src/ai/AI.ts`).
