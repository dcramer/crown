# Round 13: remembered ground without the speckle

The pass's "night ground blotches" (r13/pass/night-ground-same-spot-4x.jpg) were the fog's veil, not the night grade.
Remembered ground stores 0.5 in the fog texture, which is the foot of the overlay's half-veil band (0.50–0.74). The
edge wobble (±0.135) then cut clear clumps through every remembered field, in every game: pale green by day, and pale blue
at night, where the clear ground goes moonlit against the brown veil. The wobble now fades out on memory's plateau
(`smoothstep(0.03, 0.1, abs(f - 0.5))`), so remembered ground is one even veil while the edges, which cross 0.18 and 0.62,
stay ragged.

- `remembered-4x.jpg`, `remembered-1x.jpg`: main left, branch right; the Vale by day and at night, then the Winterfold.
  The map is explored and the view sits out of sight, a fifth of the way to the foe.
- `sight-edge-2x.jpg`: the edge round the hall keeps its dithered clumps.

Perf, the night 600-unit fight on production builds, both orders: main 57.0 / 57.8 fps, branch 57.5 / 58.2; GPU
1.02 → 1.03 ms; draws unchanged.
