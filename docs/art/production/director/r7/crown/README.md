# Round 7: the Empire of Ages (`crown`)

The fresh-eyes review against Warcraft II named the Empire's Militia, Archer and Monk "the same small blue
figure", and a Trebuchet with no throwing arm at rest. This round makes each role read by its outline and
gives the Empire's attacks, idles and working buildings motion.

`node tools/audit/rolecheck.mjs --f crown`: **26 flagged before, 1 after.** `teamcheck --f crown`: 0 flagged.

| | before | after |
|---|---|---|
| unit pairs under the bar | 4 (melee~ranged 0.23, melee~caster 0.27, melee~longbow 0.27, ranged~longbow 0.17) | 0 (lowest: melee~ranged 0.31, ranged~longbow 0.31) |
| attacks that barely move | 7 (every one in the back facing: 0.06 to 0.20) | 0 (each unit's worst facing now 0.22 to 0.34) |
| idles that don't move | 1 (the Trebuchet) | 0 (0.07) |
| building pairs under the bar (first Age) | 14 | 1 (mineworks ~ hall, sil 0.24) |

Sheets: `before-roles.png` / `after-roles.png` (each unit idle in four facings, 3×), `before-roles-buildings.png` /
`after-roles-buildings.png` (each building as built, first Age, 2×), `before-anim.png` / `after-anim.png` (idle,
walk, attack and death strips, side facing, 3×), `after-roles.md` (every pair's numbers).

## Units

- **Militia**: a round shield as broad as his chest (it was five pixels and hid inside his outline) and a heavy
  knobbed club, its head as wide as his own.
- **Archer**: a feathered cap with the feather standing a head above him, and a short bow (13 rows).
- **Longbowman**: a yew as tall as his cell, its lower nock at his feet, and the sharpened stake every bowman
  planted before the line slung across his back (the slant is his alone).
- **Monk**: the habit falls in a bell to a broad hem.
- **Blows seen from behind** (`FigureSpec.overhead`, opt-in in `dollUnits.ts`, so no other people's art changes): the
  weapon is heaved up over the near shoulder, swung across over the head, and brought down out past the far
  hip; a bow is held out on the far side and drawn to the ear with the elbow out. Before, the back view moved the
  weapon two pixels behind the body. The Crossbowman keeps the levelled shot.
- **Trebuchet**: packed, its arm rides slanted on a trestle over the cart's nose with the sling hanging from it
  (laid flat along the bed it read as a timber cart); its own four-frame idle stirs the banner and swings the
  sling, packed or unpacked.

## Buildings (all four Ages)

Each 3×3 has its own outline and a working motion (`work: { n: 3 }`, drawn by passing the frame to the drawer):

- **Blacksmith**: a waterwheel on its race at the west end, turning; the hearth breathes brighter and sparks fly
  off the anvil.
- **Stables**: long and low, with a railed paddock and a grazing horse that lifts its head; the stalled horses
  toss theirs.
- **Siege Workshop**: a treadwheel crane over the yard; the wheel turns and hauls a counterweight box up.
- **Chapel**: a slim west steeple under a needle spire; its bell swings (so do the Monastery's and the Town
  Sentry's, whose Dim-Age bell frame now stands taller).
- **Barracks**: a war flag streaming over the gate tower.
- **Archery Range**: a popinjay on a mast over the shooting shed, rocking as shafts strike it and keep it.
- **Mining Camp**: the headframe moved to the crag's west shoulder, standing clear above it, its wheel turning
  (always, as the vein is worked); the claim's standard flies high over the peak.
- **Castle**: a great square keep over the east half of its curtain wall, a tall drum tower at the west corner:
  lopsided on purpose, so it is not another Town Sentry between matched towers.

## Left for the director

- **mineworks ~ hall, sil 0.24 (bar 0.25), first and second Ages.** Wrong by eye, I think: one is a grey crag
  glinting gold under a headframe, the other a thatched hall with a bell frame, and they never share a colour.
  Both are broad masses filling their canvases (the crag is the shared neutral gold mine, which the Empire can't
  redraw), stood on footprints a tile apart in width. The headframe and standard moved out over the hall's roof
  line took it from 0.22; the rest would mean cutting detail out of one or the other.
- The perf A/B on the shared GPU (main / this, same run, night, crown v horn, 600 on screen): 53.8 / 54.5 fps,
  main-thread work 12.2 / 12.1 ms, up to 47 / 45 draws. Neither side held 60 on a machine loaded by six other
  artists' runs (load ~73); the two are level.
