# Round 13: the Night Elms shape pass and people mark

Branch `r13-elms-shape`. The shape pass followed the owner-approved brief and the art director's review. The mark pass followed the owner's crescent design and the distinctness owner's two limits: the Gaunt's crescent goes on the lead shoulder, and the silver stays under the Empire's surcoat white. Plates are real screen pixels at 1080p, with main above and branch below. They were made by `tools/audit/recog-size.mjs --lineup wild,well --strip --beside well,rime --zooms 4,3,1`. The mark, Shademeld, silhouette-sheet, Clause-vs-Bear and haul plates come from one-off scripts.

| Plate | What |
| --- | --- |
| `mark-4x.png` | each unit's head at the game's 4×, facing and turned, by day and night, beside the Empire's Long Swordsman (white surcoat) and Man-at-Arms from `r13-empire-distinct` 795a43da |
| `side-by-side-4x.png` | main, then branch, then the Council and Rimeswarm rows at 4× by day |
| `lineup-4x-day.png`, `lineup-4x-night.png`, `lineup-3x-night.png` | the roster with the Council beside it |
| `role-strip-4x-day.png`, `role-strip-4x-night.png` | one of each role, on open ground and in a packed fight |
| `silhouette-sheet-1x.png`, `silhouette-sheet-3x.png` | the sprites filled flat, head-on then in profile, on plain ground |
| `silhouette-1x.png`, `silhouette-3x.png`, `silhouette-4x.png` | the in-game lineup filled flat |
| `shademeld-4x-night.png` | at night, in plain sight above and melded below, main then branch |
| `whisp-haul-6x.png` | the Whisp empty and hauling, main then branch |
| `clause-vs-bear-4x.png` | the Clause beside the Bear, idle and walking, facing S, SE and E, by day and night |
| `fight-4x.png` | a mixed group in a fight |

## The mark (this pass)

One crescent, horns up, for every unit and every rank. It is drawn by `crescent()` in `elms/kit.ts`, a solid moon from the cool moonlight ramp `CRESCENT`. Its top step is `#b4bdc6`, L* about 76: under the surcoat's L* 79, and cool where the surcoat is warm. Its lavender `#9894b2` fills the belly at the inner curve. It is never flat white and never team colour.

**Contrast, second review.** At 4×, two horn pixels on a pale hood couldn't be found. The fix was contrast, not size:

- On a brow, the moon is set in a bark-dark band (`MOON_BAND` `#3b2c22`, never team colour). The band is two rows deep across the brow, with a line of ink where it meets the hood above, so the brow reads dark band, silver moon, dark band.
- The moon is solid: 5 × 3 head-on, 4 × 3 or 3 × 3 turned, its belly filled.
- The bake's sky, hat and rim lights pass its pixels by (`MARK`: `skylit` and `teamOutline` in `mwUnits.ts`, and `litHats` takes a keep-set). Lifted, its horns went to the head's `#d0d0d0`.
- Units carry no glow, so the moon sinks with the body in the Shademeld. The night glow was optional, and is left off.

Where it sits on each unit:

- **Clause**: between the bear-hood's ears, over the snout.
- **Sentinel**: on the leaf hood's brow, in front views.
- **Talion**: on the cowl's brow (not the staff).
- **Hauntress**: on the cat's forehead only. The rider's is gone.
- **Priestess**: on the cat's forehead only. The moon disc stays.
- **Mountain Gaunt**: 7 × 4 on the lead shoulder, never the chest. His hide is dark warm bark: `HIDE` runs `#33251a` to `#8a6c4e`.
- **Warden**: a clasp at the throat. The antlers stay his and stay loudest.
- **Bear**: a clasp at the collar knot.
- **Owl, Hippogriff, Whisp**: none.

**Rule 3: no team colour on any chest.** The Elms' team colour goes only on the hem, the hip, a hood band, the cloak's back or an arm wrap:

- **Gaunt**: his front mantle is gone and his chest is bare. The team colour is on a hip cloth to mid-thigh and a wrap on the club arm's forearm; from behind it is on his mantle; in profile his mantle runs down the back only.
- **Sentinel**: her team tunic is gone. The team colour is on her apron, a hem six rows deep and her hood band.
- **Warden**: his team stole now hangs from the belt, not the shoulders.
- **Clause and Talion**: as in the first mark pass, the Clause has no chest tunic and the Talion no stole.

**Loudness** at 1×, idle, facing S / SE / E: the moon's share of the figure against the role prop's share. The band adds 3–5% of dark on the foot units, and none on the clasps. The prop is bigger in every view.

| Unit | Moon | Prop |
| --- | --- | --- |
| Clause | 5.3 / 4.8 / 4.0% | claw 8.4 / 7.1 / 7.4% |
| Sentinel | 5.8 / 4.5 / 4.2% | bow 23.2 / 27.1 / 27.1% |
| Talion | 3.8 / 4.3 / 3.2% | staff 15.2 / 15.1 / 17.6% |
| Hauntress (cat) | 4.6 / 2.5 / 2.2% | glaive 15.6 / 16.7 / 15.7% |
| Priestess (cat) | 3.0 / 1.5 / 1.4% | bow 4.9 / 4.8 / 4.4% |
| Gaunt | 2.2 / 3.4 / 3.7% | club 11.6 / 12.9 / 15.1% |
| Warden | 3.7 / 4.7 / 3.1% | staff 14.5 / 17.8 / 16.1% |
| Bear | 2.5 / 1.3 / 1.8% | muzzle and claws 7.5 / 3.0 / 3.6% |

**Whisp hauling**: it carries a bigger gold load (7 × 7) and bobs lower and slower (`[0, 0, 1, 1]`, two pixels down) in its haul frames only. Its walk stride goes from 10.7 to 16.5.

## The shape pass

- **Every figure** has a broken living edge: frayed hems, capes and leaf hoods (`fray`/`sprig` in `elms/kit.ts`). Warm leaf `SPRIG` (68°) replaces verdigris, and the tines are gone.
- **Value**: the bodies are a step lighter and warmer, and the pale steps carry chroma 11–19, which takes them out of the Rimeswarm's grey and bone cells.
- **Clause**: stands upright and broad in a bearskin cloak with a bear's-head hood. His head sits over his shoulders with only the snout forward, and his claw is held forward. **Sentinel**: a crescent bow, drawn only to shoot. **Talion**: an owl-barred robe and mantle to the ground. His staff is raised, with a moonlit crook over the cowl. **Gaunt**: a giant with a tree-trunk club. **Warden**: a lantern hangs from his staff. **Priestess**: rides upright under a moon disc.

## Gates (mark pass, after the contrast review)

- `npm run typecheck` passes. `npm test -- art stature elms` passes, and statures are unchanged.
- rolecheck: 0 of 55 unit pairs flagged.
- teamcheck: 0 flagged across 156 sprites, and 0 with `--cb`. The Elms' team share is at least 10% on every unit: Sentinel 10%, Warden 11%, Gaunt 16%.
- palette-split, Elms in the Rimeswarm's cells:

  | | vale-day | vale-night | vale-meld | winter-night |
  | --- | --- | --- | --- | --- |
  | main | 56% | 58% | 39% | 63% |
  | shape pass 9956f341 | 39% | 47% | 35% | 48% |
  | first mark pass 6e50f29a | 40% | 45% | 37% | 49% |
  | this pass | 40% | 45% | 37% | 50% |

  The Elms' L* by day is 45.8, against the Rimeswarm's 35. Neither the band nor the Gaunt's hide appears among the colours that fall in the Rimeswarm's cells.
- rolecheck `--crowd` on the Vale (measured on 6e50f29a, before the contrast review), with the Elms against the Wellwrought and against the Rimeswarm:
  - By day, the Elms' mean crowd read is 0.65 (main 0.64), with 0 blurs.
  - At night, it is 0.63 (main 0.61), with 1 blur: Sentinel ~ Gaunt, at exactly the 0.05 line. That pair's read rose from 0.56 to 0.58. It counts as a blur only because the floor rose from 0.50 to 0.53: the Clause and the Sentinel now read further apart.
  - Across, Elms against Rimeswarm reads 0.63 by day and 0.65 at night (main 0.61 and 0.62).
- Perf, the 600-unit night fight on the real GPU: main and branch both run at 59.3 fps, with GPU time 0.98 and 0.99 ms. Draws peak at 44 and 47; the fight's effects vary from run to run, and this pass changes only pixels.
- Melded figures still read as hidden (`shademeld-4x-night.png`, re-shot). The moon and its band sink with the body, and the rim follows the body without making a ring.
