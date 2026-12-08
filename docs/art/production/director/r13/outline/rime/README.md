# Rimeswarm outline pass (r13, `rime`)

DISTINCTNESS.md "The Rimeswarm", the outline pass: pose and size only, the Rime palette, no stats, rules or movement. Branch `r13-rime-outline`; px are art pixels at 1×, idle, main → branch.

- **Cold Maw:** a jaw that crawls. The domed brow is gone: a long level lower jaw, the upper jaw thrown up and out from a hinge at the back with sky between the two, fangs in the gape and the violet throat at the hinge. The body is a low hump behind. Head-on it is a flat plate lifted off a wide lower jaw, with sky at each corner of the mouth (40w × 22h, main 34w × 22h). The throw snaps the jaw shut, then wide.
- **Hydrolisk:** the hood is spread wider than the body: 19–21 px over a 4.6 px neck (main 15 over 6). In profile it fans back over the neck. The team colour is a band of webbing round a dark chitin throat, parted by struts (a whole team fan made a line of them a field of the side's colour).
- **Defroster:** it hovers with 3 clear rows of ground under the hem, and its halo sits 2 rows higher. At 28 px it is the tallest swarm unit on the ground (main 22, under the Glacialisk's 31–33). The cast bows toward the hover line, not the ground.
- **Glacialisk:** the shoulders are one broad plated mass high over a head hung low. The tusks reach forward and up past the forelegs, and the back spines lie flat. It stands 26–27 px (main 31–33).
- **Drain:** a frosted ore lump rides on its back, bone-grey, its crest over the dome and head (a sheet of ice ore sat on the teal side's paint). The two sickles are spaced apart in profile. Head-on, only the lump's crest shows between the hooks.
- **Rimeling:** the spines and claws are laid low and out, so head-on it is a low wedge (12 px, main 13), not a box.
- **Hild:** her shard-wings are lowered under the crown, and the five icicles are spaced 3 px apart. 39 px = 1.39× the Defroster.
- **Overlorn:** thinner tendrils with sky between them. In game it already floats (FLY_LIFT). The Lurcher and Brineling are unchanged.

**Plates** (main above, the branch below):
- `rime-black-<key>.png`: flat black at 1× and 4×, idle, two walk steps, wind-up and hit, facing S, SE and E (the Overlorn has no attack).
- `colour-row-4x*.png`: every unit idle by day and at night. The tool sits each unit on its lowest pixel, so the Defroster's gap doesn't show there.
- `ingame-lineup-*` and `ingame-fight-*`: every Rime unit against the Night Elms. `ingame-skirmish-*` is a seed-7 skirmish at 14 minutes, main beside the branch.

**Stature:** caster 2.875 → 3.625 (the Defroster's taller cell). Nothing else moved.

**Rolecheck** (sil, main → branch; bar 0.30, 0 flagged): melee~sapper 0.304 → 0.335, scout~wearer 0.346 → 0.380, siege~wearer 0.403 → 0.382, scout~hild 0.392 → 0.383, worker~cavalry 0.458 → 0.397; ranged~caster 0.346 → 0.499. **Across rime,wild** (crowd read, the five worst, main → branch): siege night 0.54 → 0.53, ranged night 0.55 → 0.58, caster day 0.56 → 0.58, cavalry night 0.56 → 0.58, ranged day 0.57 → 0.60.

**Gates:** typecheck; `npm test` 258/258 (art and stature included); `determinism:ban`; `tools/determinism.mjs` passes; teamcheck and `--cb` 0 flagged on the branch (teamcheck on main 04e05f87: 0). Palette-split, Rime against the Elms (rime in wild's cells), main → branch: vale-day 27–28 → 28, vale-night 17 → 16, vale-meld 28 → 27, winter-night 26 → 25. The draw path is unchanged.
