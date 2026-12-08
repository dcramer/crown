# The Ward Generator's dome reads (r13, `well`)

Plates: `node tools/audit/ward-plate.mjs out --url … [--strip] [--map winter]`, main left, branch right, 1080p at the game's 4x.

- **Extent:** the dome now covers exactly what the rule covers (`WARD.r` tiles from the footprint: a square with rounded corners, not the old circle). A solid `LEY[2]` rim on the ground, a dark `LEY[0]` line outside it, a four-step sheen inside. Down (pool empty, no Energy): the rim goes dotted `LEY[1]`.
- **Dome:** a thin `LEY[3]` silhouette, light gathering toward it in three faint steps, and a ring that climbs rim to crown in 3 s, rests 1 s (`pulse-strip.png`, 0.8 s apart).
- **Night:** solid lines are tagged as paint, so they keep their sea-green (main's went blue). The slots and their pools stay the brightest Council light.
- **Struck:** the rim goes `LEY[3]`, the shell and silhouette flare, the ripple spreads (`*-struck.png`, 0.14 s after).
- **Units:** the batch draws under the living, buildings and trees, so nothing inside is drawn over. A foe's dome shows only in sight.
- **Cost:** still one instanced batch, one draw for every dome.
