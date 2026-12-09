# The Company of Zeroes in generated art, at 2× density

Every Company unit and every Company building but the Pavise. PixelLab drew them from our own sprites at twice our
pixel density, as the other peoples' are (`docs/art/production/gen-crown/` explains the engine side). Switched on
(2026-12-09, the coordinator's OK on the plates). The Pavise and the HUD busts stay
ours.

## Plates

Main on the left, this build on the right, at the 1080p default, with `'coin'` added to `GEN` on this build's server:

```
node tools/gen-art/plates.mjs docs/art/production/gen-coin --people coin --main <main's server> --url <this build's server> --only base,town,fight,fightnight,crowd,shot,teams
PEOPLE=coin python3 tools/gen-art/sheets.py docs/art/production/gen-coin
```

| Plate | What |
|---|---|
| `base-{day,night}.png` | The base at the 1080p default zoom (4×), squads about it |
| `town{a,b,c}-{day,night}.png` | Every Company building over three plates |
| `fight.png`, `fight-night.png` | The Company against the Empire, four seconds into the clash, by day and under the night grade |
| `fight-teams.png` | The same fight on this build alone, the Company in red against a red Empire, then in teal |
| `crowd.png` | The whole roster mixed, half of them walking |
| `shot-1280x720.png` | A 1280×720 window as played, HUD on |
| `sheets-units-{line,shooters,riders,powder,wagons,fliers}.png`, `sheets-buildings-{a,b}.png` | The sheets themselves in team blue, each squad's men under its first |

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

### The men

Each squad fields different men (`render/companyLook.ts`: a coat, a hat, a beard, the hand he holds his weapon in,
his place in the step), and a man pinned, rising or in cover takes a pose of his own. The coordinator's budget rule
(2026-12-08): a look is generated where it differs in silhouette or in kit seen at play size, and derived by processing
where it differs only in colour or a detail too small to see.

**Generated** (19 looks, `prompts.json` units with an `edit`): each squad's first man (`worker-m0`, `melee-m0`,
`ranged-m0`, `ribald-m0`, `siege-m0`, `sapper-m0`, `cavalry-m0`); the Tallyman, the Lairbreaker, Captain Nell
Fourteen-Shares, the Hired Drake, the Spyglass Balloon and the Shearman; the Ribald Gun (`ribald-gun`); the Powder Cart limbered
(`siege-gun0`) and set up (`siege-gun1`); the camp wagon, and its two loads (`camp-seat`, the HQ's pavilion;
`camp-cook`, the Cook Tent's cauldron). The gun set up and the two loads were first planned as derived, but they
change shape, so they were generated.

**The squads' other men** (`worker-m1` `-m2`, `melee-m1`…`-m4`, `ranged-m1` `-m2`, `ribald-m1`, `siege-m1`,
`sapper-m1`, `cavalry-m1`): generated in their own right since 2026-12-09, each from his own grid of our sprite as the
first men were, so each keeps the hat, beard, coat and weapon hand that tell our men apart. They landed first as the
squad's first man recoloured (`tools/gen-art/derive.py`, still there for a look that differs only in colour); that read
as clones up close, the user's standing complaint about squads. The second Outrider's edit was rerolled on seed 8 (seed
7 lost the hat's team crown and drew the pony as pale as the first's); the second Ribald was asked "still facing the
viewer" / "facing away" up front for his front and back shots (`actions_by_facing`), as the first's rerolls found.

**Derived** (no PixelLab call):

- **Rising (`k`) and in cover (`c`)**: `genArt.ts` kneels the man's own 2× frames as `companiesUnits.ts` kneels ours
  (everything above the knee let down three of our pixels): rising, his idle for every frame but the fall; in cover,
  his idle and his shot, walking upright.
- **Pinned (`p`)**: ours, as drawn (a man flat on his belly is a different silhouette, and the budget held it back).

**Clips** are pixminimax, four frames, as the Rimeswarm's. Rerolls and held frames are in `prompts.json` (`rerolls`,
`drop`, `hold`):

- The front and back shots of the Ribald Gun Team's crewman turned him side-on; "still facing the viewer" fixed both.
- The Hired Drake's shot drew a beam of light down from the gun from the front and the side, through two rewordings
  ("no flash, no beam", then "nothing is fired"), and the front lost its saddle cloth. The first takes stay with their
  one streaked frame held (`hold` now takes the last frame back one). Its back shot and its fall back-right were
  rerolled clean.
- The Shearman's swivel gun and the set-up Powder Cart flashed the whole wagon gold, or threw a pillar of flash, on
  their first frame of firing: held.
- The Ribald Gun's walk back-right became a wagon of casks, and the cook wagon's walk from behind lost its cauldron:
  rerolled.
- **Never seen**: the limbered Powder Cart never fires and the set-up one never walks (`companyLook.ts`), so their
  malformed shot and walk are left as drawn.
- **Team colour**: `teamcheck.mjs --gen` flagged the Hired Drake, the Spyglass Balloon, the Lairbreaker and the Captain
  against seat 7's teal (ΔE 15–19; the Captain at 8% share). `teamUp: 1` on all four and `widen: 1` on the Captain clear
  them: 0 flagged.

- **Spend**: the buildings 105 generations (17 edits). The men about 450 more: 26 edits (three rerolled on seed 8
  for a pale hat or a lost saddle cloth), 19 imports, 53 clips and 11 single-facing rerolls. The twelve men since:
  267 (13 edits, one of them the Outrider's reroll; 12 imports; 36 clip groups and two single facings). 402.5 of the
  cycle's 5,000 left; credits untouched ($14.31).

## Known gaps

- The Lairbreaker's hat crown draws up into a peak in his side chop and fall: rerolled once, the same; it reads as a
  plume.
- The Bolt Yard's pennant flies on the archery butt's stand with no pole of its own, and the Muster Post's pole is short.
