# The Thornwild

**Status: proposal.** The Thornwild are the planned third people (`DESIGN-v2.md`, "The third
people"). Nothing here is in the game yet. The unit and building names below are *proposals* for
the session building the faction; where that session picks different names, its names win and
this file should be updated to match. See [WORLD.md](WORLD.md) for the world and
[GLOSSARY.md](GLOSSARY.md) for vocabulary.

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
But the Thornwild are not *from* somewhere the way the other two peoples are. Every wood is
theirs, and the Vale's woods (which belt its edges and fill its gaps) were Thornwild long before
the Lionguard or the Tuskborn arrived.

They are led by **druids**, and the eldest druid in a war is the **Eldest** (the player).

## What they believe

They don't believe the world was fired in a kiln. They believe **it grew**, and that "aether" is
just the world's sap rising. Everything follows from that:

- **Nothing is owned.** What grows, rots; what rots, feeds what grows. Taking power is fine;
  keeping it is theft from the next season. That is why their groves pay less but can't be
  captured *(planned)*: nobody owns a grove, so nobody can take it.
- **The hour between** is holy. Dusk and dawn, the forest's edge, the moment before a blow lands:
  the **Gloaming Hart** walks there. Thornwild move faster and see further at dusk and dawn
  *(planned)*; full day and full night are nothing special to them.
- **The Gloaming Hart** is not their god, they insist. It is just *older* than the gods. The
  churches of Aurel and Ghura find this rude.
- **Bargains are binding.** The fey never lie. They also never say quite what you thought they
  said. The Thornwild keep every promise and read every promise very carefully.

### Their secret about the Sundering

The Thornwild don't tell the story of the Sundering. They were there. Their druids know the
**Wellwrights** were their own kin: wildfolk who chose stone over root, built the ley stones, and
tried in the end to drink the Vale dry. To the Thornwild the Swell is the world healing, and the
two kingdoms fighting over the wells look exactly like the Wellwrights did. *(A good reveal for a
campaign. Don't spend it in a tooltip.)*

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

### Proposed roster

| Key | Proposed name | Who they are |
|---|---|---|
| `worker` | **Tender** | Wildfolk who plant and tend. They sow buildings and work the groves. |
| `melee` | **Briarkin** | Wildfolk in bark armour with thorned clubs. Patient; never the first to swing. |
| `ranged` | **Thorn Archer** | Shoots thorn-headed arrows from living yew bows. Becomes a **Stalker** with the ranger research. |
| `cavalry` | **Hart Rider** | Antlered wildfolk on great harts. With the oath research, **Gloam Riders**, Brand rank, sworn at the Hart's Ring. |
| `siege` | **Mossback** | An ancient walking stump that throws stones it pulls out of the ground. Slow, unbothered. |
| `caster` | **Druid** | Ember-rank keepers of the grown magic. Proposed spells: **Entangle** (roots hold a group in place), **Thicket** (a short-lived wall of briars), **Rot** (spores that soften armour and wood). |
| `air` | **Gloam Moth** | A hawk-sized moth ridden by a fey. Sheds burning dust. |
| `sapper` | **Rotbloom** | A walking fungus that bursts in a cloud of spores. Nobody volunteers; it volunteers itself. |
| `scout` | **Watcher Owl** | A lantern-eyed owl that sees hidden things. |
| *hero* | **The Green Warden** | See Heroes. |
| *experimental* | **The Wandering Grove** | A whole stand of old oaks on the march. *(Proposal: their answer to the Colossus and the Great Tusker.)* |

### Proposed buildings

| Key | Proposed name | Notes |
|---|---|---|
| `hall` → `keep` → `castle` | **Heart Tree** → **Elder Tree** → **Ancient Tree** | The seat of the grove. Never "Town Hall". |
| `farm` | **Orchard** | Feeds the covenant (supply). |
| `barracks` | **Briar Hollow** | |
| `mill` | **Yew Grove** | Archery research. |
| `smith` | **Thornwright** | Weapons and bark armour. |
| `stables` | **Hart Run** | |
| `arcane` | **Gloaming Pool** | Trains druids. |
| `aviary` | **Moth Hollow** | |
| `tower` → upgrades | **Watcher Tree** → **Briar Ward** / **Thornspitter** | The Briar Ward is their signature defence. |
| `wall` | **Hedge** | Grown, not laid. Heals. |
| `workshop` | **Rot Garden** | Rotblooms and Watcher Owls. |
| `chapel` | **Hart's Ring** | A ring of shed antlers. The cavalry oath. |
| `mineworks` | **Gold Grove** | Planted beside a vein. Pays less, can't be captured. |
| `leywell` | **Ley Grove** | Planted beside ley stones. Pays less, can't be captured. |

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
| Spark | **sapling** |
| Ember | **greenwood** |
| Brand | **oakheart** |
| Blaze | **old growth** |
| Pyre | **heartwood** |

- An essence is a **seed**. Awakening is **rooting**: the seed is pressed into the palm and the
  bearer waits, sometimes for days, until it takes.
- Thornwild bearers don't burn the way the others do; they *grow*. The cost is the same, only
  slower: a heartwood druid hasn't moved from the same glade in a century, and doesn't mind.

## Heroes and notable people

- **The Green Warden** *(planned hero)*: an old-growth (Blaze-rank) druid who can call the forest
  awake. The current Warden is a dryad wed to an alder, who gave her name to the Hush in exchange
  for the title and answers only to "Warden". When asked what she was called before, she says it
  was something short.
- **Eldest**: the player's title. Thornwild units address you as "Eldest".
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

Soft, unhurried, a little too calm. They speak as **"we"** and in images of seasons and growth.
They are polite in a way that makes the listener check their pockets.

- Select: "We are listening." / "Eldest?" / "The wood hears."
- Acknowledge: "Softly." / "Root and branch." / "In good season." / "We go round."
- Under attack: "Fire at the edges!"
- Wry: "They have cut down a tree. It will be remembered. For a very long time."

See [STYLE.md](STYLE.md) for the full voice guide.
