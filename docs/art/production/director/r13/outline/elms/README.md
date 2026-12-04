# Night Elms outline pass (r13)

Outline and pose only: same roster, stats, rules, statures (stature test unchanged), crescent and colours.

- `wild-black-<key>.png`: flat black, idle, walk ×2, wind-up, hit; S, SE, E; 1× and 4×; main above, new below
  (`anim-strips.mjs out/ --url <branch> --before <main> --f wild --only melee --black`).
- `gaunt-alone-4x.png`: the Gaunt alone, idle, wind-up, hit, S/SE/E, framed to its own box.
- `mixed-row.png`: Clause, Sentinel, Talion, Gaunt, Warden, Hauntress, Whisp, Empire line man and Archer, idle S and E, 4×.
- `colour-row-4x.png`, `colour-row-4x-night.png`: every Elm unit in colour, idle S over E at 4×, main above, branch below, through the game's grade (`tools/audit/colour-row.mjs out/ --url <branch> --before <main>`).
- `lineup-4x-*`, `role-strip-4x-*`: `recog-size.mjs --lineup wild,rime --strip --zooms 4` (`--lineup wild` alone crashes: no foe).
- `shademeld-night-4x.png`: `moon-plate.mjs --only meld`, middle row in Shademeld (signed off; not re-shot in round 2).

Round 2: turned (SE, E), the Clause carries his claw low and forward at the hip, raises it back over his shoulder for
the blow, and swings it down to the chest; never level with his head, so the claw and snout no longer make a beak. The
bear hood's round ears stand 2×2 over it. Heads sit over the front toe. The long ears were tried level and swept
back: on the Warden they show (2–3 px past the hood); on the Clause, Sentinel and Talion they added 1–2 px lost in
the hood's outline, so they were dropped there. Round 3: turned, his claw ends in three spread talons (it was a flat block, a club, and ran off the frame's edge); the
Sentinel's hip cloth is cut in leaf points.

| unit | legs | lean, SE / E | head past front toe, head-widths (SE / E) |
| --- | --- | --- | --- |
| Clause | 55% | 7 / 10° | −0.06 / −0.09 |
| Sentinel | 56% | 11 / 15° (20° drawing) | +0.01 / +0.02 |
| Talion | 55% (robe) | 10 / 13° | +0.07 / +0.09 |
| Warden | 55% | 13° (E; the diagonals are drawn upright) | +0.01 (E) |
Shoulders against the line man, S: Sentinel 0.69, Talion 0.69, Warden 0.60 (of the man ×1.4); the Clause 1.62 (bearskin).
Gaunt: box 43×46 (S), 41×46 (SE), 33×46 (E); head top 4 / 2 / 7 px under the shoulder line.

Gates: teamcheck and `--cb` 0 flagged (Clause 10%, Sentinel 10%, Talion 12%, Gaunt 12%, Warden 11%); click-units and a
Night Elms copy 36/36 (round 2). Round 1: palette-split vs main better by day, night and winter, Shademeld noise; perf flat.
