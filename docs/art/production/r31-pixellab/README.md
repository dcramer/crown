# r31's two generated-art items: team cloth and the village

The art director's r31 (docs/art/production/director/r31/) routed two items to the PixelLab session: item 2, the
Council's and the Gnash's team cloth, and item 4, the village. Both land here. The cloth cost no generations and the
village cost 46, from the subscription; the credit wasn't touched.

## Item 2: team cloth, shaded as hung cloth

PixelLab painted the generated buildings' banners and hides as one flat magenta, so `spec.py` keyed them all to
TEAM_KEY's lightest step. In game they were salmon (or pale-blue) slabs beside stone shaded throughout. The raw takes
carry no shading to recover: the Council's hall has 1,187 of its 1,433 magenta texels on a single colour.

`tools/gen-art/cloth.py` now shades each team field as hung cloth:
- The take's specks inside a field join it: pale pink and white highlights too grey to key, and half-clear holes.
- Each field is lit on its left third and shadowed on its right.
- A wide field gets two folds that fan out toward the hem.
- Its top is lit, and its right edge and hem are dark.
- Creases the take drew itself stay darker.

`spec.py` runs it on every building of a people whose spec has `"cloth": {}`: the Council, the Gnash and the Night
Elms (whose ribbon ends and wraps were flat too). Before the change, the three peoples' buildings rebuilt
byte-identical from spec.py, so nothing else moved.

Share of building team texels on the lightest step:

| People | Before | After |
|---|---|---|
| Council | 78% | 26% |
| Gnash | 55% | 19% |
| Night Elms | 39% | 13% |
| Empire (unchanged) | 29% | 29% |

The plates:
- `cloth-4x.png`: the Council's hall and tower, the Gnash's yurt and the Night Elms' seat, before (top) and after.
- `cloth-game-*-3x.png`: the mid-game base plate (`tools/audit/base-plate.mjs`, the Vale, day, blue seat), main
  (left) and after.

`teamcheck.mjs` reads the same on both. It bakes our own sprites, not the generated sheets, and the team share
doesn't change.

## Item 4: the village, at the towns' grain

The village was an edit of its 2× sheet enlarged to 4×. The edit kept the 2×2 grain, so the thatch was in 3 px clumps
and the cottages sat in a thatch mound. Now:
- **`village-0`** is drawn again from text by `create_image_pro`, with the Empire's 4× Barracks as its style image
  (outline, detail and shading, not its palette), at 200×244 on the old canvas's bottom row.
- **Ground:** `sites4x.py` `ground` clears the take's own grass island and its dark rim, so it stands on the map's
  ground (snow included). The yard between the cottages stays.
- **Flag:** shaded by `cloth`.
- **`village-1`**, the market, is inpainted again over the new base: stalls with a team awning in the yard beside
  the front cottage.

The canvas, its size and `meta.json` are unchanged, so stature.ts and the footprint stand as they were. The art is
squatter than the old (its top is about 60 texels lower), and the empty canvas above it holds nothing.

Plates:
- `village-sheets-3x.png`: the old village and market (left), the new (right).
- `village-game-3x.png`, `village-game-6x.png`: a real game, the village nearest the middle. From the left: the Vale
  main, the Vale new, the Winterfold main, the Winterfold new.

### Spend (46 generations)

| Call | Generations | Result |
|---|---|---|
| `create_image_pro` with the old take as a reference, seeds 7 and 8 | 20 | Copied its clumps; dropped |
| `create_image_pro` from text, seeds 7 and 8 | 20 | Seed 7 kept; seed 8 hollowed the flag |
| `inpaint_image_pro_flash`, the market, seed 11 | 6 | Kept |

Every call is recorded in `tools/gen-art/neutral/sites4x.json`.

## Cost to run

The textures are the same size and the same in number, and each building and village is still one sprite. In the
perf scene (600 units at night on the Vale, `--uncapped --runs 3`, the builds alternated, load 40 to 54), main (bf177700)
ran 64.5 fps mean with GPU 1.73–1.74 ms and up to 54–57 draws. This (44019c8b) ran 64.0 fps with GPU 1.71–1.76 ms and
up to 55–60 draws. That is the same within the noise.
