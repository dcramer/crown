# The world's creatures and sites in generated art, at 2× density

Every neutral creature and every world site: the Sheep, Hill Troll, Warg and Pedlar's Wagon; the Gold Vein (rich, thin and
worked out), Village, Pumphouse, Old Watchfire, Mending House, Ley Stones, Rockfall, Monster Lair, Watching Stone,
Bridge, Strongbox and Relic. PixelLab drew them from our own sprites at twice our pixel density, as the peoples' are
(`docs/art/production/gen-crown/` explains the engine side). **Landed switched off**: `'neutral'` is not in `GEN`
(`src/pixel/genArt.ts`) until the coordinator accepts the plates and the gates pass.

## Plates

Main on the left, this build on the right, at the 1080p default, with `'neutral'` added to `GEN` on this build's server
(the scene is played as the Empire; the sites stand unheld unless marked):

```
node tools/gen-art/plates.mjs docs/art/production/gen-neutral --people neutral --main <main's server> --url <this build's server> --only town,crowd
PEOPLE=neutral python3 tools/gen-art/sheets.py docs/art/production/gen-neutral
```

| Plate | What |
|---|---|
| `towna-{day,night}.png` | The Gold Vein rich, with a Bright Seam, thin, worked out; a Village unheld and held; the Monster Lair |
| `townb-{day,night}.png` | The Pumphouse, Old Watchfire, a held Mending House, Ley Stones; Watching Stones, Strongbox, Relic |
| `townc-{day,night}.png` | The Rockfall whole, cracked and near broken |
| `crowd.png` | The four creatures mixed, half of them walking |
| `sheets-units-creatures.png`, `sheets-buildings-{a,b}.png` | The sheets themselves in team blue |

## How it's made

`tools/gen-art/neutral/prompts.json` records every edit, clip and reroll. The method is the Gnash's
(`gen-horn/README.md`): our sprite, its team paint keyed magenta, at 2×, redrawn by one edit on seed 7. A creature is a
grid edit split into its eight facings, imported as a PixelLab character, its walk, attack and death animated
(pixminimax, four frames, five facings, the other three mirrored). What's new:

- **Neutral things are drawn as the Empire's** (`tableOf`), so `export.mjs` exports `PEOPLE=neutral` under `crown`, and
  a building's roster entry can name a `stage` (the vein's `thin` and `spent`).
- **One sheet per site, whoever holds it** (`genArt.ts`): `genUnit` falls back to `neutral<key>` for any side, and
  `genBuilding` returns a site's look for its stage (`genSite`).
- **States laid over, not generated** (`sprites.ts`): a held Watching Stone's light, a Rockfall's cracks and a Bright
  Seam are what our own frame changes from our plain one, doubled over the generated look (`genWork`, as a working
  building's beat). Only the vein's thin and worked-out stages differ enough in shape to be generated.
- **`lighten`** (`process.mjs`, the world's): the sites came back darker than ours throughout, where the peoples' takes
  drift pale, so their greys are rank-matched to ours both ways, at our own step (0.82–1.09 of ours by `value.py`). The
  Lair keeps the darker match (ours is a dark crag), and the Relic none (`values: false`: its shaft is violet light, not
  stone).
- **`paint`** (a building's): the Lair's eyes are a literal red in ours (`hero/sites.ts`), but the edit keyed them as
  team paint, which a neutral side draws grey; they are drawn in our red, lit on the top steps.
- **`values`** on the Hill Troll (0.95): its hide came back pale as stone.

## Rerolls

- **Warg, seed 8**: seed 7's fur came back ragged and speckled at the edge, the front-right head muddled into the collar
  (`superseded`). Seed 8 asked for short coarse fur and a clean outline.
- **Hill Troll's attack**: the first smash turned him to face the viewer and dropped the club partway, in every facing;
  the reroll keeps his facing and the club in both hands. The east clip's second frame drew a yellow streak down the
  club and is held (`hold`).

## Derived and ours

- The held Watching Stone, the Rockfall's two damage states and the Bright Seam are ours laid over (above).
- The Pedlar's Wagon never fights (range 0): its one attack frame stays ours, doubled; play never shows it.
- The Sheep has no team paint (nobody holds one); its attack is grazing.

## Spend

186 generations of the subscription's 5,000 for the cycle: 14 building edits, 5 unit grid edits (the Warg twice), 4
imports, about 20 clip groups (the Troll's attack twice). 669.5 generations left; the $14.31 of credits untouched.

## Gaps

- `teamcheck --gen` has not been run on the world's things: only the Village, Pumphouse, Watchfire, Mending House and
  Bridge carry team paint, and only once held.
- The HUD busts and the codex pictures stay ours.
