# The Company of Zeroes in generated art, at 2× density (buildings first, switched off)

Every Company building but the Pavise: the HQ Camp, Fortified Camp and Counting House, the Muster Post, Bolt Yard,
Armourer's Wagon, Remount Lines, Tallyhouse, Drake Pens, Powder Store, Watch Wagon, Cook Tent and Claim. PixelLab drew
them from our own sprites at twice our pixel density, as the other peoples' are (`docs/art/production/gen-crown/`
explains the engine side). The looks are next, once the coordinator has ruled on the squads' men (19 looks across the
squads, against the budget). The Pavise, the camp wagons a building packs into, and the HUD busts stay ours.

## Plates

`base-{day,night}.png` and `town{a,b,c}-{day,night}.png`: main on the left, this build on the right, at the 1080p
default, with `'coin'` added to `GEN` on this build's server:

```
node tools/gen-art/plates.mjs docs/art/production/gen-coin --people coin --main <main's server> --url <this build's server> --only base,town
```

## How it's made

`tools/gen-art/coin/prompts.json` records every edit. The method is the Gnash's (`gen-horn/README.md`): our sprite,
its team paint keyed magenta, at 2×, redrawn by one edit on seed 7. What's new:

- **`fill`** (`process.mjs`, every Company building): the take's background removal punches pinholes in its cloth,
  and a textured edit leaves specks. Both are closed in the field's own step, and every hole inside the silhouette is
  grown shut from its rim. The Gnash's Hand of Gnash and Refinery use it too.
- **Rerolls on seed 8**: the Watch Wagon (its hangings came back as wooden frames edged in magenta) and the Counting
  House (its gable pennants as one smear). The Bolt Yard and the Muster Post were tried again for a pennant pole and
  drew none either, so the first takes stay (`tried`).
- **`shade: "barrels"`** (the Watch Wagon): ours draws three water casks round its top, and the edit gave them as flat team
  blocks, which read as placeholders at night. Each team field is re-stepped as a cask: a stave line every third
  column, lit on its left, shadowed on its right, two hoops darker still.
- **Night light** (`src/pixel/lighting.ts`, every people): a generated building's lamps, fires and windows are found in
  our own 1× art, because the edits keep our layout but not our exact lamp colours. The light pools are ours, and the
  glow is ours doubled, with its cores kept only where the generated look is lit. Before this, the camps' cauldrons and
  fires threw a dim speck where ours lay a wide amber pool.
- **Values**: `PEOPLE=coin python3 tools/gen-art/value.py` puts every building at 0.78–1.24 of ours.
- **Spend**: 105 generations of the Tier 2 subscription (17 edits). Credits untouched.

## Known gaps

- The Bolt Yard's pennant flies on the archery butt's stand with no pole of its own, and the Muster Post's pole is short.
