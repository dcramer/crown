# Round 13: painted three-quarter views for the rest (Gnash, Council, Rimeswarm)

SE and NE are painted (SW and NW mirror them). The S, E and N rows, defs, rules, movement and the tops (stature) are unchanged.

**Ranked by screen time** (mean alive, 120 games, `r13/screen-time.md`; AI builds from `tools/balance.mjs --games 6`). **P** means painted here; **—** means not painted:
Conscript 12.6 **P** · Overlorn 6.0 **P** · Lurcher 2.2 **P** · Brineling 1.9 **P** · Mangoose 1.5 **P** · Cold Maw 1.4 (the first paint was ruled out; an SE try to the owner's spec is in `plates/rime-siege*.png`, NE is main's) · Rime Hand 1.0 — (owner: leave alone) · Ashlar 0.9 **P** · Gnash Hand 0.7 **P** (SE re-drawn after the owner's ruling: the full stole and mask ring) · Ruk 0.6 **P** · Fat Golem 0.5 **P** · Glacialisk 0.3 — (not reached) · Colossus 0.1 **P** · Parishield 0.1 **P** · Borrowed 0.1 **P**.
Never fielded, so left: the Gnash flyer and scout; the Council flyer, scout and Beadle; the Mutelisk. The Parcival, Hild and the Gnash sapper already turned on main.

**Owner rules:**
- Council: the plate is a narrower rectangle on the flank; the sea-green slot is on the SE face; the Parishield's ring breaks the outline; the wrought stay headless (the Ashlar's back is a wide frame, not a cap).
- Rimeswarm: the Overlorn's rim stays the team line all round; team colour on the Lurcher and Brineling is the dorsal stripe only; the three-quarter view is never taller than the profile.

The Gnash fall drawn from parts was not done: their deaths still come from walk[0].

**Files:**
- `plates/<people>-<key>.png`: one per painted unit. Idle in S, SE, E, NE and N; main above, branch below; 4× left, 1× right.
- `march-{day,night}-{3x,1x}.png`: a mixed army of the touched units walking SE (top row), then NE (bottom row); main left, branch right.
- `rolecheck.md`: main → branch. Flagged: 0 → 0. No pair newly falls under 0.30. The lowest pairs are horn cavalry~oldtusk 0.306 (unchanged) and rime melee~sapper 0.337 → 0.330. The largest drop is rime worker~cavalry 0.397 → 0.333.

**Gates:**
- teamcheck, with or without `--cb`: one sprite flagged, the crown mineworks. Main flags the same one; this branch doesn't touch it.
- Startup, cold/warm in ms (`perf-scene --startup`, preview builds, both orders, load 31–40). Main: 2287/2097, then 1491/1391. Branch: 1751/1587, then 1666/1501. Both sides are well under 3 s.
