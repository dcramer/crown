# The Conscript's shield and kilt (r13, after gnash2)

The Gnash owner's ruling of 2026-12-07 (the Gnash table in DISTINCTNESS), on 90a09860 plus origin/main. Only the Conscript and the Tankard's crew (his drawing, no shield) change.

- **Shield:** back to the outline pass's size (profile 3 × 5.6, face-on 4.2 × 4.4; 90a09860 had 3.4 × 6 and 4.8 × 5). The face is dark sooty bronze with a 2 × 2 boss of the brightest bronze, its top-left pixel the hottest glint (HOT, shared from kit.ts with the Tankard): the brightest point on his front in S, SE and E, by day and at night. The team colour is a 1 px rim with a bronze rivet every third pixel.
- **Kilt:** tongues of the side's dye, 2 px wide with gaps, hang from the belt to the knees in every facing. The outer tongues are longest and the middle ones stop short of the crotch, so the wide stance shows in flat black (one length closed it into a box). The cape stays. The chest tabard goes, because with the kilt it made one panel from chest to knee.
- **Pelt:** gone, from the crew too.
- **Height:** unchanged (the stature test passes).

Plates: `conscript-black.png` (flat black, idle, two walk steps, wind-up and hit, S/SE/E at 1x and 4x; main, then 90a09860, then this change). `shields-4x-{day,night}.png` (the Conscript on main, 90a09860 and this change beside the Militia, Man-at-Arms, Long Swordsman and a Pikeneer). `colour-row-4x{,-night}.png` (every Gnash unit idle, main above, the branch below).

**Numbers** (90a09860 → this change):

- teamcheck and `--cb`: 0 flagged. Conscript share 13.4 → 12.5%; Tankard 5.5 → 7.7% (a world sprite, so teamcheck doesn't judge it).
- art test: passes, with no Gnash pair under 0.30. The five worst: Tusk Rider~Ruk 0.306, Tusk Rider~Hogtillery 0.307, Sabotusk~Borrowed 0.311, Drudge~Sabotusk 0.326, Conscript~Tusk Rider 0.333 → 0.346.
- Across, horn~crown, worst five (no change; none is the Conscript): Drudge~Villein 0.295, Tusk Rider~Scout Cavalry looks 0.305/0.318/0.327, Sabotusk~Sapper 0.330. The Conscript's nearest is Longer Swordsman 0.343 → 0.353.
- Across, horn~coin, worst five (no change; none is the Conscript): Tusk Rider~Arbalest 0.224, Ruk~Arbalest 0.259, Tusk Rider~Outrider 0.261, Tusk Rider~Ribald 0.298, Hogtillery~Drake 0.309. The Conscript's nearest is Arbalest 0.329 → 0.338.
- palette-split intersection (vale day/night/meld, winter night): Empire 66/72/73/71 → 66/72/73/71; Company 70/74/76/82 → 70/72/75/82; Council 63/59/59/53 → 62/59/59/52. None worse.
