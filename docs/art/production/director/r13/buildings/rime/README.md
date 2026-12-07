# Rimeswarm buildings, r13: what each one makes (branch `r13-bld-rime`)

Spec: DISTINCTNESS.md, "Buildings: what each must show at 1×", the Rime table. In every sheet, main is above or left and the branch below or right.
- `flat-black-1x.png` (and `-3x`): every building in flat black, labelled by role.
- `sprites-1x.png`, `-3x`: the built frames in colour.
- `ingame-1x-{day,night}.png`, `ingame-3x-{day,night}`: every building spawned in a row on its own rime, real GPU.
- `base-{day,night}.png`: an AI base at 14 minutes (`land-shot.mjs`, rime vs horn, seed 7).

What changed (`src/pixel/hero/rime.ts`). Only the Maws keep a lit lilac mouth now:
- **Spawning Floe (barracks):** the ribs and the lit pool are gone. Three pale cocoons stand in a flat dark pool, and the side's frill runs along the rim. The corner horns made it a small Lairmaw in flat black, so `art.test` failed.
- **Hydrolisk Den (range):** a fan of seven long pale spines with red tips stands out of a low den mound. The side's membrane is webbed over their roots, as on the Hydrolisk's hood, and the den's hole is unlit.
- **Lurcher Den (stable):** a long low hump half sunk in thrown earth. Its spines are raked flat back past its tail, and its dark tunnel is at the front.
- **Maw Pit (siege):** the Cold Maw's jaw lies on its side in the pit, grey bone with an empty socket, gaping and unlit. The side's crest runs down its brow. Its magic emitter is gone.
- **Devolution Chamber (smith):** one lilac seam, on the tall pod only.
- **Shrunken Colony (tower):** a ringed stalk with a spiked eyeball head and a team collar, 26 px wide (the aviary is 42). Its top rises from 22 to 34, so its stature goes from 6.75 to 8.25.
- **Unchanged:** the Maws, Defroster Mound, Mute Spire and Frost Pit.

The hall's drawn height is 73 px and the barracks' is 42, a ratio of 1.74. Site and half-grown frames follow from the art (`halfRaised`).
