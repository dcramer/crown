# Effects and animation audit

The bar is WC2/WC3 polish in Crown's grim, muted style. An effect should:

- read as what it is;
- have a cause on screen;
- match its sprite's pixel scale;
- never flicker, pop or float apart from its source.

This pass started from the user's notes (2026-12-07): the Council's "weird building effects" and the Old Watchfire's animation "doesn't look correct". Every people was then swept at 1920×1080 on the real GPU: base, base close-up, a fight burst, a hurt building and night.

Captures are in `docs/art/production/fx/`. A strip reads left to right in time.

## Ranked findings

Severity scale: **high** means it is wrong at a glance in normal play, **medium** means you notice it once you look, **low** is a nit.

| # | Finding | Sev | Fix | Status | Captures |
|---|---|---|---|---|---|
| 1 | **Council construction (the user's note).** Ingeneer beams scribbled in the air over a generic scaffold. The site was a dark frame like everyone else's, beams landed on nothing, and the build raised the same dust and sparks as a Lionguard site. | high | A SupCom print: the work rises from its foot (`setRise`, `pixel/sprites.ts`). Above the weld its plan is drawn in ley lines (silhouette and edges). A two-row white weld runs where plan meets work. Beams are a 1-px white-hot core with ley rims and pulses running down to the work. They land on the weld and sweep it, throwing sparks (`fx/Beams.ts`). No dust. The plan keeps its colour at night. | landed c32fa6ba | council-build-before.png, council-build-after.png, council-build-assist-after.png, council-build-night-after.png |
| 2 | **The Old Watchfire (the user's note).** The emitter sat 26 px low (emitters were measured from the canvas top, not the footprint row), so the flame burned on the tower's face. It was a stamped sprite that popped in and out every 0.15 s. It gave off no smoke and no light, and its white heart went grey at night, so it read as a red outline. | high | Emitters are measured from the footprint row (`hero/ruins.ts`). A new instanced **Hearths** batch (`fx/Hearths.ts`, `pixel/fire.ts`) draws one 12×20, 8-frame looping flame that stands where it burns, tagged so night keeps its colour. Smoke and embers rise from it. It lights its own pool and the yard at night, which neutral buildings had never done (`render/Sky.ts`). | landed 0da3cf64 | watchfire-day-before/after.png, watchfire-night-before/after.png |
| 3 | **Building fires popped.** A hurt building stamped flames at random points, a mesh and a draw each, so fire jumped about its face. | high | Fires catch at the fire points in a fixed order as damage grows. Each one burns where it caught until the building falls, as in WC2. They are drawn from the Hearths batch, and draws went down. Wildfire still stamps its own flames. | landed 3e4944ab | burning-before.png, burning-after.png, burning-night-after.png |
| 4 | **Sites glowed orange.** A site under construction lit a firelight pool as if it were burning (`Sky.ts` checked hp, not `built`). | medium | Only a built building burns or lights a forge's pool. | landed 0da3cf64 | site-firelight-before/after.png |
| 5 | **Council ley pools washed the base mint at night.** Every pylon and slot lit a full-strength pool. | medium | Half strength, as the Elms' and the Gnash's are (`pixel/lighting.ts`). | landed 3e4944ab | council-ley-pools-before/after.png, council-base-night-before.png |
| 6 | **Deaths borrowed other peoples' effects.** A Council wrought fell in the Lionguard's holy shaft, and a Rimeswarm body in the Thornwild's lime spores. | medium | A wrought spits ley, steam and bronze chips. A swarm body sheds violet motes over cold vapour (`Effects.death`). | landed 289dfb53 | deaths-before.png, deaths-council-rime-after.png |
| 7 | **Blasts washed the field orange by day.** A cannon's ground light was night-sized at noon, a big orange pool. | medium | Light radius and strength now scale with darkness. | landed 289dfb53 | blast-daylight-before.png, blast-fight-before.png, blast-fight-after.png |
| 8 | **Six PointLight flashes.** Nothing in the scene uses lit materials, so they cost a light each frame and showed nothing. | low (perf) | Removed. | landed 289dfb53 | none |
| 9 | **Construction dust floated.** Lionguard, Tuskborn, Company and Rimeswarm sites threw dust at scaffold height (0.2 to 1.5 up), so puffs hung in the air over and behind the frame. | medium | Sparks stay on the frame where the hammers fall. Dust rises at the site's foot, in front. | landed 9f7fe729 | site-dust-before.png, site-dust-after.png |
| 10 | **The Mass Exactor looked frozen** in a night strip. | none | Checked in the browser: its work cells cycle (built, then work1 to work3 at 6 fps). The nod is 2 px, so short strips can miss it. | not a bug | none |
| 11 | **The Gnash's mineworks has no work frames.** It never moves, though the Council's and the others' works do. | low | It needs work cells drawn in `hero/horn.ts`. That is sprite work, so it belongs to the art-director session. | open, handed off | none |
| 12 | **Pale beige blob over a Tuskborn fight** (sweep, before #7). | low | It did not reproduce after #7. It was most likely a blast's light pool over pale sprites. | probably fixed by #7 | blast-fight-before.png |
| 13 | ~~**Wrought corpses bleed red.**~~ A Council construct leaves red blood. | low | Corpse art and blood colour per people belong to the art-director session. | fixed: a wrought leaks oil and leaves a wreck in it (`src/pixel/wroughtRemains.ts`, `Effects.fall`) | none |
| 14 | **Bitterium crystals are neon lime** (the Gnash `CrystalOverlay`). | low | The saturation looks deliberate (magic counts as saturated in ART-DIRECTION). Left as is. | won't fix (by design) | none |
| 15 | **The Company's deaths use the Tuskborn's embers.** | low | They read fine for a powder-and-steel people. Left as is. | won't fix | none |
| 16 | **Rubble was a crater disc.** Every fallen building but the Rimeswarm's left the same inked ellipse with white flecks, for two minutes. It read as a pit or a plate, not a ruin. | high | A heap of the building's own stuff, drawn per people with no ink (`pixel/rubble.ts`, the vein spoil's shading): Empire rubble stone, charred timber, slate and limewash; Company daub, boards and canvas; Gnash stone, soot-black timber, hide and bone; Night Elm bark, pale heartwood, moss and leaf; Council ashlar, verdigris, bronze plates and a last fleck of ley. The Rimeswarm keeps its husk. | landed e48bc96b | rubble-before.png, rubble-after.png |
| 17 | **Buildings blinked out.** A dying building strobed on and off, vanished 0.35 s before its rubble popped in, and its blasts went off over the roof (anywhere on the footprint, which the screen shows above the building). | high | It slumps into its footprint, shaking a pixel, clipped at its foot row (`setSink`, `pixel/sprites.ts`), rolling dust out along its foot. The rubble is laid as it falls (`Building.onDeath`), so it comes down onto its heap. Blasts go off on its south face, lower as it sinks. | landed e48bc96b | collapse-crown/horn/wild/well-before.png, -after.png |
| 18 | **Every people blew up in the same fireball.** A Night Elm ancient or a Council work went up in gunpowder like a Lionguard barracks, and the dust hung in the air at blast height. A ring of scorch marks was left in front of the heap. | medium | The ancient splinters, sheds leaves and a breath of moonlight; a Council work spills ley and steam and sheds bronze (`Effects.collapse`). Fire and powder stay for the Empire, the Company and the Gnash. Dust rolls along the ground; collapse blasts leave no scorch. | landed e48bc96b | collapse-wild/well-after.png |
| 19 | **Every heavy shot exploded the same way.** The Empire's trebuchet stone, the Mountain Gaunt's boulder and the Lobber's shell of scalding ley-water all went up in the Hogtillery's gunpowder fireball. The Lobber's shell flew as a grey stone. | medium | `Effects.shellHit` picks the landing by thrower: a thrown stone shatters in chips, clods and a low burst of earth under its people's spark and ring (`crash`). The Lobber's shell bursts in ley-water, a ley flash and steam (`scald`) and flies as a bronze shell with a ley seam (`Shots.ts`). Hogtillery shells, skulls and cannon still explode. Attack-ground shots land the same way as aimed ones. | landed ea1dc185 | heavy-shots-before.png, heavy-shots-after.png, heavy-shots-night-after.png |
| 20 | **A ley storm's strikes had no bolt.** The screen flashed violet and a burst went off on the ground, but nothing came down from the sky, so the strike read as a light flicker. | medium | `Effects.stormBolt`: a white-violet bolt from off the top of the screen down to the spot, a second fork off its middle, then the burst, a light and the scorch. It draws in the shared arc batch (`Arcs.ts`, now owned by `Effects` and lent to the Gnash), so no new draw. | landed 0869d07b | storm-before.png, storm-after.png |
| 21 | **Overcharge was lost by day.** In a raging storm the Council's wrought flare their ley slots (`Sky.ts`), which only shows at night; by day an Overcharged army looked like any other. | medium | Ley-white threads in a deep-green halo crackle over each wrought on screen two or three times a second, with a spark (`councilFx.crackle`, the `ley` arc look). | landed 0869d07b | overcharge-crackle-before.png, overcharge-crackle-after.png |
| 22 | **The Hand's rent ended in a black block.** The sky's rent (the Overmaw's Hand, Open Sky) was cut flat at its top, so whenever its top was on screen (zoomed in, the spot low on screen) its dark hollow ended in a square black slab. | medium | The rent narrows to a point at the top as well as the bottom (`riftTex`, SwarmFx.ts), as its comment always said. | landed (this commit) | hand-rift-before.png, hand-rift-after.png |

Spells and ultimates were swept at 3x by day (`tools/audit/spell-plate.mjs` and `ultimate-plate.mjs`, every people). Apart from #22 they read: each spell has its people's ring, cast and hit, and each ultimate has its column, rings and aftermath.

## Not yet swept in depth

These were seen only in passing during the per-people sweep. Each deserves a focused strip pass before it is called clean:

- the Council's power links, Colossus tractor beams and ward arcs (the ward dome itself was swept in r13: `docs/art/production/director/r13/fx/ward-dome/`);
- each people's gathering and harvest motion;
- muzzle flashes, projectiles and impacts per unit;
- ambient water, ley, lanterns and weather;
- walk and idle cycles (foot slide, frozen frames, facing).

## Gates and performance

- Every landing passed:
  - `npm run typecheck`;
  - `npm test` (261 pass);
  - `npm run sim:boundary`;
  - `npm run determinism:ban`;
  - `tools/determinism.mjs` (all pass).
- Perf A/B: `tools/perf-scene.mjs`, the 600-unit night fight, interleaved runs against the base build:
  - Council build: 56.4 → 54.9 fps, work 12.8 → 13.3 ms, draws 42–49 → 44–50. This is within run-to-run noise (load swung 42–60).
  - Fires: 55.5 → 56.2 fps, work 13.1 → 12.6 ms, draws 47–49 → 40–46.
- Every new effect is one instance in a batch: Beams and Hearths are QuadBatches. Nothing allocates per frame.
