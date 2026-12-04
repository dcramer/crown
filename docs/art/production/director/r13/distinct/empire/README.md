# The Empire redrawn for distinctness (round 13, passes 3 to 4b)

The plates are pass 4b's: before is main 1f1ba21e (none of this round's Empire passes), after is this branch; 1080p, true screen pixels, from `node tools/audit/recog-size.mjs <out> --url <after> --before <main> --lineup crown,horn --beside coin,horn --strip`.
- `side-by-side-4x`: the Dim and Imperious Ages' ground roster, before over after, the Company and the Gnash below.
- `lineup-{4,3}x-{day,night}`: each Age, before above after, the Gnash beside. `silhouette-{4,3}x` the same filled black, and a mixed ten; `fight-4x` six of each in a melee.
- `role-strip-4x-{day,night}`: the line, the Archer, the Longbowman, the Villein, the Monk, the cavalry and the Trebuchet in one row at the Castle Age, on open ground and each in a packed fight (three Gnash pressed on it).
- `looks-{1,3}x` were pass 4's and are gone: the strip and the lineups cover them.

## Pass 4b: the role back (DISTINCTNESS.md 1f1ba21e)

The pass 4 read: the shared white surcoat made every foot unit read as the line (the Villein "melee" 7 of 8, ranged 8 of 11 "melee"). Role comes from shape before the surcoat.
- **The bowmen** hold the bow out sideways at arm's length, clear of the body: drawn at rest, the string back to the chest and the arrowhead past the stave; on the march the string slack; the shot nocks low, draws, looses. No kite. The torso is three-quarter on in profile, the panel to us.
  - The Archer's bow is short and straight-limbed (15 rows), its top under his hood's tip in every Age.
  - The Longbowman's is a straight stave of 24 rows, taller than he is, on the other side (his off hand).
- **The Villein** is bent under a burlap sack 10 rows tall (his body is 17), its top at his old head height; his head sinks a row and thrusts a pixel further forward. The mattock hangs head-down from his hand, the blade by his feet, and he swings it only to strike. Not drawn: the 0.85 size step (a sim change, the owner's).
- **Lean figures** (the bowmen, the Villein, the Monk): the cross's strip is three wide with two pixels of white either side, and the bar runs shoulder to shoulder. The hand hangs a column out (`handX` −6), so the arm's ink seam falls outside the white. The Monk's scapular widens to seven over the brown habit, which still flares. The Crossbowman keeps pass 4's surcoat.
- **The Trebuchet**'s mantlet is broad and low: 16 wide, the bar two rows, hung between the legs under the pivot and the hung weight, so the arm and counterweight stay the outline. Packed, it is a white tarp with the cross, roped on.
- **Cavalry housings** stop at the hock at most: the Paladin's 3 rows into the legs (it reached the hooves), the Cavalierish's 2, the Knight's to the belly, and the Scout's over the barrel. The legs in stride show in every Age.
- **Statures**: unchanged (cells untouched; `npm test -- stature` passes). The sim is untouched.

**Team share** (`teamcheck --looks`, the worst seat; every Age's look judged on its own):

| Unit | Share | Unit | Share |
|---|---|---|---|
| Villein | exempt (9b492e33) | Monk / relic / Hymn / both | 12 / 11 / 10 / 9% |
| Militia, Man-at-Arms, Long, Longer | 12, 13, 12, 10% | Scout, Knight, Cavalierish, Paladin | 11, 14, 14, 14% |
| Archer (Dim, Castle, Imperious) | 11, 11, 11% | Trebuchet packed / unpacking / unpacked | 11 / 11 / 12% |
| Crossbowman | 12% | Longbowman | 10% |

teamcheck and `--cb`: 0 flagged on the default looks. With `--looks`, one: the Monk singing with a relic at 9%, as on pass 4 (which also flagged the Hymn alone and the Trebuchet unpacking and unpacked). rolecheck: 0 flagged; `tests/art.test.ts` passes.

**Perf** at night (`tools/perf-scene.mjs --night --runs 3`), production builds against pass 4 (30c3cf59), alternated: flat. 59.4 → 59.4 fps, main thread 10.1 → 10.3 ms (load 30), GPU 1.0 → 1.0 ms, draws ≤ 47 → ≤ 54.

## Earlier passes

- **Pass 4** (6b3b2dcf, a01c5f21, 9b492e33): the white surcoat and the team cross on every man off the line, framed dark; the head band where a load covers the cross; the line's one dark kite in every Age, the cross on its face; the cavalry's white housing growing with the Ages; the Trebuchet's white mantlet.
- **Pass 3 / 3b**: the kite as the line's mark, the Militia's board, Dame Isolde's white cape lined in slate over her white charger (unchanged since).
- **The body** (DISTINCTNESS.md's Empire row, 1.1× tall, 0.9× wide): five-wide heads, nine-wide shoulders, two rows let into the legs; the bowmen a row shorter than the line; the Monk the tallest on foot.
