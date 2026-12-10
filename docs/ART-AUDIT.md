# Crown art audit

Written 2026-11-30, against `b58198d` (2× default at 1080p, 1× minimum zoom, unlimited selection).
Every capture comes from `tools/audit/capture.mjs` (see `tools/audit/README.md`); the crops here
are cut from those runs with `tools/audit/crop.py`. Items are ranked by how bad they look in
normal play at 2× and 1×, worst first. **Status** says what this pass did about each; each
section ends with the fix and an after capture taken at the same spot.

| # | Problem | Where | Status |
| --- | --- | --- | --- |
| 1 | Horses and boars don't read as animals | `src/pixel/mounts.ts` (new) | Fixed |
| 2 | Infantry too big for the tiles and buildings | `src/pixel/doll.ts`, `dollUnits.ts` | Fixed (superseded by #13) |
| 3 | Command card: tiny icons, giant hotkeys, invisible disabled buttons | `HUD.ts`, `icons.ts`, `style.css` | Fixed |
| 4 | Info panel: empty slab, mismatched group counts, clipped queue | `HUD.ts`, `style.css` | Fixed |
| 5 | Two type systems; cheap mustard menu buttons; stale help text | `pixelFont.ts`, `style.css`, `HUD.ts` | Fixed |
| 6 | Alerts and tooltips unreadable over the map | `style.css` | Fixed |
| 7 | Death is a white flash and a sprite turned on its side | `mw.ts`, `mwUnits.ts` | Fixed |
| 8 | Crown scout (ornithopter) reads as a "+" | `mwUnits.ts` | Fixed |
| 9 | Terrain still cartoony (DESIGN §6) | `terrainPalette.ts` (new) | Palette ready; awaits wiring (see Handoff) |
| 10 | Map letterboxed in black at 1× | `Renderer.ts`, map size | Open (256-map work on `main` fixes it) |
| 11 | Only four views; diagonals reuse the side view | `mwUnits.ts` | Open |
| 12 | Hover names and HP bars use the smooth body font | `HUD.ts` overlay | Fixed |
| 13 | Units out of scale with the map: soldiers as tall as trees | `dollUnits.ts`, `mwUnits.ts`, `mw.ts`, `trees.ts` | Fixed (trees await wiring) |
| 14 | Cheerful, toy-like look overall; the user wants grim | everything; see `docs/ART-DIRECTION.md` | Fixed for units, buildings, effects, UI; terrain awaits wiring |
| 15 | Sprites upside down after a partial terrain repaint | `PixelTerrain.ts` upload | Fixed at the source on `main` |
| 16 | HUD misalignment: clipped single-selection panel, mixed icon scales, clipped glyphs, zig-zag ledger, text sitting high | `HUD.ts`, `icons.ts`, `style.css` | Fixed |
| 17 | Odd shapes: candy dragons, a red-ball scout with a face, team-colour sail slabs, white sheep, loaf-shaped Horn roofs | `mwUnits.ts`, `weather.ts`, `hero/horn.ts` | Fixed |
| 18 | Lone meadow trees still the pack's lollipops; cliff faces read as black tombstones | `PixelTerrain.ts` (terrain session) | Palette lightened; painter fixes reported |
| 19 | Lair monsters used stand-ins; the lair was a grey igloo, the relic a gold bar | `monsters.ts` (new), `hero/sites.ts` | Fixed: troll, warg, lair, relic |
| 20 | Terrain: noisy grass, gravel-band cliff slopes, smeared mountains, glittery fords, black-carpet marsh, lawn under woods | `PixelTerrain.ts`, `crags.ts`, `terrainPalette.ts` | Fixed |
| 21 | Thornwild drawn with the art pack's goblins and a mammoth; Green Warden had no art | `wildUnits.ts`, `hero/wild.ts`, `monsters.ts`, `hero/hedge.ts` | Fixed (merged with the Thornwild session's art) |
| 22 | Raw magenta team colour on construction and half-grown stages | `mw.ts` `tint()`, `hero/wild.ts` `halfGrown()` | Fixed; `tools/audit/pixelcheck.mjs` scans for it |

---

## 1. Horses and boars don't read as animals (worst)

The Knight's horse is a team-coloured box on four pegs: the caparison runs from withers to hocks,
so the body has no barrel, chest or rump, and the legs are 3-pixel posts at the corners. The head
is a stub tucked behind the rider's helmet; there's no neck. From the front it's a square. The walk
cycle is two frames of the same posts shuffled one pixel. The boar is better (it has a snout and
tusks) but is a brown capsule on the same posts, and its front view is a box. At 2× both read as
furniture; at 1× the knight is a blue rectangle. The main menu blows the same sprite up as key
art, so it's the first thing a player sees.

![Knight, all facings, 6× of 1 art px](art-audit/01-knight-before.png)
![Tusk Rider, all facings](art-audit/01-boar-before.png)
![Main menu key art](art-audit/01-menu-knight-before.png)

**Fix.** Both mounts moved to `src/pixel/mounts.ts` and were redrawn:

- **Warhorse.** A bay destrier with an arched neck and a long head under a steel forehead plate. It has a deep chest, a tail and slender jointed legs (hocks bend back), and wears a team saddle-cloth instead of a full caparison.
- **War-boar.** Humped and bristling, with a wedge head carried low, a pink snout and tusks.
- **Legs.** Plotted per row from x positions, so the mounts walk in four poses (stand, stride, passing with a hoof lifted, opposite stride) in front, back and side views.
- **Coat colour.** The coat stays below the red→team hue-swap threshold in `toCyan`, so it isn't recoloured.

![Knight after](art-audit/01-knight-after.png)
![Tusk Rider after](art-audit/01-boar-after.png)
![Main menu after](art-audit/01-menu-knight-after.png)

## 2. Infantry are too big

A footman is 17–18 px tall on 16 px tiles, a head taller than a tile, and wider than a tile with
its shield. In a crowd (the new unlimited selection) the army is a carpet of overlapping heads, and
next to a 3×3 barracks (48 px) a soldier is a third of the building's height. Mounts, siege and
ships are big on purpose and stay as they are.

![Lineup at 2×](art-audit/02-lineup-2x-before.png)

**Fix.** Infantry lose a leg row and a body row. `figure()` takes the row out of the torso, the
weapon arm and robes, so a footman stands about 15 px instead of 17 (about 12% smaller). Heads keep their size, so units still read at
1×. Squat workers and sappers drop one more leg row. Riders, mounts, siege and ships are unchanged.

![Lineup at 2× after](art-audit/02-lineup-2x-after.png)

## 3. Command card

- Icons are drawn at 1:1 inside 80 px buttons, pushed to the left.
- The hotkey letter is a 26 px glyph sitting on top of the icon's right side.
- Disabled buttons (missing requirements) are near-black on near-black: you can't tell what they are.
- "ESC" overflows the cancel button.
- The 3×3 grid leaves a dead band under it.

![Command card](art-audit/03-command-card-before.png)

**Fix.**

- The card is a raised 3×3 wing that mirrors the minimap, with square buttons.
- Icons come from the new `cmdIcon()` in `icons.ts`: the sprite cropped tight and drawn at the largest whole-number scale that fits a 64 px box, shown 1:1.
- The hotkey sits in a corner tab.
- Unavailable commands are greyed but legible, and "Esc" fits.

![Command card after](art-audit/03-command-card-after.png)

## 4. Info panel

- With nothing selected, the summary sits in a small box at the left of a 1,400 px slab, with the castle art floating at the right.
- In the grouped panel (>12 units), the count digits jump from 26 px to 52 px depending on the number of digits ("12" small, "8" huge), and the portraits are tiny in big tiles.
- In a building's training queue, the queue icons are clipped by the bottom of the screen.
- With one unit selected, the portrait is small in a big frame and the full-width HP bar runs to the middle of the screen.

![Grouped selection](art-audit/04-group-chips-before.png)
![Training queue clipped](art-audit/04-queue-clipped-before.png)
![Single unit](art-audit/04-single-before.png)

**Fix.**

- **Idle.** The crest, ledger and army roster sit in one row, and the production list (up to three jobs) sits on the right of the same panel.
- **One unit or building.** A larger integer-scaled portrait; name, health, stats and description; and a side column for training progress, the queue (nothing clipped), mana and cargo.
- **Chips and grouped chips.** All counts are the same size.

![Grouped selection after](art-audit/04-group-chips-after.png)
![Building with a queue after](art-audit/04-queue-after.png)
![Single unit after](art-audit/04-single-after.png)

## 5. Two type systems, cheap menu buttons

The HUD uses the pixel font, but the game menu, field manual and end screens use Cinzel and
Alegreya, which are smooth and anti-aliased. The menu buttons are flat saturated mustard with dark
text, and they look like web form buttons. The field manual still says "Select (up to 9 units)".
Its right column is half empty.

![Game menu](art-audit/05-game-menu-before.png)
![Field manual](art-audit/05-help-before.png)

**Fix.**

- **Font.** The pixel font gains lowercase letters with two-row descenders. Every word in the game uses it in mixed case: HUD, game menu, field manual, end screen, hover names and floating text. The title screen keeps Cinzel and Alegreya.
- **Dialogs.** Text sits on dark wells inside the stone panel. Buttons are dark beveled slots: the primary one is gold-edged, the destructive ones are dark red.
- **Field manual.** It no longer claims a nine-unit limit and explains grouped selections.
- **Stylesheet.** One consolidated sheet (about 1,250 lines, by component) replaces about 2,600 lines of stacked override passes.

![Game menu after](art-audit/05-game-menu-after.png)
![Field manual after](art-audit/05-help-after.png)

## 6. Alerts and tooltips over the map

Alert lines ("Not enough food", "Our forces are under attack!") are pixel text with no backing:
the red line is unreadable over grass. The command tooltip is fine but floats over the map without
the HUD frame's edge.

![Alerts](art-audit/06-messages-before.png)
![Tooltip](art-audit/06-tooltip-before.png)

**Fix.** Each alert sits on its own dark strip, and the tooltip is a framed board right above the
command card that is sized to its text.

![Alerts after](art-audit/06-messages-after.png)

## 7. Death animation

Death flashes the whole sprite white, then shows the standing sprite rotated 90°, first plain and
then darkened. A rotated standing figure doesn't look like a body on the ground; at 2× it reads
as a glitch, and in a big battle the field fills with sideways soldiers.

![Death frames, every facing](art-audit/07-death-before.png)

**Fix.** `fallen()` in `mw.ts` turns the body on its side, flattens it by the camera's tilt and
lays it on the foot line, with a dark stain under it in the last frame. The hit flash is softer.

![Death frames after](art-audit/07-death-after.png)

## 8. Crown scout

The ornithopter is drawn from straight above as a thin cross. Every other unit is drawn in the
oblique view, so at 1× it reads as a "+" and at 3× as a weathervane.

![Ornithopter](art-audit/08-ornithopter-before.png)

**Fix.** Redrawn in the oblique view: a wooden hull with a glazed cockpit under canvas wings that
beat between two frames.

![Ornithopter after](art-audit/08-ornithopter-after.png)

## 9. Terrain still cartoony

`docs/DESIGN.md` §6 calls for a muted, naturalistic ground:

- The grass is saturated mid-green.
- The coast has a bright yellow-and-white outline.
- Trees are one lollipop stamped in rows, each with a black outline.
- The road is orange.

Units and buildings compete with the ground instead of standing on it.

![Terrain at 3×](art-audit/09-terrain-before.png)

**Fix (partial, now a handoff).** `PixelTerrain.ts` belongs to the terrain rewrite on `main`, so this
branch leaves it as it was and the grade lives in `src/pixel/terrainPalette.ts` (see Handoff below).
The after capture was taken with the grade applied at the pixel write, `terrainGrade()`:

- greens lean to olive and moss and lose a third of their saturation;
- earth leans to umber;
- the water loses some glare;
- the black ink around trees, rocks and bushes becomes a deep shadow-green.

The minimap's woods follow. The units now stand out from the ground.

Still open, for after the elevation work on `main` lands:

- ground-type blending (heath, scree, snow);
- slope shading;
- forest species and depth;
- reeds and river banks.

![Terrain at 3× after](art-audit/09-terrain-after.png)

## 10. Black letterbox at 1×

The 96×96 map is 1,536 px wide at 1×, narrower than a 1080p screen, so the view shows black bars.
The 256×256 map on `main` removes it; nothing to do here.

![Spectate at 1×](art-audit/10-1x-letterbox-before.png)

## 11. Four views

Units have front, back and side views; the eight headings snap to them, so the three east
headings share one picture. Warcraft-like readability is fine with this, but turning is a hard
cut. Drawing ¾ views for every unit is a large job; left open.

## 12. Overlay text

The hover name over a unit is drawn on the overlay canvas in Alegreya, at a fractional size that
blurs, next to pixel-crisp HP bars.

**Fix.** Hover names are pixel-font images drawn on whole pixels.

## 13. Units out of scale with the map

At 1× a soldier was about 15–17 px tall, the height of a tree (one 16 px tile) and half a farm. The
knight's horse was 26 px long. People stood as tall as trees and nearly a third of a house.

**Fix.** Targets: a soldier about 12 px, a mount 18–20 px long, and a tree about twice a man.

- **Infantry.** `figure()` builds infantry from the full doll minus:
  - a head row (the helmet or hat row);
  - two body rows, plus matching rows from the arm, robe and shield;
  - the thigh and shin rows;
  - up to five rows of bare haft from long weapons (`trimShaft`).

  The longbow is 13 rows. Heads stay big, so units still read at 1×.
- **Mounts, siege, dragons and sheep.** These used to be shrunk to three-quarter size (`shrink34()`, now removed). Every unit now stands at its full drawn size: the user chose to grow units a step because, shrunk, they were too small beside the buildings to tell apart. Champions are grown a further four thirds (`grow()` in `mwUnits.ts`).
- **Trees.** New stamps in `src/pixel/trees.ts` are 26–28 px tall with crowns 18–22 px wide. They are not in the game yet (see Handoff).
- **Buildings.** Unchanged: next to a 12 px man, a 2×2 farm (32 px) and a 4×4 hall (64 px) now read as buildings people live in. No bump needed.
- **Props.** Bushes are 6–7 px (half a man), boulders and stumps smaller. Run through `gradeStamp()` they sit in the land.

Sizes at 1× (opaque bounding box with outline; `node tools/audit/measure.mjs`):

| Unit | Before (front / side) | After |
| --- | --- | --- |
| Footman / marauder | about 17 tall (15 after #2) | 18×14 / 21×16 (helm crest and horns above a 12 px body) |
| Archer, worker, sapper | 15–17 tall | 12×14, 13×13, 13×12 |
| Magus, hexer | 21–23 tall with staff | 12×19 (staff tip above the head) |
| Knight / Tusk Rider, side | 29×30 / 28×28 | 22×23 / 21×21 (horse body about 20 long) |
| Mangonel, side | 30×30 | 23×22 |
| Dragon, side | 31×17 | 24×14 |
| Sheep, side | 14×11 | 10×9 |

Proportions gallery (`/?gallery=pixel&proportions`). From left: footman, longbowman, serf, knight, marauder, Tusk Rider, mangonel; the old pack tree, then the new trees (three broadleaf, autumn, two conifers, dead) and a 5×3-tile wood; bush, bush, boulder, stump; farm, town hall, Horn farm, barracks. The tile grid is 16 px.

![Proportions at 2×, before](art-audit/13-proportions-2x-before.png)
![Proportions at 2×, after](art-audit/13-proportions-2x-after.png)
![Proportions at 1× (shown 2×), before](art-audit/13-proportions-1x-before.png)
![Proportions at 1× (shown 2×), after](art-audit/13-proportions-1x-after.png)

The same scene in game (`scale-1x/2x/3x` in `capture.mjs`): a soldier and a knight by a farm and the town hall. The trees here are still the old pack trees, because the terrain renderer doesn't use `trees.ts` yet. For the old in-game sizes, see the lineup capture in #2.

![In game at 3×](art-audit/13-scale-3x-after.png)
![In game at 2×](art-audit/13-scale-2x-after.png)
![In game at 1× (shown 3×)](art-audit/13-scale-1x-after.png)

## 14. The grim pass

The user: "Lots of stuff just looks dumb. You can do better pixel art than this. You can do a more
grim visual art style." The rules are in `docs/ART-DIRECTION.md`: dark values, colour earned (team,
blood, fire, magic), everything worn, no toy shapes. This is done on top of `main` at `386ae41`
(256 map, mountains, flow economy), merged into this branch.

- **Screen grade** (`Renderer.ts`, with `grade()` its CPU twin for HUD canvases):
  - desaturates the world but spares team hues, fire and magic;
  - lowers the midtones;
  - cools the shadows and warms the light toward dull amber;
  - darkens foliage a step below what stands on it;
  - adds a vignette.

  Bright foliage no longer counts as a "glow" to keep.
- **Units:**
  - **Proportions.** Every figure is drawn on the full doll (about three heads tall) and shown at that size, so soldiers are lean and armoured instead of big-headed toys.
  - **Materials** (`doll.ts`): dull steel with a bright edge, weathered skin, undyed wool, tarnished brass, darker leather and fur. Orc skin is a sickly yellow-brown that stays out of the grade's foliage band.
  - **Lift.** Unit sprites are drawn 16% brighter before the grade, so armies read off the dark ground.
- **Buildings** (`weather.ts`, applied to every building and neutral site):
  - whole team-painted roofs become slate (Lionguard) or tar (Tuskborn) with a team ridge; banners keep their colour;
  - pale stone becomes granite, yellow timber turns grey-brown, and no pure white is left;
  - soot streaks run from the eaves, mud and grime climb the foot of the walls, with moss and stains.
- **Effects:** hits on units throw a dark blood spray that sometimes stains the ground, and every fallen body leaves a pool under its bones.
- **Props:** lichen-dark granite and dark olive scrub with berries and heather (no white blossoms), edged in shadow-green.
- **UI:**
  - the chrome is blackened, riveted iron plate (Lionguard) or charred planks bound in iron (Tuskborn);
  - tarnished brass replaces bright gold, and text is bone-white;
  - the title menu matches.

![Base at 2×, before](art-audit/14-base-before.png)
![Base at 2×, after](art-audit/14-base-after.png)
![Units at 3×, before](art-audit/14-units-before.png)
![Units at 3× (shown 2×), after](art-audit/14-units-after.png)
![Battle, before](art-audit/14-battle-before.png)
![Battle, after](art-audit/14-battle-after.png)
![HUD, before](art-audit/14-hud-before.png)
![HUD, after](art-audit/14-hud-after.png)
![Title, before](art-audit/14-menu-before.png)
![Title, after](art-audit/14-menu-after.png)

**What still looks wrong, and why:** the trees are still the art pack's lime lollipops, and the
coast still has its pale outline. Both are painted in `PixelTerrain.ts`, which the terrain session
on `main` owns. The grim trees (`trees.ts`) and ground ramps (`terrainPalette.ts`, now darker)
are ready for it (see Handoff).

## 15. Upside-down sprites after a terrain repaint

`PixelTerrain.upload()` sets `UNPACK_FLIP_Y_WEBGL` with a raw `gl.pixelStorei`, behind three.js's
state cache. Every sprite sheet uploaded afterwards (any unit type seen for the first time after a
building trampled the ground) came out upside down, floating above its shadow. `GameRenderer.render()`
now re-syncs the flag each frame. The root cause (use `renderer.state.pixelStorei` in `upload()`)
is reported to the terrain session.

## 16–17. Alignment and odd shapes (second pass)

The user: "theres a lot of things that have odd shapes, mismatched alignment, etc. you can start w/ the hud".

- **HUD**, measured with `tools/audit/layout.mjs` rather than by eye:
  - a single selection's details were 52px taller than the panel and got clipped; the name and owner now share a line, and the row is centred;
  - icons use one fixed scale per box for units and the largest fitting scale for buildings;
  - command glyphs are 63px in their 64px slots, and hotkeys sit inside the bevel;
  - the idle ledger is label/value pairs on one column;
  - pixel text is nudged 2px down to centre on icons;
  - a box-drag that caught a building no longer crashes the chip panel.
- **Units:**
  - dragons are regraded onto dull ash-bronze (Lionguard) and old-blood (Tuskborn) scale ramps;
  - the ornithopter is weathered canvas and dark timber;
  - the Tuskborn balloon is a seamed hide gasbag with a team band and lashed tusks, where it was a red ball with a white face;
  - ship sails are weathered canvas with a team stripe and hem (`sailcloth()` in `weather.ts`);
  - sheep have dirty wool.
- **Horn buildings:** the great hall, stronghold, citadel, bloodforge and boar pens have hide-tent roofs, a slightly bulged cone over rib poles. They were domes that reached full width halfway down and dropped straight: a loaf.

## Handoff to the terrain renderer

Nothing below is wired in on this branch (`PixelTerrain.ts` is untouched relative to `b58198d`).

**`src/pixel/trees.ts`**
- `treeStamps(): Stamp[]`: standalone trees, each a `Pix` of 28×32 with anchor `(ax 14, ay 29)` on the centre of the tree's tile at the foot of the trunk.
  - Order: broadleaf oak, ash and elm; autumn oak; two conifers; a dead tree.
  - Art is about 22 px wide and 26–28 px tall, and includes a dithered cast shadow to the lower right.
  - There is no black outline. Stamps overlap neighbouring tiles, so a repaint after felling a tree must redraw about a tile around it.
- `crownStamps(): Stamp[]`: the three broadleaf crowns and a conifer, with no trunk or shadow, same size and anchor.
  - Use them for tiles inside a wood: stamp one per forest tile in north→south order, so crowns overlap into a canopy.
  - Use `treeStamps()` on the wood's south edge and for lone trees.
  - Suggested mix: conifers on the heights, broadleaf in the vales, the odd dead tree and clearing.

**`src/pixel/terrainPalette.ts`**
- `GROUND` gives 4-step dark→light ramps: `meadow`, `moss`, `heath` (ochre dry grass), `litter` (leaf litter), `dirt` (umber roads), `mud`, `sand`, `wetSand`, `scree` and `snow`.
- `WATER.depth`: shallow→deep bands. `WATER.foam`: a soft lip and clumps that replace the white outline. `WATER.reeds`: stem and head colours.
- `CANOPY`: `broadleaf`, `conifer`, `autumn`, `dead`, `bark` (used by `trees.ts`).
- `HIGH` covers the high ground and crossings on `main`'s painter:
  - `mountain`: 7 steps, a drop-in for the height-field painter's `MT` ramp;
  - `snow`: 3 steps, which replace the pure-white summit colours;
  - `cliff` (4 steps) with `cliffCrack` and `cliffLip` (2 steps), for the south-facing rock faces and their rim;
  - `timber` (4 steps) with `timberSeam`, for bridge decks and rails, replacing the orange planks;
  - `marsh` (4 steps), `marshPool` (3 steps) and `reed` (stem, head), for the marsh.
- `terrainGrade(c, isWater)`: pulls any existing colour (pack tiles, the old tree stamps) into the muted look.
  - Greens lean to olive at about two-thirds saturation, and earth leans to umber.
  - Water loses some glare.
  - Neutral black ink becomes a deep shadow-green.
  - The cheapest wiring is to call it inside `put()`. That is exactly what the #9 after capture shows: `const [r, g, b] = terrainGrade(c, water)` in place of `rgb(c)`.
- `gradeStamp(p)`: the same grade for a whole stamp (bushes, boulders, stumps from `props.ts`).

**HUD**: the minimap paints woods as `grade(70, 104, 56)` (`HUD.ts`, `renderTerrain`) to match the canopy olive.

## Still open, next most severe

1. **Terrain**: wire in `trees.ts` and `terrainPalette.ts` (Handoff), then the structural half of §9.
2. **Four views** (#11): ¾ views for every unit.
3. **Building portraits at 1×**: in the portrait and on the command card, buildings over 52 px tall fall to 1× in their box (barracks, castles), so they look small next to units drawn at 3–6×.
4. **Building scale**: the hall and keep dwarf the 3×3 production buildings. Worth a pass once the 256-map spacing is in.
5. **Group chips by role**: the grouped panel sorts by count. Sorting by role (melee, ranged, siege) would match how players think.

## 18. Blind review at the default 3× (2026-12-01)

A fresh reviewer saw every people's roster in a shuffled in-game lineup at 3× (`node` script in the session's
scratchpad: spawn the roster on open ground near the base, `fog.revealAll`, one screenshot per people) and named
each unit without the key. Fixed the same day: the ink band at the knees of every robed figure (robes cut two
rows short of the waist: the champions looked as if they stood in front of a dark board), flyers without an
edge over the pines (a sky-lit top edge, the Ember Drake's amber belly, a lighter Moss Drake), the Great
Tusker's hidden tusks, the round Tuskborn balloon, the owl's profile, the Lion Knight's crossguard, the
Colossus's fists, the Herald's board, and fists closed over hafts.

All closed (the owning sessions were archived and the work came to this one):

- **Thornwild concealed units**: drawn at 0.8, not 0.62 (`Unit.ts`), still only for the local side; the bark a
  step lighter and every ground unit's top edge faintly lit, so dark figures keep an edge on dark ground.
- **Rimebound**: each hooded unit has its own head and colour (the Pale Hand's leather and flat brim and grey
  face, the Frostbitten's broad ice pauldrons and crest, the archer's peaked hood, the Whitesinger's floating
  halo, the Cold Seed's violet hood); the Cold Maw holds its maw open over a low ridge and a short tail; the White
  Crow is cold white, spread-winged on its diagonals; the Barrow Hounds are a pack of two; the Mouth's Hand
  grips the ground on short thick fingers.
- **Wellwrought**: the Drawer's tall glass tank over one shoulder, the Golem a size step up, the Burst
  Cistern's own clay jar and glowing dome, the Pier Guard's full-height tower shield rimmed in bronze (carried in
  front in profile), the Tender's stone block, the Sounding Kite a box kite.
- **Free Companies**: the Sellsword's plumed hat, the Arbalest's pavise, the Petardier's morion and bronze
  petard, the Camp Hand's pack frame, the Tallyman's balance scale, the Powder Cart three-quarter on its
  diagonals, the Spyglass Balloon in panels, the Hired Drake slate with saddlebags, the wagons' black spokes
  near-black.
- **Flyers and balloons**: diagonals drawn from the head-on or from-behind view, unsheared; each people's flyer
  a mark of its own (the Skyhawk's lance, the Ember Drake's amber edges, the Moss Drake's moss, the Hired Drake's
  saddlebags); the Tuskborn balloon round and shaded with a tusked skull.

Measured by repeated blind identification (shuffled lineups, the key withheld, two reviewers averaged once a
single reviewer's confidence proved to swing by about ±6 on the same art).

## 19. Air units drawn at their size, and the measure that settled identification (2026-12-01)

**Flyers and scouts at their own size, with no stretched pixels.** The user chose larger flyers (the
flyers 1.4×, the scouts about 1.8×, the ornithopter 2×), and a nearest-neighbour stretch to 1.4 doubled every
third row, which a battle review counted as pixel errors. The flyers are now drawn finer: `flyers.ts`'s `Fine`
canvas rasterises every shape at 1.4× in the 32px drawing's own coordinates, so lines stay 1px. The scouts grow
an exact 2× by EPX, with the doubled outer ink thinned back to one pixel (`epx2` in `mwUnits.ts`). The same pass
found a real pixel bug: `Pix.outline` wrote through `set()`, so on the flyers' padded canvas every ink ring sat
2px down and right of its shape, leaving an ink line inside the body and a gap outside it.

**Unit fixes from the blind rounds.**
- **Flyers:** wings rise over the back in profile (side on, the drakes read as wingless lizards). The Ember
  Drake's near leading spar is amber. The Moss Drake is pale lichen with a glowing midrib. The Hired Drake lost
  its pennant pole.
- **The Mouth's Hand:** stands as an open hand on its torn wrist and closes to a fist to take. Palm-down on its
  fingers, it was a table, spider, llama or camel in twenty-odd rounds.
- **Rimebound:** the Whitesinger's halo is a ring painted after the outline (`FigureSpec.halo`); inked, it was a
  striped hat. The White Crow has a beak, the Wearer's rime crust is off its face, the Cold Maw has fangs inside
  bone lips, and the Rime Wraith has robe folds, a team sash and tapered tatters.
- **Thornwild:** the Night Owl faces the camera on the diagonals and has ear tufts. The Rotbloom's pod rises over
  its hood. The Druid has leaf tufts. The Briarkin's club is dark knotted bark. The Stoneroot is a stump, not a
  crate. Old Rowan is broad from every side.
- **Lionguard and Wellwrought:** the Sapper's keg is a barrel held out at his side. The Burst Cistern's jar is
  cracked with aether. The Pier Guard's slab shows its face side on.
- **Free Companies:** the Arbalest's pavise is a planked board with a team stripe.

**Night.** Living units keep their own hue against the grade, and team cloth leans a third of the way to the
team colour. Flyers are moonlit a step more. Large sprites (frames 34px and up) have the pixel under their top
outline moonlit, so a drake over a siege engine keeps its silhouette. The thrown stone is a step paler, because
the grade took it to a black disc. The 600-unit night fight runs at 58 fps, with the GPU at 0.7 ms and 169 draws.

**The measure.** Counting "sure at a glance" swung ±7 between reviewers and shuffles on the same art: 46 and 60
on one round, and 47–55 across rounds 25–29, with or without a 4× zoom. That swing is larger than a pass of
fixes moves it, so the coordinator replaced it. Each lineup unit now carries a number drawn under it, the
reviewer maps names to numbers in JSON, and a grader checks every answer against the shuffle's key.
- **The bar:** all 73 named correctly in three independent rounds, with no pair confused twice.
- **Result:** 73/73, 73/73 and 73/73 (55, 64 and 65 marked sure). No pair was confused in any round.

**Battle review (thematic, pixel errors, fidelity, scale, contrast, style).** Two independent reviewers scored
the same six captures after the night-separation fix. Both gave a minimum of 4 / 3 / 2 / 3 / 3 / 4.
- **Better than before:** well-coin by day scores 4 on every criterion in every review, and wild-rime and
  crown-horn by day reach 4 in most. Pixel errors went 3, 3, then 4 in reviews 7 to 9, then 3 in the last
  three.
- **Still open, and the one real item:** large units over a melee at night. In crown-horn at night, the Skyhawk
  and the Ember Drake hover straight over the middle of the fight and, with the siege engines under them, make
  one tan-and-orange pile. Both reviewers' top fix is to separate flyers from the ground fight (more visible
  lift and a detached shadow). Flyer height lives in the sim (`AIR_Y` in `Unit.ts`), so that change belongs
  with whoever owns the sim, not in art.
- **Pixel errors at 3:** one reviewer named a charging knight caught mid-flash under dust (a capture moment),
  and one named a boulder's 50% ground shadow, a deliberate in-the-air cue.

**Then a view-only lift for flyers** (`FLY_LIFT` in `sprites.ts`): living flyers are drawn 1.6 world units over
the sim's flying height, with their shadow and ring left on the ground. The sim's `AIR_Y` is untouched, and
the hit box follows the sprite's `dy`. verify-crown `click-units` selects the Skyhawk and the Ornithopter by
head, both sides and the middle. `box-select` passes.
- **A failure that is not from the lift:** `click-units` fails on the Halberdier's left and middle with or
  without it (checked with the lift set to 0). The staged Halberdier stands behind the barracks tower, and the
  picker correctly takes the building drawn in front, so the journey's staging needs to move him clear.
- **Re-scored by two reviewers:** a minimum of 4 / 3 / 3 / 4 / 3 / 4 and 4 / 3 / 2 / 3 / 3 / 4. Day battles
  scored 4 on every criterion in both reviews. Night with flyers over the melee is still the open item.
- **Two further night notes:** the Moss Drake's faint concealment veil (a real cue for its own player, a forest
  walker over woods) now shows over open ground, because the sprite is drawn above its root. The thrown stone
  still reads to one reviewer as a dark ring.

**Last fixes, then reviews 13 and 14** (two reviewers each):
- **Flyer halo:** a dark band two pixels round every living flyer, drawn under it over the ground fight and
  stronger at night. It is one instanced pass per flyer sheet. The night fight measured 57 fps, GPU 0.84 ms,
  186 draws.
- **Woods veil:** flyers no longer wear it.
- **Downed flyers:** squashed without stripes and inked round again.
- **Moss Drake:** the membrane is a grey lichen the grass can't match.
- **Stoneroot's boulder:** now a rock rather than a cream box.

Review minimums after the halo: 4/3/2/4/2/4 and 4/3/2/4/3/4. After the veil and corpse fixes: 4/3/3/4/3/4 and
4/3/2/4/3/4. Scale holds at 4, and the day battles score 4 on fidelity and contrast. Night with two flyers over a
packed melee is still 2–3 on fidelity and 3 on contrast. The cause is the battle capture itself: 18 units
spawned 2.2 apart, with both flyers in the middle of their formation. Reading that pile any better needs a
gameplay change (flyers holding apart from the melee) or a different camera, not more sprite work.

**Then (at the user's "continue"):**
- **Halo per flyer:** each flyer draws its own halo in its own quad, so overlapping flyers ring off each other
  too. The night fight measured 57.5 fps, GPU 0.77 ms, 167 draws.
- **Fallen infantry:** laid out without the standing figure's ink seams. Turned on their side, the seams were
  rows of ink, read as a barcode.
- **Lantern warm rim:** lights only the outer silhouette, since a spoked wheel's gaps glowed as a hoop.

Reviews 15 and 16 (two reviewers each): 4/3/2/3/3/4, 4/3/3/4/3/3, 4/3/2/4/3/4 and 4/3/2/4/3/4. Well-coin by day
scores 4 everywhere, and every reviewer found the infantry, palette, style and the 3-pixel grid on brief. The 2
is always the same scene: crown-horn at night, with the Skyhawk and the Ember Drake over a packed melee.

**Last view-only steps for flyers:**
- **Lift:** drawn 3 world units over their sim height (`FLY_LIFT`).
- **Spread:** flyers overlapping on screen ease apart sideways (`UnitBatch.spread`); the hit box follows `dx`.
- **Halo:** each flyer's halo leans to its side's colour.
- **Night:** no extra saturation on flyers, and the ground's darks lifted a step.

Picking hits all 12 flyers and scouts, and verify-crown `click-units` and `box-select` pass.

**Final battle scores (review 19, two reviewers):** 4 / 3 / 3 / 4 / 3 / 4 in both, as the minimum across the six
captures. No image scored 2. The day battles scored 4 on every criterion in five of six reviews: crown-horn,
wild-rime and well-coin from one reviewer, crown-horn from the other.

**Accepted as a known limit (the coordinator's decision, 2026-12-02).** Night, two flyers of opposite sides over a
packed melee, holds at 3 on fidelity, contrast and pixel errors, and reached 2 in earlier reviews. Flyers going
over a fight is the game working as intended, and the art doesn't dictate positioning. What would move it if we
revisit:
- isolating the hovered or selected unit (dim everything else under the pointer);
- a flyer outline on hover;
- the night list the last reviews agreed on: a dark-value floor for the darkest palettes (the Rimebound's hood,
  the strider's underbody), a warm and soft edge on the light pool, and a lit rim on the thrown stone so it stops
  reading as a glyph.

**After the close, at the user's "continue":**
- **Night floor:** the darkest painted values of living units now have a floor at night.
- **Thrown stone:** rimmed in dark stone rather than ink.
- **The fallen:** drawn under every living unit, a downed flyer too, and writing no depth.

**Final scores (review 21, two reviewers):** 4 / 3 / 3 / 4 / 3 / 4 in both, as the minimum across the six
captures. All three day battles scored 4 on every criterion in one review, and two of the three in the other. The
3s are the night battles only.

What would still move it:
- **The fallen at night:** they read as a dark smear with red flecks and loose team-ring pieces. Give them a lit
  rim and lift their values above the ground at night, and hide the team ring under a corpse.
- **Night flyers:** they read as flat, pale cut-outs against the grade. Grade them with the night (darker and
  cooler, keeping the rim), and give overlapping flyers a stronger separating outline.
- **A dark outlined box behind a red unit** at the bottom edge of well-coin at night, seen once and not traced.
- **The Cold Maw:** still reads as a toothed grey box. It needs a head, jaw and legs.
- **Earlier items:** the Moss Drake reads as a shark, and the hover or selection isolation and flyer outline on
  hover listed above.

Captures: `docs/art-audit/zoom/` (roster at 3×, the battles by day and night, the 3×-against-4× A/B).

## 20. The art director's overnight pass (2026-12-03)

Captured with `tools/audit/director.mjs` (new): a real mixed fight between two peoples (four melee, three ranged, a
caster, two cavalry, siege, a flyer and a worker a side) beside each side's buildings (one standing, one rising, one
burning), on any map, by day or night, at 3× and 1×, with the HUD hidden so only the world is judged. `--late` triples
the armies; `--base` also shoots the local base after a four-minute AI start. Before/after sheets per round are in
`docs/art/production/director/`.

### The ranked list (what a player notices first in a normal battle)

| # | Problem | Where | Status |
| --- | --- | --- | --- |
| 1 | Every open field on every map is typed over with the same four dark "tuft" glyphs (and "=" pebbles, dark heather specks on snow and ash) | `props.ts` `groundDetailStamps`, `PixelTerrain.props` | Fixed, round 1 |
| 2 | Sward fields (bare earth, dry and lush swards, a bog's rim, a yard's edge) end in 2px hashed or dithered speckle: a grey smear round every base and bog | `PixelTerrain.repaint` | Fixed, round 1 |
| 3 | Building shadows' penumbra a two-pixel checker that reads as mesh on flat ground | `lighting.ts` `castShadow` | Fixed, round 1 |
| 4 | The Council's wrought show their side only in a few chest-plate pixels; the Mangoose's plate is 6×4 on a thin runner | `councilUnits.ts` | Fixed, round 2 |
| 5 | The title's live battle fights with only three of the six peoples (a stale "the newer three borrow art" note) | `ui/titleBattle.ts` | Fixed, round 2 |
| 6 | Firelight by day steps in eighths with an ordered dither: a hard warm checker round every burning roof on snow and sand | `Renderer.ts` | Fixed, round 2 |
| 7 | Team colour is a garnish, not a mass: a 2–4px sash and the foot ring, 2–10% of a sprite, so armies read as beige people | every people's unit art | Fixed, round 3 (13–24% on most units) |
| 8 | Roles inside a people share one silhouette (Empire archer and footman, Company hats and coats, Elm pillars, Gnash lumps) | every people's unit art | Fixed, round 3 |
| 9 | Magic light pools flood their yards: the Gnash's acid green, the Rime throats' violet | `lighting.ts` `lightOf` | Fixed, round 3 |
| 10 | Cinderwaste yards and roads are cool grey slabs; the Hearth's cinder is pastel salmon | `terrainPalette.ts` | Fixed, round 3 |
| 11 | The Rime crust is a perfect pale disc round the hall at 1× | `render/RimeOverlay.ts` | Fixed, round 3 |
| 12 | The Company's in-cover mark is a white map pin over the squad | `companyMarks.ts` `cover()` | Fixed, round 3 |
| 13 | At night the ink outline is lifted to a grey-brown no darker than the ground: sprites look flat, pasted on | `unitBatch.ts` night lift | Fixed, round 3 |
| 14 | A rectangle of fresh ice at 1× on the Long Ice | the mere's freeze repaint (`Shifts`), chunk by chunk | Not a fault in play: it wipes in within a second; the capture's time jumps outran the painter (`director.mjs` now lets it catch up) |
| 15 | The Council's struck-through bolt over a building off the grid | `ui/PowerOverlay.ts` | Kept: a status mark like C&C's power-off icon, shown only because the capture spawns Council buildings off the grid |
| 16 | With 34 units selected nothing in the world says which; one or two selected wear neon `#38f048` bracket boxes, a mesh each | `pixel/art.ts` brackets | Fixed, round 4 |
| 17 | The Night Elms' Grove is a dead tree without its side's colour | `elms/kit.ts` | Fixed, round 4 (banners) |
| 18 | Some seat colours are weak on some peoples: the yellow seat's Council wrought read beige at 3× (the Moot), and the blue ramp sits darker than the red | shared `pixel/palette.ts` team ramps | Fixed, round 5 |
| 19 | Open ground is flat: wide fields read as one green, one white or one tan with soft blotches, where WC2's grass had tile-scale detail | `PixelTerrain.grain` | Fixed, round 5 |
| 20 | At 1× the dry swards read as broad dark stains across every green field (an eighth darker than the base sward, then deepened by the screen grade) | `PixelTerrain.ts` `DRY` | Fixed, round 5 |
| 21 | Our armies look small in a wide field | the default zoom (`Renderer.scale`) | Changed to 4x at 1080p (the user's call, 2026-12-03, after the second review), then 5x with the wheel to 8x (2026-12-09: units bigger) |
| 22 | A side can't be told by its colour on many sprites: the Council's khaki-and-tan Moot army, the Night Elms bone-grey at night with blue at the feet, black seat 7 on everyone's ink, buildings' banners greyed at night, pennants too small to read | every people's art, `palette.ts`, the screen grade | Fixed and measured, round 6 (`tools/audit/teamcheck.mjs`: 156 of 156 sprites failed, now none) |

### Round 1: the ground

- **Tufts** are clumps now: four to seven blades fanned from one root, the middle tallest, shaded inside the sward's
  own ramp (root a step under it, blade a half step, only the tallest tip lit), ten variants instead of four. At half
  the sward's value the old combs read at 3× as dark letters typed across every field, the same four everywhere.
- **Pebbles** are one rounded stone, lit on its upper left, with one or two smaller ones beside it (two stacked bars
  read as an "=" sign). **Heather** grows only on the green maps (forest, autumn, swamp); on snow, ash and baked
  earth it was dark specks.
- **Field edges.** Every sward field's edge (bare earth, the dry and lush swards, a bog's rim, a trodden yard's edge)
  is now a clean contour bent by a fine smooth noise, and the swards meet through one band of the colour halfway
  between them. The old edges added a 2px hash or an ordered dither to a field that runs flat for tiles, so the dither
  decided across whole patches: the speckled smear round the Gnash Yurt was a bare-earth patch, not wear at all.
- **Building shadows**: the penumbra's dither is narrower (±0.11 of a step, from ±0.25).

![Vale before/after](art/production/director/r1-terrain/vale-crown-coin-3x-2.png)
![Cinderwaste before/after](art/production/director/r1-terrain/full/waste-coin-rime-3x-2.png)
![Drowned March base before/after](art/production/director/r1-terrain/full/march-horn-wild-base.png)

### Round 2: the Council's side, the title, firelight

- **The Council's wrought** wear pauldrons enamelled in the side's colour (every walking wrought, from the bot builder),
  and the Mangoose's thighs are cased in it, with enamel panels down its hull's flanks head-on and from behind.
- **The title** fights with any two of the six peoples.
- **Firelight by day** steps in sixteenths.

![Council before/after](art/production/director/r2-council/winter-well-horn-3x-2.png)
![Mangoose after](art/production/director/r2-council/mangoose-after-5x.png)

### Round 3: every people's colours and roles, light, ash and cinder

Five agents, one people each (the Council had its turn in round 2), raised the team colour to a mass on planes the
camera sees from all three views, and gave each role a signature outline; heights and frames are unchanged.

- **The Empire:** gambesons, tabards, surcoats and hoods in the team colour; caparisons that grow with each Age; the
  quiver moved to the hip (its fletching beside the head made the archer the footman's twin); the crossbowman's back
  pavise; a team counterweight and banner on the trebuchet. 2–14% to 13–22%.
- **The Company:** a three-pixel sash, a dyed sleeve on the weapon arm, team hat covers; the handgun dark gunmetal
  and two pixels wide (bright, it read as a sword); a pavise carried in front; painted mantlets; closed saddle cloths.
  The in-cover mark is a small muted heater shield, not a white map pin. 3–8% to 12–19%.
- **The Gnash:** faces wider and lit, tusks past the jaw; per-role headgear (horned helm, goggled cap, team hood,
  head-wrap); team shields, pelts, tubes and kegs; flank hides on the boars. 0–17% to 9–30%.
- **The Night Elms:** three roles apart at 1×: the Sentinel's team hood and deep D of a bow, the Clause's leaf mantle and
  raised talon staff, the Talion's team A-line robe and feather fan; pale wood, bone and silver a step darker so the
  brightest pixels are accents at night. 3–10% to 12–27%.
- **The Rimeswarm:** the beasts' carapace is graphite (`HIDE`), its back the team's paint with a pale lit edge and dark
  seams, crests deep at the root; violet only in eyes, throats and cores; flat steps, no dither, so a melee at night is
  shapes, not a checker. 2–9% to 12–24%.

The world:

- **Light from magic** is half way to white (`lightOf`): the Gnash Bitterium and the Rime throats tint their ground
  instead of dyeing it.
- **Ink stays ink at night:** the unit night lift and its floor now leave the 0x171717 outline alone.
- **The Cinderwaste's** trodden earth is a darker warm dust, and the **Hearth's** cinder a dark rust.
- **The Rime crust** is looked up through a slow two-tile warp, so it creeps out in lobes.
- **Blast marks** have a crater's lip of thrown earth.
- `director.mjs` fights a hostile seat and names its files from the peoples actually fighting, raises each people's own
  building, holds the dev server's hot reload off and lets the painter catch up after its time jumps; its later shots
  are in the melee.

![Empire](art/production/director/r3-empire/battle.png)
![Company](art/production/director/r3-company/battle-day-3x.png)
![Gnash](art/production/director/r3-gnash/battle-day-3x.png)
![Night Elms](art/production/director/r3-night-elms/battle-3x-day-night.png)
![Rimeswarm](art/production/director/r3-rimeswarm/rimeswarm-blue-3x.png)
![Gnash light at night](art/production/director/r3-world/gnash-light-night-3x.png)
![Cinderwaste earth](art/production/director/r3-world/waste-earth-1x.png)
![Hearth cinder and crust](art/production/director/r3-world/hearth-cinder-creep-1x.png)

### Round 4: the selection mark, the Grove's banners, the final sheet

- **One selection mark** (`render/SelectMarks.ts`) for a unit, a crowd of forty and a building: a thin ellipse at the
  feet, as SC2 draws it, one art pixel wide round the team ring (or a building's footprint), its near arc lit and its
  far arc a step darker, with an ink rim outside it. It reads on grass, snow, ash and mud. The colours are:
  - your own units: a pale sage. A saturated green was taken for foliage by the screen grade and sank to the sward's
    value.
  - allies: teal;
  - foes: rust;
  - the neutral world: old gold.

  A flyer's mark rings its shadow on the ground. The mark's pixels carry the unit flag, so the night grade keeps its
  colour. Every mark is one instance in one batch, so forty selected cost the same single draw as one. The night fight
  draws 93 against main's 101, at 59.9 fps on both.
  The neon bracket boxes, a mesh each, are gone; the HUD's thin bars (`ui/fieldBars.ts`) still ride over the mark.
- **The Night Elms' Grove** hangs its side's colour as banners from the boughs and in the hollow's door.
- **The art bible** (`docs/factions/ART-BIBLE.md`) follows round 3: the Rimeswarm's team back and graphite hide, the
  Empire's broad heraldic cuts.

![Selection marks](art/production/director/r4-select/marks-3x.png)

### Round 5: seat colours, the ground's grain, unit scale

- **Eight seats.** Seats 0 and 1 keep the steel blue and the red. Seats 2–7 get hand-picked ramps in `pixel/palette.ts`, the
  one module the team bake reads: lemon, emerald, violet, orange, magenta and black. They replace hue-rotated copies,
  whose yellow went tan and whose grey seat had no mass. Seats 2–7 recolour seat 0's art pixel by pixel through
  `mw.ts toTeamHue`, so every people takes the same ramp.
  - **Team paint is tagged.** Every texel of team paint carries alpha 254 (`sprites.ts teamPaint`), which the unit
    shader writes to the frame. The screen grade's foliage, tan and night pulls skip those pixels
    (`Renderer.ts`), so the grade no longer sinks a yellow to tan or an emerald into the sward.
  - **The Council's lid** is enamelled in the side's colour from every view. It uses the ramp's middle, because its top,
    a pale steel, read as sheen on snow.
  - **Checks.** All eight seats on six peoples (`tools/audit/seats.mjs`, new) on grass, snow, ash and mud, and at
    night on the Vale and the Winterfold.
  - **Colour-blind check** (Machado 2009 matrices, CIELAB ΔE76). The minimum ΔE between the first four seats is 32
    under protan, 26 under deutan and 26 under tritan. Across all eight seats with normal vision, the closest pair is
    red and orange at 25. The colour-blind palette (Settings) is unchanged apart from the tag.
  - **The coordinator's three named cases** all read now: the Moot's Council in yellow, the Winterfold's Council in
    its own colour, and the Night Elms blue at night. Perf for the night fight: 59.9 fps and 92 draws on both builds.
- **The ground's grain** (`PixelTerrain.grain`) is painted once and costs no draws. Marks are a few pixels across and
  gather in clusters a few tiles wide, with quiet ground between, so every screen has both. They stay within about
  ±16% of the ground's value, under the armies. Per theme:
  - green maps: tufts, clover, the odd stone, and shade toward a wood;
  - the bog: tussocks;
  - snow: wind-ripples and twigs. The ripples' lee is set to a value: the snow tone clamped a scaled one back to white;
  - baked earth: cracked plates and grit;
  - ash: clinker and the odd cinder.

  A full-map repaint costs 7.3–8.2 s against main's 6.5–7.0 s. That painting runs in the background, time-sliced, and
  is budgeted at a minute; startup is unchanged.
- **The dry swards** keep their ochre hue but now match the base sward's value. At 1× they had read as stains.
- **Unit scale**, measured on our own captures; no WC2 image is in the repo.
  - **Ours at 1080p:** the default zoom is `round(innerHeight / 360)`, which is 3×, so a tile is 48 px. A man stands
    about 51 px, plus 6 px of ring. The 924 px of play view above the HUD holds about 18 unit heights (16 counting the
    ring).
  - **WC2 at 640×480:** the 448 px view held a 28–32 px footman about 15 times.
  - **So by height** our units read within about 15% of WC2's. Against the tile, both are about one tile tall.
  - **The real difference is width.** WC2's square view was 14 tiles across; ours is 40. The same army in a field
    nearly three times as wide reads small.
  - **4×** (tested, below) gives about 14 unit heights, a little larger than WC2's, and a view 30 tiles wide. It
    also halves what a player sees of a SupCom-scale fight. This is a design call, so the default stays at 3×;
    the wheel steps 1× to 5×. If the user wants WC2's closeness, the change is one line:
    `Renderer.scale = round(innerHeight / 270)`, clamped to 2–5.

![Seats on snow](art/production/director/r5/seats-winter.png)
![Seats at night](art/production/director/r5/seats-vale-night.png)
![Dry swards at 1x, before and after](art/production/director/r5/dry-sward-1x-before-after.png)
![The same fight at 3x and 4x](art/production/director/r5/scale-3x-vs-4x.png)

### Round 6: team colour, measured

Fixing palettes by eye had not converged, so round 6 makes it a check. `tools/audit/teamcheck.mjs`:
- bakes every people's units (at their idle facings) and buildings (standing) for all eight seats;
- runs them through the game's own screen grade (the real shader, on an atlas, off the lamps), by day and at full night;
- measures at 1×, against the seat that comes out worst:
  - **share:** the part of the opaque pixels that changes with the seat;
  - **3×3:** whether the team colour holds a solid 3×3 patch;
  - **banner** (buildings): the largest connected team patch;
  - **ΔE:** CIELAB ΔE76 from the sprite's own body ramp. This is the median over team pixels of the distance to the nearest of the colours making up at least 3% of the body, ink left out. Against every stray pixel, one yellow rivet sank a lemon seat that read plainly.

It judges each people's own roster and build list; the world's creatures and sites are listed but not judged.

```bash
node tools/audit/teamcheck.mjs --url http://localhost:5281 [--f well] [--md out.md] [--json out.json]
node tools/audit/teamcheck.mjs --url http://localhost:5281 --sheet units.png              # eight seats, day then night, 3×
node tools/audit/teamcheck.mjs --url http://localhost:5281 --sheet bld.png --buildings    # the same for buildings, 2×
```

**The bar, tuned by eye on the worst cases:**

| Kind | Share | Patch | ΔE, day and night |
| --- | --- | --- | --- |
| Unit | ≥ 10% | a solid 3×3 in at least a quarter of its facings (a front-on tabard reads; a side-on sliver doesn't) | ≥ 20 |
| Building | ≥ 2% | one connected patch of ≥ 24 px | ≥ 20 |

The suggested unit bar was 12% with a 3×3 in every facing, but the Crown's worker, footman and archer read plainly at 10% with a front-on tabard. A building is many times a unit's size and carries its side as WC2's did, in a banner, so its bar is size, not share. The Crown's hall, two 3×8 banners at 3%, read at a glance; a 1% pennant on a mill did not.

**Before and after.** Both tables are the final check on the same bar. "Before" is round 5's code (8f10d53): seat 7 black, buildings untagged.

| People | Sprites | Before: flagged | Before: under the share | Before: no 3×3 or banner | Before: ΔE < 20, seats 0–6 | After: flagged |
| --- | --- | --- | --- | --- | --- | --- |
| Crown | 26 | 26 | 14 | 11 | 1 | 0 |
| Gnash | 30 | 30 | 10 | 8 | 10 | 0 |
| Night Elms | 25 | 25 | 5 | 2 | 4 | 0 |
| Council | 26 | 26 | 13 | 9 | 0 | 0 |
| Rimeswarm | 24 | 24 | 7 | 2 | 5 | 0 |
| Company | 25 | 25 | 4 | 7 | 0 | 0 |
| **All** | **156** | **156** | **53** | **39** | **20** | **0** |

Every sprite failed before, because black seat 7 sat within ΔE 10 of every people's ink and dark armour. Leaving seat 7 aside, 64 still failed on share or ΔE alone.

![Round 5 above, round 6 below: eight seats by day, then at night](art/production/director/r6/teamcheck-before-after.png)

**What changed:**
- **Seats** (`pixel/palette.ts`, `pixel/mw.ts`, `render/Renderer.ts`):
  - **Seat 7** is now cyan-teal (`#18a4b0`), between the blue and the emerald (ΔE 48 and 56). The colour-blind palette is unchanged.
  - **Seat 0** is baked onto its steel blue, the way seats 2–7 are (`toTeamHue`). The art pack's cyan and the dolls' light cyan had been left to the screen grade's teal-to-blue shift.
  - **The grade's teal-to-blue shift** now touches land only. On units it pulled the Council's sea-green ley onto the teal seat.
- **Buildings' team paint is tagged** as units' is (`sprites.ts tagPaint`). Colour blends by the material's opacity as a constant, and the fragment's alpha carries the tag, so the screen grade keeps banners' colour through the foliage pull and the night. Before, an emerald banner went to sward and every seat's went grey at night. This was checked in game on the placement ghost and on a burning building at night.
- **Tagged paint holds whole** by day and at dusk, as it already did at night and in a storm. The day grade's 85% keep had greyed a lemon toward the Council's brass.
- **Each people's own kit carries its side:**
  - **Crown:** banners lengthened and widened on every building through all four Ages, with standards on the mining camp and the Ley Well. The Skyhawk gets a team housing; the sapper a team jack and hose. The Ley Well's water sat on `toTeamHue`'s saturation line and turned yellow for seat 2; it is moved off it.
  - **Gnash:** war-hides (a dyed hide on a bar, swallow-tailed, horns of Gnash in bone) on the hall, keep, castle, farm, guardtower, workshop, chapel, leywell and mineworks. The old hide fill shaded every hide down to near-black.
    - The Drudge and the Borrowed wear tabards; the Borrowed's rag covers its skull, its portrait to match.
    - The sapper's keg is one painted face, and the flyers' hides and the camp's saddle cloth are bigger.
  - **Night Elms:** the foot folk wear a team tunic on the chest; they had read at night as bone-grey figures with blue at the feet.
    - Wings carry a dyed bar; the Gaunt a team mantle; the whisp glows in its side's colour.
    - Ribbons are in the ramp's upper steps, off the night leaves' blue-grey. The Moonwell's pool is dark water round a pale core, not lavender to the rim, and the Hauntress's glaives are silver.
  - **Council:** a deeper enamel lid clear of the head, enamelled thighs, and a full back plate (an `ENAMEL` ramp of the team's middle and light steps). The Torcher's kite is enamelled, as are the Beadle's dome, the Humming Kite's box and the Ingeneer's cap and tunic. Buildings get bronze-rimmed enamel plates; plates stay under 36 px, or `weather.ts` turns them to slate.
  - **Rimeswarm:** the deep violet throats and pools are paler, since they had been the violet seat's own paint. Team sails were added to the smith, arcane, aviary, workshop and mineworks. The Defroster's hood and halo are off blue, and the Hand, Hild and the Defroster carry more team.
  - **Company:** doublets are particoloured. Hats and crests keep their saturation (the sky lift had washed seat 0's cyan to white, which the seat recolour then skipped). The Lairbreaker gets a broader jack and the Hired Drake a caparison. Standards fly at every camp building.
- The check judges a building standing: a Company camp's last frames are its packing.

**Gates:**
- `npm test` (214), determinism (the ban, `tools/determinism.mjs`, and the smoke's replays), the sim boundary, and smoke all pass.
- The stature table is unchanged.
- Perf for the 600-unit night fight, main's build against this one, interleaved, two pairs of runs: 60.0 fps on both; main-thread work 4.4 and 4.7 ms against 5.7 and 4.6 ms, which is load noise (render call 0.61–0.88 ms on both); 43 draws against 44–47.

### Round 7: roles, motion, effects and six terrain spots, measured

A fresh-eyes review scored the game against WC2 (3 = as good as WC2):
- terrain 4 and lighting 4;
- unit readability 3, buildings 3, cohesion 3;
- animation 2, effects 2.

It named the cases: the Empire's Militia, Archer and Monk as "the same small blue figure", a Trebuchet with no arm at rest, the Night Elms' grove of identical trees, six identical Gnash Power Drums, a boar rider broken from some facings, attacks that barely moved, invisible casts, the Company's gunsmoke as dither static, and a white-glove Hand.

**Groundwork** (1d4c5ac, 91f4824, 311912b, 7b331b0):
- **Units breathe.** A one-frame idle becomes four (`pixel/idle.ts`): the pose held, then the head and shoulders settled a pixel onto the waist. Each model starts at its own breath. Engines, wagons and camps stay still, and a people's own longer idle keeps its own frames.
- **Working buildings move.** A building can draw work frames (`Hero.work` or the Empire spec's `work`, `mwBuildings.ts motionOf`), cycled at 6 fps while it trains or researches, or always.
- **The role check.** `src/pixel/artcheck.ts` measures the frames as drawn, and `tools/audit/rolecheck.mjs` reports and draws its sheets:
  - **Unit pairs:** idle frames laid at their feet, facing by facing.
    - `sil`: 1 − the IoU of the two silhouettes.
    - `read`: also counts overlapping pixels more than CIELAB ΔE 25 apart.
  - **Building pairs:** stood on their footprints, compared by `sil` and `read`, plus `shape` with size taken out. A big Ancient and a small one are the same tree; silhouette alone missed that.
  - **Motion of each action:**
    - distinct poses;
    - reach from rest;
    - how far a death's first frame is from rest, shifts of up to 2 px forgiven.
  - **Flyers:** never drawn idle, so their idle isn't judged.
- **The bar** (`artcheck.ts BAR`, tuned by eye on the worst cases):
  - **Unit pairs:** sil ≥ 0.30 and read ≥ 0.45.
  - **Attacks:** ≥ 3 poses and reach ≥ 0.20.
  - **Deaths:** the first frame ≥ 0.15 from rest, with ≥ 2 poses.
  - **Idles:** reach ≥ 0.03.
  - **Building pairs:** sil ≥ 0.25, read ≥ 0.45, shape ≥ 0.15.
- **It's a test.** `tests/art.test.ts` runs every people's units and buildings in about 7 s. A pair passed by eye under the bar is named with its reason in `PASSED_BY_EYE`; only one is, the Empire's Mining Camp ~ Town Hall.

```bash
node tools/audit/rolecheck.mjs --url http://localhost:5281 [--f crown] [--md out.md] [--sheet roles.png] [--anim anim.png]
```

**Before and after**, 342 unit pairs, 466 building pairs, 67 units:

| People | Flags before | After | Record |
| --- | --- | --- | --- |
| Crown | 26 | 0 (1 passed by eye) | [r7/crown](art/production/director/r7/crown/README.md) |
| Gnash | 14 | 0 | [r7/horn](art/production/director/r7/horn/README.md) |
| Night Elms | 10 | 0 | [r7/wild](art/production/director/r7/wild/README.md) |
| Council | 12 | 0 | [r7/well](art/production/director/r7/well/README.md) |
| Rimeswarm | 23 | 0 | [r7/rime](art/production/director/r7/rime/README.md) |
| Company | 14 | 0 | [r7/coin](art/production/director/r7/coin/README.md) |
| **All** | **99** | **0** | |

Teamcheck held at 156 sprites and 0 flagged throughout. Nothing was tuned to the measure: each fix was judged on the sheets at 1× and 3×, and in a battle.

**What changed, by people:**
- **Empire** (05e18e9, c2a72fb):
  - Militia, Archer and Monk read by outline:
    - the Militia has a chest-wide round shield and a knobbed club;
    - the Archer has a feathered cap and a short bow;
    - the Monk's habit falls in a bell.
  - Blows read from behind: the weapon is heaved over the shoulder.
  - The Trebuchet's arm rides slanted over the cart, with the sling hanging, and its idle swings the sling.
  - Every 3×3 building has its own outline, and the Town Sentry's bell rings while it works.
- **Gnash** (75bd6ec, e0d20e1):
  - Attacks wind up, strike and recover.
  - The boar shows from every facing.
  - The mill, aviary, workshop, stables and chapel are each their own shape.
  - Power Drums come in four rigs, each also mirrored, chosen per plot and view only. Every rig is always beaten.
- **Night Elms** (750b868, 3fd192f):
  - Every grove building is its own tree: a Moonwell is not an Ancient.
  - Riders and casters attack with their bodies, and deaths topple.
  - The foot folk breathe and their cloaks' hems stir.
- **Council** (ea507a5, 0984859, 21f4e8b):
  - The wrought hum at rest in four states and strike in four poses.
  - They fall at once.
  - The works move while they work.
- **Rimeswarm** (6c4c98b, d7e967b):
  - Every building has its own shape and living work frames.
  - Deaths break at once, and attacks reach in every facing.
  - Armour and ice glaze lie in flat bands that follow the form. The kit's `tone()` had Bayer-dithered the wide ramps into a checker.
- **Company** (e7a8327, deaca9a):
  - Each weapon has its own attack: aim, kick and ram; thrust; weigh; chop.
  - The guns idle and blow up.
  - Every man has his own idle, and every camp building has its work frames.

**Effects** (4c19a87, [r7/effects](art/production/director/r7/effects/README.md)):
- **All 37 spells read.** Each has a cast, an impact and a ground ring in its people's own shape and colour: the Empire's sun ring, the Gnash's toothed Bitterium ring, the Elms' moon points, the Council's ley octagon, the Rimeswarm's lobed crust, the Company's ledger ring. Before, most had a sound and nothing on screen.
- **Blows** are each people's own 4-frame impact, 13–15 px at the peak, spraying what they land on (`stuffOf`): blood from flesh, sparks off plate, ichor from chitin, splinters, chips.
- **Gunsmoke** is soft pixel puffs in three values that thin by whole clumps. There is no dither anywhere.
- **The Overmaw's Hand** is graphite hide with violet shadows.
- **Cost:** one instanced batch per kind, two draw calls at most.

**Terrain** (07777fd, 7fa460d, c221a8b, [r7/terrain](art/production/director/r7/terrain/README.md)):
- **The Waste and March middles** have zoned ground and landmarks every screen or two at 1×. This is view only, and mapcheck is unchanged.
- **The Winterfold mere** reads as ice at night. The cause was `repaintSoon`, which still shifted by the old 8-tile chunks.
- **The Vale bridge** is a built span with kerbs, posts and landings, and it reads by night too.
- **The opening meadow** has deeper greens, less mint and finer clumps.
- **Night ground** keeps its texture under a moonlit map of its own; units' grade is unchanged.
- **Rime creep** is a calm living membrane that sits behind the swarm, not on top of it.

**Firelight on bright ground** (b7e22f2). Daytime firelight was added in full whatever lay under it, so on snow and pale sand a burning man blew out to an orange-white disc. It now eases with the ground's luma, down to 30% on the brightest. Grass and night are unchanged.

**Fight sequences.** `director.mjs --seq 8` adds frames 0.2 s apart after its shots:
- the Vale by day, Empire against Gnash: a shot's arc, a blow's spray, a rider's charge;
- the Vale at night, Company against Rimeswarm: a musket's puff and flash, the swarm's ichor.

![The melee every 0.2 s, by day](art/production/director/r7/g-melee-seq.png)
![The melee every 0.2 s, at night](art/production/director/r7/h-melee-night-seq.png)

**Gates:**
- `npm test` (229 with the art test), determinism (the ban and `tools/determinism.mjs`), the sim boundary, smoke and teamcheck (0) all pass on every push.
- **Perf, the 600-unit fight**, main's build against this one:
  - the groundwork: 59.1–59.9 fps against 58.6–58.8, with 38–47 draws on both;
  - the firelight change, at night: 59.1 against 58.6 fps, GPU 0.86 against 0.88 ms, 43 against 50 draws;
  - the firelight change, by day: 58.3 against 58.6 fps, GPU 0.89 against 0.84 ms.
  - The differences are load noise; the box carried 34–45 load from other sessions.

**Still open:**
- The Elms' seat tiers still use the classic elm.
- Orange light pools under burning buildings on night snow.
- Several Gnash buildings have no work motion: the Yurt, the Pens.
- The Council's, Rimeswarm's and Company's deaths borrow other peoples' death effects.
- The Hand's fingers separate less at 1×.
- The creep doesn't pulse; that needs a time uniform.
- The March centre at 3× is still mostly sward.

### Round 8: battle presentation

A second fresh-eyes review (main 3eaaa8c, production build, real GPU) scored against WC2 (3 = as good as WC2):
- menus 4.5 and buildings 4;
- lighting 3.5;
- unit readability 2.5 and effects 2.

Its verdict: "The gap is battle presentation." It named the cases:
- fading corpses leaving a pink-beige smear;
- Starfell as a screen dim and faint dotted lines;
- the Villein and the Militia as one man walking away;
- musket smoke as opaque grey discs over squads, and cauldron steam as white blobs;
- the storm grade flattening fights to grey-violet;
- peat cuttings as black bars, a bare T-post at villages, a stair-stepped snow massif, and empty Cinderwaste.

**The fallen** (757a960, [r8/corpse](art/production/director/r8/corpse/README.md)):
- **The cause.** The screen grade reads the frame's alpha as "a unit here". A corpse faded by opacity left an in-between alpha over its whole sprite rectangle, so the grade drew the rectangle as half a unit: the smear.
- **The fix.** A corpse now darkens toward the ground's dark, then crumbles away in 2×2 clumps, in eighths. It never fades by alpha.
- **Dust** has its own layer (`Effects.dirt`). It draws with the fallen, under every living unit.

**Roles from every side** (757a960, 5366dbf, 4d03531, bd901a2, d0e75ac):
- **The measure was the gap.** `artcheck.roleDistance` averaged the four facings. A pair that parted well head-on could hide a pair that was one figure from behind; the Villein and the Militia were 0.32 on the mean.
- **What it judges now:**
  - the closest facing (`row`);
  - every look a unit wears in play: the Empire's soldiers in each Age's kit (`LOOKS`, `drawnRoster`, `compared`), so a Ranger is judged beside that Age's swordsmen.
- **The new measure** flagged 48 pairs and motion strips. All 48 are cleared, and `OPEN` is gone. `rolecheck` flags 0; teamcheck held at 0 of 156.

| People | Flagged | After | Record |
| --- | --- | --- | --- |
| Empire | 31 | 0 (2 more passed by eye) | [r8/crown](art/production/director/r8/crown/README.md) |
| Gnash and Council | 7 | 0 | [r8/horn-well](art/production/director/r8/horn-well/README.md) |
| Night Elms and Company | 10 | 0 | [r8/wild-coin](art/production/director/r8/wild-coin/README.md) |

- **The review's case.** The Villein now wears a straw brim wider than his shoulders and a wicker basket on his back. The Militia carries his round shield in front of him; slung behind, it had sat exactly where the basket does.
- **Passed by eye**, at 0.29 in one facing only:
  - Villein ~ Longer Swordsman: a straw brim and basket against a steel helm and a greatsword's blade;
  - Militia ~ Longbowman: a round board and a club against a stave taller than the man.
- **Elsewhere:**
  - the Gnash's four small folk are a sack, a keg and the reaching dead;
  - the Hogtillery carries shell racks;
  - the Council's ward ring turns in profile, and Ashlar sits a throne;
  - the Elms' three on foot are a post, a wedge and a bell;
  - the Company's Trifleman is no longer the Ribald crewman to the pixel.

**Smoke and the storm** (63e65f5, [r8/smoke-storm](art/production/director/r8/smoke-storm/README.md)):
- **Gunsmoke** is a thin, depth-tested haze bank of 2×2 clumps (`Effects.powder`) that leaves the grade's alpha alone. The men's pixels hidden at the thickest frame fell from 14.9% to 7.8% by day, and from 15.7% to 9.8% at night.
- **Steam and chimney smoke** are rags that climb and come apart, not white discs.
- **In a ley storm** the living take a 4% cool cast instead of half the grade. Units' saturation in a day storm went from 0.311 to 0.399 (0.415 calm), and figure against ground from ΔE 33.3 to 38.5.
- **A 1-px dark outline was tried** and not adopted. Figure against ground moved +0.7 by day and −0.9 at night, and crowds fused into dark lumps.

**Ultimates** (6a4d4fb, [r8/ultimates](art/production/director/r8/ultimates/README.md)):
- **Round 7's claim held only on a quiet plate.** Each spell had a cast, an impact and a ring. In a real fight at 1×, Starfell was a dim screen with dotted lines, and most Ultimates were "weak".
- **Each was re-shot** as eight frames in an engaged battle, by day and at night, at 3× and 1×. One instanced batch (`fx/ultimateFx.ts`) draws the falling stars, coins and columns of light.
- **What each shows now:**
  - **Starfell:** stars fall on the slant with flares and tails, a burn is left where each lands, the view shakes, and a column of light stands on the Priestess.
  - **The Overmaw's Hand:** a violet bolt and crust rings when it lands.
  - **The Mammoth Tusker:** each sweep throws a toothed blood ring.
  - **The Wonder:** a column of holy gold.
  - **The Galvanic Colossus:** a ley octagon on each victim and a column at the crush.
  - **Call the Storm:** a ley column.
  - **Last Contract and Double Pay:** a gold column, a held ring, and glints or coins over every ally.
- **Verdict by eye:** six read unmistakable, four read. None is weak.

**Terrain** (c9d0d3e, 4e022fc, [r8/terrain](art/production/director/r8/terrain/README.md)):
- **Peat cuttings** were flat black bars. They are now ragged turf banks stepping down to brown water, with ricks of cut peat, and none lie by a start.
- **The village post** was a bare T. It is now a fingerpost with arms.
- **Snow on the massifs** was stair-stepped vertical streaks, and after a first pass it lay in flat cream blobs. It now lies in strips along the strata on the lit side of each ridge, in four values from lit to blue-grey shade, and only widens to caps where the snow is deep.
- **The Cinderwaste's middle** has dry washes, low rises lit on one side, wind-scoured streaks, darker grit, and gravel in lit clusters.
- **Cost:**
  - repaint: the Waste is about 3% slower (15.5 s against 16.0 s), and the other maps are level;
  - startup: within noise, cold 3.6–3.8 s and warm 3.0–4.5 s on this build (load 62).

**Rules bug found (not fixed here; a sim change for the rules owner).** Nell's Mounted Charge, Hire Watch and Last Contract do nothing in a match. `Combat.cast` has no `case 'charge' | 'watch' | 'last'`, so the cast spends the aether and plays the spell's sprites but never reaches `Companies.cast`. This has been true since 019748d, and `CompaniesAI` casts all three.

**Gates** on merged main (79a750b):
- typecheck, `npm test`, the determinism ban, the sim boundary, `tools/determinism.mjs` (headless matches drawn) and smoke all pass;
- teamcheck: 0 of 156 flagged;
- rolecheck: 0 of 433 unit pairs and 466 building pairs flagged.

**Perf**, main 3eaaa8c against 79a750b (`perf-scene`, real GPU, load around 60):
- **At night:** 52.9 and 55.8 fps against 50.8 and 45.8. GPU 1.25–1.41 ms against 1.24–1.40, and 41–47 draws against 45–51.
- **By day the scene broke.** 56.4 and 52.5 fps against 34.8 and 32.1. On the newer build the scene can't hold its 600 on screen (fewest 511–535), so it replaced 1,271–1,605 units against 775, and the sim step tripled. GPU time and draws are level, so this is the scene churning, not the art. The bisect found the cause: the watched-game camera director (f65d756). The scene spectates, and the director kept pulling the camera to the thickest fight. perf-scene now turns the director off (019607e). With the fix, 3eaaa8c and a018a23 hold the same 763–790 units, the same 5.8–6.3 ms sim step and 54–58 fps: rounds 8 and 9 cost nothing on the frame.
- **Startup:** cold 7.5–7.9 s on 3eaaa8c against 3.6–3.8 s now; warm 3.9–4.4 s against 3.0–4.5 s.

**Still open:**
- The Company's men are judged one look per unit. The two gun crews read alike (Ribald ~ Powder Cart crew, sil 0.05); each stands by its own very different gun.
- The Overmaw's Hand's sprite is grey in a crowd.
- The Lairbreaker call-in has no moment of its own.
- The shots' pale streaks are now the most solid thing over a firing squad.
- Ashlar's Sluice Lance reads a little club-like.
- The terrain's open-field props (round 9, 4e022fc) went too far: near-black stones evenly across every field, as dark as a unit's ink. They were thinned, lightened and clustered in 89e21bc; see round 9.

**Round 8's sheets.** Before and after for each item are in the records above, plus:
- the corpse fade: [r8/corpse](art/production/director/r8/corpse/corpse.png);
- the melee every 0.2 s, 3eaaa8c above and now below, [by day](art/production/director/r8/g-melee-seq.png) and [at night](art/production/director/r8/h-melee-night-seq.png);
- the six scenes before ([3eaaa8c](art/production/director/r8/scenes-before-3x.png)) and after (the round-8 sheet under "The final sheet").

The after was captured at 79a750b, which already carries round 9's first landings: the night grade, the porters, the titans, status looks and the Gnash's trim.

### Round 9: night, crowds and presence

A third fresh-eyes review (main a235637, 1080p, real GPU) scored three reviewers, first/second/third:

| Area | Scores |
| --- | --- |
| Readability | 3/2.5/2 |
| Lighting | 4/3.5/2.5 |
| Animation | 2/3/3 |
| Buildings | 3/4/3.5 |
| Terrain | 4/3/3 |
| Effects | 2/2/3 |
| Cohesion | 3/3.5/3.5 |

Readability and lighting were falling.
- **Night** was a mean of 38–48/255, against about 103 by day.
- **Crowds** of one side merged into a red or blue mass.
- **Frozen foes** showed nothing.
- **The Ultimate units** were the size of cavalry.
- **The economy** looked static.
- **The opening** was flat grass.
- **The Company's base** vanished at night.
- **Selection marks** hid under the bodies.

| Item | Commits | Before → after | Record |
| --- | --- | --- | --- |
| Night and storm | dcebd4e, 4a4bd9e | Night mean, at 4×: Vale fight 45 → 59, Vale base 68 → 85, Mire 45 → 58; night storm 32 → 53. Units keep half the grade. | [r9/night](art/production/director/r9/night/README.md) |
| Lamps | 4a4bd9e | Every built building lights its door, wall and ground in its people's light. | same |
| Lightning on snow | 4a4bd9e | Near-white screen 30% → 0.1%. | same |
| Team share in a crowd | 4d1c7d4, c79d672 | Empire 21 → 13%, Gnash 19 → 11%, Elms 16 → 10%, Council 15 → 13%, Rimeswarm 15 → 13%, Company 22 → 14%. Teamcheck's 10% floor per unit is kept. | [r9/teamshare](art/production/director/r9/teamshare/README.md) |
| Status looks | 2cbead9 | Eleven statuses had no look; all show for as long as they last. Frozen is glazed in ice and stands in a crust. | [r9/status](art/production/director/r9/status/README.md) |
| Ultimate units | dbc71ce | Colossus 46 → 84, Tusker 46 → 83, Hand 34 → 62 art px tall: 2.6–3.2× their cavalry. Deaths take 1.5 s. | [r9/ultimates](art/production/director/r9/ultimates/README.md) |
| The economy | 5cdbe1a | Porters carry their people's load from works to hall. Moving pixels in the corridor: Empire 3186 → 9174 (median per frame). | [r9/economy](art/production/director/r9/economy/README.md) |
| Company base | ff74f10 | The HQ is a command pavilion with a standard; the Fortified Camp is a wagon laager. Night pop on the Mire 14.4 → 16.6. | [r9/company-base](art/production/director/r9/company-base/README.md) |
| Selection in a crowd | ea21fe8 | Corner brackets over the bodies. Units showing a visible mark: 12 selected 8 → 12, 24 selected 15 → 24, 48 selected 25 → 48. | [r9/selection](art/production/director/r9/selection/README.md) |
| Terrain | 4e022fc, 89e21bc, 81aa7d0 | Peat reads as cut turf. The opening has paths, clumps, patches and logs. Plain grass at 4×: Vale 15 → 11.5%, March 36.5 → 28%, Mire 29 → 26%. | [r9/terrain](art/production/director/r9/terrain/README.md) |

**Calls made:**
- **Teamcheck's 10% floor stays** (the coordinator agreed). It is what tells seven seats apart at 1× at night, so a crowd can't fall much below 10% team colour. If crowds still mass, the next lever is separating overlapping bodies by value or contour, not less colour.
- **The first open-field pass was rejected.** It strewed near-black stones like confetti, the darkest marks on the field. Props now sit in mid tones, in drifts with a reason, and the mid-field stays calm.
- **Night is carried by a blue cast and less saturation, not by darkness.** Team colour keeps its full value at night, so trim is the brightest thing in a crowd; that is deliberate.

**Gates:**
- Every landing passed typecheck, `npm test`, smoke and teamcheck (0 of 156); the role check stayed at 0.
- Sim-touching landings also passed the ban, the boundary and `tools/determinism.mjs`. The status looks added two view-only fields on `Unit`, and the titans changed `stature.ts` for those three units only.
- Perf is level at night throughout: 56–59 fps, 44–51 draws.
- `perf-scene` gained `--storm`, `--statuses` and `--select`.

**Still open:**
- The fen opening needs sedge and standing water.
- The Company's Watch Wagon, Armourer's Wagon and Bolt Yard are light on mass.
- Bloodrage reads weakly on a red team; Dirty Fighting, Last Contract's allies and a Friar's hymn have no look.
- The Hand stands on a heavy team-coloured block.
- Health bars sit mid-body on titans and flyers; that belongs to the HUD.
- An empty porter looks like a worker. The Gnash and the Company show no haul, and there are no ore piles.
- The Rimeswarm frost overlay speckles the Waste.

### Round 10: noise, walls and one tag per unit

A fourth fresh-eyes review played main at about 1c805de. It named six faults:
- combat effects were noise: dot clouds of arrows, gold rings and crosses on every blow;
- forests read as walls;
- snow and the fen meadow were monotonous;
- the Gnash base was cluttered, with a floating flag and over-saturated lime;
- health bars sat mid-body.

The coordinator added three more: red and orange seats folding together at night, three frame styles in the menus, and the 1× confetti of a big selection.

| Item | Commits | Before → after | Record |
| --- | --- | --- | --- |
| Combat effects | b000877b, 1f75def5 | An arrow is one stroke, a hit one small spray, a miss a pinch of dust. Past 8 events a second the minor marks thin; deaths, blasts, spells and Ultimates never do. The 64 v 64 at 4×: effect sprites 683 → 242, rings 8 → 1, cover 2.46 → 1.39% of the fight. No plain blow draws a ring or a cross: the Empire's gold cross is a steel-and-bone nick, and the heal is one faint pass. Effects 0.56 → 0.26 ms a frame. | [r10/fx](art/production/director/r10/fx/README.md) |
| Forests | c805a92e, a1ca301d | Rims fray and step, with whole trees at the foot and saplings beyond. Edge straightness (±4 px) on the Winterfold 0.088 → 0.059, interior regularity 0.091 → 0.041, lower on every map. Winter spruce carries snow on every tier: mean lightness at 1× 30.1 (old) → 16.4 (first pass, too dark) → 27, snow share 0.17 → 0.20. | [r10/forest](art/production/director/r10/forest/README.md) |
| Snow and fen | e2ea6714, eaf4f1d7, 718b48ee | Snow has tapered, crested drifts in two directions, hollows of frozen earth as single two-lobed shapes, and frozen pools that read as ice. Specks per 1000 px on open snow at 3× by night: 0.00 → 1.35 (first pass) → 0.00. The fen follows a mirrored wetness field, dark wet lows against straw rises; its pools are shallow reed-choked bog valued with the wet ground, not the river. Plain share at 3×: Winterfold 13.5 → 8.0%, March 18.1 → 7.9%. | [r10/terrain](art/production/director/r10/terrain/README.md) |
| Gnash base | 2dd109d, 9f83f3d | No floating poles; the side's colour is a dyed band on the drums; the empty frames are trimmed or hung with the Gnash's own hide. Bitterium lime chroma 57.6 → 40.4, a dull body with a glowing face, which reads as its own resource beside gold and ley, day and night. | [r10/gnash-base](art/production/director/r10/gnash-base/README.md) |
| Health bars | 8e87eb7, 16b4c18, 8cf264a | The bar sits over the drawn head, between the brackets, as one tag, for titans and lifted flyers too. When a selection's tags crowd each other the brackets drop and a thin bar rimmed in the mark's colour carries the mark. Touching bars, 48 selected at 1×: 26 → 5. The mixed crowd at 1× is 24 of 24 marked; 3× and 4× are unchanged. | [r10/bars](art/production/director/r10/bars/README.md) |
| Seat colours | 6f753054, 9a546e88, 6eaf68ea | Seat 5 is amber. Red against it at night ΔE 13.6 → 25.8; teamcheck 7 flagged → 0. The colour-blind palette flagged 155 of 156 (its bone and black seats sat on every people's bone and ink); it is now lime, violet, rose, wine and cyan beside blue, red and lemon, 0 flagged, every pair ΔE ≥ 22.7. Simulated colour-blind worst pair 3.7 → 10.6. | [r10/seats](art/production/director/r10/seats/README.md) |
| Menu frames | 41c6f403, 56964032 | In a battle the dialogs took the HUD's panel texture (stone for the Empire, planks for the Gnash). Every dialog now wears the War Council's board, in battle and on the title, and closes with a primary Done. | [r10/menus](art/production/director/r10/menus/README.md) |

**Calls made:**
- **Sent back, then kept:**
  - **The first winter woods** were near-black ink blots at 1× and went back. They now sit between the old pale and that dark, with snow on the boughs.
  - **The first snow hollows** were dithered speckle, the round 9 confetti again, and went back. They now come in under the snow's speck count from before the round.
  - **The first Gnash pass** left empty gallows frames and Bitterium that passed for moss; both went back.
- **Walkable ground never looks blocked.** Dark blue-grey pools on open snow read as water; they are pale ice now. The fen's pools were dark teal behind a bank, valued like the river; they are olive-brown bog with reeds through them now.
- **Effects thin with the fight's own din, never with distance or the camera.** A small fight shows every blow, and a death, a blast or a spell is never thinned.
- **Gold is for crowns, holy light and the HUD.** No blow, hit or heal tick is gold. The Monk's cast halo stays, as his look.
- **A people may tint the dialog board** (the Gnash's is a little warmer) but not change its frame.

**Gates:**
- Every landing passed typecheck, `npm test` (237), smoke and the role check (0).
- Teamcheck is 0 of 156 with both palettes on main after the seat fix. Landings before it ran the older tool and are named so in their records.
- Combat's one sim touch (the struck target is kept for the view) passed the ban, the boundary and `tools/determinism.mjs`. Mapcheck was unchanged by the woods and terrain.
- Perf at night is level throughout: 47–59 fps, at most 59 draws.
- New tools: `tools/audit/fx-noise.mjs`, `fx-cover.py`, `woods.mjs` (edge, interior regularity, tone), `teamcheck --cb`, `select-read --stripes`, and perf-scene's effect sprites alive.

**Still open:**
- The Empire's blow is quiet in a small fight at 1×; lengthen the nick if the next review says blows vanish.
- Ten Gnash drums side by side make a busy row.
- In the colour-blind palette, wine and then violet are the weakest seats on dark night ground. Simulated colour-blind pairs can't reach ΔE 15 while blue, red and lemon stay.
- Snow hollows read as coins at 1×; a second lobe (718b48ee) makes them beans, which is better but still regular. The fen's straw rises grey a little at 3×, because the swamp theme greys non-green ground.
- The fen's bog pools are round, slightly mauve discs, quiet at night (about the wet sward's value).
- The Winterfold's minimap reads as black-and-white static: near-black woods on white snow. That belongs with the HUD work.
- Single trees well off a wood need tree tiles in the map data. The Night Elms' groves are untouched.

### Round 11: the minimap, then how units move

The coordinator set three items:
- the Winterfold's minimap, which read as black-and-white static;
- the units and their animation, audited first (the last review scored both 3 of 5), with the top three fixed;
- the fen's mauve, round bog pools, if there was time.

**The audit** (b835e93d, [r11/audit](art/production/director/r11/audit/README.md)) staged each people's whole roster in a fight on the Vale, by day and at night, and drew every unit's frames in every facing. It ranked what costs a player reading a battle:
1. The walk ignored the body: every unit covered 10 px at 1× a cycle, whatever its legs drew.
2. Deaths popped.
3. The Gnash and Elms blows showed the strike before the hit.

All three were fixed. The rest is on the open list below.

| Item | Commits | Before → after | Record |
| --- | --- | --- | --- |
| Minimap | 69a910fe | Each tile is the painting's mean, not one pixel. Woods take their own map's hue at 0.55 of the ground's value, not one olive on every theme. Lights ease under 232 instead of clipping to white. Lone pixels per 1000 on the Winterfold 78.1 → 27.2 (fogged 7.9 → 1.3), and every map falls by half or more. Slate spruce on off-white snow, charred woods on the Hearthmouth, rust on the Tithefields. The draw costs the same. | [r11/minimap](art/production/director/r11/minimap/README.md) |
| Walk | 9c240eaa | Frames advance by distance drawn over each body's own stride, held to 1–2.5 cycles a second and 12 fps. Below 0.3 of full pace the unit holds its step for 0.35 s, then stands. Slide (stride drawn over ground covered): Empire and Company line 1.2 → 0.83, Council 1.8 → 0.83, the Hild 2.6 → 1.05. Infantry 5.5–6.1 → 3.3–4.2 steps a second, horses 7.4–9.5 → 4.8–6. In a crowd pressing in, frame changes 7–9 → 3–5 a unit a second. | [r11/anim](art/production/director/r11/anim/README.md) |
| Deaths | 0393e292 | A fall takes 0.8 s (was 0.4). Every unit has three poses (36 of 73 had two): `topple` in `mw.ts` draws a figure going over, a horse pitching onto its forelegs, the Trebuchet racking, a flyer tipping. Gnash and Elms corpses lie slumped, not mid-stride. The body is down at 0.8 s and darkens from 1.0 s, well before the sim drops it at 5.5 s. Draws unchanged. | [r11/anim](art/production/director/r11/anim/README.md) |
| Strikes | b2540f72, 101c98ef, bfb1fcdc | The rigs play `STRIKE = [0, 0, 1, 2]`: the windup held, the strike as the blow lands, the follow-through. The Hippogriff and the Owl got a painted windup. Repeated strike frames 21 → 0; every blow lands on its flash, and the rocket men flash once a shot. `STRIKE` lives in `pixel/mw.ts`, shared by every rig. | [r11/anim](art/production/director/r11/anim/README.md) |
| Fen bog | 95dee198 | The mud is olive-brown, level with the wet ground: by day 61,56,48 → 54,56,49 (sward 56,63,47), by night 52,58,67 → 43,52,62 (sward 40,51,59), no mauve. Each pool has two seeded lobes and reaches along the low ground where the fen is wetter; its edge breaks in 2 px clumps with sedge tussocks across it. No pool is cut on a tile line. | [r11/fen](art/production/director/r11/fen/README.md) |

**Calls made:**
- **Animation is the view's alone.** The walk reads the sprite's drawn drift, smoothed as a vector so a jostle cancels out. No new sim reads, nothing allocated per frame. A death finishes before the sim removes the body.
- **Calm over planted feet** for the short-legged bodies (the Gnash on foot, the Elms melee and Warden, the Ribald, the swarm's bugs). Matching their stride would have made them patter at 6–8 steps a second. They slide at 0.4–0.68 until a longer stride is painted.
- **The minimap's woods follow one rule on every map** (their own hue at 0.55 of the ground) rather than a colour per theme.
- **`STRIKE` went to `pixel/mw.ts`, not `mwUnits.ts`,** which would have made an import cycle.

**Gates:**
- Every landing passed typecheck, `npm test` (237, the role check at 0) and smoke. Teamcheck and `--cb` were 0 of 156 on each landing's own build.
- The fen's painter passed the ban, the boundary and `tools/determinism.mjs`. The minimap passed `shell-test`.
- Perf at night: walk, deaths and strikes together 58.9 vs 59.1 fps on main, at most 52 draws. Looks went from 2.15 to 2.36 ms a frame. The fen: 51/50 → 52/53 fps on the March, at most 56 draws; repaint and cold startup within noise.
- New tools: `tools/audit/minimap.mjs`, `minimap-sheet.py`, `roster-fight.mjs`, `roster-sheet.py`, `anim-strips.mjs`, `walk-seq.mjs`, `walk-sheet.py`, `fall-strips.mjs`.

**Still open:**
- **Facings.** 39 of 73 units have three drawn facings. The Gnash and Elms figures show their side for SE, E and NE, and the Elms' beasts and flyers are only turned. The Company's gun and the Ribald have four.
- **The middle death frame is the standing pose rotated.** It reads as a fall at speed, but a still shows a stiff plank. Line infantry and cavalry want a hand-touched frame.
- **Shape sameness.** The Elms' three on foot are one tall hooded column (sil 0.30–0.32, read 0.51–0.55, against a bar of 0.30 and 0.45). The Company's melee, ranged, worker, sapper and caster are one man in a coat and a hat, told apart at 1× only by what they hold.
- **The Elms are the darkest army at 1× by day.** That is by eye and not yet measured.
- Short-legged walkers slide at 0.4–0.68; the Shaman and the Council sapper glide on one walk pose.
- Horse corpses are one heap in every facing.
- The Empire and Council workers still strike [0, 1, 2, 1].
- The Winterfold's minimap keeps some speckle at the woods' edges. The woods are genuinely ragged at tile scale, so that is map data, not sampling.
- Small fen pools read as rounded patches at 1×. At night the bog sits near the sward's value and shows mostly through its reeds.

### Round 12: facings, then shapes, darkness and falls

Round 11's open list led this round:
- 41 of 73 units drew fewer than five facings;
- the middle death frame was the standing pose rotated;
- the Night Elms' three on foot and the Company's five coats were each one shape;
- the Elms looked darkest, unmeasured.

The coordinator approved five items in this order: facings (a stopgap, then painted views), death frames, shape sameness, and the darkness measured first, in parallel. The people's owners were asked before any gear changed: the Night Elms' build session, and the coordinator standing in for the Company's owner, who isn't live.

| Item | Commits | Before → after | Record |
| --- | --- | --- | --- |
| Darkness, measured | 2338db41, 6305bcb6 | Measurement only. The Elms army is mid-pack; their foot line is the outlier, lit L* 43.4 against 48.1 for the others on the Vale by day (−2.2σ), and the Druid of the Clause at 35. Only 6–9% of an Elms foot figure reached L* 60, against 12–19%. The Rimeswarm are darkest overall (median 16.9) and read through their team-coloured backs. | [r12/darkness](art/production/director/r12/darkness/README.md) |
| Facings, stopgap | 9ad3f46a | Units drawing fewer than five facings: 41 of 73 → 0. Figures turn three-quarters from their own head-on or back drawing; beasts and flyers keep a turned profile no longer the same as E. Sheets identical in size; all six rosters build in 3295 → 3337 ms cold. The Council worker plays `STRIKE`. | [r12/facings](art/production/director/r12/facings/README.md) |
| Facings, painted | 8c3c2b10, 65287e52, beb8609f | Real three-quarter views for the most-seen kinds. The Rimeswarm worker, Rimeling, Hydrolisk and Hild (the Hild's SE 34 px wide against 35 head-on). The Gnash worker and rocket trooper as a turned barrel (worker SE 168 → 216 px). The Council's Mason and Lobber as a two-faced box. The S, E and N rows are unchanged. | [r12/facings-rime](art/production/director/r12/facings-rime/README.md), [r12/facings-horn-well](art/production/director/r12/facings-horn-well/README.md) |
| Gnash worker's load | 88aa1296 | A Bitterium load stands out of his sack's neck in every facing: two shards in Round 10's dull body with a lit face, turned toward yellow (hue 115–124°, off every side's green). On the green seat ΔE 47.8 by day; teamcheck and `--cb` 0. The sack rides his left shoulder in all eight headings instead of jumping sides. | [r12/facings-horn-well](art/production/director/r12/facings-horn-well/README.md) |
| Night Elms on foot | 8a05b52d | Their own painter (`elms/foot.ts`), each body a solid seen from five headings. The Clause is low and broad, a man in a pelt; the Sentinel tall and narrow under a bow above his head; the Talion a robe with an antler-crooked staff. Nearest pair (sil) 0.304 → 0.352. Lit L* on the Vale by day: foot line 43.0 → 49.5, the Clause 34.3 → 47.6; cloaks and mid-tones stay dark. | [r12/elms-foot](art/production/director/r12/elms-foot/README.md) |
| Company's coats | ff45d91c | The Tallyman unarmed (ledger, quill, purse, a writ on a cast); the Arbalest Team's slung pavise shows its face; the Petardier holds a bronze bell at his belly, the same mass in every facing. The Pikeneers and Triflemen are unchanged. Floor among the five 0.305 → 0.319; 0 of 66 Company pairs flagged. | [r12/coin-shapes](art/production/director/r12/coin-shapes/README.md) |
| Falls and horse corpses | d3dd66b5, 151fed3a, 76a13578, aeeedc81, d219eb48 | The middle death frame is drawn from the parts: hips onto buckled knees, the torso pitching, the head lolling, an arm flung out empty and the weapon on the ground. Every Empire and Company foot unit, the Tender and Defroster, and (bent at the rig's own joints) every Gnash on foot and the Elms foot and Warden. A horse pitches onto its forelegs and throws its rider. Horse corpses lie in their facing. The Villein plays `STRIKE`. | [r12/deaths](art/production/director/r12/deaths/README.md) |

**Calls made:**
- **Owners first.** The Night Elms' owner set three limits, all held:
  - the Druid of the Clause never reads as the Bear it shifts into;
  - a melded figure still reads as hidden at night;
  - no new tells of rank or state.
  The Company's stand-in ruled unit by unit.
- **Sent back, then kept:**
  - The Company's first Pikeneers (pikes crossed on the diagonal, read as raised axes) were rejected; main's upright pike and pennon stay.
  - The first Petardier's bell changed shape by facing (a horn at S, a buckler in profile, a barrel at N) and was redrawn as one belly carry. From behind it then still showed its mouth, so N read as S; it now shows his back, the rim past his hips and the fuse's glow.
- **Nothing flickers as a unit turns.** A shard, a band or a carried thing shows the same in all five facings or not at all. The Gnash worker's crystal went to a glint for consistency, then came back in a colour off team green.
- **Value lifts at the lit end only.** A pale edge in the unit's own materials (ash, silver, bone, feather), never a lighter cloak: a light cloak makes a packed army one mass of colour.
- **The Elms foot trio's three-quarters went into the Elms shape pass,** so those sprites were opened once.
- **Raw measurement dumps stay out of the repo.** Sheets, a README and short tables go in; the tools regenerate the JSON (`army-value.json`, 460 KB, was removed).
- **A drawn height is a rules change.** The Elms foot units' stature went 3.25 → 3.5 (`stature.ts`), so their shots leave a little higher. Determinism passes; the balance-tools session was told, for its Vale tuning.

**Gates:**
- Every landing passed typecheck, `npm test` (237, the role check at 0 flagged, never loosened) and smoke.
- teamcheck and `--cb`: 0 of 156 on every landing's own build.
- The Elms pass, the one with a stature change, passed `tools/determinism.mjs`, the ban and the boundary.
- Sheets kept their texture sizes throughout (the Elms foot grew inside the same 512×256); no step crossed.
- Perf at night, A/B on every landing that changed drawing: 57–60 fps, at most 63 draws.
- Startup, the round's start (1ac0bb30) against its end (b9c1bb85), alternated in one browser: 12 runs each over both orders, load 34–41 (no quiet window came): cold 3.09 → 3.16 s (+2%), warm 2.75 → 2.86 s (+4%). Cold was slower in both orders, so a small real cost (the new painters) is likely, inside the run-to-run spread of ±0.3 s. On an unloaded machine both sat under 3 s through the round (2.9 s cold on 1a).
- New tools: `tools/audit/army-value.mjs`, `death-sheets.mjs`.

**Still open:**
- ~~**Painted three-quarters for the rest.**~~ Closed in round 13 (62a74429): painted SE and NE for the rest of the Gnash folk, the Council wrought and the Rimeswarm, approved by their owners (r13/threeq/).
- ~~**Beast and rig corpses**~~ Closed in round 13 (850a326e, 0a83d355): every horn, wild, well and rime beast and rig falls in the facing it died in, struck and middle frames drawn from the parts; S and N corpses keep their bulk; the Defroster slumps into its robe (r13/falls/, r13/rig-falls/). ~~The small Gnash fall~~ closed too (30ca5abe): the Gnash on foot fall from their own parts, struck, on their knees pitching forward, and dead along their heading with what they carried beside them; the Hand and the Ruk lie as bodies under their robes (r13/gnash-fall/).
- **Close pairs to watch:** ~~Rimeling SE ~ Brineling 0.330~~ closed in round 13 on colour: read 0.691, the dark spiky Rimeling against the pale violet bulb (faction-homages agreed); Sentinel ~ Talion at NE 0.352.
- **Team share at the bar:** the Sentinel's is exactly 10% (its owner: keep it, add no team colour); the Council Mason's is 10.5%.
- **Small reads:**
  - ~~the Hild's NE is close to N~~ (59eac150): her tail trails out past the far wing and the far wing is foreshortened (r13/hild-ne/);
  - the Talion's mantle reads as a robe at 1× (a scalloped lower edge would say feathers at 2× and up);
  - the Sentinel's lit end (48) is the least lifted;
  - ~~the Sentinel still slides in the walk (5.08, from 9.0)~~: 1.0 on main by round 13's sweep;
  - ~~the Lobber flashes one frame before its hit~~ (ab8e88a8).
  - the Hand's and the Ruk's corpses (30ca5abe): at most headings the staff crosses the flung arm in an X over the body; laid a little further off the sleeve it would leave a clean silhouette (the Gnash owner, a soft note, not a fix).
- ~~**On snow at night**~~ Closed in round 13 (68989d26): on pale ground the night grade sinks the living, so they stand dark on the snow (r13/snow-night/). Re-measured on 0a83d355 (army-value, Winterfold night, 1×): the sink takes the armies' lit L* from 0–8 over the snow to 1–8 under it, ΔE 30–33 → 32–37. By eye every army reads by value and ink; the pale-on-pale left are the Empire's grey wagon box and horses and the Elms' great-cats, which part by outline. Their lit L* sits near the snow's because it averages the bright half (bone, steel, the cats), which the owners keep.
- **Startup** moved +2% cold and +4% warm over the round, measured under load: confirm on an unloaded machine, and profile the sheet builds if it holds.
  Round 13 (the box never unloads, load 30-40 on 32 cores, so on main-thread CPU, which load moves far less; 5993ac0a against d8e81093, production builds, 5 runs alternated): the title 2.28 → 2.38 s (+4%), and its wall time, art and battle unchanged (perf-scene --startup, both orders: cold 3434 → 3476 ms, art 226 → 236, battle 464 → 459). A game 3.16 → 3.48 s (+10%), every run. Profiled per file (dev, 2 × 4 runs): the HUD icons' bake (`src/ui/icons.ts`, 186 → 326 ms, the new `backlight` pass about 90 of it, 19c3af50) is the largest share, routed to the HUD's owner; the unit sheets about +60 ms between them (rig, Empire, kit, sprites); PixelTerrain +38; the rest is more code to parse.
- Carried from Round 11: the short-legged walkers' slide, the Shaman and the Council sapper on one walk pose, the Winterfold minimap's edge speckle, and the fen's small pools at 1×.
  Round 13 re-swept the walk on main: the Elms melee (1.0), the Warden (1.03) and the Ribald on foot (1.2) are planted; ~~the Company's gun teams paddled (0.68-0.8)~~, paced by their crew's 12 px step, 1.03-1.2 (7e74c95c, `r13/motion/round3/`). ~~The Council sapper glided~~: its legs step in two tripods and side-on the end legs show past the shell's rim, slide 12 → 1.11 (87cecd8d, `r13/motion/round4/`). The Shaman is a floor-length robe: its glide stays by design (round 13 motion item 9). Two sweep flags are the measure, not the walk: the Council Mason and Lobber plant by their feet's spread (1.01, 1.03) and the tracker's 3.8-4.6 px is it taking the wrong foot as their wide stance closes; the Conscript's 3.56 is feet hidden under his hunch and cape (a reach of 4 planted them by the tracker, 1.07, and laid on a ground line looked the same as main), so round 2's call to keep him stands. ~~The Lobber's flash a frame early~~: it fires on frame 2, where its shell leaves (ab8e88a8, `r13/motion/round5/`). ~~The Winterfold minimap's speckle~~: the terrain image now resamples smooth (f38ccc5b), the Vale 59 → 30 lone px per 1000 in the study; what's left on the Winterfold is the painted texture of its rock bands.
  Round 13 looked again at the fen's smallest pools (1.4-1.5 tiles, the March, day and night, 1× and 3×): olive mud with a ragged dark core and sedge round it; at 1× a dark wet patch, not a coin; one in four a soft rounded smear. Left as they are: reshaping them moves every pool on the fen maps for a small read.
- **Round 13's by-eye pass** (six normal Vale games at 15:00 and night, 1×, `r13/pass/`) read three things worst: the ground's pale blotches, the Rimeswarm creep and the day's pale swards. ~~The blotches~~ were the fog, not the grade: remembered ground sits at 0.5, the foot of the veil's band, and the edge wobble cut clear clumps through all of it, pale green by day and pale blue at night. The wobble now holds off memory's plateau, so a remembered field is an even veil and the sight edge stays ragged (`FogView.ts`, `r13/night-ground/`; night 600-unit fight 57.0/57.8 → 57.5/58.2 fps, GPU 1.02 → 1.03 ms, both orders). ~~The pale swards~~: every start's plateau was a lime sheet over its army, the plateau lift a quarter lighter (and warmer, so the grade's green-only dulling missed it) and the opening's straw a step up. On the forest maps high ground now parts by hue alone, sun-dried olive on cool green, and the straw sits a step down; toned maps keep the value lift (start plateau 121 → 92 luma at 1×, lowland 72; `PixelTerrain.ts`, `r13/swards/`). The Tithe's whole ground is a pale straw sheet by its theme, left for its own round. ~~The creep~~: a flat lavender sheet bigger than any base (p10–p90 15 luma) is now frozen living ground, blue-grey ice over dark flesh with straight cracks, veins showing through, breathing pores and sparse hoar frost (spread 46, mean 15 lower; on snow 94 against 211). The Rimebound owner and faction-homages approved it on their four conditions (`RimeOverlay.ts`, `r13/creep/`).

### The final sheet

Six real fights at 3× with the HUD hidden: the Vale by day and by night, the Winterfold, the Cinderwaste, a team map,
and a late fight at three times the armies. The 1× sheet is beside it. `audit/final-sheet.py` builds both from
`director.mjs` shots (moved to `tools/audit/final-sheet.py` in round 6, and lossless: round 5's 256-colour median cut
merged the Moot's lemon Council into its brass, so the coordinator saw khaki where the game drew yellow).

The round-4 sheet:

![Final, 3x](art/production/director/final/final-3x.png)
![Final, 1x](art/production/director/final/final-1x.png)

The round-5 sheet: the same six scenes with the new seats, the grain, and the even dry swards.

![Round 5, 3x](art/production/director/final/round5-3x.png)
![Round 5, 1x](art/production/director/final/round5-1x.png)

The round-6 sheet: the same six scenes with every people's team regions, seat 7 teal and seat 0 baked blue (the 1×
sheet is each shot's middle quarter, where the fight is).

![Round 6, 3x](art/production/director/final/round6-3x.png)
![Round 6, 1x](art/production/director/final/round6-1x.png)

The round-7 sheet: the same six scenes with the roles, motion, effects and terrain of round 7. The Winterfold was
recaptured after the firelight fix.

![Round 7, 3x](art/production/director/final/round7-3x.png)
![Round 7, 1x](art/production/director/final/round7-1x.png)

The round-8 sheet: the same six scenes at 79a750b, after round 8 and the first of round 9. Night is lighter and bluer; the Hand towers in the late fight. The confetti of dark stones on the open grass is round 9's overshoot, being fixed.

![Round 8, 3x](art/production/director/final/round8-3x.png)
![Round 8, 1x](art/production/director/final/round8-1x.png)

