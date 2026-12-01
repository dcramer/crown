# The Free Companies

Internal faction id: `coin`. Team colour: ochre, leather accent. **Planned**: the design is in
`docs/DESIGN-v2.md` ("Six peoples"); the names below are the source for `defs.ts` when the faction
is built. See [WORLD.md](WORLD.md) for the world and [GLOSSARY.md](GLOSSARY.md) for vocabulary.

> *Paid by the head, packed by sunset.* Lairbreakers, sellswords and one very patient accountant,
> in a hurry. They'll take the Crown if nobody's holding it, and sell it back to whoever is.

---

## Who they are

The Free Companies are not a people by birth. They are a **trade**. Wendmere's second sons,
Tuskborn who lost a duel and a clan, wildfolk who wanted to see what was past the trees, Vale folk
who were done paying protection and decided to be paid for it instead. What they share is a
contract.

Every company is a **joint venture**:

- a **charter** from the tallymen of **Orm, the Tally** (WORLD §5), the god of coin and contracts,
  which makes it lawful to break lairs and keep what's in them;
- a book of **shares**, so everyone knows what they're owed of the take;
- a **captain**, elected by shares (whoever holds the most, captains);
- and a **tallyman**: Orm's priest, who rides with the company, witnesses every kill, weighs every
  relic and takes the god's tithe. Tallymen are not soldiers. They are worse: they are auditors who
  can work miracles if you pay them.

**Lairbreakers** (WORLD §8) have worked the Vale's edges for six hundred years, clearing a lair here
and there for the relics. Then came the Swell. The pools are rising, the lairs are full of
essences, two kingdoms are spending their treasuries on a war, and every company from the coast to
the Gnash has signed on for the Vale.

Their charter is with Orm, which in the Vale means they work for themselves. Companies have fought
for the Lionguard against the Tuskborn and for the Tuskborn against the Lionguard, sometimes in
the same week. They see no contradiction. They were paid both times.

The player is the **Paymaster**: the one who keeps the company's chest and decides who gets paid.
Companymen call the Paymaster "boss", and mean "the one with the money".

## What they believe

- **Everything has a price.** Not cynically: precisely. A troll's head is worth 60 gold. A sworn
  village's tribute cart is worth what's in it. A man's life is worth what his company paid to train
  him, and the tallyman will tell you the figure. Knowing the price of a thing is a kind of respect.
- **Orm keeps the books.** The god of the Tally is the only god the companies all honour, because
  he is the only god who reliably pays out. His magic is **bought**: a tallyman heals the wounded by
  paying their debt to Orm in gold on the spot. It works. It is not cheap.
- **A share is a share.** A company soldier's rank is his share of the take, and he earns it in
  kills. Captains have been voted out for skimming. Captains have been voted out for being dead.
  The ledger doesn't care which.
- **Never be where they're looking.** A company's wealth is in its wagons. A company that can't
  pack up by sunset is a company that's about to be robbed.

## How they wage war

Mobile raiders and mercenaries (`DESIGN-v2`).

- **Bounty.** They are paid for every kill, every monster and every broken lair. Their mines and
  tolls pay less than anyone's, because nobody tithes to a company and the veins they work are
  claims, not holdings. They have to fight to eat, and they know it.
- **The camp moves.** Every company building but the mine claims and wells packs into a wagon and
  rolls. A company base is wherever the company happens to be this week. They build no stone walls,
  because walls don't pack.
- **Shares.** Company soldiers get better with every kill. Fresh sellswords are cheap and brittle; a
  sellsword who has lived through ten fights is a Brand-rank killer worth five of them.
- **Lairs and loot.** They break lairs faster than anyone, and when they break one they **hire the
  brood**: trolls and wargs that bend the knee to the strongest (WORLD §4) find the strongest is now
  a company with a payroll.
- **They don't fight fair fights.** Outriders hit and leave. Caltrops slow the chase. Powder carts
  unlimber, fire and limber up again. A company that is made to stand and fight a real army at the
  wrong time is a company that is about to be dissolved.

### The roster, in lore

| Key | Name | Who they are |
|---|---|---|
| `worker` | **Camp Hand** | Cooks, carters and the people who know which wagon has the ale. Builds, mends, packs and unpacks. Quick on their feet. |
| `melee` | **Sellsword** | Cheap, brittle and ambitious. Signs on for a share and a chance at an essence. Ranks fast if he lives. |
| `ranged` | **Arbalest** | A heavy crossbow and the patience to wind it. Punches through plate. |
| `cavalry` | **Outrider** | A horse archer who shoots on the move. The company's eyes, scouts and favourite raiders. |
| `siege` | **Powder Cart** | A gun on a wagon. Fast for siege, but it has to unlimber before it fires and limber up before it runs. |
| `caster` | **Tallyman** | Orm's priest and the company's accountant. Appraises a target (it hits harder and pays double), pays the wounded's debts to heal them, and can serve a writ that seizes a burning building. |
| `lairbreaker` | **Lairbreaker** | The trade's veterans: hunters who kill monsters, champions and summoned things for a living. Trained at Spark rank, and never cheap. |
| `troll`, `warg` | **Hired brood** | Hill trolls and wargs from a broken lair, on the payroll. The trolls work for meat; the wargs for whatever the trolls leave. |
| `air` | **Hired Drake** | A drake and a rider who'll fly for anyone. Usually has. |
| `scout` | **Spyglass Balloon** | A patched balloon, a spyglass and a camp hand who doesn't mind heights. Sees what hides. |
| `sapper` | **Petardier** | A man with a petard, which is a bell-shaped charge you carry to a gate and then regret. |
| *homage* | **Squads** *(planned)* | Sellswords sign on in threes and fight as one. A squad that's lost a man refills, for a price. |

Buildings: Company Camp → Fortified Camp → Counting House, Cook Tent (supply), Claim (their mine
works), Ley Tap (their ley well), Muster Post, Bolt Yard, Armourer's Wagon, Remount Lines,
Tallyhouse, Drake Pens, Powder Store, Watch Wagon. **No walls**: they scatter **caltrops** instead.

- The **Counting House** is the company's strongroom and Orm's shrine: a fortified tent with a very
  large lock. A company that holds one is a company with credit.
- The **Watch Wagon** is an arrow tower on wheels. It packs up like everything else.

## What they want from the Vale

- **The take.** Relics, essences, bounties, the war chests of two kingdoms. The Swell is the
  richest season for lairbreaking in six hundred years, and the companies intend to get rich
  before it's over.
- **Essences, above all.** Lairbreakers are the one trade with a steady supply (see Ranks). The
  Vale's lairs are full of them. Every one sold is worth a year's pay; every one a company keeps
  makes a sellsword into something more.
- **The Crown, if it's going.** No company wants to rule the Vale. Every company would like to be
  holding it when someone else wants to buy it.

**Who they dislike.** Nobody they aren't paid to, on principle. In practice: the **Lionguard's
Chapel**, which claims relics for the Sworn Sun and won't pay for them; the **Rimebound**, whose
dead don't carry purses and whose frozen loot can't be pried loose; and the **Thornwild**, because
there is nothing to sell in a forest and the forest knows it. **Who they like.** The **Tuskborn**,
who pay in goats, honestly, on time.

## Ranks, in their words

Company soldiers rank up in the field, which no other people's soldiers do. They can because they
are lairbreakers: the one trade with a steady supply of essences.

- Most essences are rare and dear. But a broken lair also gives up **pennyweights**: small, weak
  essences from the runts of the brood. No kingdom bothers with them. The companies buy them by the
  sack.
- A sellsword who has survived a couple of fights is handed one at the muster with a mug of ale,
  and swallows it. The rite is called **signing on**. It is quick, cheap and mostly safe.
- The cost: a pennyweight bearer climbs fast and stalls early. Few get past Brand. And pennyweights
  come from sour pools; one bearer in a few hundred sours with it, and his own company has to put
  him down. They have a word for that too. They don't say it in front of the new hands.

They count rank in **shares** of the take:

| Common | Free Companies |
|---|---|
| Unlit | **day-hire** (no share) |
| Spark | **half-share** |
| Ember | **full share** |
| Brand | **double share** |
| Blaze | **captain's share** |
| Pyre | **the whole ledger** (a joke: nobody wants a captain who can't die and won't retire) |

## Heroes and notable people

- **Captain Nell Fourteen-Shares** (champion, `captain`): started as a camp hand in the Ledger
  Company, bought her first share with a dead man's boots, and kept buying until she held fourteen,
  which was three more than the captain. The vote took ten minutes. Blaze rank, mounted, and the
  only champion in the war who gets better as she goes: she learns from every fight and carries the
  company's best relics on her own saddle. When she falls, her saddlebags spill, and anyone (anyone)
  can pick up what's in them. She returns to camp ninety seconds later, alive, furious and broke.
  What she chose to forget: her real name. She says Fourteen-Shares is more useful.
- **The Second Bridge Company** (ultimate): the most famous company in the trade, called in by
  the Paymaster for a very large fee. They're named for their second contract: they were paid to
  burn the bridge at Kingsbridge, and then paid by the other side to rebuild it, and then paid again
  to burn it. Eight Brand-rank sellswords and two arbalests who march in from the edge of the Vale
  with their drums going, because they want you to know they're coming. It's part of the price.
- **Tallyman Prosper Hale**: the Ledger Company's tallyman, who has witnessed four thousand
  kills and disputed six hundred of them.
- **Big Odo**: an ex-Tuskborn marauder of the Hollow Jaw clan, now a Lairbreaker. His clan thinks
  he's dead. He sends them money.
- **Joss Ninepence**: the best Outrider in the Vale, named for what she charged for her first
  contract. She charges more now.

## Names

A given name and a **company nickname**, earned by a price, a deed or a joke. Companies are named
for their first contract or their worst one.

- **Given names** come from wherever the companyman came from: Nell, Tam, Odo, Joss, Prosper,
  Wat, Maudie, Brakk, Sedge, Hamon, Kit, Lark.
- **Nicknames:** Fourteen-Shares, Twice-Paid, Ninepence, Half-Hand, Overdue, Big, No-Refunds,
  Spare-Boots, Lucky (never ironic until it is).
- **Companies:** the Ledger Company, the Lame Ox, the Second Bridge, the Honest Measure, the Last
  Penny, the Wet Powder, Hale's Own.
- **Places:** Saltmarket (the coast town where Orm's great Counting House charters them), the
  Muster (any field where a company is signing on).

Avoid: pirate talk ("arr", "matey") and modern business words ("profit margin", "ROI"). Their
humour is in prices and ledgers, said in plain words.

## How they sound

Quick, cheerful, mercenary. Banter in prices. They are loyal to the contract and say so, and they
are funnier than anyone else in the Vale because they are the only ones not fighting for a god,
a mother or a forest.

- Select: "Boss?" / "What's it pay?" / "On the clock." / "Talk to me."
- Acknowledge: "Half now, half after." / "That's extra." / "Done and billed." / "On it, boss."
- Under attack: "They're robbing us!"
- Wry: "That troll's worth sixty. Don't let it get away." / "We don't do walls. Walls don't pack."

## Inspiration

**From *He Who Fights with Monsters*** (kinds of ideas, no names or plots):

- **Monster hunting as a profession and an institution.** The series has organised, chartered
  monster-hunters with ranks, contracts and politics. Our lairbreakers and Orm's tallymen are that
  idea with a ledger: the god of the trade audits it.
- **Loot that makes you stronger.** In the series the remains of monsters feed advancement. Here,
  lairs give up pennyweight essences, and the companies have built a business on them.
- **Ranks earned by doing the work.** The series' ladder is climbed by fighting. The companies are
  the only people in Crown whose soldiers climb it in the middle of a battle.
- **Dry humour in a dangerous job.** The companies are the series' banter register made into a
  people: jokes about money while things try to eat you.

**Mythic and historical touchstones:**

- **The free companies of the Hundred Years' War**, unemployed soldiers who became their own
  armies between truces: the name and the shape.
- **Sir John Hawkwood and the White Company**, and the Italian **condottieri** (from *condotta*, a
  contract): captains who sold whole wars by the season.
- **Landsknechts**: motley, slashed and patched clothes, captured gear, and swagger.
- **Joint-stock companies**, from the Dutch East India Company down: shares, a book, and a board
  that votes.
- **Pirate articles** and privateers' letters of marque: a written share of the take, and a licence
  to take it.
- **Orm and the tallymen** borrow from Mercury and Hermes (gods of trade, travel and thieves) and
  from medieval **tally sticks**, notched and split so both sides could prove the debt.
- RTS echoes are listed in `DESIGN-v2.md` ("Homages") and stay out of the game's text.
