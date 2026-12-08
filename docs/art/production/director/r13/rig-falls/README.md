# Round 13: rig falls

Main (850a326e) against `r13-rig-falls`. View only: no defs, rules, timing or stature changed.

- **S and N corpses keep their bulk** (the Gnash owner's return): `laid` (elms/rig.ts) no longer lays a beast killed facing S or N straight at the camera at 0.22, a lump a third of the living sprite with the rider and gear gone. It lies 30° off its heading at the diagonals' 0.45, so it covers the ground the SE and E corpses do (horn cavalry S 234 → 324 px against E 366; Hogvester 196 → 314 against 327; Hauntress 153 → 249 against 273), and half of them lie the other way: the unit batch mirrors a fallen sprite facing S or N by a hash of where it fell (`UnitSprite.mirror`, view only). The Mammoth Tusker no longer lies E–W in S and N. The head-on face put on the S corpse went with the 0.22 squash.
  `sn-horn-fall.png`, `sn-wild-fall.png`: S, SE, E, N at 4× and 1×, main above. `sn-field-{day,night}-3x.png`, `sn-field-day-1x-shown-2x.png`, `sn-field-tusker-yak-3x.png`: killed facing S, SE, E, NE, N, SW, main left.
