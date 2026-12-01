# The Tuskborn (`horn`)

Owner: the asymmetry session. Status: playable; asymmetry stage 1 (stats, Nightsight, blood given back) is being built, and stages 2–4 are planned. Numbers live in `src/core/defs.ts`; this file holds the intent.

> **A landslide with a drum in it, out of the dark.**

**Play style:** swarm and brawl. Cheap bodies thrown forward in quantity, healing on the kill, and hitting hardest after dark.

## Inspiration

- **World lore.** The tusked clans of the Gnash ([lore/TUSKBORN.md](../lore/TUSKBORN.md)). Ghura the Red Mother (blood, kin, the war-drum) and Kesk the Lender (death and debts) ([WORLD §5](../lore/WORLD.md#5-the-gods-and-their-churches)). Their magic is *given*: blood offered and returned, and the dead borrowed back.
  - From the *He Who Fights with Monsters*-inspired layer: essences cut in by **biting** (a *tooth*), their own rank names (pale, blooded, redhand, bloodsworn, old tusk, drumheart), and gods who meddle through rites. The Old Tusk chose to forget which side of the Gnash she was born on.
- **RTS games it borrows from:**
  - **Warcraft II's horde:** cheap axes and a catapult that throws worse things.
  - **Red Alert's Soviets:** mass, weight, and a Tesla coil (the Storm Totem).
  - **Brood War's swarm** pressure.
  - **Command & Conquer's Mammoth Tank** (the Great Tusker).
  - **Total War's morale** (the Rout).
- **Touchstones:**
  - Ice-age mammoth hunters, and Hannibal's war elephants.
  - Norse berserkers and feast-hall oaths.
  - The coin for the ferryman (Kesk's coin), and mountain clans who are not stupid and never speak as if they were.

## Lore fit

They came down from the Gnash because their own pools ran dry and their honoured dead are getting cold ([WORLD §7](../lore/WORLD.md#7-a-history-of-the-sundered-vale)). They want aether for the dead, *teeth* (essences), room, and to get there before the Lionguard seal the wells.

- **They hate** the Lionguard's Sun-church.
- **They mourn** the Rimebound: the White Stair was the Gnash's seventh clan. They leave a coin for Kesk at the foot of the Stair, in case anyone up there is waiting to be collected ([lore/RIMEBOUND.md](../lore/RIMEBOUND.md)).
- **They respect** the Free Companies' prices, and pay them in goats, honestly, on time.

## Core mechanics

1. **Nightsight.** No night sight penalty. At night a Tuskborn on the ground is seen by foes only within 3 tiles (towers and detectors see as usual), and is revealed for 3 s after it strikes. It uses the same concealment rules as the Thornwild in the woods, in the sim (`src/core/Tuskborn.ts`). In full day they are half-blind: sight −1.
2. **Blood given back.** A Tuskborn unit that lands a killing blow heals 20% of its health.
3. **Necromancy** (stage 4). Corpses lie for 40 s in a sim-side list with deterministic ids, despawned on game time. The hexer's first spell becomes **Kesk's Loan** (replacing Hex Bolt): up to four corpses within 2.5 tiles, friend or foe, rise as **Borrowed Dead** (50 hp, 40 s).

**Economy:** the shared flow economy, cheap to spend. **Night:** theirs. **Magic:** hexers (Kesk's Loan, Bloodrage, Kesk's Flies), Bloodsworn Riders (Rune Trap). **Map twists:** they raid wagons and villages in the dark.

## Roster

| Key | Name | Role |
|---|---|---|
| `worker` | Drudge | Builds, repairs, staffs works and wells. |
| `melee` | Marauder | 65 hp, armour 1, 375 gold, trains 20% faster. |
| `ranged` | Spearhurler → Trapper | 45 hp, range 3, hits harder, 325 gold. |
| `cavalry` | Tusk Rider → Bloodsworn Rider | 110 hp, armour 3, 575 gold. |
| `siege` | Skullflinger | Range 7, splash 1.6, 750 gold (850 elsewhere). |
| `caster` | Hexer | Kesk's Loan (stage 4), Bloodrage, Kesk's Flies. |
| `air`, `scout`, `sapper` | Ember Drake, Skull Balloon, Blastkin | Shared stats. |
| new | **Borrowed Dead** (stage 4) | Raised corpses: 50 hp, 40 s. |

**Buildings and defences.** Drum Hall → Tusk Hold → Citadel.
- **Storm Totem** (stage 2; replaces the Brazier Tower as the Lookout's second upgrade). Chain lightning that arcs from its target to up to three more foes within 2 tiles. Each strike costs 2 aether; with none it falls silent.
- **Palisade:** half the cost and build time of a Stone Wall, 0.6× hp.

## Champion and ultimate

- **The Old Tusk** (champion, stage 3). Grandmother Ruk Ninewinters, Blaze rank, from the hall once there's a Tusk Hold. 460 hp, armour 3, hits hard. Sight 4 by day; +50% damage at night. **Blood Drum:** every ally within 4 tiles is bloodraged for 6 s.
- **The Great Tusker** (ultimate; C&C's Mammoth Tank). Tarrag the Mammoth-Wife's war mammoth, from the Boar Pens with the Citadel (2400 gold + 400 aether, 2 supply).
  - 1800 hp, armour 6, speed 1.0. A tusk sweep (40, splash 1), and howdah spears (range 4, hits air).
  - **Tramples** infantry: 30 damage and a shove to each foot soldier it walks through.
  - **Self-repairs** at 8 hp/s up to half health after 5 s unhit.
  - **Drum aura:** allies within 5 tiles strike 15% harder.
  - **Fire panics it:** it stampedes for 3 s in a direction drawn from `srand()` inside its sim update (never on a frame path), trampling friend and foe.

## Homage

**The Rout** (Total War): a foe below 25% hp with three or more Tuskborn within 2 tiles breaks and flees home for 4 s, out of its owner's control. Units within 6 tiles of their own champion never rout.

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
