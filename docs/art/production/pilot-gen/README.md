# Generated-art pilot: the Empire at 2× density (`?art=gen`)

> Superseded: the whole Empire is generated now and is the default art, the switch gone (`docs/art/production/gen-crown/`). This page is the pilot's record.

A PixelLab pilot of the Empire's Villein, Militia and Archer and its Town Sentry, Barracks and House in every Age,
drawn at twice our pixel density and shown at the size they have today. It is behind `?art=gen`; default play is
unchanged until the coordinator accepts it.

## Plates

Each plate is one scene staged twice on seed 7: our art on the left, `?art=gen` on the right. The HUD is hidden except
in the 1280×720 shot. Rebuild them with `node tools/gen-art/plates.mjs` against a dev server.

| Plate | What |
|---|---|
| `base-age{0..3}-day.png`, `base-age{0,3}-night.png` | The Empire's base at the 1080p default zoom (4×): the Town Sentry of that Age, a Barracks, two Houses, Militia and Archers |
| `fight.png` | Empire vs Gnash, 24 a side (12 melee, 12 ranged), four seconds into the clash |
| `crowd.png` | 24 Villeins, Militia and Archers mixed, half walking, for telling the roles apart at play size |
| `shot-1280x720.png` | A 1280×720 window as played, HUD on (3×, so a 2× texel is 1.5 screen pixels) |
| `sheets-units.png`, `sheets-buildings.png` | The sheets themselves in team blue, for the Empire's owner to rule on |

## How it's made

- **Source.** Every call is recorded in `tools/gen-art/prompts.json`, including the rejected takes and why they were
  rejected.
- **Characters.**
  - Each unit is a PixelLab pro character drawn from our own south sprite (keyed, 4×) and our own palette.
  - Edits enlarge the team cross or turn the Militia's shield square to the viewer.
  - The result is imported as a v3 character and animated in v3, four frames per clip, over five facings. The other
    three facings are mirrors.
- **Buildings.**
  - Age 0 is a Pro Flash image in the framing of WC2's three-quarter view.
  - The Ages after it are edits of the Age before, so each line keeps one layout as it grows.
- **Processing.** `tools/gen-art/process.mjs`:
  - darkens and greys a building's stone by its `tone` (prompts.json) where a take came out paler than our line (the
    Age 3 castle most), and re-leads the windows a building lists in `panes`;
  - snaps every take to our sprite's own colours, and keys each of the six prompt magentas onto its step of the team
    placeholder;
  - drops dust, specks and loose arrows;
  - registers each clip's first frame on our idle's feet;
  - writes `public/gen/crown/`.
- **Engine.**
  - `src/pixel/genArt.ts` loads the sheets.
  - A pilot sheet keeps our 1× geometry (cell, anchor, hit masks, rings, the sim's stature) and only swaps in the 2×
    texture.
  - The renderer draws the field at density 2 under the switch.
  - A hauling Villein heaps gold ore in the mouth of his own sack at 2× (`haul.ts`).
  - Night window glow reads the 2× building.

## Known gaps

- **The Villein's death facing north stands for most of the clip.** v3 drew the fall away from the viewer poorly.
- **The Villein's `sit` frame is ours, doubled.**
- **Gen buildings' windows glow less at night than ours.** The light pools are there, but the snapped windows are mostly
  dark lattice, not lamp colours. Only the Age 3 castle's are re-leaded in our glass (`panes` in prompts.json), so
  they light.
- **Only the pilot's looks are drawn at 2×.** Other Ages' Militia and Archer looks (Man-at-Arms onward) are ours,
  drawn into the 2× field.
