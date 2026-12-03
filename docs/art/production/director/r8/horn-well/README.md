# Round 8: the Gnash and the Council, told apart from every side

The measure now judges each pair of a people's units in the facing where they're closest. The Gnash's four small
folk (the Drudge, the Blackened Hand, the Sabotusk, the Borrowed Dead) were one blob of the same size head-on and from
behind, and the Hogtillery was a Tusk Rider from behind. The Council's Parishield lost its ring in profile, and
Ashlar's suit and the Parcival were the same big bot with a gun arm head-on. Each is now fixed by outline first, then by
colour mass.

| pair | facing | sil before | sil after | what changed |
|---|---|---|---|---|
| horn sapper ~ borrowed | behind | 0.14 | 0.38 | the keg lies across the Sabotusk's belly, its ends past his hips from behind; the dead reach out wide, one hand high, head lolled, feet splayed |
| horn worker ~ borrowed | behind | 0.20 | 0.40 | the Drudge's sack humps high over his left shoulder from behind, half his head behind it; head-on it bulges out past the shoulder |
| horn cavalry ~ siege | behind | 0.22 | 0.32 | the Hogtillery carries a wicker rack of shells on either flank, under a flap of team hide: a broad, low load against the rider's tall man and glaive (one rack shows over the haunch in profile) |
| horn worker ~ sapper | behind | 0.23 | 0.32 | the sack and the keg: widest at the top, against widest at the belly |
| horn worker ~ caster | front | 0.25 | 0.32 | the Hand's robe flares to a bell at the hem; her censer hangs from a crook out past her staff |
| well melee ~ caster | side | 0.28 | 0.42 | the ward ring is turned three-quarters in profile (a hoop, not a stick), its two team mount plates on it as head-on |
| well siege ~ councillor | back | 0.26 | 0.33 | Ashlar's seat is a throne back as wide as the suit's shoulders, with a bronze finial lit with ley at each corner; the Sluice Lance is held low and out from the suit, not hanging down the arm like the Parcival's cannon |

The closest pairs left are 0.32 (Gnash worker ~ sapper) and 0.33 (Council siege ~ councillor), against 0.14 before.
`rolecheck --f horn,well`: 0 flagged (7 before). `teamcheck`: 0 flagged. Dyeing the racks and plating the turned ring
fixed two share dips (9%) that the first pass caused. The Hogtillery's racks settle a row as the boar breathes at
rest, so its idle still moves (the racks' still pixels had drawn its idle under the bar).

Kept as before: the folk in profile (the keg's end there is the same 6 px drum), every attack's beats, the boar rider,
the wrought's hum, team colour, and the stature table (`npm test -- stature` passes unchanged).

By eye, at 3× in the field (`army-*-3x.png`, from behind and side-on, by day and at night): from behind, the Gnash's
third rank was five small blue backs before; now it's two kegs and three reaching dead. The Drudges are sacks with
legs, the Hands have hooked staffs, and the Hogtillery is a third again as broad as the Tusk Rider. In the Council's ranks,
Ashlar reads as a throne with horns among the Parcivals. At night the shapes carry where the colour doesn't.

Sheets (before on the left):

- `roles-sheet.png`: `rolecheck --sheet`, both peoples' rosters idle in four facings at 3×;
- `roles-anim.png`: `rolecheck --anim`, idle, attack and death strips;
- `army-horn-3x.png`, `army-well-3x.png`: each people's mixed army at 3×, from behind and side-on, by day and at night.

Perf: the A/B was run at night with the Gnash and the Council (`perf-scene --fa horn,well`, load 51–61), with the two
builds alternating in both orders. Main averaged 45.5 fps, this branch 43.7 fps. The gap tracked the order the builds
ran in and showed up in the sim step, which this change doesn't touch. Draws were 165–190 for both.
