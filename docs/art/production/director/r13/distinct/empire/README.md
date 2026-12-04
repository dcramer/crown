# The Empire redrawn for distinctness (round 13, pass 3 and 3b)

Before is main fdaa50c8, after is this branch; 1080p, true screen pixels, from `node tools/audit/recog-size.mjs <out> --url <after> --before <main> --lineup crown,horn --beside coin,horn`. `side-by-side-4x`: the Dim and Imperious Ages' ground roster cropped tight, before over after, the Company and the Gnash below. `lineup-{4,3}x-{day,night}`: each Age, before above after, the Gnash beside. `silhouette-{4,3}x`: the same filled black, and a mixed ten. `fight-4x`: six of each in a melee. `looks-{1,3}x`: every gallery look, before left, after right.

## The body (DISTINCTNESS.md's Empire row: 1.1× tall, 0.9× wide)

Measured on the body, feet to the crown of the head or helm (no plume, weapon, shield or pack), head-on, art px:

| | before | after | | before | after |
|---|---|---|---|---|---|
| Militia, Man-at-Arms | 19 × 12 | 21 × 11 | Villein | 17 × 14 | 17 × 13 (0.81 of the Militia, bent) |
| Long, Longer Swordsman | 20, 21 × 12 | 22, 23 × 11 | Monk | 19 × 16 | 24 × 17, the tallest on foot |
| Archers, Crossbowman | 19–22 × 12 | 19–21 × 11 | Powder Sapper | — | 18 × 11, the old legs, leaning |
| Longbowman | 19 × 12 | 21 × 11 | Dame Isolde (mounted) | 29, grown 4/3 to 39 | 40 × 24 drawn, 1.3–1.4 the cavalry (28–30 × 20) |

Beside them: a Gnash Marauder 21 × 18, a Company footman 19 × 12, a Company worker 18 × 14. Five-wide heads, nine-wide shoulders, two rows let into the legs; the bowmen a row shorter than the line.

## Pass 3 (the pass-2 read: melee 23%, Isolde called cavalry 21 of 21)

- **The kite, the line's one place of the side**: from the Man-at-Arms on, 9 × 15 (two-thirds of the man), held forward with its face to us, 7 wide in profile. Its face is off-white a step under the surcoat, the side's cross on it; the pale is gone from hauberk, surcoat, tabard and cloak, so a line reads as a wall of shields. The Longer Swordsman keeps his two-hander, the kite on his other arm. The Man-at-Arms shoves his kite out as the blow lands (behind it, his stroke didn't show head-on).
- **The Militia** keeps his round board, larger (11 × 11), its wooden face painted in the dye about an iron boss, a bare wood rim; undyed sleeves. **The Villein** a row lower in the leg, smaller and bent under his sack, the Militia upright beside him.
- **Dame Isolde** (pass 3b, after the pass-3 read still called her cavalry 24 of 24): a broad white cape with a gilt edge, billowing up and back from her shoulders above the horse's back line, its tip over the croup, lined in deep slate (L* 25–35) that shows as a dark band between the white cape and the white charger; flung higher on the blow. Her blade stands clear above her plume; a tall white plume, no circlet; the sword raised, gilt hilt. The standard is furled on the saddle behind her; the barding white and gold, its team hem a row deeper.
- Team shares (teamcheck, worst seat): worker 12%, Militia 15, ranged 15, cavalry 12, siege 12, caster 11, sapper 15, Isolde 10, longbow 10; the kite line, which teamcheck doesn't sample, about 10–12% (the Longer Swordsman, his cloak behind, about 7). teamcheck and `--cb`: 0 flagged. rolecheck: 0 flagged.

## Numbers

- Kept from pass 2: the Monk robed to the ground; Isolde's own 44 px charger (`mounts.ts` CHARGER), drawn natively. The Powder Sapper's barrow stays for the plate; if it's refused, delete the `sapper` case in `empireDoll`.
- Stature: unchanged by pass 3 (caster 3.875, lionknight 5.375 since pass 2).
- Perf against main 844d0b1c, production builds alternated ×3: night 59.5 → 59.5 fps, main-thread 10.1 → 10.3 ms, sim 4.51 → 4.55 ms a frame, draws ≤ 49 → ≤ 53. Startup (second of two runs, the first at load 41 swung ±900 ms) cold 3120 → 2854 ms, warm 2783 → 2410.
- Blind-read sets (not read here): `scratchpad/r13/recog/empire3-{before,after}{,-z3}/`, 150 crops each, centred on the Empire only (`recog-crops.mjs --target crown`). Cover measured on each build (`empire3-cover-*`: main left out 30 at 4×, 31 at 3×; pass 3, 40 and 40), then both cropped leaving out the union (42 and 44, `--covered 1 --exclude`): identical targets 150 of 150 at each zoom. Pass 3b's `empire3b-after{,-z3}` leave out the same union: 150 of 150 against `empire3-before{,-z3}`.
