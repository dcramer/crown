# Crown — design direction

> **Newer:** [DESIGN-v2.md](DESIGN-v2.md) re-aims the game at Red Alert's pace and asymmetry with Supreme Commander's scale. This document records the v1 direction and what got built from it.

Status: **proposal**, not yet built. Written 2026-11-30 after the single-player WC2-style build was playable and balanced (AI-vs-AI sim: 8/8 games decided, 4–4).

The game so far is a faithful homage to Warcraft II: individual units, workers shuttling gold and lumber, a 96×96 map, a nine-unit selection cap. It plays, but it is a copy. This document lays out where Crown should go instead. It keeps the fantasy and the pixel art and takes scale and map ideas from Supreme Commander and Command & Conquer.

## What we learned from the current build

Measured on the current engine (Radeon 8060S, 1080p):

| Test | Result |
|---|---|
| 240 units idle or marching | 60 fps |
| 160 units in melee and missile combat | 52–60 fps, 95–165 ms hitches when many units repath at once |
| 240 attack-move orders issued at once | 213 ms (one grid A* per unit) |
| Gold on the map | ran out at ~25 min; games then stalled into tower turtles until the mines were deepened |

| 2× pixel scale | 1× pixel scale |
|---|---|
| ![2x](design/battle-2x.jpg) | ![1x](design/battle-1x.jpg) |

Three conclusions:

1. **The map is the ceiling.** At 1× the entire map nearly fits on one screen. No amount of zooming out helps until the map is several times larger.
2. **A blob is not a battle.** 160 soldiers read as a smear where neither side's line, flank or progress is legible. More units only helps if the player commands *formations*, not individuals.
3. **Finite, carried resources make games end in starvation, not decisions.** The sim's stalemates were all both sides running dry behind towers.

The renderer copes with this scale: draw calls stay low and the CPU idles. The weak spots are per-unit pathfinding and readability.

## The pitch

> You are not a sergeant. You are the Crown's marshal: you claim the land, keep the war-chest flowing, and move regiments across a realm.

Four pillars, in priority order:

1. **Command, not clicks.** Decisions are about where and when to commit, and with what. A player who thinks better beats a player who clicks faster.
2. **Battles you can read at a glance.** Fronts, flanks, routs and banners. You can tell who is winning a fight from across the map.
3. **The land is the economy.** Income comes from holding ground. Map control is the strategy, and every fight is over something.
4. **Spectacle at every zoom.** Hand-made pixel art up close, and a living war-table when zoomed all the way out.

## 1. Scale: a realm, not a skirmish

- **Maps of 256×256 tiles** for 1v1, about 7× the area of today's map. Starts are 3–4 minutes' march apart. There are several fronts: a river with fords and bridges, a highland ridge, a forest belt, and a coast.
- **Army size of 400–600 soldiers per side**, fielded as about 50–80 regiments (see §3).
- **Camera:** whole-number pixel zoom from 4× down to 1×. Past 1× comes the war-table view.

### The war-table view (our take on SupCom's strategic zoom)

SupCom replaces units with icons when you zoom out. We do the same in fantasy dress: scroll past 1× and the world fades into an inked parchment map of the same terrain on the commander's table.

- Each regiment becomes a carved heraldic token with a pennant in team colours.
- Buildings become seals. Fog becomes unrolled, blank parchment.
- Battles show as crossed-swords glyphs that pulse with intensity.

You can select, order and queue from this view. It is how you run a multi-front war, and nobody else's game looks like it. It is cheap to render: one terrain texture plus a few hundred sprites.

## 2. Economy: claim the land

Replace worker shuttling, which is WC2's defining chore and wrong for this scale, with a flow economy tied to territory. This is SupCom's model in fantasy terms, with a C&C-style raid target added.

| Resource | Where it comes from | What it does |
|---|---|---|
| **Gold** (flow, per second) | **Mine works** built on gold veins scattered across the map, plus **tithes** from captured villages. Veins never run dry. | Pays for everything. Spending drains at a rate: queue anything at once, and income sets how fast it gets built. |
| **Aether** (flow, per second) | **Ley wells** built on ley lines, and shrines. | Magic, upgrades and top-tier units, and it keeps powered structures (wards, towers) online. Run negative and wards drop and towers go dark, as with C&C base power. |
| **Supply** (cap) | Farms and captured villages. | Army upkeep cap. Losing villages shrinks your cap, which makes raids meaningful. |

What this changes:

- **Lumber and oil retire.** Forests become terrain that slows movement, hides units and supports ambushes. Logging is gone.
- **Workers become engineers.** A handful of builders that construct, repair and assist each other (SupCom), and capture neutral sites. No gathering micro.
- **Optional C&C flavour: tribute wagons.** Distant villages pay their tithe by sending a slow ox-cart along the roads to your keep. Escorting and raiding wagons gives a visible, raidable economy without micro. This is cheap to try once the flow economy exists.
- Veins never run dry, so **games can't stall from exhaustion**. They end when one side holds more of the map.

## 3. Armies: regiments, morale and fronts (superseded: see Decisions)

- **Regiments, not individuals.**
  - Infantry trains as a regiment of 8 with a banner-bearer, cavalry as 4. Siege engines, monsters, ships and fliers stay single.
  - A regiment is one selection and one command, and reinforces itself when standing in your supply range.
  - The 9-unit selection cap goes away.
- **Formations and facing.**
  - A regiment holds a line or column and turns to face threats.
  - Hitting a flank or rear deals bonus damage. Spears braced against a cavalry charge stop it cold.
  - Positioning becomes the skill, instead of clicking on individual targets.
- **Morale and rout.**
  - Casualties, flanking, a fallen banner or a dead marshal drain morale.
  - Broken regiments flee and can rally later.
  - Fights end decisively, without everyone fighting to the last man.
- **Pathfinding:** one flow field per regiment destination, with soldiers keeping formation slots. This also removes today's repath hitches.

### Tiers and the endgame (SupCom T1–T3 plus experimentals)

| Tier | Lionguard | Tuskborn |
|---|---|---|
| I — Levy | Spearmen, Longbowmen, Outriders, Engineers | Spear-rabble, Spearhurlers, Boar-riders, Drudges |
| II — Professional | Knights, Crossbows, Mangonels, Magi, Skyhawks | Tusk Riders, Marauders, Skullflingers, Hexers, Ember Drakes |
| III — Elite | Paladins, Bombard batteries (long-range artillery), Ward-priests | Ogre maulers, Bone catapults, Warlocks, War-trolls |
| Experimental | **The Colossus** — a walking stone cathedral-tower that garrisons archers | **The Great Tusker** — a war-mammoth carrying a fortified howdah |

Experimentals are rare, game-ending spectacles. Like SupCom's, they are what breaks a turtled base.

Also:

- **Long-range artillery** gives fortifications a counter you have to commit to.
- **Wards** are aether-powered shield domes over a base: SupCom shields as magic.
- Superweapons stay out at first. If they come in later, it would be C&C style with a visible countdown, such as the Lionguard's "Crown's Wrath" meteor rite.

## 4. A map worth fighting over

C&C taught that a map gets interesting from **capturable neutral structures**. Engineers capture them; most generate value or grant a power.

| Site | What holding it gives |
|---|---|
| Village | Gold tithe and supply. The core of territory. |
| Ley shrine | Aether, and a spell unlocked while held. |
| Watchtower | Wide vision over a front. |
| Mercenary camp | Hire neutral regiments (centaurs, dwarves). |
| Ancient ruin | One-time relic: a marshal item or a tech. |
| Bridge or gate | Can be destroyed or repaired, which reroutes the war. |

Terrain that matters:

- **Roads** give a speed bonus.
- **Forests** slow units, block sight and allow ambushes.
- **High ground** gives a range and sight bonus.
- **Fords** are slow chokepoints.

Neutral monster lairs guard the richest sites early on (WC3), so expansion is a decision.

### Terrain obstacles

Today's map is flat grass with trees and one lake, so armies take the straight line. A larger map needs obstacles that shape the routes:

- **Elevation:**
  - two or three height levels with cliff faces, passable only by ramps and passes;
  - high ground blocks sight from below (AoE2, SC2).
- **Mountain massifs:** impassable rock that splits the map into fronts.
- **Rivers:** deep channels that only fords and bridges cross. A bridge can be destroyed.
- **Ravines and gorges:** narrow chokepoints worth fortifying, or worth avoiding.
- **Marsh and bog:** slow, so cavalry avoids them and they shelter infantry.
- **Ancient walls and ruins:** partial cover and chokepoints that can be garrisoned.

The map generator should build these from a hand-drawn layout (fronts, lanes, sites) with procedural detail, not from noise. Every 1v1 map should play differently because of its obstacles.

## 6. Terrain art direction: less cartoon, more painted realm

The units and buildings hold up. The terrain is what makes the game look cartoony:

- saturated flat greens;
- one tree shape stamped in rows;
- a bright orange road;
- white-outlined coasts;
- hard black outlines on rocks and bushes.

The target is a muted, naturalistic pixel realm, closer to Songs of Conquest or Northgard than to Saturday-morning WC2.

- **Palette.**
  - Pull greens toward olive and moss, add ochre dry grass and heath, and earthy umber dirt.
  - Lower saturation overall, with colour kept for units, banners and magic, so the armies pop against the land.
- **Ground.**
  - Blend several ground types at a large scale: meadow, dry grass, moss, leaf litter, mud, scree, snow on the heights.
  - Add slope shading from the heightmap, so the land has form, not a flat card.
- **Forests.** Model them as masses with species mix and depth, not repeated clip-art trees:
  - dark interiors and lit canopy edges;
  - conifers on the heights, broadleaf in the vales;
  - dead trees, stumps and clearings.
- **Water.**
  - Soft foam and wet-sand shorelines instead of white outlines.
  - Depth colour, reeds in the shallows, and rivers with banks.
- **Outlines.** Keep them on units and buildings, which need them to read. Drop them from terrain props, which should sit in the land.
- **Light.**
  - One consistent sun direction, with cast shadows from cliffs and trees.
  - A subtle atmospheric grade that is cooler in the distance at low zoom.

This also helps readability: a quieter ground makes 500 team-coloured soldiers easier to read.

## 7. Marshal

Each side fields one **marshal** hero.

- **Aura:** morale and speed for nearby regiments.
- **Rally:** a broken regiment can be rallied.
- **A couple of battle abilities.**
- **Death:** if the marshal falls, nearby regiments lose morale. It respawns at the keep after a delay.

The marshal gives the player a face on the battlefield without adding micro.

## What carries over and what is rebuilt

| Keep | Rebuild |
|---|---|
| Pixel renderer, paper-doll units, building art, effects, fog, sound | Map generator (big maps, elevation and obstacles) and the terrain tileset (§6) |
| HUD shell, minimap, menus, fonts | Economy (flow, territory, capture) |
| Faction identities and names, most of the unit roster | Units become regiments, with formations and morale |
| AI scaffolding, balance sim harness | Pathfinding (flow fields), camera (war-table) |
| Deterministic `simulate()` | AI becomes a strategic, territory-driven AI |

**Multiplayer gets easier, not harder.** Regiment-level commands are few and small, which suits the lockstep model in `~/src/slag`. That depends on keeping the sim deterministic, which every phase should test.

## Phases

Each phase ends in something playable, and the sim keeps running throughout.

1. **Scale spike.**
   - A first 256×256 map with elevation, cliffs, a river and mountain massifs; zoom down to 1×; no selection cap.
   - Flow-field group pathing and instanced sprites.
   - **Exit:** 600 soldiers fighting at 60 fps with no hitches, and the war-table view prototyped.
2. **Economy rework.**
   - Gold and aether flow, mine works, ley wells, villages, supply.
   - Engineers capture sites. Lumber and oil retire.
   - **Exit:** AI-vs-AI games are decided by territory, with no stalls.
3. **Regiments.**
   - Training, formations, facing, morale and rout, reinforcement.
   - **Exit:** a 30-vs-30-regiment battle is readable at 2× and on the war-table.
4. **Terrain art pass** (§6): palette, ground blends, forest masses, water, light. Most of it can run alongside phases 2–3.
5. **Depth.**
   - Tiers II and III, artillery, wards, experimentals, the marshal, the full set of neutral sites.
6. **Strategic AI and balance**, then **multiplayer**.

## Decisions (2026-11-30)

1. **Individual units at scale**, SupCom-style, not regiments. §3's regiment mechanics become optional tools:
   - formation-move for a selected group;
   - flanking bonuses.
   Readability comes from team colour at low zoom, the war-table view and a quieter terrain (§6).
2. **Economy: flow plus tribute wagons.** Mine works and ley wells give income per second; villages pay tithe by ox-cart along the roads.
3. **Navy is parked** until the land game is right.
4. **First step: the scale spike** (phase 1).
