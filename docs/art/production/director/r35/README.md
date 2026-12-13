# r35: from the player's seat, continued (2026-12-13)

r34's seat pass left three findings, in this order: building sites and scaffolds at 1×; tall sprites cut off at the
shroud's edge; the minimap's explored ground too close to unexplored.

**Main is always on the left** in an A/B plate.

## 1. Sites and half-built stages at the towns' grain

Every people's finished buildings are drawn at 4×, but their sites and half-built stages were not.

### What was wrong

- **The stages were 1× art.** Our 1× art was quadrupled into 6 px blocks at the opening zoom, beside units and
  buildings drawn at 1.5 px.
- **The audit.** Every gen building with a site, for all six peoples, was checked in the browser.
  - The Empire's, the Gnash's and the Company's half-built stages were 1× scaffolds over a 1× copy of the building.
  - The Night Elms' half-grown and the Rimeswarm's half-raised stages were cut from their 1× art.
  - Every site was 1×: the pegged plots, the seed mound and the egg mass.
- **The Wellwrought were already fine.** They rise out of their own 4× art under the Council's plan.

### What changed

A sheet whose finished look is drawn at 4× now draws its site and half-built stage at that grain
(`mwBuildings.ts fineStage`).

- **The half-built stage is cut from the 4× finished look itself.**
  - The cut is measured by the look's own height: it keeps the lower 42%, the share our 1× cut keeps.
  - The cut's top course is ragged at the texel, and team trim is bared to timber along the cut.
  - The scaffold is drawn at the texel: poles about 5 texels wide with a lit face, a shaded face and knots; ledgers,
    a brace, planked decks and a ladder.
  - The Gnash and the Company lash their scaffolds with hide and set a horned skull on top.
- **The Night Elms' and the Rimeswarm's half-grown stages** are cut the same way from their 4× look:
  - the Night Elms' climb with shoots two texels wide;
  - the Rimeswarm's have a sinew lip and tapered ice shards.
- **The sites are drawn at the texel too** (`construction.ts siteSprite`, `wild.ts seedMound`, `rime.ts rimeSite`,
  each taking a density). At 1× they draw as before.
  - The pegged plot: string, pegs, two courses of stone with each stone its own tone, stock and a pennant.
  - The seed mound: lit turned earth, a seedling and a ring of stones.
  - The egg mass: on its crust.

### Plates

Each people's sites and half-built stages, staged by the hall at the opening zoom, map revealed.

| | |
|---|---|
| The Empire: a barracks site, a barracks and a farm half-built (top); the tower and smith (bottom) have no 4× art at all yet, so they stay as they were | ![](stages-crown.jpg) |
| The Empire's site and barracks, full size | ![](stages-crown-close.png) |
| The Gnash | ![](stages-horn.jpg) |
| The Night Elms | ![](stages-wild.jpg) |
| The Rimeswarm (on the Vale) | ![](stages-rime.jpg) |
| The Company | ![](stages-coin.jpg) |

### Still at 1× (not stages)

- **The Gnash Yurt draws its own stages** (unfolding off its Yak) at 1×. It is kept as drawn, a candidate for its
  owner.
- **Buildings with no 4× art at all**, finished or not: the Empire's tower and smith, the Rimeswarm's and the
  Wellwrought's farms.

### Cost

A building's sheet holds all of its stages. It is built once per kind and side, when the first model of that kind is
made (`sprites.ts buildingSheet`, cached). That costs about 9 ms more per kind and side: 25–100 ms before, about a
quarter more now. It was measured by building eight kinds' models in the page, alternating builds twice:

| | Main | This build |
|---|---|---|
| Run 1 | 308 ms | 389 ms |
| Run 2 | 302 ms | 371 ms |

Nothing changes per frame: the sheet keeps its size and its draws.

**When it's paid.** The sheet is built lazily, but two of the moments fall where a player waits.

1. **Before the first frame.** Each side's starting buildings (the hall, and a mineworks or refinery where a people
   starts with one) are made when the world is built, the title's backdrop battle and every skirmish alike. Their
   sheets carry the new stages too, though a starting building never shows them.
   - Measured fresh in the page for each people's starting set, alternating builds twice (load 42–56):
     **37 ms a side before, 51 ms now, about +14 ms a side.** So a 1v1 adds about 28 ms to building the world, and
     eight sides about 110 ms. The two peoples whose world is built is chosen at random on the title.
   - `perf-scene --startup`, production builds of 373d96b1^ and main (297ee492) alternated, 4 runs each, load 33–44:

     | | Before r35 1 | Main |
     |---|---|---|
     | Cold, title usable | 5133 ms mean (4983–5334) | 5414 ms mean (5223–5846) |
     | Warm, title usable | 4782 ms mean (4522–4936) | 4822 ms mean (4627–4975) |
     | Building the battle (cold) | 2583–2683 ms | 2643–3041 ms |

     The difference is within this load's spread: one cold run at 5846 ms carries most of the mean. The direct
     timing above is the figure to trust.
2. **On placing a site.** The placement ghost makes the model (`ui/Input.ts`), so the first time a side picks a
   kind from the build card, that kind's sheet is built then: a one-frame hitch, about 9–15 ms longer than before,
   once per kind.

A cheaper start would build the site and half-built stages only when a building first shows one. That is a
restructure of the sheet, which keeps all stages in one texture. It isn't done: about 14 ms a side didn't seem to
warrant it.

## 2. Trees and buildings whole at the shroud's edge

### What was wrong

The fog overlay lies flat on the ground and darkens each pixel by the ground under it on screen. A tree or a tower
stands up the screen from its foot. So a crown or a roof rising over unexplored ground behind it was cut off along the
shroud's line, and one rising over remembered ground was veiled down its middle.

r34 said each sprite already veiled itself at its foot. That was wrong: the per-material fog patch is switched off
(`uFowOn` 0), and the overlay did all of it.

### What changed

It is view only (`render/FogView.ts FOW_FOOT`).

- **Trees and building bodies veil themselves by their foot.** Each reads the fog once, at its foot (a vertex texture
  read), at the overlay's own steps:
  - a foot never seen is not drawn, so the shroud's edge stays a line on the ground;
  - a remembered foot is veiled with half the overlay's colour, and with its alpha as the overlay's blend left it, so
    the night grade reads it the same;
  - a foot in sight is drawn as it is.
- **The overlay leaves their pixels alone.** They set a stencil bit (`FOG_MASK`), and the overlay skips those pixels.
  - The woods' x-ray mark keeps its own bit.
  - A building's lamps take its veil.
- **Each sprite takes one state, at the units' grain,** rather than being cut across by the edge.

### Plates

From the player's seat: the same played game as r34, main on the left.

| | |
|---|---|
| Night, the wood at the shroud's edge: on main the crowns are cut to stubs; here they stand whole, veiled | ![](shroud-night.png) |
| The same frame whole | ![](shroud-night-front.jpg) |
| The same at 3× | ![](shroud-night-s3.png) |
| By day, remembered woods at the veil's edge: each tree takes its foot's veil | ![](shroud-day-veil.png) |
| The same frame whole | ![](shroud-day-front.jpg) |

### Perf

`tools/perf-scene.mjs --scale 6 --uncapped`, production builds alternated, load 30–32.

| | fps, main | fps, this | GPU, main | GPU, this | Draws, main | Draws, this |
|---|---|---|---|---|---|---|
| Day, 2 runs each | 79.0, 63.5 | 70.3, 69.5 | 1.64, 1.63 ms | 1.63, 1.64 ms | 52, 51 | 54, 49 |
| Night, 2 runs each | 80.0, 79.6 | 78.6, 65.8 | 1.77, 1.76 ms | 1.77, 1.79 ms | 51, 47 | 50, 51 |
| In a wood (`--wood`), 3 runs each | 21.5, 19.6, 19.9 | 22.0, 19.0, 20.1 | 2.04, 2.10, 2.06 ms | 2.11, 2.13, 2.12 ms | 61, 52, 51 | 54, 55, 58 |

- **GPU and draws.** Even by day and at night. In a wood, the woods' extra read is about 0.05 ms of GPU.
- **fps.** It swings both ways with the load. The scene in the wood is bound by the sim, at about 20 fps under this
  load.
- **No CPU work was added.**
- **A caveat on the scene.** perf-scene reveals the map, but the fog read, the veil and the stencil test cost the same
  whatever the fog holds.

## 3. The minimap: what was seen reads apart from what wasn't

### What was wrong

Measured on the minimap's own pixels (luma, the Vale, 13:00):

| | Open ground | Woods |
|---|---|---|
| In sight | 67 | 67 (units on it) |
| Remembered | 66 | 37 |
| Unexplored | 59 | 33 |

- **Unexplored ground** was the ground dimmed by an eighth (`UNKNOWN` 0.66 over a floor of 14), with little grey in
  it.
- **Remembered ground** was a quarter of that step (alpha 64).
- The woods' own dark and light is a far bigger step than either, so a scouted road didn't show at all.

### What changed

The change is in `ui/HUD.ts`, three constants and one more. It draws nothing new and costs nothing.

- **Unexplored ground is grey and flattened:** `UNKNOWN` 0.3, `FOG_GREY` 0.7, over a higher floor of 20. The map's
  shape (the river, the woods, the roads) still reads in grey at the opening, as 4beb3d8d wanted.
- **What was seen reads in its own colours.**
- **Remembered ground is veiled halfway** (`REMEMBERED` 128), as the field veils it.

Now, the same moment:

| | Open ground | Woods |
|---|---|---|
| In sight | 67 | 67 |
| Remembered | 56 | 35 |
| Unexplored | 42 | 30 |

### Plates

The minimap on the live loop, main on the left. The rows, top to bottom:
1. The Vale at 0:30.
2. The Vale at 13:00.
3. The Vale at 18:20, night.
4. The Winterfold at 0:30.
5. The Winterfold at 6:40.

![](minimap.png)

The Vale's river at the opening is fainter than on main, but it still reads.
