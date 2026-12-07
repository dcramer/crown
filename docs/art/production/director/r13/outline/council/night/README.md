# The Council at night (r13, after council1), for the owner

DISTINCTNESS "At night" (main 37ad07af). Lights, values and team colour only: every frame's silhouette matches 267b441b's, stature is unchanged, no rules or defs touched.

- `night-4x.png`: every unit at night at 4×, idle and attack (the cast), S SE E; rows main, 267b441b, the fix. Graded by the screen grade after the unit shader's night pass (ley glow, lift, team rim), emulated in JS.
- `value-check.png`: the fix at night at 4×, idle, with its numbers under each figure.
- `caster-ring.png`: the Parishield in flat black, by day and at night, idle and cast; main, 267b441b, the fix. `worker-gnash.png`: the Ingeneer beside the Gnash Drudge, by day and at night, the cap's colour printed.
- `colour-row-4x.png`, `colour-row-4x-night.png`: `tools/audit/colour-row.mjs`, main above. Its night has the screen grade only, so the slots don't glow there.

**The slot is the one light.** `slot()` is a lit cut, at least 5×2: `LEY[3]` with a `LEY[4]` middle third, ebbing at rest. Every other ley on a rig is now `LEY[0]` or `LEY[1]`, which the night glow doesn't catch. Gone: the foot duct, and the Parcival's and Mangoose's flank seams. Dimmed: the grille slat, the Golem's gauge and sill, Ashlar's finials, mitre gem and build lens, the Colossus's grate, port and pylons, and the Torcher's keel. The Parcival's muzzle is dark at rest. Profile slots are 5–6 wide at the leading end (3 rows on the Parcival and Parishield); Ashlar's core is her slot, 10×3; shots are unchanged.

**Parishield:** the ring is verdigris metal, with no nodes or lit rim; its cast is a dim `LEY[0]` shell. The heart is gone: the bell's front is stone with an 8×3 slot. The top hem plate is stone, the lower two verdigris. The mast plate is now a verdigris collar of the same shape.

**Team is one square plate**, enamel to its edge with bronze rivets, at about an eighth of the unit. Gone: the enamelled lid lips, pauldrons, Mangoose lid, flank panels and thighs, the Parcival's thighs and the Lobber's mortar ring. Ashlar keeps her pauldron plates and mantle and has a plate on her throne; the Golem has one on each shoulder. To hold the Gnash and Empire split, the pauldron faces, the shins and the Parcival's and Mangoose's lid lips are verdigris.

**Ingeneer:** a verdigris cap (hue 165–167°, HSV saturation 0.21–0.29), dark goggles, and a 4×4 team badge on his apron. His tool block has a 6×4 plate and a `LEY[0]` seam. His lens is `LEY[3]` with a `LEY[4]` heart.

**Value check** (idle, at 1×):
- The slot's mean graded luminance at night is 0.73–0.76, against no other light on any rig, except the Colossus (0.72, 1–4 rim px) and the Beadle's cracks (0.74, untouched). The bake's lit top edge reaches 0.77; the `LEY[4]` core 0.78.
- Lit share at night is 1.2–4.3%. Under 2%: the Mason E (0: its maul arm covers the slot, as on main), the Parishield E (0.7%: its arm), the Ingeneer S (1.2%) and the Golem SE and E.
- Stone is 10–33% of each unit; team is 7–15% per facing.

**Gates:**
- `npm run typecheck`; `npm test` 246/246, `art.test` included. The draw path is unchanged, so perf was not run.
- teamcheck and `--cb`: 0 flagged. Share: Ingeneer 11.5, Mason 10.1, Lobber 10.3, Mangoose 10.0, Parcival 10.1, Parishield 10.4, Ashlar 10.0.
- rolecheck: silhouette distances identical to 267b441b; 0 flagged; least 0.41 (main 0.40).
- palette-split, the Council in theirs / theirs in the Council's / both, 267b441b → fix: Gnash vale-day 47/64/43→43/64/43, vale-night 58/67/46→54/62/42, meld 55/67/44→52/61/39, winter-night 46/54/39→43/53/37; Empire 47/77/43→45/77/43, 58/78/49→54/73/48, 54/76/49→51/71/45, 45/73/45→42/71/43.
