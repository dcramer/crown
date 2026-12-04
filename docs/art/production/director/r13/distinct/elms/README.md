# Round 13: the Night Elms shape pass

Branch `r13-elms-shape`, from the owner-approved brief and the art director's review. Plates are real screen pixels at 1080p, main above and branch below,
made by `tools/audit/recog-size.mjs --lineup wild,well --strip --beside well,rime --zooms 4,3,1`. The tool now shows the art as drawn: no canopy x-ray, and no Elm hidden in the woods. On the first plates, the dark figures with pale rims were Elms standing on tree tiles, drawn in the woods veil. The Shademeld, silhouette-sheet and haul plates come from one-off scripts.

| Plate | What |
| --- | --- |
| `side-by-side-4x.png` | main, then branch, then the Council and the Rimeswarm rows at 4× by day |
| `lineup-4x-day.png`, `lineup-4x-night.png`, `lineup-3x-night.png` | the roster with the Council beside it |
| `role-strip-4x-day.png`, `role-strip-4x-night.png` | one of each role, on open ground and in a packed fight |
| `silhouette-sheet-1x.png`, `silhouette-sheet-3x.png` | the sprites flat, head-on then profile, on a plain ground |
| `silhouette-1x.png`, `silhouette-3x.png`, `silhouette-4x.png` | the in-game lineup filled flat |
| `shademeld-4x-night.png` | Whisp, Clause, Sentinel, Talion, Hauntress, Mountain Gaunt, Warden, Priestess: plain above, melded below |
| `whisp-haul-6x.png` | the Whisp hauling: its gold glint |
| `clause-vs-bear-4x.png` | the Clause beside the Bear, idle and walking, S, SE and E, by day and night |
| `fight-4x.png` | a mixed group in a fight |

## What changed

- **Every figure** has a broken living edge: frayed hems, capes and leaf hoods (`fray`/`sprig` in `elms/kit.ts`), and warm leaf `SPRIG` (68°) in place of verdigris. The tines are gone.
- **Value** (review 1): the bodies are a step lighter and warmer. That covers `LIMB` for sleeves and torsos, the bearskin, cowl, feather cloak, Warden's hood and robe, breeches and owl. The ash, plume, felt, bone and pale wood now have chroma 11–19, so the pale steps leave the Rimeswarm's grey and bone cells. The darkest step is left for folds and outline.
- **Whisp**: three motes shed off its rim. While hauling it carries a four-pointed gold glint with no ink line (`haul.ts`).
- **Clause**: stands upright and broad in a bearskin cloak with a bear's-head hood, claw held forward. His head sits over his shoulders with only the snout forward (hung further out, he hunched like the Bear). Head-on, the claw is raised out past the cloak.
- **Sentinel**: a crescent bow with a pale string, drawn only to shoot. The bow is held two pixels further out, so the crescent stands clear of her in flat black.
- **Talion**: an owl-barred robe and feather mantle to the ground with a flared bell and no legs. The staff is raised out and up, two pixels thick, with its moonlit crook well over the cowl. The cloak spreads like wings on a cast.
- **Mountain Gaunt**: a giant in bark-and-moss hide with a tree-trunk club. No crown and no roots. In silhouette the club is out head-on and up in profile, as before. (The Hauntress, also as before, is longer than tall in profile.)
- **Warden**: his staff hangs a moonlight lantern. The antler crown is still his alone.
- **Priestess**: rides upright with her bow drawn, under a moon disc.

## Gates

- Statures unchanged (`npm test -- stature`).
- teamcheck: 0 flagged on all peoples, and 0 with `--cb`. Every unit's team share is at least 10%.
- palette-split, Elms in the Rimeswarm's cells, main / ee955154 / now: vale-day 57 / 55 / 39%, vale-night 54 / 54 / 48%, vale-meld 39 / 38 / 35%, winter-night 64 / 61 / 48%. The Elms' L* is 51 by day against the Rimeswarm's 35.
- rolecheck `--crowd`: the Elms have 0 blurs by day and 0 at night.
- Perf: measured on ee955154 at 57.3 fps against main's 56.4, with at most 52 draws. This pass changes colours only, so the draw count is the same.

Melded figures still read as hidden, the pale ash stays grey, and the rim follows the body rather than making a ring.
