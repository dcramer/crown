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

## Status (closing pass)

Every item is **fixed** (with the critique section, `CRITIQUE.md`) or **accepted** (with the
reason). Scores are the independent reviewer's last pass (1–5; 4 = meets the bar with nits).

### Buildings

Building art is paused for the faction homages. Every building's latest panel score and open issue is in [BASELINE.md](BASELINE.md); the table below is the earlier closing pass.

| Item | Status | Last score |
|---|---|---|
| Lionguard hall, keep, castle, barracks, tower and the rest | Accepted: they read, with light shown by corner shading (§9) | 4 |
| Tuskborn hall, barracks, tower and the rest | Fixed: door flaps, solid team hem (§7, §9) | 3.5 |
| Thornwild heart oak, lodge, briar ward, hedge | Fixed: oak crown, lodge trunk, briar ward (§7, §9, §22) | 3.5–4 |
| Wellwrought, every building | Fixed: their own architecture (§Batch 9) | 4 |
| Rimebound | Accepted: their own art and distinctive. The pale ring under them is the frost overlay, a mechanic | 3.5 |
| Free Companies | Fixed: tents lit in folds (§7). Hall and barracks share the tent form by design: a camp of tents | 3.5 |
| Farms, Lionguard and Tuskborn | Fixed (§5) | — |
| Construction sites and frames | Fixed (§2, §12), the Wellwrought's in bronze | 3.5 |
| Damaged stage | Fixed: roofline breaks, beams, debris (§19) | 4 |
| Walls | Fixed: Thornwild hedge (§22), Wellwrought coping (§Batch 9) | — |

### Neutral sites

| Item | Status |
|---|---|
| Gold mine and mine works, with thin and spent veins | Fixed (§1, §8, §18) |
| Ley stones, ley well | Fixed (§14, §18, closing pass). Last scores: stones 4, well 4 |
| Village | Fixed (§13, closing pass). Last score: 4 |
| Lair, chest | Fixed (§21) |
| Relic | Accepted: it reads (§21) |
| Bridge posts | Accepted: small posts beside a painted deck that read as a bridge; not raised in review |
| The Pedlar, the tribute wagon | Accepted: units in motion, owned by the unit-art pass |
| Ruins, milestones | Accepted: low doodads in the terrain's own style; not raised in review |

### Terrain

| Item | Status |
|---|---|
| Trees, every theme | Fixed (§3, §6, §17, §24). Last score: 4. No chunk seams and no over-dark plateau trees after the 4×4 chunk change (measured in the closing review) |
| Wood floor | Fixed (§11, §17) |
| Rocks, scrub | Fixed (§4) |
| Grass detail, yards | Fixed (§15) |
| Cliffs | Fixed (§20) |
| Water | Accepted: the river and lake painter reads as water; winter water slate (closing pass). Glints are animated streaks |
| Roads | Accepted: worn earth with ruts and verges, not raised in any review |

### Map twists

| Item | Status |
|---|---|
| Hearthmouth pit | Fixed: lava (§23) |
| Winterfold mere, the Long Ice | Fixed: slate water (closing pass). The ice sheet is the frost painter's |
| Wheelfen island | Fixed: the Wellwrights' Wheel on its pier (closing pass). **Last score 3, accepted:** see CRITIQUE §26 |
| Cinderwaste vents | Fixed: a cinder cone with a lit throat; erupts in a ring of fire (closing pass). **Last score 3, accepted:** see CRITIQUE §26 |
| Mirefields bog lights | Fixed: brighter motes (closing pass). Still an effect, not an object, by design: they drift |
| Drowned March fords | Accepted: stepping stones in pale shallows at low water. High water repaints them as river, which is the rule |
| Sherds' sliding canyons | Accepted: the canyon is cliff and ground painted by the cliff painter (§20). A slide repaints it |
| Tithe Wall | Accepted: reads as a long rock wall (§23) |
| Hollowcrown, the Moot | Accepted: their twists are a hill (cliffs) and burning woods (fire effects) |

### Effects

| Item | Status |
|---|---|
| Shadows | Fixed: two hard steps (§16) |
| Projectiles, impacts, fire, smoke, blood | Fixed: shots and motes cast a ground shadow, blood spray darker (closing pass). Last score: 4. Arrows are a fifth of a second in the air and show as a streak; accepted |
