# Gnash outline pass (r13)

The DISTINCTNESS outline table is drawn with today's palette, moving only shapes and poses (no defs, rules or movement). The Flame Tankard is the owner's unit, merged from main and checked here.

- `horn-black-<role>.png`: each role in flat black, idle, walk, wind-up and hit, S/SE/E at 1x and 4x, with main above.
- `role-row.png`: the roles and the Tankard side by side at 4x (S over E, then SE).
- `beasts.png`: Tusk Rider, Hogtillery, Hogvester, Yak and Tankard in S, SE, E and N. The Tankard head-on is two crews' level horns over the drum: crew, then barrel.
- `ingame-day.png`, `ingame-night.png`: `recog-size --lineup horn,crown --strip --zooms 4`, main's build above the branch's.
  - The open-ground spot was clear of shroud and needed no fix.
  - `--before` fails in the tool (nothing found on the first shot), so each build was shot alone and the two were stacked.
  - `lineup-4x-*.png` show the branch beside the Empire.

**Measures** (drawn px at 1x, idle):

- Conscript: 18 tall (main 18; the Empire's melee 21, the Company's 20).
- Against the Conscript: Drudge 19 (1.06), Sabotusk 17 (0.94), Rocket Shoulder 17 with a 23-px tube.
- Against the Conscript, the tall ones: Blackened Hand 28 with the staff (1.55), Ruk 35 with the staff and about 25 without (1.4).
- Profiles: Hogtillery 44 × 27 (1.6×) since the owner's barrel-forward ruling; it was 55 × 19 when the barrel trailed. Hogvester 50 × 19; Yak 42 × 41.
- Drudge sack against back width: 18 against 11 from behind (1.6×), 16 against 11 head-on.

**Rolecheck**: artcheck `roleDistance` sil, main → branch, bar 0.30.

- Hogtillery (barrel forward): ~Hogvester 0.27 → 0.38, ~Tankard 0.34 → 0.37 (0.29 from behind with the barrel back), ~Tusk Rider 0.32 → 0.42, ~Yak 0.35 → 0.33.
- Tusk Rider: ~Hogvester 0.28 → 0.40, ~Yak 0.46 → 0.41, ~Tankard 0.52 → 0.54. Hogvester: ~Yak 0.51 → 0.61, ~Tankard 0.46 → 0.52. Yak~Tankard 0.31 → 0.40.
- The folk pairs lose sil but gain read:
  - Drudge~Conscript: sil 0.33 → 0.31, read 0.70 → 0.76.
  - Drudge~Sabotusk: sil 0.38 → 0.32, read 0.58 → 0.68.
  - Conscript~Sabotusk: sil 0.40 → 0.33, read 0.72 → 0.68.
- Every pair is above the bar, and art.test flags 0.
- palette-split (Gnash against the Empire, the Company and the Rime; all four scenes): every overlap is within 2 points of main, since no colour changed. The largest move is against the Empire, winter-night, 70 → 72% shared.
