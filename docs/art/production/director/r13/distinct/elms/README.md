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

One crescent, horns up, is used for every unit and every rank. It is drawn by `crescent()` in `elms/kit.ts` from the cool moonlight ramp `CRESCENT`. Its top step is `#b4bdc6`, L* about 76, a step under the surcoat's L* 79 and cool where the surcoat is warm. Its deepest step is lavender `#9894b2`, along the inner curve. It is never flat white, and it is not team colour. Each crescent is 3–4 × 2 at 1×. It sits a pixel inside the outline, so the rim light and the hat light leave it alone. Units carry no glow, so it sinks with the body in the Shademeld.

- **Clause**: between the bear-hood's ears, over the snout. The chest tunic is gone (the apron stays below the belt), and so is the middle sprig.
- **Sentinel**: on the leaf hood's brow, in front views. The crest is now felt-green rather than silver.
- **Talion**: on the cowl's brow (not the staff). The front stole is gone. The team colour is now on the robe's hem.
- **Hauntress**: on the rider's brow and on the cat's forehead.
- **Priestess**: on the cat's forehead only, with one ink pixel under it. The moon disc stays.
- **Mountain Gaunt**: painted on the lead shoulder at 6 × 3, never on the chest. His hide is back to dark warm bark: `HIDE` runs `#33251a` to `#8a6c4e`.
- **Warden**: a clasp at the throat. The antlers stay his and stay loudest.
- **Bear**: a clasp at the collar knot by the hump. Under the chin, it read as teeth.
- **Owl, Hippogriff, Whisp**: none. On the flyers it didn't read.

**Loudness** at 1×, idle, facing S / SE / E. The figures are the crescent's share of the figure against the role prop's share. The prop is bigger on every unit.

| Unit | Crescent | Prop |
| --- | --- | --- |
| Clause | 3.2 / 3.6 / 3.4% | claw 8.4 / 7.1 / 7.4% |
| Sentinel | 3.7 / 3.8 / 3.5% | bow 23.5 / 27.1 / 27.1% |
| Talion | 2.4 / 3.2 / 2.7% | staff 16.2 / 15.6 / 17.6% |
| Hauntress | 6.0 / 3.8 / 3.7% (rider and cat) | glaive 15.6 / 16.7 / 15.7% |
| Priestess | 2.1 / 1.5 / 1.4% | bow 4.9 / 4.8 / 4.4% |
| Gaunt | 1.6 / 2.4 / 2.6% | club 11.7 / 12.9 / 15.1% |
| Warden | 2.8 / 3.6 / 2.6% | staff 14.5 / 17.8 / 15.9% |
| Bear | 2.1 / 1.0 / 1.5% | muzzle and claws 7.5 / 3.6 / 4.2% |

**Whisp hauling**: it carries a bigger gold load (7 × 7) and bobs lower and slower (`[0, 0, 1, 1]`, two pixels down) in its haul frames only. Its walk stride goes from 10.7 to 16.5.

The shared rim light (`#d0d0d0`) is still the lightest value on most heads. It comes from the bake's global lighting pass, which this pass leaves alone.

## The shape pass

- **Every figure** has a broken living edge: frayed hems, capes and leaf hoods (`fray`/`sprig` in `elms/kit.ts`). Warm leaf `SPRIG` (68°) replaces verdigris, and the tines are gone.
- **Value**: the bodies are a step lighter and warmer, and the pale steps carry chroma 11–19, which takes them out of the Rimeswarm's grey and bone cells.
- **Clause**: stands upright and broad in a bearskin cloak with a bear's-head hood. His head sits over his shoulders with only the snout forward, and his claw is held forward. **Sentinel**: a crescent bow, drawn only to shoot. **Talion**: an owl-barred robe and mantle to the ground. His staff is raised, with a moonlit crook over the cowl. **Gaunt**: a giant with a tree-trunk club. **Warden**: a lantern hangs from his staff. **Priestess**: rides upright under a moon disc.

## Gates (mark pass)

- `npm run typecheck` passes. `npm test -- art stature elms` passes, and statures are unchanged.
- rolecheck: 0 of 55 unit pairs flagged.
- teamcheck: 0 flagged across 156 sprites, and 0 with `--cb`. The Elms' team share is at least 10% on every unit.
- palette-split, Elms in the Rimeswarm's cells:

  | | vale-day | vale-night | vale-meld | winter-night |
  | --- | --- | --- | --- | --- |
  | main | 56% | 58% | 39% | 63% |
  | shape pass 9956f341 | 39% | 47% | 35% | 48% |
  | this pass | 40% | 45% | 37% | 49% |

  The Elms' L* by day is 46.8, against the Rimeswarm's 35. The Gaunt's darker hide doesn't appear among the colours that fall in the Rimeswarm's cells.
- rolecheck `--crowd` on the Vale, with the Elms against the Wellwrought and against the Rimeswarm:
  - By day, the Elms' mean crowd read is 0.65 (main 0.64), with 0 blurs.
  - At night, it is 0.63 (main 0.61), with 1 blur: Sentinel ~ Gaunt, at exactly the 0.05 line. That pair's read rose from 0.56 to 0.58. It counts as a blur only because the floor rose from 0.50 to 0.53: the Clause and the Sentinel now read further apart.
  - Across, Elms against Rimeswarm reads 0.63 by day and 0.65 at night (main 0.61 and 0.62).
- Perf, the 600-unit night fight on the real GPU: main and branch both run at 59.3 fps, with GPU time 1.00 and 0.99 ms. Draws peak at 43 and 47; the fight's effects vary from run to run, and this pass changes only pixels.
- Melded figures still read as hidden. The crescent sinks with the body, and the rim follows the body without making a ring.
