# Night Elms round 5: the Gaunt's bough-sling, the Talion's lit crook, the Whisp's load

Under the owner's rulings of 2026-12-07. No other unit changes: every other sheet in the game hashes the same as before this round.
- **Gaunt:** a bent bough of 50 px, 1.5× his 33-px head top (1.4× his 36-px shoulder humps), with a bowl of woven roots at the far end holding the mossy boulder. At idle and on the walk it rests on his shoulder, slanting up and back, with the loaded cradle behind and over his head. In the wind-up it is cocked back low, with the cradle near the ground. On the hit it swings high and forward, and the cradle is empty: that is the frame the `boulder` shot leaves. On the fourth frame it comes back over with a fresh stone. The giant's body is unchanged. The bough is one limb with no fork. The stone sits in the bowl, because whole on a narrow cup it read as a mace in flat black.
- **Talion:** a 5×5 plus hangs in a crook widened to hold it: `MOON_HEART`, four `MOON[4]` and four `MOON[3]`, with empty corners. It is uninked, always lit and the same on every frame, so it gives no tell. Without a fix, the bake's sky, hat and rim lights and its specular catch turned the plus's arms warm. The fix is `UNLIFTED`, passed for the caster only. The hem is a fringe 1–3 rows deep, lopsided and ragged (it was 3–5 rows), and a team band now runs round the cowl's fall. Shademeld sinks the light with the body (`talion-4x.png`, melded row).
- **Whisp:** while hauling, a net of bark vine (9×5, inked) full of gold lumps with a glint on top. It hangs on a 2-px tendril under the orb, swings a pixel with the walk and nearly brushes the ground. To make room the hauling orb rides 4 px higher, and the spark over its crown is gone. The idle Whisp and the wisp itself are unchanged.

**Plates:**
- `wild-black-siege.png`: flat black, idle, w1, w3, wind-up and hit, in S, SE and E, at 1× and 4×. Main (37ad07af) is on top, the previous branch (805ce3b2) in the middle and this round at the bottom.
- `gaunt-colour-4x.png`: the Gaunt by day and at night, beside the Empire's Trebuchet, the Council's siege and the Gnash's Hogtillery (all from main).
- `talion-4x.png`: the Talion by day, at night and melded at night, idle and cast, in S, SE and E, beside main's Talion and the Empire's Monk. `talion-light-marked.png`: the light's 9 pixels outlined in red at 14×.
- `whisp-haul-6x.png`: the Whisp hauling (walk frames) by day and at night, its idle with nothing hanging, and the Empire's and the Council's laden workers.
- `colour-row-4x(-night).png`: every Elms unit idle at 4×, main above the branch.

**Stature** (`STATURE=write`): wild siege 5.5 → 9 (foot row 43 → 71), wild caster 3.5 → 4 (27 → 31). `npm test`: 246 pass. `tools/determinism.mjs`: all 30 checks pass.

**Rolecheck** (the bar is 0.30; none flagged). The five worst Elms pairs, sil and read, main → branch:
- cavalry–priestess 0.345 → 0.345, 0.702 → 0.702; melee–ranged 0.319 → 0.393, 0.615 → 0.673; ranged–caster 0.358 → 0.407, 0.658 → 0.729
- cavalry–warden 0.337 → 0.412, 0.798 → 0.785; melee–cavalry 0.408 → 0.416, 0.762 → 0.764

**The Gaunt against the other peoples' siege** (`artcheck.roleDistance`, main → branch; `--across` needs crowd crops, which the brief rules out). The five worst:
- Council siege 0.327 → 0.474, 0.666 → 0.750; Company Shearman 0.397 → 0.538, 0.689 → 0.780; Gnash siege 0.492 → 0.653, 0.747 → 0.798
- Company siege 0.635 → 0.725, 0.843 → 0.890; Rimeswarm siege 0.590 → 0.735, 0.858 → 0.917 (the Empire's Trebuchet 0.645 → 0.746)

**Gates:**
- Typecheck, art and stature tests pass.
- Teamcheck and `--cb` flag nothing. Team share: Talion 14.6% → 11.4% (main 13.6%), Gaunt 12.8% → 10.4%.
- Palette-split, Elms ↔ Rimeswarm: not finished this round (main and branch runs still going when the round closed); still to measure.
- The draw path is unchanged, so there was no perf run.
