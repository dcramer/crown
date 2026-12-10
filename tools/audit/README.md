# Visual audit tools

Repeatable screenshots of every visual surface in Crown, for before/after comparisons.

Start a dev server first (any free port; 5199 is the main checkout's):

```bash
npx vite --port 5201 --strictPort
```

## capture.mjs: every surface in one run

```bash
node tools/audit/capture.mjs audit/before
node tools/audit/capture.mjs audit/after --only lineup,hud   # name prefixes
```

It drives the game with playwright-core and headless Chromium (path from `$CHROME`, default
`~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`, GPU on) at 1920×1080:

| Capture | What it shows |
| --- | --- |
| `units-crown`, `units-horn` | Contact sheet: every unit, all 8 facings (rows) × every frame of every action (`/?gallery=pixel&sheet`) |
| `units-idle-3x`, `units-idle-1x` | Every unit's idle frame in all 8 facings, at 3× and 1× |
| `buildings` | Every building of both factions, every construction stage |
| `menu` | The main menu |
| `game-idle` | The opening view and the idle HUD |
| `lineup-1x/2x/3x` | Every land unit of both factions in two rows, at each pixel scale |
| `hud-single-unit`, `hud-single-enemy` | One unit selected (own, enemy) |
| `hud-multi`, `hud-group` | 7 units (chips), 32 units (grouped panel) |
| `hud-building-queue`, `hud-construction` | A barracks with a training queue, a farm under construction |
| `hud-build-basic`, `hud-build-advanced`, `hud-tooltip` | Worker build menus and a command tooltip |
| `menu-f10`, `help-f1` | The game menu and the field manual |
| `battle-1..3`, `battle-1280-1..3` | Two armies meeting, three moments of the melee (effects), at 1920 and 1280 wide. Driven by game time; the capture fails if a frame is near-uniform or the game clock is under 3 s |
| `end-victory`, `end-defeat` | The end screens |
| `spectate-2x`, `spectate-1x` | The AI's own base after 7 minutes, at 2× and 1× |
| `spectate-select` | A hall with a training queue selected while spectating (panels must stay solid) |

In the page, `window.audit` has helpers: `openArea(w, h)` (most open tile rectangle near the
local hall), `lineup()`, `clear()`.

## ui-states.mjs: every screen and HUD state at one size (docs/UI-AUDIT.md)

```bash
GPU=1 node tools/audit/ui-states.mjs http://127.0.0.1:5242 1920 1080 out/1080          # all phases
GPU=1 node tools/audit/ui-states.mjs http://127.0.0.1:5242 1280 720 out/720 battle     # one phase: title, battle, watch or mobile
```

Names match the audit's citations: `title-*` (boot, title, its dialogs, the stale note), `battle-NN-*`
(selection, tooltips, can't afford, placement, groups, queue, menu, dialogs, end screen, replays),
`watch-*` and `mobile-*`.

## shoot.mjs: one URL

```bash
node tools/audit/shoot.mjs '/?gallery=pixel&u=cavalry&f=both&scale=4&all8' horse.png
node tools/audit/shoot.mjs '/?play=1' hud.png --eval 'game.rig.r.setScale(1)'
```

## battle-read.mjs: smoke cover and the storm grade, measured

```bash
node tools/audit/battle-read.mjs out/ --url http://localhost:5201 [--only volley,grade,base]
```

A staged late Company line firing on a building, by day and at night: how much of the men's pixels the smoke hides
(each frame drawn with and without the smoke and the men, so translucent smoke counts by what shows through). A
melee held still, graded calm, in a storm and in a lightning flash, by day and at night: the units' saturation and
value, and their colour against the ground round them (`figureDE`). A Company camp's steam. Numbers in
`numbers.json`, every frame as a PNG.

## base-plate.mjs and base-sheet.py: the six peoples' bases side by side

```bash
node tools/audit/base-plate.mjs out/ --url http://localhost:5201 [--maps vale,mire] [--scales 1,3,4] [--only coin]
python3 tools/audit/base-sheet.py out/ sheets/ [--compare before/]
```

Each people's HQ as dealt and one mid-game plot laid out the same for all six, units moved off, by day and at
night. Each shot at 3× is also taken with the buildings lifted off, so the sheet script can measure how far the
buildings stand from the ground they cover (`pop`, `contrast`, in `numbers.json`). Works on a dev server or a build.

## minimap.mjs and minimap-sheet.py: the minimap on every map

```bash
node tools/audit/minimap.mjs out/after --url http://localhost:5201 [--maps winter,vale] [--cb]
python3 tools/audit/minimap-sheet.py out/before out/after out/sheets
```

The HUD's minimap canvas at 1080p on each map, the whole map seen and as fogged half a minute in, by day and at
night, with lines of men and beasts across the map to judge the dots on every ground; one HUD screenshot each way;
`drawMinimap` and `renderTerrain` timed in the page. The sheet script puts before beside after at 1:1 and 3× and
counts speckle: lone pixels (off all four neighbours by more than ΔE 12) per 1000 minimap pixels.

## ground-plate.mjs: the ground mid-game, on every theme

```bash
node tools/audit/ground-plate.mjs out/ --urls http://localhost:5292,http://localhost:5291 [--maps vale,tithe] [--scales 4,6] [--minutes 12] [--spots base,gnash,meadow,crystal]
python3 tools/audit/compare.py out/before out/after out/compare
```

One seeded Empire-against-Gnash game on each theme's map, stepped at the live loop's own 1/60 to the same frame on
every build, so before and after are the same game drawn two ways. It waits for the painter to finish (a fast-forward
leaves most of the map on its underpaint), reveals the map and calms any ley storm, then shoots the Empire's base
(yards and paths), the Gnash base, the most open meadow near the middle and the thickest Bitterium, at each scale, by
day and at night.

## crop.py and compare.py (Python 3 + Pillow)

```bash
python3 tools/audit/crop.py shot.png 100 250 800 110 3      # crop, enlarge 3× (nearest)
python3 tools/audit/crop.py units-crown.png --pages 1080    # split a tall sheet into pages
python3 tools/audit/compare.py audit/before audit/after audit/compare lineup-2x --crop 600,400,800,300 --scale 2
```

Captures are not committed (keep them in a scratch folder or `audit/`, which git ignores).

## army-value.mjs: how light each people's army is, and how it stands off the ground

```bash
node tools/audit/army-value.mjs out/ --url http://localhost:5471 [--maps vale,winter,march] [--times day,night] [--f crown,wild]
```

Draws up every people's whole roster (artcheck `ROSTER`, the core kinds doubled or tripled as `roster-fight` does) on
one spot of each map, under one camera and at one hour, in the blue seat and then the red, at 3× and 1×, on the real
GPU with the HUD hidden. Each shot is taken with the army's bodies and without (a filter on the view's unit batch; team
bases off in both), so the pixels that differ are the bodies alone. Measured: L* median and 10th/90th percentiles, lit
L* (the mean of the top half of each unit's values), the share under L* 12 (ink), figure/ground ΔE76 against a ring of
bare ground three art pixels wide around each unit, and the team share of the sprite cells on screen (as teamcheck
counts it). Writes `army-value.json` (raw, per unit: keep it in the out dir, never in docs/), `army-value.md` (one table per map, hour, scale and seat; a people is flagged
more than one spread from the other five on lit L*, ΔE or the foot line's lit L*) and `strip-<map>-<hour>-<scale>.png`,
the six armies side by side in crops of one size, blue above red. Round 12's darkness measure
(docs/art/production/director/r12/darkness/) is built from it.

## roster-fight.mjs, roster-sheet.py and anim-strips.mjs: units in a fight, and their frames

```bash
node tools/audit/roster-fight.mjs shots/ --url http://localhost:5201 --f wild --e well [--night] [--seq 12]
python3 tools/audit/roster-sheet.py shots/ sheets/          # <f>-fight.png (day and night, 3x and 1x), <f>-seq.png
node tools/audit/anim-strips.mjs sheets/ --url http://localhost:5201 [--f crown,horn]
```

`roster-fight` stages one people's whole roster (artcheck `ROSTER`) against another's and shoots it drawn up (with
every unit's key and screen position, for the labelled sheet), at contact and in the melee at 3×, and the same
melee held still at 1×. `anim-strips` lays every unit's idle, walk, attack and death out in the five drawn facings at
1× and 4×, and measures what the view does with them: facings drawn apart, walk cadence and foot slide against a
live-sampled speed, the frame on screen when a blow lands, repeated attack frames, how long a death takes and how
alike a people's corpses are (`anim.json`). Round 11's audit (docs/art/production/director/r11/audit/) is built from them.

## screen-time.mjs: which units a player sees most

```bash
node tools/audit/screen-time.mjs [--f crown,horn,wild,well,coin,rime] [--maps vale,winter] [--games 4] [--every 5] [--json out.json]
```

Plays every pairing of the peoples AI against AI in Node (tools/fastsim/, `pairSpec` seeds like tools/balance.mjs, no
server), counts each side's living units by key every `--every` game seconds, and prints per people the mean number
alive and the share of its unit-seconds: the proxy for which sprites to paint first. Keep `--json` out of the repo.

## recog-size.mjs, recog-crops.mjs and rolecheck --crowd: can a player tell who's who at play size?

```bash
node tools/audit/recog-size.mjs out/ --url http://localhost:5201 [--res 1080,1440,2160] [--f crown,horn] [--plate crown] [--map vale]
node tools/audit/recog-crops.mjs set/ --url http://localhost:5201 [--res 1080] [--zoom 1..5] [--maps vale] [--times day,night] \
  [--pairs crown-horn,horn-crown,wild-rime,rime-wild,well-coin,coin-well] [--extra winter:night:crown-horn] [--count 120] [--seed 1] [--query '&x=1'] [--laden]
node tools/audit/recog-crops.mjs set/ --url http://localhost:5201 --kind building [--target crown] [--count 120 | --each] [--zoom 3]
node tools/audit/rolecheck.mjs --url http://localhost:5201 --crowd set/crowd.json [--across wild,rime] [--md out.md]
```

`recog-size` measures every roster kind's height and width on the screen at the game's own zoom (4× at 1080p, 5× at
1440p and 4K), from each unit's drawn cell checked against a shot with and without its body, and the main buildings
from their built frames (checked on screen for the local hall and a gold mine). Writes `sizes.md` (the tables: px,
share of the screen's height, building ÷ foot unit), `sizes.json` (raw) and `plate-<res>.png`, one people's roster
in a line beside its hall and a bare gold mine, real screen crops at 1:1 with a ruler in shares of the screen.

`recog-crops` makes a set for a blind read in round 13's format (docs/art/production/director/r13/recognition/measure/):
two peoples, ten a side with every role, sent at each other on open ground, shot at contact and in the melee, HUD
hidden, real GPU; per target a 160 px crop at 1:1 and 3× side by side under an opaque name in `set/crops/` (the only
folder a reader is given), the answer key in `set/key.json`, the full shots in `set/frames/`, and `set/crowd.json`:
every unit as the screen drew it (rendered pixels about its feet, one sample per art pixel, and its own mask). A
prototype is measured the same way: point `--url` at its server or build (`npx vite preview`), or pass its switch in
`--query`; keep `--seed` to get the same scenes. `rolecheck --crowd` then scores each pair of a people's seven crowd roles
on those pixels (artcheck `screenRead`) beside the sprite score, against the floor of two units of one role: a guide,
not a test.
`--kind building` makes the same kind of set for buildings: both sides' bases filled out with one of everything the
people can raise (the game's own `startConstruction`, finished; no AI; the Empire in the Castle Age), every pair of
peoples once by day and at night on the Vale and the Winterfold at night, each building shot with the camera on it,
cropped whole (max(160, 1.3 × its height)) beside a 2× blow-up (480 px at most, 1:1 for a crop past that), and keyed by people, building, role class
(`BUILDING_ROLE` in the tool: every building key to one of ten), hour, map, zoom and drawn size; `key.json`'s
`peoples` says which of each people's buildings got a crop. The read's sets are the game's own zoom and `--zoom 3`;
`--each` draws one crop per people × building × hour (its scene picked by the seed among those it stood uncovered in)
in place of `--count`.
`--laden` draws every crowd worker as a porter coming home from the works: its people's haul sheet (the load, and
the Whisp's laden drift) in a walk frame, made in the page's view only (the sim untouched); the Gnash and the Company
carry no load and keep their plain sheet. `key.json` says `laden: true`, and each worker crop whether it carried one.
`--across a,b` scores how far two peoples read apart in the same fight instead: each unit of one against each of the
other in the same shot, by light, overall and role for role.

## moon-plate.mjs: the Night Elms' moonlight and Shademeld, staged

`node tools/audit/moon-plate.mjs out/ --url http://localhost:5201 [--only meld,family,starfell] [--scales 1,3]`: on the
real GPU, HUD hidden, paused and stepped by hand: the roster in plain sight over the same roster in Shademeld at night,
with a trio melded, selected and hovered; the moonlight family (Whisps, a Moonwell, Detonate, a glaive's leap, a star,
Starfell); and Starfell over the Elms and the Rimeswarm on the Vale and the Winterfold, by day and at night. Beside each
shot, a `.json` with the scene's middle on screen.

## concept-today.mjs and concept-sheets.py: concept shapes before anyone paints

`node tools/audit/concept-today.mjs today.json --url http://localhost:5201` then `python3 tools/audit/concept-sheets.py out/ --today today.json [--only crown,across]`: every unit of docs/factions/DISTINCTNESS.md as rough flat shapes (data per unit in the .py: rectangles, ellipses, polygons on the art grid), silhouette, flat colour, a crowd and today's sprites filled black, at 1×, 3× and 4×, one sheet per people plus `across.png` (docs/art/production/director/r13/distinct/concepts/).

## flat-black.mjs: the outline pass's sheet

`node tools/audit/flat-black.mjs out.png --url http://localhost:5201 --f horn [--u cavalry,siege,tankard]`: a people's roster (artcheck ROSTER, or the units named) in flat black at 4× on mid-grey, idle, a walk step and the three attack beats, facing S, SE and E: each role's shape with colour taken away (docs/factions/DISTINCTNESS.md, the outline pass).

## palette-split.mjs: two peoples' palettes as drawn, and what a recolour would do

```bash
node tools/audit/palette-split.mjs out/ --url http://localhost:5471 [--pair wild,rime] [--variants now,A,B,C] \
  [--scenes vale-day,vale-night,vale-meld,winter-night] [--sheet sheet.png] [--md table.md]
```

Every unit of each people's roster at all eight facings on clear ground, side 0, drawn by the real unit shader and screen
grade at 1×, read back from the frame (team paint is the frame's alpha tag, ink the silhouette's edge colour, both left
out): the hue histogram in 30° bins, L* and C* quartiles, and the overlap (the share of each army's pixels in hue ×
chroma × lightness cells the other fills). The same for the sprites' own idle colours, each named by the `const` in
`src/pixel` it comes from, with the colours that fill the other's cells. A variant (in the file) moves named constants
in CIELAB and is applied to side 0's baked sheets before the units are drawn, a palette remap with no code changed, so
its overlap is measured as drawn; `vale-meld` draws the Night Elms in Shademeld as their owner sees them. `--sheet`
draws each variant's palette strips and a mock of three units a people at 3× on the Vale by day and at night. Raw
numbers go to `out/numbers.json`, every capture to `out/`.
