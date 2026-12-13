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

The stages are drawn when a building kind's sheet is first built, the moment its first site goes down. That costs
about 9 ms more per kind and side: 25–100 ms before, about a quarter more now. It was measured by building eight
kinds' models in the page, alternating builds twice:

| | Main | This build |
|---|---|---|
| Run 1 | 308 ms | 389 ms |
| Run 2 | 302 ms | 371 ms |

Nothing changes per frame: the sheet keeps its size and its draws.
