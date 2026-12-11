/**
 * How tall each look stands, as plain numbers the rules may read: where a shot leaves a unit and lands on
 * a body, and how high a building's roof is. They are the art's (a unit sprite's anchor, a building's top,
 * in world units), measured from src/pixel by tests/stature.test.ts, so a headless game aims where a drawn
 * one does without building a model.
 */
import { tableOf, type ArmourClass, type BuildingKey, type Faction, type Make, type UnitKey } from './defs';

/** What a blow lands on, for the spray the view throws off it: blood, sparks, ichor, oil, splinters or chips. */
export type Stuff = 'flesh' | 'mail' | 'plate' | 'chitin' | 'wrought' | 'wood' | 'stone';
const STONE_WORKS = new Set<string>(['hall', 'keep', 'castle', 'wall', 'tower', 'guardtower', 'cannontower', 'fortress', 'wonder']);
export function stuffOf(e: { kind: string; faction: Make; key?: string; def?: { armourClass?: ArmourClass } }): Stuff {
  if (e.faction === 'rime') return 'chitin';
  if (e.kind === 'building') return e.faction === 'crown' ? (STONE_WORKS.has(e.key ?? '') ? 'stone' : 'wood') : e.faction === 'well' || e.faction === 'neutral' ? 'stone' : 'wood';
  // a Council wrought leaks oil and ley, not blood; the Ingeneer is a man and bleeds
  if (e.faction === 'well' && e.key !== 'worker') return 'wrought';
  if (e.key === 'golem') return 'stone';
  if (e.key === 'treant' || e.key === 'ancient') return 'wood';
  if (e.key === 'colossus') return 'plate';
  const a = e.def?.armourClass;
  return a === 'plate' ? 'plate' : a === 'mail' ? 'mail' : 'flesh';
}

type Stature = Record<Faction, { units: Partial<Record<UnitKey, number>>; buildings: Partial<Record<BuildingKey, number>> }>;

/** A unit's height over its feet: a body's top, give or take a helmet (never shorter than a man). Units stand at
 *  half the field's scale (the art's UPU). */
export const unitHeight = (f: Make, k: UnitKey) => Math.max(0.6, (STATURE[tableOf(f)].units[k] ?? 1.125) - 0.125);
/** Where a unit's shots and spells leave it, over its feet. */
export const unitMuzzle = (f: Make, k: UnitKey) => (STATURE[tableOf(f)].units[k] ?? 1.125) * 0.55;
/** A building's height over its footing, roof included. */
export const buildingHeight = (f: Make, k: BuildingKey) => STATURE[tableOf(f)].buildings[k] ?? 1.5;

// measured: STATURE=write npm test -- stature
export const STATURE: Stature = {
  crown: {
    units: { worker: 1.21875, melee: 1.21875, ranged: 1.25, cavalry: 2.03125, siege: 2.375, caster: 1.34375, air: 2.6875, sapper: 1.53125, scout: 1.8125, troll: 1.8125, warg: 1.9375, boar: 1.9375, wagon: 1.8125, treant: 1.9375, golem: 2.8125, camp: 1.8125, lionknight: 2.34375, tusker: 2.1875, colossus: 5.6875, ancient: 2.4375, bear: 2.5625, pedlar: 1.8125, hogvester: 2.1875, longbow: 1.625, shearman: 2.5625, critter: 1 },
    buildings: { hall: 10.125, keep: 10.75, castle: 11.625, farm: 3.5, barracks: 5, mill: 4.125, smith: 5.875, stables: 3.75, arcane: 6.375, aviary: 11.5, tower: 8, guardtower: 8.625, cannontower: 8.375, wall: 2.25, workshop: 7.75, chapel: 8.5, goldmine: 8.25, refinery: 7.5, mineworks: 3.125, leywell: 3.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2, conduit: 2, wardstone: 6.75, fortress: 8.25, wonder: 12, colossus: 9, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5, wallow: 4.25, wreck: 5.25, door: 6.5, post: 4.5, muster: 6.75, altar: 5 },
  },
  horn: {
    units: { worker: 1.28125, melee: 1.25, ranged: 1.5625, cavalry: 1.9375, siege: 2.28125, caster: 1.5625, air: 2.125, sapper: 1.40625, scout: 1.5625, troll: 1.8125, warg: 1.9375, boar: 1.9375, wagon: 1.8125, treant: 1.9375, golem: 2.8125, camp: 2.21875, oldtusk: 1.90625, tusker: 4.09375, colossus: 5.6875, borrowed: 1.25, ancient: 2.4375, bear: 2.5625, pedlar: 1.8125, hogvester: 3, longbow: 1.4375, tankard: 1.875, shearman: 2.5625, critter: 1 },
    buildings: { hall: 6.875, keep: 9.625, castle: 11.125, farm: 2.75, barracks: 5.75, mill: 5.25, smith: 5.75, stables: 4.625, arcane: 5.5, aviary: 5.125, tower: 7.375, guardtower: 9.125, cannontower: 9, wall: 2.25, workshop: 5.5, chapel: 5.75, goldmine: 8.25, refinery: 4.625, mineworks: 3.875, leywell: 3.875, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2, conduit: 2, wardstone: 4, fortress: 12.75, wonder: 12.75, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5, wallow: 4.25, wreck: 5.25, door: 6.5, post: 4.5, muster: 6.75, altar: 5 },
  },
  wild: {
    units: { worker: 1.15625, melee: 1.5625, ranged: 1.625, cavalry: 2.28125, siege: 2.8125, caster: 2, air: 2.3125, sapper: 1, scout: 2.5, troll: 1.8125, warg: 1.9375, boar: 1.9375, wagon: 1.8125, warden: 2.5, treant: 1.8125, golem: 2.8125, camp: 1.8125, tusker: 2.1875, colossus: 5.6875, ancient: 2.75, priestess: 2.5, bear: 2.03125, pedlar: 1.8125, hogvester: 2.1875, longbow: 1.75, shearman: 2.5625, critter: 1 },
    buildings: { hall: 9.75, keep: 10.5, castle: 13.125, farm: 2.5, barracks: 5.5, mill: 5.625, smith: 5.5, stables: 5, arcane: 7, aviary: 7.5, tower: 8, guardtower: 7, cannontower: 7, wall: 2.25, workshop: 7.75, chapel: 5.5, goldmine: 8.25, refinery: 7.5, mineworks: 4.5, leywell: 3.75, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 3.5, tumour: 2, conduit: 2, wardstone: 4, fortress: 15.5, wonder: 15.5, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5, wallow: 4.25, wreck: 5.25, door: 6.5, post: 4.5, muster: 6.75, altar: 5 },
  },
  well: {
    units: { worker: 1.34375, melee: 1.25, ranged: 1.4375, cavalry: 1.84375, siege: 2.125, caster: 1.75, air: 1.6875, sapper: 1.21875, scout: 1.5, troll: 1.8125, warg: 1.9375, boar: 1.9375, wagon: 1.8125, treant: 1.9375, golem: 2.25, councillor: 2.09375, camp: 1.8125, tusker: 2.1875, colossus: 4.34375, ancient: 2.4375, bear: 2.5625, pedlar: 1.8125, hogvester: 2.1875, longbow: 1.8125, shearman: 2.5625, critter: 1 },
    buildings: { hall: 4.875, keep: 8.75, castle: 11.25, farm: 5.25, barracks: 5.625, mill: 5.625, smith: 7.25, stables: 6.75, arcane: 6.375, aviary: 7, tower: 8, guardtower: 7.75, cannontower: 7.75, wall: 2.25, workshop: 5, chapel: 9, goldmine: 8.25, refinery: 7.5, mineworks: 4.25, leywell: 2.75, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2, conduit: 2.625, wardstone: 5.375, fortress: 14.75, wonder: 14.75, colossus: 11.5, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5, wallow: 4.25, wreck: 5.25, door: 6.5, post: 4.5, muster: 6.75, altar: 5 },
  },
  rime: {
    units: { worker: 1.375, melee: 1.125, ranged: 1.625, cavalry: 1.9375, siege: 2.1875, caster: 1.8125, air: 1.9375, sapper: 1.125, scout: 2.1875, troll: 1.8125, warg: 1.9375, boar: 1.9375, wagon: 1.8125, treant: 1.9375, golem: 2.8125, camp: 2, wearer: 2.4375, hand: 4.8125, hild: 2.375, tusker: 2.1875, colossus: 5.6875, ancient: 2.4375, bear: 2.5625, pedlar: 1.8125, hogvester: 2.1875, longbow: 1.625, shearman: 2.5625, critter: 1 },
    buildings: { hall: 11.75, keep: 13.25, castle: 15.25, farm: 5.25, barracks: 8.25, mill: 9.25, smith: 8.25, stables: 8.25, arcane: 8.75, aviary: 11, tower: 8.25, guardtower: 7, cannontower: 7, wall: 2.25, workshop: 7.75, chapel: 8.25, goldmine: 8.25, refinery: 7.5, mineworks: 8, leywell: 7.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2.5, conduit: 2, wardstone: 4, fortress: 15.25, wonder: 15.25, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5, wallow: 4.25, wreck: 5.25, door: 6.5, post: 4.5, muster: 6.75, altar: 5 },
  },
  coin: {
    units: { worker: 1.34375, melee: 1.09375, ranged: 1.1875, cavalry: 1.53125, siege: 1.09375, caster: 1.3125, air: 2.625, sapper: 1.15625, scout: 2, troll: 1.8125, warg: 1.9375, boar: 1.9375, wagon: 1.8125, treant: 1.9375, golem: 2.8125, lairbreaker: 1.375, captain: 2.28125, camp: 2, tusker: 2.1875, colossus: 5.6875, ancient: 2.4375, bear: 2.5625, pedlar: 1.8125, hogvester: 2.1875, longbow: 1.9375, ribald: 1.09375, shearman: 2.34375, critter: 1 },
    buildings: { hall: 9.875, keep: 10.875, castle: 11, farm: 2.875, barracks: 4.875, mill: 5.375, smith: 5.125, stables: 4.875, arcane: 5.125, aviary: 7.375, tower: 8.125, guardtower: 7, cannontower: 7, wall: 3, workshop: 6.375, chapel: 8.25, goldmine: 8.25, refinery: 7.5, mineworks: 9.75, leywell: 7.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2, conduit: 2, wardstone: 4, fortress: 15, wonder: 15, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5, wallow: 4.25, wreck: 5.25, door: 6.5, post: 4.5, muster: 6.75, altar: 5 },
  },
};
