# The Company's cover shields: small, and only on the selection (2026-12-10)

The large grey shields over the Company of Zeroes' men (identity/coin/stage3/fight.png: about fifteen over one army)
are the **cover** mark (`MARK.cover`, pixel/companyMarks.ts; drawn by render/CompanyView.ts). A squad, or a lone
man, shows it while most of it stands in cover: a Shearman's lee, a wall, trees. It sits in the same slot as the
squad-state marks (the white flag of a retreat, pinned, suppressed) and the rank bars.

They were the loudest, flattest thing in the frame, for three reasons:

- **Twice too big.** The marks were drawn at the old art pixel (PPU, 8 to the world unit), and the men are now at
  twice that density (UPU). So a 7×7 shield stood as broad as the man under it.
- **Twice too high.** `headTop` read the unit sheets' rows at PPU too, so each mark rode a man's height above his
  hat. That's why they floated free of anyone.
- **On everyone.** In a fight most of the army stands in cover most of the time. A mark that's on nearly everyone
  tells nobody anything.

Now:

- The marks over the men (rank bars, cover, suppressed, pinned, the run home, the bought-back glint) are drawn at
  the men's own pixel. The field's things (stakes, petard, shell, drum) keep theirs.
- They sit just over the hat.
- **Cover shows only on a squad the player has selected**, where it's acted on: when choosing to hold or move.
  That's AoE2's and SC2's habit of showing state on the selection. Being shot at (suppressed, pinned) and the run
  home still show on every squad: they are rare, and they're the news.

## Plates

Main on the left, this on the right, the stage-3 Company fight (plates.mjs `--people coin --scale 6`). Nothing is
selected in `fight.png`; in the `-selected` plates, six men in cover are.

| | |
|---|---|
| Day, nothing selected | ![](fight.png) |
| Night, nothing selected | ![](fight-night.png) |
| Day, six men in cover selected | ![](fight-selected.png) |
| Night, six men in cover selected | ![](fight-night-selected.png) |

At 3×, main's shield against this one over a selected man: ![](zoom.png)

View-only: nothing here is read by the sim.
