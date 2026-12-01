/**
 * The maps, and how many players each holds. A match's map follows from its player count: two play the
 * Sundered Vale, three to eight the Crowned Ring (n-fold, so every seat is alike). Each match also draws its
 * own layout of expansions from its seed (`GameOptions.layout`); the land itself stays as tuned.
 *
 * To add a map: a generator `(map, seed, sides, layout)` in its own module, and an entry here. Menus and the
 * lobby read `MAPS` and `mapFor`; `mapLayout` (GameMap.ts) draws one without a game, for previews.
 */
import type { GameMap } from './GameMap';
import { generateVale } from './mapgen';
import { generateRealm } from './realm';

export interface MapInfo {
  id: 'vale' | 'ring';
  name: string;
  blurb: string;
  /** Players it holds, inclusive. */
  min: number;
  max: number;
  generate(map: GameMap, seed: number, sides: number, layout: number): void;
}

export const MAPS: readonly MapInfo[] = [
  {
    id: 'vale',
    name: 'The Sundered Vale',
    blurb: 'One against one across a river: plateau bases, three lanes, bridges that burn.',
    min: 2,
    max: 2,
    generate: (map, seed, _sides, layout) => generateVale(map, seed, layout),
  },
  {
    id: 'ring',
    name: 'The Crowned Ring',
    blurb: 'Every hall on a ring round a lake, a ridge between each pair of neighbours: free for all, or in teams.',
    min: 3,
    max: 8,
    generate: (map, seed, sides, layout) => generateRealm(map, seed, sides, layout),
  },
];

/** The map a match of this many players plays (clamped to what the maps hold). */
export function mapFor(players: number): MapInfo {
  return MAPS.find((m) => players >= m.min && players <= m.max) ?? (players < 2 ? MAPS[0] : MAPS[MAPS.length - 1]);
}
