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
import { Pix, hash2, vnoise } from '../Pix';

// (the weathered peoples' ink, a warm brown-black: a pure near-black line read heavier, toward cartoon)
const INK = 0x221a14;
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
// (kept under the team swap's red test, r < 1.45 g: a redder fire turned teal on side 0)
const FIRE = [0x765628, 0xd09a40, 0xf0c060];
const POWDER = 0x1c1a18;
const BONE = 0xc8bca0;
/** Goose-grey fletching. */
const BONE_F = 0xa8a294;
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

/**
 * A horse in profile facing right, hooves on the stamp's last row: ears, a lit head with an eye, the
 * mane down the neck, a lit back, near legs in the coat and far legs a step darker, a hanging tail.
 * A head taller than a worker beside it, as a remount should be.
 */
const HORSE = [
  '.................MM.....',
  '................MLLL....',
  '...............MLLLLL...',
  '..............MLLLCELL..',
  '.............MLLLCCCLLL.',
  '............MLLLCCCDLLLC',
  '...........MLLLCCC..DCCD',
  '..........MLLLCCC....DD.',
  '...LLLLLLMLLLCCCC.......',
  '..LLLLLLLLLLLCCCCC......',
  '.MCLLCCCCCCCCCCCCCD.....',
  'MMCCCCCCCCCCCCCCCCD.....',
  'M.CCCCCCCCCCCCCCCCD.....',
  'M.DCCCCCCCCCCCCCCDD.....',
  'M..DDDDDDDDDDDDDDD......',
  'M..CC..D......D.CC......',
  '...CC..D......D.CC......',
  '...CC..D......D.CC......',
  '....C..D......D..C......',
  '....H..H......H..H......',
];
/** Coats, dark → light, with the mane: a bay, a dun-grey and a dark brown. */
const COATS = [
  { c: [0x3a2a1e, 0x5a4030, 0x7a5a40], m: 0x1e1814 },
  { c: [0x4a4842, 0x68645a, 0x8c867a], m: 0x2a2824 },
  { c: [0x2e2620, 0x443830, 0x5e4e40], m: 0x1a1612 },
];
function horse(p: Pix, x: number, base: number, coat: number, flip = false) {
  const k = COATS[coat];
  layer(p, (q) => q.stamp(x, base - HORSE.length + 1, HORSE, { L: k.c[2], C: k.c[1], D: k.c[0], M: k.m, H: 0x1e1812, E: INK }, flip));
}

/** A riding saddle thrown over a rail at (x, y): the seat, pommel and cantle, a team-hemmed blanket, a stirrup. */
function saddle(p: Pix, x: number, y: number, leather: number[]) {
  layer(p, (q) => {
    // the blanket hanging both sides of the rail
    q.rect(x, y, 9, 5, OCHRE[1]);
    q.rect(x, y, 9, 1, OCHRE[2]);
    q.rect(x, y + 4, 9, 1, TK[2]);
    // seat dipping between a high pommel and cantle
    q.rect(x + 1, y - 2, 7, 3, leather[1]);
    q.rect(x + 1, y - 3, 2, 1, leather[2]);
    q.rect(x + 6, y - 4, 2, 2, leather[1]);
    q.rect(x + 2, y - 2, 3, 1, leather[2]);
    q.rect(x + 3, y + 1, 1, 5, leather[0]);
  });
  // the stirrup iron below the blanket
  p.rect(x + 2, y + 6, 3, 1, IRON[2]);
  p.set(x + 2, y + 5, IRON[1]);
  p.set(x + 4, y + 5, IRON[1]);
}

/** Field stone for the Counting House, dark → light: grey with a little warmth. */
const STONE = [0x2c2a28, 0x423e38, 0x5a544c, 0x746c62, 0x8c8478];
/** A wall of coursed stone blocks: lit top edges, dark joints, the left end lit and the right shaded. */
function stoneWall(q: Pix, x: number, y: number, w: number, h: number, seed: number) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const row = Math.floor(j / 4);
      const off = row % 2 ? 3 : 0;
      const joint = j % 4 === 3 || (i + off) % 7 === 6;
      const t = i / w;
      let c = t < 0.12 ? STONE[3] : t > 0.85 ? STONE[1] : STONE[2];
      if (j % 4 === 0 && !joint) c = STONE[Math.min(4, (t < 0.12 ? 3 : t > 0.85 ? 1 : 2) + 1)];
      if (joint) c = STONE[0];
      else if (hash2(x + i, y + j, seed) < 0.08) c = STONE[1];
      // soot and grime at the foot
      if (j >= h - 2 && !joint && hash2(x + i, seed, 7) < 0.5) c = STONE[1];
      q.set(x + i, y + j, c);
    }
}

/** A long rectangular banner hanging from a bar: the owner's colour, a brass coin, a frayed foot. */
function hangBanner(p: Pix, x: number, y: number, h: number) {
  layer(p, (q) => {
    q.rect(x - 1, y, 7, 1, WOOD[1]);
    q.rect(x, y + 1, 5, h, TK[2]);
    q.rect(x, y + 1, 1, h, TK[3]);
    q.rect(x + 4, y + 1, 1, h, TK[1]);
    q.rect(x + 1, y + 3, 3, 3, BRASS[2]);
    q.set(x + 2, y + 4, BRASS[0]);
    q.set(x + 1, y + h + 1, TK[1]);
    q.set(x + 3, y + h + 1, TK[1]);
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

/** A lit window in a dark frame: two warm panes split by a mullion, shutters either side. */
function litWindow(q: Pix, x: number, y: number, w = 4, h = 4) {
  q.rect(x - 1, y - 1, w + 2, h + 2, WOOD[0]);
  q.rect(x, y, w, h, OCHRE[3]);
  q.rect(x, y, w, 1, OCHRE[2]);
  q.rect(x + (w >> 1), y, 1, h, WOOD[0]);
  q.rect(x - 2, y - 1, 1, h + 2, WOOD[2]);
  q.rect(x + w + 1, y - 1, 1, h + 2, WOOD[1]);
}

/**
 * Counting House: the companies' seat made permanent. A stone tower with a timber hoarding, and a
 * two-storey house beside it: a stone ground floor with an iron-banded gate, a jettied timber upper
 * storey hung with the owner's banners, a slate roof with a coin dormer and a chimney. The camp still
 * crowds its yard: a wagon of strongboxes, the tallyman's scale and a bell tent.
 */
function castle(p: Pix, F: number, S: number) {
  ground(p, F, S, 13);
  // the house's roof first, so the tower can stand in front of its left end
  layer(p, (q) => {
    const x0 = 16,
      x1 = S - 1,
      ridge = F - 14,
      eave = F + 6;
    q.poly([[x0 + 10, ridge], [x1 - 9, ridge], [x1 + 1, eave], [x0 - 1, eave]], (x, y) => {
      // slate in courses: the left hip lit, the front slope mid, the right hip shaded
      const t = (y - ridge) / (eave - ridge);
      const lx = x0 + 10 - t * 11,
        rx = x1 - 9 + t * 10;
      let c = x < lx + 9 ? SLATE[2] : x > rx - 9 ? SLATE[0] : SLATE[1];
      if ((y - ridge) % 3 === 2) c = x > rx - 9 ? 0x22262a : SLATE[0];
      else if (((x + ((y - ridge) / 3) * 2) | 0) % 4 === 0 && hash2(x, y, 13) < 0.5) c = SLATE[0];
      return c;
    });
    q.rect(x0 + 10, ridge, x1 - 9 - (x0 + 10), 1, SLATE[2]);
  });
  // a chimney and the coin dormer in the roof
  layer(p, (q) => {
    stoneWall(q, 50, F - 20, 5, 12, 31);
    q.rect(49, F - 21, 7, 1, STONE[3]);
  });
  layer(p, (q) => {
    q.poly([[37, F - 10], [43, F - 16], [49, F - 10]], (x) => (x < 43 ? WOOD[3] : WOOD[1]));
    q.rect(38, F - 10, 11, 9, WOOD[2]);
    q.rect(38, F - 10, 2, 9, WOOD[3]);
    q.ellipse(43.5, F - 6, 3, 3, (x, y, nx, ny) => (nx + ny < -0.6 ? GOLD[2] : nx + ny > 0.6 ? GOLD[0] : GOLD[1]));
    q.set(43, F - 7, BRASS[3]);
  });
  // the house: a stone ground floor and a jettied timber storey
  layer(p, (q) => {
    stoneWall(q, 18, F + 22, S - 20, 20, 13);
    // the upper storey: plank infill between dark posts, a cross brace in each bay, overhanging the stone
    for (let y = F + 6; y < F + 22; y++)
      for (let x = 16; x < S; x++) {
        const t = (x - 16) / (S - 16);
        q.set(x, y, (y - F) % 4 === 1 ? WOOD[1] : t < 0.15 ? WOOD[4] : t > 0.85 ? WOOD[2] : WOOD[3]);
      }
    for (let x = 16; x < S; x += 8) {
      q.rect(x, F + 6, 2, 16, WOOD[0]);
      q.line(x + 2, F + 20, x + 7, F + 8, WOOD[1]);
    }
    q.rect(S - 2, F + 6, 2, 16, WOOD[0]);
    q.rect(15, F + 21, S - 15, 2, WOOD[0]);
    q.rect(15, F + 21, S - 15, 1, WOOD[2]);
    for (const x of [22, 46, 54]) litWindow(q, x, F + 11);
    // the gate: a round-headed arch of dressed stone, iron-banded doors, a step
    const gx = 31;
    q.ellipse(gx + 5.5, F + 31, 7, 7, (x, y) => (y < F + 32 ? STONE[4] : null));
    q.rect(gx - 1, F + 31, 14, 11, STONE[4]);
    q.ellipse(gx + 5.5, F + 31, 5, 5, (x, y) => (y < F + 32 ? WOOD[1] : null));
    q.rect(gx + 1, F + 31, 10, 11, WOOD[1]);
    q.rect(gx + 6, F + 27, 1, 15, WOOD[0]);
    for (const y of [F + 31, F + 37]) q.rect(gx + 1, y, 10, 1, IRON[2]);
    q.set(gx + 4, F + 34, BRASS[3]);
    q.set(gx + 8, F + 34, BRASS[3]);
    q.rect(gx - 2, F + 42, 16, 2, STONE[3]);
    q.rect(gx - 2, F + 42, 16, 1, STONE[4]);
    // barred windows either side, lamplight behind them
    for (const x of [22, 50]) {
      q.rect(x, F + 28, 6, 5, 0x2a2016);
      q.rect(x + 1, F + 29, 4, 3, OCHRE[2]);
      for (let i = 0; i < 6; i += 2) q.rect(x + i, F + 28, 1, 5, IRON[1]);
    }
  });
  hangBanner(p, 31, F + 6, 12);
  hangBanner(p, 41, F + 6, 12);
  // the tower: stone to a timber hoarding, a steep slate cap, the colours on top
  layer(p, (q) => {
    stoneWall(q, 3, F - 10, 15, 54, 17);
    // arrow slits
    for (const y of [F + 2, F + 18]) {
      q.rect(9, y, 2, 6, 0x1e1a16);
      q.set(9, y, STONE[0]);
    }
    q.rect(8, F + 32, 4, 12, WOOD[1]);
    q.rect(8, F + 32, 4, 1, STONE[4]);
    // the hoarding: a timber gallery jutting from the top, loopholed
    q.rect(1, F - 18, 19, 8, WOOD[3]);
    for (let x = 1; x < 20; x += 3) q.rect(x, F - 18, 1, 8, WOOD[1]);
    q.rect(1, F - 11, 19, 1, WOOD[0]);
    for (const x of [4, 10, 16]) q.rect(x, F - 16, 1, 3, 0x1e1a16);
    for (const x of [2, 9, 17]) q.line(x, F - 10, x + 2, F - 6, WOOD[1]);
  });
  layer(p, (q) =>
    q.poly([[10.5, F - 33], [21, F - 18], [0, F - 18]], (x, y) => {
      const t = (y - (F - 33)) / 15;
      const c = x < 10.5 - t * 3 ? SLATE[2] : x < 10.5 + t * 3 ? SLATE[1] : SLATE[0];
      return (y - F) % 3 === 0 ? SLATE[0] : c;
    }),
  );
  pennant(p, 10, F - 33, 8);
  // the yard: a wagon of strongboxes, the scale, coin chests, a bell tent and the fire
  wagon(p, 3, F + 62, 22, 8, false, (q, x, y) => {
    q.rect(x + 2, y - 4, 6, 4, WOOD[2]);
    q.rect(x + 2, y - 4, 6, 1, WOOD[3]);
    q.rect(x + 9, y - 4, 6, 4, WOOD[2]);
    q.rect(x + 9, y - 4, 6, 1, WOOD[3]);
    q.rect(x + 5, y - 8, 6, 4, WOOD[3]);
    for (const bx of [x + 4, x + 11, x + 7]) q.set(bx, bx === x + 7 ? y - 6 : y - 2, GOLD[2]);
  });
  scale(p, 32, F + 58);
  strongbox(p, 36, F + 54);
  strongbox(p, 38, F + 58);
  bellTent(p, S - 11, F + 58, 8, 14, 9);
  campfire(p, 46, F + 61);
}

/**
 * A long marquee seen from its long side: the front roof slope (lit at the left end, seamed), a
 * scalloped valance with the owner's hem, and a canvas wall with its flaps rolled up over dark bays.
 * The pavilion (ridgeTent) faces the viewer end-on; this one lies across the yard, so the two read apart.
 */
function longTent(p: Pix, x: number, base: number, w: number, wallH: number, roofH: number, seed: number) {
  const eave = base - wallH,
    ridge = eave - roofH;
  layer(p, (q) => {
    // the wall and its open bays between the poles
    q.rect(x + 1, eave, w - 2, wallH, CANVAS[1]);
    q.rect(x + 1, eave, 2, wallH, CANVAS[2]);
    const bays = Math.max(2, Math.round(w / 12));
    const bw = Math.floor((w - 4) / bays);
    for (let i = 0; i < bays; i++) {
      const bx = x + 3 + i * bw;
      q.rect(bx, eave + 3, bw - 3, wallH - 3, 0x1e1a16);
      // a cot inside, the rolled flap over the opening
      q.rect(bx + 1, base - 3, bw - 5, 1, CANVAS[2]);
      q.rect(bx - 1, eave + 2, bw + 1, 2, CANVAS[3]);
      q.rect(bx - 1, eave + 3, bw + 1, 1, CANVAS[0]);
      q.rect(bx + bw - 2, eave, 1, wallH, WOOD[1]);
    }
    // the roof slope: the gable end at the left lit, seams down the slope, patches
    q.poly([[x + 4, ridge], [x + w - 4, ridge], [x + w, eave], [x - 1, eave]], (xx, y) => {
      const t = (xx - x) / w;
      if (y === ridge) return CANVAS[4];
      if ((xx - x + Math.round((y - ridge) * 0.25)) % 5 === 0) return t < 0.5 ? CANVAS[2] : CANVAS[0];
      return t < 0.25 ? CANVAS[4] : t < 0.7 ? CANVAS[3] : CANVAS[2];
    });
    const px = x + 6 + Math.floor(hash2(seed, 1, 5) * (w - 16));
    q.rect(px, ridge + 3, 5, 3, OCHRE[2]);
    q.rect(px, ridge + 3, 5, 1, OCHRE[3]);
    q.rect(x + w - 12, ridge + 5, 4, 3, SLATE[1]);
    for (let xx = x - 1; xx <= x + w; xx++) {
      q.set(xx, eave, TK[xx < x + w / 3 ? 3 : 2]);
      q.set(xx, eave + 1, (xx - x) % 4 < 3 ? TK[1] : CANVAS[1]);
    }
  });
  // poles above the ridge, guy lines to pegs at both ends
  for (const px of [x + 4, x + w - 5]) p.rect(px, ridge - 3, 1, 3, WOOD[1]);
  p.line(x - 1, eave, x - 4, base, WOOD[2]);
  p.line(x + w, eave, x + w + 3, base, WOOD[2]);
}

/** A heater shield hung by its strap, (x, y) its top-left: the owner's colour with an ochre pale and a brass boss. */
function shield(p: Pix, x: number, y: number) {
  layer(p, (q) =>
    q.stamp(x, y, ['AABCC', 'AABCC', 'AAGCC', 'AABCC', '.ABC.', '.ABC.', '..B..'], { A: TK[3], B: OCHRE[2], C: TK[1], G: BRASS[3] }),
  );
}

/** A spear stood upright, its leaf-bladed head at `top`, its butt on `foot`. */
function spear(q: Pix, x: number, top: number, foot: number) {
  q.stamp(x - 1, top, ['.L.', 'LLD', 'LLD', '.D.'], { L: IRON[3], D: IRON[1] });
  q.rect(x, top + 4, 1, foot - top - 4, WOOD[4]);
}

/**
 * Muster Post: an open-fronted marquee on poles over the company's arms (spears stood in a rack along
 * the back, the owner's shields hung between them), a straw drill post hacked about in the yard before
 * it, and the standard over all of it.
 */
function barracks(p: Pix, F: number, S: number) {
  // (a shed with a notice board read as a shop, and a helmeted dummy as a stubby soldier)
  ground(p, F, S, 21);
  const L = 1,
    R = 38,
    eave = F + 8,
    ridge = F - 9,
    back = F + 15,
    floor = F + 26;
  // inside: the shade, the back cloth, the floor running forward to the poles
  layer(p, (q) => {
    q.rect(L + 1, eave, R - L - 1, floor - eave, 0x221e1a);
    for (let x = L + 1; x < R; x++) for (let y = eave; y < back; y++) q.set(x, y, x % 7 === 3 ? 0x24201c : 0x2e2a24);
    q.rect(L + 1, back, R - L - 1, 1, 0x3a3228);
    // the trodden floor, daylight reaching in over its front edge
    q.rect(L + 1, back + 5, R - L - 1, floor - back - 5, 0x2c2620);
    q.rect(L + 1, floor - 2, R - L - 1, 2, 0x383026);
  });
  // the arms rack along the back: a rail on posts, spears stood in it, shields hung from it
  layer(p, (q) => {
    q.rect(4, F + 16, 33, 1, WOOD[3]);
    for (const x of [5, 9, 13, 28, 32]) spear(q, x, F + 11, F + 23);
  });
  shield(p, 17, F + 14);
  shield(p, 22, F + 14);
  // the fly: a hipped marquee roof, the left hip lit, the long front slope mid, the right hip in shade,
  // seams fanning down it, a patch, and a scalloped valance in the owner's colour
  // (pitched as one flat slope in stripes it read as a market stall's awning)
  const rl = L + 9,
    rr = R - 9,
    bk = eave - 10;
  layer(p, (q) => {
    q.poly([[rl, ridge], [L - 1, bk], [L - 1, eave], [rl, eave]], CANVAS[4]);
    q.poly([[rr, ridge], [R + 1, bk], [R + 1, eave], [rr, eave]], CANVAS[1]);
    q.line(rl - 1, ridge + 1, L + 1, bk + 4, CANVAS[3]);
    q.line(rr + 1, ridge + 1, R - 1, bk + 4, CANVAS[0]);
    q.poly([[rl, ridge], [rr + 1, ridge], [R + 2, eave], [L - 1, eave]], (x, y) => {
      const k = (y - ridge) / (eave - ridge),
        xl = rl - (rl - L + 1) * k,
        xr = rr + 1 + (R + 1 - rr) * k;
      const u = (x + 0.5 - xl) / (xr - xl);
      if (y === ridge) return CANVAS[4];
      if (Math.floor(u * 8 + 0.15) !== Math.floor(u * 8)) return CANVAS[1];
      return u < 0.25 ? CANVAS[3] : u < 0.75 ? CANVAS[2] + 0x060604 : CANVAS[2];
    });
    q.rect(12, ridge + 6, 6, 4, OCHRE[2]);
    q.rect(12, ridge + 6, 6, 1, OCHRE[3]);
    q.rect(27, ridge + 9, 4, 3, SLATE[1]);
    for (let x = L - 1; x <= R + 1; x++) {
      q.set(x, eave, TK[x < L + 12 ? 3 : 2]);
      q.set(x, eave + 1, (x - L) % 4 < 3 ? TK[1] : CANVAS[1]);
      if ((x - L) % 4 === 1) q.set(x, eave + 2, CANVAS[1]);
    }
  });
  // the poles, a finial over each end of the ridge, guy lines
  for (const x of [L, 19, R]) p.rect(x, eave + 2, 1, floor - eave - 2, x === L ? WOOD[3] : WOOD[1]);
  for (const x of [rl, rr]) p.rect(x, ridge - 3, 1, 3, WOOD[1]);
  // the standard: a tall pole, a swallow-tailed banner on a crossbar, a team band and the coin
  layer(p, (q) => {
    q.rect(44, F - 16, 1, 58, WOOD[1]);
    q.rect(43, F - 17, 3, 1, GOLD[2]);
    q.rect(37, F - 14, 8, 1, WOOD[2]);
    for (let j = 0; j < 11; j++)
      for (let i = 38; i < 44; i++) {
        if (j >= 8 && Math.abs(i - 40.5) < j - 7) continue;
        q.set(i, F - 13 + j, j === 4 || j === 5 ? TK[2] : i < 40 ? OCHRE[3] : OCHRE[2]);
      }
  });
  p.rect(40, F - 11, 2, 2, BRASS[3]);
  // the drill post in a ring of trampled earth: a straw man on a stake, bound with cord, a cross-staff
  // for arms, a shield on one, hacked through the chest
  const c = 23;
  p.ellipse(c + 0.5, F + 44, 9, 2.5, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.5 ? EARTH[1] : EARTH[0]));
  layer(p, (q) => {
    q.rect(c, F + 30, 2, 15, WOOD[2]);
    q.rect(c, F + 30, 1, 15, WOOD[3]);
    q.rect(c - 6, F + 30, 14, 2, WOOD[3]);
    q.rect(c - 6, F + 30, 14, 1, WOOD[4]);
    q.ellipse(c + 1, F + 34, 3.5, 4.5, (_x, _y, nx) => (nx < -0.35 ? STRAW[2] : nx > 0.45 ? STRAW[0] : STRAW[1]));
    q.ellipse(c + 1, F + 26.5, 2.5, 2.5, (_x, _y, nx, ny) => (nx + ny < -0.3 ? STRAW[2] : nx > 0.4 ? STRAW[0] : STRAW[1]));
    for (const y of [F + 32, F + 36]) q.rect(c - 2, y, 7, 1, WOOD[1]);
    q.rect(c, F + 29, 3, 1, WOOD[1]);
    q.line(c - 1, F + 33, c + 2, F + 35, STRAW[0]);
  });
  shield(p, c + 5, F + 31);
  crate(p, 3, F + 39);
  crate(p, 9, F + 40);
  crate(p, 5, F + 34);
  barrel(p, 37, F + 40);
}

/** A target butt of bound straw on a trestle, the owner's ring painted on, bolts stuck in it. */
function butt(p: Pix, cx: number, cy: number) {
  layer(p, (q) => {
    q.line(cx - 3, cy + 4, cx - 5, cy + 10, WOOD[1]);
    q.line(cx + 3, cy + 4, cx + 5, cy + 10, WOOD[1]);
    q.ellipse(cx, cy, 5.5, 5.5, (x, y, nx, ny) => (nx + ny < -0.7 ? STRAW[2] : nx + ny > 0.7 ? STRAW[0] : STRAW[1]));
    q.ellipse(cx, cy, 3.2, 3.2, (x, y, nx, ny) => (nx * nx + ny * ny > 0.45 ? TK[2] : STRAW[2]));
    q.set(cx, cy, INK);
  });
  for (const [dx, dy] of [[-1, -2], [2, 1], [-3, 2]] as const) {
    p.line(cx + dx, cy + dy, cx + dx + 3, cy + dy - 2, WOOD[4]);
    p.set(cx + dx + 3, cy + dy - 2, BRASS[2]);
  }
}

/** Bolt Yard: a timber fletcher's shed with racked bolts and a crossbow sign, a bench, a target butt. */
function mill(p: Pix, F: number, S: number) {
  ground(p, F, S, 22);
  layer(p, (q) => {
    // the plank back wall, seen through the open front, racks of bolts along it
    q.rect(3, F - 2, 30, 24, WOOD[1]);
    for (let x = 3; x < 33; x += 3) q.rect(x, F - 2, 1, 24, WOOD[0]);
    for (const y of [F + 3, F + 11]) {
      q.rect(5, y, 26, 1, WOOD[3]);
      for (let x = 6; x < 30; x += 2) {
        q.rect(x, y - 4, 1, 4, WOOD[4]);
        q.set(x, y - 4, IRON[3]);
        q.set(x, y - 1, x % 4 ? OCHRE[3] : BONE_F);
      }
    }
    // side posts and the bench across the front, a crossbow lying on it
    q.rect(2, F - 2, 2, 26, WOOD[3]);
    q.rect(32, F - 2, 2, 26, WOOD[2]);
    q.rect(5, F + 16, 26, 2, WOOD[3]);
    q.rect(5, F + 16, 26, 1, WOOD[4]);
    q.rect(7, F + 18, 1, 5, WOOD[1]);
    q.rect(28, F + 18, 1, 5, WOOD[1]);
    q.rect(12, F + 14, 10, 2, WOOD[4]);
    q.rect(20, F + 12, 1, 4, IRON[3]);
    q.line(20, F + 12, 13, F + 14, STRAW[2]);
  });
  // the shed's roof: planks pitched down to the front, the eave over the bench
  layer(p, (q) => {
    q.poly([[4, F - 13], [32, F - 13], [36, F - 2], [0, F - 2]], (x, y) => {
      const t = x / 36;
      if (y === F - 13) return WOOD[4];
      if (x % 4 === 0) return WOOD[1];
      return t < 0.3 ? WOOD[3] : t < 0.7 ? WOOD[2] : WOOD[1];
    });
    for (let x = 0; x < 36; x++) q.set(x, F - 2, x % 4 < 2 ? OCHRE[2] : TK[2]);
  });
  // the sign: a crossbow painted on a hanging board
  layer(p, (q) => {
    q.rect(38, F - 8, 1, 30, WOOD[1]);
    q.rect(34, F - 8, 6, 1, WOOD[1]);
    q.rect(33, F - 7, 14, 12, WOOD[1]);
    q.rect(33, F - 7, 14, 1, WOOD[2]);
    // prod, string and stock, pale on the dark board
    q.line(34, F - 2, 37, F - 5, IRON[3]);
    q.line(38, F - 5, 39, F - 5, IRON[3]);
    q.line(43, F - 5, 46, F - 2, IRON[3]);
    q.line(40, F - 5, 42, F - 5, IRON[3]);
    q.line(35, F - 1, 45, F - 1, STRAW[1]);
    q.rect(39, F - 5, 3, 9, WOOD[4]);
    q.rect(40, F - 6, 1, 1, IRON[3]);
  });
  butt(p, 40, F + 26);
  // bolts in a barrel, sheaves bundled with cord, a crate of iron heads
  layer(p, (q) => {
    q.rect(6, F + 30, 5, 6, WOOD[2]);
    q.rect(6, F + 30, 1, 6, WOOD[3]);
    q.rect(6, F + 31, 5, 1, IRON[1]);
    for (let x = 6; x < 11; x++) q.rect(x, F + 26 + (x & 1), 1, 4, x & 1 ? WOOD[4] : WOOD[3]);
  });
  for (let x = 6; x < 11; x++) p.set(x, F + 26 + (x & 1), x & 1 ? OCHRE[3] : BONE_F);
  for (const x of [14, 19]) layer(p, (q) => {
    q.rect(x, F + 31, 4, 6, WOOD[3]);
    q.rect(x, F + 31, 1, 6, WOOD[4]);
    q.rect(x, F + 33, 4, 1, STRAW[0]);
    q.rect(x, F + 31, 4, 1, OCHRE[3]);
  });
  crate(p, 25, F + 33);
}

/**
 * Armourer's Wagon: a covered wagon hung with shields, a canvas awning pitched off its front over a
 * rack of armour (a helm on the post, a mail shirt hung from the bar), a brazier glowing at its tail,
 * an anvil on a stump and a quench tub before it.
 */
function smith(p: Pix, F: number, S: number) {
  // (props scattered round a small wagon read as a yard sale, and a bright plate harness on a stand
  // as a statue: all of it grouped under the wagon's awning now, the armour a step darker on a rack)
  ground(p, F, S, 23);
  // the shade under the awning, behind everything it covers
  layer(p, (q) => q.poly([[2, F + 18], [17, F + 11], [17, F + 34], [2, F + 34]], 0x221e1a));
  wagon(p, 16, F + 32, 30, 23);
  // two round shields hung on the cover, an iron boss in each
  for (const cx of [25, 36]) {
    p.set(cx, F + 13, IRON[3]);
    layer(p, (q) => q.ellipse(cx, F + 18, 3.5, 3.5, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.55 ? IRON[nx + ny < 0 ? 3 : 1] : nx + ny < -0.3 ? OCHRE[3] : OCHRE[2])));
    p.set(cx, F + 18, IRON[3]);
    p.set(cx - 1, F + 17, IRON[2]);
  }
  // the awning: a canvas sheet off the cover's front, sloping out to a pole, seams and a patch on it
  const eave = (x: number) => F + 18 - ((x - 1) * 8) / 18;
  layer(p, (q) => {
    q.poly([[1, F + 14], [19, F + 6], [19, F + 10], [1, F + 18]], (x, y) => {
      const d = y - (eave(x) - 4);
      return d < 1 ? CANVAS[4] : d > 3 ? CANVAS[1] : (x + 1) % 6 === 0 ? CANVAS[2] : CANVAS[3];
    });
    // the hem along its outer edge, in the owner's colour
    for (let x = 1; x < 18; x++) q.set(x, Math.round(eave(x)), x % 3 ? TK[2] : TK[1]);
    q.rect(9, F + 12, 3, 2, OCHRE[2]);
  });
  p.rect(2, F + 18, 1, 17, WOOD[2]);
  p.line(1, F + 15, 0, F + 22, WOOD[1]);
  // the armour stand under it: a post on a cross-foot, a breastplate on the shoulders, a helm atop
  // (a mail shirt in ring courses read as a striped grey post: plate, lit hard down its left edge)
  const STEEL = [0x2e3034, 0x4a4e54, 0x6c7076, 0x9a9ea2, 0xc8cccc];
  layer(p, (q) => {
    q.rect(8, F + 20, 1, 15, WOOD[3]);
    q.rect(5, F + 34, 7, 1, WOOD[2]);
    // the breastplate: rounded pauldrons, waisted, flaring to a fauld, lit hard down its left edge
    const HW = [4, 5, 5, 4, 3, 3, 3, 4, 4];
    for (let r = 0; r < HW.length; r++) {
      const y = F + 23 + r,
        hw = HW[r];
      for (let x = 8 - hw; x <= 8 + hw; x++) {
        const d = x - 8;
        q.set(x, y, d === -hw ? STEEL[4] : d === hw ? STEEL[0] : d === 0 ? STEEL[3] : d < 0 ? (d <= -hw + 1 ? STEEL[3] : STEEL[2]) : d >= hw - 1 ? STEEL[1] : STEEL[2]);
      }
    }
    // the neck opening, the pauldrons' rims, the fauld's lames
    q.rect(7, F + 23, 3, 1, STEEL[0]);
    q.rect(4, F + 25, 2, 1, STEEL[1]);
    q.rect(11, F + 25, 2, 1, STEEL[0]);
    for (let x = 4; x <= 12; x++) q.set(x, F + 30, x < 8 ? STEEL[1] : STEEL[0]);
    // the helm: a round skull over a flared brim, the post showing beneath it
    q.ellipse(8.5, F + 20.5, 3.6, 3.4, (_x, _y, nx, ny) => (ny > 0.2 ? null : nx < -0.5 || (ny < -0.55 && nx < 0) ? STEEL[4] : nx < 0.15 ? STEEL[3] : nx < 0.6 ? STEEL[2] : STEEL[1]));
    q.rect(3, F + 21, 12, 1, STEEL[2]);
    q.rect(3, F + 21, 4, 1, STEEL[4]);
    q.rect(11, F + 21, 4, 1, STEEL[1]);
    q.rect(6, F + 22, 5, 1, STEEL[0]);
  });
  // the brazier before the wagon's tail: an iron bowl of coals on three legs
  layer(p, (q) => {
    q.line(38, F + 41, 40, F + 36, IRON[1]);
    q.line(44, F + 41, 42, F + 36, IRON[1]);
    q.rect(41, F + 36, 1, 5, IRON[0]);
    q.rect(37, F + 33, 8, 3, IRON[2]);
    q.rect(37, F + 33, 8, 1, IRON[3]);
  });
  for (let x = 38; x < 44; x++) p.set(x, F + 32, x % 2 ? FIRE[1] : FIRE[2]);
  p.set(41, F + 31, FIRE[2]);
  // the anvil on its stump, a hammer by it, a quench tub
  layer(p, (q) => {
    q.rect(22, F + 39, 5, 4, WOOD[2]);
    q.rect(22, F + 39, 1, 4, WOOD[3]);
    q.rect(20, F + 36, 9, 3, IRON[2]);
    q.rect(20, F + 36, 9, 1, IRON[3]);
    q.rect(17, F + 36, 3, 2, IRON[2]);
    q.rect(23, F + 39, 3, 1, IRON[1]);
  });
  layer(p, (q) => {
    q.rect(13, F + 41, 5, 1, WOOD[3]);
    q.rect(12, F + 40, 2, 3, IRON[2]);
  });
  layer(p, (q) => {
    q.rect(30, F + 36, 6, 5, WOOD[2]);
    q.rect(30, F + 36, 1, 5, WOOD[3]);
    q.rect(30, F + 38, 6, 1, IRON[1]);
    q.rect(31, F + 36, 4, 1, 0x3a4a52);
  });
}

/** Remount Lines: horses on a picket line under a canvas lean-to, saddles on a rail, hay and a trough. */
function stables(p: Pix, F: number, S: number) {
  ground(p, F, S, 24);
  // the lean-to: a canvas roof sloping down to the front on three poles, the shade under it
  layer(p, (q) => {
    q.rect(2, F + 2, S - 4, 22, 0x221e1a);
    // the back wall of canvas, seamed
    for (let x = 2; x < S - 2; x++) for (let y = F + 2; y < F + 10; y++) q.set(x, y, x % 6 === 0 ? CANVAS[0] : 0x2a2620);
    q.poly([[4, F - 10], [S - 4, F - 10], [S, F + 3], [0, F + 3]], (x, y) => {
      const t = x / S;
      const seam = (x + Math.round((y - F) * 0.3)) % 6 === 0;
      if (y === F - 10) return CANVAS[4];
      if (seam) return t < 0.5 ? CANVAS[2] : CANVAS[0];
      return t < 0.3 ? CANVAS[4] : t < 0.65 ? CANVAS[3] : CANVAS[2];
    });
    // a patch, and the scalloped valance with the owner's hem
    q.rect(10, F - 5, 6, 4, OCHRE[2]);
    q.rect(10, F - 5, 6, 1, OCHRE[3]);
    q.rect(30, F - 7, 5, 3, SLATE[1]);
    for (let x = 0; x < S; x++) {
      q.set(x, F + 3, TK[x < S / 3 ? 3 : 2]);
      q.set(x, F + 4, x % 4 < 3 ? TK[1] : CANVAS[1]);
      if (x % 4 === 1) q.set(x, F + 5, CANVAS[1]);
    }
  });
  for (const x of [2, 24, S - 3]) p.rect(x, F + 5, 1, 21, WOOD[1]);
  // the picket line; a third horse deep in the shade behind the two at the front
  p.rect(2, F + 12, S - 4, 1, STRAW[0]);
  horse(p, 10, F + 27, 2);
  p.line(42, F + 13, 42, F + 19, STRAW[1]);
  horse(p, 23, F + 33, 1);
  horse(p, 0, F + 37, 0);
  // saddles on a rail
  layer(p, (q) => {
    q.rect(23, F + 40, 1, 7, WOOD[1]);
    q.rect(37, F + 40, 1, 7, WOOD[1]);
    q.rect(22, F + 40, 17, 2, WOOD[3]);
    q.rect(22, F + 40, 17, 1, WOOD[4]);
  });
  saddle(p, 24, F + 41, [0x2e2018, 0x4a3426, 0x6a4c36]);
  layer(p, (q) => {
    q.rect(39, F + 41, 8, 5, WOOD[2]);
    q.rect(39, F + 41, 8, 1, WOOD[3]);
    q.rect(40, F + 42, 6, 1, 0x3a4a52);
    q.set(41, F + 42, 0x5a6e78);
  });
  layer(p, (q) =>
    q.ellipse(9, F + 43, 7, 3.5, (x, y, nx, ny) => (ny < -0.4 && nx < 0.3 ? STRAW[2] : nx > 0.4 || ny > 0.5 ? STRAW[0] : STRAW[1])),
  );
}

/** Tallyhouse: the paymaster's stall, a wide striped awning over a plank counter, the great scales and the ledger on it, the war chest heaped with coin before it. */
function arcane(p: Pix, F: number, S: number) {
  // (a small tent beside the chest read as just another tent, weak for a tech building: the stall
  // spans the whole lot now, and its gold is what the eye finds)
  ground(p, F, S, 25);
  const COIN = [GOLD[0], GOLD[1], GOLD[2], 0xd0ac5c, 0xe8cc80];
  // the shade under the awning and the canvas back wall, seamed
  layer(p, (q) => {
    for (let y = F - 2; y <= F + 27; y++) for (let x = 3; x <= 44; x++) q.set(x, y, x % 6 === 0 ? 0x2e2a24 : 0x221e1a);
  });
  // the awning: canvas pitched forward off the back wall, ochre and grey stripes fanning toward us
  layer(p, (q) => {
    const top = F - 4,
      bot = F + 9;
    q.poly([[4, top], [44, top], [48, bot], [-1, bot]], (x, y) => {
      const k = (y - top) / (bot - top);
      const half = 20 + k * 4.5;
      const u = (x + 0.5 - 23.75) / half;
      const stripe = Math.floor((u + 1) * 4.5) % 2;
      const t = x / S;
      const li = y === top ? 3 : t < 0.35 ? 2 : t < 0.7 ? 1 : 0;
      return stripe ? OCHRE[li] : CANVAS[li + 1];
    });
    // the scalloped valance in the owner's colours
    for (let x = -1; x < S; x++) {
      q.set(x, bot, TK[x < S / 3 ? 3 : 2]);
      q.set(x, bot + 1, x % 4 < 3 ? TK[x < S / 3 ? 2 : 1] : CANVAS[1]);
      if (x % 4 === 1) q.set(x, bot + 2, TK[0]);
    }
  });
  // the poles at its front corners
  for (const x of [1, 46]) {
    p.rect(x, F + 11, 1, 28, x < 10 ? WOOD[3] : WOOD[1]);
    p.set(x, F + 39, WOOD[0]);
  }
  pennant(p, 1, F - 4, 8);
  // the counter: a plank top lit along its edge, a boarded front
  layer(p, (q) => {
    q.rect(3, F + 26, 42, 2, WOOD[3]);
    q.rect(3, F + 26, 42, 1, WOOD[4]);
    for (let y = F + 28; y <= F + 37; y++)
      for (let x = 4; x <= 43; x++) q.set(x, y, x % 5 === 0 ? WOOD[1] : x < 8 ? WOOD[3] : y === F + 37 ? WOOD[1] : WOOD[2]);
  });
  // on the counter: stacks of coin, the open ledger and its quill, the great scales
  layer(p, (q) => {
    for (const [x, n] of [[5, 3], [9, 2]] as const)
      for (let j = 0; j < n; j++) {
        q.rect(x, F + 24 - j * 2, 3, 2, COIN[2]);
        q.rect(x, F + 24 - j * 2, 3, 1, COIN[4]);
      }
    q.rect(19, F + 24, 9, 2, BONE);
    q.rect(19, F + 25, 9, 1, 0xa89c80);
    q.rect(23, F + 24, 1, 2, CANVAS[1]);
  });
  p.rect(20, F + 24, 2, 1, CANVAS[2]);
  p.rect(25, F + 24, 2, 1, CANVAS[2]);
  p.line(28, F + 21, 29, F + 25, BONE);
  layer(p, (q) => {
    q.rect(35, F + 25, 5, 1, GOLD[1]);
    q.rect(37, F + 14, 1, 11, GOLD[1]);
    q.set(37, F + 13, COIN[4]);
    q.rect(31, F + 15, 13, 1, COIN[3]);
    q.rect(31, F + 15, 6, 1, COIN[4]);
    // the pans on their cords, the left one heavier with coin
    q.line(31, F + 16, 31, F + 19, GOLD[0]);
    q.line(43, F + 16, 43, F + 17, GOLD[0]);
    q.rect(29, F + 20, 5, 1, COIN[3]);
    q.rect(30, F + 21, 3, 1, COIN[1]);
    q.rect(30, F + 19, 3, 1, COIN[4]);
    q.rect(41, F + 18, 5, 1, COIN[3]);
    q.rect(42, F + 19, 3, 1, COIN[1]);
  });
  // the war chest before the counter: its lid thrown back, iron-banded, coin heaped over the rim
  layer(p, (q) => {
    q.rect(11, F + 28, 17, 7, WOOD[1]);
    q.rect(11, F + 28, 17, 1, WOOD[2]);
    for (const x of [13, 25]) q.rect(x, F + 28, 1, 7, IRON[2]);
  });
  layer(p, (q) => {
    q.rect(10, F + 35, 19, 9, WOOD[2]);
    q.rect(10, F + 35, 2, 9, WOOD[3]);
    q.rect(10, F + 35, 19, 1, WOOD[4]);
    for (const x of [13, 25]) {
      q.rect(x, F + 35, 1, 9, IRON[2]);
      q.set(x, F + 35, IRON[3]);
    }
    q.rect(10, F + 43, 19, 1, WOOD[1]);
    q.rect(18, F + 38, 3, 3, GOLD[1]);
    q.set(19, F + 39, INK);
    q.ellipse(19.5, F + 35, 9, 5, (x, y, nx, ny) => {
      if (ny > 0.15) return null;
      const lit = -nx * 0.6 - ny * 0.8;
      if ((x * 3 + y * 5) % 7 === 0) return COIN[lit > 0.3 ? 4 : 1];
      return COIN[lit > 0.55 ? 4 : lit > 0.1 ? 3 : nx > 0.5 ? 1 : 2];
    });
  });
  // coins spilled on the ground, a short stack at the chest's foot
  for (const [x, y] of [[7, F + 45], [31, F + 44], [34, F + 46], [15, F + 46], [24, F + 45]] as const) {
    p.set(x, y, COIN[4]);
    p.set(x + 1, y, COIN[2]);
  }
  layer(p, (q) => {
    for (let j = 0; j < 3; j++) {
      q.rect(31, F + 41 - j * 2, 4, 2, COIN[2]);
      q.rect(31, F + 41 - j * 2, 4, 1, COIN[4]);
    }
  });
}

/** The Hired Drake's hide (flyers.ts): slate-blue over darker wings, a pale belly. */
const DRAKE = [0x343c44, 0x4e5862, 0x6c7884, 0x8c98a4];
// (lifted a step: a perched drake's wings stand against the dark grass)
const DRAKE_WING = [0x22262c, 0x4a525c, 0x5e6872, 0x7a848e];
const DRAKE_BELLY = [0x9ca4ac, 0xbcc2c8];
const EMBER = [0x8a6a30, 0xd8a650];
const MEAT = [0x3e1c16, 0x5a2a20, 0x6e4c38];

/**
 * One bat's wing from shoulder (sx, sy): an arm up to the wrist (wx, wy), three finger spars out to
 * `tips`, the membrane between them cut into scallops. The near wing is a lit membrane with dark spars.
 */
function batWing(q: Pix, sx: number, sy: number, wx: number, wy: number, tips: [number, number][], near: boolean) {
  const pts: [number, number][] = [[sx, sy], [wx, wy]];
  for (let i = 0; i < tips.length; i++) {
    pts.push(tips[i]);
    const n = tips[i + 1] ?? [sx + 2, sy + 1];
    // the scallop: pulled back toward the wrist between two fingers
    pts.push([Math.round((tips[i][0] + n[0]) / 2 + (wx - (tips[i][0] + n[0]) / 2) * 0.3), Math.round((tips[i][1] + n[1]) / 2 + (wy - (tips[i][1] + n[1]) / 2) * 0.3)]);
  }
  q.poly(pts, near ? DRAKE_WING[2] : DRAKE_WING[1]);
  for (const [tx, ty] of tips) q.line(wx, wy, tx, ty, near ? DRAKE_WING[0] : DRAKE_WING[3]);
  q.line(sx, sy, wx, wy, near ? DRAKE[3] : DRAKE[1]);
  q.set(wx, wy - 1, BONE);
}

/**
 * A drake on a perch bar at `bar` (the row its claws grip), body centred on `cx`, facing left: both
 * bat's wings raised in a V, an S of neck up to a horned head with its jaw open, the tail curled down
 * to a barb. The Hired Drake's slate hide and patched saddle, so the pen reads as where they come from.
 */
function drake(p: Pix, cx: number, bar: number) {
  layer(p, (q) => batWing(q, cx + 5, bar - 8, cx + 12, bar - 20, [[cx + 22, bar - 19], [cx + 24, bar - 12], [cx + 20, bar - 6]], false));
  // the tail: back off the rump, down and curling, a spade barb of bone
  layer(p, (q) => {
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const x = Math.round(cx + 7 + t * 12 - t * t * 3),
        y = Math.round(bar - 5 + t * t * 13);
      q.rect(x, y, 2, t < 0.6 ? 2 : 1, t < 0.5 ? DRAKE[1] : DRAKE[0]);
    }
    q.poly([[cx + 15, bar + 8], [cx + 19, bar + 6], [cx + 18, bar + 11]], BONE);
    for (const i of [2, 5, 8]) q.set(cx + 8 + i, bar - 6 + Math.round((i / 16) ** 2 * 13), DRAKE[0]);
  });
  layer(p, (q) => {
    // body, lit along the back, the pale belly beneath
    q.ellipse(cx + 2, bar - 5, 7, 3.6, (x, y, nx, ny) => (ny > 0.35 ? DRAKE_BELLY[0] : ny < -0.45 && nx < 0.4 ? DRAKE[3] : nx > 0.55 ? DRAKE[1] : DRAKE[2]));
    // the neck: an S rising forward, lit on its back, the pale throat in front
    for (let i = 0; i <= 9; i++) {
      const x = cx - 4 - Math.round(3 * Math.sin((i / 9) * Math.PI * 0.6)),
        y = bar - 7 - i;
      q.rect(x, y, 3, 2, DRAKE[2]);
      q.set(x + 2, y, DRAKE[3]);
      q.set(x, y + 1, DRAKE_BELLY[0]);
      // a ridge of spines down the back of the neck
      if (i % 2 === 0 && i > 1) q.set(x + 3, y, DRAKE[0]);
    }
    // the head: a heavy skull and brow, a long snout, the lower jaw dropped open
    const hx = cx - 9,
      hy = bar - 19;
    q.rect(hx, hy, 6, 4, DRAKE[2]);
    q.rect(hx + 1, hy, 4, 1, DRAKE[3]);
    q.rect(hx - 5, hy + 1, 5, 2, DRAKE[2]);
    q.rect(hx - 5, hy + 1, 5, 1, DRAKE[3]);
    q.rect(hx - 4, hy + 3, 4, 1, INK);
    q.rect(hx - 4, hy + 4, 8, 1, DRAKE[1]);
    q.rect(hx + 1, hy + 3, 4, 1, DRAKE[1]);
    // legs gripping the bar
    q.rect(cx - 2, bar - 3, 2, 3, DRAKE[1]);
    q.rect(cx + 5, bar - 3, 2, 3, DRAKE[0]);
  });
  // horns swept back, eye, nostril, teeth and claws in bone
  const hx = cx - 9,
    hy = bar - 19;
  p.line(hx + 4, hy - 1, hx + 8, hy - 4, BONE);
  p.line(hx + 2, hy - 1, hx + 4, hy - 4, 0xa89c80);
  p.set(hx + 2, hy + 1, EMBER[1]);
  p.set(hx + 1, hy + 1, INK);
  p.set(hx - 5, hy + 1, INK);
  p.set(hx - 3, hy + 3, BONE);
  p.set(hx - 1, hy + 3, BONE);
  for (const x of [cx - 3, cx - 1, cx + 5, cx + 7]) p.set(x, bar, BONE);
  // the near wing over the body, the patched saddle at its root
  layer(p, (q) => batWing(q, cx + 1, bar - 8, cx + 1, bar - 25, [[cx + 9, bar - 27], [cx + 13, bar - 21], [cx + 12, bar - 13]], true));
  layer(p, (q) => {
    q.rect(cx - 3, bar - 10, 5, 2, OCHRE[1]);
    q.rect(cx - 3, bar - 10, 5, 1, OCHRE[3]);
    q.rect(cx - 3, bar - 8, 1, 2, TK[2]);
  });
}

/** Drake Pens: a low stockade of heavy posts on the ground, open to the sky, its gate swung out; the chained drake perches on the back rail, a second drake's eyes under the canvas lean-to. */
function aviary(p: Pix, F: number, S: number) {
  // (a roofed cage set back and up read as a crate of windows floating over the yard: the pen is now a
  // squat stockade planted in the dirt, its floor lit straw, and the drake sits on the back rail against the sky)
  ground(p, F, S, 26);
  const L = 3,
    R = 45,
    back = F + 12, // the back wall's foot
    front = F + 34, // the front wall's foot
    H = 9; // post height
  const gate0 = 22,
    gate1 = 33; // the gate's gap in the front wall
  // the cast shadow, down and right of the pen (one light from the upper left)
  p.poly([[L + 2, front + 1], [R + 3, front + 1], [S, front - 3], [S, front + 4], [L + 5, front + 4]], 0x241e16);
  p.rect(R + 2, back - 2, 3, front - back + 4, 0x241e16);
  // the floor inside: trampled straw, the back wall's and the left wall's shadows across it
  layer(p, (q) => {
    q.rect(L, back - 1, R - L + 1, front - back + 2, (x, y) => {
      if (y < back + 3 || x < L + 5) return (x + y) % 3 ? STRAW[0] : EARTH[1];
      const h = hash2(x, y, 26);
      return h < 0.18 ? STRAW[0] : h > 0.8 ? STRAW[2] : STRAW[1];
    });
    // a gnawed bone on the straw
    q.line(26, front - 5, 30, front - 7, BONE);
    q.set(25, front - 5, BONE);
    q.set(31, front - 7, BONE);
  }, false);
  /** A run of posts standing on `foot` from x0 to x1: each lit on the left, a pointed top over a lashed rail. */
  const posts = (q: Pix, x0: number, x1: number, foot: number, skip?: (x: number) => boolean) => {
    for (let x = x0; x <= x1 - 2; x += 3) {
      if (skip?.(x)) continue;
      q.rect(x, foot - H, 3, H + 1, WOOD[2]);
      q.rect(x, foot - H, 1, H + 1, WOOD[3]);
      q.rect(x + 2, foot - H, 1, H + 1, WOOD[1]);
      q.set(x + 1, foot - H - 1, WOOD[4]);
      q.set(x, foot - H, WOOD[4]);
      // the bark's rings, a darker foot where the post goes into the ground
      if (hash2(x, foot, 7) < 0.5) q.set(x + 1, foot - 4 - ((x * 3) % 5), WOOD[1]);
      q.rect(x, foot, 3, 1, WOOD[0]);
    }
    for (const ry of [foot - H + 2, foot - 4]) {
      for (let x = x0; x <= x1; x++) {
        if (skip?.(x - ((x - x0) % 3))) continue;
        q.set(x, ry, IRON[1]);
        q.set(x, ry + 1, IRON[0]);
      }
    }
  };
  // the back wall
  layer(p, (q) => posts(q, L, R, back));
  // a second drake under the canvas lean-to in the back corner: only its eyes in the dark
  layer(p, (q) => {
    q.rect(32, back, R - 31, 8, 0x1c1814);
    q.line(33, back + 8, 33, back - 4, WOOD[1]);
    const ct = back - H - 3;
    q.poly([[30, ct], [R + 1, ct], [R + 1, back + 1], [31, back + 1]], (x, y) => {
      if (y === ct) return CANVAS[4];
      if (y >= back - 1) return TK[x % 3 ? 2 : 1];
      if ((x * 5 + y * 3) % 11 === 0) return CANVAS[1];
      return x < 36 ? CANVAS[3] : x < 40 ? CANVAS[2] : CANVAS[1];
    });
    // an ochre patch sewn on
    q.rect(37, ct + 3, 4, 3, OCHRE[2]);
    q.rect(37, ct + 5, 4, 1, OCHRE[1]);
  });
  p.set(37, back + 4, EMBER[1]);
  p.set(40, back + 4, EMBER[1]);
  p.set(40, back + 5, EMBER[0]);
  // the side walls, seen end-on: a column of post tops from the back to the front
  layer(p, (q) => {
    for (const [x, lit] of [[L - 1, true], [R - 1, false]] as const) {
      q.rect(x, back - H, 3, front - back + H + 1, (xx, y) => {
        const k = (y - (back - H)) % 3;
        if (k === 0) return WOOD[lit ? 4 : 2];
        return xx === x ? WOOD[lit ? 3 : 2] : xx === x + 2 ? WOOD[lit ? 2 : 0] : WOOD[lit ? 3 : 1];
      });
    }
  });
  // the front wall, the gate's gap open in it, and the gate swung out on its hinge
  layer(p, (q) => posts(q, L, R, front, (x) => x >= gate0 && x < gate1));
  layer(p, (q) => {
    // the jambs: two heavier posts, taller than the rest
    for (const x of [gate0 - 2, gate1]) {
      q.rect(x, front - H - 3, 3, H + 4, WOOD[2]);
      q.rect(x, front - H - 3, 1, H + 4, WOOD[4]);
      q.rect(x + 2, front - H - 3, 1, H + 4, WOOD[1]);
    }
    // the gate leaf, swung out toward the yard: planks and a Z brace
    const hx = gate1 + 3,
      ex = hx + 7,
      drop = 7;
    q.poly([[hx, front - H + 1], [ex, front - H + 1 + drop], [ex, front + drop], [hx, front]], (x, y) => ((x - hx) % 3 === 0 ? WOOD[1] : x < hx + 3 ? WOOD[3] : WOOD[2]));
    q.line(hx, front - H + 4, ex - 1, front - H + 4 + drop, WOOD[4]);
    q.line(hx, front - 2, ex - 1, front - 2 + drop, WOOD[4]);
    q.line(hx + 1, front - 3, ex - 1, front - H + 5 + drop, WOOD[0]);
  });
  // the leaf's shadow on the yard
  p.poly([[gate1 + 4, front + 1], [gate1 + 11, front + 8], [S, front + 7], [S, front + 4]], 0x241e16);
  // the team pennant on the right jamb, under the canvas
  pennant(p, gate1 + 1, front - H - 3, 4);
  // a feed trough of meat and bones in the yard
  layer(p, (q) => {
    q.rect(5, F + 37, 12, 5, WOOD[2]);
    q.rect(5, F + 37, 12, 1, WOOD[3]);
    q.rect(6, F + 38, 10, 1, 0x1e1812);
    q.rect(7, F + 35, 4, 3, MEAT[1]);
    q.rect(7, F + 35, 4, 1, MEAT[2]);
    q.rect(12, F + 36, 3, 2, MEAT[0]);
    q.line(10, F + 33, 15, F + 36, BONE);
  });
  // the drake on the back rail, a chain from its leg down the wall to a ring at the foot
  drake(p, 14, back - H);
  for (let y = back - H + 2; y < back - 1; y += 2) p.set(14 - ((y >> 1) & 1), y, IRON[3]);
  p.rect(12, back - 1, 3, 2, IRON[2]);
}

/** Keg staves: warm oak, kept under the team swap's red test (r < 1.45 g) so it stays wood on side 0. */
const KEG = [0x3e2e1a, 0x5a4226, 0x7a5a32, 0x9a7640, 0xb69452];
/** Sandbags: pale sacking. */
const SAND = [0x5e584a, 0x7e7864, 0x9e977e, 0xb8b096];

/** One powder keg standing: bellied oak staves lit on the left, its lid catching the light, two iron hoops, a mark on some. */
function keg(p: Pix, x: number, y: number, mark: boolean) {
  // (near-black staves stacked read as tyres or cannonballs)
  layer(p, (q) => {
    for (let j = 0; j < 9; j++) {
      const inset = j === 0 || j === 8 ? 1 : 0;
      for (let i = inset; i < 8 - inset; i++) q.set(x + i, y + j, i < 2 ? KEG[3] : i < 5 ? KEG[2] : KEG[1]);
    }
    q.rect(x + 1, y, 6, 1, KEG[4]);
    q.rect(x + 2, y, 3, 1, 0xccb070);
    for (const hy of [y + 2, y + 6]) {
      q.rect(x, hy, 8, 1, IRON[2]);
      q.set(x, hy, IRON[3]);
      q.set(x + 1, hy, IRON[3]);
    }
    for (let j = 3; j < 6; j++) q.set(x + 4, y + j, KEG[1]);
  });
  if (mark) {
    p.set(x + 2, y + 3, BONE_F);
    p.set(x + 5, y + 3, BONE_F);
    p.set(x + 3, y + 4, BONE_F);
    p.set(x + 4, y + 4, BONE_F);
    p.set(x + 2, y + 5, BONE_F);
    p.set(x + 5, y + 5, BONE_F);
  }
}

/** Banked earth, dark → light: the spoil heaped over the magazine, bare where it is cut. */
const BANK = [0x382a1e, 0x503e2a, 0x685236, 0x826844, 0x9a8052];
/** Sod cut and laid over the bank: dark peaty brown-olive, so it never matches the grass round it. */
const TURF = [0x24201a, 0x302a1e, 0x3e3624, 0x50462c, 0x6a5e3a];
/** The hazard board: a dark red at the team swap's r <= 90 limit, so it stays red on every side. */
const HAZARD = [0x3a1410, 0x5a1e16];

/**
 * Powder Store: a magazine dug in and banked over with earth, turf grown over it, its timber face cut
 * into the bank with one heavy barred door, a vent through the crown, kegs stacked by the door and the
 * colours planted on the bank.
 */
function workshop(p: Pix, F: number, S: number) {
  // (a pyramid of kegs under a black flag read as a beer stall: the store is a dug-in magazine now)
  ground(p, F, S, 27);
  const cx = 23.5,
    half = 10.5,
    zb = 13,
    zw = 27,
    H = 13;
  // the bank as a heightfield: flat-topped over the magazine, falling away gently to the sides and
  // back, steeply in front, and cut square where the timber face stands
  const h = (x: number, z: number) => {
    const ex = Math.max(0, Math.abs(x + 0.5 - cx) - half);
    if (ex === 0 && z > zw) return 0;
    // (the sides run out further toward the front, so the bank reads as a heap, not a box)
    const dx = ex / (5 + 8 * Math.min(1, Math.max(0, (z - 6) / 24))),
      dz = z < zb ? (zb - z) / 9 : z > zw ? (z - zw) / 5 : 0;
    const t = Math.max(0, 1 - Math.hypot(dx, dz));
    return H * t * t * (3 - 2 * t);
  };
  layer(p, (q) => {
    for (let z = 0; z < S; z++)
      for (let x = 0; x < S; x++) {
        const y0 = h(x, z);
        if (y0 <= 0.5) continue;
        // light from the upper left: the crown and the left shoulder lit, the right in shade
        const gx = h(x + 1, z) - h(x - 1, z),
          gz = h(x, z + 1) - h(x, z - 1);
        const nl = Math.hypot(gx, 2, gz);
        const lit = (0.62 * gx + 1.44 + 0.3 * gz) / nl;
        const n = hash2(x, z, 27);
        // turf on the crown; the slopes heaped earth with grass taking hold in patches, clods in it
        // (turfed all over it read as a green tarp)
        const cut = z > zw;
        const crown = !cut && 2 / nl > 0.93;
        const li = lit > 0.86 ? 4 : lit > 0.66 ? 3 : lit > 0.4 ? 2 : 1;
        const patch = vnoise(x * 0.35, z * 0.35, 27) > 0.62;
        let c = crown || (patch && !cut) ? TURF[li] : BANK[li];
        if (n > 0.86) c = crown ? TURF[li - 1] : BANK[li - 1];
        else if (n < 0.08) c = crown ? TURF[Math.min(4, li + 1)] : BANK[Math.min(4, li + 1)];
        // the column from this cell's top down to the next row's, so a steep face has no gaps
        const top = Math.round(F + z - y0);
        const below = Math.round(F + z + 1 - h(x, z + 1));
        q.set(x, top, c);
        for (let y = top + 1; y < below; y++) q.set(x, y, BANK[Math.max(1, li - 1)]);
      }
    // the sod's top edge catches the light (left) or falls dark (right), tufts breaking the line
    for (let x = 1; x < S - 1; x++) {
      let y = 0;
      while (y < q.h && !q.has(x, y)) y++;
      if (y >= q.h) continue;
      q.set(x, y, x < cx + 4 ? 0x968856 : TURF[3]);
      if (x < cx + 4) q.set(x, y + 1, TURF[4]);
      if (hash2(x, 9, 27) < 0.35) q.set(x, y - 1, x < cx ? 0x7a6e44 : TURF[2]);
    }
  });
  // the timber face: corner posts, plank revetment, a lintel log with the turf hanging over it
  const x0 = 13,
    x1 = 34,
    wy = F + zw - H,
    gy = F + zw;
  layer(p, (q) => {
    for (let y = wy + 2; y <= gy; y++)
      for (let x = x0; x <= x1; x++) {
        const t = (x - x0) / (x1 - x0);
        q.set(x, y, (y - wy) % 3 === 1 ? WOOD[1] : t < 0.2 ? WOOD[4] : t < 0.7 ? WOOD[3] : WOOD[2]);
      }
    q.rect(x0, wy, 2, gy - wy + 1, WOOD[3]);
    q.rect(x0, wy, 1, gy - wy + 1, WOOD[4]);
    q.rect(x1 - 1, wy, 2, gy - wy + 1, WOOD[1]);
    q.rect(x0 - 2, wy, x1 - x0 + 5, 2, WOOD[3]);
    q.rect(x0 - 2, wy, x1 - x0 + 5, 1, WOOD[4]);
    q.set(x0 - 2, wy + 1, WOOD[2]);
    q.set(x1 + 2, wy + 1, WOOD[1]);
    // the door: a deep frame, two plank leaves, iron straps, a beam barred across in brackets
    const dx = 19,
      dw = 10,
      dy = wy + 3;
    q.rect(dx - 1, dy - 1, dw + 2, gy - dy + 2, WOOD[0]);
    for (let y = dy; y <= gy; y++)
      for (let x = dx; x < dx + dw; x++) q.set(x, y, x === dx + 4 ? WOOD[0] : (x - dx) % 2 ? WOOD[1] : WOOD[2]);
    q.rect(dx, dy, 1, gy - dy + 1, WOOD[3]);
    for (const y of [dy + 1, dy + 8]) {
      q.rect(dx, y, dw, 1, IRON[1]);
      q.set(dx, y, IRON[3]);
      q.set(dx + 1, y, IRON[2]);
    }
    q.rect(dx - 3, dy + 4, dw + 6, 2, WOOD[3]);
    q.rect(dx - 3, dy + 4, dw + 6, 1, WOOD[4]);
    q.set(dx - 2, dy + 6, IRON[2]);
    q.set(dx + dw + 1, dy + 6, IRON[1]);
    q.rect(dx + 4, dy + 6, 2, 2, BRASS[2]);
    q.set(dx + 4, dy + 6, BRASS[3]);
    // the threshold
    q.rect(dx - 2, gy + 1, dw + 4, 1, WOOD[2]);
  });
  // sod hanging over the lintel
  for (let x = x0 - 1; x <= x1 + 1; x++) if (hash2(x, 3, 27) < 0.45) p.set(x, wy, TURF[x < cx ? 3 : 2]);
  // the hazard board nailed over the door: dark red, a keg-yellow flame on it
  layer(p, (q) => {
    q.rect(20, wy - 5, 8, 6, HAZARD[1]);
    q.rect(20, wy - 5, 8, 1, 0x5a2a1e);
    q.rect(27, wy - 4, 1, 5, HAZARD[0]);
  });
  p.stamp(21, wy - 4, ['..W...', '.WYW..', '.YWY..', 'yYYYy.'], { y: FIRE[0], Y: FIRE[1], W: FIRE[2] });
  // the vent: a boxed timber flue through the crown, capped against the rain
  layer(p, (q) => {
    q.rect(30, F + 2, 4, 5, WOOD[3]);
    q.rect(30, F + 2, 1, 5, WOOD[4]);
    q.rect(33, F + 2, 1, 5, WOOD[1]);
    q.rect(29, F, 6, 2, WOOD[2]);
    q.rect(29, F, 6, 1, WOOD[4]);
    q.rect(31, F + 3, 2, 1, WOOD[0]);
  });
  // the colours planted on the bank
  pennant(p, 10, F + 8, 18);
  // kegs stacked by the door, two on the ground and one atop, and one by itself
  keg(p, 34, F + 32, false);
  keg(p, 41, F + 33, false);
  keg(p, 37, F + 24, false);
  keg(p, 5, F + 32, false);
}

/** Watch Wagon: a planked siege-lookout on a wagon bed, a parapet of painted pavises round its top, a crossbowman behind them. */
function tower(p: Pix, F: number, S: number) {
  // (a hide screen on stilts read as a water tower on wheels)
  wagon(p, 2, F + 30, 28, 31, false);
  // the lookout: a tapering planked tower on the bed, battens across it, a loophole
  layer(p, (q) => {
    q.poly([[5, F + 23], [27, F + 23], [24, F - 6], [8, F - 6]], (x, y) => {
      if ((y - F) % 8 === 0) return WOOD[1];
      if (x % 3 === 0) return WOOD[1];
      return x < 11 ? WOOD[4] : x < 20 ? WOOD[3] : WOOD[2];
    });
    q.rect(15, F + 4, 2, 6, INK);
    q.line(8, F + 22, 23, F - 4, WOOD[1]);
  });
  // the fighting platform, overhanging on brackets
  layer(p, (q) => {
    q.rect(3, F - 9, 26, 3, WOOD[3]);
    q.rect(3, F - 9, 26, 1, WOOD[4]);
    q.line(6, F - 6, 9, F - 2, WOOD[1]);
    q.line(26, F - 6, 23, F - 2, WOOD[1]);
  });
  // the crossbowman between two shields, his bow out over the parapet
  layer(p, (q) => {
    q.rect(14, F - 16, 4, 4, IRON[2]);
    q.rect(14, F - 16, 4, 1, IRON[3]);
    q.rect(14, F - 13, 4, 4, OCHRE[1]);
    q.rect(11, F - 13, 10, 1, WOOD[3]);
    q.rect(10, F - 14, 1, 3, IRON[3]);
  });
  // the parapet: pavises shoulder to shoulder, a gap at each crenel, painted ochre with the owner's stripe
  for (const x of [3, 9, 19, 25])
    layer(p, (q) => {
      q.rect(x, F - 17, 5, 9, OCHRE[2]);
      q.rect(x + 1, F - 18, 3, 1, OCHRE[2]);
      q.rect(x, F - 17, 1, 9, OCHRE[3]);
      q.rect(x + 4, F - 17, 1, 9, OCHRE[1]);
      q.rect(x + 2, F - 16, 1, 7, TK[2]);
    });
  pennant(p, 27, F - 18, 12);
}

/** Cook Tent: a ridge tent, a round-bellied cauldron on a ring of stones over its fire, steam off the stew, sacks of meal. */
function farm(p: Pix, F: number, S: number) {
  // (a dark pot under a tripod read as a black box with a spike behind it: the pot is round now, lit
  // grey on its upper left and warm underneath, set on stones over the fire with nothing behind it)
  ground(p, F, S, 31);
  ridgeTent(p, 0, F + 22, 20, 20, 31);
  sacks(p, 0, F + 26);
  // the firelight on the trampled ground
  p.ellipse(23, F + 28, 9, 3, (_x, _y, nx, ny) => (nx * nx + ny * ny < 0.35 ? 0x5a4426 : 0x3e3222));
  // the fire pit: a ring of stones, crossed logs
  layer(p, (q) => {
    q.line(16, F + 30, 30, F + 27, WOOD[2]);
    q.line(16, F + 27, 30, F + 30, WOOD[1]);
    for (const [x, y] of [[15, F + 28], [19, F + 30], [24, F + 31], [29, F + 30], [31, F + 28]] as const) {
      q.rect(x - 1, y - 1, 3, 2, STONE[2]);
      q.set(x - 1, y - 1, STONE[4]);
    }
  });
  // the cauldron: a round iron belly, grey-lit on the upper left, warm from the fire beneath, two lugs
  layer(p, (q) => {
    q.ellipse(23, F + 18.5, 7.5, 6, (_x, _y, nx, ny) => {
      const lit = -nx * 0.7 - ny * 0.7;
      if (ny > 0.6) return nx < 0.3 ? 0x7a5a34 : 0x5c4428;
      if (lit > 0.75) return 0x9ca0a4;
      return lit > 0.3 ? IRON[3] : lit > -0.25 ? IRON[2] : IRON[1];
    });
    q.rect(14, F + 15, 2, 2, IRON[2]);
    q.rect(31, F + 15, 2, 2, IRON[1]);
    // the rim: a lip of iron round the mouth, narrower than the belly, lit along its near-left
    q.ellipse(23, F + 13.5, 6.5, 2.4, (_x, _y, nx, ny) => (nx * nx + ny * ny > 0.4 ? (ny > 0 && nx < 0.4 ? 0xb4b8ba : ny < 0 ? IRON[1] : IRON[2]) : null));
    // the stew inside it
    q.ellipse(23, F + 13.5, 4.4, 1.2, (x) => (x % 3 === 0 ? 0x947a4c : x % 3 === 1 ? 0x6e5634 : 0x5a462a));
  });
  p.set(18, F + 14, 0xd0d4d4);
  p.set(19, F + 15, 0xd0d4d4);
  // the flames licking up round the belly from the logs
  p.stamp(17, F + 23, ['.y.......y...', 'yY.y...y.Yy..', 'YWyYy.yYyWYy.', 'yYWYWYYWYWYy.', '.yYWWYWWYYy..'], { y: FIRE[0], Y: FIRE[1], W: FIRE[2] });
  // a wisp of steam curling up off the stew
  for (const [x, y, c] of [[22, F + 11, 1], [21, F + 10, 1], [21, F + 9, 1], [22, F + 8, 1], [23, F + 7, 1], [23, F + 6, 0], [22, F + 5, 0], [25, F + 11, 1], [26, F + 10, 1], [26, F + 9, 0], [25, F + 8, 0]] as const)
    p.set(x, y, c ? 0xb0aca2 : 0x8c897f);
}

export const COIN_HERO: Partial<Record<BuildingKey, Hero>> = {
  hall: hero(4, 26, hall, [{ x: 26, y: 6, kind: 'smoke' }]),
  keep: hero(4, 26, keep, [{ x: 32, y: 4, kind: 'smoke' }]),
  castle: hero(4, 44, castle, [{ x: 52, y: 22, kind: 'smoke' }]),
  farm: hero(2, 18, farm, [{ x: 23, y: 10, kind: 'steam' }]),
  barracks: hero(3, 18, barracks),
  mill: hero(3, 16, mill),
  // (no flame emitter: a live flame on the brazier out-sized the wagon)
  smith: hero(3, 14, smith, [{ x: 41, y: 29, kind: 'smoke' }]),
  stables: hero(3, 14, stables),
  arcane: hero(3, 14, arcane),
  aviary: hero(3, 28, aviary),
  workshop: hero(3, 14, workshop),
  tower: hero(2, 30, tower),
};
