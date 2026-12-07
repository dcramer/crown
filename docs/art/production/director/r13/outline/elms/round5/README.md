# Night Elms round 5: the Gaunt's bough-sling, the Talion's lit crook, the Whisp's load

Under the owner's rulings of 2026-12-07. No other unit changes: every other sheet in the game hashes the same as before this round.
- **Gaunt:** a bent bough of 42 px with a bowl of woven roots at the far end holding the mossy boulder, inside his old canvas, 46 rows tall with the foot on row 43 (the owner's fix: no stature move). 1.5× his height would need about 50 px, and at 45° that runs past the top row, so the bough is shorter: 1.3× his 33-px head top. At idle and on the walk it is cocked back like a throwing arm, with the loaded cradle behind and over his shoulder. From upright it leans S 40°, SE and SW 39°, E and W 43°, NE and NW 39°, N 35°. In the wind-up it is cocked back low, with the cradle near the ground. On the hit it swings forward, with the cradle empty: that is the frame the `boulder` shot leaves. Every frame clears the canvas edges, death included. The hip cloth is deeper, to keep the team share. The bough is one limb with no fork. The stone sits in the bowl, because whole on a narrow cup it read as a mace in flat black.
- **Talion:** a 5×5 plus hangs in a crook widened to hold it: `MOON_HEART`, four `MOON[4]` and four `MOON[3]`, with empty corners. The staff is held 3.4 px lower, so the light sits in the crook's curve inside her old 30-row canvas, with two rows to spare. It is uninked, always lit and the same on every frame, so it gives no tell. Without a fix, the bake's sky, hat and rim lights and its specular catch turned the plus's arms warm. The fix is `UNLIFTED`, passed for the caster only. The hem is a fringe 1–3 rows deep, lopsided and ragged (it was 3–5 rows), and a team band now runs round the cowl's fall. Shademeld sinks the light with the body (`talion-4x.png`, melded row).
- **Whisp:** while hauling, a net of bark vine (9×5, inked) full of gold lumps with a glint on top. It hangs on a 2-px tendril under the orb, swings a pixel with the walk and nearly brushes the ground. To make room the hauling orb rides 4 px higher, and the spark over its crown is gone. The idle Whisp and the wisp itself are unchanged.

**Plates:**
- `gaunt-slant-idle.png`: the Gaunt idle in S, SE and E, by day and at night, at 4×.
- `wild-black-siege.png`: flat black, idle, w1, w3, wind-up and hit, in S, SE and E, at 1× and 4×. Main (37ad07af) is on top, the previous branch (805ce3b2) in the middle and this round at the bottom.
- `gaunt-colour-4x.png`: the Gaunt by day and at night, beside the Empire's Trebuchet, the Council's siege and the Gnash's Hogtillery (all from main).
- `talion-4x.png`: the Talion by day, at night and melded at night, idle and cast, in S, SE and E, beside main's Talion and the Empire's Monk. `talion-light-marked.png`: the light's 9 pixels outlined in red at 14×.
- `whisp-haul-6x.png`: the Whisp hauling (walk frames) by day and at night, its idle with nothing hanging, and the Empire's and the Council's laden workers.
- `colour-row-4x(-night).png`: every Elms unit idle at 4×, main above the branch.

**Stature** (`STATURE=write npm test -- stature`): no delta. Wild siege stays 5.5 and caster 3.5, and `src/core/stature.ts` is identical to origin/main's. `npm test`: 249 pass. `tools/determinism.mjs`: all 30 checks pass.

**Rolecheck** (the bar is 0.30; none flagged). The five worst Elms pairs, sil and read, main → branch:
- cavalry–priestess 0.345 → 0.345, 0.702 → 0.702; ranged–caster 0.358 → 0.377, 0.658 → 0.713; melee–ranged 0.319 → 0.393, 0.615 → 0.673
- cavalry–caster 0.408 → 0.400, 0.759 → 0.772; cavalry–warden 0.337 → 0.412, 0.798 → 0.785

**The Gaunt against the other peoples' siege** (`artcheck.roleDistance`, main → branch; `--across` needs crowd crops, which the brief rules out). The five worst:
- Council siege 0.327 → 0.351; Company Shearman 0.397 → 0.443; Gnash siege 0.492 → 0.577
- Rimeswarm siege 0.590 → 0.672; Company siege 0.635 → 0.701 (the Empire's Trebuchet 0.645 → 0.709). All sil.

**Gates:**
- Typecheck, art and stature tests pass.
- Teamcheck and `--cb` flag nothing. Team share: Talion 12%, Gaunt 11% (the bar is 10%).
- Palette-split (`--pair wild,rime --variants now`), Elms in Rimeswarm's cells / Rimeswarm in the Elms' / intersection, main → branch: vale-day 40/28/19 → 40/28/19; vale-night 49/17/16 → 50/17/16; vale-meld 38/28/27 → 38/34/27; winter-night 51/26/24 → 50/26/24. Only the meld moves: Rimeswarm in the Elms' cells, up 6 points.
- The draw path is unchanged, so there was no perf run.
- **Known trade (the Night Elms owner, 2026-12-07):** palette-split meld, Rimeswarm in the Elms' cells 28 → 34, is accepted. A melded Elm is drawn only for its owner (a foe sees nothing), so the meld scene measures only whether the Elms' own player confuses their hidden units with the Rimeswarm, which their selection and team colour answer. The intersection held at 27, and day, night and winter held.
