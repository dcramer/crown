# Round 13: the Rimeswarm creep as frozen living ground

By day the creep was the most placeholder-looking ground in the pass: a flat lavender sheet bigger than any base, four
close steps of violet-grey (p10–p90 spread of 15 luma at 4×). It is now a crust of cold blue-grey ice over dark flesh
(`src/render/RimeOverlay.ts`, view only). The crust has:
- straight cracks between ice plates, broken into open runs so they never close into cobbles;
- veins showing through the ice, each with a soft band of shadow, and pores breathing the Mouth's light on view time;
- sparse hoar frost on the lit crowns and along the rim, and a glint now and then.

The lumps are lit by direction only. Shading by depth blotched the crust into camouflage. The spread is now 46 luma,
with the mean 15 lower than main's. The grid, the lobes, the tendrils and the rules are unchanged.

Owners: the Rimebound owner and faction-homages, who set the four conditions below.

- `crust-4x.jpg`, `crust-1x.jpg`: main left, branch right; the Vale by day and at night, then the Winterfold.
  1. On snow the crust stays well darker (94 against 211 luma by day, 72 against 152 at night), with veins and a lobed rim.
  2. `crust-1x-at-2x.jpg`: veins, pores and cracks still read at 1×.
- `swarm-on-crust-8x.jpg`: a Lurcher, two Rimelings and a Drain on the crust, by day and at night, on both maps.
  3. No team colour on the crust.
  4. The swarm stays the darkest thing on it.

GPU cost, with the whole map under crust and the frame rate uncapped (production builds, alternating): main
1.39/0.94 ms at 1× and 1.00/0.63 at 3×; branch 1.23/1.20 and 0.56/0.81. Within noise.
