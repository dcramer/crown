# Round 10: the Gnash base (clutter, the floating flag, the lime)

The review (`c-gnash-base-clutter.png`, `C1-gnash-start.png`) found a grown Gnash base cluttered, the Hand of Gnash's flag
floating off its roof, and the Bitterium lime louder than the art direction allows. The fixes are all in
`src/pixel/hero/gnash.ts`, plus the two Tuskborn shells that only the Gnash draw (`greatHall` and `citadel` in `hero/horn.ts`).
No footprint changed. No drawn height changed (`STATURE=write` left the table as it was).

## What changed

- **The floating flag.** The Hand of Gnash's `banner()` pole started on the eave and stopped in mid-wall, so the flag hung in
  the air. It is gone: the hide round the fist's wrist carries the side. Three more of the same Tuskborn pole-banners went
  as well, on the Yurt (by its door), the Raven Tower (at the hut's corner) and the Refinery (on the ramp's back edge).
  None is left on a Gnash building.
- **Fewer banners.** Each Power Drum rig hung a team hide on its own frame, so a base of drums read as a field of red flags.
  Now the side's colour is the drum itself, a dyed band round the shell's middle. The Temple lost the citadel's two small
  wall hides and their white specks. The Altar's two stacked hides are now one long hide. Every building keeps one or
  two team masses.
- **Clutter.** Removed: the drums' spark specks, their laced shell and white beater knobs; two of the Raven Tower's three ravens;
  the Temple's gate light spill and gate torches; the Yurt's torch; the Obelisk's small skull; the Refinery's second crystal spill and
  the speckled dye on its hood; the Bloodforge's and Boar Pens' troughs; the Rocket Pit's lone keg; the Hellipad's two front lamps;
  the Alchemist Den's lamp; the Altar's crystal clusters. The Cairn drum's stake no longer rises far above its skull.
- **Footing.** `yard()` (pebble specks, the plot's full width) is replaced by `footing()`. It is packed earth inset 2 px
  from each side, so two plots side by side show ground between them, and it has a dark lip along its front edge.
- **The lime.** Bitterium's four body steps are now a muted jade under lighting.ts's MAGIC band, so they no longer glow.
  Only the glint (`0xb8ff8c`) sits in the band. It is painted as points of 2 to 3 px: lamp heads, shard tips, the drums'
  rod tips, the vat's bubbles. Vats, shards, the Lookout's glass and the Temple's crown are now stone with a charge in it,
  not lime paint.

## Measure

Three numbers per baked sprite, red side, 1 art px per px (`clutter.py`):

- **edge**: the share of the building's px that sit on a ≥25 L\* step to an opaque neighbour, a measure of how busy its inner value structure is;
- **specks**: islands of 3 px or fewer that sit ≥25 L\* off their 5×5 median, per 1000 px (the small high-contrast bits);
- **lime**: the mean C\* of the Bitterium-green px (Lab hue 100 to 150°, C\* ≥ 25) and their share of the sprite.

| Building | edge | specks /1000 px | lime C* (share of px) |
|---|---|---|---|
| Construction Yurt | 0.454 → 0.438 | 23.1 → 23.2 | 78.0 (0.006) → 49.0 (0.006) |
| Raven Tower | 0.435 → 0.401 | 21.6 → 20.7 | — |
| Temple of Gnash | 0.472 → 0.455 | 28.9 → 28.5 | 77.0 (0.034) → 40.2 (0.033) |
| Hand of Gnash | 0.368 → 0.341 | 16.8 → 17.3 | 76.0 (0.018) → 45.1 (0.019) |
| Bitterium Refinery (every people's) | 0.357 → 0.313 | 19.0 → 18.1 | 75.6 (0.077) → 42.6 (0.069) |
| Bloodforge | 0.418 → 0.408 | 27.1 → 28.8 | 70.0 (0.049) → 44.5 (0.050) |
| Boar Pens | 0.415 → 0.402 | 14.1 → 17.3 | 79.7 (0.008) → 52.8 (0.008) |
| Alchemist Den | 0.435 → 0.386 | 27.6 → 27.4 | 70.0 (0.028) → 36.7 (0.022) |
| Rocket Pit | 0.576 → 0.551 | 29.2 → 28.5 | 66.8 (0.031) → 34.9 (0.024) |
| Hellipad | 0.420 → 0.349 | 9.4 → 11.2 | 76.2 (0.026) → 44.8 (0.015) |
| Shrine of the Hand | 0.269 → 0.274 | 12.2 → 13.9 | 72.2 (0.083) → 40.9 (0.084) |
| Altar of Blood | 0.447 → 0.414 | 14.0 → 15.4 | 77.2 (0.040) → 48.5 (0.018) |
| Lookout | 0.527 → 0.534 | 37.0 → 37.8 | 76.4 (0.108) → 42.4 (0.110) |
| Obelisk of Night | 0.395 → 0.374 | 38.1 → 38.1 | — |
| Tusla Coil | 0.579 → 0.580 | 33.8 → 34.8 | 78.3 (0.084) → 41.9 (0.084) |
| Bitter Blossom | 0.656 → 0.651 | 20.1 → 31.1 | 75.2 (0.390) → 40.5 (0.390) |
| Spirit Well | 0.428 → 0.426 | 21.7 → 21.9 | — |
| Power Drum, rig 0 (gallows) | 0.560 → 0.556 | 25.5 → 23.4 | 78.6 → 63.4 (glint only) |
| Power Drum, rig 1 (twin) | 0.546 → 0.560 | 25.9 → 30.7 | 77.6 → 54.6 |
| Power Drum, rig 2 (raised) | 0.533 → 0.547 | 40.0 → 45.8 | 78.6 → 63.4 |
| Power Drum, rig 3 (cairn) | 0.576 → 0.641 | 58.1 → 42.8 | 78.6 → 63.4 |

The other peoples' HQs and barracks, for reference: edge between 0.28 and 0.60 (Empire 0.37/0.33, Night Elms 0.28/0.51,
Council 0.51/0.54, Rimeswarm 0.40/0.60, Company 0.48/0.30), and specks between 15 and 60 per 1000 px. The Gnash buildings sat
inside that range already. Per sprite, the clutter was never in any one building; it was in what a base of them adds up to.
The drums show it most: each drum sprite lost its 12×12 hide, so its area shrank, and the same few beaters and tusks
count for more per px. Their per-sprite numbers barely move, but the field of drums changes a lot (below). The Blossom's
specks rose because each of its nine shards now ends in a 2 px glint: these are the glowing points the brief asks for.

**In a real game** (`scene.py`: the same measures over the px that change when the base's buildings are lifted off, 3×, sampled to art px; the screen grade applied):

| Scene | edge | specks /1000 px | lime C* (share) |
|---|---|---|---|
| Packed red base, winter, day (the review's scene: 10 drums, towers, war buildings) | 0.495 → 0.458 | 33.6 → 32.0 | 57.6 (0.030) → 28.7 (0.005) |
| Packed, winter, night | 0.536 → 0.505 | 36.5 → 37.1 | 48.1 (0.043) → 30.7 (0.011) |
| Packed, vale, day | 0.478 → 0.433 | 32.0 → 30.5 | 57.2 (0.029) → 28.7 (0.005) |
| base-plate mid plot, vale, day | 0.423 → 0.398 | 27.0 → 24.2 | 51.9 (0.018) → 28.7 (0.004) |
| base-plate mid plot, vale, night | 0.492 → 0.487 | 35.5 → 32.5 | 41.9 (0.015) → none over C\* 25 |
| base-plate start (the Yurt), vale, day | 0.387 → 0.383 | 24.2 → 24.3 | 37.6 → 28.7 |

The other peoples' mid plots by day, for reference: Empire 0.333, Night Elms 0.367, Council 0.456, Company 0.460,
Rimeswarm 0.580.

## Sheets (before on top or left)

- `packed-winter-{1x,3x,4x}-day.png`, `packed-winter-{1x,3x}-night.png`, `packed-vale-3x-{day,night}.png`: a red base packed
  the way the AI grows one, the review's scene.
- `six-vale-{start-3x,start-1x,mid-1x}-{day,night}.png`: the six peoples' bases side by side, from `tools/audit/base-plate.mjs`.
- `gnash-vale-{mid-3x,start-4x}-{day,night}.png`: the Gnash mid-game plot and the Yurt.
- `sprites-{1,2,3}.png`: every Gnash building's baked sprite, red side, 3×.

## Verdict by eye

- **The floating flag is fixed.** No Gnash pole ends in the air now. I scanned the other peoples' sprites for poles that end above their ground and checked the suspects at 5×. The Company's and the
  Empire's mine and market flags stand on rock, roof or ground, and none floats.
- **The packed base reads calmer.** It is a row of drums on frames, each with its band of colour, instead of a wall of red
  flags with green sparks over it. By day the Bitterium reads as dull jade crystal with bright tips. At night the base is
  lit by its lamps and a few green points instead of a green wash.
- **Still open.**
  - The drum frames are still a lattice of poles when ten stand shoulder to shoulder. Fewer rigs, or lower frames, would be
    the next step.
  - The warm star-points at the drums' feet at night were there before this change and come from elsewhere.
  - At night, Bitterium now shows as points only. If the director wants more green at night, the lit band could take the
    `X[3]` step back on the Temple's crown alone.

## Gates

- typecheck passes and `npm test` passes 235 of 235, including the building role check (`bsil`, `bread`, `bshape`).
- The stature table is unchanged.
- teamcheck flags 0 of 156 before the merge of main. After the merge, it flags only the seat 1 vs 5 night sprites already flagged on main.
- smoke passes.
- Perf A/B (`perf-scene --night`, 600 units): main 50.7 fps, 49 draws; this change 53.0 fps, 48 draws. That is the same within noise.

## Second pass (the director's review of 2dd109d)

The `-r2` sheets put the first pass (2dd109d) on the left or top and the second on the right or bottom.

### Empty frames

With the hides gone, the twin rig's crossbar and the gallows had nothing hung in them, and they read as unfinished scaffolds.

- **Twin rig:** trimmed to its two drums. The charged rod is now driven into the ground between them.
- **Gallows:** hangs a hide of the Brotherhood's own smoked leather (`SMOKED`, hero/horn.ts, now exported). The leather is not team colour.
- **Drum band:** at least 5 rows on every rig, so the raised drum's team share rose from 6.5% to 10.8%.

Team share per rig (px that change with the seat):

| Rig | Team share |
|---|---|
| Gallows | 11.3% |
| Twin | 20.9% |
| Raised | 10.8% |
| Cairn | 19.6% |

### Bitterium reads as moss

The first pass put every step but the glint under lighting.ts's MAGIC band. In the graded game that came out a dull grey-green, and after dark only points glowed. Now:

- **The body (three lower steps)** is a middle green, still under the band, so it does not glow.
- **The lit step (`0x94e05a`)** and the glint sit in the band. Crystal shows a bright lit face or core inside a duller mass, and at night that lit face glows, not the whole mass.
- **The Refinery vat** has a bright core in a muted pool.
- **Lamps** are lit through.

Bitterium chroma, measured in the review's packed red base, graded, 3×, buildings only:

| Scene | lime C* (share), before r1 → r1 → r2 |
|---|---|
| Winter, day | 57.6 (0.030) → 28.7 (0.005) → 40.4 (0.016) |
| Winter, night | 48.1 (0.043) → 30.7 (0.011) → 35.7 (0.024) |
| Vale, day | 57.2 (0.029) → 28.7 (0.005) → 40.5 (0.016) |

On the raw sprites, Bitterium C* went from 67–80 to 35–63, and is now 49–68.

`bitterium-{vale,winter}-{1x,3x}-{day,night}-r2.png` sets the foe's Refinery, Bitter Blossom, field and drum beside a gold mine and the Council's conduit and cistern (ley glow).

- **By day:** the Bitterium reads green and is the Gnash's at a glance at 1× and 3×. It is still well under the field's own lime and the old paint.
- **At night:** the Blossom's heart and lit faces glow and throw a green pool. The vat's core glows too, though the night grade lifts it to a pale green-white.
- **Beside the others:** it sits apart from the mine's gold and the ley's cyan.

Edge density and specks are unchanged within noise (sprite table above; the drum rigs' edge fell 0.01–0.07).

### Gates (second pass)

These ran on the tree merged with origin/main at 0065d79, which includes 262deca's teamcheck.

- typecheck and `npm test` pass 237 of 237, with the role check at 0.
- The stature table is unchanged.
- teamcheck flags 7 of 156: only the 7 seat 1 red vs seat 5 orange pairs already known on main, all of them units. It flags no building.
- After merging origin/main at 88ae381e, where the red/orange fix has landed, teamcheck flags 0 of 156.
- smoke passes.
- Perf (`perf-scene --night`, 600 units): 0065d79 56.7 fps, 50 draws, GPU 1.07 ms; this change 54.8 fps, 51 draws, GPU 1.12 ms. That is noise: this change only touches sprite art.
