# The Parishield's plate on the bell, and the dome check (r13, `well`, branch r13-parishield)

DISTINCTNESS "At night": in profile, the hem plate outweighed the bell's stone. The plate now sits in the bell's stone, with stone above it and on both sides, and a row of stone under it before the bronze rim. To make room, the block is shorter (11 → 7 rows) and stands on the same three steps. All three steps are stone now, joined in dark stone. The lowest step was verdigris, and the plate had cut the stone into two halves. The slot (8×3 head-on), the verdigris ring and the flat black are unchanged: at most 6 px differ per frame. Stature is unchanged.

- `parishield-4x.png`: idle and the cast, S SE E, by day, at night and in flat black. Main is above, the branch below. Under each figure: the largest stone patch, the largest team patch (px at 1×) and the team share.
- **Idle, stone against team, main → branch:** S 68/63 → 108/56, SE 46/63 → 97/56, E 34/56 → 94/49. The plate is 8×7 head-on and 7×7 in profile. Team share at idle is 9.3/10.3/10.1% → 8.3/9.2/8.9%. Stone holds the largest patch in every idle, walk and cast frame. The cast's ward widens the figure, so the cast frames fall to 6.7–8.0% (main 8.4–9.2).
- `domes.png`: the domed buildings in the Council's base (`land-shot.mjs` well vs horn, seed 7, 14 min), keyed from `game.entities`. The centre is `keep` (Wellhouse Mark II). Lower left and right of centre are both `hall`: second Wellhouses. `dome()` in `hero/well.ts` is drawn only by the seat, so no building changed.

Gates: typecheck; `npm test` 258/258; `determinism:ban`; teamcheck and `--cb` on every people, 0 flagged (the caster at 9%, worst seat).
