# PixelLab vs drawn-in-code: a three-unit test

An experiment, not a change to the game. Nothing here is on `main`; the one hook in `src/` is the pilot's `?anim=pl` switch ("The pilot" below). It tests whether PixelLab's AI pixel art could replace or sit beside Crown's procedural sprites, using three units from two peoples:

| Unit | People | Ours (native) | PixelLab final |
|---|---|---|---|
| Hild, Queen of Shards | Rimeswarm (champion) | 36 px cell, `unitSheet('rime', champion)` | v3 text, 72 px canvas, `4b612a4d-cd48-4ebe-a012-f8ef87b00a5e` |
| Rimeling | Rimeswarm (melee, two per larva) | 22 px cell, `unitSheet('rime', 'melee')` | pro flash, `dog` template, 48 px canvas, rime palette, seed 23, `ee2a950d-0a09-488f-b853-80f94fb52798` |
| Pikeneer | Company of Zeroes (worker/m0) | 26 px cell, `unitSheet('coin', 'worker')` | v3 text, 56 px canvas, `8d2139f9-fd9d-4ee4-bb4b-24afe44d6c40` |

Each final unit has 8 facings plus walk, attack and death. Each was palette-snapped, its magenta keyed to `TEAM_KEY`, and laid out in the engine's sheet format (8 rows S, SE, E, NE, N, NW, W, SW × idle 1 | walk 4 | attack 4 | die 4). Every unit exists at 2× resolution and as a 1× downscale.

## Look first

| Sheet | What |
|---|---|
| `sheets/units-battle-3x-crop.png` (full: `units-battle-3x.png`) | The game's default zoom. Ours on the left; PixelLab's 1× downscales at the same 3 screen px per art px on the right (Hild, 4 Rimelings, 6 Pikeneers) |
| `sheets/units-battle-2x-crop.png`, `units-battle-4x-crop.png` | The 2× art drawn at half scale (1 and 2 screen px per art px) beside ours: the "higher resolution" option |
| `sheets/units-facings.png` | All 8 facings: ours @4×, the 1× downscale @4×, the 2× art @2× (same on-screen size) |
| `sheets/units-team-colour.png` | Sides 0, 1, 3 through the same team bake the engine uses |
| `sheets/units-<unit>-anims.png` | Walk, attack and death, south and east: ours, 1× and 2× |
| `sheets/units-<unit>-{walk,attack,die}.gif` | The same, moving |
| `units/<unit>-{2x,1x}-keyed.png` | The engine-format sheets, with `TEAM_KEY` magenta still in (what a loader would read); `units/sheets.json` has cell sizes and foot lines |
| `units/<unit>-{2x,1x}-preview.png` | Those sheets baked to the unit's side on grass |

Whether PixelLab can match *our* style is answered in "Can it match our style?" below. The answer is yes, by animating our own sprites; the sheets are in `style/`.

The first round (Hild four ways and a Pikeneer, all at native size) is kept for the record in `sheets/hild-rotations-*.png`, `pikeneer-rotations-*.png`, `team-colour-3x.png`, `battle-3x-*.png`, `battle-*-hires-*.png`, `hires-before-after.png`, `downscale-test.png` and `anim-*`.

## Verdict

**The quality is real.** The 2× art drawn at half scale (`units-battle-2x-crop.png`, `units-battle-4x-crop.png`) looks better than ours: rounder forms, real shading, faces and gear you can read. The 1× downscales are about even with ours: the Pikeneer is better and the Hild worse. It's usable, but not with a prompt-and-paste workflow. Each unit needs a palette snap, a team-key step, a size target and a pass to pick or re-roll bad facings. A person still has to review every sheet.

| Criterion | PixelLab vs ours | Why |
|---|---|---|
| Silhouette at 1× | **Mixed** | The Pikeneer reads better than ours: hat, sash, pike, stocky body. Hild's 1× downscale clumps into a dark mass of claws, where ours has a thin but clear pose. 2× art drawn at half scale is **better** on all three. |
| Crowd readability | **Better, if sized** | Six Pikeneers read as a pike block, with more contrast than ours. The Rimeling came out about 1.6–2× our size, far bigger than a swarm melee unit should be, and plum where Rimeswarm is blue-violet. A real pipeline needs a size target per unit (canvas and bbox), not just a prompt. |
| Consistency | **Worse across facings, good within one** | Rotations hold together. Animations drift between facings: template deaths turn the man into someone else on some facings, the template walk dropped the pike, the Pikeneer's generated west facing is a darker different figure, and Hild becomes a cloaked figure in one template walk. Generating the east half and mirroring the west is more consistent than taking all 8. |
| Animation | **Better** | The v3 attacks have a real lunge and recovery (Pikeneer thrust, Rimeling bite, Hild's double slash). Ours are posed frames. v3 deaths are decent. 5-frame v3 clips repeat the idle as frame 0, which we drop. |
| Palette fit | **Worse raw, fits after snapping** | Raw output has 347–703 colours per set. Hild's ice is saturated blue (17% of pixels in the hue band `toTeamHue` repaints, so she turns green for side 3), and 10% of the Pikeneer is red enough for `toCyan` to turn his jerkin teal for side 0. After a redmean snap to the people's palette: 25–45 colours, 0% in either band. |
| Team colour | **Same, after keying** | A magenta area (frill, crest, sash) keys cleanly to the six `TEAM_KEY` shades by value and bakes through the engine's own pipeline (`units-team-colour.png`). The model also uses magenta for eyes and accents, so the Rimeling's eyes turned team-coloured. Prompts must say "magenta only on X". |
| Transparency, pixel grid | **Same** | Alpha is always 0 or 255 and the grid is clean at native size. The 2× art drawn beside a 1× world mixes pixel densities. |

### Higher resolution

Yes, higher-resolution art can be scaled down, but there are two ways to do it:

- **Draw the 2× art at half scale.** This gives the best result, shown in the 2× and 4× composites. Units then carry twice the pixel density of the terrain and buildings. Many modern pixel games do this, and it reads fine at play zoom, but it's a style choice for the whole game, not per unit. The renderer only needs a per-sheet scale (`fw`/`fh` halved in world units).
- **Downscale to 1× in a script** (`tools/process.py`: 2×2 majority, ties to the darkest). This keeps one pixel density but loses about half the benefit. Outlines break in places, and Hild clumps. Smooth downscales were mush (`sheets/downscale-test.png`).

512 px is not needed. Our largest unit at 2× is 72 px, and buildings at 2× would be 128–192 px. PixelLab tools cap at 256 px.

### Animation modes

| Mode | Cost (as billed here) | Finding |
|---|---|---|
| v3 text (`action_description`) | 1 generation per facing | Best, especially attacks and deaths; follows the prompt; keeps held props |
| Template (`walking-4-frames`, `falling-back-death`, `walk-4-frames` for `dog`) | 1 per facing | Fine walks for people and beasts. Deaths change identity on some facings; the walk can drop the pike |
| skeleton-v3 | 3 per facing | Dropped the pike entirely: not for units with held weapons |

## Cost

- Balance before and after: **$20.00 → $19.44 of credits ($0.56)**, plus **39.10 of the 40 trial generations** and the banked daily bonus.
- PixelLab characters: v3 text 2.0 generations (8 facings), v3 with a reference image 1.0, pro flash billed per job. Colour reduction 0.1.
- The trial allows one job at a time and one facing per animation call. That cost time, not quality.

**Tier:** a pilot of one people (about 10 units) needs around 300 generations with re-rolls, which Tier 1 ($12/month, 2,000 generations, 8 concurrent) covers. All six peoples (about 60 units, roughly 20 generations each plus re-rolls) is about 2,500–3,000 generations: Tier 2 ($24/month, 5,000, 10 concurrent) does it in a month. Tier 3 isn't needed. Music and sound effects need Tier 2, but Crown's audio is procedural and out of scope here.

## What a pipeline would take

1. **Check in the sheets; don't generate at build time.** Generation is slow, costs money, isn't deterministic and needs a token in the build. Keyed PNGs plus a `prompts.json` (prompt, mode, size, seed, palette and character id per unit) live in the repo, and regenerating is a deliberate act by a person.
2. **Process with one script** (`tools/process.py` here):
   - snap to the people's ramps (the same ramps in `src/pixel/*Kit.ts` / `*Palette.ts`, exported, so there's one owner);
   - key magenta to `TEAM_KEY` by value;
   - mirror the west half from the east;
   - crop to the engine's cell and foot line.
3. **Team colour** comes free through `Pix.writeRGBA` and `teamed()` once the art is snapped and keyed. Nothing new in the renderer.
4. **Load it:** a sheet loader that returns the same `{canvas, fw, fh, ax, ay, spec}` shape as `unitSheet`, so `unitBatch.ts` and `Looks.ts` don't change. At 2×, also a scale on the sheet.
5. **Prompt rules learned here:**
   - name a size and say it's small for swarm units;
   - avoid saturated blue and red in the body (or rely on the snap);
   - "bright pure magenta only on the X (team colour)";
   - "dark outline", "grim, muted, desaturated";
   - use v3 actions for attack and death.
6. **Review** every sheet against `docs/ART-DIRECTION.md` and re-roll bad facings: about a third of first tries needed one.

**The tension:** AGENTS.md says every sprite and terrain pixel is drawn procedurally in code. Checked-in generated sheets would break that for units: a second way to make art, with assets to keep in step with `defs.ts`. CC0 MiniWorld in `public/mw/` is precedent for checked-in art, but it's third-party, not a pipeline. Adopting this is a design decision for the user, not an engineering one. The cleanest split is probably PixelLab for units, where animation is where it wins, and code for terrain, buildings and effects.

**Terms of service:** PixelLab outputs may be used in the game but may not be used to train other models. Don't add these images to any dataset.

## Can it match our style?

**Yes, if PixelLab starts from our pixels instead of its own.** We tried four routes on the Pikeneer and the Rimeling, cheapest first. Look at `style/battle-3x-routes-crop.png`: the default zoom, ours on the left, then each route.

- **Blend in:** route 4 (our sprite animated by PixelLab) and route 2 (new units drawn with our sprites as style references).
- **Stand out:** route 3 (text prompts) and route 1 (post-processing): bigger, darker and heavier outlines.

This round cost **$0.32** ($19.44 → $19.12), about 37 generations at roughly $0.009 each.

| Route | Looks like one game? | What it costs | Sheet |
|---|---|---|---|
| 1. Post-process PixelLab's own sprites (`tools/stylematch.py`) | **No** | Free | `style/strip-postprocess-v2.png` |
| 2. Our sprites as style images (`create_image_pro_from_style`) | **Yes, for the south view** | 10 generations for 64 candidates | `style/route2-style-crossbow.png`, `style/route2-style-rime.png` |
| 2b. …then rotated and animated | **Drifts** | +1 rotation, +1 per clip and facing | `style/route2-crossbow-unit.png` |
| 3. Style words in the prompt, flattest settings | **No** | 1–2 generations | `style/route3-prompt-*.png` |
| 4. Our own sprite imported and animated (v3, our colours locked) | **Yes**: 8 of 9 clips | 0.25 import, +1 per clip and facing | `style/route4-animate-ours.png`, `style/route4-*.gif` |

**1. Post-processing.** The numbers overturned the premise. Once snapped to our palette, PixelLab's sprites are not glossier or higher-contrast than ours. They are *darker* (median luma 0.27 vs 0.38 for the Pikeneer) and *smoother* (local contrast 0.12 vs 0.17, a third as many colours per frame). Ours are bright, crunchy and textured. `stylematch.py` does four things:
- matches the luma histogram;
- scales saturation;
- recolours the outline from the pixel inside it (our outline tone is `#2c251e`, not black);
- snaps to the colours our sheets use.

That brought the Pikeneer's value and colour close. It can't change what makes them look foreign: proportions (a chunky, big-headed figure), size (the Rimeling is twice ours) and a smooth, painterly kind of shading. Scaled to our size, the Rimeling turns to mush.

**2. Our sprites as style images.** Three frames of our Pikeneer as style references for "a crossbowman" gave 64 candidates. Most look drawn by the same hand: our size, hat, palette and outline. Three Rimeling frames gave 64 swarm creatures that fit the Rimeswarm. This is how to draw *new* units in our style.

The catch comes when a candidate becomes a full unit. v3 rotated the crossbowman to 8 facings, and the facings drift: the figure grows, red bleeds into the legs, and the crossbow changes shape. The shooting animation added flash effects despite "no effects". The south view is good; the other facings need a person, or a style-reference run per facing.

**3. Prompting.** "Flat muted shading, soft low contrast, no highlights, thin dark-brown outline, desaturated", with low detail, selective outline and flat shading, got the colours closer. The figure is still PixelLab's: larger, a near-black outline, a big dark hat. The quadruped template turned the Rimeling into a winged dog.

**4. Animating our sprite.** This is the best split:
- Import our 8 facings, upscaled 2× with nearest neighbour, as a character (0.25 generations; nothing is regenerated).
- Animate with v3, passing the colours of our own frames as `palette`.
- `tools/oursanim.py` halves the result back to our grid, snaps it to our colours and aligns the feet.

The Pikeneer's walk, pike thrust and death look like our art moving, with better motion than our posed frames: he levels the pike, and he falls and lies flat. The Rimeling's walk and death hold. Its attack turned it into a humanoid with a trident: at about 11 px tall it's too small for the model to read. Locking the colours matters: without them the first attack bleached the hat, lost the sash, added swoosh trails and dropped the figure.

**Best recipe**
1. Keep the 8 idle facings ours, drawn in code or by hand. That's the design, and PixelLab doesn't hold it across facings.
2. Animate them with route 4:
   - v3 with `palette` set to the unit's own colours, 4 frames;
   - "standing in place… no motion trails or effects" for attacks;
   - "body stays the same shape and size" for small creatures.
3. Bring the result back with `oursanim.py`.
4. For a new unit, start with route 2: our sprites as style images, pick the best south candidate, have a person draw (or the doll system pose) the other facings, then go to step 2.

**Cost per unit:**
- Route 4, five facings (the west half mirrored) × walk, attack and death: about 15 generations, roughly $0.13. With re-rolls, about $0.25.
- A new unit's style-reference sketch adds 10 generations.

**What a person still has to do:**
- Pick the frames: v3 returns the start pose plus 4.
- Reject the morphs: 1 of 9 clips here.
- Fix small errors: a pike pointed at both ends; an attack that turns the figure away for two frames.
- Mark the team colour where the art doesn't carry magenta. The Company's red sash bakes through `teamed()` as it is.
- Draw the facings of any new unit.
- Check every sheet against the battle at 3×.

The import keeps only 60–90% of the 2× grid (`style/ours-anim/report.json`). Halving back loses a little detail, which is why the frames read slightly softer than ours.

## The pilot: the whole Company, animated

Route 4 on every Company of Zeroes look seen on foot or mounted, 21 in all:
- 3 workers, 5 melee men, 3 ranged men, 2 ribalds, 2 siege crew and 2 sappers;
- the 2 cavalry, the caster and the captain.

Each look gets PixelLab's walk, attack and death for the five east-half facings, with the west half mirrored. Its idle facings are our own. Everything is brought back to our grid and colours, and the game loads it in place of our sheets behind `?anim=pl` (`src/pixel/plSheets.ts`, one hook in `unitSheet`). The prone and rising men and the guns stay ours.

**This branch is pinned to the art the pilot animated.** Main's overnight team-colour pass ("every people's army wears its side's colour as a mass") changed every Company look after the animations were made: team-colour hats, and new weapons and poses for the melee men, ranged-m1 and the ribalds (`coin/sheets/art-changed-on-main.png`). So the branch stays at the pre-overhaul main plus the pilot; it doesn't merge main. To see it: check out this branch, `npm run dev`, open `/?play=1&f=coin&anim=pl`.

### Look first

| Sheet | What |
|---|---|
| `coin/battle/side-x3-{parade,clash,fight}.png` | One battle at 3×, ours left, PixelLab right. Same seed, same spawns and the same moment: the sim steps only by `simulate()`. |
| `coin/battle/side-x1-*.png` | The same at 1× |
| `coin/sheets/<look>.gif` | Each look's walk, attack and death, facing south and east, ours above and PixelLab below |
| `coin/sheets/<look>-3x.png` | Each look, all five drawn facings, ours over PixelLab |
| `coin/sheets/roster-{south,east}-3x-{1,2,3}.png` | The roster, facing south and facing east |
| `coin/sheets/peoples-3x.png` | Cohesion: the six peoples' core rosters (idle and mid-attack, south and east), with the Company twice |

### Verdict

**Cohesive: yes.** Next to the other five peoples' posed frames (`peoples-3x.png`), the animated Company has the same size, palette, outline and pixel density as ours. These are our pixels moving, not PixelLab's style.

In a still battle frame at 3× you can barely tell the two sides apart. The difference is the motion:
- pikes come down level, and a thrust has a lunge and a recovery;
- men fall and lie flat;
- horses go down with their riders.

Ours are posed frames.

**Not clean enough to ship as it comes.** v3 adds effects whatever the prompt says, and it sometimes changes the figure:
- **Re-rolls:** 39 of 315 clips (12%) were re-rolled, up to three takes each.
- **Fallbacks:** 26 clips (8%) are still bad and fall back to our frames (`coin/rerolls.json`, "ours").
- **Worst cases:**
  - head-on views of a horse: from the front or back, its head turns into a pale horned shape over the rider;
  - the crossbowmen hoist the crossbow overhead inside a pale halo;
  - a north walk that shows the man's face.
- **Small oddities in kept clips:** a washed-out frame, a weapon spinning off in a death, a pike pointed at both ends.

**Fragile.** These sheets animate one version of the art. Any change to a unit's art retires its animations. Remapping colours can't save them either: after the team-colour pass, 5–45% of each look's pixels would land on the wrong colour, because one old brown is now partly cloth and partly team colour.

### Cost

- **This round:** $2.73 of the $4.00 cap ($19.12 → $16.39). That bought:
  - 21 imports;
  - 315 clips;
  - 39 re-rolls (rounds of 20, 14 and 5; the third was stopped when the art changed).

  That's about $0.13 a look.
- **Every change to a unit's art means paying again** to regenerate its animations, about $0.13 a look:
  - the Company alone, about $2.70;
  - all six peoples, about $15–20 at today's re-roll rate.

  The other five peoples field 11–13 unit kinds each, about 60–70 looks with variants, and creatures and machines morph more than men do.
- **This round, the overnight art pass alone retired a whole people's sheets.** Regenerating the Company on current art would cost about $2.60.
- **Time:** the trial account runs one job at a time. The 21 looks and their re-rolls took about 7 hours of generation.
- **Review:** a person looked at every clip.

### What a person still has to do

- Look at every clip in every facing. `tools/coin_flags.py` points at likely problems: a frame that grows, or turns pale, against the idle frame. It caught most of the bad clips here, but not all.
- Re-roll the bad ones, and give up on a clip after two or three takes (`"ours"` in `coin/rerolls.json` keeps our frames).
- Regenerate after every art change to a unit.
- Look at the result in battle at 3× and 1×.

### Limits and loose ends

- **Base ring:** the PixelLab cell is 6 px wider and taller than ours so a levelled pike isn't clipped. `unitBatch` sizes the team base ring from the frame width, so a man's ring is 24 px instead of 20.
- **Not covered:** the units the Company hires or shares (lairbreaker, warg, troll, flyer, scout, Hogvester, Longbowman) were outside the 21 looks.
- **Current main:** main now tags team paint at alpha 254 for the screen grade. The loader has to carry that tag. `coin/teampaint-loader.patch` has the version merged by hand against current main: `plSheet` maps colour and alpha for every side, side 1 included.

### How the pilot was made

Run from this folder, with a dev server on :5291 (or `PORT=`):
1. `tools/coin_export.mjs coin/ours` exports our sheets (sides 0, 1 and 3). The inputs in `coin/in/` are the 8 idle facings, padded and 2× nearest, plus each look's colours.
2. PixelLab:
   - `create_character` (v3) imports our facings; nothing is regenerated. Horses use `quadruped` and `horse`.
   - `animate_character` (v3, 4 frames, `palette` set to the look's own colours, one facing a call) makes each clip.
   - Character and group ids are in `coin/raw/log.jsonl`, and the frames in `coin/raw/<look>/`. Re-rolls are in `<look>/reroll/` and win over the first take.
3. `tools/coin_process.py`:
   - halves each frame to our grid and snaps it to the look's colours;
   - drops effect pixels (pale clusters, specks);
   - registers frame 0 on our idle (fit 1.0 in every clip) and aligns the feet;
   - mirrors the west half;
   - writes `public/pl/coin/<look>.png` and `meta.json`.
4. Checks: `tools/coin_flags.py` flags clips to look at, and `tools/coin_review.py` makes a contact sheet of named clips.
5. Sheets and captures: `tools/coin_sheets.py` (GIFs, per-look and roster sheets), `tools/coin_battle.mjs <dir> <scale> <ours|pl>` with `tools/coin_side.py` (the battles), and `tools/peoples_export.mjs` with `tools/peoples_sheet.py` (cohesion).

## How it was made

Prompts and parameters for the three final units:

- **Hild** (`create_character`, `mode: v3`, `size: 72`, `view: low top-down`, `outline: single color black outline`, `detail: medium detail`): "Hild, Queen of Shards: a tall insectoid swarm queen standing upright, carapace of dark frost-violet chitin with bone-white plates, jagged pale ice shards along her arms, a fanned crown of icicles on her head, long curved ice-sickle claws hanging at her sides, small glowing violet eyes, a bright pure magenta membrane frill on her chest (team colour). Grim, muted, dark fantasy RTS unit."
  - walk (v3, S/SE/E/NE/N): "prowling forward with slow, menacing strides, ice-sickle claws held low and swaying";
  - attack (v3): "slashing forward with both long ice-sickle claws, a quick lunge and recover";
  - die (v3): "struck down: staggering, ice shards cracking off, crumpling to her knees and collapsing face down";
  - also a template `walking-4-frames` S/E for comparison.
- **Rimeling** (`create_character_pro_flash`, `template_id: dog`, 48×48, `view: low top-down`, `seed: 23`, `palette`: the 30-colour Rimeswarm palette in `ref/rime-palette.png`): "Rimeling: a lean, low, four-legged swarm predator like a starved hunting hound crossed with an insect, its whole body dark violet-black chitin, a few small bone-grey plates only along the top of its spine, two scythe-like pale ice blades sweeping up and back from its shoulders, a narrow fanged head held low, small glowing violet eyes, a thin bright magenta crest of membrane along its back (team colour), standing on all four legs. Grim, dark, muted, menacing RTS swarm unit, dark outline."
  - walk (v3): "trotting forward quickly on all four legs, legs striding clearly, head low";
  - attack: "lunging forward and biting savagely, slashing with the shoulder ice blades, then recoiling";
  - die: "struck dead: rearing back, legs buckling, collapsing onto its side and going still";
  - template `walk-4-frames` S/E.
  - A first, unpaletted try (seed 11, `990a6559-…`) came out pale cream and piglike.
- **Pikeneer** (`create_character`, `mode: v3`, `size: 56`, same view, outline and detail as Hild): "A drab mercenary pikeman, short and stocky, standing at ease: a dented dull grey steel kettle hat with a wide brim, a faded ochre padded jerkin, dull brown breeches and worn leather boots, a bright pure magenta sash across his chest (team colour). He holds a very long wooden pike upright beside him, twice his own height, its iron point far above his head. Grim, muted, desaturated dark fantasy RTS soldier, dark outline."
  - walk: template `walking-4-frames`, all 8 facings; also skeleton-v3 E and v3 E ("marching forward at a steady walk, carrying the long pike upright in one hand the whole time");
  - attack (v3, all 8): "lowering the long pike level and thrusting it forward hard, then pulling it back upright";
  - die: template `falling-back-death`, all 8.

The first round used native sizes: Hild (a) v3 text 36 px, (b) v3 with our south frame as reference, (c) pro flash locked to the rime palette with the `mannequin` template, (d) v3 text 72 px; Pikeneer (a) v3 text 28 px. Their raw output and snapped variants are in `gen/`. (d) and the 2× Pikeneer won, which is why the final round is at 2×.

Folders:

- `ours/`: our sheets exported from `unitSheet` (sides 0, 1, 3) and the proportions page;
- `ref/`: palettes and the magenta-keyed reference frame;
- `full/<unit>-raw/`: PixelLab's ZIPs unpacked;
- `style/`: the style-match round:
  - `in/`: our frames as uploaded, 1× and 2× nearest, team ramp to magenta, plus each unit's colour list;
  - `raw/`: PixelLab's output:
    - imports `30ebd7d9-…` (Pikeneer) and `0462cbb3-…` (Rimeling);
    - style jobs `23930c0b-…` (crossbowman) and `5b8e84ff-…` (swarm);
    - prompt characters `63f58755-…` and `eb9cdd48-…`;
    - crossbowman `2ff46c97-…`;
  - `ours-anim/`: route 4 back on our grid;
  - tools: `stylematch.py`, `oursanim.py`, `oursanim_sheet.py`, `crossbow.py`, `strips.py`, `contact.py`, `battle_style.py`;
- `battle/`: real battle screenshots (`?play=1`, Rime vs the Company) at zoom 2, 3 and 4, with ours in them;
- `tools/`: the scripts, run from this folder with a dev server on :5291 for the `.mjs` ones:
  - `ours*.mjs`, `battle.mjs`: capture;
  - `process.py`: snap, key and sheet;
  - `teamsim.py`: the engine's team bake, in Python;
  - `compose3.py`, `battle3.py`: the final sheets;
  - `fit.py`: the metrics below;
  - the rest: the first round.

Engine-fit metrics (`tools/fit.py`; "band" is the hue band `toTeamHue` repaints, "red" is what `toCyan` repaints, "iso" is pixels with no same-colour neighbour, a noise proxy):

| Set | Colours | Semi-alpha | Band | Red | Iso |
|---|---|---|---|---|---|
| Hild raw | 703 | 0% | 17.3% | 0% | 44.7% |
| Hild 2× / 1× processed | 31 / 30 | 0% | 0% | 0% | 23.0% / 26.6% |
| Rimeling raw | 366 | 0% | 0.1% | 0% | 17.5% |
| Rimeling 2× / 1× processed | 25 / 24 | 0% | 0% | 0% | 16.2% / 22.3% |
| Pikeneer raw | 347 | 0% | 0% | 9.9% | 29.7% |
| Pikeneer 2× / 1× processed | 45 / 42 | 0% | 0% | 0% | 19.6% / 18.1% |
| Ours: Hild / Rimeling / Pikeneer (side 1) | 133 / 164 / 217 | 0% | 0% | team red only | 41.0% / 47.1% / 32.6% |
