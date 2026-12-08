# Round 13: beast falls per facing

Main (f93737ec) against `r13-beast-falls`. View only: no defs, rules, timing or stature changed.

- **The rig** (`elms/rig.ts`): a beast with a `corpse` lies along the heading it died in (`laid`): its profile seen from above, turned in the ground plane and foreshortened. S lies head nearest with the head-on face set on its side there; the diagonals lie 45° off; the west mirrors. Its own `fall` paints the struck and middle frames in each view. `gnash/rig.ts` is gone into it.
- **Tusk Rider, Hogtillery, Hogvester** (`gnash/beasts.ts`): struck, the boar rears off braced forelegs and the rider is jolted up; going over, it pitches nose-down onto folded knees and the rider is thrown over its neck, the glaive tumbling free. Dead, it lies on its side, its gun or sledge overturned with it, the rider on his back beside it with the glaive by his hand.
- **Hauntress, Priestess of the Gloam** (`elms/riders.ts`; the brief's "Whitesinger" read as the Priestess, the Rimeswarm's Whitesinger being foot): the same three acts on the great-cat. The Hauntress's glaive falls from her hand and lies on the ground at her hand, along the facing. The Priestess lies with her cloak spread long and her hood at its head, her largest shapes, never heaped; her bow lies beside her and her moon is out.
- **Mammoth Tusker, Yak, Bear of the Clause**: the corpse only (their stride laid along the heading); struck and middle stay squashed, now from their own facing, not the side.
- Horses (round 12) and the Council and Rimeswarm cavalry (waiting on the three-quarter pass) are untouched.

Sheets: `horn-fall.png`, `wild-fall.png` (`death-sheets.mjs --units … --dirs 0,1,2`): S, SE, E at 4× and 1×, main above. `field-{day,night}-3x.png` and `-1x-shown-2x.png`: the beasts killed facing S, SE, E, NE, N and SW among foot soldiers, 1.6 s after, main left.

Gates: typecheck, `npm test` 272/272, determinism ban and boundary pass. teamcheck and `--cb`: 1 of 157 flagged, as on main (the Empire's mineworks, untouched). Sheet textures identical in size for all eleven horn and wild beast sheets. The eight beasts' frames build in 143 ms a team against 129 ms (dev, 4 runs alternated): about 1.7 ms more a sheet, for two painted frames and the laid corpse.
