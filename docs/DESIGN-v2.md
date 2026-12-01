# Crown — design v2: Red Alert with a crown

Status: **decisions recorded below** (2026-12-01). It supersedes the open questions in [DESIGN.md](DESIGN.md), which stays as the record of what's built: the big map, the flow economy, staffed works, villages, day/night and the war table.

## Decisions (2026-12-01)

- **Workers keep building.** Building does not move to a sidebar; workers walk out to build, staff works, repair and capture.
- **Every playable faction is asymmetric.** There are **no traditional superweapons**: the Doom Comet, Waygate and Bloodrage Drum below are out as superweapons. Each faction instead gets signature units, defences, a hero, and its own relation to night and magic (Lanterns, Nightsight, Necromancy, Heralds, Storm Totems, Wardstones).
- **Map twists come first:** monster lairs and relics, treasure crates, ley storms, burnable bridges.
- **Pace: 20–35-minute games.**
- **Monsters guard what's worth taking** (2026-12-01): besides lairs, packs guard the contested villages, the far ley stones and the richest veins. A guarded village can't be claimed while its guards live.
- **A third faction, also asymmetric** (2026-12-01). See below.

## The third people (proposal): the Thornwild

The Lionguard own the day and the Tuskborn own the night. The Thornwild own **the woods**.

- **A living base.** Buildings are grown, not built: a seed is planted by a worker, then grows by itself, faster near trees. A grown building slowly heals itself.
- **Forest walkers.** Thornwild units pass through forest tiles (slowed), and are hidden there until they attack. Every wood on the map is their road and their ambush.
- **Roots.** Their signature defence, the **Briar Ward**, sends roots that hold enemies in place. Their druids can grow a short-lived thicket that blocks a path or a bridge.
- **Twilight.** At dusk and dawn they move faster and see further; full day and full night are neutral for them.
- **Hero: the Green Warden**, who calls the forest awake: trees within reach fight for a short time.
- **Economy twist:** instead of taking villages by presence, they can plant groves beside veins and ley stones that pay less, but can't be captured.

**Open questions:** what their tier-I units are (dryads, thorn archers, boar-riding wildmen?), how forest stealth reads on screen, and whether the AI can use woods well enough.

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
