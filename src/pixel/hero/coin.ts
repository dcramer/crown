/**
 * The Free Companies' buildings: a camp that could be packed by sunset. Patched canvas tents on
 * timber poles, covered wagons, a laager of wagons for the Fortified Camp, crates and powder kegs,
 * and ochre pennants with a team stripe and a coin sigil. Grim and muted (docs/ART-DIRECTION.md);
 * drawn weathered already, so they skip weather.ts.
 *
 * Draw functions work in canvas pixels; `F` is the y of the footprint's top row and the canvas is
 * `size*16` wide, `size*16 + top` tall. Team colour is the placeholder ramp (TK).
 */
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { Pix, hash2 } from '../Pix';

const INK = 0x171717;
/** Patched tent canvas, dark → light: oatmeal gone grey with road dust. */
const CANVAS = [0x34302a, 0x4c463a, 0x645c4c, 0x7c7260, 0x928874];
/** The companies' ochre: faded mustard for patches and pennants. */
const OCHRE = [0x4a3418, 0x6e4e24, 0x946a34, 0xb08848];
/** A second patch colour: slate. */
const SLATE = [0x2c3036, 0x464c54, 0x626a72];
const WOOD = [0x2a2018, 0x40322a, 0x58463a, 0x705a48, 0x86705a];
const IRON = [0x26272a, 0x3e4146, 0x5c6066, 0x7c8086];
const GOLD = [0x5a4422, 0x8a6a30, 0xb08c48];
/** Tarnished brass for the pennants (the kit's R.gold). */
const BRASS = [0x5a4422, 0x7e6030, 0xa08040, 0xbea060];
const EARTH = [0x3a3024, 0x4a3e2e, 0x5c4e3a];
const STRAW = [0x5a4e34, 0x76683e, 0x928250];
const FIRE = [0x8a3a10, 0xd06a20, 0xf0a040];
const POWDER = 0x1c1a18;
// team placeholder ramp (swapped for the owner's colours at bake time)
const TK = [0xff00f0, 0xff00f1, 0xff00f2, 0xff00f3, 0xff00f4, 0xff00f5];

type Emit = NonNullable<Hero['emitters']>;
function hero(size: number, top: number, fn: (p: Pix, F: number, S: number) => void, emitters?: Emit): Hero {
  return {
    top,
    emitters,
    draw: () => {
      const S = size * 16;
      const p = new Pix(S, S + top);
      fn(p, top, S);
      return p;
    },
  };
}

/** Draw on a fresh layer, ink its silhouette, then lay it over what is there. */
function layer(p: Pix, fn: (q: Pix) => void, ink = true) {
  const q = new Pix(p.w, p.h);
  fn(q);
  if (ink) q.outline(INK);
  p.blit(q, 0, 0);
}

/** A few dirt flecks and a peg or two at the footprint's edge: the terrain already tramples the yard. */
function ground(p: Pix, F: number, S: number, seed: number) {
  for (let i = 0; i < S / 3; i++) {
    const a = hash2(i, seed, 1) * Math.PI * 2,
      r = 0.82 + hash2(i, seed, 2) * 0.16;
    const x = Math.round(S / 2 + Math.cos(a) * r * (S / 2 - 2)),
      y = Math.round(F + S / 2 + Math.sin(a) * r * (S / 2 - 2));
    p.set(x, y, EARTH[hash2(i, seed, 3) < 0.5 ? 1 : 0]);
    if (hash2(i, seed, 4) < 0.3) p.set(x + 1, y, EARTH[2]);
  }
}

/**
 * A ridge tent seen from the south, its ridge running away from the viewer: the front gable (a
 * triangle, the door flap open) with the two roof slopes running back above it, the left one lit.
 * `x` is the left edge, `base` the ground line, `h` the gable's height; the slopes add `depth` above.
 */
function ridgeTent(p: Pix, x: number, base: number, w: number, h: number, seed: number, patch = OCHRE) {
  const depth = Math.max(4, Math.round(h * 0.55));
  const mid = x + (w - 1) / 2;
  const apex = base - h;
  // the gable's half-width at row y (0 at the apex, w/2 at the ground)
  const half = (y: number) => ((y - apex) / h) * (w / 2);
  layer(p, (q) => {
    // roof slopes: the gable's two edges swept back (up) by `depth`
    for (let k = depth; k >= 0; k--)
      for (let y = apex; y <= base - 2; y++) {
        const hw = half(y);
        const yy = y - k;
        const l = Math.round(mid - hw),
          r = Math.round(mid + hw);
        q.set(l, yy, CANVAS[k === depth ? 4 : 3]);
        q.set(l + 1, yy, CANVAS[3]);
        q.set(r, yy, CANVAS[k === depth ? 2 : 1]);
        q.set(r - 1, yy, CANVAS[1]);
      }
    // fill between the swept edges, slope by slope
    for (let y = apex - depth; y <= base; y++) {
      let lo = -1,
        hi = -1;
      for (let xx = x - 1; xx <= x + w; xx++)
        if (q.has(xx, y)) {
          if (lo < 0) lo = xx;
          hi = xx;
        }
      for (let xx = lo; xx >= 0 && xx <= hi; xx++) if (!q.has(xx, y)) q.set(xx, y, xx < mid ? CANVAS[3] : CANVAS[1]);
    }
    // the ridge pole
    for (let k = 0; k <= depth; k++) q.set(Math.round(mid), apex - k, CANVAS[4]);
    // seams across the slopes, and the patches sewn on
    for (let y = apex - depth + 3; y < base - 2; y += 4) for (let xx = x; xx < x + w; xx++) if (q.has(xx, y) && hash2(xx, y, seed) < 0.6) q.set(xx, y, xx < mid ? CANVAS[2] : CANVAS[0]);
    const py = apex - depth + 2 + Math.floor(hash2(seed, 1, 3) * depth);
    const px = Math.round(mid - half(py + depth) * 0.6);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) if (q.has(px + i, py + j)) q.set(px + i, py + j, patch[j ? 1 : 2]);
    const sy = apex + 1 - Math.floor(hash2(seed, 2, 3) * 3);
    const sx = Math.round(mid + half(sy + depth) * 0.4);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (q.has(sx + i, sy + j)) q.set(sx + i, sy + j, SLATE[1]);
  });
  // the front gable over the slopes: shaded canvas, the open door flap
  layer(p, (q) => {
    for (let y = apex; y <= base; y++) {
      const hw = half(y);
      // a band of the owner's colour along the hem
      const hem = y >= base - 3 && y <= base - 2;
      for (let xx = Math.round(mid - hw); xx <= Math.round(mid + hw); xx++) {
        // the canvas sags between folds that radiate from the pole tip: each fold a lit ridge over
        // a shadowed trough (a flat two-tone gable read as a grey card)
        const u = (xx + 0.5 - mid) / Math.max(1, hw);
        const f = (((u + 1) * 3.5) % 1 + 1) % 1;
        let c = xx < mid ? CANVAS[2] : CANVAS[1];
        if (y > apex + 2 && f < 0.18) c = xx < mid ? CANVAS[3] : CANVAS[2];
        else if (y > apex + 2 && f > 0.82) c = CANVAS[0];
        if (y === base - 4) c = CANVAS[0];
        q.set(xx, y, hem ? TK[xx < mid ? 3 : 1] : c);
      }
    }
    const dh = Math.round(h * 0.7);
    for (let y = base - dh; y <= base; y++) {
      const t = (y - (base - dh)) / dh;
      const dw = Math.max(1, Math.round((w / 7) * (0.3 + 0.7 * t)));
      for (let xx = Math.round(mid - dw); xx <= Math.round(mid + dw); xx++) q.set(xx, y, INK);
      q.set(Math.round(mid + dw) + 1, y, CANVAS[3]);
    }
  });
  // pole tip and guy lines with pegs
  p.rect(Math.round(mid), apex - depth - 3, 1, 3, WOOD[1]);
  p.line(Math.round(mid - half(base - 3)) - 1, base - 3, Math.round(mid - half(base)) - 3, base, WOOD[2]);
  p.line(Math.round(mid + half(base - 3)) + 1, base - 3, Math.round(mid + half(base)) + 3, base, WOOD[2]);
}

/** A round bell tent on a centre pole: a cone of canvas, lit on the left. */
function bellTent(p: Pix, cx: number, base: number, r: number, h: number, seed: number) {
  layer(p, (q) => {
    for (let y = base - h; y <= base; y++) {
      const t = (y - (base - h)) / h;
      const half = Math.round(r * Math.min(1, 0.15 + t * 1.1));
      for (let x = cx - half; x <= cx + half; x++) {
        const side = (x - cx) / Math.max(1, half);
        const i = side < -0.45 ? 4 : side < 0 ? 3 : side < 0.5 ? 2 : 1;
        q.set(x, y, CANVAS[i]);
      }
    }
    // a skirt of ochre around the hem
    for (let x = cx - r; x <= cx + r; x++) {
      if (q.has(x, base - 1)) q.set(x, base - 1, OCHRE[x - cx < 0 ? 2 : 1]);
      if (q.has(x, base - 2)) q.set(x, base - 2, TK[x - cx < 0 ? 3 : 1]);
    }
    // door
    q.rect(cx - 1, base - Math.round(h * 0.4), 3, Math.round(h * 0.4), INK);
    if (hash2(seed, 5, 1) < 0.5) q.rect(cx + 2, base - Math.round(h * 0.4), 1, Math.round(h * 0.4), CANVAS[4]);
  });
  p.rect(cx, base - h - 3, 1, 3, WOOD[1]);
}

/** A covered wagon side-on: spoked wheels, a plank bed and hooped canvas. `cover` false leaves it open. */
function wagon(p: Pix, x: number, base: number, w: number, seed: number, cover = true, load?: (q: Pix, x: number, y: number, w: number) => void) {
  const wr = 3;
  const bedY = base - wr * 2 - 1;
  layer(p, (q) => {
    // bed
    q.rect(x, bedY, w, 3, WOOD[2]);
    q.rect(x, bedY, w, 1, WOOD[3]);
    for (let xx = x + 3; xx < x + w; xx += 4) q.set(xx, bedY + 1, WOOD[1]);
    // shaft
    q.line(x - 4, bedY + 3, x, bedY + 2, WOOD[1]);
    if (cover) {
      const ch = Math.round(w * 0.45);
      for (let y = bedY - ch; y < bedY; y++) {
        const t = (y - (bedY - ch)) / ch;
        const inset = Math.round(Math.max(0, 1 - t * 3) * 2);
        for (let xx = x + 1 + inset; xx < x + w - 1 - inset; xx++) q.set(xx, y, CANVAS[t < 0.3 ? 4 : xx < x + w / 2 ? 3 : 2]);
      }
      // hoops showing through, a patch
      for (let xx = x + 3; xx < x + w - 2; xx += 5) for (let y = bedY - ch + 1; y < bedY; y++) if (q.has(xx, y)) q.set(xx, y, CANVAS[1]);
      q.rect(x + 2 + Math.floor(hash2(seed, 3, 2) * (w - 7)), bedY - ch + 2, 3, 2, OCHRE[2]);
    } else load?.(q, x, bedY, w);
  });
  // wheels in front of everything
  for (const wx of [x + wr, x + w - wr - 1]) {
    layer(p, (q) => {
      q.ellipse(wx, base - wr, wr, wr, WOOD[1]);
      // the dark between the spokes: near-black, never pure black (#000 is banned and read as a hole)
      q.ellipse(wx, base - wr, wr - 1, wr - 1, 0x1e1812);
      for (let y = base - wr * 2; y <= base; y++) for (let xx = wx - wr; xx <= wx + wr; xx++) if (!q.has(xx, y) && Math.hypot(xx - wx, y - (base - wr)) <= wr - 1) q.set(xx, y, 0x1e1812);
      q.line(wx - wr + 1, base - wr, wx + wr - 1, base - wr, WOOD[2]);
      q.line(wx, base - wr * 2 + 1, wx, base - 1, WOOD[2]);
      q.set(wx, base - wr, IRON[2]);
    });
  }
}

/** A swallow-tailed pennant on a pole: ochre, a team stripe, a brass coin. */
function pennant(p: Pix, x: number, base: number, h: number, flip = false) {
  p.rect(x, base - h, 1, h, WOOD[1]);
  p.set(x, base - h - 1, GOLD[2]);
  const d = flip ? -1 : 1;
  for (let i = 0; i < 9; i++) {
    const fx = x + d * (i + 1);
    const span = i < 6 ? 5 : i === 6 ? 4 : 2;
    for (let j = 0; j < span; j++) {
      // the swallow tail: a notch in the middle of the fly end
      if (i >= 7 && j >= 1 && j <= 2) continue;
      const c = j === 2 && i < 7 ? TK[2] : j === 0 ? BRASS[3] : BRASS[2];
      p.set(fx, base - h + j + (i > 5 ? 0 : 0), c);
    }
  }
  p.set(x + d * 3, base - h + 1, GOLD[2]);
  p.set(x + d * 3, base - h + 2, GOLD[1]);
}

function crate(p: Pix, x: number, y: number, s = 5) {
  layer(p, (q) => {
    q.rect(x, y, s, s, WOOD[3]);
    q.rect(x, y, s, 1, WOOD[4]);
    q.line(x, y + s - 1, x + s - 1, y, WOOD[1]);
  });
}

function barrel(p: Pix, x: number, y: number, powder = false) {
  layer(p, (q) => {
    q.rect(x, y, 4, 5, powder ? 0x2e2a26 : WOOD[2]);
    q.rect(x, y, 1, 5, powder ? 0x46403a : WOOD[3]);
    q.rect(x, y + 1, 4, 1, IRON[1]);
    q.rect(x, y + 3, 4, 1, IRON[1]);
    if (powder) q.set(x + 2, y + 2, OCHRE[3]);
  });
}

function sacks(p: Pix, x: number, y: number) {
  layer(p, (q) => {
    q.ellipse(x + 2, y + 2, 2, 2, CANVAS[2]);
    q.ellipse(x + 5, y + 3, 2, 2, CANVAS[3]);
  });
}

/** A small strongbox, iron-banded, a brass lock. */
function strongbox(p: Pix, x: number, y: number) {
  layer(p, (q) => {
    q.rect(x, y, 6, 4, WOOD[2]);
    q.rect(x, y, 6, 1, WOOD[3]);
    q.rect(x + 1, y, 1, 4, IRON[2]);
    q.rect(x + 4, y, 1, 4, IRON[2]);
    q.set(x + 2, y + 2, GOLD[2]);
    q.set(x + 3, y + 2, GOLD[2]);
  });
}

function campfire(p: Pix, x: number, y: number) {
  p.rect(x - 2, y, 5, 1, WOOD[1]);
  p.set(x - 1, y - 1, FIRE[0]);
  p.set(x, y - 1, FIRE[1]);
  p.set(x + 1, y - 1, FIRE[0]);
  p.set(x, y - 2, FIRE[2]);
  p.set(x - 2, y + 1, IRON[1]);
  p.set(x + 2, y + 1, IRON[1]);
}

/** A row of sharpened stakes (the Fortified Camp's laager). */
function stakes(p: Pix, x: number, base: number, w: number, seed: number) {
  layer(p, (q) => {
    for (let xx = x; xx < x + w; xx += 2) {
      const h = 5 + Math.floor(hash2(xx, seed, 4) * 3);
      q.rect(xx, base - h, 1, h, xx % 4 ? WOOD[3] : WOOD[2]);
      q.set(xx, base - h - 1, WOOD[4]);
    }
    q.rect(x, base - 3, w, 1, WOOD[1]);
  });
}

/** A weapon rack: three poles and a crossbar with blades. */
function rack(p: Pix, x: number, base: number) {
  layer(p, (q) => {
    q.rect(x, base - 7, 9, 1, WOOD[2]);
    q.rect(x, base - 7, 1, 7, WOOD[1]);
    q.rect(x + 8, base - 7, 1, 7, WOOD[1]);
    for (const dx of [2, 4, 6]) q.rect(x + dx, base - 10, 1, 9, IRON[3]);
  });
}

/** A heavy balance scale on a post: the tallyman's sign. */
function scale(p: Pix, cx: number, base: number) {
  layer(p, (q) => {
    q.rect(cx, base - 12, 1, 12, WOOD[1]);
    q.rect(cx - 5, base - 11, 11, 1, GOLD[1]);
    q.rect(cx - 6, base - 9, 3, 2, GOLD[2]);
    q.rect(cx + 4, base - 8, 3, 2, GOLD[2]);
    q.line(cx - 5, base - 10, cx - 5, base - 9, GOLD[0]);
    q.line(cx + 5, base - 10, cx + 5, base - 8, GOLD[0]);
  });
}

// ---------------------------------------------------------------------------
// The buildings

/** Company Camp: the captain's pavilion, a covered wagon, the strongbox, a fire and the colours. */
function hall(p: Pix, F: number, S: number) {
  ground(p, F, S, 11);
  pennant(p, 8, F + 18, 26);
  pennant(p, S - 9, F + 16, 24, true);
  ridgeTent(p, 10, F + 34, 44, 26, 3);
  bellTent(p, 10, F + 46, 7, 14, 5);
  wagon(p, 34, F + 56, 24, 2);
  strongbox(p, 22, F + 50);
  crate(p, 14, F + 52);
  barrel(p, 28, F + 48);
  campfire(p, 26, F + 58);
}

/** Fortified Camp: the pavilion inside a laager of wagons and stakes. */
function keep(p: Pix, F: number, S: number) {
  ground(p, F, S, 12);
  pennant(p, 6, F + 14, 26);
  pennant(p, S - 7, F + 14, 26, true);
  ridgeTent(p, 10, F + 30, 44, 24, 4);
  bellTent(p, 10, F + 42, 7, 14, 6);
  bellTent(p, S - 11, F + 42, 7, 14, 7);
  stakes(p, 2, F + 50, S - 4, 3);
  wagon(p, 3, F + 60, 22, 4);
  wagon(p, S - 25, F + 60, 22, 5);
  strongbox(p, 29, F + 54);
  campfire(p, 32, F + 60);
}

/** Counting House: a timber house on a wagon-bed among the tents, a coin sign over the door. */
function castle(p: Pix, F: number, S: number) {
  ground(p, F, S, 13);
  pennant(p, 4, F + 10, 26);
  pennant(p, S - 5, F + 10, 26, true);
  // the house: timber walls, a shingled roof, a counting window
  layer(p, (q) => {
    const x = 14,
      w = 36,
      top = F + 8,
      wall = F + 22,
      base = F + 40;
    for (let y = top; y < wall; y++) {
      const t = (y - top) / (wall - top);
      const inset = Math.round((1 - t) * 6);
      for (let xx = x - 2 + inset; xx < x + w + 2 - inset; xx++) q.set(xx, y, (y + (xx >> 2)) % 3 === 0 ? WOOD[1] : t < 0.4 ? WOOD[3] : WOOD[2]);
    }
    q.rect(x, wall, w, base - wall, WOOD[3]);
    for (let xx = x; xx < x + w; xx += 4) q.rect(xx, wall, 1, base - wall, WOOD[2]);
    q.rect(x, wall, w, 1, WOOD[1]);
    // door and a lit counting window
    q.rect(x + w / 2 - 3, base - 9, 6, 9, INK);
    q.rect(x + 4, wall + 4, 6, 4, 0x3a3020);
    q.rect(x + 5, wall + 5, 4, 2, OCHRE[3]);
    q.rect(x + w - 10, wall + 4, 6, 4, 0x3a3020);
    q.rect(x + w - 9, wall + 5, 4, 2, OCHRE[3]);
    // an ochre awning over the door
    for (let i = 0; i < 12; i++) q.set(x + w / 2 - 6 + i, base - 11, i % 4 < 2 ? OCHRE[2] : TK[2]);
    q.rect(x + w / 2 - 6, base - 10, 12, 1, OCHRE[1]);
  });
  // the coin sign
  layer(p, (q) => {
    q.ellipse(32, F + 14, 3, 3, GOLD[2]);
    q.set(31, F + 13, GOLD[1]);
    q.set(32, F + 14, GOLD[0]);
  });
  stakes(p, 2, F + 50, S - 4, 9);
  wagon(p, 3, F + 60, 20, 8);
  wagon(p, S - 23, F + 60, 20, 9);
  strongbox(p, 25, F + 52);
  strongbox(p, 33, F + 54);
  campfire(p, 30, F + 61);
}

/** Muster Post: a long ridge tent, a weapon rack and a drill post. */
function barracks(p: Pix, F: number, S: number) {
  ground(p, F, S, 21);
  pennant(p, S - 6, F + 10, 22, true);
  ridgeTent(p, 4, F + 26, 34, 20, 21);
  rack(p, 6, F + 42);
  // a straw drill dummy on a post
  layer(p, (q) => {
    q.rect(32, F + 32, 1, 12, WOOD[1]);
    q.rect(29, F + 34, 7, 1, WOOD[2]);
    q.ellipse(32, F + 37, 2, 3, STRAW[2]);
    q.set(32, F + 31, STRAW[1]);
  });
  crate(p, 20, F + 40);
  barrel(p, 39, F + 38);
}

/** Bolt Yard: an open awning over a fletcher's bench, bundled bolts and a target butt. */
function mill(p: Pix, F: number, S: number) {
  ground(p, F, S, 22);
  layer(p, (q) => {
    // awning on four poles
    for (const x of [6, 30]) q.rect(x, F + 10, 1, 20, WOOD[1]);
    for (let y = F + 6; y < F + 12; y++) for (let x = 4; x < 34; x++) q.set(x, y, y < F + 8 ? CANVAS[4] : (x >> 2) % 2 ? OCHRE[2] : CANVAS[3]);
    // bench
    q.rect(9, F + 22, 18, 2, WOOD[3]);
    q.rect(10, F + 24, 1, 5, WOOD[1]);
    q.rect(25, F + 24, 1, 5, WOOD[1]);
    // bolts on the bench
    for (let i = 0; i < 6; i++) q.rect(11 + i * 2, F + 21, 1, 1, IRON[3]);
  });
  // a straw target with a ring
  layer(p, (q) => {
    q.ellipse(40, F + 26, 5, 5, STRAW[2]);
    q.ellipse(40, F + 26, 3, 3, STRAW[1]);
    q.set(40, F + 26, TK[2]);
    q.rect(39, F + 31, 1, 6, WOOD[1]);
  });
  // sheaves of bolts
  for (const x of [8, 14]) layer(p, (q) => q.rect(x, F + 36, 3, 6, WOOD[3]));
  crate(p, 24, F + 38);
}

/** Armourer's Wagon: a wagon with a forge glowing on its tail, an anvil and hanging mail. */
function smith(p: Pix, F: number, S: number) {
  ground(p, F, S, 23);
  wagon(p, 6, F + 30, 26, 23);
  // the portable forge at the tail
  layer(p, (q) => {
    q.rect(34, F + 18, 9, 10, IRON[1]);
    q.rect(34, F + 18, 9, 1, IRON[2]);
    q.rect(36, F + 20, 5, 3, FIRE[1]);
    q.rect(37, F + 21, 3, 1, FIRE[2]);
    q.rect(38, F + 8, 2, 10, IRON[0]);
  });
  // anvil and a hanging hauberk
  layer(p, (q) => {
    q.rect(18, F + 36, 8, 2, IRON[2]);
    q.rect(20, F + 38, 4, 3, IRON[1]);
    q.rect(17, F + 36, 1, 1, IRON[3]);
  });
  layer(p, (q) => {
    q.rect(6, F + 32, 1, 10, WOOD[1]);
    q.rect(6, F + 32, 6, 1, WOOD[1]);
    q.rect(9, F + 33, 4, 6, IRON[2]);
    for (let y = F + 33; y < F + 39; y++) for (let x = 9; x < 13; x++) if ((x + y) & 1) q.set(x, y, IRON[1]);
  });
  barrel(p, 34, F + 36);
}

/** Remount Lines: a picket line under a lean-to, saddles on a rail and hay. */
function stables(p: Pix, F: number, S: number) {
  ground(p, F, S, 24);
  layer(p, (q) => {
    for (const x of [4, 22, 42]) q.rect(x, F + 10, 1, 16, WOOD[1]);
    for (let y = F + 6; y < F + 12; y++) for (let x = 2; x < 44; x++) q.set(x, y, y < F + 8 ? CANVAS[4] : CANVAS[2]);
    // picket rope
    q.rect(4, F + 20, 38, 1, STRAW[0]);
  });
  // horses' rumps at the line, simple shapes in dun and dark
  for (const [x, c] of [[8, 0x66543c], [26, 0x3e3630]] as const)
    layer(p, (q) => {
      q.ellipse(x + 5, F + 22, 6, 4, c);
      q.rect(x + 1, F + 25, 2, 5, c);
      q.rect(x + 8, F + 25, 2, 5, c);
      q.rect(x + 10, F + 17, 2, 4, 0x1c1a18);
    });
  // saddles on a rail, hay
  layer(p, (q) => {
    q.rect(6, F + 36, 16, 1, WOOD[2]);
    q.ellipse(10, F + 35, 3, 2, 0x4a3628);
    q.ellipse(17, F + 35, 3, 2, OCHRE[1]);
  });
  layer(p, (q) => q.ellipse(36, F + 38, 6, 4, STRAW[1]));
}

/** Tallyhouse: a small tent with a ledger table out front and the balance-scale sign. */
function arcane(p: Pix, F: number, S: number) {
  ground(p, F, S, 25);
  bellTent(p, 16, F + 30, 13, 24, 25);
  scale(p, 38, F + 30);
  layer(p, (q) => {
    // the ledger table, a stack of coin
    q.rect(24, F + 36, 16, 2, WOOD[3]);
    q.rect(25, F + 38, 1, 4, WOOD[1]);
    q.rect(38, F + 38, 1, 4, WOOD[1]);
    q.rect(27, F + 34, 5, 2, CANVAS[4]);
    q.rect(34, F + 34, 3, 2, GOLD[2]);
  });
  strongbox(p, 6, F + 38);
}

/** Drake Pens: a tall timber cage with a chained drake's perch and a nest of straw. */
function aviary(p: Pix, F: number, S: number) {
  ground(p, F, S, 26);
  layer(p, (q) => {
    for (const x of [4, 16, 28, 40]) q.rect(x, F + 2, 2, 38, WOOD[2]);
    for (const y of [F + 4, F + 18, F + 32]) q.rect(4, y, 38, 1, WOOD[1]);
  });
  layer(p, (q) => q.ellipse(23, F + 38, 12, 4, STRAW[1]));
  // a chain and an empty perch
  for (let y = F + 5; y < F + 20; y += 2) p.set(23, y, IRON[2]);
  pennant(p, 44, F + 6, 10, true);
}

/** Powder Store: kegs under a canvas cover, a powder wagon and a red-ochre warning pennant. */
function workshop(p: Pix, F: number, S: number) {
  ground(p, F, S, 27);
  ridgeTent(p, 6, F + 26, 26, 16, 27, SLATE);
  for (const [x, y] of [[32, F + 22], [37, F + 22], [34, F + 28], [39, F + 28], [8, F + 34]] as const) barrel(p, x, y, true);
  wagon(p, 14, F + 44, 22, 27, false, (q, x, y, w) => {
    for (let i = 0; i < w - 4; i += 5) {
      q.rect(x + 2 + i, y - 5, 4, 5, 0x2e2a26);
      q.rect(x + 2 + i, y - 3, 4, 1, IRON[1]);
    }
  });
  pennant(p, 44, F + 12, 14, true);
  p.set(20, F + 46, POWDER);
}

/** Watch Wagon: a wagon with a raised timber platform and a hide screen, a pennant on top. */
function tower(p: Pix, F: number, S: number) {
  layer(p, (q) => {
    // the platform's legs, rising from the wagon bed
    for (const x of [7, 23]) q.rect(x, F - 6, 2, 26, WOOD[2]);
    q.line(8, F + 2, 24, F + 14, WOOD[1]);
    q.line(24, F + 2, 8, F + 14, WOOD[1]);
    // the fighting platform with a screen of hides
    q.rect(4, F - 8, 24, 3, WOOD[3]);
    for (let x = 4; x < 28; x++) for (let y = F - 16; y < F - 8; y++) q.set(x, y, (x >> 2) % 2 ? CANVAS[2] : CANVAS[3]);
    for (let x = 4; x < 28; x += 4) q.set(x, F - 17, WOOD[1]);
    q.rect(4, F - 12, 24, 1, TK[2]);
  });
  wagon(p, 3, F + 30, 26, 31, false);
  pennant(p, 15, F - 16, 12);
}

/** Cook Tent: a bell tent, a pot on a tripod over the fire, sacks of meal and a water butt. */
function farm(p: Pix, F: number, S: number) {
  ground(p, F, S, 31);
  bellTent(p, 11, F + 22, 9, 18, 31);
  layer(p, (q) => {
    // tripod and pot
    q.line(21, F + 14, 18, F + 24, WOOD[1]);
    q.line(23, F + 14, 26, F + 24, WOOD[1]);
    q.line(22, F + 14, 22, F + 24, WOOD[2]);
    q.ellipse(22, F + 20, 3, 2, IRON[1]);
    q.rect(20, F + 18, 5, 1, IRON[2]);
  });
  campfire(p, 22, F + 25);
  sacks(p, 2, F + 25);
  barrel(p, 26, F + 6);
}

export const COIN_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: hero(4, 26, hall, [{ x: 26, y: 6, kind: 'smoke' }]),
  keep: hero(4, 26, keep, [{ x: 32, y: 4, kind: 'smoke' }]),
  castle: hero(4, 26, castle, [{ x: 30, y: 3, kind: 'smoke' }]),
  farm: hero(2, 12, farm, [{ x: 22, y: 6, kind: 'smoke' }]),
  barracks: hero(3, 16, barracks),
  mill: hero(3, 10, mill),
  smith: hero(3, 14, smith, [{ x: 38, y: 40, kind: 'smoke' }, { x: 38, y: 26, kind: 'fire' }]),
  stables: hero(3, 10, stables),
  arcane: hero(3, 14, arcane),
  aviary: hero(3, 12, aviary),
  workshop: hero(3, 14, workshop),
  tower: hero(2, 30, tower),
};
