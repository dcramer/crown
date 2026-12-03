# Rimeswarm, round 7

`node tools/audit/rolecheck.mjs --f rime`: **23 flags before, 0 after.** Teamcheck stays at 0 flagged (all eight seats, day and night).

| sheet | before | after |
|---|---|---|
| unit roles at 1x | `before-roles.png` | `after-roles.png` |
| building pairs | `before-roles-buildings.png` | `after-roles-buildings.png` |
| attack, death, idle strips | `before-anim.png` | `after-anim.png` |
| a full base in game, 3x, day | `before-base-3x.png` | `after-base-3x.png` |
| the same base at night | `before-base-night-3x.png` | `after-base-night-3x.png` |

## Before: 23 flags

- 12 building pairs that were too much alike. Almost every building sat on the same wide rime skirt, then had a dome and a pair of blue horns on top, so the pairs differed only in the middle.
- 11 motion flags:
  - every death started from the unit's rest pose;
  - the siege, caster, air, scout and wearer attacks each had a single pose;
  - the ranged attack had two poses;
  - the hild's attack reach was 0.19 (the bar is 0.2);
  - the siege had a still idle.

## Buildings: one shape each

The crust under each building is now sized to that building. A wide skirt that is nearly the same colour as the creep was most of every silhouette, though in play it barely shows. Each building also got a shape of its own:

- **Hatchmaw / Lairmaw / Hivemaw:** the throat breathes (work frames, always on).
  - The Lair adds a carapace hood, curling horns and bone armour on its lobes.
  - The Hive glazes its lobes with ice and grows three plated spires with growth rings, and drops the swept horns. The tiers now read as a progression, not as one shape drawn bigger.
- **Spawning Floe** (barracks): a wide pool with pulsing eggs under two thin bone arches.
- **Hydrolisk Den** (mill): a tall cobra hood. Its team-painted outer face sits over a dark ribbed underside.
- **Devolution Chamber** (smith): a tulip of three ribbed pods with hairline glow seams. The pods swell while it works.
- **Lurcher Den** (stables): a burrow mound under long raked ice spines, which thrust up while it works.
- **Defroster Mound** (arcane): a pointed, banded cowl with a violet heart that pulses (always on).
- **Mute Spire** (aviary): its roost holes glow while it works.
- **Maw Pit** (workshop): a gullet whose two plated mandibles chew while it works.
- **Frost Pit** (mineworks): a tick gorged on the vein, a sinew sac under a plated back shell. It thins as the vein runs low and goes grey when the vein is spent.
- **Tumour:** pulses (always on).

The heights are restated in `src/core/stature.ts` (`STATURE=write`). The barracks, mill, smith, stables, arcane and workshop changed. No footprint changed.

## Units: motion

- **Deaths:** the first frame now breaks from the rest pose. In profile the body is thrown back away from the hit. Head-on it squashes and splays. The death then slumps over two poses before the last frame.
- **Cold Maw** (siege): an idle gape over four frames, and a lunge in every facing.
- **Glacialisk** (wearer): a lunge in every facing. In the back view the tusks show on the swing.
- **Mutelisk** (air): a three-beat strike with a lunge.
- **Hydrolisk** (ranged): the hood flares and the body reaches toward the target.
- **Hild:** the profile strike shifts forward, a reach of 0.2 or more.
- **Defroster** (caster): a staff. The cast raises motes round the hood, then squashes the body as a frost ring opens at its feet.
- **Overlorn** (scout): has no attack (its basic attack is 0 and it never strikes), so its attack strip is gone (`unarmed`). It was never drawn striking in play.
- Four-frame idles for the worker, melee, ranged, cavalry, siege and wearer.

## Teamcheck

Three flags along the way were fixed by changing the art, not the check. The mill read too close to seat 7's cyan, and was repainted pale and mid with a chitin rim. The smith's banner was too thin and too close to seat 4's violet, and got glow seams and webs. The stables had no solid 3x3 patch, so they got a frill and a web.

## Perf (real GPU, `perf-scene --night --fa rime,wild`, main against this build)

The dev box was shared and loaded (load average about 74), so neither build could reach 60 fps. The sim step, at about 10.5 ms, dominated both. Within that noise the two builds are at parity:

- run 1: main 47.2 fps, mine 43.6. Draws 42 and 42. GPU 0.93 ms and 0.90 ms.
- run 2 (order reversed): mine 37.0 fps, main 36.3. Draws 45 and 53. GPU 0.86 ms and 0.90 ms.

## Left for later

- The keep and castle are paler than before, from their bone and ice skins. They are toned down, but worth a look by eye next to the other peoples.
- At night a tiny green speck shows in the Defroster Mound's heart. It is likely the grade acting on the glow; I haven't chased it.
