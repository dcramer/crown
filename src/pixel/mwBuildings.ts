/**
 * Buildings composed from MiniWorld pieces. The pack's buildings are one or two
 * tiles; Warcraft-sized footprints (2–4 tiles) are filled by arranging several
 * pieces into a compound: keep + houses + market for a town hall, tents and a drill
 * yard for a war camp, and so on. `$` in a sheet name is the team colour.
 */
import type { BuildingKey, Faction } from '../core/defs';
import { BUILDINGS } from '../core/defs';
import { weather } from './weather';
import { Pix, hash2 } from './Pix';
import { crop, flipX, sheet, teamed, tint } from './mw';
import { heroFor } from './hero';
import { FARM_TOP, WALL_TOP, farmSprite, wallSprite } from './hero/farms';
import { WILD_HERO, halfGrown, moonwellAt, seedMound, veinAt } from './hero/wild';
import { copingWall, sluiceWorksVein } from './hero/well';
import { RIME_HERO, frostPitVein, halfRaised, rimeSite } from './hero/rime';
import { COIN_HERO, PAVISE_TOP, paviseWall } from './hero/coin';
import { STRIKES, isStrike, struck, type Strike } from './hero/strike';
import { framed, siteSprite } from './hero/construction';
import { goldMineVein } from './hero/neutral';
import { mineWorksVein } from './hero/sites';
import { EMPIRE_TOP, empireArt, empireEmitters, empireOwnStage, empireWork } from './hero/empire';

/**
 * `thin` and `spent` are a gold vein's: running low, and worked out (a mine and its works). `wane`, `low`
 * and `dry` are a Moonwell's pool dimming as its store empties (Elms.ts `wellLook`). `strike1`..`strike3` are a
 * Company camp coming down to pack (hero/strike.ts).
 */
export type Stage = 'site' | 'frame' | 'built' | 'thin' | 'spent' | 'wane' | 'low' | 'dry' | Strike | Work;
/** A working building's motion, frames of its built art (Hero `work`), after every other stage. */
export type Work = 'work1' | 'work2' | 'work3';
export const WORKS: Work[] = ['work1', 'work2', 'work3'];
const isWork = (s: Stage): s is Work => s.startsWith('work');
const WELL_STAGES: Stage[] = ['built', 'wane', 'low', 'dry'];
/** Does this building strike its canvas when it packs (render/Looks.ts)? */
export const strikes = (f: string, k: BuildingKey) => f === 'coin' && !!COIN_HERO[k];

/** A working building's motion: how many frames it has beyond its built art, and whether it moves idle too. */
export function motionOf(f: Faction, k: BuildingKey): { n: number; always?: boolean } | null {
  const w = f === 'crown' ? empireWork(k) : heroFor(f, k)?.work;
  return w ? { n: Math.min(3, w.n), always: w.always } : null;
}

export function BUILDING_STAGES(k: BuildingKey, f?: Faction): Stage[] {
  const m = f && motionOf(f, k);
  return m ? [...stagesOf(k, f), ...WORKS.slice(0, m.n)] : stagesOf(k, f);
}

function stagesOf(k: BuildingKey, f?: Faction): Stage[] {
  if (f && strikes(f, k)) return ['site', 'frame', 'built', ...STRIKES];
  if (k === 'farm' && f === 'wild') return ['site', 'frame', ...WELL_STAGES];
  if (k === 'goldmine') return ['built', 'thin', 'spent'];
  if (k === 'mineworks') return ['site', 'frame', 'built', 'thin', 'spent'];
  return ['site', 'frame', 'built'];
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
  tower: { top: 14, pieces: [c16('tower2-wood', 0, 0, 8, -14), c16('tower2-wood', 0, 1, 8, 2), c16('signs', 1, 0, 0, 16), c16('chests', 0, 0, 20, 18)] },
  guardtower: { top: 16, pieces: [c16('$-tower', 0, 1, 8, -16), c16('$-tower', 1, 4, 8, 0), c16('$-tower', 1, 5, 8, 14)] },
  cannontower: { top: 16, pieces: [c16('$-tower', 1, 1, 8, -16), c16('$-tower', 1, 4, 8, 0), c16('$-tower', 1, 5, 8, 14), c16('$-resources', 0, 3, 0, 18)] },
  workshop: { top: 6, pieces: [c16('$-workshops', 0, 2, 0, -4), c16('$-workshops', 1, 2, 16, -4), c16('$-workshops', 2, 2, 32, -4), c16('$-workshops', 2, 1, 0, 14), c16('$-resources', 1, 3, 16, 14), c16('$-workshops', 1, 0, 32, 14), c16('chests', 0, 0, 6, 32), c16('signs', 2, 0, 22, 32)], emitters: [{ x: 22, y: -4, kind: 'smoke' }] },
  chapel: { top: 8, pieces: [c16('$-chapels', 0, 1, 0, -6), c16('$-chapels', 1, 1, 16, -8), c16('$-chapels', 2, 1, 32, -6), c16('$-chapels', 0, 0, 0, 10), c16('$-chapels', 1, 0, 16, 10), c16('$-chapels', 2, 0, 32, 10), c16('tombstones', 0, 0, 4, 30), c16('$-well', 2, 1, 16, 30), c16('tombstones', 1, 0, 30, 30)] },
};

const HORN: Partial<Record<BuildingKey, Recipe>> = {
  hall: { top: 14, pieces: [o16(4, 10, 24, -14), o16(2, 4, 0, 4), o16(3, 4, 48, 4), [ORC, 0, 0, 32, 32, 16, -8], o16(6, 6, 24, 24), o16(1, 5, 0, 24), o16(4, 5, 48, 24), o16(5, 10, 6, 44), o16(6, 6, 24, 44), o16(7, 10, 42, 44)], emitters: [{ x: 8, y: 6, kind: 'smoke' }] },
  keep: { top: 10, pieces: [o16(0, 8, 0, -4), o16(0, 8, 48, -4, true), [ORC, 64, 0, 32, 32, 16, -10], o16(2, 6, 0, 16), o16(3, 6, 48, 16), o16(6, 5, 0, 36), o16(7, 6, 24, 30), o16(6, 5, 48, 36), o16(5, 10, 16, 48), o16(5, 10, 34, 48)] },
  castle: { top: 12, pieces: [o16(4, 10, 0, -10), o16(4, 10, 48, -10, true), [ORC, 96, 32, 32, 32, 16, -12], o16(4, 6, 0, 8), o16(4, 6, 48, 8), o16(6, 5, 0, 28), o16(7, 5, 16, 22), o16(7, 5, 32, 22, true), o16(6, 5, 48, 28), o16(6, 10, 8, 44), o16(7, 6, 24, 42), o16(5, 10, 40, 44)] },
  barracks: { top: 10, pieces: [o16(4, 8, 16, -10), o16(0, 8, 0, -6), o16(3, 8, 32, -4), o16(1, 10, 0, 12), o16(2, 10, 16, 12), o16(3, 10, 32, 12), o16(5, 6, 0, 30), o16(6, 5, 16, 30), o16(5, 6, 32, 30)] },
  mill: { top: 4, pieces: [o16(0, 9, 0, -4), o16(3, 9, 16, -4), o16(4, 9, 32, -4), o16(6, 7, 0, 14), o16(5, 8, 16, 14), o16(6, 7, 32, 14), c16('trees', 0, 0, 4, 32), c16('pines', 0, 0, 16, 32), c16('trees', 0, 0, 28, 32)] },
  smith: { top: 6, pieces: [o16(5, 4, 0, -4), o16(6, 4, 16, -4), o16(7, 4, 32, -4), o16(1, 9, 0, 14), o16(0, 7, 16, 14), o16(2, 9, 32, 14), o16(6, 6, 16, 32)], emitters: [{ x: 24, y: 18, kind: 'fire' }, { x: 8, y: -4, kind: 'smoke' }] },
  stables: { top: 4, pieces: [o16(1, 4, 0, -4), o16(5, 7, 16, -4), o16(1, 4, 32, -4, true), o16(2, 10, 0, 14), o16(3, 10, 16, 14), o16(2, 10, 32, 14, true), ['mammoth', 0, 32, 16, 16, 8, 18], ['mammoth', 0, 48, 16, 16, 26, 24]] },
  arcane: { top: 6, pieces: [o16(5, 10, 0, -4), o16(6, 10, 16, -6), o16(7, 10, 32, -4), o16(0, 7, 0, 14), o16(1, 7, 16, 14), o16(0, 7, 32, 14), o16(6, 6, 16, 30)], emitters: [{ x: 24, y: 16, kind: 'magic' }] },
  aviary: { top: 8, pieces: [o16(0, 8, 0, -6), o16(4, 7, 16, 0), o16(0, 8, 32, -6, true), ['dragon-red', 0, 0, 32, 32, 8, 6], o16(7, 8, 0, 32), o16(7, 8, 32, 32)] },
  tower: { top: 14, pieces: [o16(4, 10, 8, -14), o16(4, 11, 8, 2)] },
  guardtower: { top: 16, pieces: [o16(2, 8, 8, -16), o16(4, 6, 8, 0), o16(6, 5, 8, 14)] },
  cannontower: { top: 16, pieces: [o16(4, 8, 8, -16), o16(3, 6, 8, 0), o16(0, 7, 8, 14)] },
  workshop: { top: 4, pieces: [o16(0, 9, 0, -4), o16(1, 9, 16, -4), o16(3, 9, 32, -4), o16(0, 7, 0, 14), o16(1, 7, 16, 14), o16(3, 7, 32, 14), o16(7, 8, 0, 32), o16(7, 8, 32, 32)], emitters: [{ x: 8, y: 16, kind: 'steam' }, { x: 24, y: 16, kind: 'smoke' }] },
  chapel: { top: 6, pieces: [o16(5, 11, 0, -4), o16(7, 10, 16, -6), o16(6, 11, 32, -4), o16(6, 6, 16, 12), o16(5, 10, 0, 14), o16(5, 10, 32, 14, true), o16(7, 6, 16, 30)] },
};

const NEUTRAL: Partial<Record<BuildingKey, Recipe>> = {
  goldmine: {
    top: 8,
    pieces: [['cliff', 82, 40, 28, 24, 10, -8], c16('cliff', 3, 0, 0, 4), c16('cliff', 4, 0, 32, 4), c16('cliff', 3, 0, 16, 0, true), c16('cliff', 4, 1, 0, 18), c16('cliff', 3, 1, 16, 18), c16('cliff', 4, 1, 32, 18, true), c16('cave', 0, 0, 0, 32), c16('red-resources', 0, 4, 16, 33), c16('cave', 0, 1, 32, 32)],
  },
};

export function recipe(f: Faction, k: BuildingKey): Recipe | null {
  if (k === 'wall') return null;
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
/** A building's art, weathered (weather.ts): slate or tar roofs, soot, mud and moss. */
export function paintMW(f: Faction, k: BuildingKey, stage: Stage, team: number, links = 0): { pix: Pix; top: number } {
  // the Empire of Ages draws its own in the look of the side's Age, carried in `links` (hero/empire.ts); drawn
  // worn already, so not weathered
  const emp = f === 'crown' ? empireArt(k, stage, links >> 4, links & 15) : null;
  if (emp) return { pix: teamed(emp, team), top: MW_TOP(f, k) };
  // a vein running thin or worked out (the Rimeswarm's Frost Pit freezes over: its own art, unweathered)
  if ((stage === 'thin' || stage === 'spent') && f === 'rime' && k === 'mineworks') return { pix: teamed(frostPitVein(stage), team), top: MW_TOP(f, k) };
  // the Night Elms' Entangled Vein: its own tree, the gold going from its rock (elms/groves.ts)
  if ((stage === 'thin' || stage === 'spent') && f === 'wild' && k === 'mineworks') return { pix: teamed(veinAt(stage), team), top: MW_TOP(f, k) };
  if (stage === 'thin' || stage === 'spent') {
    const pix = k === 'goldmine' ? goldMineVein(stage, links > 0) : teamed(f === 'well' ? sluiceWorksVein(stage, links > 0) : mineWorksVein(stage), team);
    return { pix: weather(pix, f, team, k.length * 7), top: MW_TOP(f, k) };
  }
  if (stage === 'wane' || stage === 'low' || stage === 'dry') return { pix: teamed(moonwellAt(WELL_STAGES.indexOf(stage)), team), top: MW_TOP(f, k) };
  if (isWork(stage)) {
    const w = heroFor(f, k, links)?.work;
    if (!w) return paintMW(f, k, 'built', team, links);
    const pix = teamed(w.draw(WORKS.indexOf(stage) + 1), team);
    return { pix: drawnWorn(f, k) ? pix : weather(pix, f, team, k.length * 7 + links), top: MW_TOP(f, k) };
  }
  if (isStrike(stage)) {
    const h = COIN_HERO[k]!;
    return { pix: teamed(struck(h.draw(), BUILDINGS[k].size, h.top, STRIKES.indexOf(stage)), team), top: h.top };
  }
  const r = paintRaw(f, k, stage, team, links);
  // the Thornwild's living buildings are drawn weathered already, and so is the Company's camp, its Pavise with it
  // (weathered again, the Pavise's ochre went to grey-brown and mud, and then to slate under the night grade)
  if (drawnWorn(f, k)) return r;
  return { ...r, pix: weather(r.pix, f, team, k.length * 7 + links) };
}

/**
 * A site or a half-built stage at a 4× finished look's grain: `g` that look, `d` its texels an art pixel, `ay` its
 * footprint's middle, `top` our art's headroom. Our 1× stages beside a 4× building were quadrupled into 6px blocks at
 * the opening zoom; these are drawn at the texel, the half-built cut from the finished look itself. Null where a
 * building draws its stages for itself (the Gnash Yurt, the Wonder) and for walls.
 */
export function fineStage(f: Faction, k: BuildingKey, stage: 'site' | 'frame', g: Pix, d: number, ay: number, top: number, links = 0): { p: Pix; ay: number } | null {
  if (k === 'wall' || (f === 'crown' && empireOwnStage(k, stage))) return null;
  const S = BUILDINGS[k].size * 16 * d;
  const size = BUILDINGS[k].size;
  const site = (p: Pix) => ({ p, ay: p.h - S / 2 });
  if (f === 'wild' && WILD_HERO[k]) return stage === 'frame' ? { p: halfGrown(g, d), ay } : site(seedMound(size, top, d));
  if (f === 'rime' && RIME_HERO[k]) return stage === 'frame' ? { p: halfRaised(g, d), ay } : site(rimeSite(size, top, d));
  const own = f === 'crown' ? null : heroFor(f, k, links);
  if (own?.[stage]) return null;
  if (stage === 'site') return site(siteSprite(f, size, top, d));
  return { p: framed(g, size, ay - S / 2, f, d, Math.round((g.w - S) / 2)), ay };
}

const drawnWorn = (f: Faction, k: BuildingKey) => (f === 'wild' && !!WILD_HERO[k]) || (f === 'rime' && !!RIME_HERO[k]) || (f === 'coin' && (!!COIN_HERO[k] || k === 'wall'));

function paintRaw(f: Faction, k: BuildingKey, stage: 'site' | 'frame' | 'built', team: number, links = 0): { pix: Pix; top: number } {
  const size = BUILDINGS[k].size;
  const S = size * 16;
  // the Wonder and the Empire's Castle stand in as the Imperious Town Sentry until they have art of their own (docs/factions/ART-TODO.md)
  if (k === 'wonder' || k === 'fortress') return paintRaw(f, 'castle', stage, team, links);
  if (k === 'wall') return { pix: wallPiece(f, links, team, stage), top: wallTop(f, k) };
  // Thornwild: a planted seed, then a half-grown shape, then the grown thing (no scaffolds)
  const grown = f === 'wild' ? WILD_HERO[k] : undefined;
  if (grown) {
    if (stage === 'site') return { pix: seedMound(size, grown.top), top: grown.top };
    const full = teamed(grown.draw(), team);
    return { pix: stage === 'frame' ? halfGrown(full) : full, top: grown.top };
  }
  // Rimeswarm: a swarm site on the crust, then the half-grown mass (hero/rime.ts)
  const rimed = f === 'rime' ? RIME_HERO[k] : undefined;
  if (rimed) {
    if (stage === 'site') return { pix: rimeSite(size, rimed.top), top: rimed.top };
    const full = teamed(rimed.draw(), team);
    return { pix: stage === 'frame' ? halfRaised(full) : full, top: rimed.top };
  }
  // farms are drawn per plot: `links` picks one of three variants
  const hero = k === 'farm' && f !== 'coin' && f !== 'horn' ? { top: FARM_TOP, draw: () => farmSprite(f, links) } : heroFor(f, k, links);
  if (hero) {
    if (stage === 'site') return { pix: hero.site ? teamed(hero.site(), team) : siteSprite(f, size, hero.top), top: hero.top };
    if (stage === 'frame' && hero.frame) return { pix: teamed(hero.frame(), team), top: hero.top };
    const pix = teamed(hero.draw(), team);
    return { pix: stage === 'frame' ? framed(pix, size, hero.top, f) : pix, top: hero.top };
  }
  const r: Recipe = k === 'farm' ? { top: FARM_TOP, pieces: [] } : (recipe(f, k) ?? { top: 0, pieces: [] });
  if (stage === 'site') return { pix: siteSprite(f, size, r.top), top: r.top };
  const pix = new Pix(S, S + r.top);
  if (k !== 'farm' && k !== 'goldmine') plinth(pix, f, S, r.top);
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
  if (stage === 'frame') return { pix: framed(pix, size, r.top, f), top: r.top };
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
  const out = teamed(f === 'well' ? copingWall(links) : f === 'coin' ? paviseWall(links) : wallSprite(f, links), team);
  return stage === 'built' ? out : tint(out, 0.75);
}

/** The Company's Pavise stands a man high over its tile; every other wall piece rises WALL_TOP. */
const wallTop = (f: Faction, k: BuildingKey) => (f === 'coin' && k === 'wall' ? PAVISE_TOP : WALL_TOP);
export const MW_TOP = (f: Faction, k: BuildingKey): number => (f === 'crown' && EMPIRE_TOP(k) !== undefined ? EMPIRE_TOP(k)! : k === 'wonder' || k === 'fortress' ? MW_TOP(f, 'castle') : k === 'wall' ? wallTop(f, k) : k === 'farm' && f !== 'wild' && f !== 'coin' && f !== 'horn' ? FARM_TOP : heroFor(f, k)?.top ?? recipe(f, k)?.top ?? 0);
// a hero's art owns its emitters, none included (falling through to the pack recipe's chimney put smoke on a living tree)
export const mwEmitters = (f: Faction, k: BuildingKey) => {
  if (f === 'crown' && EMPIRE_TOP(k) !== undefined) return empireEmitters(k);
  const h = heroFor(f, k);
  return h ? (h.emitters ?? []) : (recipe(f, k)?.emitters ?? []);
};
