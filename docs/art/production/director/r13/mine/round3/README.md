# Gold mine, round 3: a wider, lower landmark

Main (round 2, c0464393) beside or above r13-gold-mine-3 in every plate.

- `base-company-raw-vein-{day,night}.png`: the raw vein above the Company's hall, Vale seed 7, eight minutes in, at the default zoom (tools: scratchpad `base.mjs`, the land-shot skirmish framing the hall and its nearest vein).
- `base-empire-camp-{day,night}.png`: the same for the Empire, whose Mining Camp stands on the vein.
- `states-{day,night}-{1x,3x}.png`: rich, thin and spent, the Gnash works thin and spent, the Empire camp and the Wellwrought exactor, staged on the Vale.
- `winter-seam-{rich,thin}-{day,night}.png`: the Bright Seam on the Winterfold.
- `baked-every-look.png`: every look as baked, at 3× and 1×.
- `ground-spoil-texture-4x.png`: the terrain texture round the vein, so the spoil's reach shows in tiles.

What changed:

- The sprite: the crest drops about six pixels and sets back; a bench nearly the canvas's width, and shoulders stepping down to both edges. There are six ore beds (the two across the face three pixels thick) and seven pockets. The canvas, top, footprint and stature are unchanged.
- Past the footprint, as ground: spoil heaps against both flanks reach 33 px (two tiles) past each side, and scree at the front corners reaches 8 px in front. They are in the outcrop's colours, flecked with gold, and stamped into the terrain like the lair bones. They sit under units, cost nothing in the sim and add no draw call. A heap is left off where a track, wood, water, rock or a level change would run under it.
- The read: with the spoil, the vein is about 114 px of ground wide against the hall's 64, and the brightest gold on screen.
