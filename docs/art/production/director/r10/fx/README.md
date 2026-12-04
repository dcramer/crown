# Round 10: combat effects are noise at scale

**The problem (fourth review, `c-fight-noise.png`, `83-big-fight-4x.png`, `86-big-fight-4x-late.png`).** An ordinary
fight read as "a cloud of arrow dots and gold rings". Arrows landed as clouds of pale dots, and gold rings and crosses
stacked into confetti on the line.

**The rule.** One clear mark per event, and fewer, quieter marks as the fight grows.

## What a fight spawned (main at ebead5a, before any change)

These were counted in the review's own scene: 64 against 64, Empire against Gnash, on the Vale at 4× by day. Each
side has three footmen, two archers, a rider, a Monk with his mending on, and an engine in every eight. The window is
the 4.6 s of game time after first contact. Every `Effects` call is counted, nested ones included
(`tools/audit/fx-noise.mjs`).

| source (file) | calls/s | what each one made |
|---|---|---|
| `kick` (Unit.move: riders, engines, charging feet) | 219 | 2 dust puffs |
| `streak` (Combat.update, per arrow, per 1/30 s step) | 104 | a pale dot held 0.4 s, plus half the time a fleck of colour. This was **the cloud of dots**. |
| `shotTrail` (stones and shot in flight) | 54 | 30% of the time a smoke puff, which is a mesh and a draw of its own |
| `hit` (every melee blow **and every arrow landing**) | 19 | the striker's flare (the Empire's is a **gold cross**), a spray sprite, 3 glows, 6 blood droplets, half a dust puff, half a stain. Arrows that missed still did all of it on the ground. |
| `shock` (from `healSwirl`) | 11 | a sun ring 2.2 wide in Empire gold: **the gold rings with crosses** |
| `healSwirl` (Sun's Mercy: the target and up to 4 beside it) | 10 | 26 gold motes and that ring, for every unit healed |
| `spellCast` (heal) | 2.4 | a halo on the Monk, a sun-cross on the target, a 2-tile ring |
| `death` / `explosion` | 2.6 / 1.3 | a fall's light, and a blast with its debris |

Other sources of gold marks found:

- **Last Contract** (`ultimateFx.ts follow`): every 0.8 s for 10 s it drew a 5-tile ledger ring and a gold glint (a
  four-pointed star) over every unit she covered. That came to 29 glints a second over a 24-man company.
- **Moonwell mending** (`Elms.ts`): every second, every Night Elf it topped up got the gold swirl and an Empire-gold
  ring.

These were checked and are not part of the noise:

- the status marks (`statusMarks.ts`): one quiet mark at the feet and one over the head, read as state, never
  stacked;
- the Ward dome (`Wards.ts`): none in a field fight;
- the selection brackets: the captures select nothing, and `SelectMarks.ts` is off limits to this brief.

## What changed

1. **Arrows** (`fx/Shots.ts`, `core/Combat.ts`, `Effects.arrowHit`). An arrow or spear in flight is now **one
   stroke**: the shaft, then a 1-pixel line trailing straight off its tail along its heading. The line is pale near
   the head, dimmer behind, and broken toward the bow. It is drawn in the same instanced batch as the shot, so it costs
   no draw and no particles. The per-step dot (`streak`) is gone.
   Where it lands: on a body or a wall, one small spray of what it struck (blood, sparks, ichor, splinters, chips),
   with no striker's flare. On the ground (a miss), a pinch of dust, as a minor effect. Combat now tells the view
   whether the shot struck. The damage rule is unchanged.
2. **Rings and crosses.**
   - `healSwirl` lost its ring and half its motes (26 → 12). Each spell's ring already marks its reach once.
   - The Moonwell's repeat tick is now `healSwirl(pos, true)`: 5 motes, as a minor effect.
   - Rings no longer stack (`spellFx.ts Rings.add`). A ring is skipped while a young ring of the same look and about
     the same size sits on the spot.
   - Last Contract and Double Pay mark the units they cover **once, as called**. After that, only her reach pulses,
     every 2.4 s (a 1.6 s ring), so it never overlaps itself.
3. **Scale budget** (`Effects.ts`: `din`, `keep`, `seen`). `din` counts the blows, arrows landing and falls in view
   over the last second. It decays with a one-second time constant, so it reads as events per second.
   - **Minor effects** each show one time in din/8 once din passes 8. These are dust, droplets, sparks, a blow's
     glow pop, kicks, shot smoke, missiles' smoke and sparks, and repeat ticks. Their count levels off however big the
     fight grows.
   - **A blow's own mark** (flare and spray) thins the same way past 24.
   - **Never thinned:** deaths, blasts, spells, Ultimates.
   - Short-lived combat effects outside the view (plus 4 units) aren't made at all.
   - All of this is presentation only: `Math.random`, nothing read back by the sim.
4. Melee blows themselves keep their flare and spray. A small fight shows every one, with 3 droplets instead of 6.

## Measure

`tools/audit/fx-noise.mjs` stages the fight on open ground with the HUD hidden. It steps 8 frames 0.2 s apart from
contact and counts 3 s more. Each frame is shot three ways: as drawn, with every effect hidden, and with ground marks
also hidden. `tools/audit/fx-cover.py` gives the share of the fight's screen box that effects change.

Two caveats on these numbers:

- **The scenes match between builds but aren't bit-identical.** The AI's opening steps before the pause draw on the
  same dice as the fight.
- **The 1× cover is not a measure.** The camera moved a pixel between the twin shots, so the whole frame differs. Judge
  1× from the sheets.

| scene | effect sprites alive, mean (most): main → after | rings alive | effects cover of the fight box, mean (worst): main → after |
|---|---|---|---|
| big-crown-horn-day-4x | 683 (1160) → 282 (533) | 8 (26) → 2 (7) | 2.46% (3.00%) → 1.62% (2.19%) |
| big-crown-horn-day-3x | 688 (1158) → 285 (539) | 8 (26) → 3 (7) | 2.48% (2.96%) → 1.51% (1.87%) |
| big-crown-horn-day-1x | 599 (920) → 241 (400) | 5 (11) → 2 (4) | 54.90% (57.11%) → 52.23% (55.20%) |
| big-crown-horn-night-4x | 459 (827) → 269 (512) | 2 (11) → 1 (4) | 1.14% (1.32%) → 0.99% (1.36%) |
| big-crown-horn-night-3x | 466 (683) → 272 (483) | 2 (6) → 1 (4) | 1.17% (1.57%) → 1.00% (1.32%) |
| big-crown-horn-night-1x | 521 (889) → 271 (390) | 5 (16) → 1 (3) | 49.59% (55.27%) → 45.49% (56.59%) |
| small-crown-horn-day-4x | 66 (165) → 40 (74) | 0 (4) → 0 (1) | 0.76% (0.94%) → 0.62% (0.93%) |
| small-crown-horn-day-3x | 67 (161) → 44 (87) | 0 (4) → 0 (1) | 0.81% (1.12%) → 0.74% (0.92%) |
| small-crown-horn-night-4x | 51 (109) → 39 (64) | 0 (0) → 0 (0) | 0.46% (0.63%) → 0.37% (0.66%) |
| small-crown-horn-night-3x | 50 (91) → 40 (57) | 0 (0) → 0 (1) | 0.52% (0.75%) → 0.39% (0.55%) |
| mirror-crown-crown-day-4x | 257 (423) → 142 (210) | 3 (8) → 1 (1) | 2.44% (3.72%) → 1.41% (2.12%) |
| mirror-crown-crown-day-3x | 254 (437) → 134 (179) | 3 (8) → 1 (1) | 2.44% (3.73%) → 1.39% (1.90%) |
| coin-coin-crown-day-4x | 240 (341) → 94 (110) | 3 (5) → 1 (2) | 5.10% (8.15%) → 2.39% (5.92%) |

Calls per second after, in the review's scene (big, day, 4×):

- `kick` is 224 calls but now makes about 1 in 8 (dirt alive 298 → 122);
- `hit` is 8.8 and `arrowHit` 9.7 (together the 19 before);
- `shock` is 1.3, from blasts only;
- `healSwirl` is 6.9, at 12 motes and no ring.

In the Last Contract scene, `spellImpact` (the glints) fell from 29.1/s to 0, past the one volley as she calls it.

**Perf, 600-unit night fight (`tools/perf-scene.mjs --night`, real GPU, three runs each, two A/Bs):** effect sprites alive about 1,970 → 510 (most 2,635 → 923); effects 0.56 → 0.35 ms a frame (mean of six runs each); draws up to 43–54 → 42–47 (bar: 400). Frame rate was noise on a machine at load 75–97: 50.6 → 47.7 fps in the first A/B and 51.7 → 55.1 in the second, order swapped (51.2 → 51.4 over all six). The gap in each tracks the sim step, which this change only lightens (no more per-arrow streak record).

## Verdict by eye

- **Arrows.** A volley reads as strokes in the air, each a shaft with a line behind it, at 4×, 3× and 1×, by day and
  at night. The dot clouds are gone. A hit is a small spray; a miss is nothing, or a pinch of dust.
- **Rings.** In the ordinary fight (`mirror-…`, `detail-1to1.png`), the stacked gold circles and crosses are down to
  one ring for each heal, with its sun-cross on the target. Last Contract shows a column, one glint over each man as
  she calls it, and a slow pulse of her reach. It is still unmistakable, and no longer confetti.
- **The small fight** (10 against 10) is almost unchanged. Every blow still shows its flare and spray, and the extras
  are all there. Each event reads.
- **The big fight.** Dust and droplets level off, so the flares, falls and blasts stand out of a quieter field.

## Still open

- ~~**The Empire's blow flare is a gold cross.**~~ Fixed in round 2, below.
- ~~**Heal rings.**~~ Fixed in round 2, below.
- **The death shafts.** The Empire's death is a shaft of light, the yellow verticals in `83-big-fight-4x.png`. It was
  left at full strength as the brief asks.

## Files

- `big-crown-horn-{day,night}-{4x,3x,1x}.png`: the review's 64 against 64. Before (main) is on top, after below; 8
  frames each, 0.2 s apart.
- `small-crown-horn-{day,night}-4x.png`: 10 against 10.
- `mirror-crown-crown-day-4x.png`: the ordinary fight, Empire against Empire, Monks healing.
- `coin-coin-crown-day-4x.png`: Last Contract called as the lines meet.
- `detail-1to1.png`: 1:1 crops at 4×, before on the left. Rows: arrows in flight, heal rings, Last Contract.

## Round 2: the Empire's blow, and the heal ring

The director's notes on b000877b: the Empire's blow flare still read as a gold cross, a targeting mark and not a hit;
and the heal ring was too much at 4×.

**What changed.**

- **The Empire's blow** (`factionFx.ts`) is now an impact in steel and bone, two frames and gone (0.2 s against 0.4):
  - a short bright nick along the line of the blow, with a fleck of bone kicked off it;
  - then a few flecks of steel and bone falling away.

  Its pop and ember (`Effects.hit`) are steel too. Gold stays for crowns and holy light: the Monks' bolts and the
  death shafts are unchanged.
- **Every people's blow was checked for the cross shape** (`blows-atlas-r2.png`, before on the left, 4× nearest):
  - **the Company:** the white star through the powder flash is gone, and the glints are single sparks, not little
    crosses;
  - **the Rimeswarm:** the opening cross is now a violet knot;
  - **the Council:** the vertical line through the ley square and the four ticks at its quarters (a reticle) are gone;
  - **sparks off steel** (the spray under any blow on mail or plate) opened with a small white cross; it is now a fleck
    kicked one way;
  - the Gnash's bursts and the Elms' thorns were never crosses.

  `cross()` and `slash()` are deleted, since nothing draws them now.
- **The heal** (`spellFx.ts`, `Effects.healSwirl`):
  - its ring is a new faint style: one dim pixel line, dashed, one step off the dark end of the holy ramp. It has no
    rays, no first-instant flash and no rim, makes one pass in 0.7 s (against 1.1) and leaves nothing behind;
  - the sun-cross on the target is gone;
  - the mend on each healed man is 8 motes, not 12, at about three quarters the brightness and a shorter life.

  The Monk's own halo (the cast) is unchanged.

**Numbers.** Main is e2ea6714 (with b000877b), and after is the same plus this change. The scenes and seeds are the
same; `fx-noise.mjs` then `fx-cover.py`.

| scene | effect sprites alive, mean (most): main → after | rings | effects cover, mean (worst): main → after |
|---|---|---|---|
| big 64 v 64, day 4× | 260 (388) → 242 (322) | 2 (4) → 1 (3) | 1.38% (1.80%) → 1.39% (1.76%) |
| mirror, Empire v Empire, day 4× | 125 (210) → 106 (160) | 1 (2) → 1 (3) | 1.93% (2.85%) → 1.33% (1.54%) |
| small 10 v 10, day 4× | 53 (106) → 42 (61) | 0 (1) → 0 (1) | 0.70% (0.99%) → 0.68% (0.91%) |
| small 10 v 10, night 4× | 42 (68) → 40 (60) | 0 (1) → 0 (1) | 0.41% (0.70%) → 0.37% (0.54%) |

The bar was the big fight at or below round 1's 282 sprites and 1.62% cover, and it holds: 242 and 1.39%. The
mirror fight, where the Monks heal most, loses a third of its cover. That cover was the heal rings.

**Perf** (`perf-scene.mjs --night`, real GPU, four runs each, two A/Bs with the order swapped, load 59–152):

| | main | after |
|---|---|---|
| effects, ms a frame (each run) | 0.23, 0.33, 0.28, 0.29 (mean 0.28) | 0.25, 0.22, 0.27, 0.30 (mean 0.26) |
| draws, most | 42–49 | 44–52 |
| effect sprites alive | about 500 | about 500 |
| fps | 52.2 | 55.2 |

The fps difference is noise from the machine's load.

**Teamcheck** (`tools/audit/teamcheck.mjs`, dev server on e2ea6714 plus this change): 156 sprites checked, 0 flagged.

### Files (round 2)

- `detail-1to1-r2.png`: 1:1 crops at 4×.
  - Top: one Empire blow on mail at 0.03, 0.13, 0.23 and 0.33 s, before over after.
  - Below: one heal (the cast, the ring, the mend) at 0.05, 0.25, 0.45 and 0.65 s, before over after.
- `blows-atlas-r2.png`: every people's blow atlas, then the sparks spray; before on the left, after on the right.
- `big-crown-horn-day-4x-r2.png`, `mirror-crown-crown-day-4x-r2.png`, `small-crown-horn-{day,night}-4x-r2.png`: main
  above, after below; 8 frames each, 0.2 s apart.
