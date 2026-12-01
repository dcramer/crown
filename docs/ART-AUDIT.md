# Crown art audit

Written 2026-11-30, against `b58198d` (2× default at 1080p, 1× minimum zoom, unlimited selection).
Every capture comes from `tools/audit/capture.mjs` (see `tools/audit/README.md`); the crops here
are cut from those runs with `tools/audit/crop.py`. Items are ranked by how bad they look in
normal play at 2× and 1×, worst first. **Status** says what this pass did about each.

| # | Problem | Where | Status |
| --- | --- | --- | --- |
| 1 | Horses and boars don't read as animals | `src/pixel/dollUnits.ts` | Open |
| 2 | Infantry too big for the tiles and buildings | `src/pixel/doll.ts`, `dollUnits.ts` | Open |
| 3 | Command card: tiny icons, giant hotkeys, invisible disabled buttons | `HUD.ts`, `style.css` | Open |
| 4 | Info panel: empty slab, mismatched group counts, clipped queue | `HUD.ts`, `style.css` | Open |
| 5 | Two type systems; cheap mustard menu buttons; stale help text | `style.css`, `HUD.ts` | Open |
| 6 | Alerts and tooltips unreadable over the map | `style.css` | Open |
| 7 | Death is a white flash and a sprite turned on its side | `mwUnits.ts` | Open |
| 8 | Crown scout (ornithopter) reads as a "+" | `mwUnits.ts` | Open |
| 9 | Terrain still cartoony (DESIGN §6) | `PixelTerrain.ts` | Open |
| 10 | Map letterboxed in black at 1× | `Renderer.ts`, map size | Open (256-map work on `main` fixes it) |
| 11 | Only four views; diagonals reuse the side view | `mwUnits.ts` | Open |
| 12 | Hover names and HP bars use the smooth body font | `HUD.ts` overlay | Open |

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

## 2. Infantry are too big

A footman is 17–18 px tall on 16 px tiles, a head taller than a tile, and wider than a tile with
its shield. In a crowd (the new unlimited selection) the army is a carpet of overlapping heads, and
next to a 3×3 barracks (48 px) a soldier is a third of the building's height. Mounts, siege and
ships are big on purpose and stay as they are.

![Lineup at 2×](art-audit/02-lineup-2x-before.png)

## 3. Command card

- Icons are drawn at 1:1 inside 80 px buttons, pushed to the left.
- The hotkey letter is a 26 px glyph sitting on top of the icon's right side.
- Disabled buttons (missing requirements) are near-black on near-black: you can't tell what they are.
- "ESC" overflows the cancel button.
- The 3×3 grid leaves a dead band under it.

![Command card](art-audit/03-command-card-before.png)

## 4. Info panel

- With nothing selected, the summary sits in a small box at the left of a 1,400 px slab, with the castle art floating at the right.
- In the grouped panel (>12 units), the count digits jump from 26 px to 52 px depending on the number of digits ("12" small, "8" huge), and the portraits are tiny in big tiles.
- In a building's training queue, the queue icons are clipped by the bottom of the screen.
- With one unit selected, the portrait is small in a big frame and the full-width HP bar runs to the middle of the screen.

![Grouped selection](art-audit/04-group-chips-before.png)
![Training queue clipped](art-audit/04-queue-clipped-before.png)
![Single unit](art-audit/04-single-before.png)

## 5. Two type systems, cheap menu buttons

The HUD uses the pixel font, but the game menu, field manual and end screens use Cinzel and
Alegreya, which are smooth and anti-aliased. The menu buttons are flat saturated mustard with dark
text, and they look like web form buttons. The field manual still says "Select (up to 9 units)".
Its right column is half empty.

![Game menu](art-audit/05-game-menu-before.png)
![Field manual](art-audit/05-help-before.png)

## 6. Alerts and tooltips over the map

Alert lines ("Not enough food", "Our forces are under attack!") are pixel text with no backing:
the red line is unreadable over grass. The command tooltip is fine but floats over the map without
the HUD frame's edge.

![Alerts](art-audit/06-messages-before.png)
![Tooltip](art-audit/06-tooltip-before.png)

## 7. Death animation

Death flashes the whole sprite white, then shows the standing sprite rotated 90°, first plain and
then darkened. A rotated standing figure doesn't look like a body on the ground; at 2× it reads
as a glitch, and in a big battle the field fills with sideways soldiers.

![Death frames, every facing](art-audit/07-death-before.png)

## 8. Crown scout

The ornithopter is drawn from straight above as a thin cross. Every other unit is drawn in the
oblique view, so at 1× it reads as a "+" and at 3× as a weathervane.

![Ornithopter](art-audit/08-ornithopter-before.png)

## 9. Terrain still cartoony

`docs/DESIGN.md` §6 calls for a muted, naturalistic ground:

- The grass is saturated mid-green.
- The coast has a bright yellow-and-white outline.
- Trees are one lollipop stamped in rows, each with a black outline.
- The road is orange.

Units and buildings compete with the ground instead of standing on it.

![Terrain at 3×](art-audit/09-terrain-before.png)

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
