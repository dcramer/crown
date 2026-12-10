/**
 * The determinism check's staged games for the maps for many players (docs/MAPS.md), one per map: every seat
 * filled, the clock put on to just before the map's twist, and two bands of soldiers marching through it as it
 * happens (the Tithe Wall coming down, a causeway flooding under them, a stair shutting on them, the Hearthmouth
 * spilling). Each is played once as the first side and once as the last; anything the sim decides from this
 * machine's view shows up as a mismatch.
 */
import type { Game, GameOptions } from './core/Game';
import { moveCmd } from './core/Commands';
import { ALL_FACTIONS, type Team } from './core/defs';
import { tc } from './world/GameMap';
import { DAY } from './core/Weather';
import { SLIDE, SLUICE, TRUCE } from './core/Shifts';
import { mapById, type MapId } from './world/maps';
import { dcos, dsin } from './core/dmath';

type P = [number, number];
/** Tile `r` from the middle, `deg` round from the south (the specs' own `pol`). */
const pol = (r: number, deg: number): P => {
  const a = Math.PI / 2 + (deg * Math.PI) / 180;
  return [128 + dcos(a) * r, 128 + dsin(a) * r];
};

interface Case {
  map: MapId;
  name: string;
  /** The clock when the staged game starts. */
  time: number;
  /** Two bands: side, where it waits, where it marches (tiles). */
  bands: [Team, P, P][];
  /** Seconds in: march; and, if set, put the clock on to this then (a second change under them). */
  march: number;
  later?: [number, number];
  alliances?: number[];
}

const CASES: Case[] = [
  // (the third band stands at the hill's Muster Stone and takes it as the wall comes down, so the north bleeds: Muster.ts)
  { map: 'tithe', name: 'Tithefields: the Tithe Wall comes down between two bands, and a third takes a Muster Stone', time: TRUCE.ends - 8, bands: [[0, [104, 140], [104, 114]], [4, [104, 114], [104, 140]], [1, [122, 138], [128, 133]]], march: 10, alliances: [0, 0, 0, 0, 1, 1, 1, 1] },
  {
    map: 'wheel',
    name: 'Wheelfen: both causeways drain and flood under two bands, and a third walks through Wild Bitterium',
    time: SLUICE.first - 4,
    // (the third through the south-west corner's field toward its first hall's ford: bitterium.ts)
    bands: [[0, [106, 150], [150, 106]], [4, [106, 106], [150, 150]], [1, [62, 168], [76, 154]]],
    march: 6,
    later: [24, SLUICE.first + SLUICE.bell - 3],
    alliances: [0, 0, 0, 0, 1, 1, 1, 1],
  },
  {
    map: 'sherds',
    name: 'Sherds: a stair shuts on two bands crossing it, and a Watching Stone is held and fought over',
    time: SLIDE.first - 9,
    // (the last two: a band holds the stone west of the south shard's ramp head, and another comes for it)
    bands: [[0, [67, 178], [54, 156]], [2, [54, 156], [67, 178]], [4, [123, 189], [123, 187]], [1, [134, 190], [123, 187]]],
    march: 1,
    alliances: [0, 0, 1, 1, 2, 2],
  },
  { map: 'hearth', name: 'Hearthmouth: the pit spills at nightfall on a fight in the crater', time: DAY.day + DAY.dusk - 6, bands: [[0, pol(26, 0), pol(26, 180)], [4, pol(26, 180), pol(26, 0)]], march: 2 },
];

/** The games to play: options, the staging, and the drive, for each map. */
export function largeCases(seed: number) {
  return CASES.map((c) => {
    const info = mapById(c.map)!;
    const sides = Array.from({ length: info.max }, (_, i) => ALL_FACTIONS[i % ALL_FACTIONS.length]);
    const opts: GameOptions = { faction: sides[0], enemyFaction: sides[1], sides, alliances: c.alliances, difficulty: 'normal', spectate: false, online: true, seed, map: c.map };
    const stage = (g: Game) => {
      g.time = c.time;
      for (const [t, [x, z]] of c.bands)
        for (let i = 0; i < 8; i++) {
          const p = g.landNear(tc(x) + ((i % 4) - 1.5) * 2, tc(z) + Math.floor(i / 4) * 2, 6);
          if (p) g.spawnUnit(i % 3 ? 'melee' : 'ranged', t, g.players[t].faction, p.x, p.z);
        }
    };
    const drive = (g: Game) => {
      const f = g.frameNo;
      if (f === c.march * 60)
        for (const [t, , [x, z]] of c.bands) g.apply(t, moveCmd(g.players[t].units.filter((u) => !u.dead && !u.isWorker), tc(x), tc(z), 'attackMove'));
      if (c.later && f === c.later[0] * 60) g.time = c.later[1];
    };
    return { name: c.name, opts, stage, drive, last: (sides.length - 1) as Team };
  });
}
