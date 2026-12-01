# World art inventory

Every non-unit object a player sees, and where it is drawn. Units belong to the unit audit
(`docs/art-audit/`, the art-audit session). Judged at the default battle view: scale 3 at 1080p,
24 screen px per world unit, 48 per tile.

Captures come from `tools/audit/world.mjs` (each people's buildings and stages laid out on real
terrain beside a worker and a soldier, plus a close-up of each), not the gallery alone.

## Buildings, per people

Built art is a `Hero` painter (`src/pixel/hero/<people>.ts`), baked through `mwBuildings.ts`
(team colour, then `weather.ts`: slate and tar roofs, grime, soot) and graded on screen.

| People | File | Buildings |
|---|---|---|
| Lionguard (crown) | `hero/crown.ts` | hall, keep, castle, barracks, mill, smith, stables, arcane, aviary, workshop, chapel, tower, guard tower, cannon tower, wardstone, colossus site, (shipyard, oil rig, refinery, foundry: parked navy) |
| Tuskborn (horn) | `hero/horn.ts` | the same roster in hide, logs and bone |
| Thornwild (wild) | `hero/wild.ts`, `hero/hedge.ts` | heart oak (hall, keep, castle), berry bower (farm), lodge, bowyer, thornwright, paddock, moonwell, drake hollow, briar ward, rot garden, stone circle, grove, thicket, hedge wall |
| Wellwrought (well) | `hero/well.ts` (recasts the crown's in limestone), `hero/ruins.ts` | the crown roster recast, conduit, cistern (ley well), spillgate (tower), aether pool; the ruins: pumphouse, watchfire, mending house |
| Rimebound (rime) | `hero/rime.ts` | barrow (hall, keep, castle), cairn (farm), long hall, shard cutter, cold forge, hound barrow, choir stair, wraith roost, maw pit, rime spire, frost pit (mine works) |
| Free Companies (coin) | `hero/coin.ts`, `wagon.ts` | tents and wagons: hall, keep, castle, farm, barracks, mill, smith, stables, arcane, aviary, workshop, tower |
| Farms (crown, horn, well) | `hero/farms.ts` | per-plot farm sprites joined into fields (`links`) |
| Walls | `mwBuildings.ts` `wallSprite`, `hero/hedge.ts` | crown stone, horn palisade, wild hedge, well coping; joined by `links` |

**Stages** (`mwBuildings.ts` `buildingStage`):

- **site** (progress under a third): staked plot of tiled pack planks plus a chest and a sign, for every people but the Thornwild (`seedMound`) and the Rimebound (`rimeSite`);
- **frame** (to three quarters): the built art's top half cut away under a row of pack scaffold tiles, tinted;
- **built**;
- **damaged** (under 55% hp): a tint plus scorch decals; under 25%, darker, with fire (`fx.burn`);
- **rubble**: the `fx.rubble` effect on death.

## Neutral sites

| Object | File |
|---|---|
| Gold mine (vein) | `hero/neutral.ts` `goldMine` |
| Mine works (crown, horn, well, wild, coin share one) | `hero/sites.ts` `mineWorks` (the mine plus a headframe); rime `frostPit` |
| Ley stones, ley well | `hero/sites.ts` `stones`; the well's cistern in `hero/well.ts` |
| Village | `hero/sites.ts` `village`, `cottage` |
| Crate, relic | `hero/sites.ts` |
| Lair | `hero/sites.ts` `lair` |
| Bridge posts and deck | `hero/sites.ts` `bridgePost`, deck in `PixelTerrain.ts` |
| Oil patch (parked) | `mwBuildings.ts` `oilSlick` |
| The Pedlar's cart, tribute wagon | `pedlar.ts`, `wagon.ts` |
| Ruins and milestones | `props.ts` `ruinStamp`, `milestoneStamp` |

## Terrain and doodads

| Object | File |
|---|---|
| Ground per theme (forest, winter, swamp, wasteland, autumn) | `terrainPalette.ts`, `PixelTerrain.ts` |
| Trees: broadleaf, conifer, dead, per theme | `trees.ts` |
| Boulders, logs, bushes, stumps, bones, fences, village clutter | `props.ts` |
| Grass tufts, heather, pebbles | `props.ts` `groundDetailStamps` |
| Cliffs and ramps, water edges and shallows, roads | `PixelTerrain.ts` |

## Map twists

| Map | Objects |
|---|---|
| The Sundered Vale | burnable bridges |
| The Winterfold, the Long Ice | the freezing mere, ice under an army (`RimeOverlay.ts`, `PixelTerrain.ts`) |
| The Drowned March, the Mirefields | tide fords; bog lights (`Wisps.ts`) |
| The Cinderwaste | vents (`Vents.ts`) and the crater |
| Hollowcrown | the hill and its ramps; the warg pack (units) |
| The Moot | dry woods that burn (`Wildfire.ts`) |
| The Tithefields | the Tithe Wall and its gates; harvest fields |
| The Wheelfen | the wheel |
| The Hearthmouth | the pit of the Deep Hearth and its spill |
| The Sherds | sliding canyon walls |

## Effects and projectiles

Effects belong to `src/render/` and the fx module (unowned since the effects/HUD session was
archived): arrows, bolts, cannon shot, spell bursts, fire, smoke, scorch, the explosion strip
(`props.ts`), rubble.
