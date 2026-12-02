// The Node sim bundle's entry (tools/fastsim/build.mjs): the shared play loop, the map analyser and the art loader.
export { playGame, pairSpec } from '../../src/simCore';
export { analyseMap, BANDS } from '../../src/mapFairness';
export { loadMW } from '../../src/pixel/mw';
export { MAPS } from '../../src/world/maps';
export { ALL_FACTIONS } from '../../src/core/defs';
export { TEMPO } from '../../src/core/tempo';
export { SCENARIOS, TARGETS, scenarioSpec, aiSeats, judge } from '../../src/scenarios';
