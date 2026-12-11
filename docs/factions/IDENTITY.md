# Identity: what every unit, building and icon must be, before it is drawn

**Status: approved to build (2026-12-09): the user chose units at 0.75 and handed the rest to the coordinator (Rulings, below).** Once approved, this page replaces the shape, size and
team-colour rules in [ART-BIBLE.md](ART-BIBLE.md) and [DISTINCTNESS.md](DISTINCTNESS.md), which stay as history. Each
people's own file keeps its design: mechanics, roster and lore.

Why it exists. The user, 2026-12-09: "some of them kind of blend together, sizing is off", "a lot of the buildings
still just dont seem visually at all like something you'd recognize", "same with icons", and "iterating on bad =>
doesnt make good". The generated art was redrawn from our own sprites, so it kept their designs, and the rules for
those designs grew to about 1,400 lines of per-sprite rulings. This page is short on purpose: global rules first, then one
sheet per people, then art made from the sheet.

What it looks like today (generated art, team blue, on one ground line; the faint line marks a man's height):
- [units-now.png](../art/production/identity/units-now.png)
- [buildings-now.png](../art/production/identity/buildings-now.png)
- [icons-now.png](../art/production/identity/icons-now.png) (the 64 px command buttons)

## Decisions for the user

Three affect every people:
1. **Unit-to-building scale.** Our line man (20–24 px) is nearly a house's height (26). In Age of Empires II a
   villager is about 0.4 of a house. Matching that means smaller units in every people, which changes the sim
   (`stature.ts`) and the camera. Building widths are fixed by footprint, so the ratio can't be closed from the building
   side. Both scales are drawn, a base and its army per people, in colour and in silhouette:
   [scale-colour.png](../art/production/identity/scale-colour.png),
   [scale-silhouette.png](../art/production/identity/scale-silhouette.png). The art is today's, fitted to each sheet's
   target sizes. A gold tick on each house marks where the Age of Empires II man would stand.

   **Chosen: units at half the field's scale (the user, 2026-12-09: "make buildings bigger tho. like we're aiming for
   kind of a diff scale", "i want units to feel a little realistic, and we'll use zoom out and/or larger maps"),
   toward SupCom, past AoE2.** It replaces B (units at 0.75), chosen earlier the same day. Every look keeps its
   sheet. A unit is drawn at 16 px per world unit (`UPU` in `src/render/Renderer.ts`), a building, a tree and the
   ground at 8 (`PPU`). So an 18 px man stands 9 of the field's pixels, about 0.35 of a 26 px house, near AoE2's 0.4.
   The sim halved with it: every unit's `radius` (`defs.ts`) and its stature (`stature.ts`). Speeds, ranges and
   areas stayed in world units.

   The user's worry ("i worry about visually being able to identify them at scale") is met by the camera, not the
   art ([the plates](../art/production/director/r22/scale/README.md)):
   - **The opening zoom is 6× at 1080p** (scaled with the screen), a base and its approaches in one view, as SupCom
     and AoE2 open; a man stands about 53 screen pixels tall. The first cut opened at 10× (a man 90 px tall, as at
     the old 5×); the user played it as "hella far in" (2026-12-10).
   - **Generated texels match on screen.** The 2× generated art lands one texel per frame texel (`Renderer.density`
     4: 1.5 screen pixels at 6×, 2.5 at 10×).
   - **The wheel:** every whole scale from 1× to 16×, so a notch is a small step, gliding between them in 0.13 s
     with the ground under the pointer held still (`CameraRig`). Units stay sprites down to 2× (a man ~18 px) and
     are strategic blips at 1× (~9 px), dithered in over the bodies on the glide between; the war table opens past 1×.
   - **The tell rule:** a role's tell is at least 3 of the unit's own pixels in its smallest dimension (15 screen
     pixels at 10×, 9 at 6×), and changes the silhouette (§4).
   - **The silhouette lineup** is read at the opening zoom and at 6×, by day and night, against the role bar in
     DISTINCTNESS (≥90% for worker, caster, siege, cavalry and ranged).

2. **Foot-unit icons: whole figure or head and shoulders.** Three sheets ask. Everything that isn't on foot is shown
   whole either way. **Recommended:** whole figures throughout, cropped tight, the Age of Empires II way. A bust hides
   the posture and kit that now tell the foot units apart.
3. **Heights move the sim.** Every sheet changes some drawn heights (the Council's whole roster, the Gnash's line to 21,
   the Rimeswarm's caster and hero). Each lands with `stature.ts`, `npm test` and `tools/determinism.mjs`. That is a
   consequence to accept, not a choice.

The sheets' size targets predate the "size tracks cost" rule (§1). The silhouette lineup re-spreads each class's
rows across its band by cost before it is drawn, so beasts and machines climb in steps rather than sitting at one size.

Each people's own questions are under its sheet's "Open for the user". Most are a concept change: what a unit or
building *is* or how its joke works. For example, the Council's Fat Golem becomes a walking factory, the Company's
Powder Cart becomes a real bombard, the Empire's Castle goes broad and squat, and the Night Elms' Gaunt is redrawn
hunched.

## Rulings (the coordinator, 2026-12-09, on the user's "you tell me")

The user handed these calls over. Each stands until the user vetoes it.
- **The ladder (§1) is the baseline as drawn.** The Uprooted Ancient is XL: the Night Elms' 800 hp centrepiece, as
  WC3 draws its ancients. The Shearman is the biggest L: a war wagon is a vehicle, not an elephant.
- **Icons:** whole figures, cropped tight, for every unit.
- **Empire:**
  - The Town Sentry keeps one shape through its tiers.
  - The Castle goes broad and squat, as AoE2's does.
  - The Monastery trades its bell for a lit lantern tower.
  - Isolde rides a dark dappled charger, to bring her value down.
  - The Longer Swordsman carries his blade point-down.
  - The Wonder keeps its scaffold when finished.
- **Company:**
  - Nell is H; the Powder Cart and the Hired Drake are L.
  - Every Arbalest carries his own pavise, and every Petardier his own bell.
  - The Lairbreaker wears a troll-skull helm.
  - The Powder Store's tell is a balloon.
  - The Claim art goes.
- **Gnash:**
  - Ruk is modelled on the Blackened Hand.
  - The Recon Bladder is sausage-shaped; the round balloon is the Company's.
  - The Sabotusk carries its charge in front.
  - The seat grows its yurt with the crane at every tier.
  - The Hellipad goes up on stilts, and the Power Drum gets its stacks.
- **Night Elms:**
  - The Whisp sits below S, at 12 × 10.
  - The Priestess is H, mounted.
  - The Gaunt is redrawn hunched and wider than tall.
  - The Woken Oak stays olive and has no face.
  - The Bowyer's Glade, Altar of Elderly and Wellspring get their new looks.
  - **The Haunter's Hall doesn't get antlers**, which are the Warden's alone. It gets crossed moon-glaives instead.
- **Council:**
  - The Fat Golem becomes a walking factory, the SupCom experimental joke.
  - Ashlar's mark is her head in an open cockpit.
  - The Mark III drops the ring.
  - The Bronze Kiln becomes a square stepped stack.
  - Units carry at least 12% team colour (AoE2's generous share), not 8%.
- **Rimeswarm:**
  - The Overlorn is M.
  - The Hand walks on its fingertips.
  - Production dens have no door and show what they unlock.
  - The Mute Spire is capped at 1.4 × its width.
  - The Drain's tell is the ore hump, with its sickles pointing down.

## The reference: the originals, and Age of Empires II above all

The user, 2026-12-09: "you can always compare against the other games to understand their weights/art styles ... we're
not trying to copy them but the broad strokes of how those games look is ok. age of empires 2 is prob king."

So each people's sheet says what it takes from its original's broad strokes, and every rule below is checked against
how **Age of Empires II** does it, the benchmark for readability:
- **Buildings are big and units small.** A man stands at about a third of a house's height. A building's job reads from
  across the screen.
- **A function keeps its silhouette across every civilisation.** The archery range has its targets, the stable its horses
  and hay, the blacksmith its anvil and smoke, the monastery its dome and bell. The architecture set changes, but the
  function's shape stays.
- **Weight is plain.** A villager is under a soldier, a horseman well over him, and siege engines are the biggest things on
  the field after buildings.
- **Team colour is generous** on every unit's clothing and every building's flags. It is the first thing you see.
- **Icons are clear paintings of the whole thing** on a plain backdrop, one pose for every unit.

Never copy a sprite, a model, a logo or an icon from any of them ([PARODY.md](../PARODY.md)), and keep their
reference images outside the repo.

## How art gets made from now on

1. **Spec.** The people's sheet below: what every unit and building is, its weight class, silhouette and tell. The
   user signs it off.
2. **Silhouettes first.** The whole roster as flat black shapes at target size on one ground line, units and
   buildings. The sheet passes the size and confusion checks below and is read by eye before any colour.
3. **Generate from the spec**: a text prompt plus the approved silhouette. Never generate by editing our old sprite. Our
   old sheet gives only the cell, anchor and facings.
4. **Check:** the lineups (units, buildings, icons) and the size table against the ladder. Then judge by eye against
   main, and land.

Nothing is redrawn piecemeal. A unit or building that misses its row of the sheet is regenerated from the sheet.

## 1. Size: Age of Empires II's ladder

A player must see at a glance which units are big deals. Age of Empires II does it with four plain steps, and so do we.
Sizes are height × length in each look's own pixels: a unit's at 16 per world unit, a building's at 8 (a tile is 16
px). A man is 18 px, 1.1 world units tall, and a house (2×2) is 32 × 26, 3.25 world units tall, so a man stands about
0.35 of a house (decision 1).

| Step | What | AoE2 | Height × length |
|---|---|---|---|
| **S**, a man | every man on foot: workers, infantry, archers, casters | villager, militia, archer, monk | 18 × 12 (16–20; a staff may rise to 22) |
| **M**, a rider | cavalry, beasts the size of a horse, light fliers, light guns | knight, cavalry archer, organ gun | 24 × 30 (about 1.4 × a man's height, 1.7 × long) |
| **L**, siege and war beasts | siege engines, heavy beasts and machines, war wagons, transports | ram, mangonel, bombard cannon, trebuchet | 30 × 42 (about 1.7 × tall, 2.3 × long) |
| **XL**, monsters | the few things an army is built around | war elephant | 46–64 tall |
| **H**, a hero | the champions | (AoE2's heroes are their unit's size; ours are big deals, so a step up) | one step above its body, with the gold ring |

![Every army on the ladder](../art/production/identity/ladder.png)

Every unit's step and size, which replace the sheets' H × W:

| People | S | M | L | XL | H |
|---|---|---|---|---|---|
| Empire | Villein 17×12, Militia 18×12, Archer 18×14, Longbowman 19×13, Powder Sapper 16×20, Monk 19×12 | Scout Cavalry 25×30 | Trebuchet 30×42 | – | Dame Isolde, the Maid of Wendmere 32×38 |
| Company | Pikeneers 16×12, Triflemen 18×12, Arbalest Team 17×14, Petardier 16×14, Lairbreaker 19×15, Tallyman 19×11 | Ribald Gun Team 18×26, Outrider 24×28, Spyglass Balloon 26×18 | Powder Cart 22×38, Camp Wagon 26×40, Hired Drake 26×44, Shearman 32×54 | – | Captain Nell Fourteen-Shares 30×34 |
| Gnash | Drudge 16×14, Conscript 16×16, Rocket Shoulder 16×22, Sabotusk 15×15, Borrowed Dead 16×13, Blackened Hand 19×11 | Tusk Rider 24×30, Porca 22×30, Recon Bladder 22×28 | Hogvester 26×40, Flame Tankard 26×38, Hogtillery 30×44, Mobile Construction Yak 32×44 | Mammoth Tusker 56×66 | The Prophet Ruk 25×20 |
| Night Elms | Whisp 12×10, Druid of the Clause 19×11, Sentinel 19×13, Druid of the Talion 19×12 | Bear of the Clause 20×30, Hauntress 24×32, Night Owl 20×30, Hippogriff 24×34, Woken Oak 26×20 | Mountain Gaunt 30×38 | Uprooted Ancient 46×40 | Green Warden 26×18, Priestess of the Gloam 32×40 |
| Council | Ingeneer 16×12, Mech Mason 17×15, Lobber 17×16, Fire Beadle 13×16, Parishield 27×14 | Mangoose 24×28, Humming Kite 20×24, Torcher 22×32 | Parcival 26×42, Fat Golem 32×36 | Galvanic Colossus 64×52 | Supreme Councillor Ashlar 32×32 |
| Rimeswarm | Rimeling 12×18, Brineling 12×12, Drain 14×16, Hydrolisk 20×14, Defroster 18×9 | Lurcher 20×30, Mutelisk 20×30, Overlorn 26×28 | Cold Maw 26×38, Glacialisk 32×40 | The Overmaw's Hand 60×44 | Hild, Queen of Shards 26×22 |

The rules:
- **The step is the size.** Nothing of a lower step outsizes anything of a higher one. Within a step, size varies by
  only a few pixels, by cost and by what the thing is. A zergling-like Rimeling is smaller than a man, a Hydrolisk a
  head taller, and the Shearman the biggest L.
- **The check is the band and the order.** A unit passes inside its step's band (S 16–20, M about 22–28, L about 26–36 tall)
  with the step order held. A sheet's exact H × L is guidance for the prompt, not a gate (Company stage 1, 2026-12-09).
- **Men on foot are one size**, as in AoE2. They part by kit and pose, never by height. An elite foot unit is a little
  bulkier.
- **Upgrades grow** (a Militia becoming a Long Swordsman, a Knight a Paladin) by up to 10%, within the step.
- **Fliers draw at their step**, with their shadow offset below them so they read as airborne.
- A drawn height moves `src/core/stature.ts`, so a height change lands with `npm test` and `tools/determinism.mjs`.

**Today's misses** (generated art, measured from `public/gen/`, line = the people's melee):

| People | Miss |
|---|---|
| Empire | The Monk is 2.1 × line in mass, the bulk of a horseman. Isolde is 5.7 ×, and by far the brightest thing in the game (mean value 0.59 against 0.25). |
| Gnash | The Prophet Ruk is a hero at 1.4 × line: he reads as one more Conscript. |
| Night Elms | The Green Warden, a hero, is 1.3 × line. The Night Owl, a flying scout, is 1.1 ×. The Uprooted Ancient (800 hp) is smaller than the Mountain Gaunt (150 hp). |
| Council | The line (the Mech Mason, the Lobber) is 2.4–2.6 × the Empire's line: foot soldiers with a horseman's mass. The Parishield, a caster, is as big as Ashlar, a hero. |
| Company | The Powder Cart, their siege, is 0.9 × line: it is drawn as a man. The Outrider is 1.5 ×, too light for cavalry. |
| Rimeswarm | The Drain, the worker, is 1.6 × line, bigger than the Rimeling it should sit under. The Hydrolisk (ranged) is taller than the Defroster (caster). The Overlorn, a scout, is 3.7 ×, bigger than the Cold Maw, the siege. Value and sameness fail as well (§3, §4). |

## 2. Roles read the same in every people

A player who learns one people should be able to read the others. Kept from DISTINCTNESS, because they are right:
- **Worker:** carries a load or a tool, never a weapon or shield, and is bent under it.
- **Melee:** a shield or big blade, held forward of the body.
- **Ranged:** the weapon held out from the body, to the side (a bow at full draw, a tube on the shoulder).
- **Caster:** a staff, crook or ring rising above the head with a lit top; robes to the ground.
- **Cavalry:** longer than tall, level body on long legs, the rider or weapon on top.
- **Siege:** wider than tall, a long arm, barrel or jaw pointing up or out.
- **Hero:** a size step over the unit it resembles, one unique mark (a standard, a trailing cape, a crown), the gold
  ground ring. A mounted hero rides a breed apart.

## 3. Value: everything separates from the ground

- Every unit and building has a **sky-lit top edge**, and at least **10% of its pixels in the top third of its
  value range**. Dark peoples (the Rimeswarm, the Gnash) carry their light as rims and bone, not as mass.
- **No unit's mean value sits within 0.05 of the ground it fights on** for any terrain theme, unless it is drawn with
  a rim.
- **Flat white belongs to the Empire** and only to its surcoat and cross. Nothing is brighter than team colour except
  magic and fire.

## 4. Sameness: no two things of a people share a silhouette

- **Units:** fill each unit's idle frame black. No two units of a people may overlap more than **70%** (intersection
  over union, aligned at the feet) unless one is a squad member of the other. The Company's eight hat-men and the
  Rimeswarm's dark spiky blobs fail this today.
- **The tell is in the silhouette.** The thing a player keys on (the horse, the ring, the barrel, the drake's wings)
  must change the black shape. It can't be a colour patch inside it.
- **A unit is drawn as what it is.** A cart is a cart, a drake is a drake, a balloon is a balloon. The crew is a detail
  on it.

## 5. Buildings: one shape grammar for every people

Each people keeps its own material and line (ART-BIBLE's shape grammar). The archetype sets the **size, proportion
and where the tell sits**, the same for all six, the way Warcraft II's buildings read at a glance whatever the race.

| Archetype | Keys | Proportion | The tell |
|---|---|---|---|
| Seat | hall, keep, castle | The largest silhouette in the base. Fills its 4×4 (64 px wide). Up to 1.5 × as tall as wide. | The people's emblem at the top (bell, horn, crown of the tree, dome, maw, banner) |
| Supply | farm and the like | The smallest. Lower than it is wide. Built in numbers, so it reads as one of many. | A field, pen, drum or tent ring at ground level |
| Drop-off | mineworks, refinery, leywell | Open, low. | The resource piled or flowing in it, in the resource's colour |
| Production | barracks, stables, workshop, aviary | Wide, and the largest after the seat. | A big dark door or mouth facing the viewer, and the thing it makes shown at the roofline or in the yard (a horse, a crane, a perch) |
| Tech | smith, mill, arcane, chapel | Medium, narrower than production. | One oversized prop in the top third of the silhouette, at least a quarter of its width: chimney and glow (smith), target or racked weapon (range), the people's magic colour (arcane), spire or holy mark (chapel) |
| Defence | tower, guard tower, cannon tower | Tall and narrow, at least 2 × as tall as wide. Only defences rise past 1.5 ×. | The weapon at the top |
| Wonder, fortress | | Unique, the largest thing a people builds. | |

Rules:
- **A building fills its footprint:** 2×2 is 32 px wide, 3×3 is 48, 4×4 is 64.
- **No two buildings of a people share a silhouette** (the same 70% test as units, at 1×). Crown's 3×3 timber houses
  (barracks, range, blacksmith, stables, monastery), the Council's sandstone boxes, the Company's awning stalls, the
  Rimeswarm's purple mounds and the Night Elms' thin trunks fail this today.
- **The tell reads in black at 1×.** If you need colour to tell the smith from the range, the tell is too small.

## 6. Icons

The command card is where a player learns the names, so an icon must be the thing they will look for on the field.

- **Drawn from the field art**, the generated sheet itself, never a separate design. Today the unit icons are busts of
  our old sprites: every Company icon is a man in a hat, including the Hired Drake, the Spyglass Balloon and the
  Powder Cart.
- **Units:**
  - Foot soldiers show head and shoulders with the role tell (weapon, staff, load) in frame.
  - Everything else is shown whole: beasts, mounts, vehicles, fliers, heroes on mounts.
- **Buildings:** framed on the tell and the roofline, filling at least 60% of the box. Today they are a whole building
  shrunk into a dark corner.
- **Lit for the panel:**
  - a value lift and a one-pixel light rim;
  - a mid-value plate behind, tinted by people, not black;
  - dark peoples get the same contrast as light ones.
- **No two icons on one command card share a silhouette.** The icon lineup (`icons-now.png`) is the check.

## 7. The checks

The lineups and the size table can be rebuilt from `public/gen/`. Before the next round of art, they become one
tool (`tools/gen-art/identity.mjs`), which writes:
- the unit, building and icon lineups;
- the ladder table, with each row's class, height and mass and whether it passes;
- the silhouette-overlap pairs over 70%.

It runs on every people before its art lands, beside the by-eye judgment, which stays the last word.

---

## The peoples

**Sizes: §1's ladder wins.** The sheets were written against an earlier eight-class table (W0–W7). Their class and
H × W columns are superseded by §1's steps and sizes; their silhouettes, tells and icons stand.

One sheet each. Every sheet uses the same table. A unit's row is its whole brief: an artist (or a prompt) can draw it
from that row alone.


## The Empire of Ages (`crown`): Age of Empires

**The parody in a line.** The realm that tears down and rebuilds its whole town every Age and calls it progress: a bell that sends the peasants indoors, bald Monks who walk holy boxes home and sing enemies into converts, a Trebuchet that takes longer to unpack than to throw, and a cathedral raised against a public clock.

**The look in a line.** A walled town of tall, straight men in white surcoats with a team cross, under spires and hipped roofs whose materials tell you the Age.
- **Shape:** upright, vertical, triangles: narrow men standing straight, kite shields, upright lances and banners, spires, hipped roofs, crenellations.
- **Material:** by Age, on every building in one silhouette: thatch and wattle (Dim), rubble stone under limewashed timber and shingle (Feudal), dressed stone and slate (Castle), pale stone with gilt ridges (Imperious). Men: white linen over quilt, mail, then steel; Monks in brown wool.
- **Magic:** warm gold `#c49a38`, the only warm magic in the game: halos, the Hymn's motes, the relic glow, the bell.
- **Team colour:** the cross on the white surcoat, collar to hem (on the line it moves to the dark kite's face); a head band where a load covers it; the cavalry's caparison and the Trebuchet's mantlet; upright banners at every building's door.

**Reference:** from Age of Empires II, the benchmark: each building's job read from one yard prop that holds whatever the civ (straw targets, horses and hay, anvil and smoke, a half-built engine, weapon racks); a Town Center that is the widest thing in the base, with lean-tos round a raised core; cavalry and the trebuchet plainly outweighing foot; bald brown Monks with a crook; the whole town rebuilt per Age; icons that fill the square with the whole building or a clear portrait. Not taken: any civ's architecture set, the Town Center's model, the monk's or any unit's sprite.

**The line:** the Militia line, **24 tall × 14 wide at 1×** (tall, narrow, upright: DISTINCTNESS's 1.1 × 0.9), mass **≈215 px** (today's, kept as 1.0). So: W1 19–21 tall; W2 22–24; W3 28–31; W4 ≤30 tall and longer than tall, 390–540 px; W5 26–40, 645–970 px; W6 ≥540 px and 1.35–1.5 × the cavalry. No W0 or W7 unit (the Wonder is a building).

**What reads wrong today:**
- **Sizes off the ladder.** The Villein is 23 tall, the line's height (target 0.85). The Monk is 33.5 × 24 at 2.07 × line mass, a horseman's bulk on foot. Scout Cavalry is 40 tall × 28 wide, drawn front-on, taller than long. Isolde is 53 × 44 at 5.66 × and mean value 0.59 against the army's 0.25: the brightest thing in the game.
- **One doll on foot.** Villein, Archer, Sapper and Longbowman are the same white panel and blue cross at the same height, told apart by hats. The Villein stands upright with his sack hidden; the Sapper faces S with the barrow behind him, so he is a lump.
- **No Trebuchet.** The Empire's signature siege has no generated art (not on the plate, not in `public/gen/crown`).
- **Buildings share bodies.** Barracks, Archery Range, Blacksmith, Stables, Monastery and Siege Workshop are one timber gable with a small prop at its foot; the Castle-Age and Imperious Town Sentry and the Castle are three grey crenellated keeps; the Monastery wears the seat's bell.
- **Proportions fail the archetypes.** House 31 × 40, Ley Well 32 × 47 and Mining Camp 31 × 37 are taller than wide (supply and drop-off must be low); the Barracks is 47 × 64, taller than wide, its tell a flagpole; the Bombard Tower is 32 × 47 (a defence needs 2 ×).
- **Icons.** Unit icons are busts of the old procedural sprites, not the field art: the Militia has a cone cap and a club (no kite), Isolde and the cavalry are cropped busts of mounted units, the Sapper has no barrow. Building icons are whole, dark and shrunk into the box; the Mining Camp's is a gold blob.

### Units

All foot wear the white surcoat and cross (DISTINCTNESS); one silhouette per unit holds through its Age names, and the Age changes kit, never the outline.

| Unit (`key`) | Role | Class | H × W at 1× (target) | Silhouette (the black shape, one line) | The tell (changes the black shape) | Icon |
|---|---|---|---|---|---|---|
| Villein (`worker`) | worker | W1 | 20 × 16, mass 0.85 | A short man bent 20–30° at the waist, head ahead of his toes, under a wide straw brim drooping at the edges | A lumpy tied sack, a third of his height, humped above the head line over one shoulder, the mattock lashed head-down inside its outline; laden, the sack is lit gold | Bust: straw brim with the team band, the sack's hump and mattock head in frame |
| Militia → Man-at-Arms → Long Swordsman → Longer Swordsman (`melee`) | melee | W2 | 24 × 16, mass 1.0 | A tall narrow man standing straight, legs braced wide, behind a dark kite shield held square to the viewer | The kite, chin to knee and pointed below the knee, bulging forward of the body; helm by Age (leather cap, kettle, great helm, plate); the Longer Swordsman's absurd blade held point-down beside the kite to the ground, hilt at the chin, never above the head | Bust: helm and the kite's face with the team cross, blade over its rim |
| Archer → Crossbowman (`ranged`) | ranged | W2 | 23 × 22, mass 1.0 | A man turned three-quarter, pointed hood on top, one arm straight out to the side | A horizontal span at the shoulder ≥1.6 × the shoulders: a short recurve at full draw (the Crossbowman: a crossbow levelled, prod a short bar across its end; never a pavise); quiver tips spiking behind the far shoulder | Bust: hood point, the drawn bow running across the frame |
| Longbowman (`longbow`) | ranged | W2 | 27 (stave) × 18, man 24, mass 1.0 | A man side-on at full draw beside a straight stave held at arm's length, top and bottom past his head and feet | The stave, taller than the man, strung and dark, away from the body; a tall-crowned narrow-brimmed hat (band at the crown's base) | Bust: the hat crown and a long vertical stave across the frame |
| Powder Sapper (`sapper`) | sapper | W2 | 20 × 28, mass 1.1 | A man leaning 30° into a one-wheeled barrow longer than he is tall: longer than tall in every facing (facing S/N the barrow turns three-quarter so it shows beside him) | The wheel out front and a fat hooped keg in the bed, a lit fuse spark on top | Whole: man, barrow, keg |
| Monk (`caster`) | caster | W3 | 30 (crook) × 16, hood at 24, mass 1.2 | A ground-length bell of brown habit, no legs, tonsured head, one hand raised | A straight crook beside him, its hook above the head with a lit gold lantern; carrying a relic, a gilt reliquary box on his back | Bust: tonsure, team stole, the crook's lit hook in frame |
| Scout Cavalry → Knight → Cavalierish → Paladin (`cavalry`) | cavalry | W4 | 30 (pennon) × 32, horse and rider 24, mass 2.2 | A level dark warhorse in stride, drawn in profile or three-quarter, legs showing below a hock-length caparison, rider upright | The upright lance with its pennon high over the rider (lowered level in the charge); the white caparison with the cross on the flank grows with the Age, never past the hock; the Paladin adds a gilt sun on the flank | Whole: horse and rider, lance and pennon in frame |
| Trebuchet (`siege`) | siege | W5 | unpacked 34 × 44, packed 20 × 44, mass 3.5 | Unpacked: an A-frame on a wheeled timber bed, wider than tall at the base; packed: a long low wagon with the arm laid along it | The long throwing arm angled up past the frame, the counterweight box hung at its short end, the sling dangling; a white mantlet with the cross kept below the pivot | Whole, unpacked, arm raised |
| Dame Isolde, the Maid of Wendmere (`lionknight`) | hero | W6 | 36 (plume 38) × 44, mass 4.3 (≥ the Trebuchet) | 1.4 × the cavalry: a big charger in a caparison to the fetlocks with a jagged gilt hem, a cape lifting off the croup, a plumed great helm; nothing on her upright | The greatsword raised 45° forward; the cape; the keg with a ribbon at the saddle; the gold ring. Value: dark dappled charger, blued-steel armour, white only in the caparison and plume, mean ≤0.40 | Whole: mounted, plume, sword and cape in frame, gold rim |

### Buildings

Every building keeps one silhouette in all four Ages; the Age changes materials only (ART-BIBLE's ramps). (The House, Mining Camp, Ley Well, Stables, Archery Range and Castle sizes are as drawn in stage 1, the coordinator's ruling of 2026-12-09: each read right in the base and kept the archetype order.) A door on the south face and a team banner beside it on each. Mining Camp is 2×2 (`defs.ts` override; the data file says 3).

| Building (`key`) | Archetype | Footprint | W × H at 1× (target) | Silhouette | The tell (top third, ≥¼ width, reads in black) | Icon |
|---|---|---|---|---|---|---|
| Town Sentry (`hall`, Dim/Feudal) | seat | 4×4 | 64 × 80 | The widest body in the base: a ring of low lean-to roofs across the full 64 round a two-storey core with a great arched gate, arrow slits | A tall central bell-cote, ≥16 wide, the bell hung in an open arch (a hole through the black) under a pyramid cap: no other building has it | Roofline and bell-cote filling the top, gate below |
| Castle-Age Town Sentry (`keep`) | seat | 4×4 | 64 × 88 | The same ring and core in dressed stone, crenellated lean-to parapets; never a square keep | The bell-cote taller by a storey, corner pinnacles at its base | As the hall, slate and stone |
| Imperious Town Sentry (`castle`) | seat | 4×4 | 64 × 96 | The same, pale stone and gilt ridges | The bell-cote tallest, a gilded finial on its cap | As the hall, gilt finial in frame |
| House (`farm`) | supply | 2×2 | 35 × 30 | A plain low cottage under one steep gable with a chimney: the Empire's only plain gable | A fenced kitchen plot and woodpile across its front at ground level; built in rows | The gable, chimney and plot filling the box |
| Mining Camp (`mineworks`) | drop-off | 2×2 | 32 × 26 | An open-sided lean-to shed on posts, roof sloping one way, no walls | A handcart heaped with gold ore under it and a gold pile spilling out the open side, in the gold's colour | Cart and gold heap close, shed roof above |
| Ley Well (`leywell`) | drop-off | 2×2 | 29 × 28 | A low ring of standing stones round a stone well-curb, open to the sky | A timber windlass over the curb and pale ley light welling up out of the ring | The curb, windlass and light |
| Barracks (`barracks`) | production | 3×3 | 48 × 44 | A long low hall, wider than tall, with one big dark double door facing the viewer and a fenced drill yard beside it | A tall rack of upright pikes and kite shields at the yard's end, rising past the eaves; a quintain (dummy on a pivot arm) in the yard | The big door and the pike rack with kites |
| Stables (`stables`) | production | 3×3 | 48 × 32 | A long low stable of half-doors under a catslide roof, a paddock fence along one side | A horse standing in the paddock, head and neck breaking the eave line, and a domed hay rick at the far end | Whole horse head over the half-door, hay rick behind |
| Siege Workshop (`workshop`) | production | 3×3 | 48 × 58 | A wide open-fronted timber shed, its yard cluttered with beams | A half-built trebuchet arm angled up past the roof with its counterweight box, and a big spoked wheel leaning at the side (not a crane) | The arm and wheel across the frame |
| Archery Range (`mill`) | tech | 3×3 | 46 × 35 (shed 40 wide) | A long open-fronted shooting shed, low, posts and a lean-to roof | Two ringed straw butts on tall trestles out front, faces at the eave line, each ≥8 px; bows racked under the eave | The two butts large, shed behind |
| Blacksmith (`smith`) | tech | 3×3 | 44 × 50 | A squat forge house with an open front and red glow | A fat stone chimney rising past the ridge with a smoke plume, ≥12 wide; a big anvil on a stump out front | Anvil, glow and chimney |
| Monastery (`arcane`) | tech | 3×3 | 46 × 52 | A low arcaded cloister walk, its arches gaps in the black, round a small court | A squat octagonal lantern tower with a low pointed cap, its windows lit warm gold by the relics inside; no bell | Lantern tower and lit windows, arcade below |
| Chapel (`chapel`) | tech | 3×3 | 44 × 70 | A narrow stone nave with a pointed door | One tall needle spire at one end topped with a gold sun disc ≥10 px; no tower, no bell | Spire and sun disc filling the height |
| Watch Tower (`tower`) | defence | 2×2 | 26 × 64 | A tall round tower of rubble and timber | An overhanging timber lookout platform under a conical shingle cap, a lantern on a bracket (the detector) | Top half: platform, cap, lantern |
| Guard Tower (`guardtower`) | defence | 2×2 | 28 × 68 | A taller dressed-stone tower, straight-sided | A crenellated top wider than the shaft on corbels, arrow slits in it, a pennant | Crenellated head and slits |
| Bombard Tower (`cannontower`) | defence | 2×2 | 30 × 64 | A thick-shouldered stone tower, the top a broad gun deck | A fat iron barrel jutting out of the top at about 15°, a smoke puff at the muzzle | Barrel and gun deck |
| Castle (`fortress`) | fortress | 4×4 | 67 × 66, the heaviest mass in the base | Broad and squat: a crenellated curtain wall across the full 64, two round corner towers, a square keep behind; wider than tall, never the Sentry's ring | A great team banner on the keep and arrow-slit towers at both ends; no bell | Curtain wall, towers and banner filling the box |
| Wonder (`wonder`) | wonder | 4×4 | 64 × 104 | A cathedral: twin west towers and a long nave, the tallest thing on the map | A central gilded spire, a rose window ≥16 px, scaffolding still clinging to one tower | Spire, rose window, scaffold |
| Stone Wall / Palisade Wall (`wall`) | wall | 1×1 | 16 × 18 | One block: sharpened stakes (Dim), then coursed stone with a merlon | The merlon or stake points on top | One segment, end-on |

### Open for the user
- **Scale against AoE2:** our line man (24) is nearly a House's height (26); an AoE2 villager is about 0.4 of a house. Matching it means smaller units in every people (a global sim change through `stature.ts`), so this sheet keeps today's scale.
- **The Town Sentry keeps one shape through its tiers** (lean-to ring and bell-cote; the cote grows). Today the Castle-Age and Imperious tiers are keeps, like the Castle.
- **The Castle becomes broad and squat** (curtain wall and corner towers, wider than tall) instead of a tall keep.
- **The Monastery loses its bell** (the seat's emblem) for a lantern tower lit by the relics.
- **Isolde's value:** a dark dappled charger and blued steel under a white caparison, against ART-BIBLE's white charger. The alternative is to keep the white horse and accept a mean over 0.40.
- **The Longer Swordsman's joke** moves to a blade carried point-down to the ground, so nothing goes above the head.
- **The Wonder keeps its scaffold when finished** (the joke: it is never done). Confirm, or drop the scaffold on completion.

---

## The Company of Zeroes (`coin`): Company of Heroes

**The parody in a line.** The heroic band of brothers as a band of contractors: squads, cover, flags and veterancy, but every man is a line in a ledger (a "zero" when he doesn't come back), the flags are claims that pay, and the hero is a captain on a mule with her fourteen shares in the saddlebags.

**The look in a line.** Knots of short, broad sellswords in patched ochre under wide level brims, guns on the diagonal, and everything else on wheels, poles or canvas, packable by sunset.
- **Shape:** clusters and diagonals; men short and broad under a level brim; machines on big wheels; buildings of canvas, poles and parked wagons behind earth sacks.
- **Material:** patched ochre, drab and madder cloth; dull steel with one lit edge; wagon-worn timber; stained canvas; lumpy earth sacks.
- **Magic:** none. It is bought: gold glints (coin, scales), powder flash and grey-white smoke.
- **Team colour:** a 2 px diagonal sash and the hat's dyed crown on every man; a strip on loads (saddlebags, the Ribald's box, the Powder Cart's trail, bonnet stripes); pennants on stakes and tents. Never a panel, a tabard or a whole hat.

**Reference:** From Company of Heroes: squads told apart by kit and posture (a weapon team crouched behind its gun, the engineer by the charge he carries), vehicles far bigger than men, sandbag lines, flags on poles, buildings that show their job (the vehicle door, the sandbag ring round the HQ). From Age of Empires II: one silhouette per function (the range's targets, the stable's horses, the smithy's chimney), small units against big buildings you can read at a glance, team colour as a strip.

**The line:** the Triflemen: **20 px tall at 1×, 15 wide** per man (brim 1.6× the head, puffed shoulders the widest part below it), mass ≈ 240 px. A short, broad, slouched body, 0.85 of the old 2.875-unit man. So: W1 16–18 · W2 20–22 · W3 24–26 (mass ≤ 1.3) · W4 24–30 (1.8–2.5) · W5 26–40 (3–4.5) · W6 1.4× its likeness (≥ 2.5).

**What reads wrong today:**
- Seven of fourteen units are one short brimmed man with a blue sash: Pikeneers, Triflemen, the Ribald and Powder Cart crews, the Petardier, the Lairbreaker, and the Arbalest behind its board. The guns and the petard are props at a man's height: the Ribald measures 18.5 px and 0.83×, the Powder Cart 21 px and 0.86×, so the siege is drawn as a man (W5 wants 3–4.5×).
- The ladder fails:
  - the Pikeneers stand 26 tall with an upright pike, over the line's 21.5;
  - the Tallyman is 34 tall at 1.48×: over W3's 1.3 and level with the Outrider;
  - the Outrider is 1.48× (W4 needs 1.8–2.5) and is drawn front-on, taller than long;
  - the Camp Wagon is 1.83× (W5 needs 3+), and the Shearman 5.04× (cap 4.5);
  - Nell at 44 px is the tallest thing the Company fields.
- Every unit icon is a bust of the old doll: the Hired Drake, the Spyglass Balloon, the Powder Cart, the Arbalest and the Petardier are all a man in a kettle hat, and the Tallyman wears a top hat, which is ruled out. The Shearman's icon is a tiny front-on box. Building icons are whole buildings shrunk into the dark.
- The Muster Post, Bolt Yard, Remount Lines and Tallyhouse are one thatched awning stall with a blue valance. The HQ and the Fortified Camp are the same round pavilion, and the Fortified Camp is drawn smaller than the HQ. The Counting House is a scaffold tower, which reads as a defence.
- Building proportions:
  - every 3×3 is 53–70 px tall on 48 wide, taller than wide, so production reads no wider than tech;
  - the Cook Tent is 50 tall on 32 wide, where supply should be lower than wide;
  - the Counting House is 118 tall, over the seat's 96.
- There is art for the Claim (`mineworks`), which the Company never builds, and none for the Pavise.

### Units
| Unit (`key`) | Role | Class | H × W at 1× (target) | Silhouette (the black shape, one line) | The tell (changes the black shape) | Icon |
|---|---|---|---|---|---|---|
| Pikeneers (`worker`, squad of 3) | worker: builds, Pavises, stakes | W1 | 17 × 16, 0.9× | a man bent 30° forward under a lashed bundle of sharpened stakes on his back, a spade blade-down in hand | the bundle's 3–4 points fanning up behind and beside the brim, offset to one side; the bend. Never a pike held upright (fighting: one stake pulled and levelled) | bust with stake points and spade haft in frame |
| Triflemen (`melee`, squad of 5) | the line: handguns | W2 | 20 × 15, 1.0× | upright, square-shouldered, a level brim; a long handgun across the chest at the port, the muzzle past the far shoulder | the long gun's diagonal through the body; five men in a loose stagger, no two in step; firing, levelled with a smoke puff | bust with brim and the handgun's diagonal, match-cord curl |
| Arbalest Team (`ranged`, team of 3) | armour-piercing ranged | W2 | 18 × 18, 1.1× | each man kneels behind his own planted pavise, a flat-topped plank rectangle 14 × 11 with the coin on it; brim and a wide crossbow prod over its top edge | the hard straight-edged board, the only one in the people; the prod sticks out sideways past it. On the move the board is slung on the back | bust behind the board's top edge, the prod across the frame |
| Ribald Gun Team (`ribald`, gun + 2 crew) | suppression, pin | W2 | gun 14 × 24, 1.15×; crew 14 × 14, 0.7× | the gun: a low two-wheeled box cart, a fan of 5–7 short barrels splayed forward, a gunner kneeling behind, only his brim above the box. The crew kneel beside it with an ammunition box | the barrel fan, lower than any man and longer than tall (the machine-gun team crouched at its gun); firing, the fan smokes at once | whole: the cart and its fan, a brim behind |
| Petardier (`sapper`, team of 2) | demolition | W2 | 18 × 18, 1.0× | hunched in a running lean, a bronze bell held in both arms in front of the chest, bigger than his torso, the brim pulled low | the round dome bulging forward at chest height, with a lit fuse curling up from its crown. No gun | bust with the bell and the spark in front |
| Lairbreaker (`lairbreaker`) | elite monster hunter | W2 (top) | 22 × 20, 1.2× | broad and heavy-shouldered, ragged monster-hide cape; a long-hafted axe held forward and down, blade out | **no brim**: a pale troll skull worn as a helm, two broken tusks pointing **up** (never horns swept down, which are the Gnash's); the axe head forward of the body | bust with the skull helm and the axe head |
| Tallyman (`caster`) | caster, forward refill point | W3 | 25 × 14, 1.25× | a stout bell: a long patched coat to the ground, no legs, a brim; a ledger under one arm, a purse at the belt | a rod raised above the head with the writ: a pale square sheet and a hanging seal, the lightest shape on him. No staff, no top hat | bust with the raised writ and the ledger |
| Outriders (`cavalry`, pair) | horse archers, fast stakers | W4 | 26 × 32, 2.0× | side-on: a small shaggy dun pony, level back, low head, long tail; the rider leans forward under a wide-brimmed kettle hat | longer than tall on four legs mid-stride; the bow drawn out sideways, never anything upright | whole: pony and rider at the draw |
| Spyglass Balloon (`scout`) | scout, observation post | W4 | 30 × 20, 2.0× | a tall pear-shaped envelope of patched canvas gores in a rope net, a team band at its widest point, a small wicker basket on ropes; shadow offset well below | the round-topped teardrop, the only one in the people; a long brass spyglass poking sideways out of the basket | whole |
| Powder Cart (`siege`, gun + 1 crew) | siege, Barrage | W5 | gun 26 × 36, 3.0×; crewman 20 × 16 | a fat hooped bombard (a third as thick as it is long, flared muzzle) laid low (≤15°) on a heavy carriage; spoked wheels nearly a man tall; the trail on the ground behind with a gunner kneeling at it | the fat low barrel over big wheels, wider than tall. Unlimbered, the trail's spade digs in. The second man carries a keg on his shoulder and a rammer | whole: barrel and wheel |
| Hired Drake (`air`) | strafing flier | W5 | 30 × 52, 3.2× | a grey-scaled wyvern with bat wings spread level, long neck and tail, two legs tucked; a saddle carries a brimmed gunner; shadow offset | the wing span. A tally board of scraps from every side's banner hangs from the saddle (the gag); the team strip is on the saddle blanket | whole, wings spread |
| Camp Wagon (`camp`) | a packed building on the road | W5 | 30 × 44, 3.5× | a long covered wagon on four big wheels, the hooped canvas bonnet bulging and patched, crates hung off the tail, one ox yoked | tent poles and a furled standard lashed along the top, sticking out past the back: a building folded onto wheels. Team stripes on the bonnet's end flap | whole, side-on |
| Shearman (`shearman`) | the tank; cover in its lee | W5 (top) | 36 × 72, 4.5× | a long, slab-sided war wagon of overlapping planks, flat-topped and taller than the two oxen yoked in front, plank skirts over the wheels, the coin painted on the side | the flat slab's length, twice the Powder Cart's; a swivel gun on a post at top centre, smoking when it fires | whole, side-on |
| Captain Nell Fourteen-Shares (`captain`) | the levelling hero | W6 | 36 × 42, 2.8× (1.4× an Outrider) | a pale dun mule with a dark dorsal stripe and mealy muzzle, short deep body; Nell upright under a wide brim with a big plume; the gold ground ring | the mule's ears, standing at least a head tall; saddlebags bulging past both flanks with the team strip; a short coin standard, its disc bigger than her head and no higher than her plume | whole: mule and rider |

### Buildings
| Building (`key`) | Archetype | Footprint | W × H at 1× (target) | Silhouette | The tell (top third, ≥¼ width, reads in black) | Icon |
|---|---|---|---|---|---|---|
| HQ Camp (`hall`) | Seat | 4×4 | 64 × 80 | a great double-peaked marquee (a ridge between two poles), a big dark door flap tied back at the centre, a covered command wagon nosed in at the right, a curved double line of earth sacks in front | the company standard, the tallest pole in any camp: a square banner on a crossbar with a gold coin, and the marquee's twin peaks | the standard over the twin peaks |
| Fortified Camp (`keep`) | Seat | 4×4 | 64 × 88 | the same marquee behind a stockade of sharpened logs at half height across the front, with a timber gate | the standard, taller, with a second pennant under it; the row of stockade points cuts the lower silhouette | the standard over the stockade points |
| Counting House (`castle`) | Seat | 4×4 | 64 × 96 | marquee plus a squat, iron-banded timber strongroom with a hip roof on the left, a big gilt coin sign hung from its eave. No scaffold tower (that look belongs to the Watch Wagon) | the standard at its tallest with a gilt coin finial; the strongroom's boxy shoulder | the coin sign and the standard |
| Cook Tent (`farm`) | Supply | 2×2 | 32 × 22 | a low round bell tent on one pole, and beside it a tripod over a cauldron; sacks and bowls | the tripod and cauldron at ground level, a wisp of steam. Nothing taller than the tent: it reads as one of many | tent and cauldron |
| Muster Post (`barracks`) | Production | 3×3 | 48 × 44 | a long, low, open-fronted army tent, wide gable, with a big dark mouth; a straw dummy on a post and a drum in the yard | an upright rack of handguns and stakes at one end, its diagonals bristling above the roofline | the rack's bristle beside the dark mouth |
| Remount Lines (`stables`) | Production | 3×3 | 48 × 36 | a long, low lean-to on posts, sloping one way, open-fronted, a hay rick at one end; the lowest production building | two shaggy ponies in profile at a rail in front, their necks and heads breaking the front line | the ponies' heads at the rail |
| Powder Store (`workshop`) | Production | 3×3 | 48 × 48 | a low earth-banked magazine with a sod roof and a heavy dark door the Shearman rolls out of; kegs stacked in a pyramid, a fat bombard barrel on chocks in the yard | above the roof on a short mast, a half-filled patched balloon envelope, round and sagging | the envelope over the keg pyramid |
| Drake Pens (`aviary`) | Production | 3×3 | 48 × 56 | a timber palisade pen with a big dark gate | a tall gallows perch (a post and crossbeam) at one side, the drake hunched on it with its wings half open above the pen | the drake on its perch |
| Armourer's Wagon (`smith`) | Tech | 3×3 | 48 × 40 (wagon 36) | a parked box wagon on chocked wheels, its side let down into a bench, shields hung along it; a grindstone and an anvil on a stump beside it | a tall iron stovepipe from its roof, with an orange glow at the base and a smoke plume (≥12 px with the smoke) | stovepipe, glow, anvil |
| Bolt Yard (`mill`) | Tech | 3×3 | 48 × 40 | a low open shed with crossbows racked under it | two pale round straw target butts on an A-frame, taller than the shed, with bolts in them | the target butts |
| Tallyhouse (`arcane`) | Tech | 3×3 | 48 × 44 | a small canvas counting booth with a counter and a strongbox | a giant balance scale on a post above the roof, the beam ≥16 px, two pans hanging, gold glinting in one: the Company's "magic" is money | the scales |
| Watch Wagon (`tower`) | Defence | 2×2 | 32 × 64 | a two-wheeled cart base under a tall trestle of poles narrowing upward | a crow's-nest basket at the top with a heavy crossbow on a swivel jutting out sideways, and a pennant | crow's nest and crossbow |
| Pavise (`wall`) | Wall | 1×1 | 16 × 12 | a curved double line of lumpy earth sacks with a plank board planted behind, lower than a man | the sandbag lumps (not the Arbalest's standing board) | the sack line |

### Open for the user
- **Hero against the vehicles.** Nell at 2.8× is smaller than the Company's W5 machines (the Shearman is 4.5×). Read literally, §1's "no unit outsizes a higher class" forbids that. I sized W6 from her likeness, 1.4× the Outrider, rather than above the vehicles. Confirm.
- **The Powder Cart moves to W5** (26 × 36, 3× line), much bigger than CoH's mortar team. The class table and the bombard ruling force it. Confirm, or let crewed guns sit lower.
- **The Hired Drake is W5, not a W4 light flier.** It is the dearest regular unit. Confirm.
- **Every Arbalest has his own pavise board,** so a squad's men stay alike, instead of one board for the team of three.
- **One bell per Petardier,** carried in front. The doc's "a bell slung between two men on a pole" can't be drawn, because the two men are separate units.
- **The Lairbreaker drops the brim for a troll-skull helm.** He is the only Company man on foot without one, and the helm is his whole tell.
- **The Powder Store's tell is a half-filled balloon** (it makes the balloon, the Petardiers and the Shearman). The alternative is a half-planked Shearman hull on a gantry.
- **Drop the Claim art** (`mineworks`): the Company raises none.
- **Not specced here:**
  - the Hill Troll and the Warg (Lairbreaker Contract) keep the neutral sheet's art;
  - the stake (a tall pole, a square team pennant with the coin) is the people's map identity, but it isn't a building and needs its own 1× spec.

---

## The Brotherhood of the Gnash (`horn`): Command & Conquer

**The parody in a line.** The crystal cult with a war machine: a prophet who never stays dead, a harvester everyone hunts, a base built from a list that goes dark when the power dies. Ours is a horde of tar and hide that eats a green rock that burns its own feet, and runs its power off war drums.

**The look in a line.** Broad, low and horned: soot-black hide and tarred timber, tarnished bronze, bone, and Bitterium's sick yellow-green in every lamp, breech and coil; beasts carrying machines; the base's skyline is its defences.
- **Shape:** squat men with heads forward; beasts and vehicles longer than tall; round felt domes in log compounds; only the defences and the seat's crane and mast rise tall.
- **Material:** soot and tar on hide, tarred split timber, riveted bronze with one lit edge, bone (tusks, stakes, fist paint), shaggy wool on beasts.
- **Magic:** Bitterium, faceted shards hue ~95°, a step brighter than looks right raw (the grade dulls greens); the Obelisk's cold dark violet is the only other light.
- **Team colour:** hide drapes, banners and pennants on poles on beasts and buildings (never a square standard: that's the Company's); on a man, trim of about an eighth (kilt strips, cape, a band on a tube or keg).

**Reference:** from C&C, a structure tells its job by its shape (the yard's crane, the refinery's silo and harvester dock, the power plant's stacks, the Hand's fist, the radar dish, the obelisk as the tallest needle), and vehicles weigh 2–3 men, with the harvester and MCV the biggest after the Mammoth. From AoE2, small units against big legible buildings, one silhouette per function, cavalry clearly heavier than foot, and icons that show the thing whole and lit.

**The line:** the Conscript, squat and broad (DISTINCTNESS: 0.9 high × 1.3 wide): **21 px tall × 22 px wide at 1×**, mass ≈ 300 px. Today's 23 px moves to 21 (a `stature.ts` change).

**What reads wrong today:**
- **Weights.** Ruk is 1.36× line (a hero needs ≥ 2.5). Every beast and vehicle is under its class: the Tusk Rider is 1.43× (W4 is 1.8–2.5), and the Hogvester (1.75), Hogtillery (1.88) and Flame Tankard (2.01) all fall under W5's 3–4.5. On foot, the Blackened Hand (0.78), Sabotusk (0.56) and Borrowed Dead (0.45) are too light, and the Drudge is as tall as the line (22 px).
- **Every beast is drawn face-on.** The Tusk Rider, Hogtillery and Hogvester are one round boar face with tusks. The rider's glaive, the towed barrel and the sledge don't show in idle, and none of them is longer than tall. The Yak is 45.5 px tall, over the W5 cap.
- **The Tusker is a castle on legs:** 83.5 px tall, face-on, its crenellated howdah half the shape. The Recon Bladder is 40 px tall, a round balloon like the Company's Spyglass Balloon.
- **Buildings don't fill their footprints** (the Power Drum, Lookout and Spirit Well are specks). The Hand, Boar Pens, Alchemist Den and Bloodforge are one small timber hut with a different prop. The Altar of Blood and Rocket Pit stand as tall as the seat and over the defences. The Altar's tusks echo the Pens' tusks, and the Spirit Well glows violet, which is the Obelisk's colour.
- **Icons:** the Tusk Rider, Hogvester and Porca icons are three boar faces, the Hogtillery's is a goggled face round a gun mouth, and the Yak's is a speck. Building icons are the whole building shrunk dark onto black, and team blue is the brightest thing on each.

### Units
| Unit (`key`) | Role | Class | H × W at 1× (target) | Silhouette (the black shape, one line) | The tell (changes the black shape) | Icon |
|---|---|---|---|---|---|---|
| Drudge (`worker`) | worker: seeds blossoms, repairs, captures | W1, 0.85× | 18 × 20 | a hornless man bent double under a lumpy sack slung behind one shoulder, rising behind his bare head; a mallet hangs down in front | the off-centre hump behind the head; nothing in front but the mallet | bust: the sack hump and mallet head in frame |
| Conscript (`melee`) | melee line | W2, 1.0× | 21 × 22 | a low wedge behind a round hide-and-bronze shield held forward; legs wide, head ahead of the shoulders; a bowl helm with ram's horns sweeping forward and down to free hooks | the shield disc out front, and two horn hooks breaking the head's outline | bust: the shield rim with its bright boss, and a horn hook |
| Rocket Shoulder (`ranged`; Rocket Spotter after research) | ranged armour-breaker | W2, 1.0× | 21 × 30 | a squat man under a fat bronze tube longer than he is tall, level on the shoulder, jutting front and back; kneels to fire | the long horizontal bar across the top of the shape | bust with the tube across the frame, the green breech lit |
| Sabotusk (`sapper`) | sapper | W2, 0.9× | 19 × 20 | a sprinter leaning 45° forward in full stride, a round keg charge hugged to his chest, a lit fuse trailing over his shoulder | the load sits in **front** (the Drudge's sits behind), plus the forward diagonal and the trailing fuse | bust: the keg and the fuse's spark |
| Borrowed Dead (`borrowed`) | summoned fodder (Kesk's Loan) | W2, 0.9× | 20 × 18 | a stooped skeleton in rags, skull jutting, arms hanging long, a broken blade dragging; grave-green light in the ribs | see-through: daylight between ribs, arms and legs, the only gappy figure of the people | bust: the skull and lit rib cage |
| Blackened Hand (`caster`) | caster | W3, 1.1× | 26 × 15 | a tall hooded column, robe flaring to the ground, one black-burned hand raised above the head, a staff topped with a bronze open hand gripping a crystal | two verticals above the head (the hand and the staff); the tallest on foot | bust: the raised black hand and the lit crystal |
| Tusk Rider → Stealth Boar (`cavalry`) | cavalry; hidden striker once sworn | W4, 2.1× | 24 × 34 | a long, low war-boar in 3/4 profile, a bristle ridge along the spine, the rider upright and leaning into a glaive held level past the snout like a lance | the level glaive over a long back, with tusks up and forward; the Stealth Boar is the same shape with crystal-ash shimmer (an effect, not a silhouette) | whole: boar and rider in profile |
| Porca (`air`) | gunship flier | W4, 2.3× | 24 × 34 (shadow 8 px below) | a fat war-sow in a bronze harness, a bronze ducted fan on an outrigger to each side, a rider on her back, a rack of rockets under her belly | two fan discs held out from the body (a dumbbell nobody else has) | whole: sow, both fans and the rockets |
| Recon Bladder (`scout`) | air scout, detector | W4, 1.8× | 22 × 30 (shadow 10 px below) | a stitched hog's bladder blown up long like a sausage, its neck tied off with a hide fin, a small basket under it holding a Drudge with a spyglass | a long horizontal oval aloft; the Company's balloon is a round globe | whole: the bladder and its basket |
| Hogvester (`hogvester`) | harvester | W5, 3.2× | 28 × 44 | a big boar in 3/4 profile, head low, dragging a long, flat iron sledge heaped with green crystal no higher than its back | the long flat sledge behind, with no wheels and no barrel; the green heap | whole: boar and the glowing heap |
| Flame Tankard (`tankard`) | close assault, fire | W5, 3.0× | 28 × 40 | a squat bronze tankard on two big spoked wheels, its spout forward with green fire at the lip; two horned Conscripts shove the shafts from behind | the round tank between two wheels, with two small horned heads behind it and no beast | whole: tank, spout flame and crew |
| Hogtillery (`siege`) | artillery | W5, 3.6× | 34 × 50 | a bigger, slower boar towing a two-wheeled carriage; a long barrel rises 35° forward over the boar from the carriage | the rising diagonal barrel, a spike over the beast from every facing | whole: the barrel diagonal across the frame |
| Mobile Construction Yak (`camp`) | mobile seat (the MCV) | W5, 4.2× (the largest W5) | 38 × 48 | a shaggy yak, wool to its hooves, under a tall folded felt dome lashed in bronze, the crane boom folded along the top and poking forward over the horns | the dome on the beast, plus the boom's forward stick | whole: yak, dome and boom |
| The Prophet Ruk (`oldtusk`) | champion | W6, 2.7× | 36 × 28 (1.4× the Blackened Hand) | an old prophet in a broad bell-shaped mantle to the ground, grey braids, shoulders hunched and wide, a war drum slung at her hip, a heavy staff crowned with a cluster of crystal; on the gold ground ring | the drum disc out to the side and the mantle's wide bell (the Hand is a narrow column) | bust: face and braids, the drum rim and the crystal cluster |
| Mammoth Tusker (`tusker`) | ultimate | W7, 9.5× (≥ 2 × the Yak) | 60 × 76 | a war mammoth in 3/4 profile, its back sloping from the hump, wool to its feet, four bronze-banded tusks forward; a narrow soot-timber howdah (the beast is at least two-thirds of the shape) with twin crystal tubes, team drapes with the bone fist | four tusks and a low howdah on a long body; no crenellations, nothing tower-like | whole: the beast in profile, tusks and tubes |

### Buildings
| Building (`key`) | Archetype | Footprint | W × H at 1× (target) | Silhouette | The tell (top third, ≥¼ width, reads in black) | Icon |
|---|---|---|---|---|---|---|
| Construction Yurt (`hall`) | seat | 4×4 | 64 × 60 | a big round felt yurt (a dome, never a gable) banded in bronze in a log compound, a timber crane on its side with the boom reaching out past the dome, a crystal load hanging from it | the crane boom over and past the dome | framed on the dome and the crane's elbow |
| Raven Tower (`keep`) | seat, tier 2 (the radar) | 4×4 | 64 × 84 | the same yurt with the crane, plus a timber mast rising from the dome carrying a huge bronze listening horn that turns, ravens on the spars | the horn bell on the mast, about 20 px across | framed on the horn and the dome's top |
| Temple of Gnash (`castle`) | seat, tier 3 | 4×4 | 64 × 92 | the yurt raised on a stepped stone plinth, its dome darkened with tar and ringed in tusks, crowned by a spire of Bitterium shards; the crane and horn stay | the crystal spire crown, lit | framed on the crystal crown and the upper dome |
| Power Drum (`farm`) | supply (the power plant) | 2×2 | 32 × 22 | a giant war drum lying on its side as a squat house: hide head facing up, bronze-laced, two stubby bronze vent stacks no higher than its rim, green glow at the vents; built in rows | the drum's round lacing and the pair of short stacks | framed on the drum face and both stacks |
| Bitter Blossom (`mineworks`) | drop-off (the crystal bloom on a vein) | 3×3 | 48 × 30 | a low ring of field stones around a fist of jagged crystal shards bursting from the ground, with smaller shards spilling out of the ring | the shard burst, yellow-green, the only crystal-shaped building | framed on the shards |
| Bitterium Refinery (`refinery`) | drop-off (the refinery) | 3×3 | 48 × 36 | a squat bronze silo-vat on stilts on one side, a low timber dock ramp on the other where the sledge unloads, a pipe between them, crystal heaped at the dock and glowing at the vat's lip | the vat's round silo top and the open dock with its green heap | framed on the vat and the dock heap |
| Spirit Well (`leywell`) | drop-off (aether) | 2×2 | 32 × 30 | a ring of bone stakes on standing stones around a hide-skinned well-head, a skull-hung tripod over it, pale spirit smoke rising (no violet) | the tripod and the smoke column | framed on the tripod and the smoke |
| Hand of Gnash (`barracks`) | production (Conscripts, Rocket Shoulders, Tusk Riders, Hogtillery) | 3×3 | 48 × 46 | a long, low hide-and-timber longhouse with a big dark door facing the viewer; a huge clenched bronze fist on its forearm bursts up through the roof ridge | the fist, at least 20 px wide, the loudest prop in the base | framed on the fist and the door |
| Boar Pens (`stables`) | production (Flame Tankard, Mammoth Tusker; opens the Altar) | 3×3 | 48 × 40 | a wide, low hide barn with a wide dark gate under a boar's head with snout and tusks; a log-fenced pen in front with a war-boar in it | the boar's head over the gate (≥ 12 px) and the fence line | framed on the boar head and gate |
| Hellipad (`aviary`) | production (Porca) | 3×3 | 48 × 40 | a scorched stone landing deck raised on stout timber stilts, a bone-ringed landing circle on top, a tall mast at one corner flying a team hide windsock | a flat table on legs plus one mast; nothing else of the people is flat-topped | framed on the deck edge, the ring and the windsock |
| Alchemist Den (`workshop`) | production (Sabotusk, Recon Bladder) | 3×3 | 48 × 44 | a low soot-black hut, a pot-bellied copper still leaning over it with a coiled pipe, and a half-blown bladder tethered above the roof | the still's belly and pipe, taller than the hut, with the bladder beside | framed on the still and the bladder |
| Rocket Pit (`mill`) | tech (range research) | 3×3 | 48 × 42 | a sunken pit walled in sandbags of hide, a timber launch frame tilting a fat rocket up at 60°, spent tubes racked by it | the angled rocket, never vertical (vertical is for the defences) | framed on the rocket and its frame |
| Bloodforge (`smith`) | tech (smith) | 3×3 | 48 × 46 | a squat beehive kiln of clay and bronze, its mouth glowing hot, a tall bronze chimney belching smoke, a big anvil out front | the chimney and smoke plume over the kiln dome | framed on the chimney, the glowing mouth and the anvil |
| Shrine of the Hand (`arcane`) | tech (caster) | 3×3 | 48 × 44 | a broad black stone tablet, flat-topped, on a three-step plinth, a green handprint glowing high on its face, green braziers either side | the tablet's square top with the lit hand; broad, never needle-thin like the Obelisk | framed on the glowing hand |
| Altar of Blood (`chapel`) | tech (holy: swears the Stealth Boar) | 3×3 | 48 × 46 | a low stone altar with a bronze blood basin, under two great tusks that curve up and meet in a point like a pointed arch, a hide banner hung inside | the closed tusk arch, a spire shape (the Pens use a boar's head, not tusks alone) | framed on the arch and the basin |
| Lookout (`tower`) | defence (the detector) | 2×2 | 32 × 64 | an open timber stilt tower, its legs splayed on the base, a hide-roofed crow's nest with a caged green crystal lamp blazing at the top | the lit lamp cage on open legs: see-through, unlike the Coil and the Obelisk | framed on the nest and the lamp |
| Tusla Coil (`cannontower`) | defence | 2×2 | 32 × 68 | a tarred mast wound with bronze rings narrowing upward, ending in a claw that holds a shard, on a cairn of field stone with team hide and bone stakes at its foot | the stacked rings and the claw with its shard; green arcs crawl down it | framed on the rings and the claw |
| Obelisk of Night (`guardtower`) | defence (the long-charge beam) | 2×2 | 32 × 76 | a smooth black stone needle tapering to a point, the tallest thing the Gnash build, a cold violet eye near the top, on a low stepped footing | the solid needle with its violet eye (the Coil is ringed, the Lookout open) | framed on the upper needle and the eye |

### Open for the user
- **The line drops from 23 to 21 px** (the squat body DISTINCTNESS set). That moves `stature.ts`, so it is a sim change.
- **Heroes against heavies:** W6 asks only ≥ 2.5×, so Ruk (2.7×) is lighter than the W5 machines (3–4.5×). I read "class order is size order" as not binding heroes; please confirm.
- **The Hogvester and the Yak are W5 heavies, not W4 beasts.** In C&C the harvester and the MCV are the biggest vehicles after the Mammoth.
- **Ruk resembles the Blackened Hand, scaled 1.4×,** not the Conscript. Her marks are the drum and a bell-shaped mantle.
- **Recon Bladder: concept tweak.** It becomes a long sausage-shaped bladder rather than a round balloon, to part it from the Company's Spyglass Balloon.
- **The Sabotusk carries his charge in front,** not strapped to his back (DISTINCTNESS had it on the back). Otherwise he shares the Drudge's back-load silhouette.
- **The seat tiers grow the yurt:** the Raven Tower adds a mast with a listening horn (the radar), and the Temple adds a plinth and a crystal crown. The crane stays at every tier.
- **The Power Drum gets two stubby vent stacks** (the C&C power-plant nod), kept no higher than its rim.
- **The Hellipad goes up on stilts** to earn a production building's size. A flat pad on the ground reads too small.
- **Icons follow §6:** busts for foot units, whole for the rest. AoE2 shows its foot soldiers whole too. Say if the squat Gnash should be shown whole.

---

## The Night Elms (`wild`): Warcraft III
**The parody in a line.** The ancient, sorrowful forest folk played as petty: trees that keep grudges and read every clause aloud, walk off when they dislike the site, and win by standing still in the dark.

**The look in a line.** The old wood after dark: tall pale-barked figures in leaf hoods, blue-grey crowns among the olive forest, and moonlight on an edge.
**Reference:** from WC3, the base of rooted giants, each with one oversized feature (a pool, arches, antlers, a nest, a boulder), heroes standing a clear head above their troops, and beasts drawn as beasts. From AoE2, one silhouette per function, small units against big buildings that fill their footprint, and everything readable in black at a glance.
- **Shape:** tall, rounded, vase-shaped. Organic curves, and nothing straight but a glaive's blade. Riders lean forward. Every building is grown (a tree, root or stone), never built.
- **Material:** bark a step lighter than the forest's, night leaf (blue-grey, under 30% saturation, never olive), pale ash fur, barred owl feather, and moss only at the feet. The pale is warm and broken, one step under the Empire's white.
- **Magic:** pale lavender moonlight `#b4a6ea` as small points and edges (glaive, lantern, pool, Starfell), under 10% of a sprite.
- **Team colour:** a rider's cloak and saddle cloth. On foot, ragged trim only (a hood band, the hem, a strip down the cloak's back). Ribbons in the boughs. On a flier, a saddle cloth or jess ribbons, never the wings.

**The line:** the Druid of the Clause, **24 px at 1× × 15 wide** (slender, long-limbed, 0.8 body width, leaning forward). This makes W1 19–22, W3 28–31, W4 22–30 at 1.8–2.5× mass, W5 26–40 at 3–4.5×, and W6 1.35–1.5× the unit it resembles. Today's line is 26.5 × 22, which is wider than slender.

**What reads wrong today:**
- **Off the ladder.** The Green Warden (hero) is 35 × 19 at 1.31× line and thinner than the Talion caster (1.58×). The Night Owl (W4) is 1.07×. The Mountain Gaunt is the tallest unit at 48 px (3.99×), bigger than the Uprooted Ancient (42, 3.07×) and the Priestess (2.56×). The Hauntress is taller than long (35 × 30, 1.64×).
- **Look-alike pairs.**
  - Hippogriff and Night Owl: the same pale bird, front-on, with blue wings up.
  - Hauntress and Priestess: both a pale cat seen head-on with a rider sitting up.
  - Clause, Sentinel, Talion and Warden: four hooded verticals.
- **Value.** The melee, the Bear and the Ancient have a mean of 0.24, and the Sentinel 0.27: inside the forest ground's band. The Talion's flat white robe is the Empire's white.
- **Buildings.**
  - The three seat tiers are one canopy. The Ancient of Lure and the Ancient of Wynd (71 px) rise above the Prosecutor (67), so the tower isn't the tallest.
  - Several are thin, tall shapes off their archetype:
    - the Wellspring is 59 px on a 2×2;
    - the Moonwell (supply) stands 39 tall on 30 wide;
    - the Tree of Grudges is 112 tall, past the seat's 1.5× (96).
  - Three read as something else: the Bowyer's Glade as a tipi, the Entangled Vein as a hut, the Nightsabre Den as a pale lump.
- **Icons.**
  - The Hauntress and the Priestess are hooded women with no cat.
  - The Gaunt is a muddle of heads.
  - Four units are the same hooded face.
  - The buildings are whole, dark and small, and the three seat tiers are identical.
  - The Whisp has no generated art and no icon.
- **Team colour as mass:** whole blue wings on the Hippogriff and the Owl, and a blue cloak hem and robe on the Clause and the Talion.

### Units
| Unit (`key`) | Role | Class | H × W at 1× (target) | Silhouette (the black shape, one line) | The tell (changes the black shape) | Icon |
|---|---|---|---|---|---|---|
| Whisp (`worker`) | builds; works veins and wells from inside; Detonate | W1 | 20 × 12 (a 10 px mote floating 5 px over its shadow; mass about 0.6) | an upright teardrop flame, point up, with a clear gap of ground under it | the gap and a wispy tail curling down toward its shadow, with two orbiting sparks; the only floating light in the army | whole: the mote, its tail and sparks |
| Druid of the Clause (`melee`) | quick brawler, hides | W2 line | 24 × 15, mass 1.0 | an upright druid in a bearskin cloak flaring behind, leaning 10° | a bear-head hood with two round ears on top; claw gauntlets, one raised above the shoulder with talons fanned, one low and forward | bust: bear-ear hood and the raised claw |
| Sentinel (`ranged`) | archer | W2 | 24 × 18, mass 1.0 | side-on, leaning into a full draw | a deep crescent bow out in front (about 0.8 of her height, never taller than her: the straight stave is the Empire's); a pointed hood tip swept back; a quiver jutting over the shoulder | bust: hood tip and the bow's arc |
| Druid of the Talion (`caster`) | Entangle, Thicket, Wild Growth | W3 | 29 × 16 (staff top at 31), mass 1.2 | a bell robe to the ground (a triangle base, no legs), under a scalloped owl-feather mantle | a beaked cowl pointing forward; a crooked staff above the head forked round a lavender moon point; casting, the mantle spreads like wings. Barred grey-brown, never white | bust: beak cowl and the staff's fork |
| Bear of the Clause (`bear`) | shifted brawler | W4 beast | 22 × 34, mass 2.0 | a bear side-on on four legs, its head low and forward | a high shoulder hump with a frilled leaf mantle over it; no rider. Warm mid-brown with a lit hump (today 0.24 dark) | whole |
| Hauntress (`cavalry`) | fast raider, bouncing glaive | W4 | 26 × 36, mass 2.1 | a pale ash great-cat in a long low prowl, side-on, its tail curving up at the back | a low rider leaning forward under a team cloak, a three-crescent glaive raised high over the cat's head; a dark-striped coat, ears and muzzle readable | whole: cat, rider, glaive |
| Night Owl (`scout`) | detector, flier | W4 light flier | 22 × 36, mass 1.8 | front-on in a glide, its wings straight out flat like a plank | a round flat face with two ear tufts; team jess ribbons trailing below; a shadow offset under it | whole |
| Hippogriff (`air`) | anti-air flier | W4 flier | 28 × 40, mass 2.4 | side profile: an eagle's fore and a horse's hind, the wings raised in a V | a hooked beak forward, hooves dangling, a long horse tail streaming back; a team saddle cloth on the back (the wings ash, not team) | whole |
| Woken Oak (`treant`) | summoned for 30 s | W4 (summon) | 30 × 26, mass 2.2 | a squat forest tree on two stump legs, branch-arms swung out sideways | a round, lumpy olive crown (the forest's own tree, not night leaf), no face | whole |
| Mountain Gaunt (`siege`) | range-7 boulder thrower, eats trees | W5 | 34 × 42, mass 3.5 | a hunched giant, wider than tall, one arm's knuckles near the ground, a small head low between the shoulders | a mossy boulder (about 12 px) carried high on the lead shoulder and jutting out past the body; a crescent on that shoulder; no crown, no roots | whole: giant and boulder |
| Uprooted Ancient (`ancient`, 7 variants) | its building walking | W5 | 40 × 44, mass 4.3 (seat walkers 40 × 48) | its building's blue-grey vase crown carried on four striding root legs | its building's tell kept on top (tusk ring, nest, lantern, boulder, the seat's full crown); bigger than the Gaunt | whole, per variant |
| Green Warden (`warden`) | champion, Wake the Wood | W6 hero | 42 × 26 (1.45× the Talion), mass 2.6 | very tall, in a broad bark-and-leaf cloak that flares to the ground like a trunk's foot and trails behind | a crown of living antlers with leaves, spread twice the head's width; a staff with a hanging lantern; the gold ring | whole (a hero): the antlers fill the top |
| Priestess of the Gloam (`priestess`) | ultimate, Starfell | W6 (ultimate) | 36 × 50 (1.4× the Hauntress), mass 4.2 | a white, unstriped great-cat, larger, with its head up, side-on | an upright rider with a crescent bow drawn vertical; a round pale moon disc (about 10 px) behind her head breaking the top; the gold ring | whole: cat, rider, moon disc |

### Buildings
| Building (`key`) | Archetype | Footprint | W × H at 1× (target) | Silhouette | The tell (top third, ≥¼ width, reads in black) | Icon |
|---|---|---|---|---|---|---|
| Tree of Strife (`hall`) | Seat | 4×4 | 54 × 78 (its crown at 85%: the youngest tree; the coordinator, 2026-12-10: the tiers must part at a glance) | an elm's vase: a broad trunk splitting into root-buttresses that grip the whole footprint, and a door-hollow between them (no face) | the one full canopy in the base: a huge blue-grey crown wider than anything else, with team ribbons from its rim | crown and door-hollow |
| Tree of Aches (`keep`) | Seat, tier 2 | 4×4 | 64 × 84 (moon lanterns hang in its moss) | the same tree, heavier and broader | long moss curtains hanging from the crown's rim break its lower edge into a fringe | crown and fringe |
| Tree of Grudges (`castle`) | Seat, tier 3 | 4×4 | 70 × 105 (its crown at 110%, the dead fork breaking its outline) | the same tree, aged | the crown thinned into two lobes, with a bare dead fork stabbing up between them; lavender in the trunk's hollow | the dead fork over the lobes |
| Ancient of Woes (`barracks`) | Production | 3×3 | 48 × 44 | an ancient asleep on folded root-knees, its boughs resting forward like arms, lower than wide; no canopy | a war-bonnet of pale thorn-tusks fanned across the top (≥30 px); a big dark, lavender-lit hollow door between the knees | the tusk fan and the door |
| Nightsabre Den (`stables`) | Production | 3×3 | 48 × 40 | a low pale rock-and-root den, wider than tall, with a big dark round mouth | a pale great-cat lying along the roof, head up in profile with ears up (≥14 px); claw rakes beside the mouth | the cat on the roof |
| Ancient of Wynd (`aviary`) | Production | 3×3 | 48 × 60 | a bare ancient whose boughs fork up and out into a wide flat bowl; a hollow at its foot | a broad flat nest (≥32 px) on top with a hippogriff perched, wings half open | nest and perched flier |
| Bowyer's Glade (`mill`) | Tech | 3×3 | 44 × 48 | a low bower of living saplings bent into an arched tunnel, lower than wide | a giant crescent bow planted upright at one end, its tips 12 px or more above the bower and its string pale; a ringed straw butt on legs at the other end | bow and butt |
| Haunter's Hall (`smith`) | Tech | 3×3 | 44 × 44 | a broad hollow stump with a broken flat top and a door-hollow | a great pair of pale antlers mounted across the top (≥28 px tip to tip), two moon glaives racked crossed beneath them, and a whetstone wheel at the side | antlers and glaives |
| Ancient of Lure (`arcane`) | Tech | 3×3 | 40 × 56 (the lantern reaches 48) | a weeping-willow ancient: a bare domed crown with strands curtaining to the ground (a bell shape) | one bough crooks out past the body holding a pale moon lantern (≥12 px out), the building's only light | crook and lantern |
| Altar of Elderly (`chapel`) | Tech | 3×3 | 44 × 48 | three pale, round-topped stone arches in a shallow arc, the middle one tallest, moss at the feet | a lavender moonstone floating under the middle arch, and the arch tops as the roofline (round, never a straight lintel) | arches and stone |
| Ancient Prosecutor (`tower`) | Defence | 2×2 | 28 × 64 | the narrowest ancient: a twisted trunk on gripping roots, no canopy, the tallest thing in the base after the seat | one bough-arm raised straight up, holding a mossy boulder (≥12 px) over the top | arm and boulder |
| Entangled Vein (`mineworks`) | Drop-off | 3×3 | 48 × 36 | a low rock mound over the vein, clasped by thick roots like fingers | gold showing between the roots and a gold-lit mouth; a small night-leaf crown (≤28 px) sprouting on top | roots over gold |
| Wellspring (`leywell`) | Drop-off | 2×2 | 32 × 30 | a low ring of three mossy standing stones round a spring | roots knotted into a hoop above the stones, holding a floating orb in the aether's colour | hoop and orb |
| Moonwell (`farm`) | Supply | 2×2 | 32 × 20 | a round pale stone basin, wider than tall, built in numbers | a low crescent arch, horns up, behind a silver-lavender pool that dims as it empties; nothing taller than 20 | pool and crescent |
| Bramble Hedge (`wall`) | Wall | 1×1 | 16 × 14 | a thorny bramble clump that knits into its neighbours | thorns up, no crown | one clump |

### Open for the user
- **The line is 24 px**, the top of W2, against DISTINCTNESS's 1.15 (26.4). Lowering it moves `stature.ts` (a sim change).
- **The Whisp stays a mote.** It carries about 0.6× line mass against W1's 0.8. Whisps no longer haul, so its worker read is "the one floating light". Confirm the exception.
- **The Priestess is W6, not W7.** She is an ultimate by her spell, not her body. Drawing her at W7 (56–90 px) would make her a monster cat.
- **Heroes against W5.** The Warden (2.6×) has less mass than the Gaunt (3.5×). I read "class order" as holding for the ladder, with heroes measured against the unit they resemble. Confirm that reading.
- **The Haunter's Hall gets antlers** (your WC3 hint). The antler crown stays the Warden's alone among units. Confirm buildings are exempt.
- **The Mountain Gaunt becomes hunched and wider than tall** (siege grammar), a change from today's upright giant. He is still a man-shaped giant with a boulder.
- **The Woken Oak stays olive** (the forest's own tree, the one olive thing an Elm side fields) and loses its bark face.
- **Three buildings change look but not role:** the Bowyer's Glade from a tipi to a sapling bower, the Altar from a straight dolmen to round arches, the Wellspring from a totem to a stone ring with a root hoop.

---

## The Supreme Council (`well`): Supreme Commander
**The parody in a line.** The commander who wins the war by building it from the field, with a few enormous robots paid for by the second. Here the robots are six-hundred-year-old well pumps in dressed stone, the "economy" is plumbing, and the experimental gets announced to the whole map like a public works project.
**The look in a line.** Engineered masonry: a headless block of pale limestone on verdigris legs, a straight sea-green slot for a face. Square, symmetrical and few, with each tech tier a clear size step up.
- **Shape:** square, symmetrical, chunky; no heads; no curved outline but the Parishield's ring, the Lobber's mortar mouth and the seat's dome.
- **Material:** dressed limestone in courses, its pale face the largest area of every block; verdigris bronze (blue-green, under 30% saturation) for legs, bands and arms; warm bronze only as trim (at most a fifth of the metal).
- **Magic:** ley light, sea-green `#52b088` (hue 150–160°), only as a straight slot, seam or beam. One slot per wrought: the night beacon, and the brightest thing on it.
- **Team colour:** a square enamel plate rimmed in bronze, below the slot (8–12.5% of a unit); on buildings, large square hung cloths and plinth plates (the AoE2 share goes here).
**Reference:** From SupCom: tech tiers you can tell by size and silhouette (small T1 bots, bigger T2, heavy T3, a towering experimental), and every factory a big bay door with a gantry. Also extractors as pumps on their points, the shield as a dome effect, and build beams. From AoE2: one silhouette per function (any player finds the barracks, the range and the smith), units small against big, legible buildings, and plain weight steps.
**The line:** the Mech Mason, 21 × 18 at 1× (a block 14 wide × 11 tall on 6 px legs, plus the maul), mass ≈ 260 px. Body per DISTINCTNESS: 1.0 tall, 1.3 wide. 260 is 1.2 × the Empire's Militia (215), inside ±25%. Every row below is set off 260.
**What reads wrong today:**
- **The whole people is drawn a size up.** Mason 30 × 25.5 (514 px, 2.4 × Militia), Lobber 569 px (2.6 ×). The Ingeneer stands 23.5, a man's full height, at 0.53 of his own line.
- **The ladder is inverted.** The Parishield (caster) is 42 tall, over the Fat Golem (36) and level with Ashlar (43). Ashlar is 1.63 × line, under the Golem's 1.67. The Mangoose (cavalry) is 1.0 × line, the Parcival (siege) 1.44 ×, and the Torcher and Humming Kite 0.5–0.6 ×: fliers at a worker's mass.
- **Look-alikes.** Ashlar, the Fat Golem and the Colossus are one upright block with pauldron plates and a chest slot at three sizes. The Mason, Lobber, Parcival and Golem share one slotted front with a centred plate. The Mangoose stands upright on two straight legs and reads as a doorway, not a runner. The Humming Kite's round frame is a second ring beside the Parishield's, and the Torcher reads as a parasol.
- **Buildings are one sandstone box with an arched door and a blue plate.** The Wrighting Floor and Walker Gantry are both a square frame with a wrought inside. The Kite Loft and Undrunk Cloister wear the Wellhouse's front. The Mass Exactor (a drop-off) is the tallest thing after the seat. The Spillgate's crenellated top reads as the Empire's watchtower and shows no weapon. The Mason's Lodge keeps its mortar at ground level. The Ward Generator's lit globe is the round light the palette rule gives the Gnash.
- **Icons:** the five wrought icons (Mason, Lobber, Mangoose, Parcival, Golem) are the same slotted box cropped tight. The three Wellhouse tiers are one dark thumbnail, and every building is shrunk into a corner of its box.

### Units
| Unit (`key`) | Role | Class | H × W at 1× (target) | Silhouette (the black shape, one line) | The tell (changes the black shape) | Icon |
|---|---|---|---|---|---|---|
| Ingeneer (`worker`) | builder, assist, mender | W1, 0.85 (≈220 px) | 18 × 14 | A small man bent forward at the hips, a square stone block strapped on his back that rises above his head, short apron, no weapon | The square block on the back over a bent spine; a square lens jutting from one eye | Bust: head, lens and the block's corner over the shoulder |
| Mech Mason (`melee`) | T1 line melee | W2, 1.0 (260) | 21 × 18 | An upright headless block on short, wide-set square legs, leaning in | A bronze maul held forward across the front at waist height, its square head jutting 4 px past the block's edge | Whole, three-quarter: block, slot and maul |
| Lobber (`ranged`) | T1 artillery; Long Lobber after Long Barrels | W2, 1.0 (260) | 19 × 20 | Squat block wider than tall, legs barely showing, a fat short mortar rising off its back at about 60° | The mortar: as thick as a third of its length, open round mouth up and back. The Long Lobber's barrel is 4 px longer, nothing else | Whole: block and mortar mouth |
| Fire Beadle (`sapper`) | walking bomb | W2, 0.8 (210) | 13 × 20 | The lowest wrought: a flat beetle hull on four stubby splayed legs, square tank on its back | The square cistern on the back with a short vent stack, seams lit as straight lines; nothing rises above 13 | Whole: hull, tank and vent |
| Parishield (`caster`) | T2 mobile shield | W3, 1.2 (310) | 27 × 14 | A narrow plated bell to the ground (no legs), ring standing above it; the tallest on foot | The bronze ring upright over the block, about 10 px across, open in the middle (the Council's only ring) | Bust: top of the bell and the whole ring |
| Mangoose (`cavalry`) | T2 fast bot, anti-air | W4, 2.0 (520) | 26 × 30 | The block turned lengthwise, level, on two long reverse-jointed (digitigrade) legs mid-stride, open space under the body | Long bird legs with a backward knee; the crank-fed bolt-thrower runs along the top inside the body's length, no muzzle past the front | Whole, in profile: legs and level body |
| Humming Kite (`scout`) | air scout, detector | W4, 1.8 (470) | 22 × 26 | A box kite of two square open cells stacked with a gap between, two blurred vane wings at the sides; shadow 6 px below | The see-through gap between cells and the hum-vanes; one big square-rimmed lens on the lower cell's front | Whole: both cells and vanes |
| Torcher (`air`) | bomber, ground only | W4, 2.3 (600) | 24 × 36 | A flat square sail on a cross of bronze ribs, wider than tall, tilted to the viewer; a square pod slung under on two straight struts; shadow below | The wide square-cornered wing over a hanging pod, fire dripping from the pod; the pod carries the slot | Whole: wing, struts, pod and a drip of fire |
| Parcival (`siege`) | T3 assault bot | W5, 3.0 (780) | 26 × 46 | Low, wide hull braced on four splayed legs angled out past the hull; low turret on top | A ley cannon level and longer than the hull, jutting 12+ px past the front. Head-on, a square muzzle on the hull, no neck | Whole, three-quarter: hull, splayed legs and the long barrel |
| Fat Golem (`golem`) | T3 walking factory | W5, 3.6 (940) | 30 × 40 | A wide box hull, wider than tall, on four straight column legs at its corners like a table, a banded square cistern tank across its roof | A big dark bay hatch in the front with a ramp let down; two short gantry jibs on the roof's corners | Whole: hull, hatch, ramp and tank |
| Supreme Councillor Ashlar (`councillor`) | champion, command suit | W6, 3.8 (990) | 32 × 34 | An upright armoured suit, broad square shoulders, arms held out from the body; gold ground ring | The only head in the people: Ashlar's head and shoulders in an open cockpit on top. The Sluice Lance, a long square barrel along the right forearm, and a squared build lens on the left | Whole: the suit with the cockpit and the lance |
| Galvanic Colossus (`colossus`) | ultimate | W7, 8.5 (≈2,200) | 72 × 56 | Towering, legs half its height, a square shoulder deck, long arms hanging to the knees | Three-fingered tractor claws at the arms' ends; a gallery of six shooter slots along the shoulder deck; a tall slot core in the chest | Whole: legs, claws and the shoulder gallery |

### Buildings
| Building (`key`) | Archetype | Footprint | W × H at 1× (target) | Silhouette | The tell (top third, ≥¼ width, reads in black) | Icon |
|---|---|---|---|---|---|---|
| Wellhouse (`hall`) | Seat | 4×4 | 64 × 40 | A squat single-storey hall on a stepped plinth with wings, a low verdigris dome on a low drum, mirrored left and right; the widest thing in the base (the coordinator, 2026-12-10: the tiers must part at a glance) | The dome (the Council's only one) on a drum, with one bronze band | Roofline: dome, drum and band |
| Wellhouse Mark II (`keep`) | Seat | 4×4 | 64 × 70 | As Mark I plus a two-storey drum of square buttresses and a larger dome | A taller dome with two bronze bands | Roofline: two bands |
| Wellhouse Mark III (`castle`) | Seat | 4×4 | 64 × 94 | As Mark II plus corner piers rising to the dome's shoulder | Three bands and a square lantern on the dome with a vertical ley slot | Roofline: lantern and three bands |
| Mass Exactor (`mineworks`) | Drop-off | 3×3 | 48 × 34 | A low square pumphouse straddling the vein, open on the front, a walking beam on a tall A-frame over it | The rocking beam across most of the width; Mass (gold) welling into an open stone trough at the front. Mark II adds a second beam | The beam and the gold trough |
| Cistern (`leywell`) | Drop-off / supply | 2×2 | 32 × 22 | An open square stone tank, low, on a ley stone, flat lid half-drawn back | The ley water as a straight lit strip at the lip; a square spout pouring into a channel | Close on the lit strip and the spout |
| Conduit (`conduit`) | Grid node | 1×1 | 16 × 22 | A squat square stone post with a bronze cap, channels running from its foot | A straight vertical slot of ley light up its face; the cap's two stub arms (the channel ends) | Whole post on its channel |
| Coping Wall (`wall`) | Wall | 1×1 | 16 × 14 | A dressed block, a course and a half high | A bronze channel along its top, lit as a line when powered | One block with its channel |
| Wrighting Floor (`barracks`) | Production | 3×3 | 48 × 46 | A wide, flat stone hall, the front mostly one square bay door (dark, over half the width) | A bronze gantry crane bridging the roof, a half-built Mason block hanging from it in the open bay | Bay door and the gantry with its block |
| Walker Gantry (`stables`) | Production | 3×3 | 48 × 54 | Two tall square piers joined by a high bronze lintel, the bay between them open to the sky (see-through), a low shed at the back | A Mangoose's long reverse-jointed legs hanging on chains in the open bay | The piers, lintel and the hanging legs |
| Golem Pit (`workshop`) | Production | 3×3 | 48 × 40 | Low stepped walls round a sunken square pit, a wide ramp-mouth facing the viewer | The Fat Golem's square tank-roof rising out of the pit, two crane jibs leaning over it in a V | Close on the jibs and the rising hull |
| Kite Loft (`aviary`) | Production | 3×3 | 48 × 56 | A broad stone platform on three square arches (open bays), a launching mast at one corner; wider and lower than the Spillgate | The Torcher's square sail tethered on the mast's top, tilted | The sail on its mast over the arches |
| Mason's Lodge (`mill`) | Tech (range) | 3×3 | 48 × 46 | A narrow stepped lodge (body 34 wide) with a yard on one side | A short fat mortar mounted on the roof, mouth up (the Lobber's, at least 12 wide); a pyramid of round shells by the door | Roof mortar and the shell stack |
| Bronze Kiln (`smith`) | Tech (smith) | 3×3 | 48 × 58 | A square stone forge house with a square chimney stack stepping in as it rises | The stepped stack, 14 wide, with smoke above it and a furnace mouth glowing (fire, not ley) at its foot | Stack, smoke and furnace glow |
| Undrunk Cloister (`arcane`) | Tech (caster) | 3×3 | 48 × 50 | A low square arcade of three arches between two square piers | A bronze ring upright on the roof between the piers, ≥ half the width, a ley slot across its centre as the building's one light | The ring and the piers |
| Spillgate (`tower`) | Defence | 2×2 | 32 × 66 | A tall, stepped square shaft, the narrowest thing in the base | At the top, a sluice head: two gate rails with the gate lifted, and a square beam spout jutting out one side with its slot | The sluice head and the spout |
| Ward Generator (`wardstone`) | Defence / support | 2×2 | 32 × 40 | A stepped plinth with four verdigris arms rising and bending in like a closed hand | A square slot-lit core block held at the arms' tips (no globe, no ring); the dome is an effect | The four arms and the core |
| Galvanic Colossus site (`colossus`) | Wonder | 3×3 | 48 × 72 | A square open lattice of bronze girders, the only see-through tower, cranes at the top | The Colossus's legs and claws rising inside the scaffold | Close on the scaffold top with a claw |

### Open for the user
- **The Fat Golem becomes a walking factory:** a wide hull on four legs with a bay hatch, instead of the blocky giant ART-BIBLE drew. It's the only way to part it from Ashlar and the Colossus, and it's closer to SupCom's Fatboy.
- **Ashlar's one mark is a head:** the pilot in an open cockpit, in a people that is otherwise headless. Confirm.
- **Hero against the heavies:** I read class order as Ashlar (W6) at or over the Fat Golem (W5) in height and mass, so she is 3.8 × line against the Golem's 3.6 ×.
- **Fliers sit at W4 (1.8–2.5 ×):** the Humming Kite, called "small" in ART-BIBLE, about triples its mass to a horseman's. Confirm that scouts in the air are W4.
- **Mark III drops ART-BIBLE's "ring and core"**, because the ring is the Parishield's and the Cloister's. The tiers read by height, then one, two or three bronze bands, then a lantern. The Ward Generator likewise holds a cube, not a ring or a globe.
- **The Bronze Kiln goes from the round bottle kiln to a square stepped stack.** The cone reads as a tent or a spire at 1×, and the Council stays square.
- **Wrought icons show the whole unit, not a bust:** a headless block's bust is just a box. This departs from §6's "foot soldiers as busts". The Ingeneer, a man, stays a bust.
- **Team colour stays the small plate (8–12.5%) on units** for the night read. The generous AoE2 share goes on the buildings' square cloths.
- **The Colossus comes down** from 87 tall and 3,448 px to about 72 and 2,200, under the Gnash's Tusker (2,858). Confirm that it needn't be the biggest unit in the game.
- **Every Council unit changes height,** so this lands with `stature.ts`, `npm test` and `tools/determinism.mjs`.

---

## The Rimeswarm (`rime`): StarCraft

**The parody in a line.** The swarm that hatches everything out of one hole and begs you to spawn more supply sacs (larvae, drones that become buildings, creep, the overlord), played as a frozen, patient, faintly sad hive: the creep is frost, and the glow is something on the other side looking out.

**The look in a line.** Low, horizontal, spined beasts in graphite hide under bone-white plates, ice for every blade, violet light only out of a mouth; the few robed shapes are the only tall ones.
- **Shape:** low and wider than tall, points rising off the back; only Defroster and Hild stand tall and thin. Buildings are lobes, horns and pits on a ragged rime skirt; no straight edge.
- **Material:** graphite hide (`HIDE`) on beasts, the chitin ramp on buildings; bone-white plate bands that follow the form (at most a third of it) carry the light; ice claws and spines lit left, dark right, glint at the tip.
- **Magic:** the Mouth's violet (`#7a4ad0`→`#e0c8ff`), deep and from below: throats, eye-pins, pores, Consume, the Hand's wrist. Never a wash, never on the ground.
- **Team colour:** a dorsal stripe and the spine crests (10–14%), in the ramp's middle steps, never the lightest thing on the unit; torn membranes between horns on buildings. Hild's shard wings are the one exception.

**Reference:** from StarCraft's Zerg, one shared organic material with a unique outline per unit (the ling's low dash, the hydra's upright cobra hood, the ultra's tusks, the overlord's floating sac, the baneling's ball), each den drawn as its unit's signature part, and glossy top-lit carapace plus large team-coloured plates to keep a dark race readable; from AoE2, one consistent silhouette per function and size by importance, readable at a glance from across the screen.

**The line:** the Rimeling, a low beast at 0.7 × a man's height and 1.4 × his width: **16 px tall × 22 wide at 1×, mass ≈ 180 px** (today 15 × 20.5, 179). So W1 ≈ 14 tall, W3 = 18–21, W4 = 22–30 at 1.8–2.5 × mass (325–450 px), W5 = 3–4.5 × (540–810), W6 ≥ 450 px, W7 ≥ 2 × the Glacialisk.

**What reads wrong today:**
- **Value.** Units average 0.20–0.29 mean value against plain grass at ≈0.29 (the plate's ground): the army sits within 0.05 of its ground with no rim. The brightest thing on most beasts is a flat team-blue rectangle stamped on the back (Lurcher, Cold Maw, Glacialisk, Overlorn), a patch rather than a stripe, and lighter than the bone.
- **Sameness.** Drain, Rimeling, Lurcher and Cold Maw are the same dark many-legged spiky blob at four sizes; the Mutelisk is a fifth (spiky wings, no tail read). The Glacialisk's tusks and the Overlorn's gap don't show at 1×.
- **Ladder misses** (IDENTITY says "sizes hold"; they don't): the Drain (W1) is 21.5 tall and 1.55 × line, bigger than the Rimeling it should sit under; the Hydrolisk (W2) is 29 tall and 1.84 ×, taller than the Defroster, so the caster isn't the tallest on foot; the Overlorn (W4 scout) is 3.74 ×, bigger than the Cold Maw (W5 siege, 3.35 ×).
- **The Hand** is drawn graphite with violet veins, though every doc says a pale hand; its icon is pale, so field and icon disagree. Hild's icon is pale too, her field art graphite.
- **Buildings break the archetypes:** the Mute Spire (83 tall, 1.9 × its width) towers over the Hatchmaw (75.5); the Hivemaw is 1.9 × tall as wide (cap 1.5); the Devolution Chamber (tech, 66 tall) outsizes every production building; the Lurcher Den (production, 33 tall) is the flattest thing in the base and reads as a fish skeleton; the Maw Pit's jaw reads as a dead crocodile. Five of them sit on the same dark-violet dome.
- **Icons:** every beast is a head-on crop of a dark face with a blue crest and violet mouth (Drain, Lurcher, Cold Maw, Overlorn, Glacialisk, Brineling are six of one); buildings are whole and small in a black box; the Rime Tumour's is a blurred upscale. The Frost Pit still has art and an icon, though the building is retired.

### Units
| Unit (`key`) | Role | Class | H × W at 1× (target) | Silhouette (the black shape, one line) | The tell (changes the black shape) | Icon |
|---|---|---|---|---|---|---|
| Larva (Maw fx) | waits to hatch | W0 | 5 × 9, lying | a three-segment grub curled on the Maw's lip, up to six | lies flat on the throat's rim, curled | none |
| Cocoon (hatch and morph fx) | hatching | n/a | 16 × 12 | an upright pale egg, narrower at the top, bound in chitin veins | the upright egg: the only clean oval in the swarm | none |
| Drain (`worker`) | worker | W1 (0.9) | 14 × 18 (today 21.5 × 20.75) | a hunched four-legged tick, head down, a round lump of pale frost ore on its back rising above its head; carrying, the lump doubles | the ore hump over the head, and two short sickles hooked down at the ground (tools, never raised) | whole, side-on, the ore hump in frame |
| Rimeling (`melee`) | melee | W2 line (1.0) | 16 × 22 | a low lean dash: level body, head low and forward, two scythe forelimbs out in front, ice spines swept back off the shoulders; drawn single, hatched in twos | scythes forward, spines swept back: the only shape that leans forward | whole, in its lunge |
| Brineling (`sapper`) | sapper | W2 (0.85) | 14 × 14 | a round bloated brine sac on four stubby legs, the sac most of its height | the ball: the only circle in the army; its pale shell and violet belly carry it | whole, the ball and its legs |
| Hydrolisk (`ranged`) | ranged | W2 (1.15) | 19 × 16 (today 29 × 22) | an upright serpent reared on a coiled tail, a bone-strutted hood spread wider than its body at the top | the spread hood, head thrust forward from under it to spit: the only reared beast | bust: hood and head in frame |
| Lurcher (`cavalry`) | cavalry (burrowed striker) | W4 (2.0) | 22 × 32 | long, low, level body on many short legs, a row of tall ice blades standing straight up along the spine like a fan | the upright blade row; burrowed, a mound 8 × 24 with three blades up and its crest | whole, blades up |
| Defroster (`caster`) | caster | W3 (1.15) | 21 × 10 (today 27 × 14) | a hooded robe floating with no feet, a clear gap of ground under its hem, an ice halo above the hood | the halo above the head and the gap under the hem: the tallest, thinnest thing on the ground | bust: hollow hood and halo |
| Mutelisk (`air`) | flier | W4 (1.9) | 22 × 34, shadow 6 px below | a winged eel: two broad membrane wings swept up in a V, a long whip tail hanging and curled below | the hanging tail and the V: nothing else of the swarm has wings | whole, wings spread |
| Overlorn (`scout`) | supply, scout | W4 (2.4) | 28 × 30 incl. a 5 px gap (today 36 × 33, 3.74 ×) | a big round sac capped in bone plates, a fringe of tendrils hanging straight down, ground showing under it | the gap and the tendrils; as the **Oversneer**, one tall eye-stalk rising off the crown (+6 px) | whole, the sac and tendrils (the Oversneer's with its stalk) |
| Cold Maw (`siege`) | siege | W5 (3.3) | 28 × 40 | a crawling jaw: an enormous mouth at the front, upper jaw gaping up and out like a trap, a low body dragged behind on short legs | the raised upper jaw, open at the front: wider than tall | whole, the jaw open toward the viewer |
| Glacialisk (`wearer`) | heavy | W5 (4.2) | 34 × 42 | a hulk: shoulders humped high over a low head, four pillar legs, two great curved ice tusks sweeping forward and up past the head | the tusks out in front and up: the outline's highest point at the front | whole, tusks in frame |
| Hild, Queen of Shards (`hild`) | hero | W6 (2.8) | 30 × 26 (1.43 × the Defroster; today 40 × 34) | a tall upright queen, bone-white carapace robe, shard wings out to each side, gold ground ring | an icicle crown of straight spikes (never branched) and the shard wings in team webbing | bust: crown and wing tips |
| The Overmaw's Hand (`hand`) | ultimate | W7 (≥ 8.4) | 70 × 48 | a huge pale bone hand on its fingertips (see open questions), torn wrist up and back, violet ichor at the cuff | five fingers as legs: no other shape has digits; pale bone, the brightest swarm thing | whole |

### Buildings
| Building (`key`) | Archetype | Footprint | W × H at 1× (target) | Silhouette | The tell (top third, ≥¼ width, reads in black) | Icon |
|---|---|---|---|---|---|---|
| Hatchmaw (`hall`) | Seat | 4×4 | 64 × 76 | a wide pit-mound of banded lobes, a toothed throat gaping toward the viewer with the violet light in it, larvae on the lip | two pairs of hooked horns with team membranes between them, rising off the rim | the throat and horns, filling the box |
| Lairmaw (`keep`) | Seat | 4×4 | 64 × 86 | the Hatchmaw grown: lobes plated in bone, a raised lobe behind | a second, taller ring of horns over the first | as the hall, a second horn ring |
| Hivemaw (`castle`) | Seat | 4×4 | 64 × 96 (today 122) | the Lairmaw with a smaller second maw beside the first | a crown of three tall spiral horns, the middle highest | the horn crown and both maws |
| Spawning Floe (`barracks`) | Production | 3×3 | 48 × 40 | a flat open pool of black brine-ice in a ribbed rim, open to the sky, lower than it is wide; no mouth | two or three pale upright cocoons standing in the pool, a quarter of its width together | the eggs in the pool |
| Lurcher Den (`stables`) | Production | 3×3 | 48 × 36 (today 48 × 33) | a long low barrow half dug in, a ring of thrown earth and rime at its front opening (the dark mouth) | a row of Lurcher blades raked flat backward off the barrow's spine, the back ends standing | the barrow's mouth and raked blades |
| Maw Pit (`workshop`) | Production | 3×3 | 48 × 44 | a wide bone-rimmed pit with a dark open mouth at the front | a half-grown Cold Maw jaw rising from the pit, upper jaw open to the sky, grey and unlit | the rising jaw over the pit rim |
| Mute Spire (`aviary`) | Production | 3×3 | 48 × 66 (today 43 × 83) | a wide lobed root-mound, a hollow curled horn rising from it, roost holes along it | the horn's curl hooks over at the top with a Mutelisk roosting on it, wings folded and tail hanging | the curl and roosting Mutelisk |
| Hydrolisk Den (`mill`) | Tech | 3×3 | 40 × 52 | a low hooded mound with a dark slit, on its skirt | a fan of five or more long pale spines bristling up and out, red-tipped, like a full quiver | the spine fan |
| Devolution Chamber (`smith`) | Tech | 3×3 | 40 × 50 (today 66 tall) | a ribbed upright pod split down the front, one violet seam | three vent chimneys curled back off its top, breathing pale frost (the smith's chimney and smoke) | the pod and its vents |
| Defroster Mound (`arcane`) | Tech | 3×3 | 40 × 54 | a cone of stacked chitin bands with a lit violet eye at its foot | the ice halo floating over the cone's tip, the base's one caster light | the halo and cone tip |
| Shrunken Colony (`tower`) | Defence | 2×2 | 24 × 56 (skirt 32) | a stalk rising from a root clump, a spiked head with one violet eye; uprooted, a crawler 20 × 32, the stalk laid level on short legs | the spiked head atop the stalk: the narrowest, tallest thing the swarm raises | the head and eye on the stalk |
| Rime Tumour (`tumour`) | Spreader | 1×1 | 16 × 12 | a squat flattened bulb, wider than tall, ragged crust round it | three short spikes and an open violet pore on top: never an egg | the bulb and pore, filling the box |
| Ice Wall (`wall`) | Wall | 1×1 | 16 × 20 | a jagged slab of blue-grey ice shards, flat top broken into points, no chitin | the shard points; pale ice, the one hard straight-faced thing they raise | two slabs abutting |

No supply building (Overlorns), no drop-off (the Maw), no ley well. The Frost Pit (`mineworks`) is retired: drop its art and icon.

### Open for the user
- **Overlorn size:** held to W4 (2.4 × line), below the siege; StarCraft's overlord is huge. Confirm, or allow it W5 mass as the supply sac.
- **The Hand's pose:** fingertips down, walking (ART-BIBLE, DISTINCTNESS, PARODY; recommended, the board-game hand) or risen on its torn wrist, fingers up (rimebound.md, today's art)? Either way pale bone, not today's graphite.
- **The robed few shrink:** the low line puts the Defroster at 21 px (today 27) and Hild at 30 (today 40), shorter than an Empire soldier. Confirm, or measure the swarm's robed figures against a man's height instead. Either moves `stature.ts`.
- **Production with no door:** every swarm unit hatches at a Maw, so the Floe, Den, Pit and Spire show what they unlock, not a door anything walks out of. Confirm.
- **The Mute Spire** is capped at 1.4 × its width by the production rule, so it's no longer the tallest thing in the base (StarCraft's spire is). Confirm.
- **The Drain's sickles** go down at the ground as tools (worker rule), not raised as DISTINCTNESS had them; the ore hump becomes its tell.
