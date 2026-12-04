# The Empire redrawn for distinctness (round 13, pass 2)

Before is main fdaa50c8, after is this branch; 1080p, true screen pixels, from `node tools/audit/recog-size.mjs <out> --url <after> --before <main> --lineup crown,horn --beside coin,horn`. `side-by-side-4x`: the Dim and Imperious Ages' ground roster cropped tight, before over after, the Company and the Gnash below. `lineup-{4,3}x-{day,night}`: each Age, before above after, the Gnash beside. `silhouette-{4,3}x`: the same filled black, and a mixed ten. `fight-4x`: six of each in a melee. `looks-{1,3}x`: every gallery look, before left, after right.

## The body (DISTINCTNESS.md's Empire row: 1.1× tall, 0.9× wide)

Measured on the body, feet to the crown of the head or helm (no plume, weapon, shield or pack), head-on, art px:

| | before | after | | before | after |
|---|---|---|---|---|---|
| Militia, Man-at-Arms | 19 × 12 | 21 × 11 | Villein | 17 × 14 | 18 × 13 (0.86 of the line, bent) |
| Long, Longer Swordsman | 20, 21 × 12 | 22, 23 × 11 | Monk | 19 × 16 | 24 × 17, the tallest on foot |
| Archers, Crossbowman | 19–22 × 12 | 19–21 × 11 | Powder Sapper | — | 18 × 11, the old legs, leaning |
| Longbowman | 19 × 12 | 21 × 11 | Dame Isolde (mounted) | 29, grown 4/3 to 39 | 39 × 24 drawn, 1.3–1.4 the cavalry (28–30 × 20) |

Beside them: a Gnash Marauder 21 × 18, a Company footman 19 × 12, a Company worker 18 × 14. Five-wide heads, nine-wide shoulders, two rows let into the legs; the bowmen a row shorter than the line.

## The owner's rulings, followed

- **The Dim Age is the Empire's**: the Militia on the new body in pale undyed linen (L* 67–71, a step under the surcoat, quilted), a leather cap over a linen coif, no steel and no surcoat cut, the cudgel and a small wooden round board, the team on its upper rim and his sleeves.
- **The Villein is the small one**: a row shorter, the head forward of his feet, an undyed burlap sack over one shoulder. His side is in his felt hat and sleeves (a band alone was 4–7% share; the bar is 10%).
- **Team colour in one garment per man**: shares worker 12%, melee 12, ranged 15, cavalry 12, siege 12, caster 11, sapper 15, Isolde 10, longbow 10. teamcheck and `--cb`: 0 flagged. rolecheck: 0 flagged.
- **Isolde drawn natively**: her own charger (`mounts.ts` CHARGER, a 44 px canvas, 1.4 the warhorse's): a dapple grey, the neck arched, feathered fetlocks, a white housing with a gilt hem and lion; the team only in the band above the hem. Her standard is her colour. No grow, no resampling.
- **The Monk** robed to the ground and flared, his crook a third above his head.
- **The Powder Sapper's barrow** stays on this branch for the plate; if it's refused, delete the `sapper` case in `empireDoll` and the shared Sapper carries his keg upright.

## Numbers

- Sim step: stature only moves a shot's start height and aim point. 400 units, 30 s, Node, 5 alternating runs: 1.339 ms/step with the old statures, 1.280 with the new; the per-second stateHash identical.
- Stature: caster 3.375 → 3.875, lionknight 5.125 → 5.375.
- Perf against main fdaa50c8, production builds alternated ×3: night 58.9 → 58.8 fps, main-thread 10.5 → 10.8 ms, sim 4.66 → 4.76 ms a frame (main's own runs span 4.56–4.83), draws ≤ 53 → ≤ 52. Startup cold 3215 → 3237 ms, warm 2902 → 2973 ms (load ~35).
- Blind-read sets (not read here): `scratchpad/r13/recog/empire2-{before,after}{,-z3}/`, 150 crops each, centred on the Empire only (`recog-crops.mjs --target crown`).
