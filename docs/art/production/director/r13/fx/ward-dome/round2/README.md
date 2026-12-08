# Ward dome, round 2: the day rim as a seam

Review: by day the solid rounded-square rim was the brightest line in the base and read as a selection box.

- **Day:** the rim is a ley seam: a dim `LEY[2]` line (0.55) with a solid fleck every fourth pixel along it, about a third dimmer overall. The dark line outside it drops from 0.45 to 0.3.
- **The climbing ring** gains by day: near half solid (was 0.85), far half 0.55 (was 0.45). `pulse-day-*.png`, 0.8 s apart.
- **Night** is unchanged: the rim blends to solid as the light goes (`uNight`, 1 - `weather.light`), so at full night it is c80bf87c's.
- **Struck** is unchanged: a blow lights the whole rim. Still one instanced batch.

`day-idle.png`, `night-idle.png`: main c80bf87c left, the branch right (`tools/audit/ward-plate.mjs`).
