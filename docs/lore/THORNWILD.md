# The Thornwild

Internal faction id: `wild`. Team colour: moss green, pale lichen accent. The faction is in the
game; the names below are the game's own (`src/core/defs.ts`), and where this file and the code
disagree, the code wins. See [WORLD.md](WORLD.md) for the world and [GLOSSARY.md](GLOSSARY.md)
for vocabulary.

> *Root, rot, and the hour between.* The woods were here before the kingdoms and will be here
> after. The Thornwild are in no hurry. That is what makes them frightening.

---

## Who they are

The Thornwild are not one race. They are a **covenant** of the things that live in deep woods,
bound together by old promises:

- **Wildfolk**: people who went into the forest generations ago and didn't come out the same.
  Bark grows on their forearms, some grow antlers, all of them see well in half-light. Most
  Thornwild soldiers are wildfolk.
- **Dryads**: wildfolk who have **wed a tree**: their life is tied to it, and they are as long-lived
  as it and as vulnerable.
- **The fey**: small, bright, polite, and dangerous things of the Gloaming. Moths the size of
  hawks, lantern-eyed owls, things in the bracken that laugh. They keep bargains exactly as worded.
- **The wood itself**: old trees that wake when called, and stumps that walk.

Their heartland is **the Hush**, a forest south of the Vale so old and deep that sound dies in it.
It is the oldest **fold** in the world (WORLD §4): bigger inside than out, and nobody who walks in
comes out where they expected.
But the Thornwild are not *from* somewhere the way the other two peoples are. Every wood is
theirs, and the Vale's woods (which belt its edges and fill its gaps) were Thornwild long before
the Lionguard or the Tuskborn arrived.

They are led by **druids**, and the druid who leads a war is **the Warden** (the player). The
Green Warden is something else: the covenant's champion on the field (see Heroes).

## What they believe

They don't believe the world was fired in a kiln. They believe **it grew**, and that "aether" is
just the world's sap rising. Everything follows from that:

- **Nothing is owned.** What grows, rots; what rots, feeds what grows. Taking power is fine;
  keeping it is theft from the next season. That is why their groves pay less but can't be
  captured: nobody owns a grove, so nobody can take it.
- **The hour between** is holy. Dusk and dawn, the forest's edge, the moment before a blow lands:
  the **Gloaming Hart** walks there. Thornwild move faster (×1.2) and see further (×1.3) at dusk
  and dawn; full day and full night are nothing special to them.
- **The Gloaming Hart** is not their god, they insist. It is just *older* than the gods. The
  churches of Aurel and Ghura find this rude.
- **Bargains are binding.** The fey never lie. They also never say quite what you thought they
  said. The Thornwild keep every promise and read every promise very carefully.

### Their secret about the Sundering

The Thornwild don't tell the story of the Sundering. They were there. Their druids know the
**Wellwrights** were their own kin: wildfolk who chose stone over root, built the ley stones, and
tried in the end to drink the Vale dry. To the Thornwild the Swell is the world healing, and the
two kingdoms fighting over the wells look exactly like the Wellwrights did. *(A good reveal for a
campaign. Don't spend it in a tooltip.)* The Undrunk, the Wellwrights who refused to drink, are
awake again as the **Wellwrought** ([WELLWROUGHT.md](WELLWROUGHT.md)). Both peoples know they are
kin. Neither brings it up.

## How they wage war

The Lionguard own the day and the Tuskborn own the night. The Thornwild own **the woods**
(`DESIGN-v2`).

- **A living base.** Their buildings are **grown**, not built. A worker plants a seed and it grows
  by itself, faster near trees. A grown building slowly heals. A destroyed one rots back into the
  ground, and they don't mourn it.
- **Every wood is a road.** Thornwild units pass through forest (slowed) and are hidden there until
  they attack. A Thornwild army is the one you never see coming.
- **Roots.** The **Briar Ward**, their signature defence, sends roots that hold enemies in place.
  Druids can grow a short-lived **thicket** that blocks a path or a bridge.
- **The hour between.** They strike at dusk and dawn, when the other two peoples are changing
  watch.
- **The Green Warden** wakes the forest: trees within reach fight for a short while.

### Field notes

*Written on a leaf, then on another leaf when the first one fell.*

- Plant near trees. Things grow faster where they aren't lonely.
- A grove by every vein, anyone's.
- Briarkin in the wood, archers behind them, the Warden early.
- Wait for dusk.
- If they burn the wood, plant another wood.

### The roster, in lore

| Key | Name | Who they are |
|---|---|---|
| `worker` | **Seedtender** | Wildfolk who plant and tend. They sow buildings and work the rootdelves and moonwells. |
| `melee` | **Briarkin** | Wildfolk in bark armour with thorned clubs. Patient; never the first to swing. |
| `ranged` | **Thorn Archer** | Shoots thorn-headed arrows from living yew bows. Becomes a **Glade Stalker** with Stalker Training. |
| `cavalry` | **Elk Rider** | Antlered wildfolk on great elk. After **The Wild Hunt** they ride as **Wild Hunters**: Silver rank, sworn at the Standing Stones, and able to call Entangle. |
| `siege` | **Stoneroot** | An ancient walking stump that throws stones it pulls out of the ground. Slow, unbothered. |
| `caster` | **Druid** | Greenwood (Bronze-rank) keepers of the grown magic: **Entangle** (roots hold every foe in the area), **Thicket** (a wall of thorns across a path or bridge for half a minute), **Wild Growth** (green light that mends allies). |
| `air` | **Moss Drake** | A drake that sleeps half the year under moss and fights the other half. |
| `sapper` | **Rotbloom** | A walking fungus that bursts in a cloud of spores. Nobody volunteers; it volunteers itself. |
| `scout` | **Night Owl** | A lantern-eyed owl that sees hidden things. |
| `warden` | **Green Warden** | The champion. See Heroes. Only one walks the land at a time. |
| `treant` | **Woken Oak** | A tree the Green Warden has woken with **Wake the Wood**. Fights for thirty seconds, then goes back to sleep, a little annoyed. |

### Buildings

All of them are grown, and all of them slowly heal when left alone.

| Key | Name | Notes |
|---|---|---|
| `hall` → `keep` → `castle` | **Heart Oak** → **Elder Oak** → **Mother Tree** | The seat of the grove. Never "Town Hall". |
| `farm` | **Berry Bower** | Feeds the covenant (supply). |
| `barracks` | **Hunting Lodge** | |
| `mill` | **Bowyer's Glade** | Archery research. (The code spells it with a curly apostrophe the pixel font can't draw; see STYLE §5.) |
| `smith` | **Thornwright** | Weapons and bark armour. |
| `stables` | **Elk Paddock** | |
| `arcane` | **Moonwell Circle** | Trains druids. |
| `aviary` | **Drake Hollow** | |
| `tower` | **Briar Ward** | Their signature defence: roots that hold attackers in place. |
| `wall` | **Bramble Hedge** | Grown, not laid. Heals. |
| `workshop` | **Rot Garden** | Rotblooms and Night Owls. |
| `chapel` | **Standing Stones** | The oldest rite in the covenant, kept from before the Wellwrights chose stone over root. The Wild Hunt is sworn here. |
| `mineworks` | **Rootdelve** | Roots sent down into a gold vein. |
| `leywell` | **Moonwell** | A pool on ley stones that drinks aether by moonlight. |
| `grove` | **Grove** | Planted beside a gold vein or ley stones, anyone's. Pays a little with no crew and can't be captured. |
| `thicket` | **Thicket** | A druid's short-lived wall of thorns. |

## What they want from the Vale

- **For it to grow back.** Before the Wellwrights there was wood here, over the ley, and no
  monsters, because the trees drank the pooled aether slowly and gave it back as leaf and rot. The
  Thornwild want the Vale wooded again: no wells, no mine works, no kingdoms.
- **For the two kingdoms to stop.** Every well drawn and every spell burned thins the sky-skin.
  The Thornwild know this better than anyone, and are the only ones fighting partly to stop the
  fighting. It doesn't make them gentle.
- **Seeds.** Their word for essences. They want them planted, not swallowed.

## Ranks, in their words

The Thornwild count ranks the way you count a tree's age:

| Common | Thornwild |
|---|---|
| Unlit | **unrooted** |
| Iron | **sapling** |
| Bronze | **greenwood** |
| Silver | **oakheart** |
| Gold | **old growth** |
| Diamond | **heartwood** |

- An essence is a **seed**. Awakening is **rooting**: the seed is pressed into the palm and the
  bearer waits, sometimes for days, until it takes.
- Thornwild bearers don't burn the way the others do; they *grow*. The cost is the same, only
  slower: a heartwood druid hasn't moved from the same glade in a century, and doesn't mind.

## Heroes and notable people

- **The Green Warden** (hero, `warden`): an old-growth (Gold-rank) druid who can call the
  forest awake (Wake the Wood). The current Warden is a dryad wed to an alder, who gave her name to the Hush in exchange
  for the title and answers only to "Warden". When asked what she was called before, she says it
  was something short.
- **Warden**: the player's title. Thornwild units address you as "Warden". The player is the
  Warden of the wood; the Green Warden is the one who walks the field.
- **Mister Nettle**: a fey of the Gloaming, roughly the size of a cat, who brokers the covenant's
  bargains. Extremely polite. Do not thank him; it counts as owing him something.
- **Old Rowan of the Low Brake**: a heartwood druid who has stood in the same glade since before
  the Swell, and who speaks once a season.
- **Linnet Three-Moth**: the first Gloam Moth rider, and still the only one who can land.

## Names

Wildfolk take a **plant or bird name**, then a name for **where or when** they were found or
rooted. Fey are known only by descriptions; their true names are never spoken.

- **Given names:** Rowan, Sedge, Wren, Teasel, Bramble, Sloe, Alder, Linnet, Burdock, Yarrow,
  Tansy, Hazel, Rook, Fern, Bryony, Hob, Mallow, Vetch.
- **Where/when names:** of the Low Brake, Underleaf, at-Dusk, Firstfrost, Mossfoot, of the Weir,
  Ashfall, Late-Rooted.
- **Fey names:** Mister Nettle, the Lady in Brambles, Three-Moth, the Small Grey Gentleman,
  Hollowcap.
- **Places:** the Hush (heartland), the Low Brake, the Weir, the Glimmering, Hart's Hollow.

Avoid: elvish-sounding names (no apostrophes, no "-iel", no "-wen"), and the word "elf". The
Thornwild are muddy, practical and old, not graceful.

## How they sound

Soft, unhurried, a little too calm. They speak of the wood as a living thing and in images of
roots, leaves and seasons. They are polite in a way that makes the listener check their pockets.
The game's lines set the register:

- Select: "The wood listens." / "Speak softly." / "Yes, Warden?" / "Under the leaves."
- Acknowledge: "As the root grows." / "Through the trees." / "Swift and quiet." / "It shall be."
- Ready: "The wood stirs." Built: "It has grown." Under attack: "The wood bleeds!"
- Wry, for future lines: "They have cut down a tree. It will be remembered. For a very long time."

See [STYLE.md](STYLE.md) for the full voice guide.
