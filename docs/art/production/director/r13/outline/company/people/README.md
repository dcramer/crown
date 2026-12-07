# Round 13: the Company's people pass against the Empire

Spec: DISTINCTNESS.md, the Company, "The people pass against the Empire". Every man on foot wears a level felt brim twice the head's width under a low crown dyed in team colour. He has puffed, slashed sleeves and a dark patched coat; the side's paint is only on the crown and a 2-px diagonal sash.

## Plates
- `black-<unit>.png`: flat black per changed unit (idle, walk ×2, wind-up, hit; S, SE, E; 1× and 4×), main above. `black-row.png`: the line beside the Empire's line man, archer and monk.
- `heads.png`: Company men on foot beside the line man, archer and monk at 4×, black, day and night.
  - Brim/head: 12/6 = 2.0 for every man, 2.33 for the Tallyman and Nell.
  - Main: 1.33–1.67, and 1.0 under the Tallyman's top hat.
  - Empire: helms 1.0, the monk's hood 0.
- `value-night.png`: every Company and Empire unit, idle 4×, night; mean head and chest L, and head/chest.
  - Company: 1.25 worker (his bundle crosses the brim), 1.29 Nell, 1.37–1.91 the rest, 2.23 Lairbreaker.
  - Empire: line 0.65, archer 0.54, longbow 0.57, monk 0.78, cavalry 0.98, Villein 1.16, Isolde 1.13, Powder Sapper 1.29.
- `colour-row-day.png`, `colour-row-night.png`: colour-row.mjs, main above, branch below.
- `siege.png`: the bombard beside the Trebuchet, the Hogtillery and the Council siege, 4×, black and colour.
  - Barrel 16 long, 6 thick, flaring to 8; it rises 1 in 8 (about 7°).
- `nell-night.png`: Nell beside the Tusk Rider and the Hogvester boar, 3×, night.
  - Pale dun mule: dorsal stripe, mealy muzzle, ears a head tall.
  - Standard: a coin disc ringed in team colour, below her plume.

## Numbers
- **Coin rolecheck, 0 flagged. Five worst, main → branch:**
  - ranged~lairbreaker .409→.305, ranged~scout .342→.314, worker~melee .326→.315, ranged~cavalry .327→.346, worker~sapper .421→.368.
- **Across Gnash:** 0 under 0.30 against both main's Gnash and gnash-outline. Ruled pairs, main / gnash-outline:
  - Tusk~Arbalest .320/.331, Tusk~Outrider .303/.307, Tusk~Ribald .377/.333, Ruk~Arbalest .309/.316.
- **Across Empire:** 5 under 0.30 (main 6). Worst: Villein~Triflemen .223 (main's worst: Monk~Tallyman .207).
- **Drawn heights, idle S, main → branch:**
  - Trifle 17→21, Pike 24→26, Arbalest 27→30, Petard 15→18, Outrider 26→29, Tallyman 32→34, Nell 38→40.
  - The crowns sit over the old helms. Stature is unchanged, and its test passes.
- **Gates:** typecheck and `npm test` (246) pass. teamcheck and `--cb`: 0 flagged, shares 10–21% (the Shearman is 8%, as on main; untouched).
- **Palette-split intersection, main → branch (day/night/meld/winter):**
  - Empire 70/74/76/75 → 67/74/79/76; Gnash 72/71/73/83 → 73/72/74/83; coin sinks 30/18/19/22 → 25/18/19/21.
  - The pale brims sit in the Empire's light cells.
