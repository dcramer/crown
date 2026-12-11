# Cliff pieces at 4×

These pieces are drawn for the maps session's spec (`docs/art/production/ground-4x/README.md`, "Cliffs: a spec for
generation"), to be placed along the cliff tiles by `render/GroundSprites.ts`. Nothing draws them yet. They sit in
`public/gen/cliffs/{stone,winter}/`, each set with a `meta.json` that gives every piece's `w`, `h` and `top` (its first
opaque row).

## The pieces (19 a set)

| Piece | Size | Count | From |
|---|---|---|---|
| `south-0..3` | 96×128 | 4 | Windows of our painted face, 24×32 at 1×, the lip 4 px down (y 16 at 4×) |
| `outer-e`, `outer-w` | 128×128 | 1 each | Winter: the Winterfold's own corner. Stone: a face meeting a flank that climbs north (the Vale's corner is mostly grass) |
| `inner-e`, `inner-w` | 128×128 | 1 each | A face joined to a flank |
| `flank-e-0..1`, `flank-w-0..1` | 64×128 | 2 each | Our east-facing flank; the west-facing ones are it mirrored, its greys lifted 18% so they start lit |
| `rim-0..2`, `rim-corner-e`, `rim-corner-w` | 96×48, 96×64 | 3, 1 each | The lip strip turned over: rock edge on top, the plateau below |
| `end-e`, `end-w` | 64×128 | 1 each | A face's end columns, tapered so it dies out into the plain |

The spec asks for two outer corners each way. This pass drew one.

## How

- **The cut:** `tools/gen-art/cliffs/pieces.py` cuts each piece from our cliff at 1× (`src/`). It keeps the rock and two
  rows of lip and clears the rest, and the ends are left ragged. Pieces go two or three to a call, enlarged 4×
  (`in/`).
- **The call:** one `edit_image_pro_flash` on seed 7, without palette correction (`raw4/`; every call is in
  `cliffs4x.json`).
- **The install:** `cliffs4x.py` snaps each output to its input's colours, so a theme tones it as it tones ours. It drops
  a tree trunk the cut took from the Vale's lip, then cuts the pieces out by `layout.json`.
- **The prompt:**
  - Stone: big stacked grey slabs, dark cracks and a thin grassy lip, lit from the south-west, with rock turned west lit.
  - Winter: the same, darker, with snow on the lip only. Snow on every ledge read speckled and too light in the pilot.
- **Cost:** 132 generations: the pilot 18, the run 102, the two stone outer corners redrawn 12.

## How they read (mocked, not placed)

- **`run-*-6x.png`:** our cliff (top) and the south faces laid along it at the opening zoom, overlapping by a third
  (bottom). The overlaps jumble the slabs, and it reads busier than our painted wall.
- **`abut-*-6x.png`:** the same pieces nearly abutting (a 22 px step at 1×) over the painted cliff, which the painter
  keeps drawing underneath.
  - Stone reads as crisper stonework. The pieces ride a few px high, so the lip doubles in places.
  - Winter is still busier than ours.
- **Placement decides it.** The pieces should abut or barely overlap, not overlap by a third. Anchor each on the
  painted lip (`top` in the meta), and keep a winter face's variants apart: `south-2` and `south-3` share an X-shaped
  crack that shows when repeated.
- **`pieces-*.png`:** every piece of each set.
