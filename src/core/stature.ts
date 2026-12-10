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

/** A unit's height over its feet: a body's top, give or take a helmet (never shorter than a man). */
export const unitHeight = (f: Make, k: UnitKey) => Math.max(1.2, (STATURE[tableOf(f)].units[k] ?? 2.25) - 0.25);
/** Where a unit's shots and spells leave it, over its feet. */
export const unitMuzzle = (f: Make, k: UnitKey) => (STATURE[tableOf(f)].units[k] ?? 2.25) * 0.55;
/** A building's height over its footing, roof included. */
export const buildingHeight = (f: Make, k: BuildingKey) => STATURE[tableOf(f)].buildings[k] ?? 1.5;

// measured: STATURE=write npm test -- stature
export const STATURE: Stature = {
  crown: {
    units: { worker: 2.875, melee: 3.375, ranged: 3.375, cavalry: 4.625, siege: 4.625, caster: 4.375, air: 5.375, sapper: 3.875, scout: 3.625, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 5.625, camp: 3.625, lionknight: 6.125, tusker: 4.375, colossus: 11.375, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 4.375, longbow: 3.875, shearman: 5.125, critter: 2 },
    buildings: { hall: 11.75, keep: 11.75, castle: 11.75, farm: 5.75, barracks: 8.75, mill: 7.75, smith: 8.75, stables: 7.5, arcane: 9.5, aviary: 11.5, tower: 8, guardtower: 8, cannontower: 6.75, wall: 2.25, workshop: 8.75, chapel: 9, goldmine: 8.25, refinery: 7.5, mineworks: 8.25, leywell: 6.75, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2, conduit: 2, wardstone: 6.75, fortress: 11.75, wonder: 13, colossus: 9, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5 },
  },
  horn: {
    units: { worker: 2.875, melee: 2.875, ranged: 2.875, cavalry: 4.375, siege: 4.375, caster: 3.625, air: 5.125, sapper: 2.875, scout: 5.625, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 5.625, camp: 6.125, oldtusk: 4.875, tusker: 10.375, colossus: 11.375, borrowed: 2.875, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 4.375, longbow: 2.875, tankard: 4.375, shearman: 5.125, critter: 2 },
    buildings: { hall: 11.75, keep: 13.25, castle: 12.75, farm: 6.5, barracks: 8.75, mill: 9.75, smith: 8.75, stables: 8, arcane: 8, aviary: 7.75, tower: 7, guardtower: 7.5, cannontower: 8.25, wall: 2.25, workshop: 9.25, chapel: 9.75, goldmine: 8.25, refinery: 7.5, mineworks: 7.5, leywell: 6.75, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2, conduit: 2, wardstone: 4, fortress: 12.75, wonder: 12.75, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5 },
  },
  wild: {
    units: { worker: 2.875, melee: 3.5, ranged: 3.5, cavalry: 4.25, siege: 5.5, caster: 3.5, air: 4.25, sapper: 2, scout: 3.5, troll: 3.625, warg: 3.875, wagon: 3.625, warden: 4.25, treant: 3.875, golem: 5.625, camp: 3.625, tusker: 4.375, colossus: 11.375, ancient: 5.5, priestess: 5.25, bear: 3.5, pedlar: 3.625, hogvester: 4.375, longbow: 3.5, shearman: 5.125, critter: 2 },
    buildings: { hall: 13.5, keep: 14.5, castle: 15.5, farm: 6, barracks: 9.25, mill: 9.25, smith: 9, stables: 7.75, arcane: 9.75, aviary: 9.25, tower: 8.5, guardtower: 7, cannontower: 7, wall: 2.25, workshop: 7.75, chapel: 9, goldmine: 8.25, refinery: 7.5, mineworks: 9, leywell: 7.75, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 3.5, tumour: 2, conduit: 2, wardstone: 4, fortress: 15.5, wonder: 15.5, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5 },
  },
  well: {
    units: { worker: 2.875, melee: 3.625, ranged: 3.625, cavalry: 4.125, siege: 3.625, caster: 5.375, air: 4.875, sapper: 2.875, scout: 3.375, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 5.625, councillor: 5.625, camp: 3.625, tusker: 4.375, colossus: 11.375, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 4.375, longbow: 3.625, shearman: 5.125, critter: 2 },
    buildings: { hall: 11.75, keep: 13.25, castle: 14.75, farm: 5.25, barracks: 8.25, mill: 6.25, smith: 9.25, stables: 8.25, arcane: 9, aviary: 7.5, tower: 7.75, guardtower: 7.75, cannontower: 7.75, wall: 2.25, workshop: 8, chapel: 9, goldmine: 8.25, refinery: 7.5, mineworks: 9.75, leywell: 4.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2, conduit: 3.75, wardstone: 6, fortress: 14.75, wonder: 14.75, colossus: 11.5, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5 },
  },
  rime: {
    units: { worker: 2.75, melee: 2.25, ranged: 3.25, cavalry: 3.875, siege: 4.375, caster: 3.625, air: 3.875, sapper: 2.25, scout: 4.375, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 5.625, camp: 4, wearer: 4.875, hand: 9.625, hild: 4.75, tusker: 4.375, colossus: 11.375, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 4.375, longbow: 3.25, shearman: 5.125, critter: 2 },
    buildings: { hall: 11.75, keep: 13.25, castle: 15.25, farm: 5.25, barracks: 8.25, mill: 9.25, smith: 8.25, stables: 8.25, arcane: 8.75, aviary: 11, tower: 8.25, guardtower: 7, cannontower: 7, wall: 2.25, workshop: 7.75, chapel: 8.25, goldmine: 8.25, refinery: 7.5, mineworks: 8, leywell: 7.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2.5, conduit: 2, wardstone: 4, fortress: 15.25, wonder: 15.25, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5 },
  },
  coin: {
    units: { worker: 2.6875, melee: 2.1875, ranged: 2.375, cavalry: 3.0625, siege: 2.1875, caster: 2.625, air: 5.25, sapper: 2.3125, scout: 4, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 5.625, lairbreaker: 2.75, captain: 4.5625, camp: 4, tusker: 4.375, colossus: 11.375, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 4.375, longbow: 3.875, ribald: 2.1875, shearman: 4.6875, critter: 2 },
    buildings: { hall: 9.875, keep: 10.875, castle: 11, farm: 2.875, barracks: 4.875, mill: 5.375, smith: 5.125, stables: 4.875, arcane: 5.125, aviary: 7.375, tower: 8.125, guardtower: 7, cannontower: 7, wall: 3, workshop: 6.375, chapel: 8.25, goldmine: 8.25, refinery: 7.5, mineworks: 9.75, leywell: 7.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2, conduit: 2, wardstone: 4, fortress: 15, wonder: 15, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25, derrick: 7.25, infirmary: 6, watchstone: 4.75, rocks: 9.25, shrine: 6.75, spring: 5, pool: 5 },
  },
};
