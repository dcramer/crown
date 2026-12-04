# The hero ground ring (round 13, distinctness)

Every hero (`def.hero`) stands on a thin ring of short gold dashes, always on, for own, ally and foe alike
(`src/render/HeroRings.ts`, one instanced batch, under the sprites and the selection ring). It differs from the selection mark by shape: dashes instead of a solid line, and wider, so a selected hero shows the solid ring inside the dashes with a pixel of ground between. From 4× up the line is one art pixel, dashes and
gaps of three; at 3× and under it is two (three at 1×), dashes of five and gaps of three, so more shows between
legs in a crowd (Isolde read as a hero 60% at 3× against 83–88% at 4× with the thin ring). It is shown wherever
the body is drawn, the selection mark's rule: fog, a unit inside, and a foe's Shademeld hide it.

True 1:1 screen crops, the screen 640×360 art pixels at each scale (`--heroes` in `tools/audit/seats.mjs`);
the 3× set and `-2x-` (a check) show the thicker ring, 4× the thin one:

    node tools/audit/seats.mjs <dir> --url <dev server> --heroes [--map vale|winter] [--night] [--scale 2|3|4] [--cb]

- `*-seats.png`: a row per hero, sides 0–7 left to right: Isolde (Empire), Oldtusk (Gnash), the Green Warden and
  the Priestess (Night Elms), Ashlar (Council), Nell (Company), Hild (Rimeswarm). `-cb-` is the colour-blind set.
- `*-scenes.png`, top row: each champion buried in a crowd of its own people, two foes pressing in.
  Middle row, left to right: own Isolde selected and hovered, a selected own rider (no ring); a selected neutral
  warg (solid gold) beside a foe's Oldtusk (gold dashes) and a selected foe's Nell; the Galvanic Colossus and the
  Tusker; the Warden and Priestess, own, left still, then a foe's Priestess and archer, still. By night the own
  pair meld (moss-silver rim, ring kept) and the foe's are not drawn at all, ring included.
  Bottom row: each champion at the front of its crowd, as it leads a charge (sides 2–7).

What it shows: alone, at the front of a crowd, selected and against the gold neutral mark, the ring reads on
grass, mud and snow by day and night. Buried mid-crowd it is mostly covered, as the selection ring is: under
the sprites, the bodies in front hide its near arc. Only a mark drawn over the bodies would carry it there.
