# The Empire in generated art, at 2× density

Every Empire unit look and every Empire building in each Age it stands in. PixelLab drew them from our own sprites,
at twice our pixel density, and the game shows them at the size ours have. This is the default art: the pilot's
`?art=gen` switch is gone (its record is `docs/art/production/pilot-gen/`). The wall and the Trebuchet stay ours, by
the Empire owner's ruling.

## Plates

Each plate is one scene staged twice on seed 7: main's build on the left, this build on the right, under the real
grade. The HUD is hidden except in the 1280×720 shot. Rebuild them against two servers with:

```
node tools/gen-art/plates.mjs --main <main's server> --url <this build's server>
```

| Plate | What |
|---|---|
| `base-age{0..3}-day.png`, `base-age{0,3}-night.png` | The base at the 1080p default zoom (4×): the Town Sentry of that Age, a Barracks, two Houses, the line and the bows |
| `town{a,b}-age{1,3}-day.png`, `town{a,b}-age3-night.png` | Every Empire building of the Age over two plates: the Castle, Wonder, Arcane, Chapel and Stables (a); the rest (b) |
| `fight.png` | Empire vs Gnash, 24 a side, four seconds into the clash, in the Castle Age. The Empire fields its line, Knights, Archers, a Longbowman and a Monk |
| `crowd.png` | The whole roster mixed, three of each, half of them walking, for telling the roles apart at play size |
| `shot-1280x720.png` | A 1280×720 window as played, HUD on (3×, so a 2× texel is 1.5 screen pixels) |
| `sheets-units-*.png`, `sheets-buildings-{a,b}.png` | The sheets themselves in team blue, for the Empire owner to rule on (`tools/gen-art/sheets.py`) |

## How it's made

- **Source.** `tools/gen-art/prompts.json` records every call: the edits, the imports, the clips, and each reroll
  with why it was rerolled.
- **Characters.**
  - Each look is a PixelLab character drawn from our own sprite.
  - A later look is an edit of the earlier one on a 3×2 grid of its five facings.
  - Each is imported as a v3 character and animated in v3 (walk, attack, die), four frames per clip, over five
    facings. The other three facings are mirrors.
- **Buildings.** Each Age's first look is our sprite at 2× (nearest), redrawn finely by an image edit, so it keeps our
  layout and footprint. Each later Age is an edit of the Age before: the same building with only its materials
  changed.
  - Age 1: timber, plaster and shingle; stone and shingle for the towers and keeps.
  - Age 2: dressed grey stone and slate.
  - Age 3: limestone, slate and thin gold.
- **Processing.** `tools/gen-art/process.mjs`:
  - snaps every take to our sprite's own colours, and keys the prompt magentas onto the team placeholder;
  - greys stone by its `tone`, re-leads the windows in our glass so they light at night, and registers each clip on
    our idle's feet;
  - writes `public/gen/crown/`.
- **Engine.**
  - `src/pixel/genArt.ts` loads the sheets.
  - A gen sheet keeps our 1× geometry (cell, anchor, hit masks, rings, the sim's stature) and only swaps in the 2×
    texture.
  - The renderer draws the field at density 2 wherever a texel is at least a screen pixel. Every other people's 1× art
    covers 2×2 texels, unchanged.
- **HUD.**
  - An Empire unit's bust is cut from its generated idle at that art's own 2× (`busts.ts` genBust).
  - A building's icon is its generated look in its first Age, halved to our grid where 2× won't fit the box.
  - The Empire's painted busts are deleted; only the Trebuchet's remains.
- **Spend.** The whole Empire took 744 generations of the Tier 2 subscription's 5,000 for the cycle. Credits were
  untouched ($14.31).

## Known gaps

- **Construction.** A building's site and frame are ours, doubled.
- **Building icons.** A building's HUD icon shows its first Age, as ours did.
- **Clip faults left in.** These were rerolled up to three times; what's left reads at play size.
  - The Monk singing the Hymn loses his ring of light in the attack facing south-east and east.
  - The Powder Sapper's lit fuse throws a spark in his south walk and north attack.
  - The Villein's death facing north stands for most of the clip (from the pilot).
- **The Villein's `sit` frame** is ours, doubled.
- **The owner's open calls.**
  - The Monk's relic hangs at his hip rather than behind the shoulder.
  - The Sapper's barrow sits at his feet facing north.
- **Small blemishes.** A few gold specks are left on the Wonder's spires and the Feudal Watch Tower. The Stables stand
  ten rows taller than ours doubled.
