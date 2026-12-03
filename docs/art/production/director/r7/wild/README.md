# r7: the Night Elms (`wild`)

The review (WC2 bar: readability 3, buildings 3, cohesion 3, animation 2) named the Night Elms' grove: every building was
the same blue-black tree, so a Moonwell couldn't be told from an Ancient. This round gives each building its own
silhouette and motion, and makes the units' attacks and deaths read.

## Rolecheck (`tools/audit/rolecheck.mjs --f wild`)

| | flags |
|---|---|
| before | 10: melee ~ caster sil 0.28; barracks ~ mill sil 0.23; barracks ~ arcane sil 0.25, read 0.42; barracks ~ aviary sil 0.16, read 0.26; arcane ~ aviary read 0.42; cavalry attack 2 poses; siege idle still; caster attack reach 0.18; warden attack reach 0.17; priestess attack 1 pose, reach 0.002 |
| after | 0 |

Full tables: `rolecheck-before.md`, `rolecheck-after.md`. Teamcheck: 0 flagged. Nothing was tuned to the measure: the
building pairs that passed by number were still one tree by eye, and those were redrawn too.

## Buildings (`elms/trees.ts`, `elms/groves.ts`, `hero/wild.ts`)

| Building | Was | Now | Moves (`Hero.work`) |
|---|---|---|---|
| Tree of Strife / Aches / Grudges | the great tree | kept: the seat is the one great tree now | ribbons stir, lanterns swing while it trains |
| Ancient of Woes (barracks) | crouched tree | a war gate: root-legs bowed into an arch, a war banner in it, a flat helm of a crown under a crest of pale thorns | the gate banner sways, lanterns swing |
| Ancient of Lure (arcane) | crouched tree, taller crown | a weeping ancient: a curtain of leaf to the ground, parted on its door, a moon lantern on a crooked rod | the lure swings and pulses, the curtain stirs |
| Ancient of Wynd (aviary) | crouched tree, crown blown east | a tall wind-bent roost, leaf in flat shelves, nests, an owl at its top, ribbons streaming east | the owl spreads its wings, ribbons flap |
| Moonwell (farm) | a tree over a basin | no tree: a low stone basin and a stone crescent standing in its rim; wanes and goes dry as before | ripples and rising motes, all the time |
| Wellspring (leywell) | a tree over a spring | a spire of three braided roots caging a mote of moonlight | the mote pulses, motes circle, all the time |
| Bowyer's Glade (mill) | arching tree over a bow rack | a hunters' lodge: a cone of poles and leaf thatch, antlers at the peak, bow rack and butt at the door | the pennant flies |
| Haunter's Hall (smith) | stump under a crown | a broken hollow stump, no crown, the moon-forge burning up out of its top | the forge flares, sparks off the anvil |
| Nightsabre Den (stables) | fallen elm with a crown | a heap of pale boulders under a fallen trunk, a cat's eyes in the mouth | the eyes look about |
| Altar of Elderly (chapel) | bare elder over a slab | a henge: two stones and a lintel, banners hung in the gate, a bare silver elder behind | the runes pulse |
| Entangled Vein (mineworks) | tree over a round rock | a faceted crag seamed with gold, a stunted tree gripping it | gold glints, all the time |

The uprooted ancients are cut from their buildings (`walkers.ts`), so they changed with them: the Woes walks under its
thorn crest, the Lure with its curtain and lantern, the Wynd with its shelves (`walkers-after.png`). Pale stone (the
crescent, the henge, the crag, the boulders) carries the value contrast the dark night leaf lacks; moonlight stays small
and pale.

## Units (`elms/riders.ts`, `elms/folk.ts`, `elms/beasts.ts`, `elms/rig.ts`)

- **Riders** (Hauntress, Priestess): the cat attacks too, not only the arm. In profile it gathers back on its haunches,
  lunges a step with a forepaw raised, settles; head-on and from behind it crouches, rears with its forepaws up, settles.
  The Hauntress winds her glaive up over her head head-on; the Priestess raises and draws her bow to the cheek, looses
  with a flash, lowers it.
- **Caster, Warden**: head-on the crook is lifted high, swept over with a burst of moonlight at its hook, followed through.
- **Talion vs Clause**: the Talion's feather crest is a wide war-bonnet fan (it was a small tuft: she was a stick with a
  crook, the Clause's twin); the Clause's shoulders a step broader.
- **Mountain Gaunt**: its own four-frame idle (the chest heaves, the hanging fists drift); a giant isn't an engine, but
  siege doesn't breathe in `sprites.ts`. The rig takes `idle: n` for any painter (act `idle`).
- **On foot** (Sentinel, the Clause, the Talion, the Warden): their own idle, a breath (the shoulders settle) and the
  cloak's hem stirring in turn, in place of the shared breath.
- **Deaths**: the first frame topples toward where the body will lie (only buckled, it was the figure still standing).

## Perf (real GPU, same-run A/B, `perf-scene.mjs --night --fa wild,crown`)

main 49.6 fps, p95 33.4 ms, GPU 0.94 ms, 45 draws; this 52.3 fps, p95 33.4 ms, GPU 0.87 ms, 45 draws. The box was shared
with five other artists' smoke runs (sim step 7.5 ms on both): the absolute fps is the load's, the A/B is level. Work
frames are cells in the building's sheet; no draw is added.

## Left

- The seat's three tiers are still the classic elm; they read as the seat by size, but a tier-by-tier silhouette change
  (a crown that grows, a hollowing) could go further.
- The Lure's curtain is dark: at full night it is a dark bell with a lantern, which reads, but its strands vanish.

Files: `grove-*-{day,night}-{1x,2x}.png` (before | after, every building placed round the seat on the Vale and the
Winterfold), `buildings-{before,after}.png` (1× on grass, snow and a night dim, then 3× with work frames and stages),
`rolecheck-buildings-{before,after}.png`, `anim-{before,after}.png`, `roles-after.png`, `walkers-after.png`.
