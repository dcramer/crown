# Unit art bake-off

Can units for Crown come from somewhere other than hand-built pixel dolls? Two routes, judged against the user's bar: great graphics, all on theme, no random pixel errors, enough fidelity to tell what things are, scaled well, good contrast, and neither too real nor too cartoon.

- **Route A:** Tripo (AI 3D) models, baked into 2D sprites. Built in this folder's trial.
- **Route B:** hand-drawn high-resolution pixel art at 16 px/unit, from the art session. The code is in `src/pixel/hires/` and `tools/hires/`.

[bakeoff-sheet.png](bakeoff-sheet.png) shows every route in the same game scene, at 24 screen px per world unit: a lineup of both peoples on both sides, and a 2×2 against 2×2 melee.

## Route A: how it was made

1. **Concepts.** Tripo's image generator made the concepts from prompts written from the faction docs and ART-DIRECTION: grim, muted, stylised and hand-painted, a T-pose, a plain tabard or kilt to tint. Two batches per unit were enough. The images were free.
2. **Models.** `model --geometry standard --texture-quality standard --no-pbr` gave about 9.5k triangles and a 2K texture, for 25 credits. Then `rig`, Tripo's V3 humanoid rig with Unreal bone names, for 20 credits. Then `animate idle walk slash --in-place`, presets, which are free.
3. **Bake.** [`tools/bakeoff/tripo.ts`](../../../tools/bakeoff/tripo.ts) uses the HD pilot's projection and light (`src/pixel/hd/bake.ts`, kept in git at 2d20835) at 96 px/unit, then:
   - **(a)** downsamples to 32 px/unit with bake.ts's soft ring;
   - **(b)** downsamples to 24 or 12 px/unit, quantises to the game's material ramps, and adds the pixel units' selective outline and rim from `teamOutline`.

   **Team colour** comes from a mask pass: off-white texels skinned to the torso or hips. They are swapped for the side's ramp by brightness, so one bake recolours to all eight sides.
4. **Scene.** [`tools/bakeoff/scene.mjs`](../../../tools/bakeoff/scene.mjs) spawns the units in a real game, freezes the melee and shoots it. It then hides the unit bodies, keeping the rings and terrain, and draws each bake at the unit's projected feet, through `grade()` (the CPU copy of the screen grade) and the units' 1.08 lift.

To rerun, start `npx vite --port 5371` and then:

```bash
node tools/bakeoff/bake.mjs
node tools/bakeoff/scene.mjs
python3 tools/bakeoff/sheet.py
```

Route B joins through `scene.mjs --extra routeb16=<dir>`, where `<dir>` is the art session's export (`tools/hires/export.mjs`; its `audit/hires/routeb16/`). Then run `sheet.py --routeb routeb16`. The format is in scene.mjs's header. The GLBs, concepts and atlases live under the git-ignored `audit/tripo/`.

## What it took that the brief didn't

Tripo produced every one of these problems; each was fixed in code, with no credits spent:

- **The presets assume empty hands.** A weapon gripped in the T-pose swings flat, and into the ground, when the arm drops. The weapon is skinned to the finger bones, so the finger curl also bent it from frame to frame. `carry()` freezes the fingers in their T-pose grip, finds the weapon's axis from the hand-skinned vertices, turns the wrist to hold it at a slope, and slides it up through the fist. It needs a tilt and a slide tuned per unit.
- **The walk preset travels**, despite `--in-place`, so the root is pinned under the hips.
- **The textures are dark and grey.** Unlit, Tripo's paint sat at half the pixel sprites' median value, and the screen grade then drained what colour was left. Fixing that took a ×2.3 light, a 0.7 gamma lift and ×1.4 saturation before the grade.
- **The only melee preset is a sword slash.** It hunches the body over, and every frame reads as a blob. A real attack per unit would mean `animate --prompt` at 20 credits a motion, untried here.

## Finding for both routes

**The renderer cannot show either route today.** The world is drawn into a render target at PPU 8, then scaled up, so a sprite drawn at 24 or 32 px/unit is crushed back to 8 px/unit on screen. HD units need a renderer change, such as drawing units in their own pass at screen resolution, before any HD route can ship. The sheet composites the bakes over real game frames to stand in for that pass.

## Cost

This trial spent 90 credits: two models at 25, two rigs at 20, and free images and presets. The balance went from 24,145 to 24,055. Tripo's wall time per unit was about 4 minutes, and the calls run in parallel: concept images 30 to 40 s, model about 1 min, rig about 20 s, animate and export 40 to 60 s. The bake takes seconds.

Scaling to about 60 units across six peoples:

| | Credits per unit | Notes |
|---|---|---|
| Foot unit with preset motions | 45 | model 25, rig 20 |
| Plus its own attack and death | +40 | `--prompt` at 20 per motion |
| With one retry of model or rig, which is typical | 130 to 180 | |
| Roster of about 45 humanoids | about 6,000 to 8,000 | about 25 to 35% of the balance |

Riders, beasts, siege engines and flyers make up about a quarter of the roster. They need `--type other` rigs, which get no generated motions, so they would be hand-animated or would stay on pixel art.

Credits are not the cost; the fix-up is. Each unit needs a concept picked, its carry tuned, its team mask checked, a value and saturation pass, an attack motion and a review. That is about 30 to 60 minutes of agent time per unit, and more where the preset motions don't fit the weapon (bows, casters, two-handed axes).

## Verdict

**Route B wins the bake-off.** Its brightness matches today's dolls: in the scene, unit pixels have a median value of 57 against today's 58, and a 90th percentile of 166 against 181. Its style sits with the world, and the details that tell the peoples apart survive at 24 px/unit, which is where route A fails: faces, mail, the Marauder's green skin, tusks and horned helm, and both weapons in the melee. It costs no credits and about 20–25 minutes per unit, after a one-time layout.

Route B's weaknesses, per its author and visible on the sheet:
- Today's dolls still read bolder at a glance.
- Team colour is weaker in the three-quarter views. The refresh widened the tabards and gave the Marauder a team shoulder cloth.
- At rest on the diagonals the weapon rides the far side, so in the lineup neither the halberd nor the axe shows. The weapon is a unit's main tell.
- At 16 px/unit it draws at 1.5× on a 24 px/unit screen, so its pixels are uneven in size.

The renderer change above applies to it as much as to route A.

### Route A

**Route A, as it stands, does not meet the bar.**

- **Fidelity at play scale.** The Halberdier reads as a helmed man with a coloured tabard and a pole. The Marauder reads as a hunched brown lump: tusks, horns and the axe head are gone at 24 px/unit, and the weapons become one-pixel lines.
- **Scale.** Tripo's proportions are realistic, so heads and weapons are small. Today's dolls read because their heads, weapons and team colour are exaggerated. Getting that from Tripo would mean prompting for chunkier, bigger-headed miniatures and accepting what the model makes of them.
- **Contrast.** Even after the value and saturation pass, the bakes' highlights sit lower than the dolls', at the 90th percentile 144–163 against 181. Team colour is a narrow strip, where the dolls carry a block of it.
- **Pixel errors.** The straight bake (a) has none, but it is soft and reads as pre-rendered 3D, a different look from the world around it. The stylised bake (b) sits closer to the world, but the quantising leaves speckle. At 12 px/unit (b12) it is noise.
- **Theme.** The concepts are on theme, grim and muted. That theme survives the model but not the trip down to 24 px/unit.

What would have to be true for route A to win:

1. Concepts drawn as chunky miniatures, with big heads and big weapons.
2. Weapons made as separate meshes on a hand socket, not fused in the T-pose.
3. Attack motions made per unit.
4. A paint-over or texture pass for value contrast.
5. The renderer change above.

Every one of those is per-unit art direction, so route A becomes a modelling pipeline with a person, or an agent, in the loop for every unit. It is not a generator.
