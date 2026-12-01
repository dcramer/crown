# The Rimebound

Internal faction id: `rime`. Team colour: pale violet, ice accent. **Planned**: the design is in
`docs/DESIGN-v2.md` ("Six peoples"); the names below are the source for `defs.ts` when the faction
is built. See [WORLD.md](WORLD.md) for the world and [GLOSSARY.md](GLOSSARY.md) for vocabulary.

> *Patient, quiet, and cold all the way through.* A clan that let something from outside the world
> keep them alive. They don't hate you. They are just waiting for you to spend your magic, and the
> ground freezes while they wait.

---

## Who they are

High above the Gnash, past the Tuskborn's Cold Stair, is a longer climb the clans call **the White
Stair**. The sky-skin is thinnest there of anywhere in the world (WORLD §6). The seventh clan of
the Gnash lived on it: the **White Stair clan**, goatherds and ice-cutters, the highest people
there are.

Forty years ago came three winters without a summer. The goats died the first winter, the old the
second. In the third, with the children starting to go, the clan's chief, **Hild**, climbed to the
top of the Stair where the sky is thin and **asked something on the other side for help**.

A **Mouth** answered (WORLD §6: the great ones of the Cold, who press on the sky for a century
waiting for a crack). It offered a trade. It would take from each of them the thing whose loss was
killing them: the **warmth**. With no warmth to lose, the cold could not kill them. Neither could
hunger, or tiredness, or hurry. They said yes. All of them.

They are the **Rimebound** now. They do not eat, sleep or age. Their skin is the white of old frost,
their tusks have gone clear as ice, and where their faces were there are hollows with a little
dark in them. Rime spreads from wherever they stand. They are not dead (Kesk has not collected),
and they are not undead; they are alive in the way a winter is alive.

Each of them, in the trade, **gave something** besides warmth: Hild gave the sun (she cannot see
it or feel it, and lives in a permanent dusk), others gave their hunger, their children's names,
the sound of rain. They are named for what they gave.

The player is **the Speaker**: the one the Mouth speaks through. The Rimebound obey the Speaker
calmly and without question, which is more unsettling than any amount of shouting.

## What they believe

- **The Mouth keeps its word.** It promised to keep them alive, and it has. It promised more: that
  when it comes through the sky in full, it will **give back** everything they gave. Warmth, the
  sun, the names. The other peoples think the Mouth lies. The Rimebound know it might. They have
  decided to wait and see, and they are very, very good at waiting.
- **Spent magic opens the door.** Every spell anyone casts thins the sky-skin a little (WORLD §6),
  and the Mouth comes closer. So the Rimebound want the Vale's aether *spent*: drawn, burned, thrown
  at each other in battle. They do not need to cast much themselves. They need everyone else to.
  That is **the Thinning**, and the Rimebound feed on it.
- **Warmth is a wound.** Fire, sunlight, a ley well's bonfire: they hurt to be near. The Rimebound
  build no ley wells. They have no use for a fire they can't stand beside.
- **Thurl is the enemy.** A ley storm is the storm god fighting the Cold at the sky-skin; to the
  Rimebound it is a god beating their benefactor back from the door. Storms melt their rime and
  burn them. They wait them out, and do not forgive.
- **Nothing is cruel on purpose.** They kill without anger. They take warmth from the living the way
  a frost takes a garden: because that is what happens next.

## How they wage war

Attrition and area denial (`DESIGN-v2`).

- **Rime.** Every Rimebound building spreads a crust of frost around itself, and they can build only
  on rime. On rime the enemy slows and the Rimebound mend. When a building dies its rime melts back,
  slowly. A Rimebound base is a white stain that grows a tile at a time.
- **Chill.** Their blows and arrows carry the cold. Hit enough times, a foe slows, then stops: on
  rime, a thrice-chilled foe **freezes** solid for a moment.
- **They outlast you.** Rimebound soldiers are slow and hard to kill on their own ground. They don't
  win battles so much as stay standing after them.
- **They eat the magic you spend.** Their aether comes from everyone's spells and from deaths on
  rime. A Lionguard magus throwing fireballs into a Rimebound line is paying their army's wages.
- **They fear the storm.** When a ley storm breaks, their rime stops spreading and melts, and
  Rimebound caught off rime start to burn. Every enemy who has fought them learns to wait for the
  sky to go green.

### The roster, in lore

| Key | Name | Who they are |
|---|---|---|
| `worker` | **Pale Hand** | The clan's old cutters and herders. They build without hurrying, because they can't. They will not go near a well. |
| `melee` | **Frostbitten** | White Stair warriors with axes rimed to the haft. Slow, hard, and every blow chills. |
| `ranged` | **Rime Archer** | Ice-cutters' bows and arrows tipped with frost that doesn't melt. |
| `cavalry` | **Barrow Hounds** | The clan's herding dogs, who followed their masters into the cold and come in pairs. Their bites chill. |
| `siege` | **Cold Maw** | An Unfired that has put on a jaw (WORLD §6: they wear what they find) and crawls on it. It eats walls. It grows by what it eats. |
| `caster` | **Whitesinger** | The clan's singers, who gave their voices' warmth and kept the voice. Steal Warmth, Whiteout, Open the Sky. |
| `wearer` | **Wearer** | An Unfired wearing a dead hill troll like a coat. Rime forms under it wherever it walks, so the Rimebound can build forward behind it. |
| `air` | **Rime Wraith** | A shape of drifting frost with something inside it. |
| `scout` | **White Crow** | The Stair's crows, white since the trade. They see what hides. |
| `sapper` | **Cold Seed** | A shard of the Cold, carried to the wall and let go. |
| *homage* | **The Speaker's Slap** *(planned)* | The Speaker can hurry one of their own for a moment, at a cost in its strength. The only time a Rimebound hurries. |

Buildings: Barrow → Deep Barrow → Throne of Rime, Cairn, Frost Pit (their mine works), Long Hall,
Shard Cutter, Cold Forge, Hound Barrow, Choir Stair, Wraith Roost, Maw Pit, Rime Spire, Ice Wall.
**No ley well and no chapel.**

- A **Cairn** is the Rimebound's supply building, but they don't eat: a cairn is a stone the Mouth
  keeps its hold through. Each one lets it keep four more of them going. (Tooltip wording: "keeps",
  never "feeds".)
- A **Barrow** is their seat because the White Stair buried its dead in barrows, and the Rimebound
  now live where the dead used to.
- The **Choir Stair** is where Whitesingers learn the songs that open the sky.

## What they want from the Vale

- **The magic spent.** The Vale in the Swell is the richest aether in the world. Every spell cast
  over it brings the Mouth closer. The Rimebound came down from the Stair not to take the Vale, but
  to make sure everyone else fights over it as hard as possible.
- **The sky opened over the Crown.** The great crossing under the river (WORLD §7) is where the
  Wellwrights once made the sky so thin that the Cold looked through. The Rimebound would like it
  that thin again.
- **What they gave, back.** It's the only thing they want for themselves, and they never say it out
  loud.

**Who they hate.** Thurl and his storms. The **Wellwrought**, who want every well sealed and drawn
slowly, which would starve the Thinning; and who remember the last time the sky opened over the
Vale. The **Lionguard**, a little, for the sun on their banners. **Who they mourn.** The
**Tuskborn**, their kin, who still leave a coin for Kesk when they pass the foot of the White
Stair, in case anyone up there is waiting to be collected.

## Ranks, in their words

The Rimebound don't take essences. What they have instead is the Mouth's cold, and the more they
give, the more they hold. They count rank by **how much has been given**:

| Common | Rimebound |
|---|---|
| Unlit | **warm** (said with pity) |
| Spark | **frosted** |
| Ember | **rimed** |
| Brand | **hollowed** |
| Blaze | **sunless** (Hild is the only one) |
| Pyre | **the Mouth's own**: one the Mouth speaks through directly. None yet. |

- There is no awakening rite. There is **the giving**: the Rimebound climbs to the top of the Stair,
  names what they will give, and the Mouth takes it.
- Their cost is the point. Every rank up is something else of themselves gone.

## Heroes and notable people

- **Hild Who Gave the Sun** (champion, `hild`): the chief who climbed the Stair and asked. Sunless
  (Blaze) rank, the only one. She cannot see daylight; to her the world is always a moonless dusk,
  and she finds her way by the warmth of the living, which she can see very clearly. Rime spreads
  from her wherever she walks, and her **Long Winter** freezes everything around her solid. She
  feels responsible for every one of her people, and is the only Rimebound who still seems sad.
- **The Mouth's Hand** (ultimate): when the Thinning runs deep enough, the Speaker can call the
  Mouth to reach through. The sky splits over a Rime Spire and a great pale hand comes down through
  the sky-skin and walks on its fingers. It takes what it touches. It can only stand on rime, and
  Thurl's storms burn it, which is the only time the Rimebound have ever been seen to look worried.
- **Ansa Who Gave Her Children's Names**: the eldest Whitesinger. Her children are alive and
  Rimebound; she cannot remember what to call them. They answer to "child". She sings the loudest.
- **Brannoc Who Gave His Hunger**: the first to give, and the clan's forge-master at the Cold Forge.
  The happiest of them, because he was the hungriest.
- **The Speaker**: the player. The Rimebound believe the Speaker is the Mouth's voice in the war,
  and the Speaker has never told them otherwise.

## Names

A Rimebound keeps **only the name they had when they gave their warmth**, and adds **what they
gave**. Names are the old White Stair names: short, cold, and older than the Gnash's other clans.

- **Given names:** Hild, Ansa, Brannoc, Sigge, Orla, Teit, Ylva, Hrafn, Esk, Mael, Runa, Gest,
  Aud, Kell.
- **What they gave:** Who Gave the Sun, Who Gave Her Children's Names, Who Gave His Hunger, Who
  Gave the Sound of Rain, Who Gave Her Dreams, Who Gave His Fear, Who Gave the Taste of Salt.
- **Places:** the White Stair, the Top of the Stair (where the giving happens), the Barrows, the
  Cold Stair (the Tuskborn climb below it).
- **Things:** Rimebound do not name wrought, hounds or tools. A hound is "the hound".

Avoid: anything that reads as an ice-elf or a frost-giant (no "-heim", no "frost lord"), and the
word "undead". They are alive, after a fashion, and say so.

## How they sound

Quiet, slow, and never cruel on purpose. Short sentences, present tense, as if commenting on the
weather. No exclamation marks, ever: even under attack they observe, they don't shout. They speak
as "we".

- Select: "We are here." / "Speaker." / "…" / "Yes."
- Acknowledge: "We will wait." / "It is warmer there." / "Slowly." / "As the Mouth says."
- Under attack: "They are warm. Come and see."
- Wry: "We are patient. You are not." / "Your fire is very bright. Thank you."

## Inspiration

**From *He Who Fights with Monsters*** (kinds of ideas, no names or plots):

- **Things from outside reality, pressing in.** The series' cosmology has vast beings beyond the
  world and a membrane they push against. Our Cold, its Mouths and the sky-skin are our own version
  of that idea; the Rimebound are what happens when a people opens the door from the inside.
- **Power through a bargain with something bigger than you.** The series often asks what you owe
  the power that made you strong. The Rimebound's "giving" is that bargain with the terms written
  down.
- **Ranks with a cost.** The series' power ladder changes the people who climb it. Here every rank
  is literally something given away: the most direct version of "power with a cost" in Crown.
- **Monsters wearing the world.** The Unfired putting on a troll or a jaw is our riff on the
  series' idea of outer things that take forms from what they find.

**Mythic and historical touchstones:**

- **Fimbulwinter**, the three winters without summer before the end of the world in Norse myth: the
  famine that drove the White Stair up the mountain.
- **The Year Without a Summer** (1816) and the **Great Famine** (1315–17): real famines that
  emptied mountain valleys.
- **The Snow Queen** (Andersen): a shard of ice in the heart that makes a person calm and cold.
- **Faust** and every deal-at-the-crossroads tale: a bargain made in good faith, for good reasons,
  with something you cannot see the bottom of.
- **Cocytus**, the frozen lake at the bottom of Dante's Hell: cold as the furthest point from
  warmth and grace.
- **The Cailleach** of Gaelic folklore, the winter hag who keeps the cold season: Hild's shape in
  the clan's songs.
- RTS echoes are listed in `DESIGN-v2.md` ("Homages") and stay out of the game's text.
