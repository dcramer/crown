# Style read: the Empire's generated art (c1b7172e)

Read from `docs/art/production/gen-crown/` against the house style in `docs/ART-DIRECTION.md`. The house style is grim
and muted, with saturation kept for team colour, blood, fire and magic.

## What fits

- **Line infantry, archers and Villeins.** They have muted cloth, a dark ink outline, light from the upper left, and
  the team colour on the shield. They sit in the field at 1:1.
- **Windows at night.** They glow small and warm under the light pools.
- **Density 2.** The ground grain, the rings and the light pools all hold up beside the 2× units.

## What doesn't (`value-and-team.png`)

1. **The buildings are too pale.**
   - The Age 3 keep's stone went from a mean luma of 0.27 to 0.41. It is now the brightest broad surface on the map.
   - The cathedral went from 0.27 to 0.32.
   - The towers have also lost most of their dark silhouette outline.
   - Suggested fix: bring the stone back to our grey stone ramp with `tone` in `prompts.json`, as the castle already
     was, and keep a one-texel dark ink line round the outer silhouette.
2. **Mounted units lose the team colour.**
   - Knights and Paladins are cream on white horses, with sweeping capes. They are the largest bright areas in a
     fight, and the side shows only as small crosses.
   - In the crowd plate, team blue's share of the pixels fell from 5.3% to 2.4%, and that count includes the rings.
   - Suggested fix: a team-coloured band on the caparison (its hem, or a broad panel seen from the front), and shorter
     capes on the rank and file.
