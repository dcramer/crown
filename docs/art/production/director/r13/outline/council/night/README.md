# The Council at night (r13, the measured ruling), for the owner

DISTINCTNESS "At night" as measured on main 8deb8351. Lights, values and team colour only: every frame's silhouette matches 267b441b's, stature is unchanged, no rules or defs touched.

- `night-4x.png`: every unit at night at 4×, idle and attack, S SE E; rows main, 537bc2e9 (the last pass), the fix. Graded by the screen grade after the unit shader's night pass, emulated in JS.
- `value-check.png`: the fix at night, idle, its 1× numbers under each figure: the slot, the largest contiguous patch of stone, team, verdigris and dark metal, the stone and team shares, and the plate (the largest team patch, w×h).
- `caster-ring.png`, `worker-gnash.png`, `colour-row-4x(-night).png` (`tools/audit/colour-row.mjs`, main above) re-shot.

**The plate.** It is square (w ≤ 1.5h), no wider than half the face it sits on, below the slot with stone above and on both sides, at 8–12.5% in every facing; no rivets. To fit a square plate on a shallow face, the slot moves up under the lid on the Mason, Lobber, Mangoose and Parcival head-on (in profile it stays where its brow is part of the outline). Sizes at 1× (S / SE / E): Mason 7×8 / 5×8 / 6×8, Lobber 9×6 / 8×6 / 9×6, Mangoose 7×5 / 8×8 / 9×6, Parcival 9×6 / 10×7 / 9×7, Parishield 9×7 on its hem. Where the chest carries the works, the plate is on each pauldron: the Golem's 7×7 (and its small chest plates), Ashlar's 6×6, with her mantle and an 8×6 on her back; her throne is now verdigris. The Ingeneer's tool-block plate is 4×4 (5×4 in profile, where his arm hides the badge). The Beadle's skirt is verdigris with 3×3 and 4×3 plates.

**Stone.** The Parishield's middle hem plate is stone (E 17%). The line wrought are 16–34% stone in every facing. A block's two shadowed foot rows are verdigris, and the Parcival's and Mangoose's lid lips are back, broken over the plate, to hold the Gnash and Empire split.

**Torcher:** a 4×2 slot (3×2 on the diagonals) on its firebox front, `LEY[3]` with a `LEY[4]` core, the fire slit a row under it and dimmer at rest.

**The patch rule** holds on every line block (Mason S closest: stone 57, plate 56). Figure-wide it fails only off the block or where there is no stone front: the Parishield's hem plate is bigger than any one stone patch in SE and E (46/34 against 63/56), and so are Ashlar's shoulder plates in SE and E (25/13 against 36). The Colossus's verdigris hull and the Kite carry no stone front. Bigger verdigris patches are legs, the Parcival's cannon, the Parishield's ring and the Golem's cistern (174 stone against 123).

**teamcheck:** the Council's floor is 8%, a named exemption in `tools/audit/teamcheck.mjs` (EXEMPT, DISTINCTNESS 8deb8351).

**Gates:** see the commit message.
