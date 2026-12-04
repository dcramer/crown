# Round 13: the Night Elms shape pass

Branch `r13-elms-shape`, from the owner-approved brief. Plates are real screen pixels at 1080p, main above and branch below,
made by `tools/audit/recog-size.mjs --lineup wild,well --strip --beside well,rime --zooms 4,3,1`. The Shademeld plate came from a one-off script: one row in plain sight, the same row melded, as their owner sees it.

| Plate | What |
| --- | --- |
| `side-by-side-4x.png` | main, then branch, then the Council and the Rimeswarm rows at 4× by day |
| `lineup-4x-day.png`, `lineup-4x-night.png`, `lineup-3x-night.png` | the roster with the Council beside it |
| `role-strip-4x-day.png`, `role-strip-4x-night.png` | one of each role, on open ground and in a packed fight |
| `silhouette-1x.png`, `silhouette-3x.png`, `silhouette-4x.png` | the same shots filled flat |
| `shademeld-4x-night.png` | Whisp, Clause, Sentinel, Talion, Hauntress, Mountain Gaunt, Warden, Priestess: plain above, melded below |
| `fight-4x.png` | a mixed group in a fight |

## What changed

- **Every figure** has a broken living edge: frayed hems, capes and leaf hoods (`fray`/`sprig` in `elms/kit.ts`), and warm leaf `SPRIG` (68°) in place of verdigris. The tines are gone.
- **Whisp**: three motes shed off its rim.
- **Clause**: stands upright and broad in a bearskin cloak with a bear's-head hood, claw held forward.
- **Sentinel**: a crescent bow with a pale string, held out from the body and drawn only to shoot. Leaf hood.
- **Talion**: an owl-barred robe and feather mantle to the ground with a flared bell and no legs. The staff is above the head, its top lit in moonlight, and the cloak spreads like wings on a cast.
- **Mountain Gaunt**: a giant in bark-and-moss hide with a tree-trunk club. No crown and no roots. He crouches and swings wider than he is tall.
- **Warden**: his staff hangs a moonlight lantern. The antler crown is still his alone.
- **Priestess**: rides upright with her bow drawn, under a moon disc.
- **Bear**: leaf hood and sparse fur tips only.

## Gates

- Statures unchanged (`npm test -- stature`).
- teamcheck: 0 flagged, and 0 with `--cb`. Every unit's team share is at least 10%.
- palette-split, Elms in the Rimeswarm's cells, main → branch: vale-day 57 → 55%, vale-night 54 → 54%, vale-meld 39 → 38%, winter-night 64 → 61%. The Rimeswarm is still the darker army in every scene.
- rolecheck `--crowd`: the Elms have 0 blurs by day and 0 at night (main had 0 and 1).
- Perf at night, 600 units: 57.3 fps against main's 56.4, a GPU time of 1.02 ms and at most 52 draws.

## Shademeld

Melded figures still read as hidden. The pale ash stays grey, and the lavender rim follows the body rather than making a ring at the feet.
