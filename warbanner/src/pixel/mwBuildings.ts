/**
 * Buildings composed from MiniWorld pieces. The pack's buildings are one or two
 * tiles; Warcraft-sized footprints (2–4 tiles) are filled by arranging several
 * pieces into a compound: keep + houses + market for a town hall, tents and a drill
 * yard for a war camp, and so on. `$` in a sheet name is the team colour.
 */
import type { BuildingKey, Faction } from '../core/defs';
import { BUILDINGS } from '../core/defs';
import { Pix, hash2 } from './Pix';
import { crop, flipX, sheet, teamed, tint } from './mw';
import { heroFor } from './hero';

export type Stage = 'site' | 'frame' | 'built';
export function BUILDING_STAGES(k: BuildingKey): Stage[] {
  return k === 'goldmine' || k === 'oilpatch' ? ['built'] : ['site', 'frame', 'built'];
}

/** [sheet, sx, sy, w, h, dx, dy, flip?] — dx/dy relative to the footprint's top-left. */
type Piece = [string, number, number, number, number, number, number, boolean?];
export interface Recipe {
  /** Pixels the art rises above the footprint. */
  top: number;
  pieces: Piece[];
  emitters?: { x: number; y: number; kind: 'smoke' | 'fire' | 'magic' | 'steam' }[];
}

const c16 = (s: string, col: number, row: number, dx: number, dy: number, flip = false): Piece => [s, col * 16, row * 16, 16, 16, dx, dy, flip];
const ORC = 'orc-buildings';
const o16 = (col: number, row: number, dx: number, dy: number, flip = false) => c16(ORC, col, row, dx, dy, flip);

const CROWN: Partial<Record<BuildingKey, Recipe>> = {
  farm: { top: 2, pieces: [c16('$-houses', 0, 1, 0, -2), c16('wheat', 3, 0, 16, 0), c16('wheat', 2, 0, 0, 16), c16('wheat', 3, 0, 16, 16)], emitters: [{ x: 4, y: -2, kind: 'smoke' }] },
  hall: {
    top: 14,
    pieces: [c16('$-tower', 0, 0, 24, -14), c16('$-houses', 1, 1, 0, 4), c16('$-houses', 2, 2, 48, 4), ['$-keep', 32, 0, 32, 32, 16, -8], c16('$-market', 0, 0, 0, 26), c16('$-market', 2, 1, 48, 26), c16('$-huts', 1, 0, 2, 46), c16('$-well', 0, 0, 24, 30), c16('$-huts', 3, 0, 46, 46), c16('$-taverns', 1, 1, 24, 46)],
    emitters: [{ x: 6, y: 4, kind: 'smoke' }],
  },
  keep: {
    top: 10,
    pieces: [c16('$-tower', 1, 1, 0, -2), c16('$-tower', 1, 1, 48, -2), ['$-keep', 0, 0, 32, 32, 16, -10], c16('$-tower', 1, 4, 0, 14), c16('$-tower', 1, 4, 48, 14), c16('$-houses', 0, 2, 0, 32), c16('$-market', 1, 0, 16, 32), c16('$-market', 2, 0, 32, 32), c16('$-houses', 2, 3, 48, 32), c16('$-tower', 0, 3, 0, 48), c16('$-tower', 1, 3, 16, 48), c16('$-tower', 1, 3, 32, 48), c16('$-tower', 2, 3, 48, 48)],
  },
  castle: {
    top: 12,
    pieces: [c16('$-tower', 0, 3, 0, -8), c16('$-tower', 1, 3, 16, -8), c16('$-tower', 1, 3, 32, -8), c16('$-tower', 2, 3, 48, -8), ['$-keep', 64, 0, 32, 32, 16, -2], ['$-keep', 64, 32, 32, 32, 16, 18], c16('$-tower', 0, 4, 0, 8), c16('$-tower', 2, 4, 48, 8), c16('$-tower', 0, 4, 0, 24), c16('$-tower', 2, 4, 48, 24), c16('$-tower', 0, 5, 0, 40), c16('$-tower', 2, 5, 48, 40)],
  },
  barracks: {
    top: 12,
    pieces: [c16('$-tower', 0, 1, 32, -12), c16('$-barracks', 1, 0, 0, -6), c16('$-barracks', 2, 0, 16, -4), c16('$-barracks', 3, 0, 32, -6), c16('$-barracks', 1, 4, 0, 10), c16('$-barracks', 2, 4, 16, 10), c16('$-barracks', 3, 4, 32, 10), c16('$-barracks', 1, 3, 0, 30), c16('$-barracks', 3, 2, 16, 30), c16('$-barracks', 1, 3, 32, 30, true)],
  },
  mill: { top: 6, pieces: [c16('$-resources', 0, 2, 0, -4), c16('$-resources', 1, 1, 16, -6), c16('$-resources', 2, 2, 32, -4), c16('$-resources', 1, 2, 0, 14), c16('$-docks', 1, 0, 16, 16), c16('$-docks', 1, 1, 32, 16), c16('trees', 0, 0, 2, 32), c16('trees', 0, 0, 12, 34), c16('$-docks', 3, 0, 30, 32)] },
  smith: {
    top: 6,
    pieces: [c16('$-workshops', 0, 0, 0, -4), c16('$-workshops', 1, 1, 16, -4), c16('$-workshops', 2, 0, 32, -4), c16('$-resources', 1, 3, 0, 14), c16('$-workshops', 0, 1, 16, 14), c16('$-resources', 2, 3, 32, 14), c16('chests', 0, 0, 4, 32), c16('signs', 0, 0, 20, 32), c16('chests', 0, 0, 34, 32)],
    emitters: [{ x: 8, y: 14, kind: 'fire' }, { x: 26, y: -4, kind: 'smoke' }],
  },
  stables: { top: 6, pieces: [c16('$-taverns', 0, 0, 0, -4), c16('$-taverns', 1, 0, 16, -4), c16('$-taverns', 2, 0, 32, -4), c16('$-barracks', 1, 2, 0, 14), c16('$-barracks', 2, 2, 16, 14), c16('$-barracks', 1, 2, 32, 14, true), ['horse', 0, 0, 32, 32, 4, 12], ['horse', 0, 64, 32, 32, 22, 18]] },
  arcane: {
    top: 18,
    pieces: [c16('$-chapels', 2, 1, 0, 4), c16('$-tower', 0, 1, 16, -18), c16('$-tower', 1, 4, 16, -2), c16('$-tower', 1, 4, 16, 14), c16('$-chapels', 2, 1, 32, 4, true), c16('$-well', 1, 1, 4, 30), c16('$-market', 1, 2, 16, 30), c16('$-well', 1, 1, 30, 30)],
    emitters: [{ x: 24, y: -14, kind: 'magic' }],
  },
  aviary: { top: 12, pieces: [c16('$-taverns', 0, 2, 0, -2), c16('$-tower', 0, 1, 16, -12), c16('$-tower', 1, 4, 16, 4), c16('$-taverns', 2, 2, 32, -2), ['dragon-yellow', 0, 0, 32, 32, 8, 16], c16('$-barracks', 1, 2, 0, 30), c16('$-barracks', 1, 2, 32, 30, true)] },
  shipyard: { top: 4, pieces: [c16('$-docks', 0, 0, 0, -4), c16('$-docks', 2, 0, 16, -4), c16('$-docks', 0, 1, 32, -4), c16('$-docks', 1, 0, 0, 12), c16('$-docks', 1, 0, 16, 12), c16('$-docks', 1, 1, 32, 12), c16('$-docks', 3, 0, 0, 28), c16('$-docks', 3, 1, 32, 28), ['$-ship', 0, 0, 32, 32, 8, 18]] },
  oilrig: { top: 14, pieces: [c16('$-docks', 1, 0, 0, 16), c16('$-docks', 1, 1, 16, 16), c16('$-docks', 1, 0, 32, 16), c16('$-docks', 3, 0, 0, 0), c16('$-docks', 3, 1, 32, 0), c16('tower2-wood', 0, 0, 16, -14), c16('tower2-wood', 0, 1, 16, 2), c16('$-resources', 0, 3, 8, 30), c16('$-resources', 2, 3, 26, 30)], emitters: [{ x: 24, y: 30, kind: 'steam' }] },
  tower: { top: 14, pieces: [c16('tower2-wood', 0, 0, 8, -14), c16('tower2-wood', 0, 1, 8, 2), c16('signs', 1, 0, 0, 16), c16('chests', 0, 0, 20, 18)] },
  guardtower: { top: 16, pieces: [c16('$-tower', 0, 1, 8, -16), c16('$-tower', 1, 4, 8, 0), c16('$-tower', 1, 5, 8, 14)] },
  cannontower: { top: 16, pieces: [c16('$-tower', 1, 1, 8, -16), c16('$-tower', 1, 4, 8, 0), c16('$-tower', 1, 5, 8, 14), c16('$-resources', 0, 3, 0, 18)] },
  workshop: { top: 6, pieces: [c16('$-workshops', 0, 2, 0, -4), c16('$-workshops', 1, 2, 16, -4), c16('$-workshops', 2, 2, 32, -4), c16('$-workshops', 2, 1, 0, 14), c16('$-resources', 1, 3, 16, 14), c16('$-workshops', 1, 0, 32, 14), c16('chests', 0, 0, 6, 32), c16('signs', 2, 0, 22, 32)], emitters: [{ x: 22, y: -4, kind: 'smoke' }] },
  chapel: { top: 8, pieces: [c16('$-chapels', 0, 1, 0, -6), c16('$-chapels', 1, 1, 16, -8), c16('$-chapels', 2, 1, 32, -6), c16('$-chapels', 0, 0, 0, 10), c16('$-chapels', 1, 0, 16, 10), c16('$-chapels', 2, 0, 32, 10), c16('tombstones', 0, 0, 4, 30), c16('$-well', 2, 1, 16, 30), c16('tombstones', 1, 0, 30, 30)] },
  refinery: { top: 6, pieces: [c16('$-resources', 0, 3, 0, -2), c16('$-resources', 1, 3, 16, -4), c16('$-resources', 0, 3, 32, -2), c16('$-docks', 2, 0, 0, 14), c16('$-workshops', 2, 2, 16, 14), c16('$-docks', 2, 1, 32, 14), c16('$-docks', 1, 0, 0, 30), c16('$-docks', 1, 1, 16, 30), c16('$-docks', 1, 0, 32, 30)], emitters: [{ x: 24, y: -2, kind: 'smoke' }] },
  foundry: { top: 6, pieces: [c16('$-resources', 2, 3, 0, -4), c16('$-workshops', 0, 1, 16, -4), c16('$-resources', 1, 3, 32, -4), c16('$-workshops', 1, 2, 0, 14), c16('$-barracks', 3, 4, 16, 14), c16('$-workshops', 2, 2, 32, 14), c16('$-docks', 1, 0, 0, 30), c16('$-docks', 1, 1, 16, 30), c16('$-docks', 1, 0, 32, 30)], emitters: [{ x: 8, y: -2, kind: 'fire' }, { x: 40, y: -4, kind: 'smoke' }] },
};

const HORN: Partial<Record<BuildingKey, Recipe>> = {
  farm: { top: 2, pieces: [o16(1, 4, 0, -2), o16(2, 10, 16, 0), o16(7, 8, 0, 16), o16(3, 10, 16, 16)] },
  hall: { top: 14, pieces: [o16(4, 10, 24, -14), o16(2, 4, 0, 4), o16(3, 4, 48, 4), [ORC, 0, 0, 32, 32, 16, -8], o16(6, 6, 24, 24), o16(1, 5, 0, 24), o16(4, 5, 48, 24), o16(5, 10, 6, 44), o16(6, 6, 24, 44), o16(7, 10, 42, 44)], emitters: [{ x: 8, y: 6, kind: 'smoke' }] },
  keep: { top: 10, pieces: [o16(0, 8, 0, -4), o16(0, 8, 48, -4, true), [ORC, 64, 0, 32, 32, 16, -10], o16(2, 6, 0, 16), o16(3, 6, 48, 16), o16(6, 5, 0, 36), o16(7, 6, 24, 30), o16(6, 5, 48, 36), o16(5, 10, 16, 48), o16(5, 10, 34, 48)] },
  castle: { top: 12, pieces: [o16(4, 10, 0, -10), o16(4, 10, 48, -10, true), [ORC, 96, 32, 32, 32, 16, -12], o16(4, 6, 0, 8), o16(4, 6, 48, 8), o16(6, 5, 0, 28), o16(7, 5, 16, 22), o16(7, 5, 32, 22, true), o16(6, 5, 48, 28), o16(6, 10, 8, 44), o16(7, 6, 24, 42), o16(5, 10, 40, 44)] },
  barracks: { top: 10, pieces: [o16(4, 8, 16, -10), o16(0, 8, 0, -6), o16(3, 8, 32, -4), o16(1, 10, 0, 12), o16(2, 10, 16, 12), o16(3, 10, 32, 12), o16(5, 6, 0, 30), o16(6, 5, 16, 30), o16(5, 6, 32, 30)] },
  mill: { top: 4, pieces: [o16(0, 9, 0, -4), o16(3, 9, 16, -4), o16(4, 9, 32, -4), o16(6, 7, 0, 14), o16(5, 8, 16, 14), o16(6, 7, 32, 14), c16('trees', 0, 0, 4, 32), c16('pines', 0, 0, 16, 32), c16('trees', 0, 0, 28, 32)] },
  smith: { top: 6, pieces: [o16(5, 4, 0, -4), o16(6, 4, 16, -4), o16(7, 4, 32, -4), o16(1, 9, 0, 14), o16(0, 7, 16, 14), o16(2, 9, 32, 14), o16(6, 6, 16, 32)], emitters: [{ x: 24, y: 18, kind: 'fire' }, { x: 8, y: -4, kind: 'smoke' }] },
  stables: { top: 4, pieces: [o16(1, 4, 0, -4), o16(5, 7, 16, -4), o16(1, 4, 32, -4, true), o16(2, 10, 0, 14), o16(3, 10, 16, 14), o16(2, 10, 32, 14, true), ['mammoth', 0, 32, 16, 16, 8, 18], ['mammoth', 0, 48, 16, 16, 26, 24]] },
  arcane: { top: 6, pieces: [o16(5, 10, 0, -4), o16(6, 10, 16, -6), o16(7, 10, 32, -4), o16(0, 7, 0, 14), o16(1, 7, 16, 14), o16(0, 7, 32, 14), o16(6, 6, 16, 30)], emitters: [{ x: 24, y: 16, kind: 'magic' }] },
  aviary: { top: 8, pieces: [o16(0, 8, 0, -6), o16(4, 7, 16, 0), o16(0, 8, 32, -6, true), ['dragon-red', 0, 0, 32, 32, 8, 6], o16(7, 8, 0, 32), o16(7, 8, 32, 32)] },
  shipyard: { top: 4, pieces: [o16(1, 9, 0, -4), o16(5, 7, 16, -4), o16(2, 9, 32, -4), c16('red-docks', 1, 0, 0, 12), c16('red-docks', 1, 1, 16, 12), c16('red-docks', 1, 0, 32, 12), c16('red-docks', 3, 0, 0, 28), c16('red-docks', 3, 1, 32, 28), ['$-ship', 0, 0, 32, 32, 8, 18]] },
  oilrig: { top: 12, pieces: [c16('red-docks', 1, 0, 0, 16), c16('red-docks', 1, 1, 16, 16), c16('red-docks', 1, 0, 32, 16), o16(4, 10, 16, -12), o16(4, 11, 16, 2), o16(1, 7, 4, 30), o16(2, 7, 28, 30)] },
  tower: { top: 14, pieces: [o16(4, 10, 8, -14), o16(4, 11, 8, 2)] },
  guardtower: { top: 16, pieces: [o16(2, 8, 8, -16), o16(4, 6, 8, 0), o16(6, 5, 8, 14)] },
  cannontower: { top: 16, pieces: [o16(4, 8, 8, -16), o16(3, 6, 8, 0), o16(0, 7, 8, 14)] },
  workshop: { top: 4, pieces: [o16(0, 9, 0, -4), o16(1, 9, 16, -4), o16(3, 9, 32, -4), o16(0, 7, 0, 14), o16(1, 7, 16, 14), o16(3, 7, 32, 14), o16(7, 8, 0, 32), o16(7, 8, 32, 32)], emitters: [{ x: 8, y: 16, kind: 'steam' }, { x: 24, y: 16, kind: 'smoke' }] },
  chapel: { top: 6, pieces: [o16(5, 11, 0, -4), o16(7, 10, 16, -6), o16(6, 11, 32, -4), o16(6, 6, 16, 12), o16(5, 10, 0, 14), o16(5, 10, 32, 14, true), o16(7, 6, 16, 30)] },
  refinery: { top: 4, pieces: [o16(1, 7, 0, -2), o16(5, 7, 16, -4), o16(2, 7, 32, -2), o16(4, 7, 0, 14), o16(3, 7, 16, 14), o16(4, 7, 32, 14), c16('red-docks', 1, 0, 0, 30), c16('red-docks', 1, 1, 16, 30), c16('red-docks', 1, 0, 32, 30)], emitters: [{ x: 24, y: 16, kind: 'smoke' }] },
  foundry: { top: 6, pieces: [o16(5, 4, 0, -4), o16(0, 9, 16, -4), o16(6, 4, 32, -4), o16(7, 4, 0, 14), o16(2, 9, 16, 14), o16(5, 4, 32, 14), c16('red-docks', 1, 0, 0, 30), c16('red-docks', 1, 1, 16, 30), c16('red-docks', 1, 0, 32, 30)], emitters: [{ x: 8, y: -2, kind: 'fire' }, { x: 40, y: -2, kind: 'smoke' }] },
};

const NEUTRAL: Partial<Record<BuildingKey, Recipe>> = {
  goldmine: {
    top: 8,
    pieces: [['cliff', 82, 40, 28, 24, 10, -8], c16('cliff', 3, 0, 0, 4), c16('cliff', 4, 0, 32, 4), c16('cliff', 3, 0, 16, 0, true), c16('cliff', 4, 1, 0, 18), c16('cliff', 3, 1, 16, 18), c16('cliff', 4, 1, 32, 18, true), c16('cave', 0, 0, 0, 32), c16('red-resources', 0, 4, 16, 33), c16('cave', 0, 1, 32, 32)],
  },
};

/** Farms vary by plot so a field of them doesn't tile. */
function farmVariant(f: Faction, v: number): Recipe {
  v = ((v % 3) + 3) % 3;
  if (f === 'crown') {
    const house = [c16('$-houses', 0, 1, 0, -2), c16('$-houses', 1, 1, 16, -2), c16('$-houses', 2, 1, 0, -2)][v];
    const wheat = [[3, 2, 3], [2, 3, 3], [3, 3, 1]][v];
    const spots = v === 1 ? [[0, 0], [0, 16], [16, 16]] : [[16, 0], [0, 16], [16, 16]];
    return { top: 2, pieces: [house, ...spots.map(([x, y], i) => c16('wheat', wheat[i], 0, x, y))], emitters: [{ x: v === 1 ? 20 : 4, y: -2, kind: 'smoke' }] };
  }
  const hut = [o16(1, 4, 0, -2), o16(2, 4, 16, -2), o16(0, 4, 0, -2)][v];
  const pen = v === 1 ? [o16(3, 10, 0, 0), o16(7, 8, 0, 16), o16(2, 10, 16, 16)] : v === 2 ? [o16(2, 10, 16, 0), o16(3, 10, 0, 16), o16(7, 8, 16, 16)] : [o16(2, 10, 16, 0), o16(7, 8, 0, 16), o16(3, 10, 16, 16)];
  return { top: 2, pieces: [hut, ...pen] };
}

export function recipe(f: Faction, k: BuildingKey): Recipe | null {
  if (k === 'oilpatch' || k === 'wall') return null;
  return NEUTRAL[k] ?? (f === 'crown' ? CROWN[k] : HORN[k]) ?? null;
}

function piece(p: Piece, team: number): Pix {
  const name = p[0].replace('$', team === 1 ? 'red' : 'cyan');
  let src = sheet(name);
  const redOnly = name === ORC || name === 'dragon-red' || name === 'red-docks';
  let pix = crop(src, p[1], p[2], p[3], p[4]);
  if (redOnly && name !== 'red-docks') pix = teamed(pix, team);
  if (p[7]) pix = flipX(pix);
  void src;
  src = pix;
  return src;
}

/** Paint a building stage. Canvas: footprint (size×16 square) plus `top` px above. */
export function paintMW(f: Faction, k: BuildingKey, stage: 'site' | 'frame' | 'built', team: number, links = 0): { pix: Pix; top: number } {
  const size = BUILDINGS[k].size;
  const S = size * 16;
  if (k === 'wall') return { pix: wallPiece(f, links, team, stage), top: 2 };
  if (k === 'oilpatch') return { pix: oilSlick(), top: 0 };
  const hero = heroFor(f, k);
  if (hero && stage !== 'site') {
    let pix = teamed(hero.draw(), team);
    if (stage === 'frame') {
      // half-raised: only the lower half stands, wrapped in scaffold planks
      pix = pix.clone();
      const cut = Math.floor(pix.h * 0.55);
      for (let y = 0; y < cut; y++) for (let x = 0; x < pix.w; x++) pix.px[y * pix.w + x] = 0;
      const scaf = crop(sheet('red-docks'), 48, 0, 16, 16);
      for (let x = 0; x < size; x++) pix.blit(scaf, x * 16, cut - 8);
      pix = tint(pix, 0.85);
    }
    return { pix, top: hero.top };
  }
  const r = k === 'farm' ? farmVariant(f, links) : recipe(f, k)!;
  const pix = new Pix(S, S + r.top);
  if (stage === 'site') {
    // staked-out plot: plank floor and a few crates
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) if (hash2(x, y, 3) < 0.55) pix.blit(crop(sheet('red-docks'), 16, 0, 16, 16), x * 16, r.top + y * 16);
    pix.blit(crop(sheet('chests'), 0, 0, 16, 16), S - 16, r.top + S - 16);
    pix.blit(crop(sheet('signs'), 0, 0, 16, 16), 0, r.top + S - 16);
    return { pix, top: r.top };
  }
  if (k !== 'farm' && k !== 'goldmine' && k !== 'oilrig') plinth(pix, f, S, r.top);
  r.pieces.forEach((p, i) => {
    // back-row pieces step up and down a few pixels so a row of roofs isn't a flat repeat
    const back = p[6] < 2 && p[3] === 16;
    const lift = back ? [0, 3, 1, 2][(i + k.length) % 4] : 0;
    pix.blit(piece(p, team), p[5], r.top + p[6] - lift);
  });
  if (stage === 'built' && size >= 3 && k !== 'goldmine') {
    // team banners on the back corners break the tiled symmetry and say who owns it
    const flag = bannerPix(f, team);
    pix.blit(flag, 0, Math.max(0, r.top - 6));
    if (size >= 4 || hash2(size, k.length, 5) > 0.5) pix.blit(flipX(flag), S - flag.w, Math.max(0, r.top - 4));
  }
  if (stage === 'frame') {
    // half-raised: the upper part is still bare scaffolding
    const cut = Math.floor(pix.h * 0.5);
    const scaf = crop(sheet('red-docks'), 48, 0, 16, 16);
    for (let y = 0; y < cut; y++) for (let x = 0; x < pix.w; x++) pix.px[y * pix.w + x] = 0;
    for (let x = 0; x < size; x++) pix.blit(scaf, x * 16, cut - 8);
    return { pix: tint(pix, 0.85), top: r.top };
  }
  return { pix, top: r.top };
}

/**
 * A raised platform under the whole compound — flagstones for the Crown, packed
 * earth and planks for the Horn — so the pieces read as one walled building.
 */
function plinth(pix: Pix, f: Faction, S: number, top: number) {
  const crown = f === 'crown';
  const base = crown ? 0xb1b1b1 : 0xd3a061,
    joint = crown ? 0x818181 : 0xbc8b4d,
    lit = crown ? 0xd4d4d4 : 0xe2ad6e,
    side = crown ? 0x515151 : 0x93674d,
    ink = 0x171717;
  const x0 = 1,
    x1 = S - 2,
    y0 = top + 3,
    y1 = top + S - 1;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      // cut the corners for a softer silhouette
      const cx = Math.min(x - x0, x1 - x),
        cy = Math.min(y - y0, y1 - y);
      if (cx + cy < 2) continue;
      let c = base;
      if (y >= y1 - 2) c = side; // the platform's front face
      else if (crown) {
        const row = Math.floor((y - y0) / 4);
        const off = (row & 1) * 3;
        if ((y - y0) % 4 === 3 || (x + off) % 6 === 0) c = joint;
        else if ((y - y0) % 4 === 0 && hash2(Math.floor((x + off) / 6), row, 7) > 0.5) c = lit;
      } else {
        if ((x - x0) % 5 === 0) c = joint;
        else if (hash2(x, y, 9) < 0.06) c = lit;
      }
      if (cx === 0 || cy === 0 || cx + cy === 2) c = ink;
      pix.set(x, y, c);
    }
}

const BANNER_KEY: Record<string, number> = { k: 0x171717, p: 0x93674d, r: 0xbc4e4e, R: 0xa43434, y: 0xe8c560, w: 0xf4f4f4 };
const CROWN_BANNER = ['.k......', 'kpkkkkk.', '.pkrrrrk', '.pkryyRk', '.pkrrrrk', '.pkrryRk', '.pkrrRk.', '.pkrRk..', '.pkkk...', '.pk.....', '.pk.....', 'kpk.....'];
const HORN_BANNER = ['.k......', 'kpkkkkk.', '.pkrrrrk', '.pkrwwRk', '.pkwkwRk', '.pkrwwRk', '.pkRrRRk', '.pkRkRk.', '.pkk.kk.', '.pk.....', '.pk.....', 'kpk.....'];
function bannerPix(f: Faction, team: number): Pix {
  const p = new Pix(8, 12);
  p.stamp(0, 0, f === 'crown' ? CROWN_BANNER : HORN_BANNER, BANNER_KEY);
  return teamed(p, team);
}

function wallPiece(f: Faction, links: number, team: number, stage: string): Pix {
  // N=1 E=2 S=4 W=8
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  let p: Pix;
  if (f === 'crown') {
    const col = w && e ? 1 : e ? 0 : w ? 2 : 1;
    const row = n && s ? 4 : s ? 3 : n ? 5 : 4;
    p = crop(sheet(team === 1 ? 'red-tower' : 'cyan-tower'), col * 16, row * 16, 16, 16);
  } else {
    p = (n || s) && !(e || w) ? crop(sheet('spearwall'), 32, 16, 16, 16) : crop(sheet('spearwall'), ((links * 7) % 3) * 16, 0, 16, 16);
  }
  const out = new Pix(16, 18);
  out.blit(p, 0, 2);
  return stage === 'built' ? out : tint(out, 0.75);
}

function oilSlick(): Pix {
  // a seep of dark oil spreading on the water: brown-black with a rainbow sheen, not a hole
  const p = new Pix(48, 48);
  p.ellipse(24, 24, 15, 10, 0x2b2420);
  p.ellipse(22, 23, 11, 7, 0x1a1512);
  p.ellipse(31, 27, 5, 3, 0x2b2420);
  p.ellipse(15, 28, 4, 3, 0x2b2420);
  const sheen = [0x8a5ab8, 0x4e88c8, 0x5ab878, 0xd8b850];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) p.set(16 + i * 4 + j, 20 + i, sheen[i]);
  for (const [x, y] of [[20, 22], [21, 22], [27, 25]]) p.set(x, y, 0xe0e8f0);
  return p;
}

export const MW_TOP = (f: Faction, k: BuildingKey) => (k === 'wall' ? 2 : k === 'oilpatch' ? 0 : heroFor(f, k)?.top ?? recipe(f, k)?.top ?? 0);
export const mwEmitters = (f: Faction, k: BuildingKey) => heroFor(f, k)?.emitters ?? recipe(f, k)?.emitters ?? [];
