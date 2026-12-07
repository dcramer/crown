# Gnash outline pass (r13), with the head-rule fixes

The DISTINCTNESS Gnash table on main (c704ea45), drawn with today's palette: shapes and poses only, no defs, rules or colours. The fixes after the blind read (people at 4x 83 → 63%, "flat-brimmed hats") follow the head rule: no pale level line across a Gnash head, nothing above the crown. Main (origin/main) is above the branch on every sheet.

- `horn-black-<role>.png`: flat black, idle, two walk steps, wind-up and hit, S/SE/E at 1x and 4x. Redrawn for worker, melee, ranged, cavalry and tankard; the rest are from 00ff5727, unchanged.
- `head-gaps-4x.png`: the Conscript's and the Tankard's flat-black heads, S, SE and E at rest and wound up at 4x: ground between horn and head red, horn tips blue.
- `heads-4x.png`: the Conscript's, Drudge's and Rocket Shoulder's heads beside the Triflemen's and Pikeneers' (r13-company-outline f5f58d34), flat black, day and night.
- `colour-row-4x.png`, `colour-row-4x-night.png`: every Gnash unit idle, S over E, through the game grade.
- `night-row-3x.png`: the Tusk Rider beside the Conscript at 3x, night then day.
- `role-row.png`: the five changed units in flat black on one ground line. `beasts.png`, `ingame-*`, `lineup-*` are 00ff5727's (the old Tusk Rider).

**What changed**

- Conscript: a dark bowl helm of sooty bronze under a black crest, the highest point; pale ram's horns rooted on the dome at the brow, swept out and down to a free point beside the tusk (the shield side a row shorter, clear of the rim), ground between horn and face. The head sits four rows higher on the shoulders for it. In profile the horn curls at the temple and runs forward down the cheek to the tusk. Wound up, the cleaver is drawn back level at the chest, not raised into the horn. The Tankard's crew and the Rocket Spotter wear it; the Tusk Rider keeps his head (`rider`).
- Drudge: hornless; the sack is dark hide, lumpy, slung behind his left shoulder and rising behind his head. Seed glows at its mouth. A dyed patch replaces the band, which made a brim.
- Rocket Shoulder: small ram's hooks on the cap; the tube is five rows deep and level in every side facing, green at the breech.
- Tusk Rider (and the Stealth Boar, the same sprite): the boar is 1.3x longer and 0.86x as tall, with big bone tusks and a pale bristle ridge. The glaive is couched level past the tusks. In profile the back is 26 px against a 13 px rider (2.0x; main 20 against 14, 1.4x). The sprite is 23 px tall, idle E (main 26).
- The lit-top lift (`litHats`) skips the helm and crest. The shared outline's rim light still lifts the dome's top edge a step; it lands on the darkest bronze.

**Numbers.** Stature is unchanged (the anchors didn't move).

- teamcheck and `--cb` both flag 0. Shares: Drudge 12%, Conscript 13%, Rocket 13%, Tusk Rider 11%.
- palette-split intersection (vale day/night/meld, winter night), main → branch: Empire 65/71/70/69 → 64/71/73/69 (the meld re-run gave 71 → 72); Company (main's) 70/82/82/80 → 67/83/82/79; Rime 13/9/25/17 → 13/9/24/17.

**Rolecheck** (artcheck sil, bar 0.30):

- Gnash pairs, main → branch, worst five (art.test flags 0): Tusk Rider~Ruk 0.38 → 0.31; Tusk Rider~Hogtillery 0.32 → 0.31; Sabotusk~Borrowed 0.38 → 0.31; Drudge~Sabotusk 0.38 → 0.33; Conscript~Tusk Rider 0.39 → 0.34.
- Against the Company outline, worst five (main's Gnash in brackets): Tusk Rider~Arbalest Team 0.22 from behind (0.17); Ruk~Arbalest Team 0.26 from behind (0.35; Ruk is 00ff5727's); Tusk Rider~Outrider 0.26 head-on (0.28); Tusk Rider~Ribald Gun 0.30; Hogtillery~Hired Drake 0.31.
