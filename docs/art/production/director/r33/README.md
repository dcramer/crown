# r33: motion (2026-12-13)

Every round so far judged stills. This round judges motion: short recordings at the opening zoom (6× at 1080p, by
day) of fights, blasts, buildings going up and burning, deaths, blows, rings and the HUD. The bar is Warcraft 2's:
crisp, readable animation with weight.

## How the recordings were taken

A recorder stops the game's loop and drives it by hand:
- it steps the fixed 1/60 s sim one or two steps;
- it draws one frame and shoots it;
- it repeats this 24 to 48 times.

That gives 30 or 60 frames a second of game time with no frame dropped or doubled by the box's load. It also logs every
effect called and the frame it was called on, and crops tracked units frame by frame.

| Scene | What it shows |
|---|---|
| Fights | Two columns a side at a third of their health, attack-moving into each other: Empire vs Gnash, Night Elms vs Wellwrought, Rimeswarm vs Company |
| A march | A column of each arm walking east |
| Works | A barracks site with four workers raising it; a barracks at 30% burning; one killed |
| Blasts | Two siege-sized blasts a second apart on open ground |
| Rings | Each people's shock ring, side by side, by a soldier for scale |
| The Elms' effects | Two Elm deaths and a Rimeswarm death, and three volleys of Elm blows, at fixed frames |
| The HUD | A real skirmish in real time, shot every 40 ms: a box-select, orders, a command button hovered, pressed and released, training |

A/B plates are main and this build, recorded at the same frames. **Main is always on top or to the left.**

## What is worst in motion, in order

1. **Firelight by day.**
   - A siege wreck lit the ground 12 units round it orange and pulsed it twice a second for its whole 14 s burn.
   - A burning building pulsed a pool ten units out at the night's flicker.
   - A blast's glow lay on the field a second after its fireball had burst.
   - In motion a fight with a few wrecks strobed orange across 20 to 26 units of ground. *Done.*
2. **Blast debris.** Each blast threw 5 to 10 chunks drawn at 1×: 4×4 texels over half a world unit, 24 px squares at
   the opening zoom, tumbling for over a second. They were the coarsest thing in any fight with siege. *Done.*
3. **Rings on the ground.**
   - A shock, heal, mend or spell's ring was cut at the 2× art pixel: a band three texels wide plus a dark rim, 12 px
     thick.
   - It was the heaviest line on the field for its 0.4 s, and it broke up in 6 px clumps over the men. *Done.*
4. **The Night Elms' blows and deaths.**
   - Both were rings of 2×2 lime spores, each with a rim under it, drawn at 2×.
   - Every Elm hit or fallen left a pile of lime confetti over the fight for half a second. The Rimeswarm shares the death.
   - *Done.*
5. **Smoke billows.**
   - Every blast, burning building and chimney draws the same billow, drawn at 2×.
   - Its dithered fringe and the tufts it frays in were 6 px blocks drifting over finer art. *Done.*

**Fine in motion:**
- **Walk cycles.** The step is driven by distance moved, so no foot slides; flyers keep their own beat.
- **Deaths.** The fall, and the Empire's and the Gnash's deaths.
- **Blows.** Every other people's blows, which are flecks of a texel or two.
- **Projectiles.** In flight they are solid, lit and outlined.
- **Building.** Construction stages and the workers' repair cycle.
- **The HUD.** A command button lifts on hover, sinks 2 px with an inset shadow when pressed and springs back. The box
  and the selection ring follow the mouse with no lag a frame could show.

**Next, not done this round:**
- **The blast's fireball.** It is drawn at 2× with a dark ink ring and now reads coarser than the debris and smoke round
  it.
- **Flames on burning buildings.** They are drawn at 2×, a size larger than the men.
- **The Rimeswarm's death.** It borrows the Elms' seed. The Rimeswarm should have its own (`DEATH_ROW` in
  `fx/factionFx.ts`).

**Not covered by these recordings:**
- workers gathering;
- spells other than their rings;
- the collapse of every people's buildings (only the Empire's and the Gnash's barracks were shot);
- the order cues. The HUD capture's order and attack-move clips missed the workers. verify-crown's `order-cues`
  journey drives that path.

| | |
|---|---|
| The Elms' blows and deaths on main, as they fell in the fight | ![](audit-elms-confetti.png) |
| A siege engine's death on main: debris squares, the wreck's orange wash | ![](audit-wreck.png) |

## 1. Firelight by day keeps to the fire

The changes are in `fx/Effects.ts` and `render/Sky.ts`. Night is as before.
- **Wrecks and fires.** By day, a wreck's and a fire's light reach about half as far at about half the strength.
- **Burning buildings.** A building's pool keeps to its walls by day, with a steadier flicker.
- **Blasts.** A blast's glow is gone in 0.6 s by day.

| | |
|---|---|
| A barracks burning and one falling | ![](fire-bldg.jpg) |
| Empire vs Gnash, a fight with siege | ![](fire-fight.jpg) |

## 2. Blast debris at the units' grain

The change is in `fx/Effects.ts`, `debrisChunk`. There are three chunks, a stone, a split timber and a clod with grass on
it:
- each is 10 texels at the units' 32 to the world unit, so 0.31 world units across;
- each is lit from the upper left, with a dark underside and no closed frame.

They fly and land as before.

| | |
|---|---|
| Two blasts, eight frames across 1.2 s | ![](debris-strip.jpg) |
| The same blown up 3×, four moments | ![](debris-zoom.png) |

## 3. Rings at the units' grain

The change is in `fx/spellFx.ts`, the ring shader. A ring is cut at the 4× texel, with its band and rim half as wide.
Each people keeps its shape and colours:
- the Empire's sun;
- the Gnash's teeth;
- the Elms' points;
- the Council's octagon;
- the Rimeswarm's crust;
- the Company's dashes.

It still flashes bright at first, dims, then breaks up, now in clumps at the units' grain.

| | |
|---|---|
| Each people's shock, three moments (main left) | ![](rings.png) |
| The Empire's and the Gnash's, blown up 2× | ![](rings-zoom.png) |

## 4. The Night Elms' blows and deaths at the units' grain

The change is in `fx/factionFx.ts`. The blows-and-deaths atlas is drawn at 2× as before, then doubled. The Elms' rows
are drawn over it at the units' 4× grain:
- **Barbs and thorns.** The barbs, and the thorns round the fallen, are one fine texel thick and lit along their upper
  edge, so they read green on green ground.
- **Spores.** They are motes scattered through the puff, not set on a ring: a few lit, one with a glint, the rest
  single dull texels. The seed drifts and thins instead of hanging as squares.

| | |
|---|---|
| The two rows: blow above, death below (main left) | ![](elms-atlas.png) |
| Staged: two Elm deaths and a Rimeswarm death above, three volleys of Elm blows below. Columns: main, a first pass (too dark and thin), this | ![](elms-staged.png) |

## 5. Smoke at the units' grain

The change is in `pixel/sprites.ts`, `puffSprite`. The billow is drawn from the same five lobes at twice the texels,
the same size on screen:
- its fringe, underside, body, lit side and crown are at the units' grain;
- it frays in tufts half the size.

| | |
|---|---|
| A blast's smoke rising, three moments, blown up 3× | ![](smoke-blast.png) |
| A barracks burning, two moments | ![](smoke-bldg.jpg) |

## Perf

All runs were `tools/perf-scene.mjs --scale 6 --uncapped`: the Vale's 600-unit fight, two runs a build, alternated.
Each line is main against the build with that fix and every fix before it.

| Fix | Load | fps, main | fps, this | GPU, main | GPU, this | Draws, main | Draws, this |
|---|---|---|---|---|---|---|---|
| 1 and 2 | 34–35 | 60.2, 56.7 | 64.5, 64.6 | 1.64, 1.63 ms | 1.64, 1.64 ms | 43–48 | 45–50 |
| 3 | 33–35 | 63.4, 65.3 | 60.1, 56.0 | 1.64, 1.62 ms | 1.63, 1.64 ms | 50–52 | 42–45 |
| 4 | 35 | 61.5, 66.4 | 58.4, 69.4 | 1.63, 1.63 ms | 1.65, 1.63 ms | 45–47 | 46 |
| 5 | 34–35 | 65.3, 65.9, 78.8, 63.1 | 59.8, 60.5, 63.3, 61.9 | 1.62–1.65 ms | 1.63–1.64 ms | 48–53 | 48–53 |

The GPU and the draws are even throughout. These are the same batches and meshes with different texels or constants.
The fps swings with the box's load and changes sign between runs.

**The main-thread work for 5.**
- **Measured.** It was higher on this build in all four pairs: by 1.3, 1.3, 0.3 and 2.8 ms. The last was against a
  78.8 fps outlier on main. The second pair of runs had the order swapped.
- **Nothing on the CPU should have changed:**
  - the billow strip is built once, on first use, at 288×48 texels instead of 144×24;
  - every puff's texture is a clone of it, and three.js r187 uploads a source once for all its clones;
  - no per-frame path changed.
- **Fix 3** changed only shader constants, and showed the same size of gap from the load (+0.8 and +2.3 ms).
- So this is read as the box's load, not the change. It is the one number in this round worth a second look on a quiet
  box.
