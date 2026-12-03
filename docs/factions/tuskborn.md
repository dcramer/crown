# The Tuskborn (`horn`)

Owner: the asymmetry session. Status: **the Brotherhood of the Gnash is built (2026-12-02)**: Bitterium, Hogvesters and the Refinery, the Yurt's sidebar and the Yak, power, capture, the Prophet's return and the Stealth Boar, with Nightsight and night cover dropped. The rules are `src/core/Gnash.ts` (its numbers in `GNASH`), the console `src/ui/gnashCard.ts`, the art `src/pixel/hero/gnash.ts`, `src/pixel/gnashUnits.ts` and `src/render/CrystalOverlay.ts`, the tests `tests/gnash.test.ts`. The sections after the redesign describe the Tuskborn as they were, kept for what the Brotherhood kept (the Rout, Kesk's Loan, blood given back).

> **A landslide with a drum in it, out of the dark.**

**Play style:** swarm and brawl. Cheap bodies thrown forward in quantity, healing on the kill, and hitting hardest after dark.

## The redesign: the Brotherhood of the Gnash, a Command & Conquer homage (approved 2026-12-01)

The user approved one classic RTS per people (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). The Tuskborn become **the Brotherhood of the Gnash**. The clans found the gold in their veins gone bitter: a glowing green crystal from the Sundering's soured aether. A prophet taught them to eat it. Everything after this section describes the Tuskborn before it.

**Core rules**
1. **Bitterium.** No mine works. A Drudge seeds a **Bitter Blossom** on a gold vein, and the vein's gold pours out as crystal on the tiles around it, out to about 4 tiles. A field holds the vein's gold ×1.25. Once the vein is dry, the blossom still regrows a slow trickle for good. The field creeps outward and grows over roads. Any infantry standing in it takes 3 hp/s; their own take 1, and none after **Bitter Blood**.
2. **Hogvesters and the Refinery.** A boar-drawn iron sledge fills at a field and hauls the load to a Refinery; each Refinery comes with one free.
3. **The Construction Yurt and its sidebar** (the user's decision, 2026-12-01: the Gnash alone build this way). Buildings are queued at the Yurt and build there; a finished one is placed within 6 tiles of another Gnash building. Drudges don't raise buildings: they repair, seed blossoms and capture. The Yurt packs into the **Mobile Construction Yak** and deploys anywhere legal.
4. **Power.** Power Drums give supply and power. Tusla Coils, the Obelisk of Night and the Raven Tower draw it. When demand beats supply, the defences fall silent and production runs at half speed. A power bar sits on the HUD.
5. **Engineers and the Prophet.** A Drudge sent into a foe building below half health captures it, and is spent. The Prophet Ruk comes back at the Temple 90 s after she falls ("She has died eleven times. She disputes all of them.").

**Keeps:** the Mammoth Tusker (the Great Tusker), the Tusla Coil (the Storm Totem), Kesk's Loan, the Rout, blood given back.
**Drops:** Nightsight and night cover (the night goes to the Night Elms); Gold Pits; Drudges as builders.

**Names**

| Slot | Was | Now | The nod |
|---|---|---|---|
| People | The Tuskborn | **The Brotherhood of the Gnash** | the brotherhood |
| Resource | (gold) | **Bitterium** | the green crystal |
| Harvester | — | **Hogvester** | the harvester |
| Seat and tiers | Drum Hall → Tusk Hold → Citadel | **Construction Yurt → Raven Tower → Temple of Gnash** | construction yard, radar, temple |
| Mobile seat | — | **Mobile Construction Yak** | the MCV |
| Supply | Goat Pen | **Power Drum** | the power plant |
| Barracks | War Camp | **Hand of Gnash** | the hand |
| Refinery | — | **Bitterium Refinery** | |
| Melee | Marauder | **Conscript** | cheap masses |
| Cavalry | Tusk Rider → Bloodsworn Rider | **Tusk Rider → Stealth Boar** (hidden until it strikes) | the cloaked tank |
| Defences | Storm Totem · Spear Tower | **Tusla Coil · Obelisk of Night** | the coil · the obelisk |
| Champion | The Old Tusk | **The Prophet Ruk** | the prophet who never stays dead |
| Ultimate | Great Tusker | **Mammoth Tusker** | the mammoth tank |

**Economy:** Bitterium instead of mine works; ley wells as before; supply and power from Power Drums.
**Counters:** hunt Hogvesters; burn blossoms; raid fields with cavalry, not foot; snipe Power Drums to darken defences; fire panics the Mammoth.
**AI plan:** blossoms on the two nearest veins in the first minute and two Hogvesters a Refinery; keep power ahead of demand; send the Yak to a far vein when home runs low; capture wounded foe buildings; the Mammoth by about 20:00.
**Art:** sickly-green jagged crystal (magic is allowed saturation); the Hogvester; the Yurt, its Yak and a deploy unfold; the Refinery; the Obelisk of Night (black stone, a violet bolt); the Raven Tower; the Temple of Gnash; the Stealth Boar shimmer.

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
