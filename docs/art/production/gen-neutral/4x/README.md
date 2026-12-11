# The world's sites and map features at 4×

Every world site and map feature, redrawn at 4× so a texel is a unit's texel, as the peoples' buildings are. The
coordinator asked for it on 2026-12-10, after the user's "gold mine and some other things still look really low res".

- **The world sites (14 looks):** the Gold Vein (rich, thin, worked out), Village, Monster Lair, Rockfall, Ley Stones,
  Watching Stone, Relic, Strongbox, Bridge post, Pumphouse, Old Watchfire and Mending House. Each was at 2×. Its 2×
  sheet is cropped, enlarged to 4× and redrawn by one `edit_image_pro_flash` call on seed 7, then put back at its place
  on our canvas at 4×. Its footprint, anchor, emitters (the watchfire's flame) and team cloth all stay where they were.
- **The map features (13 looks):** the Derrick, Infirmary, Spring, Pool, Wallow, Fold Door, Hireling Post, Muster
  Stones, Altar, Relic Shrine, both wrecks and the Black Seep. These were our hand art at 1×, so each input is our
  sprite enlarged four times, redrawn the same way.
- **States (14 more sheets), drawn rather than laid over:**
  - Each is the plain look inpainted (`inpaint_image_pro_flash`) only where our own state differs, so the rest stays
    texel for texel: the Bright Seam on a rich and a thin vein, the Rockfall cracked and near broken (the second
    on the first), a held Watching Stone, a market Village, the Restless and Hungry Dens, a Shrine holding its relic
    and a held Shrine, and both wrecks picked over.
  - The Shrine both holding its relic and held costs no call: the held pennant is laid on the relic shrine
    (`over` in sites4x.json).
  - On main these states were our 1× change laid over the gen look, so a Bright Seam showed as 4×4 blocks on the
    finer art.
- **The engine** (`src/pixel/genArt.ts`, `sprites.ts`, `lighting.ts`): a site reads its density from its meta, and it
  takes a state's own sheet where one is drawn (`genSiteDrawn`; a held stone or shrine is one look whoever holds
  it). Where none is drawn, `genWork` and the night glow lay ours over at the sheet's own density, 2 or 4.
- **The record:** `tools/gen-art/neutral/sites4x.py` builds the sheets from `raw4/`, and `sites4x.json` records every
  call. `roster.mjs` exports the states and the features from our kit (`PEOPLE=neutral node tools/gen-art/export.mjs`).
- **Cost:** 271 generations (world sites 166, features and their states 105). One free fix: the Muster Stones'
  pennant came back hollow, so its rows were filled in team paint.

## Plates

| Plate | What |
|---|---|
| `town{a,b,c}-{day,night}-s4.png`, `-day-s3.png` | plates.mjs `--people neutral --only town`, main left: the veins with a Seam, thin and worked out, villages unheld and held, the lair; the ruins, ley stones, stones, strongbox, relic; the Rockfall in its three states |
| `sites-s4.png` | Every world site spawned beside the Empire's seat at scale 4, main left |
| `features-s4.png` | Every map feature spawned there, main left (main's Shrine holds its relic; the 4× one stands empty) |
| `states.png`, `feature-states.png` | Every state of every site and feature as the game builds its sheet (`buildingModel`): our site and frame stages, then the look; holders in blue (side 0) and yellow (side 2) |
| `vein-snow.png`, `vein-rime.png` | The home Gold Vein on the Winterfold's snow and the Rimeswarm's rime at scale 4, main left: the 4× rock is a step paler but keeps its edge on both (the coordinator's check), so no `deepen` |

**Approved** by the coordinator, 2026-12-10, with the Company's 12 and the Castle and Bombard Tower.
