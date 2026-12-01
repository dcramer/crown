# The Tuskborn (`horn`)

Owner: the asymmetry session. Status: playable; every part of this design is built: stage 1 (stats, Nightsight, blood given back), stage 2 (defences), stage 3 (the Old Tusk, the Great Tusker), stage 4 (Kesk's Loan) and the homage (the Rout). Numbers live in `src/core/defs.ts`; this file holds the intent.

> **A landslide with a drum in it, out of the dark.**

**Play style:** swarm and brawl. Cheap bodies thrown forward in quantity, healing on the kill, and hitting hardest after dark.

## Inspiration

### Lore

Rooted in the world bible ([WORLD.md](../lore/WORLD.md)) and its recasting of *He Who Fights with Monsters* ideas ([WORLD §10](../lore/WORLD.md#10-writing-where-the-ideas-come-from)). Full lore: [lore/TUSKBORN.md](../lore/TUSKBORN.md).

- **Essences and awakening:** a *tooth*, cut into the chest over the heart by **biting**. The best teeth come from monster jaws, so the clans hunt lairs for meat and for rank at once.
- **Monster cores:** warriors burn **heartstones** at the feast after a hunt, which is why a Tuskborn veteran likes his meat rare.
- **Ranks with a cost:** pale, blooded, redhand, bloodsworn, old tusk, drumheart. The Old Tusk chose to forget which side of the Gnash she was born on, so every clan could claim her.
- **Gods who answer rites:** Ghura gives back the blood offered to her (Bloodrage, the Blood Oath); Kesk lends every life and collects at the end, so borrowing the dead back is bookkeeping, not desecration (Kesk's Loan).
- **Outer powers:** the lost seventh clan, the White Stair, gave its warmth to a Mouth and became the Rimebound. The clans still leave a coin for Kesk at the foot of the Stair.
- **Dry humour in dark places:** "Still here. Still a drudge."

### Systems (parodied in mechanics and text, by trope and spoof: [PARODY.md](../PARODY.md))

- **Warcraft II's horde:** cheap axes and a catapult that throws worse things.
- **Red Alert's Soviets:** mass, weight, and a Tesla coil (the Storm Totem).
- **Brood War's swarm** pressure.
- **Command & Conquer's Mammoth Tank** (the Great Tusker).
- **Total War's morale** (the Rout).

## Lore fit

They came down from the Gnash because their own pools ran dry and their honoured dead are getting cold ([WORLD §7](../lore/WORLD.md#7-a-history-of-the-sundered-vale)). They want aether for the dead, *teeth* (essences), room, and to get there before the Lionguard seal the wells.

- **They hate** the Lionguard's Sun-church.
- **They mourn** the Rimebound: the White Stair was the Gnash's seventh clan. They leave a coin for Kesk at the foot of the Stair, in case anyone up there is waiting to be collected ([lore/RIMEBOUND.md](../lore/RIMEBOUND.md)).
- **They respect** the Free Companies' prices, and pay them in goats, honestly, on time.

## Core mechanics

1. **Nightsight.** No night sight penalty. At night a Tuskborn on the ground is seen by foes only within 4 tiles (towers and detectors see as usual), and is revealed for 3 s after it strikes. It uses the same concealment rules as the Thornwild in the woods, in the sim (`src/core/Tuskborn.ts`). In full day they are half-blind: sight −1.
2. **Blood given back.** A Tuskborn unit that lands a killing blow heals 10% of its health.
3. **Necromancy** (built). Kesk's ledger of the fallen (`fallen` in `Tuskborn.ts`, one line in `Game.onDeath`): a sim-side list in order of death with ids counting up, kept 40 s of game time; the summoned, the borrowed and the Wellwrought's wrought never enter it. The hexer's first spell becomes **Kesk's Loan** (replacing Hex Bolt): up to four corpses within 2.5 tiles, friend or foe, rise as **Borrowed Dead** (50 hp, 40 s).

**Economy:** the shared flow economy, cheap to spend. **Night:** theirs. **Magic:** hexers (Kesk's Loan, Bloodrage, Kesk's Flies), Bloodsworn Riders (Rune Trap). **Map twists:** they raid wagons and villages in the dark.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Drudge | Builds, repairs, staffs works and wells. |
| `melee` | Marauder | Armour 1, Light (frail: blades and arrows bite ×1.15), trains 10% faster. |
| `ranged` | Spearhurler → Trapper | 45 hp, range 3. |
| `cavalry` | Tusk Rider → Bloodsworn Rider | 100 hp, armour 3. |
| `siege` | Skullflinger | Range 7, splash 1.6. |
| `caster` | Hexer | Kesk's Loan (stage 4), Bloodrage, Kesk's Flies. |
| `air`, `scout`, `sapper` | Ember Drake, Skull Balloon, Blastkin | Shared stats. |
| `borrowed` | **Borrowed Dead** (built) | Raised corpses: 50 hp, 40 s, Light/Blade. |

**Buildings and defences.** Drum Hall → Tusk Hold → Citadel.
- **Storm Totem** (built; replaces the Brazier Tower as the Lookout's second upgrade, +50 aether). Every 2.2 s, lightning strikes a foe within 6 tiles and leaps to the nearest unstruck foe within 2 tiles, up to three more, each leap at 75% of the last. Each strike costs 2 aether; with none it falls silent (`stormStrike` in `src/core/Tuskborn.ts`). It borrows the Brazier Tower's sprite until its own art lands; the arc effect is with fx-hud.
- **Palisade** (built): half the cost and build time of the shared wall, 0.6× hp.

## Champion and ultimate

- **The Old Tusk** (built: `oldtusk`; champion). Grandmother Ruk Ninewinters, Gold rank, from the hall once there's a Tusk Hold. 460 hp, armour 3, hits hard. Sight 4 by day; +50% damage at night. **Blood Drum** (100 aether): every ally within 4 tiles of her rages for 6 s (`bloodDrum`). Mail, Blade.
- **The Great Tusker** (built: `tusker`, Plate/Siege; ultimate; C&C's Mammoth Tank). Tarrag the Mammoth-Wife's war mammoth, from the Boar Pens with the Citadel (2400 gold + 400 aether, 2 supply), one at a time.
  - 1800 hp, armour 6, speed 1.0. A tusk sweep (about 40; every foe on the ground within a tile of its target takes the blow, `sweep`). **The howdah spears** throw every 1.5 s at whatever its side can see within 4 tiles, fliers included, as Pierce (`HOWDAH`).
  - **Tramples** foot soldiers: it ignores spacing with them and walks through; each one it passes takes 30, at most once a second (`tuskerTick`).
  - **Self-repairs** at 8 hp/s up to half health after 5 s unhit.
  - **Drum aura:** allies within 5 tiles strike 15% harder.
  - **Fire panics it:** a blow dealt inside `burning()` (the shared fire tag in `src/core/fire.ts`: Ashby's Fire, drake breath) sends it stampeding for 3 s toward a point drawn from `srand()` in the sim's damage path (`panic`), trampling friend and foe.

## Homage

**The Rout** (built; Total War): a foe below 25% hp with three or more Tuskborn within 2 tiles breaks and flees home for 4 s, out of its owner's control. Units within 6 tiles of their own champion never rout. `routCheck` in `Tuskborn.ts`, on each Tuskborn blow that leaves a foe below a quarter of its health; a routed unit refuses orders (`Unit.command`) until it stops running.

## Counters and weaknesses

- **Daylight:** short sight, and every soldier visible at range.
- **Wardstones** blunt their spears, and walls hold their cheap bodies.
- **Fire** turns the Great Tusker on its own army.
- **Detectors and towers** see through the night.
- **Cheap units die cheaply.** Without kills to heal on, a stalled push melts.

## AI plan

The shared AI, plus small marked additions:
- time waves to nightfall: a wave nearly ready close to dusk waits for the dark, and one three-quarters ready at night goes;
- cast Kesk's Loan on fresh battlefields;
- raise the Old Tusk at the Tusk Hold;
- keep the Tusker away from fire casters.

## Look and sound

- **Palette:** oxblood team colour, tarnished bronze accent, bone, hide, soot.
- **Silhouettes:** broad and low. Tusks, horns, hide banners, drums, and timber-and-bone palisades.
- **Voice:** blunt, short and in whole sentences, never broken English ("We go." "Good. Hungry."). Clicked too often, a Drudge says: "Still here. Still a drudge."

## Open questions

- They already led 15–7 before asymmetry: which of their buffs comes with a cost the sims can feel?
- Should their own concealed units draw faint at night, as the Thornwild's do under the trees? (They do today: is that too much fade at night?)
