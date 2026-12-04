# The Empire redrawn for distinctness (round 13)

Before is main e5897c02, after is this branch; 1080p, true screen pixels, from `node tools/audit/recog-size.mjs <out> --url <after> --before <main> --lineup crown,horn`. `lineup-{4,3}x-{day,night}`: each Age, before above after, the Gnash beside. `silhouette-{4,3}x`: the same rows and a mixed group of ten filled black. `fight-4x`: six of each in a melee. `looks-{1,3}x`: every gallery look, before left, after right.

Following the DISTINCTNESS.md Empire row: tall and narrow, a point on top. Soldiers, archers, Sapper and Monk stand on a 28 cell with two rows let into the legs (`FigureSpec.long`, `cell`); torsos stay 10 wide, so mass is kept (drawn pixels +8–15%), not stick-thin.

| role | after |
|---|---|
| Villein | 0.85, bent under a burlap sack (team band and tie), fawn smock, mattock, straw brim |
| Militia → Man-at-Arms | peaked cap, flared gambeson, cudgel, team-painted round board → kettle helm, hauberk, sword, big kite |
| Long → Longer Swordsman | great helm, gilt crest, the white surcoat starts, kite → armet, white plume, plate, cloak, two-hander |
| Archer ×3 | pointed team hood, bow clear of him, quiver at the hip; then an iron cap, then a sallet |
| Crossbowman | one tall man, crossbow levelled; **no pavise** (was the pavisier) |
| Longbowman | brimmed hat over the team hood, a **straight** stave taller than him, stakes |
| Monk ×4 | tallest on foot, robed to the ground, team scapular, lit crook ~1.35, one hand raised; relic and Hymn halo each alone |
| Powder Sapper | **pushing a keg on a barrow**, wheel and slow-match; his blow runs the barrow on |
| Cavalry ×4 | Scout bare horse, pennoned spear; Knight team housing; Cavalierish and Paladin barded in **broad team** (sun crest) |
| Dame Isolde | **white charger**, the only pale mount, team housing; plume, grey temples, white cape, keg, **her standard** (dips as she strikes) |
| Trebuchet | unchanged, three states |

Departures from the row: the Longer Swordsman has no kite (two-hander); Isolde is still the 4/3 grow on the shared horse frame (5.125 vs 3.875, 1.32×, not 1.4×; no new breed); the censer is dropped (optional, and it read as the relic); the archers' team is the hood.

## Numbers, before → after

- rolecheck (crown, sprites): 0 → 0 flagged; two exemptions removed (both pairs now pass). Nearest pair worker ~ Longer Swordsman sil 0.29 → Militia ~ Archer 0.302; read floor 0.48 → 0.512.
- Crowd (`rolecheck --crowd`): vale day 0.64 → 0.63 (floor 0.51 → 0.50, blurs 0 → 0); vale night 0.63 → 0.63 (blurs 5 → 2); winter night 0.58 → 0.58 (blurs 8 → 0, floor 0.53 → 0.39).
- Team share: worker 11 → 12%, melee 11 → 10, ranged 14 → 16, cavalry 12 → 12, caster 12 → 11, sapper 13 → 15, Isolde 23 → 12, longbow 12 → 10; army at 1× 14.6 → 12.6%.
- teamcheck and `--cb`: 156 sprites, 0 flagged each, on this branch merged with main 0a3e313e.
- Lit L* (army-value, vale 1× blue): day 50.0 → 50.9, night 57.6 → 57.9.
- Stature: melee, ranged, caster, sapper, longbow 2.875 → 3.375; the rest unchanged.
- Perf, night A/B alternated ×3: 58.9 → 58.1 fps, main-thread 10.8 → 11.6 ms, draws ≤ 50 → ≤ 49. Startup A/B alternated ×3: cold 3362 → 3326 ms, warm 3044 → 2973 ms (load ~41).
- Blind-read sets (not read here): `scratchpad/r13/recog/empire-{before,after}{,-z3}/`, 120 crops each.

## Verdict by eye

At 4× by day every role reads alone: the tall pale line, hooded archers, the levelled crossbow, the stave over the hat, the robed Monk and his lamp, the barrow, Isolde's white horse and flag. Against the low brown Gnash the Empire is the tall light people. At night the surcoats and the white charger carry. At 3× the Militia, Archer and Villein are the closest three, told apart by board, bow and brim.
