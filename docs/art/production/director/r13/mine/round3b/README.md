# Gold mine, round 3b: the spoil dulls with its vein, and lies in the ground

Main is round 3 (08256079). It is above the branch in each plate. The vein is the Company's home vein, Vale seed 7.

- `veins-1x-{day,night}.png`: rich, thin and spent at 1×.
- `heap-edge-default-zoom-{day,night}.png`: the west heap's edge on grass at the default zoom, rich and spent.

When a vein's look turns spent (`Looks`, as this machine last saw it), the view calls `PixelTerrain.veinSpent`. That repaints the vein's spoil tiles with the same heaps, without gold. Nothing in the sim changes.

The heaps lose their outline and their ruled foot. A solid core, shaded on its lower and right rim, breaks up into loose stones and gravel. The gravel thins further from the outcrop. The reach is unchanged at 33 px beside the footprint and 8 px in front.
