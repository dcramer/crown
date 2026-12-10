/**
 * The maps, how many players each holds, and how each is painted. A match plays `GameOptions.map`, or, when that
 * is absent, the first map that holds its player count: two play the Sundered Vale, three to eight the Crowned
 * Ring (n-fold, so every seat is alike). Each match also draws its own layout of expansions from its seed
 * (`GameOptions.layout`); the land itself stays as tuned. docs/MAPS.md has the plan.
 *
 * To add a map: a generator `(map, seed, sides, layout)` (a two-sided map is a `DuelSpec` for duel.ts), and an
 * entry here. Menus and the lobby read `MAPS` and `mapFor`; `mapLayout` (GameMap.ts) draws one without a game.
 */
import { Ground, type GameMap } from './GameMap';
import type { ShiftKind } from '../core/Shifts';
import { generateVale } from './mapgen';
import { generateRealm } from './realm';
import { generateWinterfold } from './winterfold';
import { generateDrownedMarch } from './drownedmarch';
import { generateCinderwaste } from './cinderwaste';
import { generateHollowcrown } from './hollowcrown';
import { generateMoot } from './moot';
import { generateLongIce } from './longice';
import { generateMirefields } from './mirefields';
import { generateTithefields } from './tithefields';
import { generateWheelfen } from './wheelfen';
import { generateHearthmouth } from './hearthmouth';
import { generateSherds } from './sherds';

export type MapId = 'vale' | 'winter' | 'march' | 'waste' | 'crown' | 'ring' | 'moot' | 'longice' | 'mire' | 'tithe' | 'wheel' | 'hearth' | 'sherds';
/** A terrain theme: the palette the land is painted in (src/pixel/terrainPalette.ts THEMES). */
export type Theme = 'forest' | 'winter' | 'swamp' | 'wasteland' | 'autumn' | 'volcanic';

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
  /** Made for every side on its own: offered for free for all only, never for teams (src/world/modes.ts). */
  ffa?: boolean;
  /**
   * The map's own features (docs/MAP-HOMAGES.md), each with an id the tools can switch off (`GameOptions.featuresOff`,
   * `tools/matrix.mjs --maps waste:-vents`), so a feature is measured against its own absence on the same seeds.
   */
  features?: readonly MapFeature[];
  generate(map: GameMap, seed: number, sides: number, layout: number): void;
}

export interface MapFeature {
  id: string;
  name: string;
  /** Take the feature off a freshly generated map, leaving the land as it is. */
  off(map: GameMap): void;
}

/**
 * Take a kind of shifting ground off a map: its tiles stay as generated (the mere open water, the tide's fords and
 * the frozen river walkable) and never change.
 */
/** The Black Seeps out of the ley sites they joined (drownedmarch.ts). */
const dropSeeps = (map: GameMap) => {
  for (const s of map.seeps) map.leys.splice(map.leys.findIndex((l) => l.tx === s.tx && l.tz === s.tz), 1);
  map.seeps.length = 0;
};
const dropShifts = (map: GameMap, kind: ShiftKind) => {
  for (let i = map.shifts.length - 1; i >= 0; i--) if (map.shifts[i].kind === kind) map.shifts.splice(i, 1);
};

/** Take the Rockfalls off a map: each slot is solid rock again, as the land was before it was cut. */
const fillRockfalls = (map: GameMap) => {
  for (const r of map.rocks) for (const i of r.cut) map.ground[i] = Ground.Rock;
  map.rocks.length = 0;
};

export const MAPS: readonly MapInfo[] = [
  {
    id: 'vale',
    name: 'The Sundered Vale',
    blurb: 'One against one across a river: plateau bases, three lanes, bridges that burn.',
    min: 2,
    max: 2,
    theme: 'forest',
    features: [
      { id: 'spring', name: 'the Mending Springs', off: (map) => void (map.springs.length = 0) },
      { id: 'doors', name: 'the Fold Doors', off: (map) => void (map.doors.length = 0) },
    ],
    generate: (map, seed, _sides, layout) => generateVale(map, seed, layout),
  },
  {
    id: 'winter',
    name: 'The Winterfold',
    blurb: 'One against one over a frozen ridge: two narrow gates, and a mere that freezes at nightfall.',
    min: 2,
    max: 2,
    theme: 'winter',
    // the StarCraft homage (docs/MAP-HOMAGES.md §6)
    features: [
      { id: 'mere', name: 'the freezing mere', off: (map) => dropShifts(map, 'mere') },
      { id: 'stones', name: 'the Watching Stones', off: (map) => void (map.stones.length = 0) },
      { id: 'rocks', name: 'the Rockfalls', off: fillRockfalls },
      { id: 'seams', name: 'the Bright Seams', off: (map) => void (map.seams.length = 0) },
    ],
    generate: (map, seed, _sides, layout) => generateWinterfold(map, seed, layout),
  },
  {
    id: 'march',
    name: 'The Drowned March',
    blurb: 'One against one in the fens: islands joined by fords the tide drowns every few minutes, and bridges that never do.',
    min: 2,
    max: 2,
    theme: 'swamp',
    features: [
      { id: 'tide', name: 'the tide', off: (map) => dropShifts(map, 'tide') },
      { id: 'seeps', name: 'the Black Seeps', off: (map) => dropSeeps(map) },
    ],
    generate: (map, seed, _sides, layout) => generateDrownedMarch(map, seed, layout),
  },
  {
    id: 'waste',
    name: 'The Cinderwaste',
    blurb: 'One against one on burnt open ground round a crater: the richest veins in the Scar, and vents that burst with little warning.',
    min: 2,
    max: 2,
    theme: 'wasteland',
    features: [
      { id: 'vents', name: 'the vents', off: (map) => void (map.vents.length = 0) },
      { id: 'tech', name: 'the Tar Derricks and Field Infirmaries', off: (map) => void (map.tech = false) },
      { id: 'crates', name: 'the strongboxes twice as often', off: (map) => void (map.crates = 1) },
      { id: 'bitterium', name: 'the Wild Bitterium', off: (map) => void (map.bitterium.length = 0) },
    ],
    generate: (map, seed, _sides, layout) => generateCinderwaste(map, seed, layout),
  },
  {
    id: 'crown',
    name: 'Hollowcrown',
    blurb: 'One against one round a great hill: the richest veins on its top, four ramps up, and a warg pack running the low road round its foot.',
    min: 2,
    max: 2,
    theme: 'forest',
    features: [
      { id: 'wargs', name: 'the warg run', off: (map) => void (map.run.length = 0) },
      { id: 'dens', name: 'the den grades', off: (map) => map.lairs.forEach((l) => delete l.grade) },
      { id: 'posts', name: 'the Hireling Posts', off: (map) => void (map.posts.length = 0) },
    ],
    generate: (map, seed, _sides, layout) => generateHollowcrown(map, seed, layout),
  },
  {
    id: 'ring',
    name: 'The Crowned Ring',
    blurb: 'Every hall on a ring round a lake, a ridge between each pair of neighbours: free for all, or in teams.',
    min: 3,
    max: 8,
    theme: 'forest',
    features: [
      { id: 'shrines', name: 'the Relic Shrines', off: (map) => void (map.shrines.length = 0) },
      { id: 'altars', name: 'the Wayside Altars', off: (map) => void (map.altars.length = 0) },
    ],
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
    features: [
      { id: 'fire', name: 'the dry woods', off: (map) => void (map.wildfire = false) },
      { id: 'shrines', name: 'the Relic Shrines', off: (map) => void (map.shrines.length = 0) },
      { id: 'boars', name: 'the Boar Wallows', off: (map) => void (map.wallows.length = 0) },
      { id: 'flocks', name: 'the Stray Flocks', off: (map) => void (map.flocks.length = 0) },
      { id: 'market', name: 'the Market Road', off: (map) => void (map.markets.length = 0) },
    ],
    generate: (map, seed, _sides, layout) => generateMoot(map, seed, layout),
  },
  {
    id: 'longice',
    name: 'The Long Ice',
    blurb: 'Two against two across a frozen river: the ice holds anywhere, just not under an army.',
    min: 4,
    max: 4,
    sides: 2,
    theme: 'winter',
    features: [
      { id: 'thin', name: 'the thin ice', off: (map) => dropShifts(map, 'thin') },
      { id: 'wrecks', name: 'the Old Battlefield', off: (map) => void (map.wrecks.length = 0) },
      {
        id: 'shallow',
        name: 'the Shallow Seams',
        off: (map) => {
          const gone = (v: { tx: number; tz: number }) => map.shallow.some((s) => s.tx === v.tx && s.tz === v.tz);
          for (let i = map.mines.length - 1; i >= 0; i--) if (gone(map.mines[i])) map.mines.splice(i, 1);
          map.shallow.length = 0;
        },
      },
    ],
    generate: (map, seed, _sides, layout) => generateLongIce(map, seed, layout),
  },
  {
    id: 'mire',
    name: 'The Mirefields',
    blurb: 'Three against three over a fen: one bridge, a few fords, marsh everywhere else, and bog lights that leave soldiers standing lost.',
    min: 6,
    max: 6,
    sides: 2,
    theme: 'swamp',
    features: [
      { id: 'wisps', name: 'the bog lights', off: (map) => void (map.wisps = 0) },
      { id: 'spring', name: 'the Mending Springs', off: (map) => void (map.springs.length = 0) },
      { id: 'pool', name: 'the Still Pools', off: (map) => void (map.pools.length = 0) },
      { id: 'flocks', name: 'the Stray Flocks', off: (map) => void (map.flocks.length = 0) },
    ],
    generate: (map, seed, _sides, layout) => generateMirefields(map, seed, layout),
  },
  {
    id: 'tithe',
    name: 'The Tithefields',
    blurb: 'Four against four, north against south: a team front with a gate for every hall, the harvest fields between, and a truce till the harvest is in.',
    min: 8,
    max: 8,
    theme: 'autumn',
    sides: 2,
    features: [
      { id: 'muster', name: 'the Muster Stones', off: (map) => void (map.musters.length = 0) },
      {
        id: 'bocage',
        name: 'the Bocage and Craters',
        // the old hedgerows of trees again, and no craters
        off: (map) => {
          for (let i = 0; i < map.banks.length; i++) if (map.banks[i]) [map.banks[i], map.trees[i]] = [0, 1];
          map.craters.fill(0);
        },
      },
    ],
    generate: (map, seed, sides, layout) => generateTithefields(map, seed, sides, layout),
  },
  {
    id: 'wheel',
    name: 'The Wheelfen',
    blurb: 'Four against four from the corners, allies across the fen: four rivers, and a wheel at the heart that joins one pair of corners at a time.',
    min: 8,
    max: 8,
    theme: 'swamp',
    sides: 2,
    features: [
      { id: 'tech', name: 'the Tar Derrick on the pier', off: (map) => void (map.derricks.length = 0) },
      { id: 'bitterium', name: 'the Wild Bitterium', off: (map) => void (map.bitterium.length = 0) },
    ],
    generate: (map, seed, sides, layout) => generateWheelfen(map, seed, sides, layout),
  },
  {
    id: 'hearth',
    name: 'The Hearthmouth',
    blurb: 'Eight for themselves, eight valleys round a pit of the Deep Hearth: the middle is rich, and its pit raids the strongest, then late in the war hunts the weakest.',
    min: 8,
    max: 8,
    theme: 'volcanic',
    ffa: true,
    features: [{ id: 'seams', name: 'the Bright Seams', off: (map) => void (map.seams.length = 0) }],
    generate: (map, seed, sides, layout) => generateHearthmouth(map, seed, sides, layout),
  },
  {
    id: 'sherds',
    name: 'The Sherds',
    blurb: 'Six halls on three shards of the old crust, two to a shard: the canyons between them slide shut by turns.',
    min: 6,
    max: 6,
    theme: 'wasteland',
    sides: 3,
    features: [{ id: 'stones', name: 'the Watching Stones', off: (map) => void (map.stones.length = 0) }],
    generate: (map, seed, sides, layout) => generateSherds(map, seed, sides, layout),
  },
];

export const mapById = (id: string | undefined): MapInfo | undefined => MAPS.find((m) => m.id === id);

/** The map a match plays: `id` if it holds this many players, else the first that does (clamped to what the maps hold). */
export function mapFor(players: number, id?: MapId): MapInfo {
  const m = mapById(id);
  if (m && players >= m.min && players <= m.max) return m;
  return MAPS.find((m) => players >= m.min && players <= m.max) ?? (players < 2 ? MAPS[0] : MAPS[MAPS.length - 1]);
}
