# Round 13: the Company's people pass against the Empire

The spec is DISTINCTNESS.md, the Company, "The people pass against the Empire". On every man on foot: a level felt brim twice the head's width under a low crown dyed in team colour, puffed and slashed sleeves, dark patched coats, and the side's paint only on the crown and a 2-px diagonal sash.

## The plates
- `black-<unit>.png`: flat black for each changed unit (idle, walk ×2, wind-up, hit; S, SE, E; 1× and 4×), main above. `black-row.png` is the whole line beside the Empire's line man, archer and monk.
- `heads.png`: every Company man on foot beside the Empire's line man, archer and monk at 4×, in flat black, day and night, with brim/head under each.
  - Brim/head is 12/6 = 2.0 for every man, and 14/6 = 2.33 for the Tallyman and Nell.
  - On main it was 1.33 to 1.67, and 1.0 under the Tallyman's top hat.
  - The Empire's helms are 1.0; the monk's hood is 0.
- `value-night.png`: every Company and Empire unit, idle at 4× at night, with mean head and chest luminance (L) and head/chest under each.
  - Company:
    - 1.25 worker (his bundle crosses the brim);
    - 1.29 Nell;
    - 1.37 to 1.91 for the rest;
    - 2.23 Lairbreaker.
  - Empire:
    - line man 0.65, archer 0.54, longbowman 0.57, monk 0.78;
    - cavalry 0.98, Villein 1.16, Isolde 1.13, Powder Sapper 1.29.
- `colour-row-day.png`, `colour-row-night.png`: tools/audit/colour-row.mjs, main above and the branch below.
- `siege.png`: the Powder Cart (a bombard) beside the Trebuchet, the Hogtillery and the Council's siege, at 4×, in black and colour.
  - The barrel is 16 long and 6 thick, flaring to 8 at the muzzle, and rises 1 in 8 (about 7°).
- `nell-night.png`: Nell beside the Tusk Rider and the Hogvester's boar, at 3× at night.
  - Her mule is pale dun, with a dorsal stripe, a mealy muzzle and ears a head tall.
  - Her standard is a coin disc ringed in team colour, no higher than her plume.

## Numbers
- **Rolecheck (coin):** 0 flagged.
  - The five worst on main: worker~melee 0.326, ranged~cavalry 0.327, siege~ribald 0.337, ranged~scout 0.342, ranged~ribald 0.348.
  - The five worst on the branch: ranged~lairbreaker 0.305, ranged~scout 0.314, worker~melee 0.315, ranged~cavalry 0.346, worker~sapper 0.368.
- **Across, the Gnash:** 0 pairs under 0.30, against main's Gnash and against r13-gnash-outline.
  - The ruled pairs, main / gnash-outline:
    - Tusk Rider~Arbalest 0.320 / 0.331;
    - Tusk Rider~Outrider 0.303 / 0.307;
    - Tusk Rider~Ribald 0.377 / 0.333;
    - Ruk~Arbalest 0.309 / 0.316.
- **Across, the Empire:** 5 pairs under 0.30 (6 on main). The worst is the Villein~Triflemen at 0.223 (on main the worst was the Monk~Tallyman at 0.207).
- **Heights drawn (idle S, main → branch):**
  - Triflemen 17 → 21, Pikeneers 24 → 26, Arbalest 27 → 30, Petardiers 15 → 18;
  - Outriders 26 → 29, Tallyman 32 → 34, Nell 38 → 40.
  - The crowns sit over the old helms. Stature is unchanged, and the stature test passes.
- Gates: typecheck, `npm test` (246, art and stature included), teamcheck and `--cb` 0 flagged (unit shares 10-21%; the Shearman 8%, as on main, not touched). Palette-split, intersection main → branch: Empire 70/74/76/75 → 67/74/79/76 (day/night/meld/winter), Gnash 72/71/73/83 → 73/72/74/83; coin sinks 30/18/19/22 → 25/18/19/21. The pale felt brims sit in the Empire's light cells, hence meld +3.
