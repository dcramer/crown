# Round 9: night and the ley storm

The brief: night and the ley storm were too dark (the review's night and night-storm shots measured 32–48 of 255
against about 104 by day). A raging storm at night showed no weather at all. The "Night Falls" tip promises lit
torches, but the hall stood dark.

## What changed

- **The night grade** (`src/render/Renderer.ts`). The land's moonlit value is about seven tenths of its day value with
  a small floor (`0.02 + 0.68·lum`). Before, it was 0.3 to 0.6 of the day value. Night now comes from a cooler, bluer
  cast and less colour (45% of a material's own chroma instead of 60%), not from darkness. Units take half the night
  grade instead of 60%.
- **Buildings out of the land's grade.** A building's body now writes frame alpha 0.875 (`tagPaint` in
  `pixel/sprites.ts`), and the grade reads that as a building. At night a building's darks get a floor and it keeps a
  fifth more of its own light, so a hall no longer sinks to a black block.
- **Lamps on every built work** (`render/Sky.ts`). Each built building of every people gets a lamp at its door in that
  people's own light: amber for the Empire, the Gnash and the Company, ley for the Council, violet for the Rimeswarm.
  It goes into the existing light map, so it costs no draw call. A lamp's core now adds a little light of its own, so
  lamplight on dark timber reads as warm. Before, a lamp could only multiply the timber's own dark colour.
- **The Night Elms' light is moonlight** (`pixel/lighting.ts` `ELMS_LIGHT`). Their halls, their art's hearth lights
  and their soldiers' lamps are pale lavender. Before, their halls threw an amber pool.
- **The ley storm reads as weather.**
  - Rain is drawn in the grade pass, so it costs no draw call. It is two layers of slanted 1-px streaks, anchored to
    the ground so it doesn't slide with the camera. A gathering storm drizzles; a raging one pours. The streaks are
    lighter than dark ground and darker than snow, so they read on both.
  - The violet bruise darkens less, at night above all: the night tint is (0.9, 0.78, 1.24) and the day tint is
    (0.76, 0.64, 1.0), against 0.66 of the value before.
  - A lightning flash at night now lifts most of the night off the field for an instant, so it lights the land.
    Before, it only brightened the dark.

## Numbers

These come from `node tools/audit/night-read.mjs` at 1920×1080 with the HUD hidden. Scenes are staged and held still.
Each map stages a mixed fight beside each side's works, then shows the local hall's yard (`base`), at 4× unless the
row says 1×.

- `mean` is the luma of the whole frame (0–255).
- `figure ΔE` compares each unit body pixel with the mean ground within four art pixels (CIE76).
- The fights differ a little between the before and after runs because the sim ran in real time before staging. The
  grade is what changed.

| scene | mean | ground | units | figure ΔE |
|---|---|---|---|---|
| vale-day | 69 → 69 | 70 → 70 | 67 → 65 | 42.7 → 42.5 |
| vale-night | 45 → 59 | 44 → 58 | 87 → 88 | 35.3 → 35.5 |
| vale-daystorm | 48 → 52 | 48 → 52 | 64 → 62 | 47.6 → 45.2 |
| vale-nightstorm | 32 → 53 | 30 → 52 | 84 → 85 | 38.4 → 39.8 |
| vale-nightflash | 61 → 102 | 59 → 102 | 125 → 131 | 55.6 → 65.1 |
| vale-night-1x | 42 → 55 | 42 → 55 | 82 → 82 | 35.5 → 35.0 |
| vale-nightstorm-1x | 29 → 49 | 29 → 49 | 79 → 79 | 38.7 → 38.9 |
| vale-base-day | 113 → 113 | 114 → 114 | 76 → 76 | 42.2 → 42.1 |
| vale-base-night | 68 → 85 | 68 → 86 | 96 → 97 | 34.6 → 36.4 |
| vale-base-nightstorm | 47 → 76 | 47 → 77 | 92 → 93 | 37.2 → 40.9 |
| march-day | 68 → 68 | 68 → 68 | 66 → 66 | 39.6 → 39.0 |
| march-night | 45 → 58 | 44 → 58 | 90 → 92 | 31.5 → 31.1 |
| march-daystorm | 47 → 52 | 47 → 52 | 63 → 64 | 41.3 → 38.7 |
| march-nightstorm | 32 → 52 | 30 → 52 | 86 → 88 | 34.6 → 34.8 |
| march-nightflash | 60 → 101 | 59 → 100 | 129 → 137 | 50.4 → 56.8 |
| march-night-1x | 36 → 47 | 35 → 48 | 92 → 94 | 36.0 → 35.0 |
| march-nightstorm-1x | 25 → 43 | 25 → 43 | 89 → 91 | 38.6 → 37.6 |
| march-base-day | 66 → 66 | 67 → 67 | 75 → 76 | 44.4 → 46.0 |
| march-base-night | 43 → 57 | 43 → 57 | 99 → 100 | 39.8 → 38.8 |
| march-base-nightstorm | 30 → 51 | 30 → 51 | 95 → 97 | 42.2 → 40.1 |
| winter-day | 153 → 153 | 158 → 158 | 67 → 69 | 42.2 → 42.4 |
| winter-night | 102 → 112 | 104 → 114 | 87 → 90 | 32.0 → 33.5 |
| winter-daystorm | 107 → 115 | 110 → 118 | 73 → 68 | 44.2 → 45.6 |
| winter-nightstorm | 72 → 100 | 73 → 101 | 85 → 88 | 34.1 → 40.0 |
| winter-nightflash | 127 → 190 | 128 → 194 | 131 → 135 | 60.7 → 49.6 |
| winter-night-1x | 82 → 94 | 82 → 94 | 88 → 91 | 34.7 → 35.2 |
| winter-nightstorm-1x | 57 → 84 | 57 → 84 | 88 → 91 | 37.3 → 40.7 |
| winter-base-day | 129 → 129 | 130 → 130 | 72 → 72 | 39.6 → 39.8 |
| winter-base-night | 85 → 96 | 85 → 97 | 92 → 93 | 36.0 → 33.5 |
| winter-base-nightstorm | 59 → 86 | 59 → 86 | 89 → 89 | 40.2 → 35.1 |

- **Day:** unchanged (equal to the decimal).
- **Night:** about 0.75 to 0.85 of the day's value now, against 0.6 to 0.65 before.
- **Night storm:** roughly 0.9 of night, against 0.7 before. It now reads as rain and a bruise, not black.
- **Teamcheck:** 156 sprites, 0 flagged.

## Verdict by eye

- **Night.** It reads as a cool, moonlit field at 4× and at 1×, like WC2's night: blue-grey and drained. Units stand
  off it, with team colour holding.
- **Storm.** A night storm is unmistakably weather: rain, a violet cast, and a flash that lights the field.
- **Lamps.** Every people's built works show a lamp at the door in their own light. A Crown hall's facade is
  warm-lit, and the Elms' halls glow lavender.
- **Weaker spots:**
  - Figure ΔE barely moves at night. Units are already lifted brighter than the ground, so the gain is in the ground,
    not the separation.
  - On the Winterfold's Rimeswarm yard (dark creep on snow) it falls from 36 to 34 at night and from 40 to 35 in the
    storm.
  - A flash on snow nearly whited out the field for its quarter second (190 mean). The follow-up below caps it.

## Still open

- **The Mire by day.** The review's Mire shot (`47_mire_company_start.png`) is the swamp by day at 0:03 (mean 64),
  not night. Its darkness is the swamp palette and the fog of war, which belong to terrain, not the night grade.
- **The title's live backdrop at night** was not captured: the backdrop game isn't exposed to scripts. It shares this
  grade, and the title renders as before.
- **The war table** draws on its own canvas and is unaffected (checked over a night storm).
- **The rain's cost:** see the follow-up below (`perf-scene --storm`).

## Follow-up: the flash capped, the lamps lit

The coordinator asked for two fixes after the first pass. The lightning flash on snow nearly whited out the screen.
The lamps were too faint: the Crown hall was still a dark block with a small glow at its door.

### The flash

- The flash now eases on bright ground, as the firelight does (b7e22f2): its lift falls by up to three quarters
  between luma 0.3 and 0.8.
- It is then capped: no pixel goes above the brighter of 0.8 and its own value before the flash, so a flash never
  makes anything whiter than it was.
- The table shows the flash's peak frame (`dayflash`, `nightflash`: storm plus a full flash, the bolt's first frame).
  `>220` and `>240` are the shares of the frame above those lumas.

| scene | mean | >240 % | >220 % |
|---|---|---|---|
| winter-dayflash | 188 → 167 | 0.52 → 0.02 | 31.13 → 0.12 |
| winter-nightflash | 190 → 168 | 0.54 → 0.00 | 29.32 → 0.09 |
| waste-dayflash | 117 → 117 | 0.35 → 0.01 | 0.45 → 0.09 |
| waste-nightflash | 135 → 134 | 0.32 → 0.00 | 0.49 → 0.07 |
| vale-dayflash | 93 → 93 | 0.33 → 0.00 | 0.44 → 0.09 |
| vale-nightflash | 102 → 102 | 0.32 → 0.00 | 0.47 → 0.07 |

- On the Winterfold a flash took a third of the screen over 220. Now it takes a tenth of a percent: the snow goes
  lavender, not white.
- On darker ground the flash is as bright as before. Its figure ΔE (units against the ground) stays at 52–63.
- Calm and storm frames are unchanged.

### The lamps

All of this is in the light map, at no draw-call cost (`render/Sky.ts`, `render/Renderer.ts`).

- **The yard.** Every built work lights the ground in front of it: peak 150, centred at `cz + 0.9·size`. The old
  pool was peak 70, round the footprint.
- **The face.** The door lamp lights the lower walls. The lamp's own glow is stronger on a building's face
  (`0.15 + 0.12` on building pixels), so the lit wall reads as lit.
- **The flame.** Each built work has one light-map texel at full strength beside its door. Pools now stop at 228
  (`POOL_MAX`), so a full texel can only be a lamp.
  - The grade draws a small flame inside that texel's 8×8 art-pixel square: a 3×4 teardrop in the light's own colour
    with a white heart, a flickering tip and a dithered halo.
  - Its colour is amber for the Empire, the Gnash and the Company, ley for the Council and moonlight for the Elms.
  - There is no flame for the Rimeswarm, whose flesh keeps no lamp, nor for a dark Gnash defence.
  - A work in the fog shows no flame, and a unit passing in front hides it.
- **Crisp light.** The light map is now read at each art pixel's centre, so pool steps and the flame's edge fall on
  the art grid.

### The rain's cost

`perf-scene --storm` holds a ley storm raging through the window: rain, cast, bolts and their bursts.

- **Before the hash change** (night storm, the pre-round build without rain against this one): GPU 1.56/1.53 ms
  against 2.02/2.17 ms, about +0.55 ms, mostly the rain's six `sin()` hashes per pixel.
- **The fix:** the rain now draws its three numbers per cell from one arithmetic hash. After it: GPU 1.54/1.52 ms
  against 1.50/1.87 ms, so +0.15 ms on average, within the noise of a machine at load 60. Draws are unchanged
  (43–51 on both).
- **Calm night** (this round's first pass against the follow-up): 84.5 against 93.2 fps, GPU 1.23/1.55 ms against
  1.57/1.53 ms, draws 44–49 on both. No cost measurable.

### Verdict by eye

- At 4× each built work shows a small flame by its door, a warm-lit lower wall and a pool on the ground before it.
  At 1× the lamps read as warm points with pools across a base.
- The Elms' lamps are moon-white, the Council's sea-green.
- A flash on snow is a lavender lift, not a white-out.
- Still open: the hall's roof stays dark, as lamplight from the door would leave it. A building whose door is off
  centre gets its flame beside its middle, not its door.

## Sheets

Before is on the left of each sheet:

- `vale.png`: night, night storm, the hall's yard at night and in a night storm.
- `mire-winter.png`: the Drowned March and the Winterfold.
- `day-storm-flash.png`: day (unchanged), day storm, night flash, night storm at 1×.
- `bases.png`: every people's hall and works at night.
- `nightstorm-hud.png`: the after with the HUD, the review's shot 53 scene.
- `flash.png`: a flash's peak on the Winterfold and the Cinderwaste, by day and at night (follow-up).
- `lamps.png`: every people's base at night, 4× (follow-up; before is the first pass).
- `lamps-crown-4x.png`: the Crown hall at night, full size (follow-up).
- `lamps-1x.png`: five peoples' bases at night at 1× (shown 2×, nearest), before and after (follow-up).
