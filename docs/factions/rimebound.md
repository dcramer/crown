# The Rimebound (`rime`)

Owner: the Rimebound builder session. Status: designed, not built. Numbers here are starting points, written before the pacing pass as the other overrides are; once built, `src/core/defs.ts` holds them.

> **They freeze the map, bleed you slowly, and eat the magic you spend.**

**Play style:** attrition and area denial. A creeping frost that slows foes and feeds them, chilling blows, and an economy fed by everyone else's spells.

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-where-the-ideas-come-from)). Full lore: [lore/RIMEBOUND.md](../lore/RIMEBOUND.md).

- **Outer powers pressing on the world:** the Cold, the Unfired and the Mouths behind the sky-skin (never "astral"). The Rimebound are what happens when a people opens the door from the inside.
- **Power through a bargain with something greater:** they take no essences. Each rank is something more **given** to the Mouth: warm, frosted, rimed, hollowed, sunless, the Mouth's own. They are named for what they gave.
- **Things from outside wearing the world:** the Unfired put on what they find: a dead troll (the Wearer), a jaw (the Cold Maw).
- **Magic spent thins the world:** the Thinning is our version of power use having a cost to reality itself, and the Rimebound feed on it.
- **Gods at war with outer things:** Thurl's ley storms are his fight with the Cold, which is why storms burn them.
- **Dry humour in dark places:** "Your fire is very bright. Thank you."

### Systems (parodied in mechanics only, never in text)

- **StarCraft's Zerg creep** (rime).
- **They Are Billions** attrition.
- **Age of Mythology's** myth units paid in favour (the Mouth's Hand).
- **Dungeon Keeper's** slap (the Speaker's Slap).

## Lore fit

Above the Gnash's Cold Stair the sky-skin is thinnest. Forty years ago, in the third winter of a famine, the **White Stair** (the Gnash's seventh clan) climbed to the top and let a Mouth in. It kept them alive by taking the warmth they would have died of losing. They don't eat, sleep or hurry; they are alive, not undead. Warmth hurts them now, which is why they build no ley wells: a well is a bonfire.

- **The Tuskborn** knew them as kin, and now leave a coin for Kesk at the foot of the Stair.
- **They want** the Vale's aether *spent*: every spell thins the sky, and their Mouth is waiting. The Mouth has promised that when it comes through it will give back everything they gave. They know it might be lying. They are waiting to see.
- **They hate** Thurl, the storm god who keeps the sky closed, and so they hate ley storms; and the Wellwrought, who would seal the wells and starve the Thinning.
- **The Cairn** is a stone the Mouth keeps its hold through, not a larder: they don't eat. Tooltips say it "keeps" four more, never "feeds".

## Core mechanics (`src/core/Rime.ts`)

1. **Rime.**
   - Each Rimebound building spreads rime one tile every 2 s out to a radius (hall 7, Rime Spire 6, others 3). Their buildings other than mine works may only be placed on rime.
   - On rime, foes move ×0.75 and Rimebound units regenerate 1 hp/s. When its source dies, the rime melts back one tile every 2 s.
   - It is a sim-side `Uint8Array` N×N grid updated only at the spreading front, never a full scan. The terrain painter draws it.
2. **Chill.** Their attacks chill: up to 3 stacks, each −10% move and attack speed, lasting 4 s. A foe at three stacks standing on rime is **Frozen** for 2 s: it can't move or attack, and takes half damage.
3. **The Thinning** (economy).
   - They can't build ley wells. Their aether comes from magic spent: whenever **anyone** casts a spell they gain 30% of its cost, and each unit that dies on rime gives 3.
   - A ley well under their rime is **iced**: it pays no one.

**Night:** neutral (the dark is no colder than they are). **Magic:** *taken* (warmth, the open sky). **Map twist:** ley storms hurt them. Rime stops spreading and melts one tile every 4 s, and their units off rime lose 1 hp/s.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Pale Hand | Builds; never hurries (speed −10%); can't staff wells. |
| `melee` | Frostbitten | Slow (1.2), 85 hp, armour 2, 400 gold; chills. |
| `ranged` | Rime Archer | Range 4; arrows chill. |
| `cavalry` | Barrow Hounds | Two hounds per training (45 hp each, speed 2.4); bites chill. |
| `siege` | Cold Maw | A crawling Unfired mouth. Melee, 25/s to buildings, and heals by what it eats. |
| `caster` | Whitesinger | **Steal Warmth** (drains 30 hp; heals allies near the singer), **Whiteout** (spell2: a 3-tile cloud for 12 s; nobody inside sees out or is seen, and towers inside fall silent; per-side vision, sim-side), **Open the Sky** (spell3: 15/s to everything in 2 tiles for 6 s; Rimebound inside heal instead). |
| `wearer` (new) | Wearer | An Unfired wearing a dead troll: 500 hp, armour 4, slow. Rime forms under it (radius 2), so they can build forward. |
| `air`, `scout`, `sapper` | Rime Wraith, White Crow, Cold Seed | Shared stats. |

**Buildings and defences.** Barrow → Deep Barrow → Throne of Rime; Cairn (`farm`: the Mouth feeds them through it); Frost Pit (`mineworks`); Long Hall (`barracks`); Shard Cutter (`mill`); Cold Forge (`smith`); Hound Barrow (`stables`); Choir Stair (`arcane`); Wraith Roost (`aviary`); Maw Pit (`workshop`). No `leywell`, no `chapel`.
- **Rime Spire** (`tower`): spreads rime and fires a chilling bolt at range 6.
- **Ice Wall** (`wall`): cheap and only buildable on rime; it loses hp in a storm.

## Champion: Hild Who Gave the Sun

Blaze rank, a walking rime source (radius 3). **Long Winter:** every foe within 3 tiles is Frozen for 3 s.

## Ultimate: the Mouth's Hand (Age of Mythology)

Paid in **favour**, and their favour is the **Thinning**: a meter of 0–100, **shown to every player**.
- It fills by 1 for every 10 aether anyone spends on spells, and by 1 for every unit that dies on rime.
- At 100 the Speaker can call the Hand down over any Rime Spire. The meter empties, and the sky splits for 5 s first so everyone sees where.
- A great pale hand that walks on its fingers. 1400 hp, armour 4, speed 0.9.
- Every 5 s it **takes** one foe within 1.5 tiles. Anything with 150 hp or less is gone and the Hand heals by it; bigger prey takes 80.
- **Counter:** it can only stand on rime; off rime it loses 25 hp/s. Ley storms burn it for 15 hp/s anywhere. And every spell you throw at it feeds the next one.

## Homage: the Speaker's Slap (Dungeon Keeper)

The Speaker can slap one of their own units: +50% speed for 5 s at the cost of 5% of its hp. It is a command, with a cooldown per unit.

## Counters and weaknesses

- **Ley storms:** time the attack to the storm.
- **Kill the spires** and the rime melts under them.
- **Don't cast:** every spell feeds them. Armies of plain steel do best.
- **Fast raiders** can pick off Pale Hands outside the rime.

## AI plan

Its own plan file beside `src/ai/WildAI.ts`:
- creep rime toward the foe with spires and Wearers;
- fight on rime and fall back to it;
- hide from ley storms;
- call the Hand onto the spire nearest the foe's army when favour reaches 100.

## Look and sound

- **Palette:** bone-white and frost-violet, with black hollows where faces should be. Faction colour pale violet `0x8f8ac8`, accent ice `0xe6f0f5`.
- **Silhouettes:** tall, thin and spiked; hooded figures with icicle crowns. Rime is a blue-white crust on the terrain.
- **Voice:** quiet and slow, never cruel on purpose ("We are patient." "It is warmer there."). Clicked too often, a Pale Hand says "…" and then, on the tenth click, "We are patient. You are not." Names keep what they had and say what they gave: Hild Who Gave the Sun, Ansa Who Gave Her Children's Names. The player is **the Speaker**.

## Open questions

- Will the rime overlay paint fast enough as it changes? It needs a perf check with the terrain-light session.
- Feeding on *everyone's* spells punishes casters across the table: does that crowd out the other peoples' magic too much in 3+ player games?
