/**
 * Bespoke Crown building sprites (flat MiniWorld-style pixel art). Each building is
 * one massed structure with a hero prop that names it at a glance, Warcraft II style.
 *
 * Every draw function works in canvas pixels; `F` is the y of the footprint's top
 * row (= the hero's `top`), so `F + n` is n pixels into the footprint.
 */
import { AETHER, FLAME, goldSlot, roofFire } from './gags';
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { box, roof, windowPx } from '../hero';
import { Pix } from '../Pix';

// hero.ts imports this module, so its constants are still uninitialised while this
// file's top level runs: mirror the kit palette here rather than importing it.
const INK = 0x171717;
const C = {
  stone: 0xb1b1b1,
  stoneLit: 0xd8d8d8,
  stoneDk: 0x818181,
  stoneDeep: 0x515151,
  roof: 0xbc4e4e,
  roofLit: 0xd8746a,
  roofDk: 0xa43434,
  roofDeep: 0x7a2424,
  window: 0x3a3a52,
  glow: 0xe8c560,
};

// pack colours outside the kit palette
const K = {
  white: 0xf4f4f4,
  l: 0xb1b1b1,
  m: 0x818181,
  d: 0x515151,
  wood: 0xd3a061,
  woodDk: 0xbc8b4d,
  woodDeep: 0x93674d,
  bark: 0x99703b,
  dirt: 0x50391c,
  leaf: 0x76ca6d,
  leafDk: 0x5d9c56,
  gold: 0xe8c560,
};

/** Grey ramp, dark → light: used to shade stone surfaces up or down a step. */
const GREY = [K.d, K.m, K.l, C.stoneLit, K.white];
type Tone = 'grey' | 'white' | 'dark';
/** [fill, lit, joint, base] per stone tone. */
const TONES: Record<Tone, [number, number, number, number]> = {
  grey: [C.stone, C.stoneLit, C.stoneDk, C.stoneDk],
  white: [C.stoneLit, K.white, C.stone, C.stone],
  dark: [C.stoneDk, C.stone, C.stoneDeep, C.stoneDeep],
};

type Emit = NonNullable<Hero['emitters']>;
function hero(size: number, top: number, fn: (p: Pix, F: number, S: number) => void, emitters?: Emit): Hero {
  return {
    top,
    draw: () => {
      const S = size * 16;
      const p = new Pix(S, S + top);
      fn(p, top, S);
      return p;
    },
    emitters,
  };
}

/** Draw on a fresh canvas and blit it, so a whole-canvas outline only rings this shape. */
function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

// ---------------------------------------------------------------------------
// surfaces

/** Coursed masonry with a lit top edge, block joints and a shaded base course. */
function stone(p: Pix, x: number, y: number, w: number, h: number, tone: Tone = 'grey') {
  const [f, lit, joint, base] = TONES[tone];
  box(p, x, y, w, h, f);
  for (let yy = y + 1; yy < y + h - 1; yy++) {
    const row = Math.floor((yy - y - 1) / 4);
    const off = (row & 1) * 3;
    const ly = (yy - y - 1) % 4;
    for (let xx = x + 1; xx < x + w - 1; xx++) {
      if (ly === 3 || (xx - x + off) % 6 === 0) p.set(xx, yy, joint);
      else if (ly === 0) p.set(xx, yy, lit);
    }
  }
  p.rect(x + 1, y + h - 2, w - 2, 1, base);
}

/** Round-tower shading: lit left edge, shaded right third. */
function cylinder(p: Pix, x: number, y: number, w: number, h: number, dark = 0.32) {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x + 1; xx < x + w - 1; xx++) {
      const i = GREY.indexOf(p.col(xx, yy));
      if (i < 0 || !p.has(xx, yy)) continue;
      const u = (xx - x + 0.5) / w;
      if (u > 1 - dark) p.set(xx, yy, GREY[Math.max(0, i - 1)]);
      else if (u < 0.2) p.set(xx, yy, GREY[Math.min(4, i + 1)]);
    }
}

/** Horizontal weatherboard planks. */
function planks(p: Pix, x: number, y: number, w: number, h: number) {
  box(p, x, y, w, h, K.wood);
  for (let yy = y + 1; yy < y + h - 1; yy++) {
    const ly = (yy - y - 1) % 3;
    for (let xx = x + 1; xx < x + w - 1; xx++) {
      if (ly === 2) p.set(xx, yy, K.woodDk);
      else if ((xx - x + ((yy - y - 1) / 3 | 0) * 5) % 11 === 0) p.set(xx, yy, K.woodDk);
    }
  }
  p.rect(x + 1, y + h - 2, w - 2, 1, K.woodDeep);
}

/** Timber-framed plaster: posts, a rail and braces over white infill. */
function timber(p: Pix, x: number, y: number, w: number, h: number, bay = 8) {
  box(p, x, y, w, h, K.white);
  p.rect(x + 1, y + h - 2, w - 2, 1, K.l);
  p.rect(x + 1, y + 1, w - 2, 1, K.woodDeep);
  const mid = y + Math.floor(h / 2);
  p.rect(x + 1, mid, w - 2, 1, K.woodDeep);
  for (let xx = x + 1; xx < x + w - 1; xx += bay) {
    p.rect(xx, y + 1, 1, h - 2, K.woodDeep);
    if (xx + bay < x + w - 1) p.line(xx, mid + 1, Math.min(x + w - 2, xx + bay - 1), y + h - 3, K.woodDeep);
  }
  p.rect(x + w - 2, y + 1, 1, h - 2, K.woodDeep);
}

/** Pitched roof (the kit's), isolated on its own layer. */
function pitched(p: Pix, x: number, y: number, w: number, h: number) {
  layer(p, (q) => roof(q, x, y, w, h), false);
}

/** Conical tower roof with shingle courses, lit left, shaded right; gold finial. */
function cone(p: Pix, cx: number, tipY: number, r: number, baseY: number, finial = true) {
  const h = baseY - tipY;
  layer(p, (q) => {
    q.poly(
      [
        [cx - r, baseY],
        [cx, tipY],
        [cx + 1, tipY],
        [cx + r + 1, baseY],
      ],
      (x, y) => {
        const half = Math.max(1, ((y + 0.5 - tipY) / h) * (r + 0.5));
        const u = (x + 0.5 - (cx + 0.5)) / half;
        const row = baseY - 1 - y;
        let c = u < -0.4 ? C.roofLit : u < 0.3 ? C.roof : C.roofDk;
        if (row % 3 === 2) c = u < -0.4 ? C.roof : u < 0.3 ? C.roofDk : C.roofDeep;
        if (row === 0) c = C.roofDeep;
        return c;
      },
    );
  });
  if (finial) {
    p.set(cx, tipY - 1, K.gold);
    p.set(cx + 1, tipY - 1, K.bark);
    p.set(cx, tipY - 2, INK);
    p.set(cx + 1, tipY - 2, INK);
  }
}

/** A front-facing gable: roof slopes framing a triangular end wall filled by `face`. */
function gable(p: Pix, x: number, yb: number, w: number, h: number, face: (x: number, y: number) => number) {
  const cx = x + w / 2;
  layer(p, (q) => {
    q.poly(
      [
        [x, yb],
        [cx - 1, yb - h],
        [cx + 1, yb - h],
        [x + w, yb],
      ],
      (xx, yy) => {
        const row = yb - 1 - yy;
        const left = xx + 0.5 < cx;
        if (row === 0) return C.roofDeep;
        if (row % 3 === 2) return left ? C.roof : C.roofDeep;
        return left ? C.roofLit : C.roofDk;
      },
    );
  });
  // the gable wall, inset from the slopes
  p.poly(
    [
      [x + 4, yb],
      [cx, yb - h + 5],
      [x + w - 4, yb],
    ],
    INK,
  );
  p.poly(
    [
      [x + 5.5, yb],
      [cx, yb - h + 7],
      [x + w - 5.5, yb],
    ],
    face,
  );
}

/** Tiled roof seen from the front: a narrow dark back slope over a coursed front slope. */
function tiles(p: Pix, x: number, y: number, w: number, h: number) {
  layer(p, (q) => {
    const ridge = y + Math.round(h * 0.3);
    for (let yy = y; yy < y + h; yy++) {
      const inset = yy < ridge ? Math.ceil((ridge - yy) * 0.7) : 0;
      for (let xx = x + inset; xx < x + w - inset; xx++) {
        let c: number;
        if (yy < ridge) c = (ridge - yy) % 3 === 0 ? C.roofDeep : C.roofDk;
        else if (yy === ridge) c = C.roofLit;
        else {
          const r = (yy - ridge - 1) % 3,
            course = ((yy - ridge - 1) / 3) | 0;
          const off = (course & 1) * 2;
          c = r === 2 ? C.roofDk : C.roof;
          if (r === 0 && (xx + off) % 4 !== 0) c = C.roofLit;
          if (r !== 2 && (xx + off) % 4 === 0) c = C.roofDk;
          if (xx === x + w - 1 || xx === x + w - 2) c = r === 2 ? C.roofDeep : C.roofDk;
        }
        q.set(xx, yy, c);
      }
    }
    q.rect(x, y + h - 1, w, 1, C.roofDeep);
  });
}

/** Crenellated parapet: a band with merlons standing on it. */
function crenel(p: Pix, x: number, y: number, w: number, tone: Tone = 'grey') {
  const [f, lit, joint] = TONES[tone];
  const n = Math.max(2, Math.round((w - 4) / 5) + 1);
  const step = (w - 4) / (n - 1);
  for (let i = 0; i < n; i++) {
    const xx = x + Math.round(i * step);
    box(p, xx, y - 3, 4, 5, f);
    p.rect(xx + 1, y - 2, 2, 1, lit);
  }
  box(p, x, y, w, 5, f);
  p.rect(x + 1, y + 1, w - 2, 1, lit);
  p.rect(x + 1, y + 3, w - 2, 1, joint);
}

// ---------------------------------------------------------------------------
// details

function archWin(p: Pix, x: number, y: number, w: number, h: number, lit = false) {
  box(p, x, y, w, h, lit ? C.glow : C.window);
  p.set(x + 1, y + 1, INK);
  p.set(x + w - 2, y + 1, INK);
  if (lit) {
    p.rect(x + 1, y + h - 2, w - 2, 1, K.bark);
    p.set(x + Math.floor(w / 2), y + 2, K.white);
  } else p.set(x + Math.floor(w / 2), y + 2, 0x5a5a78);
}

/** Arrow slit. */
function slit(p: Pix, x: number, y: number, h = 5) {
  p.rect(x, y, 1, h, INK);
  p.rect(x - 1, y + 1, 3, 1, INK);
}

/** Arched wooden gate in a stone surround, with iron straps. */
function gate(p: Pix, x: number, y: number, w: number, h: number, open = false) {
  // voussoirs
  layer(p, (q) => {
    q.rect(x - 2, y + 2, w + 4, h - 2, C.stoneLit);
    q.ellipse(x + w / 2, y + 3, w / 2 + 2, 5, C.stoneLit);
  });
  layer(p, (q) => {
    q.rect(x, y + 3, w, h - 3, open ? INK : K.woodDk);
    q.ellipse(x + w / 2, y + 4, w / 2, 3.5, open ? INK : K.woodDk);
  });
  if (open) {
    // raised portcullis teeth
    for (let xx = x + 1; xx < x + w - 1; xx += 2) p.rect(xx, y + 2, 1, 4, K.d);
    p.rect(x, y + 6, w, 1, K.d);
  } else {
    for (let xx = x + 2; xx < x + w - 1; xx += 3) p.rect(xx, y + 2, 1, h - 3, K.woodDeep);
    p.rect(x + Math.floor(w / 2), y + 1, 1, h - 1, INK);
    p.rect(x, y + 6, w, 1, K.d);
    p.rect(x, y + h - 5, w, 1, K.d);
    p.set(x + Math.floor(w / 2) - 2, y + Math.floor(h / 2) + 1, K.gold);
    p.set(x + Math.floor(w / 2) + 1, y + Math.floor(h / 2) + 1, K.gold);
  }
  // keystone
  box(p, x + Math.floor(w / 2) - 1, y - 2, 3, 4, K.white);
}

const FLAG_KEY: Record<string, number> = { k: INK, p: K.woodDeep, r: C.roof, R: C.roofDk, l: C.roofLit, y: K.gold };
/** Pennant on a pole; (x, y) is the pole top. */
function flag(p: Pix, x: number, y: number, pole: number, flip = false) {
  p.rect(x, y + 1, 1, pole, K.woodDeep);
  p.set(x, y, K.gold);
  const rows = ['kkkkkk..', 'llrrrrk.', 'rryyrrrk', 'rrrrRRk.', 'RRRRk...', 'kkkk....'];
  p.stamp(flip ? x - 8 : x + 1, y + 1, rows, FLAG_KEY, flip);
}

/** Long hanging banner on a wall, swallow-tailed, with a gold crown mark. */
function banner(p: Pix, x: number, y: number, w: number, h: number) {
  box(p, x, y, w, h, C.roof);
  p.rect(x + 1, y + 1, 1, h - 2, C.roofLit);
  p.rect(x + w - 2, y + 1, 1, h - 2, C.roofDk);
  p.rect(x - 1, y, w + 2, 1, K.woodDeep);
  const cx = x + Math.floor(w / 2);
  p.clear(cx, y + h - 1);
  if (w % 2 === 0) p.clear(cx - 1, y + h - 1);
  p.set(cx, y + h - 2, INK);
  if (w % 2 === 0) p.set(cx - 1, y + h - 2, INK);
  // crown mark
  const my = y + 2;
  p.rect(cx - 1, my + 1, w % 2 ? 3 : 2, 2, K.gold);
  p.set(cx - 1, my, K.gold);
  p.set(cx + (w % 2 ? 1 : 0), my, K.gold);
}

/** Striped team awning over a door or stall. */
function awning(p: Pix, x: number, y: number, w: number, h = 4) {
  layer(p, (q) => {
    for (let xx = x; xx < x + w; xx++) {
      const stripe = Math.floor((xx - x) / 3) % 2 === 0;
      q.rect(xx, y, 1, h, stripe ? C.roof : K.white);
      q.set(xx, y, stripe ? C.roofLit : K.white);
      q.set(xx, y + h - 1, stripe ? C.roofDk : K.l);
      if ((xx - x) % 3 === 1) q.set(xx, y + h, stripe ? C.roofDk : K.l);
    }
  });
}

/** Ring of stone ramp colours by angle (lit upper-left). */
const litTone = (nx: number, ny: number) => (nx + ny < -0.5 ? C.stoneLit : nx + ny > 0.6 ? K.m : K.l);

function sawBlade(p: Pix, cx: number, cy: number, r: number) {
  layer(p, (q) => {
    q.ellipse(cx, cy, r, r, (_x, _y, nx, ny) => {
      const d = Math.hypot(nx, ny);
      if (d > 0.84) {
        const a = (Math.atan2(ny, nx) / (Math.PI * 2)) * 16;
        if (a - Math.floor(a) > 0.55) return null;
        return d > 0.93 ? K.white : C.stoneLit;
      }
      return litTone(nx, ny);
    });
  });
  // hub and bolts
  layer(p, (q) => q.ellipse(cx, cy, 2.6, 2.6, K.d));
  p.set(Math.floor(cx), Math.floor(cy), K.gold);
  p.line(cx - r * 0.55, cy - r * 0.2, cx - r * 0.2, cy - r * 0.55, K.white);
}

function gear(p: Pix, cx: number, cy: number, r: number, teeth: number, metal: 'iron' | 'brass') {
  const [lit, mid, dk] = metal === 'iron' ? [C.stoneLit, K.l, K.m] : [K.gold, K.wood, K.bark];
  layer(p, (q) => {
    q.ellipse(cx, cy, r, r, (_x, _y, nx, ny) => {
      const d = Math.hypot(nx, ny);
      const a = Math.atan2(ny, nx) / (Math.PI * 2);
      if (d > 0.72) {
        const t = a * teeth;
        if (t - Math.floor(t) > 0.5) return null;
      }
      if (d < 0.2) return null;
      // spoke windows between the hub and the rim
      if (r >= 7 && d > 0.3 && d < 0.55) {
        const s = a * 4 + 0.125;
        if (s - Math.floor(s) > 0.3) return null;
      }
      return nx + ny < -0.5 ? lit : nx + ny > 0.5 ? dk : mid;
    });
  });
  if (r >= 7) layer(p, (q) => q.ellipse(cx, cy, r * 0.2 + 1, r * 0.2 + 1, dk));
  p.set(Math.floor(cx), Math.floor(cy), INK);
}

/** A log seen end-on: bark ring, pale heart, growth ring. */
function logEnd(p: Pix, cx: number, cy: number, r = 3) {
  layer(p, (q) => {
    q.ellipse(cx, cy, r, r, (_x, _y, nx, ny) => {
      const d = Math.hypot(nx, ny);
      if (d > 0.72) return K.bark;
      if (d > 0.35 && d < 0.6) return K.woodDk;
      return K.wood;
    });
  });
}

/** A log lying across the view. */
function logSide(p: Pix, x: number, y: number, w: number, h = 5) {
  layer(p, (q) => {
    q.rect(x, y, w, h, K.bark);
    q.rect(x, y + 1, w, 1, K.woodDk);
    q.rect(x, y + h - 1, w, 1, K.woodDeep);
    for (let xx = x + 3; xx < x + w - 2; xx += 5) q.set(xx, y + 2 + ((xx >> 2) & 1), K.woodDeep);
  });
  logEnd(p, x + w, y + h / 2, h / 2 + 0.5);
}

function barrel(p: Pix, x: number, y: number, dark = false) {
  layer(p, (q) => {
    q.rect(x, y + 1, 6, 6, dark ? K.dirt : K.woodDk);
    q.rect(x + 1, y, 4, 8, dark ? K.dirt : K.woodDk);
    q.rect(x + 1, y + 1, 1, 6, dark ? K.bark : K.wood);
    q.rect(x, y + 2, 6, 1, K.d);
    q.rect(x, y + 5, 6, 1, K.d);
    q.rect(x + 1, y, 4, 1, dark ? INK : K.woodDeep);
  });
}

function crate(p: Pix, x: number, y: number, s = 6) {
  box(p, x, y, s, s, K.wood);
  p.rect(x + 1, y + s - 2, s - 2, 1, K.woodDk);
  p.line(x + 1, y + 1, x + s - 2, y + s - 2, K.woodDeep);
}

function hay(p: Pix, x: number, y: number, w = 8, h = 6) {
  box(p, x, y, w, h, K.gold);
  p.rect(x + 1, y + h - 2, w - 2, 1, K.wood);
  p.rect(x + 1, y + 1, w - 2, 1, K.white);
  p.rect(x + 2, y + 1, 1, h - 2, K.bark);
  p.rect(x + w - 3, y + 1, 1, h - 2, K.bark);
}

function bush(p: Pix, cx: number, cy: number, r = 3) {
  layer(p, (q) => q.ellipse(cx, cy, r + 1, r, (_x, _y, nx, ny) => (nx + ny < -0.5 ? K.leaf : ny > 0.4 ? K.leafDk : K.leaf)));
}

/** Packed-earth yard with a soft darker rim and pebbles; no ink so it sits on the grass. */
function yard(p: Pix, x: number, y: number, w: number, h: number, seed = 1) {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const cx = Math.min(xx - x, x + w - 1 - xx),
        cy = Math.min(yy - y, y + h - 1 - yy);
      if (cx + cy < 2) continue;
      let c = K.wood;
      if (cx === 0 || cy === 0 || cx + cy === 2) c = K.woodDk;
      else if (((xx * 7 + yy * 13 + seed * 5) % 23) === 0) c = K.woodDk;
      else if (((xx * 11 + yy * 5 + seed) % 31) === 0) c = K.white;
      p.set(xx, yy, c);
    }
}

/** Flagstone forecourt. */
function flags(p: Pix, x: number, y: number, w: number, h: number) {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const cx = Math.min(xx - x, x + w - 1 - xx),
        cy = Math.min(yy - y, y + h - 1 - yy);
      if (cx + cy < 2) continue;
      const row = Math.floor((yy - y) / 3);
      let c = K.l;
      if (cx === 0 || cy === 0 || cx + cy === 2) c = K.m;
      else if ((yy - y) % 3 === 2 || (xx + (row & 1) * 3) % 5 === 0) c = K.m;
      else if ((yy - y) % 3 === 0) c = C.stoneLit;
      p.set(xx, yy, c);
    }
}

function fence(p: Pix, x: number, y: number, w: number) {
  p.rect(x, y + 1, w, 1, K.woodDk);
  p.rect(x, y + 3, w, 1, K.woodDk);
  p.rect(x, y + 2, w, 1, K.woodDeep);
  for (let xx = x; xx < x + w; xx += 5) {
    p.rect(xx, y, 2, 6, K.wood);
    p.rect(xx + 1, y + 1, 1, 5, K.woodDeep);
    p.set(xx, y, INK);
    p.set(xx + 1, y, INK);
    p.set(xx, y + 6, INK);
    p.set(xx + 1, y + 6, INK);
  }
}

/** Chimney stack with a dark mouth. */
function chimney(p: Pix, x: number, y: number, w: number, h: number, tone: Tone = 'dark') {
  stone(p, x, y + 2, w, h - 2, tone);
  box(p, x - 1, y, w + 2, 3, TONES[tone][0]);
  p.rect(x, y, w, 1, INK);
  p.rect(x + 1, y + 1, w - 2, 1, K.d);
}

// ---------------------------------------------------------------------------
// halls

/** Town hall: a timber-and-stone great hall under one long roof, with an off-centre bell tower. */
function hall(p: Pix, F: number) {
  // east wing: lower, timber-framed
  tiles(p, 40, F + 8, 24, 16);
  stone(p, 42, F + 22, 20, 36);
  timber(p, 42, F + 22, 20, 14, 6);
  windowPx(p, 54, F + 40, true);
  chimney(p, 55, F + 2, 5, 12);
  // west wing: a stone store with a loading door
  tiles(p, 0, F + 12, 20, 14);
  stone(p, 2, F + 24, 16, 34);
  box(p, 5, F + 44, 9, 14, K.woodDk);
  p.rect(6, F + 45, 7, 1, K.woodDeep);
  p.line(6, F + 46, 12, F + 56, K.woodDeep);
  windowPx(p, 8, F + 30, true);
  // great hall
  tiles(p, 8, F - 4, 44, 24);
  stone(p, 10, F + 18, 40, 40);
  timber(p, 10, F + 18, 40, 13, 7);
  for (const x of [13, 40]) archWin(p, x, F + 36, 5, 8, x === 13);
  archWin(p, 33, F + 36, 4, 8, true);
  // bell tower rising through the roof, left of centre
  stone(p, 18, F - 12, 15, 70);
  crenel(p, 17, F - 14, 17);
  box(p, 22, F - 7, 7, 9, INK);
  p.rect(24, F - 5, 3, 4, K.gold);
  p.rect(23, F - 2, 5, 1, K.gold);
  p.set(24, F - 5, K.white);
  archWin(p, 23, F + 8, 5, 7, true);
  gate(p, 20, F + 40, 11, 18);
  banner(p, 37, F + 21, 6, 12);
  flag(p, 32, 1, 14);
  // steps and props
  box(p, 18, F + 57, 15, 3, K.l);
  p.rect(19, F + 58, 13, 1, C.stoneLit);
  barrel(p, 36, F + 52);
  crate(p, 56, F + 56);
  hay(p, 0, F + 58, 8, 5);
  // (PARODY.md: the slot where the gold goes in by the neat load)
  goldSlot(p, 34, 64);
}

/** Keep: a squared stone donjon behind a crenellated curtain wall and gatehouse, one round corner tower. */
function keep(p: Pix, F: number) {
  // round tower, back right
  stone(p, 44, F - 8, 18, 52);
  cylinder(p, 44, F - 8, 18, 52);
  cone(p, 52, 3, 11, F - 6);
  archWin(p, 50, F + 2, 4, 6, true);
  slit(p, 52, F + 16);
  // donjon with a hipped roof behind its parapet
  tiles(p, 10, F - 18, 36, 16);
  stone(p, 8, F - 6, 38, 48);
  crenel(p, 7, F - 8, 40);
  for (const x of [13, 21, 35]) archWin(p, x, F + 4, 4, 7, x !== 21);
  archWin(p, 25, F + 4, 6, 9, true);
  slit(p, 15, F + 18);
  slit(p, 39, F + 18);
  banner(p, 18, F + 16, 6, 14);
  banner(p, 32, F + 16, 6, 14);
  // square corner turret, front left
  stone(p, 0, F + 14, 14, 46);
  crenel(p, -1, F + 12, 16);
  slit(p, 7, F + 22);
  // curtain wall and gatehouse
  stone(p, 12, F + 38, 52, 24);
  crenel(p, 12, F + 34, 52);
  stone(p, 20, F + 26, 22, 36);
  crenel(p, 19, F + 24, 24);
  slit(p, 25, F + 31, 4);
  slit(p, 36, F + 31, 4);
  gate(p, 25, F + 44, 12, 18, true);
  windowPx(p, 52, F + 46);
  flag(p, 52, 0, 4);
  flag(p, 6, F + 2, 10);
}

/** Castle: a white-stone fortress — tall central keep with spire, great round towers, gatehouse. */
function castle(p: Pix, F: number) {
  // right round tower (shorter)
  stone(p, 46, F + 4, 18, 52, 'white');
  cylinder(p, 46, F + 4, 18, 52);
  cone(p, 54, F - 12, 10, F + 6);
  archWin(p, 52, F + 12, 4, 6, true);
  // central keep
  tiles(p, 14, F - 14, 36, 16);
  cone(p, 31, 3, 6, F - 6);
  stone(p, 16, F - 2, 32, 46, 'white');
  crenel(p, 15, F - 4, 34, 'white');
  archWin(p, 20, F + 6, 4, 7, true);
  archWin(p, 29, F + 4, 6, 10, true);
  p.rect(31, F + 5, 2, 8, INK);
  archWin(p, 40, F + 6, 4, 7);
  banner(p, 21, F + 16, 6, 13);
  banner(p, 37, F + 16, 6, 13);
  // left great tower (tallest), its cone the highest point
  cone(p, 9, 4, 10, F - 8);
  stone(p, 0, F - 8, 20, 64, 'white');
  cylinder(p, 0, F - 8, 20, 64);
  crenel(p, -1, F - 10, 22, 'white');
  archWin(p, 8, F - 2, 4, 6, true);
  archWin(p, 8, F + 12, 4, 6);
  slit(p, 10, F + 26);
  // curtain wall
  stone(p, 16, F + 42, 34, 20, 'white');
  crenel(p, 16, F + 38, 34, 'white');
  // gatehouse with twin turrets
  stone(p, 20, F + 34, 24, 28, 'white');
  crenel(p, 19, F + 32, 26, 'white');
  slit(p, 24, F + 39, 4);
  slit(p, 39, F + 39, 4);
  gate(p, 26, F + 44, 12, 18, true);
  // gold trims on the keep
  p.rect(17, F + 1, 30, 1, K.gold);
  flag(p, 54, F - 24, 10);
}

// ---------------------------------------------------------------------------
// military

/** Barracks: a long stone hall with a great gate, a square tower, and a drill yard with targets. */
function barracks(p: Pix, F: number) {
  yard(p, 0, F + 30, 48, 18, 2);
  tiles(p, 8, F - 8, 40, 20);
  stone(p, 10, F + 8, 36, 26);
  timber(p, 10, F + 8, 36, 7, 7);
  archWin(p, 39, F + 18, 4, 6, true);
  gate(p, 21, F + 16, 14, 18);
  // tower, left
  stone(p, 1, F - 8, 14, 42);
  crenel(p, 0, F - 10, 16);
  slit(p, 7, F - 2);
  archWin(p, 6, F + 9, 4, 6, true);
  banner(p, 5, F + 18, 6, 11);
  flag(p, 13, 0, 4);
  // drill yard: straw target on an easel, a practice dummy, a spear rack
  // target
  p.line(36, F + 46, 39, F + 38, K.woodDeep);
  p.line(43, F + 46, 40, F + 38, K.woodDeep);
  layer(p, (q) =>
    q.ellipse(39.5, F + 37, 5, 5, (_x, _y, nx, ny) => {
      const d = Math.hypot(nx, ny);
      return d > 0.75 ? K.gold : d > 0.5 ? K.white : d > 0.25 ? INK : K.gold;
    }),
  );
  p.line(41, F + 35, 44, F + 32, K.woodDeep); // an arrow in it
  p.set(44, F + 32, K.white);
  // dummy
  layer(p, (q) => {
    q.rect(9, F + 34, 2, 13, K.woodDeep);
    q.rect(4, F + 37, 12, 2, K.woodDk);
    q.ellipse(10, F + 41, 3, 3.5, K.gold);
    q.ellipse(10, F + 34, 2.5, 2.5, K.wood);
  });
  p.rect(4, F + 38, 12, 1, K.woodDeep);
  p.rect(8, F + 42, 4, 1, K.bark);
  p.rect(8, F + 40, 1, 1, K.white);
  p.set(9, F + 33, K.white);
  // spear rack
  for (const x of [20, 23, 26]) {
    p.rect(x, F + 36, 1, 10, K.woodDeep);
    p.set(x, F + 35, K.white);
    p.set(x, F + 34, C.stoneLit);
  }
  p.rect(18, F + 42, 11, 2, K.woodDk);
  p.rect(18, F + 44, 11, 1, INK);
}

/** Corbels under a parapet: the heavy overhang of a fighting top. */
function corbels(p: Pix, x: number, y: number, w: number) {
  for (let xx = x; xx + 2 <= x + w; xx += 4) {
    box(p, xx, y, 3, 3, C.stone);
    p.set(xx + 1, y + 1, C.stoneDk);
  }
}

function footing(p: Pix, x: number, y: number, w: number, h: number) {
  // battered base: a sloped stone skirt
  layer(p, (q) =>
    q.poly(
      [
        [x, y + h],
        [x + 2, y],
        [x + w - 2, y],
        [x + w, y + h],
      ],
      C.stone,
    ),
  );
  for (let yy = y + 1; yy < y + h; yy++) {
    const ly = (yy - y - 1) % 3;
    for (let xx = x + 1; xx < x + w - 1; xx++) {
      if (!p.has(xx, yy) || p.col(xx, yy) === INK) continue;
      if (ly === 2 || (xx + ((yy - y) / 3 | 0) * 3) % 6 === 0) p.set(xx, yy, C.stoneDk);
      else if (ly === 0) p.set(xx, yy, C.stoneLit);
    }
  }
  cylinder(p, x, y, w, h, 0.25);
}

function tower(p: Pix, F: number) {
  // Watchtower: a slender timber lookout on a stone footing.
  footing(p, 6, F + 18, 20, 12);
  // shaft with corner posts and a ladder
  planks(p, 10, F - 2, 12, 22);
  layer(p, (q) => {
    q.rect(9, F - 2, 2, 22, K.woodDeep);
    q.rect(21, F - 2, 2, 22, K.woodDeep);
  });
  p.line(11, F + 8, 20, F, K.woodDeep);
  p.line(11, F + 17, 20, F + 9, K.woodDeep);
  box(p, 13, F + 21, 6, 9, K.woodDk);
  p.rect(14, F + 22, 4, 1, K.woodDeep);
  // lookout cabin with a railing, overhanging
  timber(p, 6, F - 11, 20, 9, 6);
  box(p, 9, F - 9, 4, 4, C.glow);
  box(p, 19, F - 9, 4, 4, C.window);
  box(p, 4, F - 3, 24, 3, K.woodDk);
  p.rect(5, F - 2, 22, 1, K.woodDeep);
  for (const x of [6, 25]) p.line(x, F, x + (x < 16 ? 3 : -3), F + 4, K.woodDeep);
  cone(p, 15, 1, 12, F - 10);
  flag(p, 26, F - 23, 10);
}

/**
 * Wardstone: a chapel-dressed limestone obelisk as tall as a watchtower's cabin, a gold Sun disc near
 * its top, a channel of pale aether runes down its face (they glow at night, pixel/lighting.ts), a
 * band of team cloth round the shaft, on a stepped plinth inside a low ring of stones that anchors
 * the dome.
 */
function wardstone(p: Pix, F: number) {
  const LS = [0x5e5a50, 0x868070, 0xaaa290, 0xcbc4ae]; // limestone, shade → lit
  const cx = 16,
    base = F + 18;
  // the ring of anchor stones: the back half, then (after the obelisk) the front half
  const ring = (front: boolean) =>
    layer(p, (q) => {
      for (let a = 0; a < 12; a++) {
        const t = (a / 12) * Math.PI * 2;
        const sy = Math.sin(t);
        if (front !== sy > 0) continue;
        const x = Math.round(cx + Math.cos(t) * 13) - 1,
          y = Math.round(base + 6 + sy * 5) - 2;
        q.rect(x, y, 3, 3, LS[1]);
        q.rect(x, y, 3, 1, LS[3]);
        q.set(x + 2, y + 2, LS[0]);
      }
    });
  ring(false);
  // stepped plinth
  layer(p, (q) => {
    q.rect(cx - 9, base + 3, 18, 4, LS[1]);
    q.rect(cx - 9, base + 3, 18, 1, LS[3]);
    q.rect(cx - 7, base, 14, 3, LS[2]);
    q.rect(cx - 7, base, 14, 1, LS[3]);
    q.rect(cx + 4, base + 1, 3, 2, LS[1]);
    q.rect(cx + 6, base + 4, 3, 3, LS[0]);
  });
  // the shaft, tapering, lit on the left and shaded on the right, courses every six rows
  const top = 10;
  layer(p, (q) => {
    for (let y = top; y < base; y++) {
      const t = (y - top) / (base - top);
      const hw = 3 + t * 2;
      for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) {
        const u = (x - (cx - hw)) / (hw * 2);
        let c = u < 0.3 ? LS[3] : u > 0.7 ? LS[1] : LS[2];
        if ((y - top) % 7 === 6) c = u > 0.7 ? LS[0] : LS[1];
        q.set(x, y, c);
      }
    }
    // the pyramidion
    for (let y = top - 6; y < top; y++) {
      const hw = ((y - (top - 6)) / 6) * 3;
      for (let x = Math.round(cx - hw); x <= Math.round(cx + hw) - 1; x++) q.set(x, y, x < cx ? LS[3] : LS[1]);
    }
  });
  // the Sun disc, near the top
  layer(p, (q) => {
    q.ellipse(cx - 0.5, top + 5, 4, 4, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.6 ? 0xa07820 : nx + ny < -0.4 ? 0xf0c838 : 0xe0b030));
    q.set(cx - 1, top + 5, 0xa07820);
  });
  // a band of team cloth round the shaft, its tail lifting on the wind
  layer(p, (q) => {
    q.rect(cx - 4, top + 9, 8, 2, C.roof);
    q.rect(cx - 4, top + 10, 8, 1, C.roofDk);
    q.line(cx + 4, top + 9, cx + 8, top + 11, C.roof);
    q.line(cx + 4, top + 10, cx + 7, top + 12, C.roofDk);
  }, false);
  // the aether channel: a recessed groove with runes stacked down it
  p.rect(cx - 1, top + 13, 2, base - top - 15, LS[0]);
  for (let y = top + 14, k = 0; y < base - 3; y += 4, k++) {
    p.set(cx - 1 + (k & 1), y, AETHER);
    p.set(cx - 1, y + 1, AETHER);
    p.set(cx, y + 1, AETHER);
    if (k % 3 === 1) p.set(cx - 1, y + 2, AETHER);
  }
  ring(true);
}

/**
 * The Colossus of Saint Oswy, being raised. The site is all anyone sees of it as a building (on
 * completion it walks off as a unit), so this is the last stage of the build: a great foundation
 * stone with the saint's reliquary on it, the lower courses of a pale bell-tower standing hollow
 * and ragged inside a cage of timber scaffolding, a hoist swinging a block up, the bell waiting on
 * its chocks. It should look fragile: it holds a quarter of the walker's health.
 */
function colossusSite(p: Pix, F: number) {
  const LS = [0x5e5a50, 0x868070, 0xaaa290, 0xcbc4ae]; // limestone, shade → lit
  const POLE = 0x3e3226,
    POLE_LIT = 0x6a5844,
    PLANK = 0x5a4a38,
    ROPE = 0x9a8c6c,
    HOLLOW = 0x2a2620;
  // trodden earth, chips and spoil
  layer(
    p,
    (q) =>
      q.ellipse(24, F + 34, 24, 14, (x, y) => {
        const h = (x * 7 + y * 13) % 17;
        return h === 0 ? LS[1] : h === 5 ? 0x463a2c : 0x54463a;
      }),
    false,
  );
  // back scaffold poles, seen over the tower's ragged top
  for (const [x, top] of [
    [20, 6],
    [40, 3],
  ])
    p.rect(x, top, 1, F - top, POLE);
  // the foundation stone: one great dressed slab, its front carved with the saint's sun, worn
  layer(p, (q) => {
    q.rect(4, F + 20, 40, 13, LS[2]);
    q.rect(4, F + 20, 40, 1, LS[3]);
    for (let x = 4; x < 44; x++) if ((x - 4) % 10 === 9) q.rect(x, F + 21, 1, 12, LS[1]);
    q.rect(4, F + 33, 40, 8, LS[1]);
    q.rect(4, F + 39, 40, 2, LS[0]);
    for (let x = 4; x < 44; x++) if ((x - 9) % 10 === 9) q.rect(x, F + 33, 1, 6, LS[0]);
  });
  p.ellipse(24, F + 36, 3, 2, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.45 ? LS[0] : null));
  // the tower: the front wall and east wall stand to uneven courses, hollow behind
  const TX = 19,
    TW = 22,
    base = F + 30;
  // each wall's top per 4 px of blocks, left → right: laid to different courses, so ragged
  const tops = [F - 2, F - 2, F + 2, F + 6, F + 6, F + 14];
  const backs = [F - 10, F - 12, F - 8, F - 6, F - 2, F + 4];
  layer(p, (q) => {
    // east wall receding up and right, in shade
    const eTop = tops[tops.length - 1];
    for (let i = 0; i < 5; i++) for (let y = eTop - i - 4 + (i & 1) * 3; y < base - i; y++) q.set(TX + TW + i, y, (y - base) % 4 === 0 ? LS[0] : i === 0 ? LS[1] : LS[0]);
    for (let x = TX; x < TX + TW; x++) {
      const b = Math.min(tops.length - 1, ((x - TX) / 4) | 0);
      const ft = tops[b];
      // the back wall's inner face over the hollow, and its top
      const bt = backs[b];
      q.set(x, bt, LS[2]);
      for (let y = bt + 1; y < ft; y++) q.set(x, y, y - bt < 3 ? LS[0] : HOLLOW);
      // the front wall, coursed, lit on the left
      const u = (x - TX) / TW;
      for (let y = ft; y < base; y++) {
        const row = ((base - y) / 4) | 0;
        let c = u < 0.25 ? LS[3] : u > 0.8 ? LS[1] : LS[2];
        if ((base - y) % 4 === 0 || (x - TX + (row & 1) * 3) % 7 === 0) c = LS[1];
        if (y === ft) c = LS[3];
        q.set(x, y, c);
      }
    }
  });
  // the door arch at its foot, and a fallen block lying on the slab
  layer(p, (q) => {
    q.rect(28, base - 10, 6, 10, HOLLOW);
    q.rect(29, base - 11, 4, 1, HOLLOW);
  }, false);
  layer(p, (q) => {
    q.rect(15, F + 25, 5, 3, LS[2]);
    q.rect(15, F + 25, 5, 1, LS[3]);
  });
  // the saint's reliquary on the slab, a candle burning at each end (they glow at night)
  layer(p, (q) => {
    q.rect(6, F + 26, 8, 4, 0x4e3a22);
    q.rect(6, F + 26, 8, 1, 0x8a6418);
    q.rect(7, F + 24, 6, 2, 0x6a4c1c);
    q.rect(9, F + 23, 2, 1, 0x8a6418);
    q.set(9, F + 28, 0xb08820);
    q.set(10, F + 28, 0xb08820);
  });
  for (const x of [5, 15]) {
    p.rect(x, F + 27, 1, 3, 0xd8d0bc);
    p.set(x, F + 26, FLAME[1]);
  }
  // the scaffold: standards, ledgers at each lift, braces, and plank decks
  const standards: [number, number][] = [
    [18, 4],
    [30, 1],
    [44, 7],
  ];
  for (const [x, top] of standards) {
    p.rect(x, top, 1, F + 32 - top, POLE);
    p.rect(x + 1, top + 1, 1, F + 31 - top, POLE_LIT);
  }
  for (const [y, x0, x1] of [
    [F + 18, 16, 47],
    [F + 6, 16, 47],
    [F - 6, 16, 46],
    [F - 16, 17, 33],
  ]) {
    p.rect(x0, y, x1 - x0, 1, POLE);
    for (const [x] of standards) if (x > x0 && x < x1) p.set(x, y - 1, ROPE);
  }
  p.line(19, F + 17, 29, F + 7, POLE);
  p.line(31, F + 5, 43, F - 5, POLE);
  p.line(45, F + 17, 45, F + 7, POLE);
  p.line(31, F + 17, 43, F + 7, POLE);
  for (const [y, x0, x1] of [
    [F + 4, 16, 31],
    [F - 8, 30, 46],
  ]) {
    p.rect(x0, y, x1 - x0, 2, PLANK);
    p.rect(x0, y, x1 - x0, 1, POLE_LIT);
  }
  // a ladder up the first lift
  for (let y = F + 8; y < F + 30; y += 3) p.rect(11, y, 4, 1, POLE_LIT);
  p.line(11, F + 30, 12, F + 6, POLE);
  p.line(14, F + 30, 15, F + 6, POLE);
  // the hoist: a jib off the top of the middle standard, a block swinging up on its rope
  p.line(30, 2, 9, 7, POLE);
  p.line(30, 9, 13, 7, POLE);
  p.line(10, 8, 10, F + 2, ROPE);
  layer(p, (q) => {
    q.rect(7, F + 2, 7, 5, LS[2]);
    q.rect(7, F + 2, 7, 1, LS[3]);
    q.rect(12, F + 3, 2, 4, LS[1]);
  });
  p.line(30, 3, 46, F + 34, ROPE);
  // team pennants on the standards' heads
  for (const [x, top] of standards) {
    p.rect(x + 1, top, 4, 2, C.roof);
    p.rect(x + 1, top + 1, 3, 1, C.roofDk);
    p.set(x + 5, top, C.roof);
    p.set(x + 4, top + 2, C.roofDk);
  }
  // the bell, waiting on its chocks: dark bronze gone green in streaks, a bright worn lip
  const bx = 8,
    by = F + 32;
  const flare = [1, 3, 4, 4, 4, 4, 4, 5, 5, 6, 6];
  layer(p, (q) => {
    q.rect(bx - 6, by + 12, 4, 3, PLANK);
    q.rect(bx + 2, by + 12, 4, 3, PLANK);
    flare.forEach((hw, i) => {
      for (let x = bx - hw; x < bx + hw; x++) {
        const u = (x - (bx - hw) + 0.5) / (hw * 2);
        q.set(x, by + i, i === 0 ? 0x30240e : u < 0.3 ? 0x8a6a20 : u > 0.72 ? 0x30240e : 0x5a4620);
      }
    });
    q.rect(bx - 6, by + 11, 12, 1, 0x9a7a28);
    q.rect(bx - 5, by + 12, 10, 1, 0x1a140c);
  });
  for (const [x, y] of [
    [bx - 1, by + 3],
    [bx - 1, by + 4],
    [bx + 2, by + 6],
    [bx + 2, by + 7],
    [bx + 2, by + 8],
    [bx - 3, by + 8],
    [bx - 3, by + 9],
  ])
    p.set(x, y, 0x5f7a66);
  p.rect(bx - 4, by + 4, 8, 1, 0x30240e);
  // the windlass that works the hoist, and dressed blocks stacked for the next courses
  layer(p, (q) => {
    q.rect(40, F + 38, 7, 5, 0x5a4a38);
    q.rect(41, F + 37, 5, 1, POLE_LIT);
    q.rect(42, F + 39, 3, 3, ROPE);
    q.rect(20, F + 42, 8, 4, LS[2]);
    q.rect(20, F + 42, 8, 1, LS[3]);
    q.rect(28, F + 43, 7, 4, LS[1]);
    q.rect(28, F + 43, 7, 1, LS[2]);
    q.rect(23, F + 39, 7, 3, LS[2]);
    q.rect(23, F + 39, 7, 1, LS[3]);
  });
}

function guardtower(p: Pix, F: number) {
  // Guard Tower: a stone tower with a corbelled, crenellated fighting top under a tall roof.
  footing(p, 4, F + 20, 24, 10);
  stone(p, 7, F - 4, 18, 26);
  cylinder(p, 7, F - 4, 18, 26);
  cone(p, 15, 1, 12, F - 8);
  corbels(p, 5, F - 4, 23);
  crenel(p, 4, F - 8, 24);
  slit(p, 16, F + 2);
  slit(p, 10, F + 6, 4);
  slit(p, 22, F + 6, 4);
  banner(p, 12, F + 8, 7, 11);
  gate(p, 13, F + 21, 7, 9);
}

function cannontower(p: Pix, F: number) {
  // Cannon Tower: a squat, massive drum with a corbelled gun deck and a cannon over the parapet.
  footing(p, 0, F + 18, 32, 12);
  stone(p, 3, F - 6, 26, 26);
  cylinder(p, 3, F - 6, 26, 26);
  p.rect(4, F + 4, 24, 2, C.stoneDeep);
  // cannon on the deck, barrel run out over the parapet to the left
  layer(p, (q) => {
    q.line(5, F - 17, 18, F - 10, K.d);
    q.line(5, F - 16, 18, F - 9, K.d);
    q.line(6, F - 15, 18, F - 8, K.d);
    q.line(6, F - 14, 18, F - 7, K.d);
    q.rect(15, F - 12, 8, 4, K.woodDeep);
  });
  p.line(6, F - 17, 17, F - 11, K.m);
  layer(p, (q) => q.ellipse(5, F - 15.5, 2, 2.5, K.d));
  p.set(4, F - 16, INK);
  p.set(4, F - 15, INK);
  // heavy fighting top
  corbels(p, 1, F - 6, 30);
  crenel(p, 0, F - 9, 32);
  // gun ports with muzzles
  for (const x of [8, 23]) {
    box(p, x - 2, F + 7, 6, 5, C.stoneDeep);
    layer(p, (q) => q.ellipse(x + 1, F + 9.5, 1.6, 1.6, K.m), false);
    p.set(x + 1, F + 9, INK);
  }
  banner(p, 13, F + 6, 6, 9);
  gate(p, 12, F + 19, 8, 11);
  flag(p, 28, F - 22, 10, true);
  // cannonball pyramid
  for (const [x, y] of [
    [25, F + 29],
    [29, F + 29],
    [27, F + 26],
  ]) {
    layer(p, (q) => q.ellipse(x, y, 2, 2, K.d));
    p.set(x - 1, y - 1, K.m);
  }
}

// ---------------------------------------------------------------------------
// economy and tech

function mill(p: Pix, F: number) {
  // Sawmill: an open timber shed with a great circular saw cutting a log, and log stacks.
  yard(p, 0, F + 30, 48, 18, 3);
  tiles(p, 12, F - 10, 36, 18);
  planks(p, 14, F + 6, 32, 24);
  // open front bay showing the dark interior and saw bench
  box(p, 22, F + 12, 20, 18, K.dirt);
  p.rect(23, F + 13, 18, 2, INK);
  p.rect(22, F + 11, 20, 2, K.woodDeep);
  for (const x of [22, 41]) box(p, x, F + 10, 2, 20, K.woodDk);
  // great saw on the gable end, cutting a log on its bench
  layer(p, (q) => q.rect(1, F + 26, 28, 3, K.woodDk));
  p.rect(2, F + 29, 2, 6, K.woodDeep);
  p.rect(25, F + 29, 2, 6, K.woodDeep);
  sawBlade(p, 13, F + 14, 12);
  logSide(p, 0, F + 21, 22, 5);
  // sawdust
  layer(p, (q) => q.ellipse(14, F + 33, 5, 2, K.gold), false);
  // stacked logs
  for (const [x, y] of [
    [31, F + 43],
    [37, F + 43],
    [43, F + 43],
    [34, F + 38],
    [40, F + 38],
    [37, F + 33],
  ])
    logEnd(p, x, y, 3);
  logSide(p, 2, F + 40, 20, 5);
}

function smith(p: Pix, F: number) {
  // Smithy: a stone forge-house with a tall chimney, an open glowing forge, an anvil out front.
  yard(p, 0, F + 30, 48, 18, 4);
  tiles(p, 0, F - 8, 46, 18);
  stone(p, 2, F + 8, 42, 24);
  // chimney through the roof
  chimney(p, 32, 0, 10, F + 10);
  // forge mouth glowing
  layer(p, (q) => {
    q.rect(5, F + 14, 18, 18, C.stone);
    q.ellipse(14, F + 16, 9, 4, C.stone);
  });
  layer(p, (q) => {
    q.rect(8, F + 17, 12, 15, INK);
    q.ellipse(14, F + 18, 6, 3, INK);
  }, false);
  layer(p, (q) => {
    q.ellipse(14, F + 27, 6, 4, K.gold);
  }, false);
  p.ellipse(14, F + 27, 3, 2, K.white);
  p.rect(8, F + 29, 12, 3, K.bark);
  p.rect(8, F + 30, 12, 1, K.dirt);
  for (const x of [9, 13, 17]) p.set(x, F + 29, K.gold);
  // door under a team awning
  box(p, 30, F + 20, 8, 12, K.woodDk);
  p.rect(31, F + 21, 6, 1, K.woodDeep);
  p.rect(33, F + 21, 1, 10, K.woodDeep);
  awning(p, 26, F + 14, 18, 4);
  // anvil on a stump
  layer(p, (q) => {
    q.rect(24, F + 41, 6, 5, K.woodDk);
    q.rect(24, F + 41, 6, 1, K.wood);
  });
  layer(p, (q) => {
    q.rect(20, F + 35, 13, 3, K.d);
    q.rect(17, F + 35, 3, 2, K.d);
    q.rect(24, F + 38, 5, 3, K.d);
    q.rect(22, F + 40, 9, 1, K.d);
  });
  p.rect(18, F + 35, 15, 1, K.l);
  p.rect(20, F + 36, 13, 1, K.m);
  // hammer resting on it
  p.rect(28, F + 33, 4, 2, K.m);
  p.line(30, F + 35, 33, F + 38, K.woodDeep);
  // quench barrel and swords
  barrel(p, 40, F + 37);
  p.rect(5, F + 36, 1, 8, K.white);
  p.rect(4, F + 41, 3, 1, K.gold);
  p.rect(9, F + 37, 1, 7, K.white);
  p.rect(8, F + 41, 3, 1, K.gold);
  p.rect(3, F + 44, 9, 1, K.woodDeep);
}

const HORSE_KEY: Record<string, number> = { k: INK, b: K.bark, d: K.woodDeep, m: K.dirt, w: K.white, n: K.dirt };
const HORSE = [
  '.....k.k....',
  '....kbkbk...',
  '...kbbbbmk..',
  '..kbkbbbbmk.',
  '.kbbbbbbbbmk',
  'kbbwbbbbbbmk',
  'kbbwbbdbbbmk',
  'kdnbbk.kbbmk',
  '.kkkk..kbbmk',
];

function stables(p: Pix, F: number) {
  // Stables: a long timber barn with dutch-door stalls, a horse looking out, hayloft gable.
  yard(p, 0, F + 34, 48, 14, 5);
  tiles(p, 10, F - 6, 38, 18);
  planks(p, 2, F + 10, 44, 26);
  // hayloft gable, left
  gable(p, 0, F + 12, 24, 22, (_x, y) => ((y - F) % 3 === 2 ? K.woodDk : K.wood));
  box(p, 9, F + 2, 6, 7, INK);
  p.rect(10, F + 5, 4, 3, K.gold);
  p.set(11, F + 4, K.gold);
  p.set(12, F + 6, K.white);
  p.rect(11, F - 1, 2, 2, K.woodDeep);
  // stalls
  for (const [i, x] of [6, 20, 34].entries()) {
    box(p, x, F + 18, 10, 17, K.woodDeep);
    p.rect(x + 1, F + 19, 8, 7, INK);
    box(p, x, F + 26, 10, 9, K.woodDk);
    p.line(x + 1, F + 27, x + 8, F + 33, K.woodDeep);
    p.line(x + 8, F + 27, x + 1, F + 33, K.woodDeep);
    if (i === 1) p.stamp(x - 3, F + 18, HORSE, HORSE_KEY);
  }
  awning(p, 4, F + 13, 42, 3);
  // horseshoe over the middle stall
  p.stamp(23, F + 9, ['k...k', 'yk.ky', 'y...y', '.yyy.'], { k: INK, y: K.gold });
  // hay and trough
  hay(p, 2, F + 38, 9, 7);
  hay(p, 8, F + 41, 9, 6);
  box(p, 30, F + 39, 14, 5, K.woodDk);
  p.rect(31, F + 40, 12, 1, C.window);
  p.rect(31, F + 42, 12, 1, K.woodDeep);
}

function ledge(p: Pix, x: number, y: number, w: number) {
  box(p, x, y, w, 3, C.stoneLit);
  p.rect(x + 1, y + 1, w - 2, 1, K.gold);
}

const SHARD = ['.k.', 'kwk', 'kyk', 'kyk', '.k.'];
function arcane(p: Pix, F: number) {
  // Arcanum: a tiered mage tower of white stone, gold-trimmed, every window lit.
  flags(p, 2, F + 36, 44, 12);
  // library wing, low on the left
  tiles(p, 0, F + 8, 24, 14);
  stone(p, 2, F + 20, 20, 20);
  archWin(p, 5, F + 26, 4, 7, true);
  archWin(p, 13, F + 26, 4, 7, true);
  // base tier
  stone(p, 21, F + 14, 24, 30, 'white');
  cylinder(p, 21, F + 14, 24, 30);
  gate(p, 29, F + 31, 8, 13);
  archWin(p, 24, F + 22, 3, 6, true);
  archWin(p, 39, F + 22, 3, 6, true);
  // middle tier
  stone(p, 24, F - 2, 18, 17, 'white');
  cylinder(p, 24, F - 2, 18, 17);
  archWin(p, 30, F + 1, 6, 11, true);
  p.rect(32, F + 2, 2, 9, K.white);
  p.rect(30, F + 6, 6, 1, K.bark);
  ledge(p, 20, F + 13, 26);
  // lantern tier
  stone(p, 27, F - 12, 12, 11, 'white');
  cylinder(p, 27, F - 12, 12, 11);
  layer(p, (q) => q.ellipse(33, F - 7, 3, 3, K.gold));
  p.ellipse(33, F - 7, 1.5, 1.5, K.white);
  ledge(p, 23, F - 3, 20);
  cone(p, 32, 3, 9, F - 11);
  // floating crystal shards
  p.stamp(43, F - 16, SHARD, { k: INK, w: K.white, y: K.gold });
  p.stamp(20, F - 8, SHARD, { k: INK, w: K.white, y: K.gold });
  p.stamp(45, F + 2, ['.k.', 'kyk', '.k.'], { k: INK, y: K.gold });
  // orb on a pedestal in the court
  box(p, 9, F + 41, 5, 6, K.l);
  p.rect(10, F + 42, 3, 1, C.stoneLit);
  layer(p, (q) => q.ellipse(11.5, F + 38, 3, 3, K.gold));
  p.set(10, F + 37, K.white);
  p.set(11, F + 37, K.white);
}

function aviary(p: Pix, F: number) {
  // Eyrie: a tall braced timber perch carrying a great nest, over a stone roost.
  flags(p, 2, F + 34, 44, 14);
  // perch: two splayed legs, X-braced, with a ladder between
  const legX = (y: number, side: number) => {
    const t = (y - (F - 6)) / 44;
    return side < 0 ? 11 - t * 6 : 25 + t * 6;
  };
  layer(p, (q) => {
    for (const side of [-1, 1])
      for (let y = F - 6; y < F + 38; y++) q.rect(Math.round(legX(y, side)) - 1, y, 3, 1, K.woodDk);
    for (let y = F - 6; y < F + 38; y++) q.set(Math.round(legX(y, -1)) - 1, y, K.wood);
  });
  for (let y = F - 2; y < F + 34; y += 12) {
    const a0 = Math.round(legX(y, -1)) + 2,
      b0 = Math.round(legX(y, 1)) - 2,
      a1 = Math.round(legX(y + 11, -1)) + 2,
      b1 = Math.round(legX(y + 11, 1)) - 2;
    p.line(a0, y, b1, y + 11, K.woodDeep);
    p.line(b0, y, a1, y + 11, K.woodDeep);
    p.rect(a1 - 1, y + 11, b1 - a1 + 3, 1, K.woodDeep);
  }
  layer(p, (q) => {
    q.rect(15, F - 6, 1, 44, K.woodDeep);
    q.rect(20, F - 6, 1, 44, K.woodDeep);
    for (let y = F - 4; y < F + 38; y += 3) q.rect(16, y, 4, 1, K.wood);
  }, false);
  // stone footing
  stone(p, 3, F + 37, 28, 8);
  // roost house, right
  tiles(p, 26, F + 8, 22, 14);
  stone(p, 28, F + 20, 18, 25);
  gate(p, 33, F + 31, 8, 14, true);
  // nest platform and nest
  layer(p, (q) => q.rect(3, F - 8, 32, 3, K.woodDk));
  layer(p, (q) =>
    q.ellipse(19, F - 12, 17, 6, (x, y, nx, ny) => {
      if (ny < -0.45) return null;
      const n = (x * 5 + y * 3) % 7;
      if (n === 0) return K.dirt;
      if (n === 3) return K.woodDk;
      return ny > 0.4 ? K.woodDeep : K.bark;
    }),
  );
  // eggs and a feather
  layer(p, (q) => {
    q.ellipse(14, F - 15, 1.8, 2.3, K.white);
    q.ellipse(18.5, F - 16, 1.8, 2.4, K.white);
    q.ellipse(23, F - 15, 1.8, 2.3, K.white);
  });
  for (const x of [14, 19, 23]) p.set(x, F - 14, C.stoneLit);
  // twigs poking out of the rim
  for (const [x, y, dx] of [
    [2, F - 13, -2],
    [36, F - 12, 2],
    [6, F - 16, -2],
    [31, F - 17, 2],
  ]) p.line(x, y, x + dx, y - 2, K.bark);
  // perch pole with a banner
  p.rect(30, 1, 1, F - 16, K.woodDeep);
  flag(p, 30, 0, 1);
  p.rect(28, 12, 6, 1, K.woodDeep);
  // a big feather on the ground
  p.line(4, F + 46, 10, F + 41, K.white);
  p.set(5, F + 46, K.m);
}

function shipyard(p: Pix, F: number) {
  // Shipyard: a hull on the slipway under a crane, with a boat shed.
  // slipway deck
  layer(p, (q) => {
    q.rect(0, F + 28, 48, 16, K.wood);
    for (let x = 0; x < 48; x += 4) q.rect(x, F + 28, 1, 16, K.woodDk);
    q.rect(0, F + 42, 48, 2, K.woodDeep);
    for (const x of [2, 22, 44]) q.rect(x, F + 44, 2, 4, K.woodDeep);
  });
  // shed, back right
  tiles(p, 26, F - 10, 22, 16);
  planks(p, 28, F + 4, 18, 24);
  box(p, 31, F + 12, 12, 16, INK);
  p.rect(32, F + 13, 10, 1, K.dirt);
  // crane: A-frame with a boom and hook
  layer(p, (q) => {
    q.line(4, F + 28, 9, 2, K.woodDk);
    q.line(5, F + 28, 10, 2, K.woodDk);
    q.line(14, F + 28, 10, 2, K.woodDk);
    q.line(15, F + 28, 11, 2, K.woodDk);
    q.line(9, 3, 26, 6, K.woodDeep);
    q.line(9, 4, 26, 7, K.woodDeep);
  });
  p.line(6, F + 16, 13, F + 16, K.woodDeep);
  flag(p, 9, 0, 2, true);
  // the hull on its cradle: planked from the bow, bare ribs still showing aft
  layer(p, (q) => {
    q.poly(
      [
        [0, F + 7],
        [7, F + 11],
        [44, F + 11],
        [43, F + 24],
        [14, F + 28],
        [4, F + 20],
      ],
      (x, y) => {
        const r = y - F;
        if (x > 32 && r < 19) return (x - 33) % 3 === 0 ? K.woodDeep : null;
        if (r < 12) return K.wood;
        if (r === 12) return C.roofLit;
        if (r === 13) return C.roof;
        if (r === 14) return C.roofDk;
        return r % 3 === 0 ? K.woodDeep : r % 3 === 1 ? K.wood : K.woodDk;
      },
    );
  });
  p.line(14, F + 27, 42, F + 23, K.woodDeep);
  // bow stem and a figurehead nub
  p.line(0, F + 8, 3, F + 6, K.bark);
  p.set(3, F + 5, K.gold);
  // crane line and hook down to the hull
  p.rect(24, 8, 1, F + 1, K.woodDeep);
  p.rect(23, F + 9, 3, 1, K.d);
  p.set(23, F + 8, K.d);
  // cradle blocks
  for (const x of [12, 22, 32]) box(p, x, F + 26, 5, 4, K.m);
  // planks waiting
  layer(p, (q) => {
    q.rect(4, F + 34, 18, 2, K.wood);
    q.rect(5, F + 36, 18, 2, K.woodDk);
  });
  barrel(p, 38, F + 32);
  crate(p, 30, F + 34);
}

function oilrig(p: Pix, F: number) {
  // Oil rig: a lattice derrick and pump house on a deck standing on pilings in the water.
  // pilings
  for (const x of [3, 15, 31, 43]) {
    box(p, x, F + 32, 3, 15, K.woodDeep);
    p.rect(x + 1, F + 33, 1, 13, K.bark);
  }
  p.line(5, F + 35, 15, F + 44, K.woodDeep);
  p.line(33, F + 44, 43, F + 35, K.woodDeep);
  // deck
  layer(p, (q) => {
    q.rect(0, F + 22, 48, 10, K.wood);
    for (let x = 0; x < 48; x += 4) q.rect(x, F + 22, 1, 8, K.woodDk);
    q.rect(0, F + 30, 48, 2, K.woodDeep);
  });
  // derrick
  layer(p, (q) => {
    q.line(14, F + 24, 22, 4, K.woodDk);
    q.line(15, F + 24, 23, 4, K.woodDk);
    q.line(34, F + 24, 26, 4, K.woodDk);
    q.line(33, F + 24, 25, 4, K.woodDk);
    for (let y = 8; y < F + 24; y += 7) {
      const t = (y - 4) / (F + 20);
      const a = Math.round(22 - t * 8),
        b = Math.round(26 + t * 8);
      q.rect(a, y, b - a + 1, 1, K.woodDeep);
    }
    q.rect(20, 2, 9, 3, K.woodDk);
  });
  for (let y = 8; y + 7 < F + 24; y += 7) {
    const t0 = (y - 4) / (F + 20),
      t1 = (y + 3) / (F + 20);
    p.line(Math.round(22 - t0 * 8), y, Math.round(26 + t1 * 8), y + 7, K.woodDeep);
  }
  // pipe and black oil running out of the well head
  box(p, 21, F + 16, 7, 8, K.d);
  p.rect(22, F + 17, 2, 6, K.m);
  flag(p, 24, 0, 1);
  // pump house
  tiles(p, 0, F + 2, 18, 12);
  planks(p, 2, F + 12, 14, 12);
  box(p, 6, F + 16, 5, 7, INK);
  chimney(p, 12, F - 2, 3, 8);
  // oil barrels and tank
  barrel(p, 36, F + 15, true);
  barrel(p, 41, F + 16, true);
  barrel(p, 38, F + 19, true);
}

function workshop(p: Pix, F: number) {
  // Tinker's Workshop: a timber workshop with a great cog wheel, stovepipe and crane arm.
  yard(p, 0, F + 34, 48, 14, 6);
  tiles(p, 4, F - 10, 40, 18);
  stone(p, 6, F + 6, 36, 30);
  timber(p, 6, F + 6, 36, 12, 7);
  // stovepipe
  layer(p, (q) => {
    q.rect(37, 2, 4, F + 2, K.m);
    q.rect(36, 0, 6, 3, K.d);
  });
  p.rect(37, 3, 1, F + 1, K.l);
  p.rect(37, 12, 4, 1, K.d);
  // big doors open on a contraption
  box(p, 22, F + 20, 16, 16, INK);
  p.rect(22, F + 18, 16, 2, K.woodDeep);
  gear(p, 30, F + 29, 5, 8, 'brass');
  // cog wheels on the wall
  gear(p, 12, F + 21, 9, 8, 'brass');
  gear(p, 21, F + 9, 5, 6, 'iron');
  awning(p, 20, F + 15, 20, 3);
  // yard: a cart wheel and crates
  layer(p, (q) =>
    q.ellipse(8, F + 41, 5, 5, (_x, _y, nx, ny) => {
      const d = Math.hypot(nx, ny);
      return d > 0.7 ? K.woodDk : d < 0.25 ? K.woodDeep : null;
    }),
  );
  p.line(4, F + 41, 12, F + 41, K.woodDk);
  p.line(8, F + 37, 8, F + 45, K.woodDk);
  crate(p, 36, F + 38, 7);
  crate(p, 41, F + 41, 6);
  barrel(p, 18, F + 39);
  // (PARODY.md: the workshop's small fire that never goes out)
  roofFire(p, 12, 9);
}

function chapel(p: Pix, F: number) {
  // Chapel of Light: a gabled nave with a rose window, a tall spire to the side.
  flags(p, 6, F + 36, 40, 12);
  // nave behind the façade
  tiles(p, 14, F - 2, 34, 14);
  stone(p, 16, F + 10, 30, 28, 'white');
  // the façade gable with its rose window
  gable(p, 13, F + 14, 34, 24, (_x, y) => ((y - F + 20) % 4 === 3 ? C.stoneLit : K.white));
  stone(p, 17, F + 14, 26, 24, 'white');
  // rose window
  layer(p, (q) =>
    q.ellipse(30, F + 8, 6, 6, (_x, _y, nx, ny) => {
      const d = Math.hypot(nx, ny);
      if (d > 0.8) return C.stoneLit;
      if (d < 0.25) return K.gold;
      const a = (Math.atan2(ny, nx) / (Math.PI * 2)) * 8;
      const f = a - Math.floor(a);
      if (f < 0.18) return INK;
      return Math.floor(a) % 2 ? K.gold : C.window;
    }),
  );
  p.set(28, F + 5, K.white);
  // doors
  gate(p, 25, F + 22, 10, 16);
  archWin(p, 20, F + 24, 3, 7, true);
  archWin(p, 38, F + 24, 3, 7, true);
  // bell tower and spire, left
  stone(p, 1, F - 4, 15, 42, 'white');
  cylinder(p, 1, F - 4, 15, 42, 0.3);
  box(p, 4, F - 1, 8, 9, INK);
  p.rect(6, F + 1, 4, 4, K.gold);
  p.rect(5, F + 4, 6, 1, K.gold);
  p.set(6, F + 1, K.white);
  p.rect(7, F + 5, 2, 1, K.bark);
  archWin(p, 6, F + 16, 4, 7, true);
  banner(p, 5, F + 26, 6, 10);
  cone(p, 8, 6, 9, F - 3, false);
  // the light: a gold sun-cross finial
  p.rect(8, 0, 2, 6, K.gold);
  p.rect(6, 2, 6, 2, K.gold);
  layer(p, (q) => {
    q.rect(8, 0, 2, 6, K.gold);
    q.rect(6, 2, 6, 2, K.gold);
  });
  p.rect(8, 2, 1, 1, K.white);
  // hedges
  bush(p, 4, F + 42, 3);
  bush(p, 44, F + 42, 3);
}

function refinery(p: Pix, F: number) {
  // Oil refinery: a great riveted storage tank, a distilling column and a pump house.
  yard(p, 0, F + 34, 48, 14, 7);
  // the store: a great timber vat of staves bound in iron hoops, pitch-stained, a plank lid
  // (a polished steel cylinder looked a world away from the rest of the kingdom)
  layer(p, (q) => {
    for (let x = 22; x < 46; x++) {
      const u = (x - 22) / 24;
      // staves: two tones alternating, lit on the left of the barrel, shaded on the right
      const stave = Math.floor((x - 22) / 3) & 1;
      const base = u < 0.3 ? K.wood : u > 0.7 ? K.woodDeep : stave ? K.woodDk : K.wood;
      for (let y = F - 1; y < F + 36; y++) q.set(x, y, (x - 22) % 3 === 0 && u > 0.08 ? K.woodDeep : base);
    }
    q.ellipse(34, F - 2, 12, 4, K.woodDk);
  });
  // the lid: planks across the top, lit at the back rim
  for (let x = 24; x < 45; x++) p.set(x, F - 4, K.wood);
  for (let x = 25; x < 44; x += 4) p.rect(x, F - 4, 1, 4, K.woodDeep);
  // iron hoops, and pitch running down from the lid
  for (const y of [F + 2, F + 18, F + 31]) {
    p.rect(22, y, 24, 2, K.d);
    p.rect(22, y, 24, 1, K.m);
  }
  for (const [x, len] of [
    [27, 9],
    [31, 5],
    [38, 12],
  ])
    for (let k = 0; k < len; k++) p.set(x + (k > len / 2 ? 1 : 0), F - 1 + k, 0x2a2018);
  // the owner's colours painted round the vat between the hoops
  p.rect(22, F + 9, 24, 4, C.roof);
  p.rect(22, F + 9, 24, 1, C.roofLit);
  p.rect(22, F + 12, 24, 1, C.roofDk);
  p.rect(33, F + 10, 2, 2, K.gold);
  // ladder up the tank
  for (let y = F; y < F + 34; y += 3) p.rect(41, y, 3, 1, K.d);
  p.rect(41, F, 1, 34, K.d);
  p.rect(43, F, 1, 34, K.d);
  // distilling column
  layer(p, (q) => {
    q.rect(13, 2, 7, F + 24, K.m);
    q.rect(12, 0, 9, 3, K.d);
  });
  p.rect(14, 3, 1, F + 22, K.l);
  for (let y = 8; y < F + 24; y += 6) p.rect(13, y, 7, 1, K.d);
  // pump house
  tiles(p, 0, F + 6, 18, 14);
  stone(p, 2, F + 18, 14, 18);
  box(p, 6, F + 26, 6, 10, K.woodDk);
  // pipes
  layer(p, (q) => {
    q.rect(16, F + 28, 7, 3, K.m);
    q.rect(19, F + 22, 3, 7, K.m);
  });
  p.rect(16, F + 28, 7, 1, K.l);
  // barrels and an oil slick
  layer(p, (q) => q.ellipse(14, F + 44, 8, 2, K.dirt), false);
  p.ellipse(14, F + 44, 6, 1, INK);
  barrel(p, 26, F + 38, true);
  barrel(p, 33, F + 39, true);
  barrel(p, 40, F + 38, true);
}

function foundry(p: Pix, F: number) {
  // Foundry: a tapering blast furnace glowing at crown and mouth, beside a casting shed.
  yard(p, 0, F + 34, 48, 14, 8);
  // casting shed
  tiles(p, 20, F - 2, 28, 18);
  stone(p, 22, F + 14, 24, 24);
  box(p, 30, F + 22, 12, 16, INK);
  layer(p, (q) => q.rect(31, F + 30, 10, 8, K.bark), false);
  p.rect(31, F + 33, 10, 1, K.gold);
  p.rect(32, F + 35, 3, 1, K.gold);
  p.rect(37, F + 35, 3, 1, K.gold);
  archWin(p, 24, F + 20, 4, 6, true);
  banner(p, 42, F + 17, 4, 9);
  // blast furnace
  layer(p, (q) =>
    q.poly(
      [
        [0, F + 38],
        [9, 3],
        [19, 3],
        [28, F + 38],
      ],
      (x, y) => {
        const row = Math.floor((y - 3) / 4);
        const ly = (y - 3) % 4;
        if (ly === 3 || (x + (row & 1) * 3) % 6 === 0) return C.stoneDeep;
        return ly === 0 ? C.stone : C.stoneDk;
      },
    ),
  );
  cylinder(p, 0, 3, 28, F + 35, 0.3);
  // iron hoops
  for (const y of [10, F - 2, F + 12]) {
    const t = (y - 3) / (F + 35);
    const a = Math.round(9 - t * 9) + 1,
      b = Math.round(19 + t * 9) - 1;
    p.rect(a, y, b - a + 1, 2, K.d);
    p.rect(a, y, b - a + 1, 1, K.m);
  }
  // glowing crown
  box(p, 7, 0, 15, 4, C.stoneDk);
  p.rect(9, 1, 11, 2, K.gold);
  p.rect(12, 1, 5, 1, K.white);
  // team band
  {
    const t = (F + 4 - 3) / (F + 35);
    const a = Math.round(9 - t * 9) + 1,
      b = Math.round(19 + t * 9) - 1;
    p.rect(a, F + 4, b - a + 1, 3, C.roof);
    p.rect(a, F + 4, b - a + 1, 1, C.roofLit);
    p.rect(a, F + 6, b - a + 1, 1, C.roofDk);
  }
  // furnace mouth
  layer(p, (q) => {
    q.rect(6, F + 20, 16, 18, C.stone);
    q.ellipse(14, F + 21, 8, 4, C.stone);
  });
  layer(p, (q) => {
    q.rect(9, F + 23, 10, 15, INK);
    q.ellipse(14, F + 24, 5, 3, INK);
  }, false);
  layer(p, (q) => q.ellipse(14, F + 31, 5, 5, K.gold), false);
  p.ellipse(14, F + 31, 2.5, 2.5, K.white);
  // molten pour into the moulds
  p.rect(13, F + 36, 3, 4, K.gold);
  p.rect(14, F + 36, 1, 3, K.white);
  layer(p, (q) => q.rect(6, F + 40, 22, 3, K.d));
  p.rect(7, F + 41, 20, 1, K.gold);
  for (const x of [11, 18, 23]) p.set(x, F + 41, K.d);
  // anchor and cannon barrels in the yard
  const A = ['..kyk..', '..kyk..', '.kkykk.', '..kyk..', '..kyk..', 'k.kyk.k', 'kykykyk', '.kyyyk.', '..kkk..'];
  p.stamp(38, F + 38, A, { k: INK, y: K.d });
  layer(p, (q) => {
    q.rect(29, F + 44, 8, 3, K.d);
    q.rect(1, F + 44, 9, 3, K.d);
  });
  p.rect(29, F + 44, 8, 1, K.m);
  p.rect(1, F + 44, 9, 1, K.m);
  p.set(29, F + 45, INK);
  p.set(1, F + 45, INK);
}

export const CROWN_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: hero(4, 18, hall, [{ x: 57, y: 1, kind: 'smoke' }]),
  keep: hero(4, 22, keep),
  castle: hero(4, 24, castle),
  barracks: hero(3, 14, barracks),
  mill: hero(3, 14, mill),
  // (no flame emitter: the forge is drawn glowing, and a live flame on the house read as "it's burning")
  smith: hero(3, 20, smith, [{ x: 37, y: -20, kind: 'smoke' }]),
  stables: hero(3, 12, stables),
  arcane: hero(3, 24, arcane, [
    { x: 34, y: -20, kind: 'magic' },
    { x: 10, y: 37, kind: 'magic' },
  ]),
  aviary: hero(3, 24, aviary),
  shipyard: hero(3, 12, shipyard),
  oilrig: hero(3, 20, oilrig, [{ x: 13, y: -2, kind: 'smoke' }, { x: 24, y: 16, kind: 'steam' }]),
  tower: hero(2, 24, tower),
  guardtower: hero(2, 24, guardtower),
  cannontower: hero(2, 24, cannontower),
  wardstone: hero(2, 22, wardstone),
  // (the Colossus's site borrows the chapel until its own scaffold is drawn)
  colossus: hero(3, 24, chapel, [{ x: 8, y: -22, kind: 'magic' }]),
  workshop: hero(3, 16, workshop, [{ x: 39, y: -16, kind: 'smoke' }]),
  chapel: hero(3, 24, chapel, [{ x: 8, y: -22, kind: 'magic' }]),
  refinery: hero(3, 16, refinery, [{ x: 16, y: -16, kind: 'smoke' }]),
  foundry: hero(3, 20, foundry, [
    { x: 14, y: -20, kind: 'fire' },
    { x: 14, y: -22, kind: 'smoke' },
    { x: 14, y: 30, kind: 'fire' },
  ]),
};
