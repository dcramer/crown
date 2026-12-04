# Gnash outline pass (r13)

The DISTINCTNESS outline table is drawn with today's palette, moving only shapes and poses (no defs, rules or movement). The Flame Tankard is not drawn yet; it waits on the director's branch.

- `horn-black-<role>.png`: each role in flat black, idle, walk, wind-up and hit, S/SE/E at 1x and 4x, with main above.
- `role-row.png`: the ten roles side by side at 4x (S over E, then SE).
- `beasts.png`: Tusk Rider, Hogtillery, Hogvester and Yak in S, SE and E.
- `ingame-day.png`, `ingame-night.png`: `recog-size --lineup horn,crown --strip --zooms 4`, main's build above the branch's.
  - The open-ground spot was clear of shroud and needed no fix.
  - `--before` fails in the tool (nothing found on the first shot), so each build was shot alone and the two were stacked.
  - `lineup-4x-*.png` show the branch beside the Empire.

**Measures** (drawn px at 1x, idle):

- Conscript: 18 tall (main 18; the Empire's melee 21, the Company's 20).
- Against the Conscript: Drudge 19 (1.06), Sabotusk 17 (0.94), Rocket Shoulder 17 with a 23-px tube.
- Against the Conscript, the tall ones: Blackened Hand 28 with the staff (1.55), Ruk 35 with the staff and about 25 without (1.4).
- Profiles: Hogtillery 55 × 19, so 2.9× as long as tall; Hogvester 50 × 19; Yak 42 × 41.
- Drudge sack against back width: 18 against 11 from behind (1.6×), 16 against 11 head-on.

**Rolecheck**: artcheck `roleDistance` sil, main → branch, bar 0.30.

- Hogtillery: ~Hogvester 0.27 → 0.41, ~Tusk Rider 0.32 → 0.45, ~Yak 0.35 → 0.44.
- Tusk Rider: ~Hogvester 0.28 → 0.40, ~Yak 0.46 → 0.41. Hogvester~Yak: 0.51 → 0.61.
- The folk pairs lose sil but gain read:
  - Drudge~Conscript: sil 0.33 → 0.31, read 0.70 → 0.76.
  - Drudge~Sabotusk: sil 0.38 → 0.32, read 0.58 → 0.68.
  - Conscript~Sabotusk: sil 0.40 → 0.33, read 0.72 → 0.68.
- Every pair is above the bar, and art.test flags 0.
- palette-split (Gnash against the Empire, the Company and the Rime; all four scenes): every overlap is within 2 points of main, since no colour changed. The largest move is against the Empire, winter-night, 70 → 72% shared.
