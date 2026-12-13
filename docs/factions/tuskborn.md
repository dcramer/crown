# The Tuskborn (`horn`): the Brotherhood of the Gnash

Owner: the asymmetry session. Status: **built (2026-12-02); the design-and-sim audit's decisions built the same day.** The rules are `src/core/Gnash.ts` (its numbers in `GNASH`) and `src/core/Tuskborn.ts` (what the Brotherhood kept), the console `src/ui/gnashCard.ts`, the art `src/pixel/hero/gnash.ts`, `src/pixel/gnashUnits.ts` and `src/render/CrystalOverlay.ts`, the tests `tests/gnash.test.ts`, the determinism case `src/determinismGnash.ts`. "As built" below is the code's truth; the sections after it keep the Tuskborn's lore and what the Brotherhood kept (the Rout, Kesk's Loan, blood given back).

> **A landslide with a drum in it.**

**Play style:** a Command & Conquer base. Grow Bitterium, haul it home, keep the drums ahead of the draw, and send cheap bodies and Stealth Boars at the foe's harvest. The night is not theirs: it belongs to the Night Elms.

## The redesign: the Brotherhood of the Gnash, a Command & Conquer homage (approved 2026-12-01)

The user approved one classic RTS per people (design page: https://claude.ai/artifact/RZqbqoHYHBsoAiBzRC5qbf). The Tuskborn become **the Brotherhood of the Gnash**. The clans found the gold in their veins gone bitter: a glowing green crystal from the Sundering's soured aether. A prophet taught them to eat it.

**Keeps:** the Mammoth Tusker (the Great Tusker), the Tusla Coil (the Storm Totem, now on power), Kesk's Loan, the Rout, blood given back.
**Drops:** Nightsight, night cover and the night bias in the AI (the night goes to the Night Elms); Gold Pits; Drudges as builders; walls (the Gnash raise no Palisade).
**No healer and no anti-air tower, by design.** Nothing of theirs mends soldiers in the field, and neither the Coil nor the Obelisk hits fliers: Rocket Shoulders and the Mammoth's howdah spears are their answer to the air. It's the C&C trade: a base that hits hard on the ground and has to be fed.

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
| Ranged | Spearhurler → Trapper | **Rocket Shoulder → Rocket Spotter** | the rocket soldier |
| Siege | Skullflinger | **Hogtillery** | the artillery |
| Caster | Hexer | **Blackened Hand** | the black hand |
| Flier | Ember Drake | **Porca** | the orca |
| Sapper | Blastkin | **Sabotusk** | the saboteur |
| Scout | Skull Balloon | **Recon Bladder** | the recon bike |
| Their buildings | Spear Yard · Hex Altar · Drake Roost | **Rocket Pit · Shrine of the Hand · Hellipad** | the helipad |

**Counters:** hunt Hogvesters; burn blossoms; raid fields with cavalry, not foot; snipe Power Drums to darken the defences; kill the Yurt and its Yak and the base is frozen; fly over them; fire panics the Mammoth.

## As built

The numbers are `GNASH` in `src/core/Gnash.ts` unless a line says otherwise.

**Bitterium.**
- A Drudge seeds a **Bitter Blossom** (their `mineworks`, 300 gold) on a gold vein. The vein pours out as crystal on the tiles around it, up to 4 rings out, opening a ring every 6 s. A tile holds 300. The field is worth the vein's gold ×1.25.
- The blossom pours 26 gold a second of the vein into whatever room the field has. A field regrows what the Hogvesters strip, but only while the vein holds gold. **Once the vein is dry the field never grows back**, and stripped bare it is gone: veins still run dry.
- Only Hogvesters gather crystal. Other peoples can't harvest it, but they can burn a blossom; its crystal stays on the ground and grows no more.
- Infantry standing in crystal lose 3 hp/s. The Gnash's own lose 1, and none after **Bitter Blood** (700 gold, 45 s, at a Refinery).
- **Wild Bitterium.** A map may lay a wild field (`gnash.wild(tx, tz, gold)`, the maps session's to place). It belongs to nobody and stings infantry like any other. It blooms with a fifth of its gold spread thin over the whole field (seven tiles across), regrows 2 gold a second from its own store, heart first, until that is spent, and any Gnash side's Hogvesters may strip it. It runs in any match a map lays one, Gnash or not. Any other people burns one to deny it (docs/MAP-HOMAGES.md, built 2026-12-09) by holding its heart: soldiers standing within a tile and a half of it, with no Gnash soldier and no foe of theirs beside them, for 12 soldier-seconds (three of them hurry it to 4 seconds; let go, the fire dies back as fast). Burnt, its crystal goes up with its store, and it grows no more. No order is needed, as with the wrecks; an army marching through doesn't stand long enough. Foot that burns one takes the crystal's sting meanwhile, so riders do it best (`GNASH.wild`, `bitterium.burnt`).

**Hogvesters and the Refinery.** A Hogvester fills 420 at 42 a second, then hauls it to the nearest Bitterium Refinery (1400 gold, which comes with one). The round is its own order, `haul`. **The haul is a trip, as C&C's harvester drives:** a Refinery stands at least 6 clear tiles off any field's outer ring (`GNASH.standoff`; the placement refuses nearer, for the AI and a player alike), so every load goes down a road where it can be caught. The Gnash start with the home vein in bloom, a Refinery by the Yurt and one Hogvester; a round trip home is about 28 s on the Vale (19.5 s with the Refinery on the field). (The haul landed 2026-12-07 with the load, the pour 24 → 28 and the Hogvester's speed 0.95 → 1.2 raised to hold the Gnash's income; most of what the road seemed to cost was Hogvesters jammed at the dock, and with that fixed the pour and the speed went back, the larger load alone keeping the Gnash's gold at real minutes 3, 6 and 12 within about 5% of before the haul; the pour re-raised to 26 on wins, balance round 8.)

**Gathering** (the user, 2026-12-07: each people gathers as its homage does, and the peoples differ): **carry.** Hogvesters fill at the crystal field and haul each load to a Refinery (C&C's harvester); a Refinery put down nearer the field shortens the round.

**The Construction Yurt and its sidebar.**
- Every Gnash building is bought at a Yurt and built there. **Each standing Yurt is one slot** (the C&C 3 nod, where every construction yard adds a queue): one Yurt builds one thing at a time, three build three. A rich Brotherhood builds faster by unfolding more Yaks into Yurts. The slots share one sidebar, and only a standing, unpacked Yurt counts.
- When it's done, it's placed whole within 6 tiles of another of the side's own Gnash buildings that stand on open ground. A Bitter Blossom or a Spirit Well is **no foothold**: to build by a far vein, a Yak goes there.
- Blossoms and Spirit Wells go on their own sites anywhere.
- Drudges raise nothing but blossoms. They repair, and they capture.
- The Yurt packs into the **Mobile Construction Yak** and sets up anywhere a seat may stand. A Yurt bought from the sidebar rolls out as a Yak.

**A lost seat stays lost.** Only a standing Yurt builds, and only a Yak makes another. Lose every Yurt and Yak and the Brotherhood builds no more, as in C&C. A foe's seat taken by a Drudge stays the hall it was (it trains what that people train), so it is no Yurt.

**Power.**

| | Power |
|---|---|
| A seat (the Yurt, the Raven Tower, the Temple) | makes 6 |
| Power Drum (also +4 supply) | makes 10 |
| Obelisk of Night | draws 8 |
| Tusla Coil | draws 6 |
| Raven Tower | draws 4 |
| Temple of Gnash | draws 4 |

Short of power (drawn above made), the Coils and Obelisks fall silent, every queue and the sidebar run at half speed, and the Raven Tower's radar goes dark. The top bar's power cell reads drawn / made, red when short.

**The defences.**
- **Tusla Coil** (`cannontower`, 1500 gold + 50 aether, after a Hand of Gnash): every 2.2 s, lightning strikes a foe within 6 tiles and leaps to the nearest unstruck foe within 2 tiles, up to three more, each leap at 75% of the last (`stormStrike` in `Tuskborn.ts`). It runs on power alone, with no aether a strike.
- **Obelisk of Night** (`guardtower`, 1600 gold + 100 aether, after the Raven Tower): a violet bolt at 8 tiles, 60 + 20. It charges 1.2 s before every bolt, after its 3.5 s reload. A new target, or a lapse of power, starts the charge over.
- **Lookout** (`tower`, the guard post): the Gnash's one detector. While its side has power it sees Stealth Boars, the burrowed, the woods-hidden and anything else that hides, within its sight. It doesn't fight.
- Neither the Coil nor the Obelisk hits fliers, and neither detects.

**The seat's tiers.** The Yurt upgrades in place to the **Raven Tower** and then the **Temple of Gnash**. A powered Raven Tower (and the Temple, which keeps it) sees 10 tiles beyond its own sight: the radar.

**Capture.** A Drudge sent into a foe building below half health takes it, and is spent. The building stays the one it was (the foe people's), now the Brotherhood's, at the health it had.

**The Prophet Ruk** (`oldtusk`, at the seat once the Raven Tower stands). If a Temple of Gnash stands when she falls, she walks back out of it 90 s later, and she can't be trained meanwhile. If no Temple stands, she is simply dead and is trained again like anyone. If the Temple falls while she is away, she has nothing to walk back to.

**The Stealth Boar.** Once the **Altar of Blood** has sworn them (the `paladin` research, 800 gold + 200 aether), Gnash Tusk Riders are unseen until they strike. The Altar needs the **Boar Pens**, not the Temple. After a blow a Boar is revealed for 3 s. A foe walking within 4 tiles finds one, and towers and detectors see it at their sight. A sworn rider lays the **Rune Trap**.

**Villages.** Hogvesters and Yaks don't hold a village; soldiers do.

**What the AI does** (`gnashThink` in `src/ai/GnashAI.ts`, called from `src/ai/HornAI.ts`):
- seeds blossoms with Drudges on the shared expansion schedule; a blossom whose vein is running dry counts as running dry (`secondsLeft`);
- puts a Refinery past the standoff of every blossom, on the road toward the Yurt (or toward the Yak that set up by a far one), and keeps two Hogvesters to each Refinery;
- sends a Yak (its spare, or a new one off the sidebar) to set up beside a blossom too far for a Refinery;
- keeps the power at least 4 ahead of the draw, and the supply ahead of what its Hands will train;
- unfolds another Yak into a Yurt by the seat when gold banks or the supply sits capped (each Yurt is another slot);
- puts a Lookout by the seat once a foe that hides shows up (a Stealth Boar, a burrowed Rimeling, a woods-hidden Thornwilder);
- puts a Spirit Well on the nearest free stone when Drudges stand idle;
- keeps a Tusla Coil beside the Yurt, and a spare Yak once two Hands stand; when the Yurt falls, the spare sets up where it stands;
- builds more Hands with gold it can't spend, then an Obelisk once the Raven Tower stands (two with the Temple), and the Altar once the Boar Pens stand;
- researches Bitter Blood and the Stealth Boar;
- once sworn, trains Boars until a pack of four stands, and hunts with it apart from the warband: hidden, at the nearest hand, shooter, siege or caster that no known detector watches (else an unwatched works), lurking just outside the foe's eyes when it knows of none; a hurt Boar goes back to the warband;
- sends Drudges to take broken foe buildings near home or where its soldiers stand.

The AI gate checks each of these by a usage counter with a floor: `blossoms.seeded`, `bitterium.hauled`, `sidebar.placed`, `drudge.captured`, `ruk.fielded` (trained, or back out of the Temple), `tusker.raised`, `bitterblood.learned`, `altar.raised`, `boar.struck`, `obelisk.raised` and `runes.laid`. Captures are judged in the `capture` scenario (the Gnash pressing a tower turtle): against the Rimeswarm in the long duels, the army almost never breaks a building far enough to take.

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

## Core mechanics (kept from the Tuskborn)

1. **Blood given back.** A Gnash unit that lands a killing blow heals 10% of its health.
2. **Necromancy.** Kesk's ledger of the fallen (`fallen` in `Tuskborn.ts`, one line in `Game.onDeath`) is a sim-side list in order of death, with ids counting up, kept for 40 s of game time. The summoned, the borrowed and the Wellwrought's wrought never enter it. The Blackened Hand's first spell is **Kesk's Loan**: up to four corpses within 2.5 tiles, friend or foe, rise as **Borrowed Dead** (50 hp, 40 s).

**Economy:** Bitterium (above), Spirit Wells as before. **Magic:** Blackened Hands (Kesk's Loan, Bloodrage, Kesk's Flies), Stealth Boars (the Rune Trap).

## Roster

**The recast (the user's call, 2026-12-02).** The units the redesign left as Tuskborn take the homage too. Each keeps its slot and takes a sound-alike name and the role it nods to:
- **Rocket Shoulder** (the rocket soldier): the ranged slot turns armour-breaker. Its reach goes from 3 to 5 and its shot from quick and light to slow and heavy (piercing 6 every 1.25 s, now 10 every 2 s, which is about the same damage a second), so it is what kills a Boar, a Tusker or a tank of anyone's. That is the only stat change: the role asked for it.
- **Hogtillery** (artillery), **Blackened Hand** (the black hand), **Porca** (the orca), **Sabotusk** (the saboteur) and **Recon Bladder** (the recon bike) keep their stats and spells: the slot already did the job.
- The buildings named for the old units follow: Rocket Pit, Shrine of the Hand, Hellipad. Their research follows too (Bitter Powder, Twice-Packed Rockets, Spotter Training, Heavier Shells, Bitterium Shells).
- Their art waits for the art pass; until then they wear the Tuskborn sprites.

| Key | Name | Role |
|---|---|---|
| `worker` | Drudge | Seeds blossoms, repairs, staffs Spirit Wells, captures broken foe buildings. Raises nothing else. |
| `melee` | Conscript | Armour 1, Light (frail: blades and arrows bite ×1.15), trains 10% faster, 330 gold (the shared 450; 360 until balance round 10, when the Company's Triflemen out-shot the line). |
| `ranged` | Rocket Shoulder → Rocket Spotter | The armour-breaker: 45 hp, range 5, a slow heavy shot (piercing 10 every 2 s) that ignores armour; hits fliers. The Spotter Training upgrade adds the usual +1 range and +3 sight. |
| `cavalry` | Tusk Rider → Stealth Boar | 100 hp, armour 3; unseen until it strikes once sworn. |
| `siege` | Hogtillery | Range 7, splash 1.6: shells a line from behind the Conscripts. |
| `tankard` | Flame Tankard | The close assault (Nod's flame tank), from the Boar Pens once the Raven Tower stands: crew, then barrel. A squat bronze tankard of burning Bitterium on two wheels, pushed like a barrow by two horned Conscripts on its shafts, the spout forward with green fire at its lip (no boar: it reads apart from the Tusk Rider, the Hogtillery and the Hogvester). A gout of fire at 2 tiles burns its target and, at half, everyone within a tile of it (a land unit's fire spreads; a flier's breath doesn't). Plate, blade; provisional: 260 hp, armour 4, 16 + 4 every 1.5 s, speed 1.1, 2 supply, 850 gold + 60 aether. It breaks a packed line, which no other Gnash unit does; slow and short-reached, it dies to Rocket Shoulders and towers before it closes. On a branch until the coordinator has shown the user plates. |
| `caster` | Blackened Hand | The Hand's zealot: Kesk's Loan, Bloodrage, Kesk's Flies. |
| `hogvester` | Hogvester | Hauls Bitterium; holds no village. |
| `camp` | Mobile Construction Yak | A packed Yurt; holds no village. |
| `air` | Porca | The gunship, off the Hellipad. Shared stats. |
| `sapper` | Sabotusk | Runs a charge into a building and goes up with it. Shared stats. |
| `scout` | Recon Bladder | Sees far and spots the hidden. Shared stats. |
| `borrowed` | Borrowed Dead | Raised corpses: 50 hp, 40 s, Light/Blade. |

**Buildings.** Construction Yurt → Raven Tower → Temple of Gnash; Power Drum, Hand of Gnash, Bitterium Refinery, Bitter Blossom, Spirit Well, Rocket Pit, Bloodforge, Boar Pens, Altar of Blood, Shrine of the Hand, Hellipad, Alchemist Den; the Lookout, the Tusla Coil and the Obelisk of Night. No walls.

## Champion and ultimate

- **The Prophet Ruk** (`oldtusk`; champion). Grandmother Ruk Ninewinters, from the seat once the Raven Tower stands. 460 hp, armour 3, hits hard; sight 7. **Blood Drum** (100 aether): every ally within 4 tiles of her rages for 6 s (`bloodDrum`). She walks back out of the Temple 90 s after she falls (As built). Mail, Blade.
- **The Mammoth Tusker** (`tusker`, Plate/Siege; ultimate; C&C's Mammoth Tank). Tarrag the Mammoth-Wife's war mammoth, from the Boar Pens with the Temple (2400 gold + 400 aether, 2 supply), one at a time.
  - 1800 hp, armour 6, speed 1.0. A tusk sweep (about 40; every foe on the ground within a tile of its target takes the blow, `sweep`). **The howdah spears** throw every 1.5 s at whatever its side can see within 4 tiles, fliers included, as Pierce (`HOWDAH`).
  - **Tramples** foot soldiers: it ignores spacing with them and walks through; each one it passes takes 30, at most once a second (`tuskerTick`).
  - **Self-repairs** at 8 hp/s up to half health after 5 s unhit.
  - **Drum aura:** allies within 5 tiles strike 15% harder.
  - **Fire panics it:** a blow dealt inside `burning()` (the shared fire tag in `src/core/fire.ts`: Ashby's Fire, drake breath) sends it stampeding for 3 s toward a point drawn from `srand()` in the sim's damage path (`panic`), trampling friend and foe.

## Homage

**The Rout** (built; Total War): a foe below 25% hp with three or more Tuskborn within 2 tiles breaks and flees home for 4 s, out of its owner's control. Units within 6 tiles of their own champion never rout. `routCheck` in `Tuskborn.ts`, on each Tuskborn blow that leaves a foe below a quarter of its health; a routed unit refuses orders (`Unit.command`) until it stops running.

## Counters and weaknesses

- **The harvest:** Hogvesters are slow and the fields lie in the open; burn a blossom and its field grows no more.
- **The drums:** snipe Power Drums and the Coils and Obelisks go quiet, and everything builds at half speed.
- **The seat:** kill the Yurt and its Yak and they build nothing again.
- **The air:** no tower of theirs hits a flier.
- **Fire** turns the Mammoth Tusker on its own army.
- **Cheap units die cheaply.** Without kills to heal on, a stalled push melts.

## Look and sound

- **Palette:** oxblood team colour, tarnished bronze accent, bone, hide, soot.
- **Silhouettes:** broad and low. Tusks, horns, hide banners, drums, and timber-and-bone palisades.
- **Voice:** blunt, short and in whole sentences, never broken English ("We go." "Good. Hungry."). Clicked too often, a Drudge says: "Still here. Still a drudge."

## Open questions

- Balance waits until all six peoples are rebuilt (the user's call): the field's worth, the power numbers and the Obelisk's charge are untuned.
- **Burning a wild field: the AIs' side.** Burning is built (by holding the heart, above), and a non-Gnash AI facing the Gnash burns the field nearest home, then the next: the three soldiers soonest there (`Army.runBurn`, docs/AI.md; `bitterium.burnt`). The Gnash AI doesn't yet work wild fields itself (no Refinery goes by one). Tried 2026-12-13 (branch `gnash-wild-tried`, 284dcf81): once every blossom was served the Gnash AI set its spare Yak up beside the nearest wild field and put a Refinery by it. Against main's AI, 30 minutes: the Cinderwaste, 100 seeds against each other people, worth share +0.023 ± 0.013, points 0.485 against 0.475; the Wheelfen 4v4, 60 seeds, its team's share -0.036 ± 0.022, points 0.24 against 0.28. A field's 1,200-gold bloom and 2 gold a second barely pay for a camp sent out to it, so it isn't landed. With the Gnash working them, burning every field cost the burners (0.52 points against 0.615 not burning, share -0.050 ± 0.030); burning only a field a Gnash Refinery serves was even (+0.007 ± 0.014). A richer field (a faster regrowth) is the balance lever if wild Bitterium is to matter in AI games.
- **Where they stand (2026-12-07):** 0.55 across all pairings (ai-design's run.mjs: 60 seeds, the Vale, Normal, both seats; main 53eeddde), in the pack with the Empire and the Council at 0.60 and the Rimeswarm at 0.57. They had led at 0.90 while the haul's income buffs outlived the dock jam they were sized for; the buffs were re-sized to pre-haul income. Left alone until the re-baseline once the peoples settle; balance-tools holds the deltas.
