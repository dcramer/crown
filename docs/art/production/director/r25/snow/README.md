# The Winterfold's snowy crowns at 4 texels an art pixel (2026-12-10)

r24's broadleaf crowns (../../r24/crowns) with snow laid on them as `snowOn` lays it at 1×. The snow lies along the
upper rim, and in drifts over the lumps' lit tops, a whole leaf cluster at a time. Each cluster's underside is a line of
shaded snow, so the clumps still read through it. Capping each cluster on its own, the first try, left the snow in
flecks.

PixelLab's generated snowy crown was only a pilot and lost: Pro Flash gave back either our crown or a dark lattice
with speckled snow (../../../gen-trees/4x/pilot-snow-crown-6x.png). So this only had to beat main, and by eye it does.

Main on the left (snowy crowns at 1×, Scale2x'd), this on the right. Each is the densest wood near 80% cover on the
Winterfold, seed 4242, 6× at 1080p.

![](pair-winter-day.png)
![](pair-winter-night.png)

At 3×: ![](z-winter.png)

Over the crowns the snow covers less than at 1× (luma above 150: 6.0% of the frame against 7.7%; mean 65.0 against
69.0). The 1× crowns' snow lay in flat white planes; here it follows the leaf clusters.

Smoke: all pass but `startup: game` (5.1 s of CPU against a 4.5 s cap). Main fails it the same way at this load.
Frame and startup are as r25's pines measured them: the same code path, built after the first frame.
