# Building art: the baseline (paused 2026-12-01)

Building art is paused while each people is redesigned as an homage to one RTS (the
faction-homages session). This page records where every building stood when it stopped, as the
baseline for that work.

## How it was judged

- **Captures.** Each people's whole base is built on real terrain by day and shot at the default
  3× zoom at 1080p: `node tools/audit/world.mjs <dir> --only crown,horn,wild,well,rime,coin,walls --crop`.
  This writes one crop per building and a walls scene with each people's run, corner and
  north-south leg.
- **Panel.** Two independent reviewers, cold each round, see the crops enlarged 2× and score every
  building 1–5 against the user's bar. 4 means it meets the bar with nits; 3 means clearly flawed.
- **Baseline sheets** (the crops at true size, labelled):
  - [`baseline-crown.png`](baseline-crown.png)
  - [`baseline-horn.png`](baseline-horn.png)
  - [`baseline-wild.png`](baseline-wild.png)
  - [`baseline-well.png`](baseline-well.png)
  - [`baseline-rime.png`](baseline-rime.png)
  - [`baseline-coin.png`](baseline-coin.png)
  - [`baseline-walls.png`](baseline-walls.png)
- **Worst ten.** The ten worst from the first ranking: [`worst10-before.png`](worst10-before.png)
  is how they started, [`worst10-now.png`](worst10-now.png) is where they are now.

## Where it got to

| Round | Reviewers | Worst | Under 4 | Mean |
|---|---|---|---|---|
| 0 (first ranking) | 1 | 1 | 26 at 2 or below | — |
| 4 | 1 | 2 | 16 | — |
| 6 | 2 | 3.0 | 42 of 87 | 3.81 |
| 7 | 2 | 2.75 | 40 of 87 | 3.81 |

**What the numbers say:**

- **The broken art is gone.** Nothing scores below 3 except the Drake Pens. Round 8 redrew it
  (below) after the scores were taken.
- **Progress stalled after round 6.** Each round fixed what it was aimed at, and the panel then
  marked down about as many other buildings at 3.5, so the mean held at 3.81.
- **Scores near 4 are noise.** Single scores at 3.5–4 vary between reviewers. Only buildings that
  both reviewers put under 4 round after round are reliably weak:
  - wild:workshop and crown:farm;
  - horn:stables, horn:keep and horn:farm;
  - wild:stables and wild:thicket;
  - the palisade;
  - the Wellwrought arcane, aviary, mill and tower;
  - the Rimebound arcane, aviary, hall and mill.

**What failed, again and again** (worth avoiding in the redraws):

- **Ground-coloured objects.** Moss and turf roofs come out the same green as grass. Animals come
  out the same value as their pen floor. Dark bodies on dark perches disappear. The screen grade
  turns dark greens nearly black.
- **Props instead of one building.** A few separate objects on the ground with no shared base:
  the Rot Garden, the Mason's Lodge's derrick, the Drake Pens' cage.
- **Accidental faces.** Two windows over a door, or two embrasures either side of a banner, read
  as a face.
- **Icon art.** Identical repeated shapes read as clip-art: berry bunches, stake tops, stone
  rings.
- **Tiers that are the same shape stacked.** The Rimebound hall, keep and castle; the Tusk Hold.

**Bake gotchas** (`src/pixel/mwBuildings.ts`, `weather.ts`, `lighting.ts`):

- `toCyan` turns any colour with r > 1.45·g (and r > 90) into team colour. Fire and amber need
  g ≥ r/1.45.
- On crown, horn and well art, weathering greys warm tones of saturation 0.28–0.7. It also turns
  any connected team-colour patch of 36 px or more into slate or tar.
- Glow comes only from the lighting classes (LAMP, PANE, MAGIC, HEARTH, WISP).

## Parked

Round 8 was stopped mid-edit. Its unfinished edits are on the branch `art/round8-parked`
(cf51c13). They are not reviewed and are not on main, but they typecheck. That branch holds:

- horn.ts: the Tusk Hold (one larger hall roof, a thicker tower) and the Boar Pens (the boar
  forward, no pale back wall);
- rime.ts: the Shard Cutter (a quarried block with a kerf and a framed saw);
- wild.ts: the Rot Garden (one root-grown hall with the treant joined to it), the Berry Bower
  (irregular dark berry clusters) and the Elk Paddock (a bigger elk in front of the fence).

The crown farm and palisade fix had not started. The Drake Pens (coin.ts) finished and is on main.

## Every building, last panel (round 7)

A and B are the two reviewers; an open issue marked "B:" or "A:" was raised by that reviewer
alone.

### Lionguard

| Building | A | B | Mean | Open issue |
|---|---|---|---|---|
| crown:arcane | 4 | 4 | 4.00 |  |
| crown:aviary | 4 | 4 | 4.00 |  |
| crown:barracks | 4 | 4 | 4.00 |  |
| crown:cannontower | 3.5 | 4 | 3.75 | twin embrasures either side of the banner over the door read as a face |
| crown:castle | 4.5 | 4.5 | 4.50 |  |
| crown:chapel | 4.5 | 4.5 | 4.50 |  |
| crown:farm | 3 | 3 | 3.00 | barley rows read as stacked planks; the cottage as a crate. Round 8 (furrow tufts, gabled cottage) was stopped before it started |
| crown:guardtower | 4 | 4 | 4.00 |  |
| crown:hall | 4.5 | 4 | 4.25 |  |
| crown:keep | 4.5 | 4.5 | 4.50 |  |
| crown:mill | 3.5 | 3.5 | 3.50 | bows on the rack read as shelves or rainbow arcs; generic shed |
| crown:smith | 4.5 | 4.5 | 4.50 |  |
| crown:stables | 4 | 4 | 4.00 |  |
| crown:tower | 4 | 4 | 4.00 |  |
| crown:wardstone | 4 | 4 | 4.00 |  |
| crown:workshop | 4 | 4 | 4.00 |  |

### Tuskborn

| Building | A | B | Mean | Open issue |
|---|---|---|---|---|
| horn:arcane | 4 | 4 | 4.00 |  |
| horn:aviary | 3.5 | 3.5 | 3.50 | drake body merges into the platform; the base is half rock pile, half scaffold |
| horn:barracks | 4 | 4 | 4.00 |  |
| horn:cannontower | 4 | 4 | 4.00 |  |
| horn:castle | 3.5 | 3.5 | 3.50 | side towers read as rubble with black voids and hat-like caps |
| horn:chapel | 4 | 4 | 4.00 |  |
| horn:farm | 3.5 | 3.5 | 3.50 | goat reads; the pen is a dark tangle of stakes and hut |
| horn:guardtower | 4 | 3.5 | 3.75 | B: a box under a crown of spikes, platform unclear |
| horn:hall | 4 | 4 | 4.00 |  |
| horn:keep | 3.5 | 3 | 3.25 | a timber box stacked on the lower roof; a thin stone tower pasted on (rework parked) |
| horn:mill | 4 | 4 | 4.00 |  |
| horn:smith | 4 | 4 | 4.00 |  |
| horn:stables | 3.5 | 3 | 3.25 | boar reads as rhino or hippo; a big pale back wall like a bedsheet (rework parked) |
| horn:tower | 4 | 4 | 4.00 |  |
| horn:workshop | 4 | 4 | 4.00 |  |

### Thornwild

| Building | A | B | Mean | Open issue |
|---|---|---|---|---|
| wild:arcane | 4 | 3.5 | 3.75 | B: stones crowd a small pool |
| wild:aviary | 4 | 3.5 | 3.75 | B: head a flat wedge; the stump dominates |
| wild:barracks | 4 | 4 | 4.00 |  |
| wild:castle | 4 | 3.5 | 3.75 | B: long bare trunk like a chimney; dull canopy |
| wild:chapel | 4 | 3.5 | 3.75 | B: stones in symmetric rows like organ pipes |
| wild:farm | 3 | 3.5 | 3.25 | berries became identical lilac clip-art bunches, the most saturated thing in the faction (rework parked) |
| wild:grove | 3.5 | 3.5 | 3.50 | ring of square grey blocks reads as tiles, not stones |
| wild:hall | 4 | 4 | 4.00 |  |
| wild:keep | 4 | 4 | 4.00 |  |
| wild:mill | 3.5 | 3.5 | 3.50 | generic plank shed; the bow rack reads as a fence |
| wild:smith | 4 | 4 | 4.00 |  |
| wild:stables | 3.5 | 3 | 3.25 | elk hidden behind the rails, antlers a scribble (rework parked) |
| wild:thicket | 3.5 | 3.5 | 3.50 | a dark lump at one tile; canes vanish |
| wild:tower | 4 | 3.5 | 3.75 | B: a post with a vine, like a pencil |
| wild:workshop | 3 | 3 | 3.00 | scored 3 for four rounds: a tiki-faced treant beside a separate log, three props with no shared ground (rework parked) |

### Wellwrought

| Building | A | B | Mean | Open issue |
|---|---|---|---|---|
| well:arcane | 3.5 | 3.5 | 3.50 | obelisk planted through the facade, splitting it |
| well:aviary | 3.5 | 3.5 | 3.50 | plain shaft with a slab on top; the kite a separate object |
| well:barracks | 4 | 4 | 4.00 |  |
| well:castle | 4.5 | 4 | 4.25 |  |
| well:conduit | 4 | 4 | 4.00 |  |
| well:hall | 4 | 4 | 4.00 |  |
| well:keep | 4 | 4 | 4.00 |  |
| well:mill | 3.5 | 3.5 | 3.50 | lodge too small beside the derrick; teal water in the door reads as flooding |
| well:smith | 4 | 4 | 4.00 |  |
| well:stables | 4 | 4 | 4.00 |  |
| well:tower | 3.5 | 3.5 | 3.50 | the aether stream from a slot reads as a leaking tower |
| well:workshop | 4 | 4 | 4.00 |  |

### Rimebound

| Building | A | B | Mean | Open issue |
|---|---|---|---|---|
| rime:arcane | 3.5 | 3.5 | 3.50 | stepped plinth under a crown of spikes; a throne prop, no chamber |
| rime:aviary | 3.5 | 3.5 | 3.50 | smooth grey spire like a traffic cone |
| rime:barracks | 4 | 3.5 | 3.75 | B: plasticky violet roof; small |
| rime:castle | 4 | 4 | 4.00 |  |
| rime:farm | 4 | 3.5 | 3.75 | B: small rubble pile, low contrast on snow |
| rime:hall | 3.5 | 3.5 | 3.50 | a low half-dome like an igloo; the keep and castle are the same shape stacked |
| rime:keep | 4 | 4 | 4.00 |  |
| rime:mill | 3.5 | 3 | 3.25 | a saw wheel over a shapeless ice blob: a kettle or sewing machine (rework parked) |
| rime:smith | 4 | 3 | 3.50 | B: tiny hut, loose anvil, empty pad |
| rime:stables | 4 | 3.5 | 3.75 | B: an ordinary grey horse, nothing undead |
| rime:tower | 3.5 | 4 | 3.75 | A: a thin needle with no platform |
| rime:workshop | 4 | 4 | 4.00 |  |

### Free Companies

| Building | A | B | Mean | Open issue |
|---|---|---|---|---|
| coin:arcane | 4 | 4 | 4.00 |  |
| coin:aviary | 2.5 | 3 | 2.75 | was a floating cage (2.5, 3); redrawn in round 8 as a stockade on the ground with the drake on its rail; not yet re-scored |
| coin:barracks | 4 | 4 | 4.00 |  |
| coin:castle | 4 | 4 | 4.00 |  |
| coin:farm | 4 | 4 | 4.00 |  |
| coin:hall | 4 | 4 | 4.00 |  |
| coin:keep | 4 | 4 | 4.00 |  |
| coin:mill | 4 | 3.5 | 3.75 | B: bolt racks read as a bookshelf |
| coin:smith | 4 | 3.5 | 3.75 | B: helm oversized, wagon cluttered |
| coin:stables | 4 | 3.5 | 3.75 | B: the brown horse lost against the dark shed |
| coin:tower | 3.5 | 4 | 3.75 | A: barrel-like merlons on a crate on wheels |
| coin:workshop | 4 | 3.5 | 3.75 | B: the earth mound reads as a haystack |

### Walls (judged as runs)

| Building | A | B | Mean | Open issue |
|---|---|---|---|---|
| walls:crown | 4 | 4 | 4.00 |  |
| walls:horn | 3.5 | 3.5 | 3.50 | round-topped logs with a band on each read as bullets or crayons |
| walls:wild | 4 | 4 | 4.00 |  |
| walls:well | 4 | 4 | 4.00 |  |
| walls:rime | 4 | 4 | 4.00 |  |
