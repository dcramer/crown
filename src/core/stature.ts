/**
 * How tall each look stands, as plain numbers the rules may read: where a shot leaves a unit and lands on
 * a body, and how high a building's roof is. They are the art's (a unit sprite's anchor, a building's top,
 * in world units), measured from src/pixel by tests/stature.test.ts, so a headless game aims where a drawn
 * one does without building a model.
 */
import { tableOf, type BuildingKey, type Faction, type Make, type UnitKey } from './defs';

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
    units: { worker: 2.875, melee: 2.875, ranged: 2.875, cavalry: 3.875, siege: 3.75, caster: 2.875, air: 5.375, sapper: 2.875, scout: 3.625, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 4.75, camp: 3.625, lionknight: 5.125, tusker: 4.375, colossus: 5.375, herald: 2.875, friar: 2.875, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 3.625, longbow: 2.875, critter: 2 },
    buildings: { hall: 10.25, keep: 10.75, castle: 11, farm: 5.25, barracks: 7.75, mill: 7.75, smith: 8.5, stables: 7.5, arcane: 10.5, aviary: 11.5, tower: 7.75, guardtower: 7, cannontower: 7, wall: 2.25, workshop: 8, chapel: 9, goldmine: 8.25, refinery: 7.5, mineworks: 9.75, leywell: 7.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2.25, conduit: 2, wardstone: 6.75, fortress: 11, wonder: 11, colossus: 9, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25 },
  },
  horn: {
    units: { worker: 2.875, melee: 2.875, ranged: 2.875, cavalry: 3.875, siege: 3.75, caster: 2.875, air: 5.375, sapper: 2.875, scout: 3.625, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 4.75, camp: 3.625, oldtusk: 4.5, tusker: 4.375, colossus: 5.375, borrowed: 2.875, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 3.625, longbow: 2.875, critter: 2 },
    buildings: { hall: 10.5, keep: 11.5, castle: 11, farm: 6.5, barracks: 8, mill: 7.25, smith: 8.75, stables: 7, arcane: 8, aviary: 8.5, tower: 7, guardtower: 7.5, cannontower: 7, wall: 2.25, workshop: 7.75, chapel: 8.25, goldmine: 8.25, refinery: 7.5, mineworks: 7.5, leywell: 7.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2.25, conduit: 2, wardstone: 4, fortress: 11, wonder: 11, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25 },
  },
  wild: {
    units: { worker: 2.875, melee: 2.875, ranged: 2.875, cavalry: 3.875, siege: 4.75, caster: 2.875, air: 5.375, sapper: 2, scout: 3.625, troll: 3.625, warg: 3.875, wagon: 3.625, warden: 4.5, treant: 3.875, golem: 4.75, camp: 3.625, tusker: 4.375, colossus: 5.375, ancient: 4.875, priestess: 5.125, bear: 5.125, pedlar: 3.625, hogvester: 3.625, longbow: 2.875, critter: 2 },
    buildings: { hall: 13, keep: 14, castle: 16, farm: 7.5, barracks: 9.25, mill: 8.25, smith: 8, stables: 8.25, arcane: 9, aviary: 9.75, tower: 8.5, guardtower: 7, cannontower: 7, wall: 2.25, workshop: 7.75, chapel: 9.75, goldmine: 8.25, refinery: 7.5, mineworks: 9.75, leywell: 7.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 3.5, tumour: 2.25, conduit: 2, wardstone: 4, fortress: 16, wonder: 16, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25 },
  },
  well: {
    units: { worker: 2.875, melee: 2.875, ranged: 2.875, cavalry: 3.875, siege: 3.75, caster: 2.875, air: 5.375, sapper: 2.875, scout: 3.625, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 4.75, councillor: 4.5, camp: 3.625, tusker: 4.375, colossus: 5.375, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 3.625, longbow: 2.875, critter: 2 },
    buildings: { hall: 11.25, keep: 13.25, castle: 14.75, farm: 5.25, barracks: 8, mill: 7.5, smith: 9.25, stables: 8.25, arcane: 9, aviary: 12.5, tower: 7.75, guardtower: 7.75, cannontower: 7.75, wall: 2.25, workshop: 8, chapel: 9, goldmine: 8.25, refinery: 7.5, mineworks: 9.75, leywell: 5.75, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2.25, conduit: 3.75, wardstone: 6.75, fortress: 14.75, wonder: 14.75, colossus: 9, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25 },
  },
  rime: {
    units: { worker: 2.875, melee: 2.875, ranged: 3.875, cavalry: 3.875, siege: 3.625, caster: 2.875, air: 5.375, sapper: 2.875, scout: 4.375, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 4.75, camp: 3.625, wearer: 3.625, hand: 4.875, hild: 3.75, tusker: 4.375, colossus: 5.375, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 3.625, longbow: 3.875, critter: 2 },
    buildings: { hall: 15, keep: 16.25, castle: 18, farm: 6.25, barracks: 10.5, mill: 8.75, smith: 9, stables: 8.5, arcane: 10.25, aviary: 10.25, tower: 9, guardtower: 7, cannontower: 7, wall: 2.25, workshop: 9.5, chapel: 8.25, goldmine: 8.25, refinery: 7.5, mineworks: 9.75, leywell: 7.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2.25, conduit: 2, wardstone: 4, fortress: 18, wonder: 18, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25 },
  },
  coin: {
    units: { worker: 2.875, melee: 2.875, ranged: 2.875, cavalry: 3.875, siege: 3.75, caster: 2.875, air: 5.375, sapper: 2.875, scout: 3.625, troll: 3.625, warg: 3.875, wagon: 3.625, treant: 3.875, golem: 4.75, lairbreaker: 2.875, captain: 5.125, camp: 3.625, tusker: 4.375, colossus: 5.375, ancient: 4.875, bear: 5.125, pedlar: 3.625, hogvester: 3.625, longbow: 2.875, ribald: 2.875, critter: 2 },
    buildings: { hall: 11.25, keep: 11.25, castle: 13.5, farm: 6.25, barracks: 8.25, mill: 8, smith: 7.75, stables: 7.75, arcane: 7.75, aviary: 9.5, tower: 7.75, guardtower: 7, cannontower: 7, wall: 2.25, workshop: 7.75, chapel: 8.25, goldmine: 8.25, refinery: 7.5, mineworks: 9.75, leywell: 7.5, leystone: 5.75, crate: 2.5, relic: 5.75, bridge: 3.75, lair: 7.5, thicket: 2, tumour: 2.25, conduit: 2, wardstone: 4, fortress: 13.5, wonder: 13.5, colossus: 6, village: 9, pumphouse: 6, watchfire: 7.5, mendinghouse: 5.25 },
  },
};
