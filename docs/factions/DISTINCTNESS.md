# Distinctness: six peoples you can tell apart

Written 2026-12-03 for Round 13. The user, twice: "Just in general they all kind of look the same. They're not visually
distinct enough", and "Some of it is the design of the units is too identical to visually tell the diff."

This page sets **what each unit is**, as a shape, before anyone draws it: its body, size tier, the one thing a player
keys on, its pose, and its colours. The art director draws to it. Each people's file still owns its "Look and sound"
line, and [ART-BIBLE.md](ART-BIBLE.md) still owns materials, ramps and team-colour placement. Where this page and the
bible disagree on shape or size, this page wins (one rule of the bible is retired; see "Rules across peoples").

**Status:**
- **Signature props and poses** (fix kind 1) and **body or size tiers** (fix kind 2) can go to the art director's queue now. They stay inside today's concepts.
- **Concept changes** (fix kind 3) wait for the user. The coordinator shows them first. There is one, marked **concept** (Nell's mule); "For the user" also lists two body changes for visibility.
- **Owner check:** each people's rows want a nod from its owner (README's table): the Gnash session (`horn`) and the Night Elms session (`wild`). The Empire, the Council, the Rimeswarm and the Company are this session's.
- **Nothing here changes a rule.** Stats, roles and names stay. A drawn height change moves `src/core/stature.ts` (where shots leave), so it lands with `tools/determinism.mjs`, `npm test`, and a note to balance.

## The evidence

The art director's blind read of main (`docs/art/production/director/r13/recognition/blind-read/README.md`): role right
29–32%, people right 52–59%, at every zoom. Zoom barely mattered; the shapes did.

- **The Empire and the Company swap both ways.** At 2×, 12 of 24 Empire crops were called the Company. They are one doll
  in two palettes: `stature.ts` gives the Empire's, the Gnash's and the Company's foot the same 2.875.
- **The Night Elms read as the Rimeswarm** (7/18, 10/19, 20/21 of their crops). Both armies are graphite-dark bodies with
  violet or lavender points, and both put a hooded, robed figure among their beasts.
- **Workers and casters read as melee.** A worker, a caster and a swordsman are the same man at the same height,
  holding a different stick.
- **Mounted heroes read as cavalry.** Isolde, Nell and the Priestess are each one step from their people's cavalry.
- **What works:** the Council (83–100%) and the Gnash (68–92%), the two with bodies of their own.

The gallery sheets behind this page (`/?gallery=pixel&f=<people>&u=…`, at 3×) agree: the Empire's worker, melee, ranged,
caster and sapper and the Company's men are one doll; the Elms' Mountain Gaunt, Sentinel, Druid of the Talion and Warden
are the Rimeswarm's graphite; the Empire's Scout Cavalry and the Company's Outriders are one man on one brown horse.

## The bars

The coordinator's, 2026-12-04. The full record and protocol are in the blind-read README above.

- **Role:**
  - Worker, caster, siege, cavalry and ranged: ≥90% at 4× by day, and ≥80% at 3× and at night.
  - Heroes: ≥90% read as hero, with the hero ring.
  - Pack melee: ≥75% at 4× by day.
- **People:** ≥85%, from readers who read the Council at ≥80% in the same mixed folder. A read where the Council falls under 80% counts as no measurement and is read again.

**Why these numbers.** A calibration read on main 7192130f, by day. The same readers had Council crops mixed with the Empire's pass-3 crops:

| | Council role | Empire role | Council people | Empire people |
|---|---|---|---|---|
| 4× (2 readers) | 14% ±7 | 54% ±12 | 42% ±10 | 34% ±11 |
| 3× (2 readers) | 24% ±8 | 56% ±12 | 89% ±6 | 62% ±11 |

- **The protocol doesn't cap role.** Empire siege read 100% and its caster 86%, so 90% is reachable.
- **The 4× people read moves with the reader.** Cautious readers took the Council to 42% at 4× and 89% at 3×. The Council anchor screens out a reader too cautious to measure.

## Rules across peoples

1. **Each people has its own body.** ART-BIBLE's "line infantry share a height (within 2 px) across peoples" is
   **retired**: it is what made three peoples one doll. A fight still reads as even, because the tiers below are by
   people, not by strength. Line height, against today's 2.875:

   | People | Line body | Height | Width | Stance |
   |---|---|---|---|---|
   | Empire | tall, narrow, upright | 1.1 | 0.9 | straight, weapon vertical |
   | Company | short, in knots of three to five | 0.85 | 1.0 | slouched, weapon on the diagonal |
   | Gnash | squat, broad, hunched | 0.9 | 1.3 | low, head forward of the shoulders |
   | Night Elms | slender, long-limbed | 1.15 | 0.8 | leaning forward, mid-stride |
   | Council | a block on legs, no head | 1.0 | 1.3 | square, symmetrical |
   | Rimeswarm | low beasts | 0.7 | 1.4 | horizontal, spikes up |

2. **Roles read the same way in every people**, so a player who learns one people can read the others:
   - **Worker:** a size step under the line (0.8–0.85 of it), carrying a load or a tool (never a shield or a weapon), and
     bent under it.
   - **Caster:** the tallest thing on foot. A staff, crook or ring rising **above the head**, with a lit or bright top; robes
     to the ground, so no legs show; one hand raised.
   - **Ranged:** the weapon held **out from the body**, sideways (a bow at full draw, a tube on the shoulder, a mortar up).
   - **Melee:** a shield or a big blade, **forward** of the body.
   - **Siege:** wider than tall, with a long arm, barrel or jaw pointing up or out.
   - **Cavalry:** longer than tall, the body level and carried on long legs in mid-stride, the weapon or rider on top
     (2026-12-04, with the bars; a mount does this for five peoples, and a wrought needs it said).
   - **Hero:** **1.35–1.5× the unit it most resembles**, and one mark no other unit of its people has: a standard on a
     pole, a cape that trails, a crown. A mounted hero's mount is a breed apart, not the cavalry's horse.
     Every hero also stands on a thin, dashed gold ground ring, always on (the coordinator, 2026-12-04, after Isolde was called
     cavalry 24 of 24 with size, cape and plume): the role a crowd can't give, told by a shape the selection mark doesn't have.
3. **Value separates the dark peoples, and white is the Empire's.** The Rimeswarm is the darkest army on the field, and the Night Elms among the
   lightest: bark, moss and pale ash, never graphite. The Gnash are dark but warm (soot, bronze, hide).
   - **Clean white in a flat panel belongs to the Empire alone:** its surcoat and cross (2026-12-04, when the Elms read as the Empire 14–45 times per zoom in the elms1 read).
   - **The Elms' pale is warm** (bark, moss and ash), one value step under the Empire's white. It is always broken (frayed, mottled, leafy), never a clean panel.
   - **No Elm wears a square, a panel or a strap on the chest,** team colour included. The chest panel is the Empire's, the square plate is the Council's, and a band across the chest is the Company's sash. An Elm's team colour sits at the hem, the hip, a hood band, the cloak's back or an arm wrap, and it is always ragged, leaf-cut and lopsided, never a level band or square: a level hip cloth read as the Empire's tabard in the bc99dc71 read.
   - **The Elms' people mark is a colour of their own,** silver moonlight or living green, never white. Their owner picks which. It never becomes the loudest thing on a unit, as the surcoat did on the Empire's foot, and the mark pass lands only if paired role at 4× is no worse than main.
4. **Signature props belong to one people.** A pavise is the Company's; a straight bow taller than the man is the
   Empire's; a crescent bow is the Elms'; a ring is the Council's; an antler crown is the Night Elms' Warden's. No people borrows another's.

## Identity lines

What any unit of a people looks like before its role does:

| People | Before the role, every unit is… |
|---|---|
| **Empire** | one tall man in a **white surcoat with a team cross from collar to hem**, framed dark (steel or a hood above, dark hose below), standing straight |
| **Company** | a knot of short, broad men in patched ochre, drab and madder under **wide, level brims**, weapons slanted across the chest, never one alone |
| **Gnash** | broad, low and horned, hide and bronze and soot, a green-lit lamp or tube, and beasts carrying machines |
| **Night Elms** | pale and slender, leaf hoods, leaning forward, bark and moss and ash with silver moonlight on an edge; walkers taller than men |
| **Council** | a square stone block on verdigris legs, no head, a sea-green slot drawn as a straight line |
| **Rimeswarm** | the darkest thing on the field, low and many-legged, spines on the back, violet light out of a mouth |

---

## The Empire of Ages (`crown`)

**Identity:** tall, vertical, heraldic. Every unit wears **the white surcoat and the team cross**.

**The people mark** (2026-12-04, asked by the coordinator after the empire4 read). The Empire stopped being called the Company (33 → 13 at 3×), but it read as itself only 25 → 31%, against the Council's 87%. Readers named a knight, a horse or a robe, never a people. The Council has its block and the Gnash their horns; the Empire gets one mark of that size:
- **A white surcoat with the team cross.** The cross runs collar to hem and shoulder to shoulder. It is today's team strip (ART-BIBLE's tabard strip, four pixels wide, in the dye's darker steps) with a crossbar, so team colour stays one area of about an eighth of the man, in the same place on every role.
- **Every unit carries it:**
  - The Villein's is undyed linen, a step under the soldiers' white: the levy.
  - The Monk wears it as a narrow stole in the side's colour over the brown habit, front and back, with a gold cross on it (2026-12-08, the generated art: the white scapular left him too little team colour to pick out as a target). It is the cross's place widened, so the dye still has two places, and the brown still dominates.
  - The archers wear it over the leather.
  - The cavalry's caparison is white linen with the cross on the flank. The Age growth becomes the housing's length, short at the Dim Age and to the hock at the Imperious, never lower: the legs in stride are the cavalry rule.
  - The Trebuchet carries a white mantlet with the cross on its front.
  - Isolde, the Empire's one pale mount, stays the hero by her ring, her size and her plume.
- **The head band, where the cross is covered** (2026-12-04, pass 4). On a lean torso the bow, arms, tool and sack leave only 4–5 rows of cross. So the Archer, the Longbowman and the Villein carry the dye a second time, as a narrow band on the hood, hat or straw hat:
  - The Empire has exactly two places for the dye: the cross, and this band. No third.
  - The band is a band only. The hood or hat stays dark (straw for the Villein), so the dark top of the value rule holds.
  - On the Longbowman it rings the base of a tall crown. The Company dyes a whole flat crown, so a dyed crown stays the Company's.
  - The Villein may still fall short of the 10% team share with the band. His shortfall is a named exemption in the art test: he is a worker whose cross his load covers, and the band is his floor.
- **The surcoat is the lightest thing on every Empire figure,** framed dark: a steel helm or a hood above it, dark hose and boots below. The read is a white panel with a dark top on a tall stick, a shape that survives the night grade when the cross's hue doesn't.
- **What was rejected:**
  - *One headgear shape:* a few pixels at 4×, and the point on top was already in the identity line without anyone reading it.
  - *The kite shield:* the melee rule is a shield forward, so a shield on every man would turn every role into melee, and a worker, a monk or an archer can't hold one.
- **Limits:**
  - The Company wears no white linen and no cross, not even on captured Empire kit: its plate is patched and dull, and its team colour is the diagonal sash, never upright.
  - The Council's chest plate is square, enamel and bronze-rimmed on a headless block, and the Empire's cross runs edge to edge under a dark head. If the two meet in a read, the dark head is the split.
  - The Night Elms are pale all over with broken living edges, and the Empire is one crisp white panel.
- **The readers' look line for the Empire** becomes this page's identity line, or the read measures the old description.

| Unit | Body and proportions | Size tier | Signature | Pose or gait | Palette family |
|---|---|---|---|---|---|
| Villein (`worker`) | small man, round-shouldered | 0.85 | a tool over the shoulder (axe, pick or basket), a straw hat | bent, trudging | an undyed linen surcoat with the cross over brown wool, straw |
| Militia line (`melee`) | tall narrow man, small head | 1.0 → 1.1 by the Longer Swordsman | **a dark kite shield, chin to knee, square to the viewer, the team cross on its face**, in every Age; a short blade over its rim | upright torso, legs braced wide, shield forward | the surcoat's white showing only above and below the shield; quilt, then mail, then steel |
| Archer → Crossbowman (`ranged`) | tall narrow man | 1.0 | the bow held out sideways; a hood with a point; the Crossbowman's crossbow levelled, **no pavise** | side-on, drawing | white surcoat and cross over leather, a dark hood |
| Longbowman (`longbow`) | tall narrow man | 1.05 | a **straight** yew stave taller than he is; a brimmed hat | side-on, full draw | white surcoat and cross over green-brown leather |
| Scout Cavalry line (`cavalry`) | a big **dark** warhorse, barded | L | a lance carried **upright** with a pennon; a caparison of broad team colour that grows with each Age | stately walk | steel, white surcoat; a white caparison with the cross on the flank, longer with each Age (Isolde's white charger is the Empire's only pale horse) |
| Trebuchet (`siege`) | an engine | XL | the arm up and the counterweight hung; packed, a long cart | still | timber, rope, a white mantlet with the cross |
| Monk (`caster`) | man in a habit that flares at the hem | 1.0, staff 1.35 | a crook taller than he is with a small lit top; a tonsure | slow, one hand raised | undyed brown with a narrow dyed stole and a gold cross, the only Empire man with no steel |
| Powder Sapper (`sapper`) | a man **pushing a keg on a barrow** | 0.95 with the barrow | the barrow's wheel and the keg | leaning into the barrow | brown, iron bands; the white surcoat and cross like every Empire man, never a dyed jack (2026-12-08: the procedural doll's dyed suit was a third place for the dye; the generated 2× Sapper corrects it) |
| Dame Isolde (`lionknight`) | a white barded charger, a veteran knight | 1.4× the cavalry | a **plume and a cape**, a standard of her own; the keg with a ribbon for the Breaching Charge | upright in the saddle | white, gold, steel; grey at the temples |

**The outline pass** (2026-12-04, the coordinator's; branch r13-empire-distinct from 4b). Same roster, stats and mechanics; only outline and pose change. Each role must read in **flat black at 4×**, in idle, walk and attack, facing S, SE and E. Each unit's black shape carries one feature no other Empire role has:

| Unit | The one shape in flat black | Idle / walk / attack |
|---|---|---|
| Villein | **hump-backed and bent:** the smallest Empire figure (0.85 of the line), bent 20–30° at the waist with the head ahead of his toes. A lumpy tied sack, at least a third of his height, rises behind the head line, with the mattock lashed to it head-down and inside the sack's outline (a haft across the sack read as a crossbow at 3×). From behind, the sack hangs over the left shoulder, not centred, so his back is not the Man-at-Arms'. Anything on the sack is drab: no green, no dye but the band. The mattock is never level in any frame but the work swing. **His linen surcoat shows chest to hem from the front (S, SE),** the lightest thing on him, the sack behind it, never over it: that panel is his people read (empire9: with the sack slung, his people read fell 13 → 7 at 3×). A wide, low-crowned straw brim with the team band, **drooping at the edges**, never a level line across (a flat brim is the Company's) | trudging, short steps; working, the mattock comes off the sack and swings from shoulder height to the ground, never above the head |
| Line (Militia on) | **the kite bulge:** a dark kite from chin to knee, pointed at the foot, out in front of the body, the legs braced wide under an upright torso (pass 4) | kite forward in every pose; the short blade over its rim |
| Archer, Crossbowman | **a horizontal span at the shoulder,** wider than the body (at least 1.6× the shoulders in SE and E). The bow arm is straight out with the drawn recurve at its end, or the crossbow is levelled with the prod across. A quiver's arrow tips spike up behind the far shoulder. Facing S, the body turns three-quarter, so the span still shows | idle, bow low and forward on the diagonal, an arrow nocked (never slung: a slung bow vanishes); walk, the same; attack, full draw |
| Longbowman | **a bent stave taller than the man, held out at arm's length** on the bow side with a string line, unlit. A tall-crowned, narrow-brimmed hat, never the Villein's wide flat brim | as the Archer's; at full draw the stave bends in a long, shallow arc |
| Monk | **the tallest Empire figure on foot, a ground-length bell:** a habit flaring to the ground with no legs. A straight crook beside him, taller than he is, its hook above his head with a lit top. One hand raised | walk, gliding, the crook planted with each step; cast, the crook raised high and forward |
| Cavalry | **a level horse in stride with an upright lance:** a dark horse, the housing stopping at the hock so the legs show, the rider upright, the lance's pennon high above | stately walk; the charge brings the lance down level |
| Trebuchet | **the arm up and the counterweight hung,** wider than tall at the base, the white mantlet below the pivot | packed, a long, low cart |
| Isolde | **1.4× the cavalry, horse and rider both, in height and length,** measured in profile on the horse nose to tail and hooves to helm, not on stature: the cavalry's canvas keeps rows over the rider for its upright lance, so her stature ratio reads lower (fix 2, 2026-12-07: 1.40× long, 1.43–1.48× tall, stature 6.125; empire9 showed the details alone don't move her read, so the mass is the fix): a plume, a cape lifting off the croup, the gold ground ring, a white charger in a full caparison, white with the cross, to the fetlocks with a jagged gilt hem (hers alone: the hock rule is the line cavalry's). **Nothing on her stands upright:** the greatsword is raised about 45° forward, since the upright lance is the cavalry's mark (2026-12-04, after she read as cavalry 6 of 12) | as the cavalry |
| Powder Sapper | **a man behind a barrow:** a one-wheeled barrow longer than he is tall, the wheel in front, the keg in its bed, the handles back to his hands; he leans 30° into it. Longer than tall, the only Empire foot unit that is (the user's "go bolder", 2026-12-04) | walk, pushing, the wheel turning; attack, he tips the keg out at the wall and runs |

- **What the bowmen get that the line never has:** a horizontal span (arm and bow) at shoulder height. The line's mass sits low and in front (the kite), and the archer's sits high and to the side. That's what tells a bowman behind the line from the line.
- **The Monk and the Longbowman both reach above the head,** and stay apart: the crook is straight, close to the body, hooked and lit; the stave is bent, held out at arm's length, strung and dark.
- **Heights are a sim change.** The body rule (the line 1.1 tall × 0.9 wide), the Villein's 0.85 step and the Monk as tallest on foot all move `src/core/stature.ts`, which the rules read for where shots leave and land. The branch regenerates it in the same commit as the art (`STATURE=write npm test -- stature`). Before it lands on main, the faction session runs `npm test` and `tools/determinism.mjs` and tells balance-tools.
- **Sign-off is per unit,** on the flat-black sheet beside today's silhouette and this table, before any colour or detail.
- **Team share in the outline pass:** the head band is the Villein's alone (4c), and the bowmen carry only the cross, with the span arm over it. Their named exemption from the 10% bar has a floor of 6.5% (measured 6.5–7.7% on bd8e688b). The Villein keeps his.
- **First sheets (bd8e688b), 2026-12-04:**
  - **Signed off:** the Monk, the Longbowman, the Crossbowman, both cavalry, the Trebuchet and Isolde.
  - **Sent back:**
    - the Villein (bent so far, with the sack low behind, that he reads as a four-legged beast);
    - the Archer facing S (quiver tips, hood point and bow limbs read as ears and wings);
    - the Age-3 line's idle blade, raised over the head.
  - **To follow:** the Sapper facing S, still a lump.

**Pass 4b** (2026-12-04, after the empire6 read).
- **What pass 4 fixed:** the line met its bar (9/12) and heroes read 100%. People rose to 53% at 4× and 73% at 3×.
- **What it broke:** the shared surcoat made every foot unit read as the line. The Villein was called melee 7 of 8 times, and the bowmen 8 of 11. Role has to come from shape before the surcoat:
  - **Bowmen:** the bow drawn, held out sideways and clear of the body, never upright over the head like a staff. The Archer's bow is a short recurve, always drawn (the big crescent is the Elms'); the Longbowman's straight stave is taller than he is. No kite: the kite is the line's alone. The torso turns three-quarter, never edge-on, so the panel still shows.
  - **The Villein:** the worker rule as written. He is bent forward under a big sack, a third of his height or more. The mattock hangs head-down or rides on the sack, never upright over the shoulder (an upright haft is a polearm) and never held out (a tool held out is a weapon). His 0.85 size step is not drawn yet (stature: worker 2.875, the same as the line). Drawing it is a sim change: `stature.ts`, `npm test`, determinism.
  - **Lean figures:** at least 2 px of white either side of the cross at 4×. The panel takes more of the torso, but the torso stays narrow. The Monk's stole stays a narrow strip (4c: white surcoat and a dark hood are the line's look), and his brown habit dominates.
  - **The Trebuchet:** a broad white mantlet, kept below the arm's pivot, so the arm and counterweight stay the silhouette.

**The line in a pack** (2026-12-04, the coordinator's question). On whole-unit crops in packed fights, with the hero ring and a valid Council anchor, readers got the line right 0% (main) and 4% (pass 3b) at 4×, and 24% and 12% at 3×. About 80% said "can't tell": "one more steel-and-white figure in a crowd". A shield forward is the right rule, but it was too small. The line is the one Empire role whose front is **dark**:
- **The shield is the biggest shape on the man,** at least half his height, chin to knee, and held across the body so its face shows in every facing. Even in profile it is at least 60% as wide as it is tall; only walking away does it show its back, which is dark wood too.
- **Its face is dark:** tarred plank, then iron, then blued steel, with a light steel rim. The team cross moves from the surcoat onto it, so team colour stays one area in the same place (over the chest). Here the cross is in the dye's middle-to-light steps, because the ground under it is dark: the one place the dye is lighter than what's around it.
- **The surcoat's white frames the shield,** at the shoulders and the skirt below it. A pack reads as a wall of dark kites set in white, where every other Empire role is white in front with a dark top. A pale or painted face was rejected: it is one more pale panel on a white army, and a team-painted face breaks the one-area rule (art round 9's one red mass).
- **It is the same in every Age.** The Militia gives up the small round board for a plank kite. The Age changes the rim and finish (rope-bound plank, iron, blued steel, gilt rim at the Imperious), never the size, shape or value.
- **The shape keeps the peoples apart:**
  - The kite is pointed at the foot, carried off the ground by a man standing up.
  - The Gnash Conscript's shield is round, and a round shield is theirs.
  - The Company's pavise is a rectangle standing on the ground, with men crouched behind it.
  - The Council's Mason has no shield.
  - The Elms' Clause shows a claw.
- **The stance is braced and wide at the legs, with the torso upright,** so it never takes the Gnash's hunch. The blade stays low, over the shield's rim, never above the head, where it would read as a caster's staff.

**Clashes inside:**
- Villein, Militia, Archer, Monk and Sapper are one doll today (all 2.875). Fixed by the role rules: the Villein a step down and bent; the Militia shielded; the Archer side-on; the Monk the tallest, in a flared habit; the Sapper behind a barrow.
- Archer and Longbowman: the Longbowman is a step taller, his stave taller than him, his hat brimmed where the Archer's hood is pointed.
- Scout Cavalry and Isolde: she is 1.4× and caped, on a white charger.

**Clashes across:** the Company (one doll, two palettes; their crossbowmen; their sappers; their riders), and the Elms' Sentinel against the Longbowman. Each is under "Across peoples".

**Fixes, cheapest first:**
1. *Prop and pose:* everything in the table above. The Crossbowman gives up the pavise (it is the Company's).
2. *Body and size:* the line at 1.0–1.1 and narrow, the Villein at 0.85, Isolde at 1.4×.
3. *Concept:* the Powder Sapper's barrow is a body change (a man and a cart), not a new concept; no rename.

---

## The Company of Zeroes (`coin`)

**Identity:** a crowd of short, patched sellswords: flat brims, slanted weapons, always several. No white linen and no cross, ever: those are the Empire's people mark.

| Unit | Body and proportions | Size tier | Signature | Pose or gait | Palette family |
|---|---|---|---|---|---|
| Pikeneers (`worker`, squad of 3) | short men | 0.85 | pikes held **upright** in a bunch, a spade and a stake bundle on the back | loose knot | ochre, drab |
| Triflemen (`melee`, squad of 5) | short men | 0.85 | handguns at the port, smoke at the muzzle | loose stagger | ochre, drab, madder patches |
| Arbalest Team (`ranged`, team of 3) | short men behind a board | team 1.25 wide | a **standing pavise** with the coin, one man spanning a heavy crossbow | crouched behind the board | sack, steel |
| Ribald Gun Team (`ribald`, 3) | a little cart and its crew | 1.3 wide | the cart's fan of barrels | crew kneeling | timber, steel |
| Outriders (`cavalry`, pair) | **shaggy ponies**, unbarded, two | 0.85 of a warhorse | a bow drawn sideways at the gallop; kettle hats | always two, at a canter | dun ponies, ochre |
| Powder Cart (`siege`, 2) | a low gun on a two-wheeled carriage | L | the barrel and its trail | crew at the trail | timber, steel |
| Tallyman (`caster`) | a stout man in a long coat | 0.95, writ raised above the head | a ledger and a raised writ, no weapon | standing, writ up | black coat, white ledger |
| Hired Drake (`air`) | a dragon | XL | a saddle with a gunner | flying | grey scale |
| Petardier (`sapper`, team of 2) | two short men | 0.85 | the **bronze bell** of the petard carried in both arms | hurrying | ochre, bronze |
| Spyglass Balloon (`scout`) | a balloon | L | a striped envelope, a basket | aloft | canvas |
| Captain Nell (`captain`) | a big officer on a **mule** heavy with saddlebags (**concept**) | 1.4× an Outrider | a plumed broad hat, a short coin standard on her saddle | riding upright | madder coat, gold coin |
| Lairbreaker | a big hunter | 1.2 | a horned trophy helm, a heavy axe | stalking | hide, steel |

**The outline pass** (2026-12-04, "go bolder"). Each role must read in **flat black at 4×**, in idle, walk and attack, facing S, SE and E. Same roster, stats and mechanics. Heights that move are a sim change: `stature.ts` regenerated in the same commit, `npm test` and determinism, balance-tools told at landing. A Company unit is a squad, so the squad's shape is the unit's:

| Unit | The one shape in flat black | Idle / walk / attack |
|---|---|---|
| Pikeneers | **a knot bent under bundles:** three short men each stooped under a bundle of sharpened stakes with the pikes in it, rising behind the heads on the diagonal; spades in hand. Never a pike held upright (a weapon held is the worker rule's no) | trudging; working, spades to the ground; fighting, one pike pulled from the bundle and levelled |
| Triflemen | **a stagger of five diagonals:** five short men, each gun across the chest at the port, spaced loose, no two in step | firing, the guns levelled and a smoke puff at each muzzle |
| Arbalest Team | **a standing board:** a tall rectangle on the ground, 1.25 wide, three men crouched behind it, only the heads and a crossbow's prod above its top edge | the board planted before they shoot; carried on one man's back on the move |
| Ribald Gun Team | **a fan on wheels:** a low box cart with its barrels spread in a fan out front, the crew kneeling | the fan smokes all at once |
| Outriders | **two small ponies,** shaggy and low, the riders drawing bows sideways from the saddle. Always two | at a canter; the bow at full draw out to the side |
| Powder Cart | **one long barrel cocked up on two wheels,** a long trail behind on the ground, wider than tall, two men at the trail | firing, the barrel kicks and the trail digs in |
| Tallyman | **the tallest of the Company on foot, a stout bell:** a long coat to the ground, no legs, the writ raised high on its rod above his head, the ledger under the other arm | writ up in every pose; the call-in, the writ thrust up |
| Petardier | **two men carrying a bell:** a bronze dome slung between them on a pole, both hurrying bent | setting, the bell stood against the wall; running home, hands empty |
| Shearman (new, approved 2026-12-04) | **a walking wall:** a long, low box wagon of overlapping planks, slab-sided and taller than the oxen, two oxen yoked in front, the swivel gun on a post at the top centre, a coin painted on the planks. Longer than tall, at least 2× the Powder Cart's length. Its men crouch along its lee side | the oxen plodding; firing, the swivel gun turns and smokes |
| Captain Nell | **a mule, not a horse:** long ears up, a short, deep body, saddlebags bulging both sides past its flanks; Nell upright under a plumed broad hat; a short coin standard (a disc on a pole) on the saddle; 1.4× an Outrider, the gold ground ring (the user approved the mule, 2026-12-04) | a jogging mule; her shot, from the saddle |

**Team colour off the sash** (2026-12-04, the outline pass's teamcheck): where a shape has no man's chest to carry the sash, the dye goes on a strip of the load: Nell's saddlebags, a band round the Ribald's box, the Powder Cart's trail. It stays a strip, never a panel, and never a cloth over a beast (a caparison is the Empire's).

**Clashes inside:** the Pikeneers and the Triflemen are both knots of short men. The pikes go up in a bunch (verticals over the knot), and the handguns go across the chest (diagonals); a player reads the bristle.

**Clashes across:** the Empire everywhere it has men. The Company keeps the **crowd, the short men, the brims and the
diagonals**; the Empire keeps **one tall man, the points on top and the verticals**. Their palettes part too: warm patched
ochre against cold white and steel.

### The people pass against the Empire (2026-12-07, ruled by the Company's owner)

coin1 found that readers take the Company for the Empire in both builds: 85–96 of 150 Company crops at 4× were called the Empire and 23–37 the Company, and people at 4× by night fell 21 → 5%. Their notes map the Company onto the Empire's own brief line: the line men are a "helmed man, red tabard", the Arbalest's slab "two brown-robed monks, red stripe", the Tallyman a "robed figure, staff, top hat", the Outriders a "hatted rider with banner", the Powder Cart a "wheeled throwing arm". The Company's people mark is a shape, so it must hold in flat black and at night, where the Empire's is a value (a white panel under a dark head). Each rule below names the reader's note it answers.

- **The hat is the mark: a wide soft brim, level, on every man on foot.** The brim is at least 1.6× the width of the head, low-crowned and level, the one flat line across a head on the field (the Gnash may not draw one: their head rule). No helmet, kettle hat, hood or top hat on any Company man on foot ("helmed man"; "top hat"). The Outriders keep kettle hats only if the brim is as wide. The crown of the hat is dyed whole in team colour (rule 4c already gives the dyed crown to the Company), and the brim is undyed felt a step lighter than the coat, so the hat reads at night as a pale level bar over the man.
- **The body is broad and dark, never a panel.** Puffed, slashed sleeves make the shoulders the widest part of the man below the brim, on short legs: a squat, bumpy outline against the Empire's lean tall stick. The coat is patched and mid-to-dark (ochre, drab and madder in two or three patches, quartered or mismatched), with no light area on the chest. This is the value rule turned over: the Empire is a light body under a dark head, the Company a dark body under a light brim.
- **Team colour is the hat's crown and a narrow sash, nothing upright.** The sash runs shoulder to hip on the diagonal, 2 px wide at most, broken by the arm or the gun; never a vertical stripe, a tabard or a panel ("red tabard"; "red stripe"). The hat crown and the sash together carry the 10% team share. Loads keep the strip rule (Nell's saddlebags, the Ribald's band, the Powder Cart's trail).
- **The Arbalest's board is a board.** Dark planks with iron bands and the coin painted large at its centre; its team colour a diagonal band across the planks, never a vertical stripe; the three wide brims and the prod over its flat top. Nothing on it hangs or flares like cloth ("brown-robed monks").
- **The Tallyman is a counting man, not a cleric.** The wide brim (never a top hat), the long patched coat, and on the rod not a lit top but the writ: a large pale square sheet with a hanging seal, the biggest light shape on him. The Empire's caster is the Monk, with the lit staff; the Tallyman carries paper ("robed figure, staff").
- **Nothing upright on a Company rider.** The Outriders' bows are drawn sideways, nothing carried upright. Nell's coin standard is short, the disc larger than her head and no higher than her plume ("hatted rider with banner": the upright pole is the Empire's lance).
- **The Powder Cart is a gun, not an arm.** Readers took the cocked-up barrel for a trebuchet's throwing arm, and the Trebuchet is the Empire's own siege (the Age of Empires homage), so the Company moves: a **fat, hooped bombard**, its barrel at least a third as thick as it is long, with a flared muzzle, laid low (15° or less), on two big wheels with the trail behind and the crew at it. A low fat barrel is neither the Empire's arm, the Gnash's rising barrel (32–42°) nor the Council's level cannon on legs. The Empire's brief line keeps its trebuchet.
- **Nell against the Gnash** (4 horn answers at 4× and 3 at 3× after coin1): the mule is pale dun with a dark stripe down its back and a mealy muzzle, lighter than any boar, and its ears stand at least a head tall; Nell sits upright under her wide plumed brim. A dark, low, bristled beast is a boar.
- **The judge is the night.** The pass is read by day and at night at 3× and 4× (the protocol from 30fed202), and the Company's people read must rise at night, not only hold. Brims, broad shoulders and the knot are what carry it there; colour will not.
- **Heights:** the brim and sleeves widen, they don't raise: the hat is a wide flat disc with a low dome, and the men stay at their drawn heights (short is half the identity; a crown 2–4 px taller stood the Triflemen as tall as the Empire's line man). If a drawn height moves, `stature.ts` moves with it, through `npm test`, determinism and balance-tools.
- **Value exceptions:** the Pikeneer's stake bundle may cross his brim (the worker's role cue wins), and Nell has the ring; both may sit near the Empire Sapper's head-over-chest value.
- **Palette-split against the Empire may rise a little where the brim is pale** (r13-company-people: day 70 → 67, meld 76 → 79, winter 75 → 76). The brim is a shape cue for flat black and night, so some of its pixels land in the Empire's light cells; the blind read is the judge, not palette-split.

**Fixes, cheapest first:**
1. *Prop and pose:* the pavise is the Company's alone; the pikes upright; the Tallyman's writ; the Petardier's bell.
2. *Body and size:* the men at 0.85; the Outriders on ponies a step smaller than the Empire's warhorse.
3. *Concept:* **Nell on a mule** loaded with her fourteen shares, so the Company's hero never reads as the Empire's knight
   or its own cavalry. A parody beat in the people's own voice ([PARODY.md](../PARODY.md)); no rename.

---

## The Brotherhood of the Gnash (`horn`)

**Identity:** broad, low and horned; hide, bronze and soot; beasts carrying machines.

| Unit | Body and proportions | Size tier | Signature | Pose or gait | Palette family |
|---|---|---|---|---|---|
| Drudge (`worker`) | squat, hunched, **no horns** | 0.8 | a big seed sack on the back, a mallet | bent under the sack | soot, hide |
| Conscript (`melee`) | squat and broad | 0.9 × 1.3 | a horned helm, a round hide-and-bronze shield | low, shield forward | soot, bronze, pale bone horns |
| Rocket Shoulder (`ranged`) | squat | 0.9 | the tube on the shoulder, green at the breech | kneeling to fire | bronze, soot |
| Tusk Rider → Stealth Boar (`cavalry`) | a boar and an upright rider | L | tusks forward, the rider's axe high | charging | hide, bronze |
| Hogtillery (`siege`) | a **bigger, slower** boar **towing** a long-barrelled gun on wheels | XL, long | a long barrel rising forward over the boar from the carriage behind it | plodding | hide, bronze, green breech |
| Blackened Hand (`caster`) | a gaunt zealot, the one tall Gnash in the line (Ruk, the champion, stands taller and broader still) | 1.1, staff 1.35 | a black-daubed hand raised, a crystal-lit staff | upright | soot robes, green light |
| Porca (`air`) | a flying war-sow with a rider on her back (the lore's, NAMES.md) | XL | rockets slung under her belly | flying | hide, bronze, green at the rocket tails |
| Sabotusk (`sapper`) | squat, running | 0.85 | a green-lit charge strapped to the back | sprinting, head down | soot, green |
| Recon Bladder (`scout`) | a balloon | L | a hide bladder with a basket | aloft | hide |
| Prophet Ruk (`oldtusk`) | an old warrior | 1.4× a Conscript | a prophet's mantle, a tall crystal staff, a drum | upright, still | grey hair, soot, green |
| Mammoth Tusker (`tusker`) | a war mammoth | ultimate | four tusks, a howdah | lumbering | wool, bronze |

**The outline pass** (2026-12-04, "go bolder"; signed off by the Gnash owner the same day, with the Hogvester, the Yak and the Flame Tankard added). Each role must read in **flat black at 4×**, in idle, walk and attack, facing S, SE and E. Same roster, stats and mechanics. Heights that move are a sim change: `stature.ts` regenerated in the same commit, `npm test` and determinism, balance-tools told at landing.

| Unit | The one shape in flat black | Idle / walk / attack |
|---|---|---|
| Drudge | **a sack with legs:** squat and hornless, bent double under a **dark**, lumpy seed sack wider than his back, **slung behind one shoulder** and rising behind the head, never centred over it, so his bare, banded head and tusks show in front; green-lit Bitterium seed at the sack's mouth; a mallet in hand | trudging; working, the mallet down to the ground |
| Conscript | **a low wedge behind a disc:** the round shield held forward is the dominant shape, its face dark sooty bronze or hide with a big bright bronze boss (at least 2×2 at 1×, the brightest bronze with a hot glint, so it reads as a lit boss, not a dark block), its rim a 1 px line of team colour broken by rivets (a team-coloured face read as the Empire's "blue oval shield"); **team colour: a dyed war kilt below the shield and the cape behind; never a band on the helm; no chest tabard** (with the kilt it made a surcoat panel; without it he measures 12.5% team share) (a band round the helm is a level line across the head, the brim again). The kilt runs belt to knees in hanging strips, not one panel (a panel under a chest reads as the Empire's surcoat), showing under and beside the shield in S, SE and E, a mid-value mass that lowers his weight; it carries the 10% team share with no exemption: if short, fewer and wider tongues of dyed hide, or longer ones, never closed into a panel; a domed bronze bowl helm with a bristle crest; **ram's-sweep horns** of pale bone from the temples, curling forward and down to a hook at jaw height beside the tusks, **their tips free** so they break the flat-black outline as two points, never closed rings level with the dome (those read as goggles, and horns wider than the helm at head height read as a brim). No pelt: the horns, the boss and the tusks are his only pale or lit marks. Legs wide, head ahead of the shoulders. (gnash2, 2026-12-07: the Gnash read as the Company fell 29 → 7 in 300, and no note named a hat) | shield forward in every pose |
| Rocket Shoulder | **a kneeling lump under a long tube:** a **fat** bronze tube, longer than he is tall, level on the shoulder, pointing forward, lit green at the breech (never a slim slanted barrel: that is a Company gun); small ram-swept hooks on the cap | walking, the tube on the shoulder; firing, kneeling, a backblast plume behind. The kneel is a pose inside the 2 s cooldown, not a setup the rules have |
| Tusk Rider, Stealth Boar | **a long, low boar with a rider leaning into a couched glaive:** the boar's back at least 1.5× as long as the rider is tall; big pale bone tusks forward and up past the snout and a pale bristle ridge along the spine, the edges that survive the night grade; the glaive level over the boar's head like a lance, never upright (the Gnash owner, 2026-12-04, after the rider read as melee at 3× at night, 7 → 3 of 12) | charging, the glaive driven forward |
| Hogtillery | **beast, then barrel:** a bigger, slower boar towing a two-wheeled carriage behind it, a long barrel rising 32–42° forward over the boar from the carriage; about 1.6× as long as tall (the user approved the tow, 2026-12-04). The barrel points the way the shot goes: a unit faces what it shoots. The rising diagonal, a spike above the boar even from behind, is what parts it from the Flame Tankard (rolecheck 0.37 on 0811e86f). The old 2.5× was for a level gun; a forward barrel ending at the snout can't reach it (the Gnash owner, 2026-12-04) | plodding; firing, the boar stands, the trail drops and the barrel kicks. Poses only, inside the cooldown: the Gnash siege has no unlimber, so nothing may suggest a deploy |
| Blackened Hand | **the one tall Gnash in the line, a robe to the ground:** a crystal-lit staff above the head and a black hand raised | gliding; casting, both arms up |
| Hogvester | **a boar dragging a low sledge:** no wheels, a heap of green crystal no higher than the boar's back, the whole shape flat and low. The Hogtillery's two wheels and rising barrel are what part the two | plodding; at the field, the sledge filling |
| Mobile Construction Yak | **a yak under a folded yurt:** a tall domed load on a shaggy beast | plodding; deploying, the yurt unfolds |
| Flame Tankard (new, approved 2026-12-04) | **crew, then barrel:** a squat bronze tankard on two wheels, pushed from behind by two Conscripts (their ram's-sweep horns and bowl helms), the nozzle forward with green fire at its lip. No boar: a third beast pulling a load would undo the Hogvester and Hogtillery split (the Gnash owner) | pushed at a walk; firing, a short gout of green fire from the nozzle |
| Sabotusk | **a sprinter bent double:** head down, a charge strapped high on the back | sprinting always |
| Prophet Ruk | **1.4× a Conscript,** a prophet's mantle, the tall crystal staff, a drum at her hip, the gold ground ring | still; the drum beaten |

**Clashes inside:**
- **The head rule** (the Gnash owner, 2026-12-04, after the Gnash outline read pulled the Drudge, the Conscript and the Rocket Shoulder toward the Company): no pale level line across the top of a Gnash head (the Company's brim), and nothing above the crown (the Warden's antlers). Horns sweep forward and down; loads hang behind a shoulder.
- Drudge and Conscript are one squat man today. The Drudge loses the horns and gains the sack; the Conscript keeps horns and shield.
- Tusk Rider and Hogtillery are one boar today (the rolecheck's cavalry ~ siege blurs at 0.45–0.51). The Hogtillery's boar is a size up and **tows** its gun, so the shape is beast-then-barrel, long, where the Rider is a beast with a man upright on it.
- Blackened Hand and Prophet Ruk: Ruk is 1.4× and carries the drum.

**Clashes across:** the Hogvester and Ribald Gun are not near each other; the Gnash already read best after the Council. Keep the squat line under the Empire's and the Company's in height, so the three human-ish peoples part by stance alone.

**Fixes:** all prop, pose and size. No concept change.

---

## The Night Elms (`wild`)

**Identity:** pale and slender, leaf hoods, bark and moss with silver moonlight; the wood walks.

| Unit | Body and proportions | Size tier | Signature | Pose or gait | Palette family |
|---|---|---|---|---|---|
| Whisp (`worker`) | a light mote | S | a trail; it floats; hauling, its gold load and a laden, lower drift are the worker cue; never a tool, and no load at idle. The read judges it on its hauling frames | drifting | moonlight (no body) |
| Druid of the Clause (`melee`) | a broad-shouldered druid, upright, in a bearskin cloak (the repaint in 8a05b52d) | 1.15 | a bear's head as a hood; **two bear-claw gauntlets**, three hooked talons spread on each (a fan, not a block); at idle one raised above the shoulder line, talons up, the other low and forward. The talons stay under the top of the head: points above it read as antlers or horns | upright, leaning 10° at most, a claw up (never prowling: that is the Bear's and the cat's gait); attacking, an overhead rake | bearskin brown, moss |
| Bear of the Clause (`bear`) | a bear | M+ | a leaf mantle over the hump | four-legged | brown |
| Sentinel (`ranged`) | slender, long-legged, shoulders 0.75 wide, a **pointed** leaf hood (the antler crown is the Warden's) | 1.15 | a **crescent** bow, a pale string, a quiver on the back | leaning into the draw | ash-pale cloak, bark leather |
| Hauntress (`cavalry`) | a pale striped great-cat and a low rider | L | the three-bladed glaive raised | a long prowl | pale ash fur, dark stripes |
| Mountain Gaunt (`siege`) | a giant **in a man's shape** (a head, two arms) with bark-and-moss hide, not grey stone; no roots or leaf crown, which are the uprooted ancients' | XL | a **mossy boulder carried on the lead shoulder**, hurled two-handed overhead; moss on the shoulders. Never a club, and no sling: he is siege at range 7, and a club read as melee or cavalry (siege 0/22 in the elms outline read; the Night Elms owner, 2026-12-04) | lumbering; firing, the boulder up over the head in both hands | bark brown, moss green |
| Druid of the Talion (`caster`) | slender, in an **owl-feather mantle** over a **bell robe to the ground**, no legs showing (the caster cue: exempt from the body rule's 55% leg share, which applies above the robe only; the Defroster's robe floats over a gap) | 1.15, staff 1.4 | a feathered cowl like a beak, wings of cloak spread when casting | upright, arms out | barred feather grey-brown |
| Hippogriff (`air`) | a winged beast | L | pale wings | flying | ash, white |
| Night Owl (`scout`) | an owl | M | round face, wide eyes | gliding | barred brown |
| Green Warden (`warden`) | a tall druid | 1.4× a Sentinel | a **crown of living antlers in leaf**, a staff with a lantern | still, staff planted | bark, leaf, lantern light |
| Priestess of the Gloam (`priestess`) | a **white, unstriped** great-cat, larger, and an upright rider | 1.4× the Hauntress | a moon disc behind her head; a bow drawn | rider upright, not low | white, silver |
| Uprooted ancients | the building on root legs | XL | each its own crown | slow | bark, night leaf |

**Owner's limits** (the Night Elms session, 2026-12-03; the outline round, 2026-12-04: the Hauntress, Priestess, Warden, Night Owl and Hippogriff change only if rolecheck names one in a worst pair, and then the owner rules before any drawing): the Clause and the Bear must stay easy to tell apart; no new tells of rank or state (nothing for the Glade Stalker or Wild Hunter upgrades, no shifted-claw hints); the antler crown is the Warden's alone (only the Night Elms field him).

**Clashes inside:**
- Hauntress and Priestess are one cat today. The Priestess's cat is white and unstriped and 1.4×, and she sits **upright** with a bow under a moon disc, where the Hauntress lies low with a glaive.
- Sentinel, Druid of the Talion and Warden are three tall dark hooded figures today. The Sentinel is side-on at the draw; the Talion wears feathers and spreads them; the Warden is 1.4× under an antler crown.

**Clashes across — the Rimeswarm** (the worst one): both armies are graphite with violet points, and both put tall robed figures among beasts.
- The Elms leave graphite: **bark, moss and pale ash bodies**, the lightest army on the field after the Council. The Mountain Gaunt, the Sentinel's cloak, the Talion and the Warden move first. Shademeld is a view treatment, so lighter bodies cost the rules nothing; the Shademeld-at-night capture is redone after the pass, and a melded figure must still read as hidden to its owner without the pale ash glowing.
- Moonlight is **silver on an edge** (a blade, a string, an antler tip), lavender only in the deepest step; the Rimeswarm's violet comes **out of a mouth**, deep and saturated.
- The Elms stand **up and lean forward**; the Rimeswarm crouches **low and wide**.
- **Against the Empire:** the Sentinel's bow is a crescent, the Longbowman's a straight stave.

**People mark:** a silver crescent, horns up, on the brow of each hood and cowl; on the Mountain Gaunt's lead shoulder, as a clasp on the Bear's and the Warden's mantles, on the Hauntress's cat only; none on the Whisp. It is drawn in the cool moonlight ramp under the Empire's white, outlined dark on a dark brow band, never glowing while hidden, never the loudest thing on a unit (the Night Elms owner, landed bc99dc71). In the first read the readers didn't see it, so the people read rests on rule 3's warm, broken pale until the outline pass.

**Fixes:** prop, pose, palette and size. No concept change: the owl mantle and the bark giant are both inside the doc's
"feathers and a staff" and "walkers that look like their building".

---

## The Supreme Council (`well`)

**Identity:** square stone blocks on bronze legs, no heads, a sea-green slot. Its people reads (89% at 3×); its roles
don't (14% at 4×, 24% at 3×). Every role is the same block with a different arm, so its siege was called "ranged" 22
times in 24. The role pass below comes after the Night Elms'.

| Unit | Body and proportions | Size tier | Signature | Pose or gait | Palette family |
|---|---|---|---|---|---|
| Ingeneer (`worker`) | a small man, the Council's only flesh | 0.8 | the stone tool block **carried on his back**, a **glowing lens** over one eye, a leather apron; nothing in his hands that could be a weapon | bent under the block | leather, limestone |
| Mech Mason (`melee`) | an upright block on short, wide-set legs | 1.0 × 1.3 | a bronze maul held **forward** across the front of the block (the melee rule) | square, stomping, leaning in | limestone, verdigris |
| Lobber (`ranged`) | squat, wider than tall | 0.9 × 1.4 | a **short, fat mortar** on its back, mouth tilted steeply up and showing | squat | limestone, bronze |
| Mangoose (`cavalry`) | the block turned **lengthwise**: long, low and level on two long reverse-jointed legs | 1.2 tall, 1.6 long | the crank-fed bolt-thrower along the body, pointing forward, **inside the block's length**: nothing past its front, no muzzle, so it never reads as a second long gun beside the Parcival's. The block's top is square in every facing (2026-12-04, the outline sheets) | mid-stride, a long-legged run | verdigris legs |
| Parcival (`siege`) | a **low, wide** wrought braced on four short legs, wider than tall | 1.2 tall, 1.8 wide | a ley cannon **longer than its body**, level, on the centre of its back, pointing out; head-on (S) its square muzzle sits on the hull, wider than tall, hard-cornered and with no neck (a square on a neck reads as a head, and the wrought have none), so the gun shows when it faces you | braced, spread | plated limestone |
| Parishield (`caster`) | a wrought whose legs are hidden by hanging plates to the ground | 1.1, ring top 1.6: the tallest Council unit on foot | the bronze ring standing **above** the block, lit with ley light from the Undrunk at its heart | upright, gliding | bronze, ley light |
| Fat Golem (`golem`) | a blocky giant | XL | the cistern chest, a hatch | slow | limestone |
| Torcher (`air`) | a kite | L | a lamp slung under it | flying | bronze ribs |
| Humming Kite (`scout`) | a small kite | M | one big lens | hovering | bronze |
| Fire Beadle (`sapper`) | a low beetle | S | the cistern on its back, glowing seams | scuttling | bronze |
| Ashlar (`councillor`) | the command suit | 1.4× the Mason | an open cockpit, the lance | heavy walk | limestone, bronze, ley core |
| Galvanic Colossus | the experimental | ultimate | tractor claws | towering | verdigris |

**Clashes inside:** every role is the same upright block today. The Parcival reads as the Lobber, both carrying a gun. The split is in the table: the Parcival goes low and wide with a long, level cannon, and the Lobber squat with a short mortar pointing up.

**Clashes across:** the Ingeneer is a small man at the Empire's and the Company's scale. The lens and the tool block keep him
the Council's; he is never the only Council unit on screen for long.

**Fixes:** prop and size only, the first time round.

### The palette against the Gnash (2026-12-04, the coordinator's split; ruled by the Council's owner)

Both peoples showed bronze and green light, and readers took the Council for the Gnash. The hues were already apart: the Gnash's Bitterium is a yellow-green (`BITTER`, about 95–105°) and the Council's ley light a sea-green (`LEY`, about 150–156°). What matched was the warm metal and a glow at a distance. So the split is in the metal, and in the light's shape and amount:

- **The metal is verdigris.** Legs, bands, plates, domes and arms are `VERD`: blue-green patina (about 165–175°), under 30% saturation, at least as light as today's `VERD` step for step. Weathered copper-green, never slate: the darkest thing on the field is the Rimeswarm's. Warm `BRONZE` is worn trim only (rivets, edges, joints, rings, a maul's head), at most about a fifth of the metal on any unit or building. Warm bronze in mass is the Gnash's.
- **The light is a line.** This is resting light on bodies and buildings; shots and beams are not bound by it. Ley light shows as a slot, a straight seam or a straight duct, never a lamp, a round pool, a disc or a glow at a door, which are the Gnash's. A unit's lit pixels stay a small share of it (about 1% at least, so every unit shows its slot at idle, and 6% at most by day) and are never its biggest light mass; the near-white step (`LEY[4]`) is only the slot's centre.
- **The hue may go a little cooler, not blue.** `LEY` may move to about 160°, no further. The team swap (`toTeamHue` in `src/pixel/mw.ts`) repaints any pixel of 30% saturation or more between 165° and 245° as the side's colour on sides 2–7, so a bluer ley light would become team paint. It must also stay clear of the Night Elms' grey-blue moonlight (`MOON`) and of side 0's steel blue. Run teamcheck and `--cb` on every side after any change to `LEY`.
- **The Gnash keep** warm tarnished bronze in mass, the yellow-green Bitterium, and round resting light: lamps, lit doors, tube breeches, seed glow (the Gnash owner confirms). Their attacks may be straight (the Obelisk's beam, the Tankard's cone of fire); there the hue alone parts them, yellow-green against sea-green.
- **It is a colour change,** so the Council's owner signs it off on the colour rows by day and at night, not on the flat black. It goes in the Council outline pass, before its read, and that read counts the Council ↔ Gnash confusions.

### At night (2026-12-07, after council1 held: people at 4× by night fell 74 → 40%)

Everything else in council1 rose: role at 4×, people at 3×, the siege, and the Gnash confusion fell from 68 to 19. At night at 4× the wrought became "a machine": "glowing ring on pedestal machine", "blue machine with horn prongs", "ring with yellow eyes, tubes"; the Ingeneer "small red-capped man by machine", called the Gnash 4 times in 5. On main the night read rode on sea-green glow points and a pale block; the branch thinned the light into lines that the night grade swallows, and team blue and dark metal covered the stone. The fix restores those two cues without undoing the split from the Gnash:

- **The slot is the night beacon.** Every wrought has one slot on the front face of its block, centred, horizontal, at least 2 rows tall and 5 px wide at 1×, `LEY[3]` with a `LEY[4]` core, glowing after dusk (`lighting.ts`). It is the brightest thing on the unit at night. By night the lit share may run 2–5% (the 6% cap stands); it is still a straight slot, never round. Ashlar's core is this slot, larger.
  - The 2% is not a floor. The slot must show in S and SE. In profile (E) an arm or prop may cover it, as on main: the Mason's maul, the Parishield's arm. A large body such as the Colossus may fall under 2%.
  - The air craft are wrought too. The Torcher carries its slot on the front of its hanging pod, 2 rows tall and as wide as the pod's front allows, at least 3.
- **Nothing else lights the rig.** No lit ring, lamp, eye or tube: the Parishield's ring is verdigris metal, not light. Any second light is dimmer than the slot and a straight line.
- **The stone shows.** The pale limestone face is the largest single area of every block, uncovered: the Council's value at night, as the white surcoat is the Empire's. Measured council2 (2026-12-07):
  - *Largest single area* means contiguous. On the block, no one patch of team colour, verdigris or dark metal is bigger than its largest patch of stone. Props off the block aren't counted: the Parishield's ring, the Parcival's cannon, legs.
  - Exceptions, accepted at council2 (2026-12-07, landed by eye as better than main at night):
    - Ashlar and the Golem wear their plates on the pauldrons, because the core and the cistern fill their chests.
    - In profile (SE, E) the Parishield's hem plate outweighs the bell's stone (46 against 63, 34 against 56). The next Council pass moves the plate up onto the bell.
  - Stone is at least 15% of the figure in every facing at idle, on the line wrought: Mason, Lobber, Mangoose, Parcival, Parishield and Golem.
  - Exempt from the 15%, but the patch rule still holds on any block front they have:
    - the Colossus, a verdigris hull as on main, read by its size;
    - the Torcher and the Kite, craft rather than blocks;
    - the Ingeneer, a man;
    - Ashlar, the hero, read by her ring.
- **Team colour is the square enamel plate only,** never panels wrapped round the block ("blue machine"). The size of the plate was the fault in council2, not its share:
  - It is square: no wider than 1.5× its height, and no wider than half the block's front face.
  - It sits below the slot, with stone showing above it and on both sides.
  - On ground wrought it runs 8–12.5% of the figure in every facing. The Council's teamcheck floor is 8%, a named exemption like the Empire bowmen's 6.5%: a plate of that shape can't reach 10% without becoming a panel. `--cb` must still pass.
  - The Ingeneer's team colour is his apron badge plus the plate on his tool block, inside the same 8–12.5%. Shrink the tool block's plate first.
  - Two exceptions:
    - The air craft, up to 25%. A dyed sail is a craft's team mark over any ground, and it isn't a block.
    - The Beadle, up to 16%. At its size the plate is already the smallest that reads at 1×.
    - The Parcival, down to 6% (2026-12-08, the generated art): its low front is small, and an 8% plate would leave less stone than plate. The stone wins.
  - At night team colour may be the most saturated thing on a unit, but the slot stays the brightest.
  - **The plate is enamel, not a swatch** (2026-12-08, c2012a8a, b419975d). Its bronze rim and its enamel are lit along the top and left. A plate 5 px or more inside carries the Council's lozenge: an outline struck one team step down (`TEAM[1]`) round a boss in the light team step. The boss is enamel, not ley light, so the slot stays the one light. Smaller plates stay plain under the bevel. Every tone is a TEAM step, and none is ley light or stone. The broad plates keep their light edges only: a dark right edge and foot fell too near some sides' colours at night (teamcheck).
- **No man, no face.** The wrought are headless blocks; a pale face or hat would break the people mark, not mend it. The one man is the Ingeneer: his team colour is a square enamel badge on the apron, never his cap (a dyed cap is the Company's, a red cap by a machine read as the Gnash), and his lens glows sea-green as his slot.
- **The re-read** is judged against main at night at 4× first, and must still clear the full gate (day and night, 3× and 4×).

### The outline pass (the role pass, after the Night Elms)

The coordinator's plan item, and since the user's "go bolder" (2026-12-04) the Council's outline pass: the same blocky body, but each role its own silhouette in **flat black at 4×**, with the people read intact. The table above is the target, one shape each in flat black: the Ingeneer **bent under a block**, the Mason **a block behind a maul**, the Lobber **a squat block under a short mortar pointing up**, the Mangoose **a long block level on two long legs**, the Parcival **low and wide under a long level cannon**, the Parishield **a plated bell under a ring**. These are the limits:

- **What every wrought keeps:**
  - a square limestone block with straight edges, symmetrical about its centre line;
  - no head, the sea-green slot facing the viewer, bronze legs;
  - limestone, bronze and verdigris, the verdigris blue-green and under 30% saturation, at today's value.
- **Where a role may change the body:** only by how the block stands and what it carries:
  - upright (Mason, Parishield), squat (Lobber), lengthwise (Mangoose) or low and wide (Parcival);
  - how many legs show and how long they are;
  - its one role prop.
  
  The prop may break the symmetry; the block may not.
- **No curve outlines.** The only round shapes are the Parishield's ring and the Lobber's mortar mouth. The Elms ↔ Council split depends on the Council staying square, so a pass that softens an edge undoes the Elms' fix.
- **No borrowed props.** There is no bow, staff, pavise or shield boss, and no ring except the Parishield's. The hero's gold ground ring is everyone's and doesn't count.
- **Telling the two guns apart:**
  - The Lobber's mortar is short, fat and pointing up.
  - The Parcival's cannon is long, level and pointing out.
  
  Neither carries its gun on an arm, because an arm gun is what read as ranged.
- **The people read is a gate.** The pass lands only if the Council still reads ≥85% as itself.
  - The Council is the protocol's anchor, so during its own pass the anchor is its before crops in the same mixed folder.
  - Once the pass has landed, its after crops become the anchor, but only if they read ≥85%.
- **Heights are a sim change.** The Parcival comes down from the tallest wrought to a low one, and the Parishield goes up to the tallest. Both move `stature.ts`. They land with `npm test`, `tools/determinism.mjs` and a note to balance-tools.
- **Afterwards, re-read the Elms ↔ Council row.** The Elms' fix was judged against today's Council.

---

## The Rimeswarm (`rime`)

**Identity:** the darkest thing on the field, low and many-legged, spined, violet light out of a mouth.

| Unit | Body and proportions | Size tier | Signature | Pose or gait | Palette family |
|---|---|---|---|---|---|
| Drain (`worker`) | a hunched four-legged carapace | S+ | two ice sickles raised, a lump of frost ore on its back | scuttling | graphite hide, ice |
| Rimeling (`melee`, pair) | low, clawed | S, always two | twin claws forward | darting, in pairs | graphite |
| Hydrolisk (`ranged`) | an upright serpent | M | a graphite frost hood between bone struts, the side a crest up its middle and down the back | reared | graphite, bone |
| Lurcher (`cavalry`) | long, low, spined | L | a row of spines; burrowed, a mound | slithering | graphite, ice spines |
| Cold Maw (`siege`) | **a jaw that crawls**: mouth first | XL | the open maw at the front, the violet throat | dragging itself | graphite, violet throat |
| Defroster (`caster`) | robed and hooded, **floating, no feet** | 1.1, halo 1.35 | a hollow hood and an ice halo | hovering, sleeves hanging | graphite robe with a bone-white edge, violet hollow (a bone-white robe is Hild's mark) |
| Glacialisk (`wearer`) | a hulk with high shoulders | XL, tall | plated ice tusks | lumbering | graphite, ice plate |
| Mutelisk (`air`) | a winged eel | L | the long tail | flying | graphite, team webbing |
| Brineling (`sapper`) | a round brine-ball | S | the glowing belly | rolling | violet glow |
| Overlorn (`scout`) | a floating sac | L | tendrils hanging, a gap under it | floating | graphite |
| Hild (`hild`) | a tall queen | 1.4× the Defroster | an icicle crown | gliding | bone-white, ice |
| The Overmaw's Hand (`hand`) | a pale hand | ultimate | on its fingertips | walking on fingers | bone |

**The outline pass** (2026-12-04, "go bolder"). Each role must read in **flat black at 4×**, in idle, walk and attack, facing S, SE and E. Same roster, stats and mechanics. Heights that move are a sim change: `stature.ts` regenerated in the same commit, `npm test` and determinism, balance-tools told at landing. The violet mouth is gone in flat black, so the shape carries all of it:

| Unit | The one shape in flat black | Idle / walk / attack |
|---|---|---|
| Drain | **a hump with two hooks up:** a four-legged carapace, a lump of ore on its back higher than its head, two sickles raised in front | scuttling; mining, the sickles hacking down |
| Rimeling | **two small low wedges,** claws forward. Always two | darting; striking, a leap |
| Hydrolisk | **a reared serpent under a spread hood:** the hood wider than its body at the top, the horizontal span of the ranged rule | spitting, the head thrust forward from under the hood |
| Lurcher | **long, low and level, spines along the back,** many legs in stride; burrowed, a mound | slithering; striking, the spines up |
| Cold Maw | **a jaw that crawls:** wider than tall, the open jaw at the front gaping up and out, the body dragged behind | the throw, the jaw snapping up |
| Defroster | **a hood floating over a gap:** a robe with no feet and a clear gap of ground under its hem, a halo above the hood. The tallest swarm unit on the ground. The gap is what parts it from the Night Elms' Talion, whose bell robe touches the ground | hovering, sleeves hanging; casting, the sleeves up |
| Glacialisk | **shoulders high over a low head,** tusks forward and up, a hulk on four thick legs | lumbering; striking, the tusks swept up |
| Brineling | **a ball,** round, rolling | rolling; bursting |
| Overlorn | **a sac with tendrils over a gap of ground** | floating |
| Hild | **1.4× the Defroster,** gliding, an icicle crown (straight spikes, never branched: branched is the Warden's antlers), the gold ground ring | gliding; the cast, the arms up |

**Clashes inside:**
- Drain, Rimeling and Lurcher are all low dark legged shapes. The Drain carries ore and holds its sickles up; the Rimelings come in twos and small; the Lurcher is long.
- Cold Maw, Glacialisk and Overlorn are three domed backs today. The Cold Maw is all jaw at the front; the Glacialisk stands tall at the shoulder with tusks; the Overlorn floats with a gap of ground under it.
- Defroster and Hild: Hild 1.4× under a crown.

**Clashes across:** the Night Elms (above). The Rimeswarm keeps the dark: it is the one army that is darkest, lowest and lit
from inside.

**Fixes:** pose and size; no concept change.

**Team colour: a dorsal stripe on the chitin** (2026-12-07, the team-colour diet, 38a28784). The body is never team-coloured: a whole blue carapace made the swarm one blue mass at night. Each unit's side is a stripe along the spine, the spine crests and the top of the back in profile, and a narrow band up the middle of the back head-on, at 10–14% team share. Claws, mouths, legs, wings and glows carry none: the Cold Maw's violet throat, and the Defroster's cold halo, stay their own.
- The Overlorn takes it on its mantle rim; the Mutelisk on its back between the wing roots; the Hydrolisk on the ridge behind its hood (the hood is sinew).
- The Hand: the top rim of its cuff and its crest, never the cuff body.
- **Hild is the one exception:** her shard-wing webbing carries the colour too, so the champion reads as her side's from across the field. Her chest is bone, never a panel.

**The creep is frozen ground, not a tint** (2026-12-08, r13-creep, f8d06e7e). Cold, low-saturation blue-grey ice plates with open cracks between them, dark veins under the ice, and violet only in the breathing pores. Hoar frost is sparse, and never as pale as the drones' ice. It carries no team colour. Its mean sits above the chitin, so the swarm stays the darkest thing on it, by day and under the night grade. On the Winterfold it stays far darker than snow, with a dark-lipped rim, so it never reads as a frozen pond. Less lavender on the ground also helps against the Elms: the Rimeswarm's violet comes out of a mouth or a pore, never off the ground. Its outline is lobed, not a disc (2026-12-08, `RIME.lobe` in Rime.ts): the sim spreads it in lobes up to about 3 tiles past its plain disc, never short of it, and the overlay bites a rotten margin into that.

---

## Across peoples

| Pair | Today | The split |
|---|---|---|
| **Empire ↔ Company** (coin1, 2026-12-07: the Company called the Empire 85–96 times in 150 at 4×) | one doll at 2.875 in two palettes | One tall man, vertical, a light body under a dark head, against a knot of short, broad men, diagonal, a dark body under a wide light brim (rule 1, the identity lines; the Company's people pass against the Empire). |
| Empire Archer / Crossbowman ↔ Company Arbalest Team | two crossbowmen, both with a pavise | The pavise is the Company's: a team of three behind a standing board. The Empire's Crossbowman is one man, levelled, no board. |
| Empire Powder Sapper ↔ Company Petardier | one man with a keg against one man with a bell | The Empire's pushes a keg on a barrow; the Company's are two men carrying the bell. |
| Empire Scout Cavalry ↔ Company Outriders | a man on a brown horse, both | A barded warhorse with an upright lance against two shaggy ponies with bows drawn sideways. |
| Isolde ↔ Nell ↔ the cavalry | mounted heroes read as cavalry | Isolde 1.4× on a white charger, plume and cape; Nell on a mule (**concept**) under a coin standard. |
| **Empire ↔ Night Elms** (found 2026-12-04, the elms1 read: pale tan Elms called the Empire 14–45 times per zoom; the Talion read as "helmed figure, team square chest") | two pale armies | The white stays the Empire's: one clean surcoat panel with the cross, upright, a dark head. The Elms keep pale bark one step under it, always broken, with no chest panel, and carry their own mark in silver moonlight or living green (rule 3). |
| Empire Longbowman ↔ Elms Sentinel | two tall archers with big bows | A straight stave and a brimmed hat against a crescent bow and a leaf hood, leaning. |
| **Night Elms ↔ Rimeswarm** | graphite bodies, violet points, robed figures | Light against dark: bark, moss, ash and silver against graphite and violet-from-a-mouth; tall and leaning against low and wide. |
| **Night Elms ↔ Council** (found 2026-12-04, after palette A: the Elms called the Council 20 times in 82) | pale ash and moss read as limestone and verdigris | The fix is the Elms': a broken, living edge on every figure (leaf, feather, fur), moss and leaf warm and yellow-green, only living props. The Council stays as it is: square, symmetrical, headless, its verdigris blue-green and under 30% saturation. |
| **Gnash ↔ Company** (found 2026-12-04, the Gnash outline read: the Gnash's people at 4× fell 83 → 63%; the Drudge was called the Company 14 times in 21, the Conscript the Gnash 3 in 21, "flat-brimmed hats") | two crowds of short men | **The flat line across the head is the Company's brim.** No Gnash head makes a level line across it at 4×: not horns out to the sides, not a pale load centred over the head. The Gnash owner's ruling: horns in a ram's sweep forward and down to a hook beside the tusks (swept back like a bull's still makes a near-level line in profile), loads slung behind a shoulder, the Rocket Shoulder's tube fat; the Gnash table carries it. Across the two outline passes, rolecheck pairs between them (2026-12-07: Tusk Rider ~ Arbalest 0.22, ~ Outrider 0.26, ~ Ribald 0.298; Ruk ~ Arbalest 0.26) must clear 0.30 on whichever branch lands second. |
| **Council ↔ Gnash** (found 2026-12-04: readers called the Council "Gnash" 22 times in 84 against the Empire and 16 in 72 against the Company, in empire9's B slot) | both bronze, both green-lit | **The Gnash keep warm bronze and the green; the Council go to verdigris and a line of light.** See the Council's palette rule. |
| Every people's caster ↔ its melee | same man, a different stick | The caster rule: tallest on foot, staff above the head with a lit top, robes to the ground, a hand up. |
| Every people's worker ↔ its melee | same man, a different stick | The worker rule: a step smaller, bent, a load, no weapon. |

## Buildings: what each must show at 1× (2026-12-07)

**Why.** The first building read (bld0) put people at 88–89% and role at 51–56% at 4×:
- **By role:** range 4%, stable 17%, barracks, research and hall 50–58%; tower and supply are already at 90%.
- **By people:** Elms 27%, Rime 35%, Gnash 47%, Council 59%, Company 62%, Empire 71%.

The Company is the reference, because each of its buildings shows what it makes: horses on the Remount Lines, scales and coin at the Tallyhouse, a dummy and a weapon rack at the Muster Post. Elsewhere one body repeats:
- the Empire's slate gable six times;
- the Elms' round dark canopy five times;
- the Rimeswarm's lilac mouth on both the Maws and the Maw Pit.

Owners draw from the tables below and land by eye under the user's rule: better than main.

**Across every people:**
- **One loud prop per role,** in the silhouette in flat black at 1×. It sits outside the body or breaks its roofline, and is about a quarter of the building's width or more. Detail inside a roof or a wall doesn't count.
- **The prop says what the building makes or keeps:**
  - range: a target and the people's ranged weapon racked;
  - stable: the mount, or its head;
  - siege: the engine half-built, or its biggest part (a wheel, an arm, a jaw);
  - smith: the forge, an anvil and smoke;
  - caster: the people's magic as the building's one light;
  - aviary: a high perch with the flyer on it;
  - supply: nothing taller than its roof;
  - gather: the haul (cart, bucket, sack) at the works.
- **The hall is the biggest thing in the base, and no other building wears its mark:**
  - at least 1.3× the barracks' drawn height and wider;
  - it carries the people's seat mark, and no other building copies it;
  - the barracks is lower and wider, with the weapon prop out front.
- **The tower is the tallest, thinnest thing,** and nothing else is that narrow. The supply building is the smallest.
- **The Empire's four Ages and the Gnash's and Elms' tiers** change materials, never the prop: each role's prop reads the same in every Age.
- **For the read's classes:** the `range` class lumps the caster house (`arcane`) and the Empire's Castle in with the archery range. Readers called the caster houses "special" (range → special 16 at 4×), so part of the range 4% is the class, not the art. Score the caster house as its own class before reading the art.

### The Night Elms (27%)

**The rule.** The round dark canopy is the seat's alone. A small canopy is allowed on the Entangled Vein, at no more than half the hall's width. Every ancient gets its own crown in silhouette, as the faction doc already says ("each its own crown").

| Building | Today | What it must show at 1× |
|---|---|---|
| Tree of Strife / Aches / Grudges (hall) | the round canopy; the tiers add hanging moths and stars | Keep it, as the one full canopy. It is the tallest and widest in the base, on a root throne with a door. |
| Ancient of Woes (barracks) | a ring of pale thorn-tusks over a root arch | Keep. Low and wide, and no canopy. |
| Bowyer's Glade (range) | a dark cone with a small bow on top | **A pale archery butt** (a ringed straw disc on legs, 5 px or more across, beside the cone), and **a tall crescent bow** standing against it, the bow's tips above the cone's top. |
| Ancient of Lure (caster) | the canopy over drooping strands, with a lantern on a crook | No canopy. A willow: strands from a bare crown to the ground. Its one light is the pale lantern on the crook, held out past the body. |
| Nightsabre Den (stable) | a pale mound with a dark mouth; reads as a burrow or supply | **The great cat's head** over the mouth: pale, ears up, 6 px or more, in profile against the dark. Claw rakes beside the door. |
| Ancient of Wynd (aviary) | canopy masses up a trunk, owls in them | No canopy. Bare forks spread wide like a T, with a **flat nest platform** on top and the owl or hippogriff perched on it, above everything but the tower. |
| Ancient Prosecutor (tower) | a canopy on a trunk; reads as one more tree | The narrowest ancient: a trunk with **one branch-arm raised holding a mossy boulder** over the crown (the Gaunt's throw), and no canopy. |
| Haunter's Hall (smith) | a hollow stump with a blue door | **Pale moon-glaives** (the Hauntress's blade) crossed on the stump's face, 6 px or more each, and a whetstone wheel beside it. |
| Altar of Elderly (chapel) | a pale dolmen with candles | Keep. |
| Moonwell (supply) | a pale crescent and a pool | Keep: low, under every roof. |
| Wellspring, Entangled Vein (gather) | a totem with an orb; a small tree on the mine | Keep. The Vein's canopy is no more than half the hall's width. |

### The Rimeswarm (35%)

**The rule.** The lit lilac mouth is the Maw's seat mark and stays on the Maws alone. Every other Rime building shows the part of its unit that it unlocks, big, on a low mound. The Hatchmaw, Lairmaw and Hivemaw stay the biggest.

| Building | Today | What it must show at 1× |
|---|---|---|
| Hatchmaw / Lairmaw / Hivemaw (hall) | a great lit mouth under horns | Keep. The only lit lilac mouth in the base. |
| Spawning Floe (barracks) | a lilac pool in a ribbed rim | Keep the pool, but it is flat and open to the sky, not a mouth. Show **cocoons standing in it** (two or three pale eggs). |
| Hydrolisk Den (range) | a red-rimmed egg or portal; matches nothing in the Hydrolisk | **A fan of long pale spines** (the Hydrolisk's spines) bristling upward from a low mound, five or more, red-tipped, like a full quiver. |
| Lurcher Den (stable) | a hump of raised spines (would now match the range) | **Long and low, half dug in:** a ring of thrown earth and the spines raked flat backward, a burrower going under. Nothing upright. |
| Maw Pit (siege) | two claws over a toothed mouth; reads as a hall | **The Cold Maw's jaw on its side,** grey and unlit, in a pit rim. No lilac in the mouth. |
| Defroster Mound (caster) | a cone with a halo over a lit eye | Keep: the halo is the one caster light. |
| Mute Spire (aviary) | a tall curled spire | Keep. With nothing else as tall, it reads. |
| Devolution Chamber (smith) | a ribbed dome with red claws and lilac lines | Keep the ribs. One lilac seam, not three, so it doesn't compete with the Maws. |
| Shrunken Colony (tower) | a squat spiked crown | Taller and thinner: **a stalk with a spiked head and one eye,** the narrowest thing the Rime raise. |
| Frost Pit (gather) | a striped dome on the mine | Keep. |

### The Brotherhood of the Gnash (47%)

**The rule.** No two Gnash buildings share a body: the bodies are round felt, a gabled timber hut, a pit, a pen and a tower. The hall is the only round yurt. Worst confusions: hall → barracks, and Gnash ↔ Company (a hut with a blue banner is both).

| Building | Today | What it must show at 1× |
|---|---|---|
| Construction Yurt / Raven Tower / Temple of Gnash (hall) | a gabled hut with a crane, like the barracks | **A round felt yurt** (a dome, never a gable), the biggest Gnash body, with the **crane boom** reaching out past its side. The Raven Tower and the Temple build on top of the yurt. |
| Hand of Gnash (barracks) | a hut under a giant raised fist | Keep the fist: it is the loudest prop in the game. Square hut, lower than the yurt. |
| Rocket Pit (range) | a rocket upright in a launch frame | Keep. The rocket rises above the frame. |
| Shrine of the Hand (caster) | a black slab with a green hand | Keep. The green hand is its one light. |
| Boar Pens (stable) | a gabled hut with tusks over the door | **A low pen fence out front with a boar's head at the gate** (snout and tusks, 6 px or more), the hut behind it lower. The tusks over the door aren't enough. |
| Alchemist Den (siege) | a hut with a tall still | **The still's tank and pipe,** taller than the hut and leaning. |
| Hellipad (aviary) | a flat pad with a ringed mark and a flag | Keep. |
| Bloodforge (smith) | a chimney, a wheel and a green pot | Keep. Smoke from the chimney. |
| Altar of Blood (chapel) | horns round a banner | Keep. |
| Lookout, Tusla Coil, Obelisk of Night (tower) | three towers | Keep. |
| Power Drum (supply) | two drums | Keep. |
| Bitter Blossom, Spirit Well, Refinery (gather) | a plant, a well, a tank | Keep. |
| **Against the Company** | blue banners hung on timber huts | The Gnash's team colour hangs as **hide pennants on poles,** never a rectangle on a pole over a hut. A square, gilded standard on a pole is the Company's. |

### The Supreme Council (59%)

**The rule.** The dome is the Wellhouse's seat mark. Every other Council building is square stone with flat or stepped tops, and each shows its role as **machinery outside the block.**

| Building | Today | What it must show at 1× |
|---|---|---|
| Wellhouse / Mark II / Mark III (hall) | a domed keep | Keep. The only dome. |
| Wrighting Floor (barracks) | an open gantry with a wrought being built in it | Keep: the reference for the Council. |
| Mason's Lodge (range) | a small tower with a crane; reads as a tower | **A short mortar pointing up** in front of the lodge, and **a rack of round shells** (the Lobber's), the crane dropped. |
| Undrunk Cloister (caster) | a stone front with the Parishield's ring | The ring is the Parishield's and stays the Cloister's (its caster). Its one light is the ring's slot. |
| Walker Gantry (stable) | a gantry with a walker hung in it | Keep. |
| Golem Pit (siege) | a sunken ring with a golem's head | Keep: the pit and the head. |
| Kite Loft (aviary) | a stone tower with a kite on top | Keep the kite. It is a perch, not a tower, so it should be wider and lower than the Spillgate. |
| Bronze Kiln (smith) | a bottle kiln | Keep. |
| Spillgate (tower) | a tall tower | Keep: the narrowest. |
| Cistern (supply) | a small dome over water | **A flat lid,** not a dome, and a spout. |
| Ward Generator, Conduit, Coping Wall | a globe on a frame, a pylon, a wall | Keep. |
| Mass Exactor (gather) | a pump on the mine | Keep. |

### The Company of Zeroes (62%, the reference)

| Building | Today | What it must show at 1× |
|---|---|---|
| HQ Camp / Fortified Camp / Counting House (hall) | a pavilion under the company standard | **Bigger than the Muster Post,** the standard the tallest pole in the camp. The tiers add a stockade (Fortified) and a strongroom (Counting House). |
| Muster Post (barracks) | a shed with a weapon rack and a dummy | Keep. |
| Bolt Yard (range) | a shed with bolts racked | **A pale target butt** out front, 5 px or more. |
| Tallyhouse (caster) | coin, chest and scales | Keep. |
| Remount Lines (stable) | horses at the rail | Keep: the reference stable. |
| Powder Store (siege) | a covered heap with kegs | Keep the kegs. A **bombard barrel** on chocks outside. |
| Drake Pens (aviary) | a drake on a pen | Keep. |
| Armourer's Wagon (smith) | a wagon with shields and a grindstone | Keep. |
| Watch Wagon (tower), Cook Tent (supply), Pavise (wall) | | Keep. |

### The Empire of Ages (71%)

**The rule.** The slate gable is the house. Every other Empire building keeps its Age's materials but **puts its role outside the gable,** the same prop in all four Ages.

| Building | Today | What it must show at 1× |
|---|---|---|
| Town Sentry (hall) | a keep with spired corner towers | Keep. The tallest, widest Empire body. |
| Barracks | a gable with a flag tower | **A weapon rack and a quintain** (a dummy on a pivot) in a drill yard out front. |
| Archery Range (range) | a long open shed, bales at its foot | **Two ringed butts standing out front,** white and red, 5 px or more each, facing the shed. |
| Stables | a gable with hay bales | **A horse's head over a half-door,** and a fenced paddock with a horse in it. |
| Siege Workshop | a gable with a crane and a wheel | **The trebuchet's arm half-built,** raised past the roof, and the big wheel. |
| Blacksmith | a gable with a chimney, a waterwheel and glow | Keep the chimney and glow. Add **an anvil out front**. |
| Monastery (caster) | a gable with a bell tower | **A cloister walk and a bell-cote,** low, with one warm window lit: the caster's light. |
| Chapel | a spire on a gable; matches the Monastery | **One tall spire with a gold sun disc,** no bell tower. |
| Castle (fortress) | a keep | Keep. |
| Wonder | spires round a rose window | Keep. |
| Watch / Guard / Bombard Tower | | Keep. |
| House (supply) | a gable | Keep: the plain gable is the house's alone. |
| Mining Camp, Ley Well (gather) | a winch over the vein; a well | Keep. |

## For the user (concept changes)

**Approved, 2026-12-04.** Asked whether each role should get its own outline (a mount, a vehicle, a posture) or whether to keep tuning marks and colour, the user said "Go bolder". All three below are built on branches, each signed off by its people's owner, and nothing reaches main until the coordinator has shown the user plates. New kinds of units are allowed where a homage calls for one; they are proposed to the coordinator first.

Only one change below needs a new idea rather than a new drawing of the old one:
1. **Captain Nell rides a mule** heavy with saddlebags, under a short coin standard. Her rules, name and role stay.

Two body changes are listed for visibility but stay inside their concepts:
2. **The Empire's Powder Sapper pushes his keg on a barrow.**
3. **The Gnash's Hogtillery tows its gun** behind a bigger boar instead of carrying it.

**Decided by the user, 2026-12-07: "Keep the wisp."** The Whisp stays a floating light (the Warcraft III wisp homage), and its worker read is judged on its hauling frames (the gold load and the laden drift), not on idle crops. A worker redrawn as a figure with a tool is off the table.

## What lands where

- **The art director's queue now** (the coordinator, 2026-12-04):
  1. The Empire: Isolde with the hero ring and her lined cape, then pack melee (12% today, against 75%).
  2. The Night Elms' pass.
  3. The Council's role pass (its section).
  4. The cross-people pairs above.
  5. Each people's remaining rows.
- **Silhouette sheets:** one per people, rough shapes in flat colour at 1× and 3× (the role rules and the identity line visible before any detail), for the coordinator to show the user.
- **With each drawn height change:** `stature.ts` is regenerated, and that is a sim change (the rules read it for where shots leave and land): `npm test`, `tools/determinism.mjs`, and a note to balance-tools, which is tuning under the AI freeze. A sprite redrawn within today's numbers needs none of it.
- **ART-BIBLE.md:** "Line infantry share a height" is struck, pointing here.
