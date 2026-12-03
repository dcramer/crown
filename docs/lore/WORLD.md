# Crown: the world bible

Written 2026-11-30. This is the canon for names, history and how magic works in Crown. The other
files in `docs/lore/` build on it:

- [LIONGUARD.md](LIONGUARD.md) (the Empire of Ages), [TUSKBORN.md](TUSKBORN.md) (the Brotherhood of
  the Gnash), [THORNWILD.md](THORNWILD.md) (the Night Elms), [WELLWROUGHT.md](WELLWROUGHT.md) (the
  Supreme Council), [RIMEBOUND.md](RIMEBOUND.md) (the Rimeswarm),
  [FREE-COMPANIES.md](FREE-COMPANIES.md) (the Company of Zeroes): the six peoples. The files keep the
  peoples' first names.
- Everything under a `##` heading from "The world in one paragraph" to §9 is shown in the game's
  codex: keep writers' notes, file names, code keys and *(planned)* out of it.
- [GLOSSARY.md](GLOSSARY.md): the words the game uses, and what to rename.
- [STYLE.md](STYLE.md): how in-game text should sound, with rewrites.

**Inspiration, not source.** The feel comes from *He Who Fights with Monsters* (Shirtaloon):
progression magic you can rank, monsters that well up where magic pools, gods who meddle through
their churches, things from outside that want in, and dry jokes told while the building burns.
Nothing here is lifted from it. The names, gods, ranks, history and threats are our own. Keep it
that way: [STYLE.md](STYLE.md#8-borrowed-words-to-avoid) lists the series' words to stay clear of.

**And it's a parody.** Crown is openly a send-up of real-time strategy, inside a grim world, the
way slag is a send-up of platformers. The premise below is why that belongs here. Parody rules
and the full sheet: [docs/PARODY.md](../PARODY.md).

**The game wins.** Where this bible and the game disagree, the game is right and this file gets
fixed.

---

## The world in one paragraph

The world was fired like a pot. Its makers, the **Kilnwrights**, shaped it from clay and baked it
hard, then left. The heat of that firing never fully went out: it still rises from the **Deep
Hearth** below and leaks up through cracks in the crust. That leaking heat is **aether**. The
cracks it runs along are the **ley**. Where ley crosses, aether pools; where it pools too long,
it **quickens** into monsters. Gold is what the heat leaves behind in the rock, which is why veins
never run dry. Outside the world is **the Cold**, where nothing was ever fired, and the things
that live there would very much like to be warm.

---

## 0. The premise: the Vale is a board

> The Sundering left the Vale a **fold** that never quite closed: two halves, mirrored, with
> the river down the crease. It is the one place in the world where something reaches down from
> above the clouds and **plays**.
>
> Vale folk call it **the Many-Fingered**. It sees from overhead, never from the ground. It picks
> soldiers up by the handful, draws a box around them, and sends them somewhere with a click you
> can hear in your teeth. Every people in the Vale serves one, though each calls it by its own
> title: the Marshal, the Warlord, the Warden, the Keeper, the Speaker, the Paymaster.
>
> Under the Many-Fingered, the Vale keeps **the Rules**. Gold comes out of the ground in neat
> loads. No army may outgrow the farms that feed it. One worker can raise a hall in seventy
> seconds, and nothing can be built except in a square. The land you haven't looked at isn't
> there. A war is over when the last building falls. Then the Vale **resets**: the bridges stand
> again, the villages forget whom they swore to, the lairs fill, the sheep come back, and the same
> war is fought again from two halls and a handful of workers.

---

## 1. Cosmology

### The Kiln and the Kilnwrights

Every people tells the making differently (see each people's file), but the churches of the
Empire and the Brotherhood agree on the shape of it:

- Before the world there was clay and **the Cold**: formless, dark, and patient.
- The **Kilnwrights** (nobody agrees how many, or whether they had faces) shaped a world out of the
  clay and fired it in a great kiln. The fired world is hard, real and *warm*. Everything alive is
  alive because it holds a little of that warmth.
- They left. The churches argue over whether they died, slept or simply went to make something
  else. The Brotherhood think the last answer is the funniest and therefore the likeliest.
- The **gods** are what the Kilnwrights left in charge: lesser makers, overseers, or the
  first things the heat woke. The gods are real and can act, but they work through their
  churches and chosen, not in person.

The **Night Elms** reject all of this. They hold that the world was never fired; it *grew*, and the
"heat" is just the world's sap. Both stories fit what anyone can see, which is why the argument
has lasted three thousand years.

### The Deep Hearth

Under the crust the firing-heat still burns. Nobody has been there and come back, though the
Brotherhood claim their ancestors came *up* from near it. It is not hell, just very hot and very old,
and it is where all aether comes from.

### The Cold and the sky-skin

The world is wrapped in the **sky-skin**: the fired outer glaze that keeps the warmth in and the
Cold out. Stars are flaws in the glaze where light from the Hearth shines through. On clear nights
the sky-skin feels thinnest, which is one reason people fear the dark.

Beyond it is **the Cold**: unshaped clay, lightless, hungry for heat.

---

## 2. Aether, the ley and how magic works

### Aether

**Aether** is the world's leftover firing-heat: raw magic. It is what every army spends
besides gold.

- It is invisible until there is a lot of it. In quantity it shimmers like heat-haze; condensed,
  it sets into pale, faintly warm **ley crystal** (the "cache of ley crystals" a strongbox can hold).
- **Ley crystal is the coin of the awakened.** Gold buys bread and soldiers; crystal buys rank. A
  bearer can burn crystal to climb faster, so anything magical (an essence, a healing, a
  Blackened Hand's favour) is priced in it: by the **chip**, a fingernail's worth, and the **slab**, a
  hundred chips in a block the size of a brick. Villeins have never held a chip. Knights carry them
  in a purse inside the mail.
- Living things hold a little of it. Awakened people hold a great deal, and spend it to work
  magic.
- It does not like to sit still. Drawn off and used, it is power. Left to pool, it goes bad.

### The ley

**Ley** (always "the ley", or "ley lines") are the cracks in the world's crust where aether
seeps upward. They are invisible on the surface except where something marks them:

- **Ley stones** (building key `leystone`): standing stones raised by a vanished people, the
  **Wellwrights**, on the points where ley lines cross and aether pools. They are old
  channels, not ornaments: they gather the pooled aether and hold it ready to be drawn.
- **Ley wells** (`leywell`): what a living people builds on ley stones to draw the aether off and
  use it. A well is part shrine, part pump, part bonfire. Workers who staff a well tend the
  draw (in game, each raises the yield; see GLOSSARY).

A ley well does two jobs at once, and the second one is why the Vale's villages bless whoever
builds them: **drawing aether off keeps it from pooling, and pooled aether breeds monsters.** A
well is a power source and pest control in one.

### Magic is spending aether

Every spell, every blessing and every hex is aether spent with intent. Casters hold a personal
store of it, filled slowly from the land around them and quickly from a ley well.

- Spells cost aether. A caster's bar is the aether they hold.
- A caster who runs out is **drained**. It is not dangerous to be drained. It *is* dangerous to try
  casting anyway, which is why the Arcanum's magi were taught not to.
- **Learned magic** (the Arcanum's magi, the Council's Undrunk): aether shaped by rote formulae
  and long study. Reliable, expensive, and very good at setting things on fire.
- **Given magic** (Monks and paladins, the Blackened Hand's blood rites): aether shaped by a god's will, through
  an oath or offering. Cheaper for the caster; the god keeps the change.
- **Grown magic** (the Night Elms' druids): aether coaxed along roots and sap. Slow, patient, and very
  hard to stop once started.

### Gold

**Gold** is the heat's leftover. Where ley runs close under rock for a long time, the rock is
slowly cooked and gold is drawn out of it into veins.

- This is why **gold veins never run dry** under mine works: the Hearth keeps cooking the rock.
  Scratching the surface by hand can exhaust a seam (the game's legacy "depleted" notice), but the
  vein beneath never dies.
- **Mine works** are pits, sluices and stamp-mills built on a vein. The Empire's are Mining
  Camps; the Council's Mass Exactors drink a vein dry faster than anyone's.
- Gold is the coin of every people, including the Night Elms, who pretend not to care about it and
  then wind roots into the veins anyway.

---

## 3. Essences and awakening

### What an essence is

An **essence** is aether that has set around an *idea*. When pooled aether soaks long enough into
something with a strong nature (a lion's pride, an oath sworn on a battlefield, a forest's
patience, a troll's bone-deep stubbornness), it sometimes condenses into a small, heavy, warm stone
that *is* that nature. That stone is an essence.

- Essences are named for their **aspect**: Lion, Tusk, Thorn, Ash, Bell, Salt, Frost, Wolf,
  Cinder, Bone, Moth, Oath, Anvil, Blood, Root, Smoke, Crow, Stag, Hound, Gloam, and many more.
- They form where aether pools: deep in monster lairs, under old ley stones, and in battlefields
  where much blood soaked into ley ground. **That is why everyone wants the Vale.**
- Each people calls them something different (the Empire: *graces*; the Brotherhood: *teeth*; Night Elms:
  *seeds*), but "essence" is the common word and the one the UI uses.

### Awakening

A person who takes an essence into themselves **awakens**. Each people has its rite:

- the Empire's nobles kneel at a chapel's well and swallow it at dawn (*kindling*);
- the Brotherhood cut it into the flesh over the heart (*biting*);
- the Night Elms plant it in their palm and wait for it to root (*rooting*).

The rite does not matter much. What matters is that the body can now hold and spend aether, and
the essence's aspect shapes *how*. An awakened bearer of a Frost essence calls cold; of a Lion,
commands and endures; of a Wolf, runs and hunts.

- **One essence is the rule.** Most awakened carry one all their lives.
- **Two is possible** and dangerous: the aspects pull at each other. A *twice-woken* person is
  formidable and usually a little strange.
- **Three is the stuff of songs.** Every story of a thrice-woken ends with the third aspect
  winning, and the person who took it no longer quite being there.
- **Unless the third is born, not taken.** When a twice-woken bearer's two aspects have lived
  together long enough, they sometimes **wed**: a third aspect sets inside the bearer by itself,
  made of the pair. Lion and Oath wed into **Throne**; Frost and Bell into **Stillness**; Blood and
  Root into **Kin**. A wedded aspect was never a stranger, so it is the only safe way to bear
  three. It can't be planned, only hoped for, which is why every house of the Empire matches its
  children's essences like marriages. The Wellwright council were all wedded. It didn't help.

Most people are **unlit**: never awakened. Villeins, Drudges, most Militia and Conscripts, and
nearly every villager. Essences are rare and expensive, and the rite kills about one in twenty
who try it. Being unlit is not shameful; it is normal. It is also the reason a single paladin can
hold a bridge against forty men.

### The ranks of power

An awakened bearer grows stronger by **burning**: drawing aether in and spending it, year after
year, battle after battle. The more they burn, the more they can hold, and the body changes to
hold it. Every people recognises the same five steps; the names below are the common ones the UI
uses. (Each people's own names for them are in their files.)

The common names are **metals**, because burning is a forge. Each rank is the body tempered
harder by the fire it has spent: iron first, then bronze, silver, gold, and last diamond, which is
what is left when everything else in a person has burned away. In text, always write the top
ranks as "Gold rank" or "a gold-ranker", never bare "gold", so nobody mistakes a champion for the
treasury.

| Rank | What it means | Typical bearer | Cost |
|---|---|---|---|
| **Unlit** | Never awakened. | Villeins, Drudges, villagers, most line soldiers. | None. You just die like anyone else. |
| **Iron** | Newly awakened. Faster, tougher, one or two small gifts. | A knight's squire; a veteran Conscript; a warg. | You stop dreaming. |
| **Bronze** | A seasoned bearer. The aspect shows: eyes, voice, warmth to the touch. | Most knights, Monks and the Blackened Hand; a hill troll. | Food loses its taste. |
| **Silver** | A champion. One Silver can turn a skirmish. | Paladins, Wild Hunters, a Company's old hands; a lair's heart-beast. | Cold no longer touches you. Neither, quite, do other people. |
| **Gold** | A living legend. Ages slowly. Kingdoms bargain for them. | The Green Warden; Dame Isolde; the Prophet Ruk. | You forget something important every year, and you get to choose which. |
| **Diamond** | A handful in any age. Barely a person: hard, clear and cold, with the fire all inside. | Saints; Supreme Councillor Ashlar, some say. | All that is left is the burning. A Diamond who spends everything at once goes out, and takes a hillside with them. |

Ranks are the shared ladder for people *and* monsters: "a Bronze-rank troll" means the same
thing to an Empire captain and a Brotherhood chief.

**Power with a cost** is the point. Nobody in this world gets stronger for free, and the people who
get very strong are the ones who stopped counting what it cost them. Write high-rank characters
as slightly sad, slightly funny, and very dangerous.

---

## 4. Monsters, lairs and spills

### Why monsters exist

Pooled aether that nothing draws off goes **sour**. Sour aether **quickens**: it soaks into
whatever is around it (beasts, stones, bones, the dead, fear) and makes it *more*. A monster is a
thing that has drunk too much of the world's heat.

- **Quickened beasts** drank from a pool: a wolf that lapped at sour ley water for a winter
  becomes a **warg** (`warg`): faster, larger, cleverer, always hungry. Wargs are Iron rank.
- **Stoneborn** are made, not changed: hill earth soaked in old blood and sour aether until it got
  up. **Hill trolls** (`troll`) are stoneborn. They hit like rockfalls and, unlike the trolls in
  nursery tales, **they don't mend**. Whatever cut them stays cut. Vale folk say the Sundering
  burned the mending out of them. Trolls are Bronze rank.
- Wargs run with trolls the way crows follow wolves: the trolls kill more than they can eat.
- *(Future)*: **wyverns** in the high passes, **barrow-wights** where the old Wellwrights are
  buried, **bog-hags** in the river marsh, **gloamcats** in the woods. Each should come from a
  place on the map where aether would pool.

### Lairs

A **lair** (`lair`, UI: Monster Lair) is a pool gone fully sour: a festering knot of aether in a
cave, a barrow or a split hill, with a **brood** around it. In game a lair is guarded by two trolls
and three wargs.

- A lair keeps making monsters for as long as the pool stands. Breaking it (razing the building)
  bursts the pool.
- What's left behind is a **relic** (`relic`): an object that sat in the pool so long it steeped
  in aether and took on a purpose. The game's four relics, in lore:
  - **A drake's hoard** (2,000 gold): the gold that a sour pool drew up through the ground around
    itself, like a vein turned inside out. Brood-beasts sleep on it out of instinct.
  - **A war banner** (army strikes harder for three minutes): the standard of an army that died
    at this pool and steeped in it, still angry.
  - **A mending stone** (army made whole): the pool's last warmth, set into a stone that heals
    whoever holds it until it runs cold.
  - **The brood bends the knee** (two trolls join you): breaking the pool breaks the trolls' tie to
    it, and stoneborn follow whatever is strongest nearby. Today that's you.
- Relics are why **lairbreakers** exist.

### Heartstones

Every monster that dies leaves a small knot of set aether where its heart was: a **heartstone**.
A warg's is the size of a knuckle, a troll's the size of a fist, and grey-warm like a hearth brick
in the morning.

- Heartstones are **proof of a kill**. Orm's tallymen pay bounty on them, which is why lairbreakers
  cut them out before the body is cold.
- Bearers **burn** them to climb in rank, like ley crystal but sourer: a heartstone carries a little
  of the monster in it. Burn too many and you start to want raw meat.
- The runts of a brood sometimes leave something else: a tiny, weak essence, the **pennyweight**.
  No kingdom bothers with them. The Company of Zeroes buys them by the sack.

### Folds

A pool that sours long enough starts to **fold**: it bends the world around itself until the inside
of the lair is bigger than the outside. A fold is a pocket of somewhere else, with its own weather,
its own light and sometimes its own sky. Most of the Vale's lairs are shallow, a cave and a stink;
the oldest have folds, and the best relics lie at the bottom of them.

Folds close when the pool is broken, with whoever is still inside. Lairbreakers count heads at the
mouth on the way out. Wellwright mapmakers believed the whole Vale was once a fold that came
undone at the Sundering, which would explain the mirror. *(Future: a lair with a fold could be a
map feature, a small arena entered through the lair mouth.)*

### Guards

Packs of trolls and wargs also hold the far villages, distant ley stones and the richest veins
(`DESIGN-v2`: "monsters guard what's worth taking"). In lore that is cause, not coincidence: those
places are rich *because* aether pools there, and monsters gather where aether pools. A guarded
village can't swear fealty until its guards are dead: the villagers have been paying them off in
sheep for years and are not about to change sides on a promise.

### Spills

When a pool overflows (after a ley storm, or when a well is torn down and left), monsters pour
out of it all at once: a **spill**. Spills are what the Vale's villages fear most, more than any
army. *(Planned: a spill event could be the map's next twist; see GLOSSARY.)*

---

## 5. The gods and their churches

The gods are real, few, and busy. They act through **churches** (organised, political, often
at odds with each other) and through **chosen** (individuals given a god's attention, which is
rarely restful). Gods can't walk the world in person; the churches say the Kilnwrights forbade
it. Every god has an aspect that essences can carry; bearers of that aspect are courted by its
church.

| God | Domain | Who follows | In game |
|---|---|---|---|
| **Aurel, the Sworn Sun** | Light, oaths, kingship, the day. | The Empire of Ages. | The Chapel, the Monks, the Paladin Order, Sun's Mercy. |
| **Saint Wenna of the Wick** (a saint of Aurel) | Lanterns, travellers, the lost, nights on watch. | The Empire's soldiers and anyone on a road at night. | The watch towers' lamps. |
| **Ghura, the Red Mother** | Blood, kin, hunger, birth, the war-drum. | The Brotherhood of the Gnash. | Altar of Blood, Bloodrage, the Blood Drum. |
| **Kesk, the Lender** | Death, the dead, flies, debts that come due. | The Blackened Hand; quietly, everyone at a funeral. | Kesk's Loan (necromancy: the Borrowed Dead), Kesk's Flies. |
| **Orm, the Tally** | Measures, coin, mines, contracts, tithes. | Merchants, miners, villages, lairbreakers, and the Company of Zeroes above all. Every people pays his priests, and grumbles. | Gold, tribute, mine works. |
| **Thurl, the Warden of the Sky** | Storms, the sky-skin, thunder. | Sailors, shepherds, anyone caught outside. | Ley storms. |
| **The Gloaming Hart** | The Gloam (the long dark between dusk and dawn), thresholds, the wood's edge. The Night Elms say it is no god, just *older*. | The Night Elms. | The Priestess of the Gloam and her Starfell; the night is theirs (Shademeld, Moonwells that fill faster after dark). |

Short notes for writers:

- **Aurel** watches through the sun. His church is rich, sincere and bureaucratic; paladins swear
  to him and he holds them to every word. Aurel never forgets a broken oath, and never forgets a
  kept one either. Night is when his eye is shut, which the Brotherhood have noticed.
- **Ghura** is loved, not feared: a mother who feeds her children and expects them to fight for
  the family. Blood offered to her comes back as strength (Bloodrage). Her priests are midwives
  and butchers, often both.
- **Kesk** lends every creature its life and collects at the end. The Blackened Hand believe the dead have
  paid their debt and owe nothing more, so borrowing a corpse back for a battle is not
  desecration, just good bookkeeping. The Empire finds this horrifying. Kesk finds it
  reasonable.
- **Orm** keeps every ledger in the world. Each mine works has a shrine to him the size of a
  cupboard. His priests, the **tallymen**, take a tithe of every lair's relic and will follow an
  army into battle to do it. Orm is the closest thing the setting has to a running joke, and he
  is also the god every peace treaty is sworn before.
- **Thurl** fights the Cold at the sky-skin. Ley storms are his battles.
- **The Gloaming Hart** is seen at the edge of woods after dark: an antlered shape that is there
  when you don't look straight at it. Its priestess can ask the sky for its stars.

---

## 6. The Cold: outer threats

The real enemy of everyone in the Vale is something almost nobody is fighting yet, and one people
(the Rimeswarm) is on the side of.

- **The Unfired** are what lives in the Cold: things never shaped, never baked, that want warmth
  the way a drowning man wants air. They have no fixed form outside the world. Inside it, they
  wear what they find.
- **Mouths** are the great ones: vast, patient, aware. A Mouth does not invade; it presses on the
  sky-skin for a century and waits for a crack.
- The Unfired come in where the world is **thin**: high places, deep night, and above all where too
  much aether has been drawn and spent at once. Every war fought with magic thins the sky a little.
  Nobody in the Vale wants to hear this.

### Ley storms

A **ley storm** (in game: announced a minute ahead, rages for a minute, every six to eight
minutes) is **Thurl fighting off something pressing on the sky-skin**. The fight shakes aether
loose from the sky and the ley alike, and it pours down with the rain.

What that does, in game and in lore:

- **Wells pay double**: the ley is flooded.
- **Spells cost half**: there is so much aether in the air that a caster hardly has to spend their
  own.
- **Towers shoot wild** (their cooldown stretches): charged air throws arrows off true, and
  braziers and powder flare and gutter.
- **Lightning strikes** are Thurl's blows. What's under them is incidental.

The storm's look: the sky bruises green-violet, hair and horse-manes stand up, and the light
smells of hot iron. Old soldiers count the minute out loud.

### Night

At night the sky-skin feels thinnest and the Sworn Sun's eye is shut. In game, **sight falls to
60%**; buildings keep their torches lit and keep their
sight.

- **The Empire** bars the doors, rings the bell and waits for the Sun.
- **The Brotherhood** don't stop: the crystal glows enough to work by.
- **The Night Elms** own it. They see as far by night as by day, and one who stands still after
  dark is hidden anywhere (Shademeld); their Moonwells fill twice as fast under the moon.
- Monsters don't care either way. That is the point of them.

---

## 7. A history of the Sundered Vale

The map is **the Sundered Vale**: a broad valley split corner to corner by a river, with
mountains walling it into three lanes on each side. The map is mirrored,
half for half. In lore that is literal: the Vale was folded.

### The Age of Stones (long ago)

The **Wellwrights** lived in the Vale when it was whole: a people of masons and wellkeepers who
understood the ley better than anyone since. They raised the **ley stones** to draw off the
pooling aether, and built the stone piers that today's bridges sit on. They had no kings; they
had a council of wells, and they were very, very good at plumbing.

### The Sundering (about six hundred years ago)

Under the middle of the Vale ran the greatest ley crossing in the known world. The Wellwrights
called it **the Crown**, because a dozen lines met there like the points of one. It is still there,
under the river, and it is what the game is named for: whoever holds the Vale wears the Crown. The last
Wellwright council, the story goes, decided to stop drawing it off and **drink it all**: to burn
the whole pool at once and make themselves into gods. (The Empire tells this as a lesson in
pride. The Brotherhood tell it as a lesson in sharing. The Night Elms don't tell it; they were there.)

It went wrong. The pool burned through the Wellwrights and through the floor of the world. The
Vale **cracked** from corner to corner, the two halves sagged apart, and the crack filled with
water: the river, which Vale folk still call **the Sunder**. The sky above the crack thinned so far
that something from the Cold looked through. Thurl's storms raged for a year to close it.

What survived:

- the **ley stones**, which still stand and still gather aether;
- the **bridge piers**, which no fire has ever touched (so a burned bridge can always be rebuilt);
- the **gold veins** along the crack, cooked richest of all by the burning;
- **the mirror**: each half of the Vale is the other half turned around. Wellwright mapmakers
  would have called that a fold. Everyone else calls it unsettling.

### The Empty Centuries

For six hundred years the Vale belonged to monsters. The Wellwrights' constructs, the **wrought**,
kept walking it, mending the ley stones as they had been told to, which is why the stones still
stand. But a stone only gathers aether; it takes a well and a living hand to draw it off. With
nobody left to draw, the pools went sour and spills came every generation. The people who stayed survived by
**paying**: first the monsters (sheep, left out at night), then whichever warlord, knight or
bandit kept the monsters away that year. That is the origin of the Vale's villages and their
tribute.

### The Swell (now)

In the last ten years the ley storms have grown more frequent. The pools are filling again. Old
scholars call it **the Swell**, and nobody agrees on what it means, except that the Vale is about
to become the richest place in the world in essences and the most dangerous in monsters.

- The **Empire of Ages** came out of Wendmere to claim it for the Crown, seal its wells under
  the Sun's church, and stop a second Sundering. It counts its history in Ages, and is sure it is
  due another.
- The **Brotherhood of the Gnash** came down from the Gnash mountains because their own pools
  are dry, their dead are hungry, and the Prophet found a green crystal growing in the Vale's
  veins.
- The **Night Elms** were already here, in every wood, waiting to see which of the two would make
  the bigger mess.
- The **Supreme Council** woke up. A few hundred Wellwright apprentices, the **Undrunk**, refused
  to drink the Crown and slept in the ley stones; the Swell warmed them awake, they sat as a
  council again, and their wrought answer to them. They want every well drawn properly, by them.
- The **Rimeswarm** came down from the White Stair, the clan that let a Mouth take their warmth
  forty years ago and are hatched again from its Maws. They want the Vale's magic spent, so the
  sky thins and their Mouth comes closer.
- The **Company of Zeroes** signed on. Every lairbreaker company from the coast to the Gnash
  smelled the richest season in six hundred years, and sold itself by the squad.

The game is that war. The map's monsters, storms and ruined bridges are all symptoms of the Swell.

---

## 8. The people in between

- **Villagers** of the Vale are tough, practical and loyal to nobody. Every cellar has two
  banners in it. They swear fealty to whoever stands outside the gate with the most spears, and
  mean it, sincerely, until the next army arrives.
- **Lairbreakers** are sellswords, scholars and fortune-hunters who clear lairs for the relics and
  essences inside. They're chartered by Orm's tallymen, which means every lair broken is
  witnessed, weighed and taxed. Most are Iron or Bronze rank. Most die. In the Swell they have
  come to the Vale in whole companies, as the **Company of Zeroes**.
- **Tallymen** of Orm follow both armies to count what's owed.
- **Pedlars** roll between the villages in painted wagons with Orm's licence nailed to the
  tailboard, selling scrolls (learned magic set into ink with ley-crystal dust, good for one
  reading) and introductions to lairbreakers. Every army lets them pass. An army that robs one
  finds no pedlar will come near it again, and pedlars talk.
- **Wellwright ruins** still dot the Vale: a pumphouse that still draws, a watchfire the wrought
  keep lit, a mending house where the old well-workers were nursed. Whoever holds the ground holds
  them, as with villages.
- **Something lives in the Sunder.** Vale folk believe it's an eel, quickened over six hundred
  years on whatever falls off the crossings, and now as long as a bridge. It notices crowds in the
  fords. Nobody has seen all of it.
- **Sheep**: nobody's side. Sheep have survived the Sundering, six hundred years of
  monsters, and two invasions by keeping their heads down. Monks use them as the default shape for
  Shepherding because a sheep is the cheapest shape aether
  can hold.

---

## 9. The Vale's economy and hazards, in lore

| Game system | In the world |
|---|---|
| **Gold veins and mine works** | Veins along the old crack, cooked rich by the Sundering. Works are pits, sluices and stamp-mills; workers inside raise the yield. Veins never die, only run thin. |
| **Hall tax** | Every hall levies a toll on the roads and markets around it. Orm takes his share. |
| **Ley stones and ley wells** | Wellwright stones gather pooled aether; a well built on them draws it off. Drawing it off also keeps the land from souring. |
| **Villages** | Survivors who pay whoever protects them. A village "swears fealty" when your soldiers stand at its gate and no rival's do. It adds supply (it feeds your army) and sends tribute. |
| **Tribute wagons** | Ox-carts of grain, coin and salt pork rolling to your nearest hall. Easy prey: the oldest Vale saying is that a tribute cart has three owners, the one who sent it, the one who's owed it, and the one with the fastest horse. |
| **Supply** (farms, villages) | Armies eat. Houses, Power Drums, Moonwells, Cook Tents and sworn villages feed them; the Rimeswarm's Overlorns carry them. |
| **Strongboxes** (crates) | Caches left in the wilds by dead lairbreakers, deserters and tribute that never arrived. Gold, ley crystals, a seer's glass, or a pair of lost veterans sitting on it who'd like to be paid again. |
| **Bridges** | Timber decks on Wellwright stone piers. The decks burn; the piers never do, so engineers can always lay a new deck. |
| **Ley storms** | Thurl fighting the Cold overhead. |
| **Day and night** | Six minutes of day, three of night, with dusk and dawn between. Sight shrinks at night. |
| **Monster lairs and relics** | Sour pools and what steeps in them. |

---

## 10. Writing: where the ideas come from

Crown's lore is inspired by *He Who Fights with Monsters*: its kinds of ideas, recast in our own
names and our own world, never its names or text. On top of it, the whole game is an open
**parody of real-time strategy**, in mechanics *and* in text (§0; rules in
[docs/PARODY.md](../PARODY.md)): our own names and gags, never another game's names, art or
maps. This table is the map from the
inspiration's concepts to ours; use it when writing anything new.

| Concept in the books | Ours | Where |
|---|---|---|
| Essences, and awakening by taking them | **essences** (graces, teeth, seeds, sets); **kindling**, **biting**, **rooting**, **laying**, **signing on**, and the Rimeswarm's **giving** | §3, each people's file |
| Confluence (essences combining into another) | **wedding**: two aspects that set a third inside the bearer | §3 |
| The rank ladder | **Iron, Bronze, Silver, Gold, Diamond**: the books' metals, by the user's choice, with our own costs, our own forge reading (§3) and every people's own names for them. | §3 |
| Spirit coins | **ley crystal**, priced by the chip and the slab | §2 |
| Monster cores | **heartstones** (and the runt **pennyweights**) | §4 |
| The adventurers and their society | **lairbreakers** under **Orm's charter**, audited by **tallymen**; at war, the **Free Companies** | §8, FREE-COMPANIES.md |
| Pocket realms | **folds**: a lair's inside bigger than its outside | §4 |
| Outer powers pressing on the world | **the Cold**, **the Unfired**, the **Mouths**, the **sky-skin** | §6, RIMEBOUND.md |
| Great beings above the gods | the **Kilnwrights**, who made the world and left | §1 |
| Gods with churches and chosen | **Aurel**, **Ghura**, **Kesk**, **Orm**, **Thurl**, the **Gloaming Hart** | §5 |
| Monster surges where magic pools | **spills** from **sour pools**, guarded **lairs** | §4 |
| Power that costs the one who holds it | every rank's price; the Rimeswarm's gifts; the Wellwrights' drink | §3, §7 |
| Dry humour in dark places | the house voice | STYLE.md |

## 11. Writing in this world

### The premise, for writers

Never in the game: the codex shows §0's quote and nothing else, so the joke is never explained.

- **Why the tropes are real.** Supply caps, build times, fog of war, workers who answer every
  order, buildings that pop up from scaffolds, towers cheaper than walls: these aren't the game's
  conventions, they're the Vale's physics. Mocking them is just the locals complaining.
- **Why everyone is so tired.** The soldiers know. A Serf has heard "Yes, my lord?" come out of his
  own mouth nine times in a minute. A Tuskborn knows the war ends when the last palisade burns,
  and has opinions about palisades. The tone is **deadpan parody inside a grim world**: real
  mud, real blood, and people who have noticed that the sky clicks.
- **Why it all still matters.** Resets are no comfort to the ones in the war; the dead are dead
  this time round, Kesk still collects, and nobody remembers the last war except as a feeling.
  The grim stays grim. The joke is that it's also a game, and everyone in it suspects so.
- **Why the Rimeswarm's Overmaw reaches down with a hand.** It wants to be a player too.

### The house voice


The short version (the full guide is [STYLE.md](STYLE.md)):

- **Grim, not grimdark.** People die, the land is mud and smoke, and nobody is clean. But people
  still make jokes, keep promises and look after their sheep.
- **Dry.** The humour is in understatement and in people who are used to terrible things. A
  soldier who says "That troll's still cross" while bleeding is the register.
- **Everything costs.** Magic is spent, ranks are paid for, villages change sides, and bridges
  burn.
- **Concrete over cosmic.** Talk about wells, veins, sheep, carts and bridges. Leave the
  Kilnwrights mostly offstage; the less said about them, the bigger they feel.
