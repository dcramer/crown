/**
 * The maps, how many players each holds, and how each is painted. A match plays `GameOptions.map`, or, when that
 * is absent, the first map that holds its player count: two play the Sundered Vale, three to eight the Crowned
 * Ring (n-fold, so every seat is alike). Each match also draws its own layout of expansions from its seed
 * (`GameOptions.layout`); the land itself stays as tuned. docs/MAPS.md has the plan.
 *
 * To add a map: a generator `(map, seed, sides, layout)` (a two-sided map is a `DuelSpec` for duel.ts), and an
 * entry here. Menus and the lobby read `MAPS` and `mapFor`; `mapLayout` (GameMap.ts) draws one without a game.
 */
import type { GameMap } from './GameMap';
import { generateVale } from './mapgen';
import { generateRealm } from './realm';
import { generateWinterfold } from './winterfold';
import { generateDrownedMarch } from './drownedmarch';
import { generateCinderwaste } from './cinderwaste';
import { generateHollowcrown } from './hollowcrown';
import { generateMoot } from './moot';

export type MapId = 'vale' | 'winter' | 'march' | 'waste' | 'crown' | 'ring' | 'moot';
/** A terrain theme: the palette the land is painted in (src/pixel/terrainPalette.ts THEMES). */
export type Theme = 'forest' | 'winter' | 'swamp' | 'wasteland';

export interface MapInfo {
  id: MapId;
  name: string;
  blurb: string;
  /** Players it holds, inclusive. */
  min: number;
  max: number;
  theme: Theme;
  /**
   * A team map: its halls split into this many sides, in seat order (the first half of the seats against the
   * second on a two-sided map). A seat with no team plays for its side; absent, such a seat stands alone.
   */
  sides?: number;
  generate(map: GameMap, seed: number, sides: number, layout: number): void;
}

export const MAPS: readonly MapInfo[] = [
  {
    id: 'vale',
    name: 'The Sundered Vale',
    blurb: 'One against one across a river: plateau bases, three lanes, bridges that burn.',
    min: 2,
    max: 2,
    theme: 'forest',
    generate: (map, seed, _sides, layout) => generateVale(map, seed, layout),
  },
  {
    id: 'winter',
    name: 'The Winterfold',
    blurb: 'One against one over a frozen ridge: two narrow gates, and a mere that freezes at nightfall.',
    min: 2,
    max: 2,
    theme: 'winter',
    generate: (map, seed, _sides, layout) => generateWinterfold(map, seed, layout),
  },
  {
    id: 'march',
    name: 'The Drowned March',
    blurb: 'One against one in the fens: islands joined by fords the tide drowns every few minutes, and bridges that never do.',
    min: 2,
    max: 2,
    theme: 'swamp',
    generate: (map, seed, _sides, layout) => generateDrownedMarch(map, seed, layout),
  },
  {
    id: 'waste',
    name: 'The Cinderwaste',
    blurb: 'One against one on burnt open ground round a crater: the richest veins in the Scar, and vents that burst with little warning.',
    min: 2,
    max: 2,
    theme: 'wasteland',
    generate: (map, seed, _sides, layout) => generateCinderwaste(map, seed, layout),
  },
  {
    id: 'crown',
    name: 'Hollowcrown',
    blurb: 'One against one round a great hill: the richest veins on its top, four ramps up, and a warg pack running the low road round its foot.',
    min: 2,
    max: 2,
    theme: 'forest',
    generate: (map, seed, _sides, layout) => generateHollowcrown(map, seed, layout),
  },
  {
    id: 'ring',
    name: 'The Crowned Ring',
    blurb: 'Every hall on a ring round a lake, a ridge between each pair of neighbours: free for all, or in teams.',
    min: 3,
    max: 8,
    theme: 'forest',
    generate: (map, seed, sides, layout) => generateRealm(map, seed, sides, layout),
  },
  {
    id: 'moot',
    name: 'The Moot',
    blurb: 'Two against two on an open field round the Moot Hill: allies share a back pocket, and the dry woods catch fire.',
    min: 4,
    max: 4,
    sides: 2,
    theme: 'forest',
    generate: (map, seed, _sides, layout) => generateMoot(map, seed, layout),
  },
];

export const mapById = (id: string | undefined): MapInfo | undefined => MAPS.find((m) => m.id === id);

/** The map a match plays: `id` if it holds this many players, else the first that does (clamped to what the maps hold). */
export function mapFor(players: number, id?: MapId): MapInfo {
  const m = mapById(id);
  if (m && players >= m.min && players <= m.max) return m;
  return MAPS.find((m) => players >= m.min && players <= m.max) ?? (players < 2 ? MAPS[0] : MAPS[MAPS.length - 1]);
}
