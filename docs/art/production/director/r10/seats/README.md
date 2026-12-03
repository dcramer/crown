# Round 10: seats 1 (red) and 5 (orange) at night

**Brief.** Red and orange were the closest pair of seats at night on 154 of 156 sprites (median ΔE 20). Seven Gnash
and Thornwild units fell under teamcheck's ΔE 15, the Thornwild caster lowest at 13.6. In a game of three or more
sides, those two sides couldn't be told apart in a night fight.

**Cause.** In CIELAB, the orange ramp's mid steps sat only 10 to 13° of hue from red's (red h37, orange h50 to 53),
and only 0 to 14 apart in lightness. The night grade (`render/Renderer.ts`, round 9) keeps tagged team paint at full
colour and lifts red's value (`redTeam`), which brought the red up to the orange's lightness. Orange isn't in that
band, so it gets no lift.

**Fix** (`src/pixel/palette.ts`):

- `TEAM_RAMPS[5]` turns 17° of CIELAB hue toward amber and gets 5 L lighter. The new ramp is
  `#432309 #6e3b00 #a35900 #d07c00 #e9a31c #f6ce6b`, with mid steps at h65 to 69.
- The aim was the midpoint between red (L39, h40 as graded) and the lemon seat 2 (L74, h88). Amber lands at L58,
  h62, apart from both in hue and in lightness.
- `TEAM_CSS[5]` changes from `#e06a18` to `#e07e0b`. It sits at the sprites' graded hue: seat 5's median offset
  from its chip is now −3°, where the old chip would read −10°.
- Red is unchanged. It is the art pack's own (`mw.ts` keeps seat 1's paint as drawn), and moving amber alone
  cleared the bar with room to spare.

**Every place a seat colour is drawn reads `palette.ts`.**

| Where | Source |
| --- | --- |
| Unit and building bakes, banners, porters | `Pix.ts` / `mw.ts`, `TEAM_RAMPS` |
| Team rings and night rims | `unitBatch.teamNight`, `TEAM_RAMPS[t][3]` |
| Title seat shields | `TEAM_RAMPS` |
| Lobby and council chips, HUD, minimap, war table, end graphs, pings | `TEAM_CSS` |

Nothing hard-codes the old orange. Selection marks use relation tones (own, ally, enemy), not seat colours.

## Numbers

Teamcheck (`node tools/audit/teamcheck.mjs --url … --json`): **7 flagged → 0** of 156. Seat 5's ΔE against each
sprite's own body (bronze, ochre, thatch, brass) is at worst 27 by day, on the Council workshop, against the bar of
20. The lemon seat's worst is also 27.

Each seat pair's minimum ΔE over the 156 sprites (the mean of a seat's team pixels, graded):

| seats | day before | day after | night before | night after |
| --- | --- | --- | --- | --- |
| 1-5 | 18 | 28.3 | **13.6** | **25.8** |
| 0-4 | 32.5 | 32.5 | 31.7 | 31.7 |
| 4-6 | 36.4 | 36.4 | 37.6 | 37.6 |
| 0-6 | 42.5 | 42.5 | 48.2 | 48.2 |
| 0-7 | 45.3 | 45.3 | 53 | 53 |
| 2-5 | 49.3 | 30.7 | 48.1 | 28.4 |
| 1-6 | 48.7 | 48.7 | 49 | 49 |
| 3-7 | 52.5 | 52.5 | 51 | 51 |
| 2-3 | 55.4 | 55.4 | 57.5 | 57.5 |
| 1-2 | 60.6 | 60.6 | 58.8 | 58.8 |
| 0-1 | 67.7 | 67.7 | 75.3 | 75.3 |
| 5-6 | 69.8 | 76.5 | 68.2 | 74.5 |
| 6-7 | 68.8 | 68.8 | 70.1 | 70.1 |
| 1-7 | 72.8 | 72.8 | 77.9 | 77.9 |
| 4-7 | 76.1 | 76.1 | 76 | 76 |
| 2-7 | 81.1 | 81.1 | 81.3 | 81.3 |
| 1-4 | 83.1 | 83.1 | 85.4 | 85.4 |
| 5-7 | 89.1 | 82.9 | 90.8 | 84.3 |
| 1-3 | 90.2 | 90.2 | 93.4 | 93.4 |
| 3-5 | 92.8 | 79.3 | 94.7 | 81.4 |
| 2-6 | 99.9 | 99.9 | 97.4 | 97.4 |
| 0-5 | 98.4 | 99 | 105.8 | 106.2 |
| 0-3 | 100.4 | 100.4 | 100.1 | 100.1 |
| 4-5 | 105.3 | 110.7 | 104.8 | 109.6 |
| 0-2 | 110.4 | 110.4 | 113.2 | 113.2 |
| 3-6 | 113.5 | 113.5 | 113.1 | 113.1 |
| 2-4 | 130.2 | 130.2 | 128.3 | 128.3 |
| 3-4 | 131.4 | 131.4 | 130.3 | 130.3 |

Perf A/B (`perf-scene --night`, main → this) is level, since it's a colour change: 53.9 → 55.0 fps, 44 → 53 draws,
GPU 1.04 → 1.13 ms.

## Sheets (before on top or left)

- `teamcheck-sheet-before-after.png`: the seven flagged units, all eight seats by day and at night, cut from
  teamcheck's `--sheet`. Units are at 3×.
- `fight-{day,night}-4x.png`: a staged fight on the Crowned Ring (`?play=1&map=ring&n=8`). It has a row per Gnash,
  Thornwild and Crown kind, with seats 1, 5 and 2 interleaved along each row, at 4×.
- `fight-{day,night}-1x.png`: the same scene at 1×, enlarged 2× nearest-neighbour to read.

**By eye.** Before, at night, the Thornwild robes and wardens of red and orange were one colour at 1×. After, amber
reads as its own side at 4× and at 1×. Amber and lemon are closer than red and orange were, but stay apart by eye:
amber is orange-gold, lemon is a green-leaning yellow, and lemon is lighter.
