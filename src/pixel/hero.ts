/**
 * Bespoke building sprites drawn as flat 2D pixel art in the MiniWorld style: flat
 * fills from the pack's palette, one lit row and one shade row per surface, 1px ink
 * outlines. Used where a single massed structure reads better than a compound.
 */
import { Pix } from './Pix';

export const INK = 0x171717;
export const C = {
  stone: 0xb1b1b1,
  stoneLit: 0xd8d8d8,
  stoneDk: 0x818181,
  stoneDeep: 0x515151,
  roof: 0xbc4e4e,
  roofLit: 0xd8746a,
  roofDk: 0xa43434,
  roofDeep: 0x7a2424,
  wood: 0xd3a061,
  woodDk: 0xbc8b4d,
  woodDeep: 0x93674d,
  window: 0x3a3a52,
  glow: 0xe8c560,
  gold: 0xe8c560,
};

/** Filled rectangle with a 1px ink outline. */
export function box(p: Pix, x: number, y: number, w: number, h: number, fill: number) {
  p.rect(x, y, w, h, fill);
  p.rect(x, y, w, 1, INK);
  p.rect(x, y + h - 1, w, 1, INK);
  p.rect(x, y, 1, h, INK);
  p.rect(x + w - 1, y, 1, h, INK);
}

/** Stone wall: courses of blocks with a lit top edge and dark mortar. */
export function wall(p: Pix, x: number, y: number, w: number, h: number) {
  box(p, x, y, w, h, C.stone);
  for (let yy = y + 1; yy < y + h - 1; yy++) {
    const row = Math.floor((yy - y - 1) / 4);
    const off = (row & 1) * 3;
    for (let xx = x + 1; xx < x + w - 1; xx++) {
      const ly = (yy - y - 1) % 4;
      if (ly === 3) p.set(xx, yy, C.stoneDk);
      else if ((xx - x + off) % 6 === 0) p.set(xx, yy, C.stoneDk);
      else if (ly === 0) p.set(xx, yy, C.stoneLit);
    }
  }
  // shaded base course
  p.rect(x + 1, y + h - 3, w - 2, 2, C.stoneDk);
}

/** A pitched roof seen from above-front: a lit front slope over a dark back slope. */
export function roof(p: Pix, x: number, y: number, w: number, h: number) {
  const ridge = y + Math.floor(h * 0.38);
  for (let yy = y; yy < y + h; yy++) {
    const inset = yy < ridge ? Math.max(0, Math.floor((ridge - yy) * 0.5)) : 0;
    for (let xx = x + inset; xx < x + w - inset; xx++) {
      let c = yy < ridge ? C.roofDk : C.roof;
      // shingle courses on the front slope
      if (yy >= ridge && (yy - ridge) % 3 === 2) c = C.roofDk;
      if (yy >= ridge && (yy - ridge) % 3 === 0 && (xx + (((yy - ridge) / 3) | 0) * 2) % 4 === 0) c = C.roofLit;
      if (yy === ridge) c = C.roofLit;
      p.set(xx, yy, c);
    }
  }
  // eave shadow and outline
  p.rect(x, y + h - 1, w, 1, C.roofDeep);
  p.outline(INK);
}

export function door(p: Pix, x: number, y: number, w: number, h: number) {
  box(p, x, y, w, h, C.woodDk);
  p.rect(x + 1, y + 1, w - 2, 2, C.woodDeep);
  for (let xx = x + 2; xx < x + w - 1; xx += 2) p.rect(xx, y + 3, 1, h - 4, C.woodDeep);
  p.set(x + w - 3, y + Math.floor(h / 2), C.gold);
}

export function windowPx(p: Pix, x: number, y: number, lit = false) {
  box(p, x, y, 4, 5, lit ? C.glow : C.window);
  p.set(x + 1, y + 1, lit ? 0xfff0b0 : 0x5a5a78);
}

/** Crown town hall: a great stone hall with a red roof, a central gate tower and side wings. */
export function crownTownHall(): Pix {
  const S = 64;
  const p = new Pix(S, S + 18);
  // drawing origin: everything below is laid out 12px lower so the hall stands on its footprint
  const top = 30;
  // side wings
  const wing = new Pix(S, S + 18);
  wall(wing, 2, top + 22, 18, 22);
  wall(wing, S - 20, top + 22, 18, 22);
  roof(wing, 0, top + 10, 22, 14);
  const wing2 = new Pix(S, S + 18);
  roof(wing2, S - 22, top + 10, 22, 14);
  p.blit(wing, 0, 0);
  p.blit(wing2, 0, 0);
  windowPx(p, 6, top + 30, true);
  windowPx(p, 12, top + 30);
  windowPx(p, S - 16, top + 30);
  windowPx(p, S - 10, top + 30, true);
  // great hall
  const hall = new Pix(S, S + 18);
  wall(hall, 12, top + 12, 40, 34);
  p.blit(hall, 0, 0);
  const hroof = new Pix(S, S + 18);
  roof(hroof, 9, top - 2, 46, 20);
  p.blit(hroof, 0, 0);
  for (const x of [16, 23, 37, 44]) windowPx(p, x, top + 24, x === 23 || x === 37);
  // central gate tower rising above the roof
  const tower = new Pix(S, S + 18);
  wall(tower, 24, 6, 16, 62);
  // crenellations
  for (let x = 24; x < 40; x += 4) box(tower, x, 2, 3, 5, C.stone);
  p.blit(tower, 0, 0);
  windowPx(p, 30, 14, true);
  windowPx(p, 30, 26);
  door(p, 27, top + 32, 10, 14);
  // steps
  box(p, 25, top + 45, 14, 3, C.stoneDk);
  // banner on the tower
  p.rect(39, 0, 1, 12, C.woodDeep);
  box(p, 40, 1, 7, 6, C.roof);
  p.set(42, 3, C.gold);
  p.set(43, 3, C.gold);
  return p;
}

// ---------------------------------------------------------------------------
// registry

import type { BuildingKey, Faction } from '../core/defs';
import { CROWN_HERO } from './hero/crown';
import { HORN_HERO } from './hero/horn';
import { GNASH_HERO, gnashHero } from './hero/gnash';
import { NEUTRAL_HERO, featureHero } from './hero/neutral';
import { LAIR_GRADED, MARKET_VILLAGE, SITES_HERO } from './hero/sites';
import { WILD_HERO } from './hero/wild';
import { WELL_HERO, WELL_EXACTOR2 } from './hero/well';
import { RIME_HERO } from './hero/rime';
import { COIN_HERO } from './hero/coin';
import { RUINS_HERO } from './hero/ruins';

export interface Hero {
  /** Pixels the art rises above the footprint (canvas is size*16 wide, size*16 + top tall). */
  top: number;
  /** Draw in the pack's red team colours; the cyan team is derived automatically. */
  draw: () => Pix;
  emitters?: { x: number; y: number; kind: 'smoke' | 'fire' | 'magic' | 'steam' }[];
  /** Its own site and half-built stages instead of the plot and the scaffold (the Gnash Yurt unfolding off its Yak). */
  site?: () => Pix;
  frame?: () => Pix;
  /**
   * A working building in motion (a wheel turned on, a forge flaring, a vat bubbling): `draw(i)` is frame i of `n`
   * (up to 3) of its built art, played after the built frame itself while it works, or all the time if `always`.
   */
  work?: { n: number; always?: boolean; draw: (i: number) => Pix };
}

/** `links` is a variant's index: a Well mine works' Mark II (render/Looks.ts). */
export function heroFor(f: Faction, k: BuildingKey, links = 0): Hero | null {
  // the Winterfold's features drawn by their state (a held stone, a cracked heap, a Bright Seam)
  const feature = featureHero(k, links);
  if (feature) return feature;
  if (k === 'village' && links) return MARKET_VILLAGE;
  if (k === 'lair' && links) return LAIR_GRADED[links - 1];
  // the Wellwright ruins look the same whoever holds them
  if (RUINS_HERO[k]) return RUINS_HERO[k];
  // only the Gnash raise a Refinery: a captured one keeps its look
  if (k === 'refinery') return GNASH_HERO.refinery ?? null;
  // the Thornwild grow their own; anything they have no art for yet borrows the Tuskborn's
  if (f === 'wild') return WILD_HERO[k] ?? NEUTRAL_HERO[k] ?? SITES_HERO[k] ?? HORN_HERO[k] ?? null;
  // the Wellwrought build in limestone and verdigris (hero/well.ts)
  if (f === 'well') return (k === 'mineworks' && links ? WELL_EXACTOR2 : WELL_HERO[k]) ?? NEUTRAL_HERO[k] ?? SITES_HERO[k] ?? CROWN_HERO[k] ?? null;
  if (f === 'rime') return RIME_HERO[k] ?? NEUTRAL_HERO[k] ?? SITES_HERO[k] ?? HORN_HERO[k] ?? null;
  // the Free Companies pitch tents and park wagons; works and wells borrow the Tuskborn's timber
  if (f === 'coin') return COIN_HERO[k] ?? NEUTRAL_HERO[k] ?? SITES_HERO[k] ?? HORN_HERO[k] ?? null;
  // the Brotherhood of the Gnash keep the Tuskborn's hides and add their own (hero/gnash.ts)
  if (f === 'horn') return gnashHero(k, links) ?? HORN_HERO[k] ?? NEUTRAL_HERO[k] ?? SITES_HERO[k] ?? null;
  return (f === 'crown' ? CROWN_HERO[k] : HORN_HERO[k]) ?? NEUTRAL_HERO[k] ?? SITES_HERO[k] ?? null;
}
