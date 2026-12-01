# Crown art direction: a grim realm

Written 2026-11-30, after the user asked for a much stronger, grimmer thematic pass. This
supersedes the "bright, saturated, mid-90s" bar in `src/pixel/README.md` and extends §6 of
`docs/DESIGN.md` (terrain) to everything on screen.

## The look in one line

A war fought in mud and smoke under a low sky: worn, weathered and dark. The pixel art is
still crisp, but nothing about it is cheerful.

References in spirit only: Darkest Dungeon's ink and value contrast, Warcraft I's grit,
Blasphemous's rust and bone, and the Northgard and Songs of Conquest ground. Copy no assets.

## Rules

1. **Value before colour.** The world sits in the lower half of the value range. Light is
   something you notice: torch-lit windows, forge glow, magic and fire. Midtones are dark; the
   brightest pixels belong to fire, magic, steel edges and team banners.
2. **Saturation is earned.** The land and buildings are desaturated (earth, slate, ash, moss).
   Saturated colour is reserved for:
   - team colours (banners, tabards, sails);
   - blood;
   - fire;
   - magic.

   That keeps 500 soldiers readable on the field.
3. **Cold shadows, warm light.** Shadows lean blue-green-grey; light leans dull amber. There is no
   pure white and no pure black: the ink is a deep warm brown-black, and the brightest highlight
   is a bone white.
4. **Everything is worn.** Stone is stained at the foot and streaked with soot. Timber is grey
   and split, roofs are dark slate or tarred thatch, and metal is dull with a single bright edge.
   Banners are faded and frayed. The Horn's camp is hide, bone, rust and old blood.
5. **Team colours, muted but distinct.** The Lionguard wear a cold steel-blue and the Tuskborn
   an oxblood red. Both are deep enough to sit in the world, and both stay the most saturated
   thing on a unit.
6. **No toy shapes.** There are no lollipop trees, no round candy roofs and no white coast
   lines. Silhouettes are irregular, with ragged canopies, sagging roofs and broken palisades.
7. **The UI is part of the world.** Its chrome is blackened iron, dark leather and tarnished
   brass rivets, not bright gold. Text is bone-white, and gold is kept for what matters (titles,
   the selected option).

## How it is applied

- **Screen grade** (`src/render/Renderer.ts`, with its CPU twin `grade()` in `src/pixel/palette.ts`):
  - global desaturation that spares team hues, fire and magic;
  - cold shadows and warm lights;
  - a lowered midtone curve;
  - a soft vignette.

  This tunes every surface at once and keeps the HUD's portraits matching the field.
- **Material ramps** for units (`src/pixel/doll.ts`): darker, dirtier steel, skin, cloth and hide;
  muted team ramps; worn trim.
- **Weathering** for buildings: soot, grime, moss and dark slate applied to the painted art.
- **Terrain** (`src/pixel/terrainPalette.ts`, `src/pixel/trees.ts`): handed to the terrain
  renderer on `main`.
- **UI**: iron and leather chrome in `src/style.css`.
