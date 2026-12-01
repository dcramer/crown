# Crown — design v2: Red Alert with a crown

Status: **decisions recorded below** (2026-12-01). It supersedes the open questions in [DESIGN.md](DESIGN.md), which stays as the record of what's built: the big map, the flow economy, staffed works, villages, day/night and the war table.

## Decisions (2026-12-01)

- **Workers keep building.** Building does not move to a sidebar; workers walk out to build, staff works, repair and capture.
- **Every playable faction is asymmetric.** There are **no traditional superweapons**: the Doom Comet, Waygate and Bloodrage Drum below are out as superweapons. Each faction instead gets signature units, defences, a hero, and its own relation to night and magic (Lanterns, Nightsight, Necromancy, Heralds, Storm Totems, Wardstones).
- **Map twists come first:** monster lairs and relics, treasure crates, ley storms, burnable bridges.
- **Pace: 20–35-minute games.**
- **Monsters guard what's worth taking** (2026-12-01): besides lairs, packs guard the contested villages, the far ley stones and the richest veins. A guarded village can't be claimed while its guards live.
- **A third faction, also asymmetric** (2026-12-01): the Thornwild, now built. See below.

## The third people: the Thornwild (built)

The Lionguard own the day and the Tuskborn own the night. The Thornwild own **the woods**. Internal faction id `wild`; lore and names are in [lore/THORNWILD.md](lore/THORNWILD.md). Playable from the menu against either AI, and the AI plays them.

**How it's built.** The three peoples share unit and building *keys*, so the tech tree, HUD and AI stay one system. A people's own stats, costs and rosters are overrides merged on top: `FACTION_UNITS`, `FACTION_BUILDINGS`, `unitDef(f, k)` and `buildingDef(f, k)` in `src/core/defs.ts`. Thornwild mechanics live in `src/core/Wild.ts`, their AI in `src/ai/WildAI.ts`, and their art in `src/pixel/wildUnits.ts` and `src/pixel/hero/wild.ts`.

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
- **Economy.** **Groves** (450 gold, 2×2) are planted within 5 tiles of a gold vein or mine works (2.5 gold/s), or of ley stones or a ley well (0.25 aether/s), whoever owns the site. They need no crew, and up to two groves can draw on one site. The Thornwild **never claim villages**. Their presence contests a capture, and standing alone at a village a foe holds sets it free (it goes back to neutral). They still raise mine works and ley wells.

**The AI** (`WildPlan`):
- Plants groves beside its own works and wells and beside free sites near home.
- Rallies new troops in a deep wood between home and the enemy.
- Gathers each wave in a forest short of its target, then strikes from it.
- Times waves to twilight: a wave that is ready close to dusk or dawn waits for it, and one that is three-quarters ready at twilight goes anyway.
- Raises the Green Warden early and has her wake trees in fights.
- Has druids entangle clumps (or cavalry and siege), mend hurt knots with Wild Growth, and grow thickets across a column closing on the hall.
- Frees foe-held villages instead of claiming neutral ones.

**Balance log** (AI vs AI, normal, 6 games per run, `?sim=6&d=normal&fa=<f>,<f>&max=50`; a run caps at 50 minutes and counts as a timeout):

| Step | Lionguard–Thornwild | Tuskborn–Thornwild |
|---|---|---|
| First pass: groves 3.5 gold, three a site, AI planting up to 14 | 0–6 | (not run) |
| Groves 2 gold, two a site, cost 450 | 4–2 | 4–2 |
| Warden needs the Elder Oak (her retraining starved the tier-up) | (not run) | 4–1, 1 timeout |
| **Now:** Briarkin and Elk Rider at base toughness, Warden 380 hp, groves 2.5 gold, AI waits 4 min to replace a fallen Warden | **2–0, 4 timeouts** | **3–2, 1 timeout** |

In the current Lionguard runs the Thornwild out-killed the Lionguard in three of the four timeouts (292–229, 280–229, 263–226), so the matchup reads as close, not one-sided. Six games is a small sample. Across every run, the side whose AI stays at tier 1 loses; that pattern is in the shared AI, not specific to the Thornwild. Many games also run past 45 minutes, against the 20–35 target.

**Still open:**
- Art is owned by the art session. Shipyard-line buildings still borrow Tuskborn art.
- The menu's key art shows only two peoples.
- No recorded Thornwild voice clips.
- Balance rests on small samples. Long games (timeouts at 50 minutes) hide the result of most Lionguard–Thornwild games.

## The Lionguard and the Tuskborn, made asymmetric (plan, 2026-11-30)

Until now the two shared every stat; only names and spells differed. The plan splits the clock three ways: **the Lionguard own the day, the Tuskborn own the night, the Thornwild own the twilight and the woods.** Same pattern as the Thornwild: overrides in `FACTION_UNITS`/`FACTION_BUILDINGS`, mechanics in `src/core/Lionguard.ts` and `src/core/Tuskborn.ts`, surgical hooks in `Game.ts`, `Unit.ts` and `Building.ts`. No superweapons.

### The Lionguard: a wall of steel that wins by day and builds better than anyone

Fewer, dearer, tougher soldiers behind stone.

- **Sun's Watch.** In full day, Lionguard units get +1 armour.
- **Lanterns.** At night they keep 85% of their sight (everyone else 60%), but they carry light: every foe sees a 1.5-tile circle around each Lionguard unit after dark. They can't sneak.
- **Engineering.** Only the Lionguard keep the tower line (Watchtower → Bow Tower / Bombard Tower). Stone Walls have 1.5× hp and Serfs repair 50% faster.
- **Wardstone** (new building, 2×2, needs a Barracks, 600 gold + 50 aether): a dome 5 tiles across in which allies take 40% less damage from missiles and spells. It drains 0.15 aether/s and goes dark when the treasury has none.
- **Herald** (new unit, Barracks, needs the Keep): foes' units and towers never auto-target it, because it looks like one of their own workers. Sent into a foe's building it is spent: from a seat it steals 15% of the owner's gold (at most 500); from a tower, it blinds it for 30 s; from anything else, it reveals the area for 30 s.
- **Hero: the Lion Knight** (Dame Isolde Varrow, from the hall once there's a Keep, one at a time): mounted, 420 hp, armour 6, speed 2.4; her blows cleave the units beside her target. **Breaching Charge**: plants powder on a building that bursts for 400 after 3 s.
- **Roster.** Halberdier 70 hp, armour 3, speed 1.35, 500 gold. Longbowman range 5, 425 gold. Knight 100 hp, armour 5, 650 gold. Mangonel range 9. Magus unchanged.

### The Tuskborn: a landslide with a drum in it, out of the dark

Cheap bodies, blood, and the night.

- **Nightsight.** No night sight penalty. At night a Tuskborn unit is seen by foes only within 3 tiles (towers and detectors see as usual), and is revealed for 3 s after it attacks. In full day they are half-blind: sight −1.
- **Blood given back.** A Tuskborn unit that lands a killing blow heals 20% of its health.
- **Necromancy.** Corpses lie for 40 s (a sim-side list). The Hexer's first spell becomes **Kesk's Loan** (replacing Hex Bolt): up to four corpses within 2.5 tiles, friend or foe, rise as **Borrowed Dead** (50 hp, 40 s).
- **Storm Totem** (replaces the Brazier Tower as the Lookout's second upgrade): chain lightning that strikes and arcs to up to three more foes within 2 tiles. Each strike costs 2 aether; with none it falls silent.
- **Palisade**: half the cost and build time of a Stone Wall, 0.6× hp.
- **Hero: the Old Tusk** (Grandmother Ruk Ninewinters, from the hall once there's a Tusk Hold, one at a time): 460 hp, armour 3, hits hard; sight 4 by day, +50% damage at night. **Blood Drum**: every ally within 4 tiles is bloodraged for 6 s.
- **Roster.** Marauder 65 hp, armour 1, 375 gold, trains 20% faster. Spearhurler 45 hp, range 3, hits harder, 325 gold. Tusk Rider 110 hp, armour 3, 575 gold. Skullflinger range 7, splash 1.6, 600 gold.

### Stages (each pushed, determinism-checked and balance-run)

1. Rosters and stats; Sun's Watch, Lanterns, Nightsight, blood given back.
2. Defences: Wardstone, Storm Totem, walls and Palisades.
3. Heroes: the Lion Knight and the Old Tusk.
4. Necromancy and the Herald.

Each stage teaches the AI in small marked additions in `AI.ts`. Art asks: Lion Knight, Old Tusk, Herald and Borrowed Dead (art-audit); Wardstone and Storm Totem (terrain-light); the dome, chain lightning, lantern glow and buttons (fx-hud).

## The target

> **Red Alert's pace and personality, Supreme Commander's scale, a dark medieval world where magic is industry.**

| Take from | What |
|---|---|
| **Red Alert** | Two factions that play nothing alike; signature units that define them (Tanya, Tesla coils, the Mammoth); superweapons with a public countdown; building from a sidebar; power that switches off your defences when it runs short; capturing and infiltrating; fast, aggressive games of 20–35 minutes. |
| **Supreme Commander** | Armies in the hundreds, the strategic zoom (our war table), experimentals that end turtles, engineers who assist and capture, the flow economy. |
| **Our own** | Dark fantasy: ley lines are the power grid, magic is the industry, night belongs to monsters. Every Red Alert idea gets a fantasy answer, never a reskin. |

## Pillars

1. **Two peoples, two ways to win.** Asymmetry over mirror balance: you should know which side you're facing within ten seconds of seeing them.
2. **Everything has a counter you can see coming.** Superweapons count down publicly, night is announced, a Waygate opening flares. Drama comes from the answer, not from surprise.
3. **Pressure from minute two.** Cheap raiders, villages and staffed works give you something worth hitting early, and the map's lanes make raids possible.
4. **Scale without micro.** Big armies come from cheap production and group orders (flow fields, the war table), not from clicking faster.

## The two peoples (Red Alert asymmetry)

### The Lionguard: faith, engineering, and the light

Allied in spirit: mobile, clever, fragile, and strongest by day.

- **Waygate** (superweapon, Chronosphere): open a gate anywhere you have vision and step an army through. 5-minute charge; the target area flares for the enemy 10 seconds before it opens.
- **Wardstones** (defence): aether-powered shield domes that stop missiles and spells. They go dark when the ley grid is short.
- **The Lion Knight** (hero, Tanya): one champion, fast, lethal to infantry, able to plant a charge that levels a building. Respawns at the castle.
- **Heralds** (spy): they look like enemy workers to the enemy. Walk one into a building to steal gold, reveal its production, or blind a tower.
- **Lanterns**: Lionguard units carry light. At night they keep 85% sight instead of 60%, but the enemy sees them from further away.
- **Experimental: the Colossus.** A walking stone cathedral that garrisons archers and heals everything nearby.

### The Tuskborn: blood, bone, and the night

Soviet in spirit: heavy, cheap, brutal, and strongest after dark.

- **Doom Comet** (superweapon, Nuke): calls a burning star onto any point. A 6-minute charge; the impact site is marked for both sides 15 seconds before it lands.
- **Storm Totem** (defence, Tesla coil): chain lightning that arcs between packed infantry and needs ley power. It's the iconic thing your army walks into.
- **Bloodrage Drum** (Iron Curtain): for 20 seconds, everything around the drum is unkillable and doubles its damage. 3-minute charge.
- **Necromancy**: Tuskborn hexers raise skeletons from any corpse, friend or foe, so the battlefield's dead become a resource. Corpses last 40 seconds.
- **Nightsight**: Tuskborn see normally at night, and their raids are harder to spot in the dark.
- **Experimental: the Great Tusker.** A war mammoth carrying a fortified howdah; it tramples infantry and topples walls.

### The ley grid: power, done as magic

- **Power from ley wells** (we have them): every building draws ley power. When demand exceeds supply, production slows and defences (Storm Totems, Wardstones, towers) go dark.
- **Raid targets**: a well becomes the thing you raid to open a base. Red Alert's classic power-plant snipe.

## Building: Red Alert's sidebar, inside a build radius

Today workers walk to sites and build them one by one. Red Alert builds from a **sidebar**: pick a structure, it builds while you play, then you place it within reach of your existing base.

| Option | What it means |
|---|---|
| **A. Sidebar (recommended)** | Structures queue at the castle and build there. When done, place them anywhere within 8 tiles of your buildings. Workers become engineers: they staff works, repair, capture enemy buildings and neutral sites, and raise forward camps that extend the build radius. |
| B. Keep workers | Workers keep walking out to build. More WC2, less Red Alert. |

The sidebar is what makes Red Alert feel fast, and it fits scale: less worker babysitting, more army.

## Map-wide twists (our own gimmicks)

- **Day and night** (built): night shortens sight. With Lanterns versus Nightsight, the clock becomes faction strategy: the Tuskborn raid at night, the Lionguard push by day.
- **Ley storms**: every so often a storm sweeps the map. Spells cost half and wells pay double, but towers misfire. It's announced a minute ahead.
- **Monster lairs**: neutral camps (trolls, wyverns) guard the richest veins and relics. Clearing one drops a relic: a one-off power such as a free Waygate, a scroll of fireballs, or a banner that adds a morale aura.
- **Bridges can be burned** (and rebuilt by engineers), so the river crossings become decisions.
- **Crates** (Red Alert): rare chests in the wilds hold gold, a free veteran unit, or map reveal.

## Pace and scale targets

- **First contact by minute 2–3** (scouts and raiders), the first real fight by 6–8, and games decided in 20–35 minutes.
- Cheap tier-I units in quantity, plus a small number of signature units per side.
- 200–400 soldiers at the peak, with the war table for command.

## What changes from today

| Keep | Change |
|---|---|
| Big map, river, lanes, day/night, war table, flow economy, staffed works, villages | Workers move from building to engineering (sidebar construction) |
| Pixel art, grim grade, HUD shell | Factions stop mirroring: separate rosters, defences and superweapons |
| AI framework and balance sim | The AI learns superweapons, power and night timing |
| Ley wells | They also power the base grid |

## Suggested order

1. **Sidebar construction and the ley power grid.** These change how the whole game feels.
2. **Signature defences and superweapons:** Storm Totem, Wardstones, Doom Comet, Waygate, Bloodrage Drum.
3. **Faction-specific rosters and night asymmetry:** Lanterns, Nightsight, Necromancy, Heralds, heroes.
4. **Map twists:** monster lairs and relics, ley storms, burnable bridges, crates.
5. **Experimentals.**
6. **Pacing pass:** cheaper tier-I units, earlier raids, a 20–35-minute target, with the sim measuring.
