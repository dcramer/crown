# Round 12: death frames

Before is main at 2ff17f54, the round 11 deaths (`r11/anim`). After is this work. Every sheet pairs the two, before on top or on the left. The sheets come from `tools/audit/death-sheets.mjs`, run on each build and paired with `compare.py`. All of it is view only: nothing under `src/core` changed, and the stature is untouched.

## What changed

The fall still takes 0.8 s on the view's clock. Its three frames are struck (0 s), going over (0.4 s) and lying (0.8 s). The body darkens from 1.0 s, and the sim drops it at 5.5 s. This round redrew the middle frame and the riders' corpses. Before, the middle frame was the struck pose turned 12–45° whole about its feet (`mw.ts topple`). As a still, it was a plank leaning over.

| Item | Commit | What | Who it covers |
| --- | --- | --- | --- |
| 1. Line infantry | d3dd66b5, 151fed3a | **Dolls** (`dollUnits figureFall`, `fall.ts rotPart`): each part is turned in the kit, then shaded and inked like any pose. The hips sink onto buckled knees and the shins trail along the ground. The torso turns on the waist and the head lolls on the chin, past the body. The weapon arm is thrown out empty, and the weapon lies on the ground beside him. **Painted rigs** (`elms/rig.ts crumple`): the painted figure bends at its own knee, hip and neck (`Painter.joints`). Arms and weapons go with the torso, so no stave bends. | Empire: Villein, every Age's Militia line and archers, Longbowman, Crossbowman, Monk, sapper. Company: Pikeneers, Triflemen, Arbalests, Petardiers, Tallyman, Lairbreaker, crews. Council: Tender. Rimeswarm: Defroster. Gnash: all seven on foot (and the Spotter). Elms: Clause, Sentinel, Talion, Warden. |
| 4. Worker strike | d219eb48 | The Villein's attack was [0, 1, 2, 1]. It now plays `[0, 2, 1][STRIKE[i]]`: held, held, the blow on the hit frame, then swung back. | Empire Villein |
| 3. Horse corpses | aeeedc81 | **E and W:** the side-on heap, as before. **Diagonals:** that heap turned like the living frames. **S:** flat across the heading and foreshortened, belly and splayed legs toward the camera, the rider before it. **N:** the same with the back and saddle-cloth nearest and the rider beyond it (`fallenBeast`). | Empire: Scout Cavalry, Knight, Cavalier, Paladin, Dame Isolde. Company: Outriders, Captain Nell. |
| 2. Cavalry | 76a13578 | **The beast** pitches onto its forelegs: in profile it is turned nose-down about its hind hooves, with the forehand sunk below the ground as the knees fold. Head-on and from behind it sinks onto them. **The rider** is thrown over the neck, his torso pitched further than the beast's and his head lolling. His arms are flung ahead and the weapon flies free (`mountFall`). | Same riders as item 3 |

## Numbers

- **Death frames** (`anim-strips`, all 73 drawn units): every unit has three death poses before and after. The first frame's distance from rest is unchanged for every unit.
- **Worker:**
  - before: 4 attack poses with `repeat`;
  - after: 3 poses, no repeat, peak/hit 0/2.
  - Every other attack is unchanged.
- **Corpse distances.** These are the nearest last frames. Only the riders moved:

| Rider | Before | After |
| --- | --- | --- |
| Empire Scout Cavalry | 0.444 | 0.431 |
| Empire Knight, Cavalier and Paladin | 0.400 | 0.418 |
| Dame Isolde | 0.512 | 0.469 |
| Company Captain | 0.513 | 0.488 |
| Company Outriders | 0.427 | 0.488 |

  The nearest pair in each people is unchanged: coin 0.152, crown 0.231, horn 0.201, wild 0.251, well 0.328, rime 0.338.
- **Bars:**
  - `npm test` 237/237, with the art role check at 0 flagged;
  - teamcheck 156 sprites, 0 flagged, and `--cb` 0 flagged, on this branch's dev build after each item.
- **Perf** (`perf-scene --night`, production builds, run in alternating order, 2 runs each, load 31–38):
  - main 59.5 fps and 10.0 ms of work;
  - after 59.4 fps and 10.1 ms;
  - draws at most 53 and 51.
- **Startup** (`--startup`, means of 2): title usable at 2768 ms against 2798 ms cold, and 2630 ms against 2553 ms warm.
- **Sheets:**
  - 134 sheets build in 2.30 s against 2.37 s (dev);
  - sheet sizes and frame counts are identical, with no texture step.

## Sheets

- `<people>-fall.png`: every unit in every drawn facing (S, SE, E, NE, N; W mirrors E). Each shows standing and its three death frames at 4×, then the same four at 1×.
- `<people>-mid.png`: the middle frame at 8×, head-on and side-on, for the worker, melee, ranged and cavalry. The old plank is beside it.
- `<people>-seq.png`: the melee and ranged dying a tenth of a second a frame, from the last blow to 1.2 s, at 3× and 1×.
- `horse-corpse.png`: every rider's last frame in all eight facings, at 4× and 1×.
- `worker-attack.png`: the Villein's four attack frames, with the hit frame ticked in gold.
- `night-melee.png`: a real night battle, Empire against Company, frames 0.2 s apart on the real GPU. The two runs are real time, so they differ.

## By eye

- **The fall reads at speed and as a still.** At 0.1 s a frame it goes struck, then down, then lying, with nothing stepping back up. The middle frame alone reads as a body going over:
  - knees given and head down;
  - in profile, a man pitching onto his face with his hand thrown out;
  - head-on, a man buckling sideways with his weapon on the ground.
- **At 1×** the middle frame is a low, bent shape, not a leaning post.
- **At night** the fallen read the same.
- **Riders:**
  - In profile, the horse going nose-down with the rider over its neck reads best.
  - Head-on, it is a squat sinking horse with the rider tipping off, which is weaker but clear.
- **Horse corpses** now face their way from S and N. The diagonals no longer repeat E.
- **Weakest:** the Gnash on foot. They are small and broad, so their bent middle frame is a compact crumpled lump. It is better than the plank but not a drawing.

## Still open

- **Other mounted units' corpses** are still one side-on heap in every facing. These are the beasts on the painted rig (`rigFrames` `beast`, `downed`): the Gnash Tusk Rider, the Elms Hauntress and Whitesinger, the Council and Rimeswarm cavalry. They need the same per-facing work, done in their painters.
- **The painted rigs' middle frame** bends the painted figure at its joints rather than being painted in the pose. A true mid-fall needs each painter (`gnash/folk.ts`, `elms/foot.ts`) to paint a fall act.
- **The first frame** (struck) is untouched. On the rigs it is still the whole figure sheared (`reel`).
