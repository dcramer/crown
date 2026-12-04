# Night Elms outline pass (r13)

Outline and pose only: same roster, stats, rules, statures (stature test unchanged), crescent and colours.

- `wild-black-<key>.png`: flat black, idle, walk ×2, wind-up, hit; S, SE, E; 1× and 4×; main above, new below.
- `gaunt-alone-4x.png`: the Gaunt alone, idle, wind-up, hit, S/SE/E, framed to its own box.
- `mixed-row.png`: Clause, Sentinel, Talion, Gaunt, Warden, Hauntress, Whisp, Empire line man and Archer, idle S and E, 4×.
- `lineup-4x-*`, `role-strip-4x-*`: `recog-size.mjs --lineup wild,rime --strip --zooms 4` (`--lineup wild` alone crashes: no foe).
- `shademeld-night-4x.png`: `moon-plate.mjs --only meld`, middle row in Shademeld.

Sheets: `node tools/audit/anim-strips.mjs out/ --url <branch> --before <main> --f wild --only melee --black`.

| unit | legs | shoulders vs line man (S/SE/E) | lean (S/SE/E) | head past front toe, head-widths (SE/E) |
| --- | --- | --- | --- | --- |
| Clause | 55% | 1.62 / 1.79 / 1.69 (bearskin yoke, claw arm) | 0 / 5 / 7° | −0.30 / −0.42 |
| Sentinel | 56% | 0.69 / 0.64 / 0.69 | 0 / 11 / 15° (20° drawing) | −0.23 / −0.33 |
| Talion | 55% (robe) | 0.69 / 0.64 / 0.62 | 0 / 10 / 13° | −0.12 / −0.16 |
| Warden | 55% | 0.60 / 0.46 / 0.49 (of the man ×1.4) | 0 / 9 / 13° | −0.13 / −0.18 |

Gaunt: box 43×46 (S), 41×46 (SE), 33×46 (E); head top 4 / 2 / 7 px under the shoulder line.

Gates: teamcheck and `--cb` 0 flagged (Clause 11%, Sentinel 10%, Talion 11%, Gaunt 12%, Warden 11%).
palette-split vs main (wild in rime's cells / intersection): vale-day 38.4/18.4 vs 40.0/18.4, vale-night 45.3/15.8
vs 46.3/15.8, winter-night 48.0/24.0 vs 50.4/24.1, vale-meld 37.8/27.2 vs 37.6/26.9 (a hair worse: more edge on
thinner shapes takes the meld's cool rim). Perf, night, wild vs rime, 3 runs A/B: 55.4 fps vs main 55.0.
