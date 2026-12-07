# Night Elms outline pass (r13), round 4: the role fixes

Four units failed the role read and were changed under the owner's rulings and the DISTINCTNESS Elms table. There is no stature change, no new colours and no rules change. The Whisp stays as it is (the user: "Keep the wisp").
- **Talion:** the ground-length bell robe is back, wider at the hem than at the shoulders, so no legs show. The cast still spreads the cloak like wings.
- **Sentinel:** the leaf hood rises to one point, her shoulders are 0.77× a line man's, and a quiver sits on her back with three fletchings over her right shoulder. A longer hip cloth keeps her side colour at 10% or more.
- **Gaunt:** a mossy boulder (`BOULDER`, palette A's step) replaces the club. It rides high on the lead shoulder, its top over his small low head with sky between them (in flat black at idle and walk the stone, head and shoulder had fused into one hump, and turned the stone read as a big head). It goes overhead in both hands for the wind-up, and his arms are empty and forward on the hit. The crescent sits on the lead shoulder beside the stone. No club or sling anywhere.
- **Clause:** two bear-claw gauntlets of three spread, hooked talons each, one raised over the shoulder line and one low and forward. His attack is an overhead rake. The smear was dropped: in flat black its arc closed into a disc. His talon tips stay at least 2 rows under the top of his head in all 60 painted frames (5 facings × idle, walk and attack).

**Plates** (main above, this branch below):
- `wild-black-<caster|ranged|siege|melee>.png` (siege re-shot for the stone's grip): flat black at 1× and 4×, in idle, two walk steps, wind-up and hit, facing S, SE and E (`anim-strips.mjs --black --only <key> --before <main>`). The tool draws one `--before` row only, so 5afdda77 isn't shown.
- `mixed-row.png`: every Elms unit idle in flat black at 4×, S over SE, with the Empire line man and Archer for scale. `clause-vs-bear-4x.png`: the Clause beside the Bear in the real game, by day and at night.
- `colour-row-4x.png` and `colour-row-4x-night.png`: every Elms unit in colour, idle at 4× (`colour-row.mjs`).
- Not re-shot (round 3, 5afdda77): `wild-black-warden`, `gaunt-alone-4x`, `lineup-4x-*`, `role-strip-4x-*` and `shademeld-night-4x`. `recog-size.mjs --lineup wild,rime` failed with "nothing found on screen".

| Measure (idle unless noted) | S | SE | E |
| --- | --- | --- | --- |
| Sentinel shoulders against today's line man | 10/13 = 0.77 | 10/12 = 0.83 | 11/12 = 0.92 |
| Talion hem width against shoulder width | 15/9 = 1.67 | 15/9 = 1.67 | 17/13 = 1.31 |
| Gaunt top over the foot, idle / wind-up, px (same 48×46 canvas, so stature unchanged) | 42/42 (main 33/44) | 42/42 (main 39/40) | 42/42 (main 39/40) |
| Gaunt sky between stone and head on the head's top row, idle and walk, px | 1 | 1 | 1–2 |

**Rolecheck**, the five worst pairs (sil and read, main → branch; the bar is 0.30, none flagged):
- cavalry–priestess: sil 0.345 → 0.345, read 0.702 → 0.702
- ranged–caster: sil 0.358 → 0.386, read 0.658 → 0.720
- melee–ranged: sil 0.319 → 0.393, read 0.615 → 0.673
- cavalry–caster: sil 0.408 → 0.409, read 0.759 → 0.783
- cavalry–warden: sil 0.337 → 0.412, read 0.798 → 0.785 (the Hauntress, Priestess and Warden were not redrawn; the owner rules on them first)

**Gates:** typecheck, art and stature tests pass. Teamcheck and `--cb` flag nothing (team share: Clause 13%, Sentinel 10.7%, Talion 14.6%, Gaunt 13.9%). Palette-split, Elms against the Council, main → branch: Elms in the Council's cells are 78 → 81% (vale-day), 80 → 78% (vale-night), 71 → 71% (Shademeld) and 74 → 69% (winter-night). By day that is 3 points over main; the outline branch was at 82% and this round lowers it. The Council-in-Elms share by day is 82 → 64%. The draw path is unchanged, so no perf run.
