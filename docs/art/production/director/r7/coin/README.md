# r7: the Company of Zeroes (coin)

`node tools/audit/rolecheck.mjs --f coin`: **14 flags before, 0 after.** Teamcheck 0 before and after.

| | before | after |
|---|---|---|
| worker ~ caster sil | 0.248 | 0.327 |
| melee ~ sapper sil | 0.271 | 0.369 |
| siege ~ ribald sil | 0.291 | 0.311 |
| sapper ~ lairbreaker sil | 0.240 | 0.478 |
| attack reach (worker, melee, ranged, cavalry, caster, sapper, lairbreaker, captain, ribald) | 0.003–0.167 | 0.32–0.62 |
| attack poses (melee, ranged, cavalry, captain) | 1–2 | 4 |
| siege idle | one still frame | 4 frames, 0.107 |
| siege / ribald death first | 0.147 / 0.18, one pose | 0.634 / 0.634, three poses |

Sheets: `before-roles.png` / `after-roles.png` (the roster, idle, four facings, 3×), `before-anim.png` /
`after-anim.png` (idle, attack and death strips, side facing, 3×), `after-building-work.png` (each building built and
its three work frames, 2×; the buildings' still sheet is unchanged, `*-roles-buildings.png`), `after-play-day-3x.png`
(a director capture against the Wellwrought, by day).

## What changed

- **Attacks beat by beat.** Each weapon has its own four beats instead of the doll's one swing pose: the guns aim,
  aim steadier, fire with the kick back and ram; the pike draws back and thrusts level (foreshortened head-on); the
  crossbow, the linstock, the petard (heaved high, then set with a spark), the Tallyman's balance (it tips, glints,
  levels), the cleaver and the sabre. Riders lean and their horses gait into it. Infantry lean by moving the upper
  body over the hips, so the legs stay planted.
- **Roles by silhouette.** The Tallyman carries a balance on a staff and a flared robe, not a worker's pole; the
  sapper carries his petard at the hip and a low keg pack (he was a pikeman's shape); the Lairbreaker stands a half
  step taller (7/6) with the side's stripe down his troll-skull helm (stature table rewritten); the Ribald's mantlet
  grew spikes along its face.
- **The guns' crews.** The Ribald and the powder gun idle with the crew fussing at the piece (two at rest, two
  raising), fire with crew beats and the gun's kick, and die in a burst of smoke, flame and splinters, then a smoking
  wreck with a fallen gunner, then the wreck.
- **Every man's idle.** Four frames: at rest, the fidget (hat plume stirring, the weapon hefted a pixel, the
  Tallyman's balance tipping, the horse's head dropping to crop), the fidget on a breath, the breath.
- **Buildings at work.** `hero/coin.ts` gives every building three work frames: pennants and stake flags ripple, the
  braziers' flames tongue and spark, the smith's coals flicker with sparks off the anvil, the stable horses dip and
  swish, the counting-house beam tips, the farm's cookfire and steam move, the aviary drake flaps. The hall, keep,
  castle, farm, stables, aviary and tower move always; the barracks, mill, smith, counting house and workshop while
  they work. Strike stages are untouched (work frames come after them).

## Judgement by eye

At 1× in play the Company now read as a mixed band: guns, pikes, a balance, horse, two pieces of ordnance, and the
fight has motion in every facing (the guns' kick, the pike's thrust). Against WC2 the men are still a touch busier
in colour than Blizzard's; the idles are small (a pixel of plume, a row of horse head) on purpose, so a standing
company breathes without crawling. The scout (a balloon) and the air unit keep one idle frame: flyers bob in the
renderer and artcheck exempts them.

## Perf

`tools/perf-scene.mjs --night --fa well,coin`, same run, real GPU (shared, load ~50): main 55.9 fps, work 12.4 ms
(p95 22.9), GPU 1.69 ms, up to 129 draws; this 57.8 fps, work 11.5 ms (p95 19.7), GPU 1.53 ms, up to 123 draws. The
idles and work frames are more frames in the same atlases: no new draws.
