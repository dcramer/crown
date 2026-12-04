// The Node sim bundle's entry (tools/fastsim/build.mjs): the shared play loop and the map analyser.
export { playGame, pairSpec, INCOME_AT } from '../../src/simCore';
export { USAGE, applies } from '../../src/core/usage';
export { analyseMap, BANDS } from '../../src/mapFairness';
export { MAPS } from '../../src/world/maps';
export { ALL_FACTIONS, FACTIONS } from '../../src/core/defs';
export { TEMPO } from '../../src/core/tempo';
export { SCENARIOS, TARGETS, scenarioSpec, aiSeats, judge, championsByPeople, homeOf, adaptation } from '../../src/scenarios';
export { traceRecording } from '../../src/simTrace';
