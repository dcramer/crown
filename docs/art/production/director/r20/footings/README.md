# Footings: no band below a building's foot

The user: "the placements still have an odd shadow that makes them look floating". 1fca443d took the cast shadow off
the placement ghost and cut the contact shadow to one row at the foot. A dark band painted into some buildings' own
art still read as a drop shadow. This pass goes through every people's footing, apron and ground pad.

Every people's base was shot at the 1080p default zoom (4×), day and night, against main, on the Sundered Vale. The
Rimebound were also shot on the Winterfold. Findings:

- **The Gnash.** `footing()` (hero/gnash.ts) drew a dark 0x3e2e1c lip along the front of an earth ellipse that ran
  below the walls, under every building. The lip is gone. The ellipse's front now fades out at the walls' foot, and
  its rim breaks into the yard. With the pad gone, castShadow's foot is the walls' own, so its one contact row lands
  where they meet the ground, not under the pad.
- **The Rimebound.** The crust's rim (rimeKit `skirt`) was a band of dark vein right round, which below each
  building read as a dithered shadow. The rim keeps its band behind the building. In front it is a broken one-pixel
  thread, so the crust's edge still shows on snow. The dark sinew bases the buildings stand on are their own inked
  bodies, not ground, and are left to the Rimebound's owner.
- **The Empire** (generated), **the Thornwild, the Wellwrought and the Company:** no band below the foot. Stone bases and
  plinths are walls and lit as such. The Thicket's shadow sits under its clump, and the Conduit's is one row.

Plates show main on the left and this change on the right, as 1:1 crops at 4×: `gnash-{day,night}.png` and
`rime-{day,night}.png`. The Gnash rows, top to bottom: the Construction Yurt, the Hand, the Bloodforge, the Rocket Pit
(its dark ring is the pit), the Alchemist Den, the Boar Pens, the Power Drums.

The generated sheets copied the same pads: gen-horn, gen-well, gen-rime and gen-wild. That fix is going to the PixelLab
session, which owns `tools/gen-art/` and the sheets.
