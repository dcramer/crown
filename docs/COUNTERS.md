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
- **Siege**: boulders, cannon and powder.
- **Ley**: aether loosed as a weapon. Casters' bolts, drake fire and the Rime Spire.

Spells (Ashby's Fire, Frostfall, Steal Warmth and the rest) deal their stated damage and sit
outside the web; so does a sapper's blast.

## The table

Multipliers on a weapon's damage, after armour points are taken off:

| | Light | Mail | Plate | Fortified |
|---|---|---|---|---|
| **Blade** | **1.15** | 1 | 1 | 1 |
| **Pierce** | **1.15** | 1 | 0.7 | 0.8 |
| **Siege** | 1 | 1 | **1.15** | **1.4** |
| **Ley** | 1 | 1 | **1.35** | 1 |

The numbers are gentle on purpose: until the AI scouts and trains counters (its owner is wiring
`counterValue` in), a harsh table only rewards whichever people's default mix happens to fit it. A
first cut at ±50% swung Lionguard–Tuskborn from 10–14 to 3–21, and a Pierce bonus against Mail
still handed the Tuskborn spears the Lionguard line (5–19). Arrows at ×0.6 and ley at ×0.75
against buildings made games 2–3 minutes longer, so only arrows lose a little there. Sharpen it
once the AI answers.

Read it by row: Blade and Pierce run down the light troops, and Pierce glances off plate and
stone; Siege breaks buildings and heavy, slow things; Ley burns through plate. Read it by column:
Light dies to blades and arrows; Mail is the even class, the line that nothing bites extra; Plate
shrugs off arrows but not magic or siege; Fortified falls fastest to siege.

## The loop

| Role | Wears / strikes | Beats | Hard counter | Soft counter |
|---|---|---|---|---|
| Infantry | Mail / Blade | Archers, casters, siege engines (Blade ×1.15) | Massed archers that kite it (even trade at range) | Siege splash, casters' area spells |
| Archers | Light / Pierce | Fliers, casters, light raiders | Cavalry (Blade ×1.15, takes Pierce ×0.7) | Infantry that closes, Outriders |
| Cavalry | Plate / Blade | Archers, casters, siege engines | Casters (Ley ×1.35) | Siege (×1.15), and infantry, which it can't out-trade |
| Casters | Light / Ley | Cavalry, champions, plate heavies | Cavalry raids (Blade ×1.15) | Archers |
| Siege | Light / Siege | Buildings, clumped heavies | Cavalry (Blade ×1.15) | Archers |
| Fliers | Light / Ley | Plate | Archers and arrow towers | Casters |

So an all-cavalry army loses to casters behind infantry, an all-archer army to cavalry, a
plate army to casters, and an army of light troops to anything with a blade, and none of them takes a town without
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
| champions (`warden`, `captain`), `troll`, `treant`, `lairbreaker` | Plate | Blade |
| `golem` (Cistern Golem) | Plate | Siege |
| `councillor` (Ashlar) | Mail | Ley |
| `drawer` (Wellwrought) | Mail | none |
| `warg` | Light | Blade |
| Towers | Fortified | Guard Tower: Pierce; Cannon Tower: Siege; the Tuskborn Storm Totem: Ley |

Each people's own placements, set in its `FACTION_UNITS` overrides:

- **Empire of Ages:** the shared roster: a Mail line, Plate knights, Light bows. Their weakness is magic
  on their knights; the Monks' healing is their answer (the Wardstone went to the Council as its Ward Generator).
- **Tuskborn:** the shared roster (their asymmetry pass may make the Marauder Light). Cheap Mail bodies and Plate Tusk Riders: archers carve the line
  and casters burn the riders.
- **Night Elms:** the **Hauntress is Mail** (quick, not heavy), so their army has no plate until
  the Warden and the **Mountain Gaunt (Plate / Siege)**, a hardy beast that shrugs off arrows. Archers
  are their hard counter; their Ancient Prosecutor strikes with **Blade**.
- **Supreme Council:** a plate army. **Mech Mason Plate / Blade**,
  **Lobber Light / Ley**, **Mangoose Mail / Pierce**, **Parcival Light / Siege**, **Parishield Light / Ley**,
  **Fat Golem Plate / Siege**, **Ashlar Mail / Ley**, Spillgate Ley. Casters are the hard counter and swarms of
  archers the soft one ("swarm them").
- **Rimebound:** an army of plain **Mail**, so casters get no edge on them ("Don't cast: armies of
  plain steel do best"). **Frostbitten**, **Wearer**, **Cold Maw** (its bite is **Blade**: it already
  eats buildings at a tuned rate), **Hild** and **the Mouth's Hand (Siege)** are all Mail; **Barrow
  Hounds Light / Blade** (two cheap biters); Rime Spire **Ley**. Massed arrows bring the Hand down.
- **Free Companies:** **Outrider Light / Pierce** (a horse archer that hunts light troops, and dies
  to archers in turn), **Lairbreaker Plate / Blade**, the hired **Hill Troll Plate** and **Warg Light**,
  the Watch Wagon **Pierce**, and a packed **Camp Wagon is Mail**, a soft target for archers.

## Known (1 December 2026)

24 games a pair, seed0 100, layout 0, against main of the same day. Win splits are within noise of
main for most pairs, and games average about the same length. The first cut put the Rimebound
heavies (Hild, the Hand, the Wearer and the Maw) in Plate: a 1400-hp Hand that took ×0.7 from
arrows outlasted everything the AI threw at it, and the Rimebound gained about three games a pair
(Lionguard 8–16 → 5–19). With them in Mail: Lionguard 11–13, Tuskborn 13–11, Wellwrought 10–13,
Free Companies 18–6, all at or nearer even than main.

**Still open: Thornwild–Rimebound** leans two to three games further to the Rimebound than on main
(8–15 and 7–16 on seed0 100 and 200, against 11–13 and 9–14). Neither the Woken Oaks in Mail, a
smaller Light edge (×1.075), nor arrows at full strength against buildings changed it. The AI
training counters is the next lever.

## For the AI

The AI reads the same table: `COUNTER[kind][cls]` in `defs.ts` is the multiplier, `counterValue(def, census)`
scores one unit against a seen mix, and
`bestAgainst(f, keys, census)` picks which of a list of trainable unit keys does the most against a
scouted mix of armour classes. Scouting and choosing what to build are the AI's (`src/ai/AI.ts`).
