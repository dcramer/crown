# The Wellwrought

> **Renamed 2026-12-02: the Supreme Council**, the game's Supreme Commander homage (docs/factions/wellwrought.md). The lore below is the Wellwrought's until it is rewritten: the Undrunk's last council, whose one waking member, Ashlar, does all the work from inside an armoured command suit. Its fighting units are SupCom sound-alikes now (the roster table in the faction doc and NAMES.md); the roster below is the Wellwrought's, kept for its lore.

Internal faction id: `well`. Team colour: verdigris, pale limestone accent. **Planned**: the
design is in `docs/DESIGN-v2.md` ("Six peoples"); the names below are the source for `defs.ts` when
the faction is built. See [WORLD.md](WORLD.md) for the world and [GLOSSARY.md](GLOSSARY.md) for
vocabulary.

> *Stone, bronze, and the proper way to draw a well.* The last of the people who built the Vale,
> and the machines that kept it standing while they slept. They think everyone else is a plumbing
> disaster. They are not wrong.

---

## Who they are

The Wellwrought are two things that have become one people:

- **The Undrunk**: the Wellwrights who refused. When the last council voted to drink the Crown
  (WORLD §7), its apprentices were in the room. Most went along with their masters, and burned with
  them. A few hundred did not. By Wellwright custom every ley stone had one apprentice sworn to it,
  and on the night of the Sundering the ones who said no went to their stones and **bound
  themselves into them**, to sleep until the Vale was safe to wake in. They are still Wellwrights:
  living people, slow-aged, with stone-dust in the creases of their hands.
- **The wrought**: the stone-and-bronze constructs the Wellwrights built to do the heavy work of the
  wells. Pier guards, striders, spouts, cistern-golems. They were given one instruction: *keep the
  wells*. Nobody told them to stop, so for six hundred years they walked the empty Vale mending
  stones nobody used.

That second fact answers a question the Vale's villagers have argued about for centuries: why the
ley stones still stand, when everything else the Wellwrights made fell down. The wrought kept them
up. What the wrought could not do was **draw** them. A stone gathers aether; it takes a well and a
living hand to draw it off. So the stones stood, the pools filled, and the Vale soured anyway. The
wrought have spent six centuries doing a job that only looked done. They have not noticed. The
Undrunk have, and it upsets them.

**The Swell woke them.** The rising pools warmed the stones until the sleepers inside came to. The
first thing most of them saw in six hundred years was a Lionguard priest building a ley well on
their stone, badly.

The player is the **Keeper**: the Undrunk title for whoever holds the council's seal when no
council sits. The Tenders (living Vale folk the Undrunk have taken as new apprentices) call the
player "Keeper" and mean it as a job, not an honour.

## What they believe

The Wellwrights never had gods. They had **the work**. The Undrunk still do.

- **The ley is a system.** Not a gift, not sap, not the blood of anything. Aether rises; it pools;
  pooled, it must be drawn, or it sours. A stone in the right place, a well cut to the right depth,
  a channel to carry the draw: that is how a land stays healthy. Everything else is superstition
  with a congregation.
- **Draw, don't drink.** Their whole ethic is the lesson of the Sundering. Power taken into the body
  and kept there is how the council died. Power drawn, carried and *used for something* is how a
  people lives. They build wrought instead of awakening soldiers for the same reason: let the stone
  carry the load.
- **Every well is theirs.** They built every ley stone in the Vale. They see every ley well anyone
  else has raised on one as a well cut into their own house without asking, usually cut wrong.
- **They do not forgive the drinkers.** The council chose godhood over the Vale. The Undrunk keep no
  statues of their masters and do not say their names. Councillor Ashlar chose to forget them
  (see Heroes) so that she would stop hating them; most of the Undrunk did not have that choice.

### The Sundering, as they tell it

The Lionguard tell it as pride and the Tuskborn as greed. The Undrunk tell it as **a design
failure**, in a flat voice, with drawings. The great crossing under the Vale (the Crown) was
filling faster than the council's wells could draw it. They had two choices: cut a thousand new
wells over fifty years, or drain it at once by drinking it. They chose the quick fix. The Undrunk
have spent the time since, asleep and awake, being right about it.

## How they wage war

Tech and magic: few elite machines on a ley power grid (`DESIGN-v2`).

- **The grid.** Undrunk magic is engineered. They lay **conduits**: bronze-cored channels that
  carry a ley well's draw across open ground, which is to say they build their own small ley lines.
  A Wellwrought building works only when the grid reaches it; cut a conduit and everything past it
  goes dark. The **Coping Wall** carries the draw along its top, as the old Wellwright aqueducts
  did.
- **Wrought, not born.** Their soldiers are constructs. They do not eat, so there are no farms;
  the wells keep them running. They do not heal, so Tenders mend them like buildings. They leave
  nothing for a hexer to borrow back.
- **Storms are weather they built for.** The Wellwrights cut their channels to take a flood. When a
  ley storm breaks and every other people's towers shoot wild, the Wellwrought grid drinks the
  surge: their wrought move and strike harder, their wells pay three times over, their towers
  stay true.
- **Few and dear.** A Wellwrought army is a dozen machines that each cost what a company of
  halberdiers does, and each one is worth it until somebody cuts the grid behind them.

### Field notes

*The Keeper's work order, in chalk.*

- Tender. Tender. Conduit.
- A Cistern on the nearest stones. A second Cistern before anything with a sword.
- Wrighting Floor within six tiles of a live node. Check the node. Check it again.
- Wait for a storm.
- When the storm breaks: everything.

### The roster, in lore

| Key | Name | Who they are |
|---|---|---|
| `worker` | **Tender** | Vale folk apprenticed to the Undrunk: leather aprons, chalk lines, very strong opinions about mortar. They build, and mend wrought twice as fast as anyone mends a wall. |
| `melee` | **Pier Guard** | Built to stand on the bridge piers and keep them. Slow, heavy, armour like a wall. Still faintly offended that the bridges on top keep burning. |
| `ranged` | **Spout** | A pump-construct that spits scalding ley-water in a line. Originally for flushing sour channels. Works on people too. |
| `cavalry` | **Strider** | A long-legged bronze walker that once carried messages between wells. Their only fast thing, and it can reach up and swat a flier. |
| `siege` | **Ley Lance** | A beam engine that focuses a well's draw on one point. The longer it holds a target, the hotter it gets. |
| `caster` | **Undrunk** | A Wellwright woken from the stones by the Cloister. Wards, siphons aether out of enemy casters, and drags foes together with an undertow. Each one woken is one fewer asleep. |
| `golem` | **Cistern Golem** | The great wrought that carried water between wells: a walking well-head with a cistern in its chest. Wherever it stands, the grid stands too. |
| `air` | **Kite Engine** | A bronze-ribbed kite with a ley-fed lamp, flown off a tether. |
| `scout` | **Sounding Kite** | A small kite for reading the ley from above. Sees what hides. |
| `sapper` | **Burst Cistern** | A cistern built to fail. It walks to the wall and does. |

Buildings: Wellhouse → Undercroft → Council Seat (the seat of the grid), Conduit, Cistern (their
ley well), Sluice Works (their mine works), Wrighting Floor, Mason's Lodge, Bronze Kiln, Strider
Gantry, Undrunk Cloister, Kite Loft, Golem Pit, Spillgate, Coping Wall. **No farm and no chapel**:
the wrought do not eat, and the Undrunk do not pray.

- The **Spillgate** is a sluice-gate tower that opens on a beam of drawn aether. It spends aether
  each shot and goes dark when the grid or the treasury runs dry.
- The **Undrunk Cloister** is built over a stone and wakes its sleeper. "Cloister" is the Tenders'
  word; the Undrunk call it a waking-room.

## What they want from the Vale

- **Every well drawn properly.** Sealed, measured and drawn at the right rate, by people who know
  how. That is word for word what the Chapel of Light wants too, which is why the Lionguard are the
  people the Undrunk hate most: the Chapel says the wells belong to the Sworn Sun, and the Undrunk
  remember cutting them.
- **To finish the job.** The council's quick fix failed. The slow fix (a thousand wells over the
  Crown, drawn for fifty years) is still the right answer. The Undrunk would like to start.
- **No more drinking.** The Rimeswarm want the Vale's aether spent; the Free Companies want its
  essences sold; the Tuskborn want its teeth bitten in. The Undrunk see three peoples queuing up to
  repeat the Sundering.

**Who they hate.** The Lionguard, for the Chapel's claim on their wells. The Rimeswarm, whose Overmaw
waited at the crack the council made, and who now want the Vale's magic burned. **Who they
pity.** The Night Elms, who are their oldest kin (THORNWILD.md: the Wellwrights were wildfolk who
chose stone over root). Both sides know it. Neither brings it up.

## Ranks, in their words

The Undrunk name the ranks as courses of stone, from rubble to the top of the work:

| Common | Wellwrought |
|---|---|
| Unlit | **rubble** |
| Iron | **coursed** |
| Bronze | **dressed** |
| Silver | **keyed** |
| Gold | **capstone** |
| Diamond | **crowned** (said with distaste: it is what the council tried to be) |

- An essence is a **set**, like mortar. The awakening rite is **laying**: the set is pressed into
  the breastbone at a well's lip and the bearer stands until it cures.
- The wrought have no rank. They are not alive; they are *made well*, which the Undrunk consider
  better.

## Heroes and notable people

- **Councillor Ashlar** (champion and ultimate, `councillor`): the one council member who voted
  no, and the last of the council. Gold rank, six hundred years old, and awake for barely two of them. She does
  not wait to be trained: she walks out of the stone at the start of the war, beside the Wellhouse,
  with her sleeves already rolled up, **in her command suit**: the oldest wrought in the Vale, a
  walking block of limestone and bronze built to carry a councillor through a burst well. She rides
  it from an open cockpit because she is six hundred years old and the suit is not tired. She builds faster than any four Tenders and carries the
  **Sluice Lance**, a channel-flushing tool that opens a line of scalding ley-water through
  anything in front of it. She chose to forget the names of the councillors who drank, so that she
  could stop hating them; she still knows exactly how many there were. **When the suit falls it
  shatters**: its core burns out everything she holds at once, and the stone takes her back to
  rebuild them both. While it
  does, every conduit in her grid goes dark. She has done this before, and calls it "a reset".
  - **Call the Storm.** Ashlar cannot call Thurl. What she can do is open every sluice on the
    nearest stones at once, so a great plume of aether rises into the sky. The Cold notices, and
    presses. Thurl notices the Cold. The storm comes early. It is the most dangerous thing any
    Undrunk does, and she does it on purpose, because the grid loves a storm.
- **Corbel the Younger**, Undrunk of the stone under Lowfold: woke first, found the village had
  been using his stone as a sheep-pen wall for four hundred years, and has not been the same since.
- **Plinth**, master of the Golem Pit: the only Undrunk who talks to the wrought as if they could
  hear. They might.
- **Old Sett**, a Pier Guard on the Kingsbridge piers who has stood on the same pier since before the
  Sundering. Every army that has burned that bridge has walked past him. He has never moved. The
  Undrunk have not decided whether to wake him.

## Names

The Undrunk take **mason's words** as names: parts of a wall, a well or an arch. Names are short and
plain; the Wellwrights considered a long name an engineering fault.

- **Undrunk names:** Ashlar, Corbel, Plinth, Lintel, Coping, Culvert, Sett, Quoin, Ashlin, Voussoir
  (called Vos), Weir, Sill, Course, Footing, Gauge, Tuck.
- **Seniority** goes in front: "the Younger", "the Elder", "Old". The council used "Councillor".
- **Tenders** keep their own Vale names (Tom, Agnes, Hob) and are called by their trade until they
  earn a mason's word: "the Mortar-Boy", "the Chalk-Line".
- **Wrought** are named for their stone and number, carved on them: Pier Guard of the Fourth
  Pier, Strider Nine, the Cistern at Gallows Ford. Old ones have nicknames the Tenders gave them.
- **Places:** the Undercroft (the Wellwright halls beneath the Vale's stones), the Waking-Rooms,
  the Long Channel (a dry Wellwright aqueduct along the Vale's west wall).

Avoid: anything Dwarvish or Norse-heavy (no "-in" and "-ur" endings, no runes). They are masons and
plumbers, not mountain kings.

## How they sound

Engineers at a sluice: calm, exact, faintly appalled. Short declaratives, technical words used
precisely, and no exclamation marks; the wrought themselves don't speak, they **tone** (a struck
note, like a bell in a well). Their humour is a professional's despair.

- Select: "Keeper." / "Listening." / (a low tone) / "Measure twice."
- Acknowledge: "Flow is good." / "Pressure holding." / "Laid true." / "Cutting it now."
- Under attack: "Breach in the line."
- Wry: "Someone has built a well wrong. Again." / "Six hundred years, and they're still using it as
  a sheep-pen."

## Inspiration

### Lore

From the *He Who Fights with Monsters* ideas the world recasts ([WORLD §10](WORLD.md#10-writing-where-the-ideas-come-from)), never its names or text:

- **Reaching for godhood, and refusing it.** The books are full of beings who want to become something greater, and of what that costs everyone near them. The Wellwright council's drink is ours; the Undrunk are the ones who said no.
- **Magic as infrastructure.** Magic as something a society builds systems on, not just something heroes cast, taken literally: the ley as a utility grid, wells as plumbing.
- **Essences, weddings and ranks.** They accept the system and argue with it from inside: rather than drink power into people, set it into machines. The council were all wedded bearers; ranks are courses of stone.
- **Coin of the awakened.** Their accounts are kept in ley crystal, by the slab.
- **Very old, very tired, very dangerous.** A capstone councillor who calls her own death "a reset" is the books' register of ancient, dry, high-ranked people.

### Systems

The RTS mechanics it parodies (the grid, the Commander, the harvester) are in [docs/factions/wellwrought.md](../factions/wellwrought.md). They stay in the mechanics and never reach the game's text.
