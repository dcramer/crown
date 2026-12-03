/**
 * The Rimeswarm's HUD busts (src/pixel/busts.ts): head and fore-carapace at 32×32, drawn natively (about three
 * times the map sprite) with the swarm's kit, front on, lit from the upper left, the team frill where the map
 * sprite carries it. Two frames: at rest, and a breath (the carapace heaves a pixel, a jaw works, the Mouth's
 * light swells).
 *
 * Big forms are lit in flat bands, not the field's ordered dither: the portrait blows the bust up through Scale3x,
 * and a dither there reads as a checker of grit.
 */
import type { UnitKey } from '../core/defs';
import { Pix, hash2 } from './Pix';
import { CHITIN, GLOW, HOLLOW, ICE, PLATE, RIME, SINEW, TEAM, UNIT_INK, blade, eye, frill, layer, limb, skyEdge } from './rimeKit';

const S = 32;
const L = (p: Pix, f: (l: Pix) => void) => layer(p, f, UNIT_INK);
/** Frost on the top edge of dark chitin, so a black head holds its contour on the dark portrait sky. */
const rimlit = (l: Pix) => skyEdge(l, CHITIN, [CHITIN[2], CHITIN[3], CHITIN[4], PLATE[3], PLATE[4], PLATE[4]]);
const lit = (nx: number, ny: number) => 0.22 + 0.78 * Math.max(0, nx * -0.55 + ny * -0.62 + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * 0.56);
/** A ramp step for light `v` (0..1), undithered. */
const flat = (r: number[], v: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))];

/** A lit ellipsoid in flat bands. */
function orb(l: Pix, cx: number, cy: number, rx: number, ry: number, r: number[], bias = 0) {
  l.ellipse(cx, cy, rx, ry, (_x, _y, nx, ny) => flat(r, lit(nx, ny) + bias));
}

/**
 * Chitin seen from the front: overlapping plates laid in rows from the crown down like roof tiles, each tile lit
 * along its upper-left edge and falling off to its lower right, a dark seam under it and between it and the next.
 * The crown's tiles are bone, the rest chitin: about a third of the form is plate (the bible). A few cracks run
 * from the seams and frost sits on the lit lips.
 */
function carapace(l: Pix, cx: number, cy: number, rx: number, ry: number, o: { rows?: number; bone?: number; seed?: number; bias?: number } = {}) {
  const rows = o.rows ?? 3,
    bone = o.bone ?? 0.3,
    seed = o.seed ?? 1,
    bias = o.bias ?? 0;
  const rowH = (ry * 2 * 0.8) / rows;
  const tiles: [number, number][] = [];
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    const v = lit(nx, ny) + bias;
    // rows arc over the dome and bend down at the flanks; the bottom fifth is bare chitin and sinew
    const up = Math.max(0, (ny + 1) / 2 - nx * nx * 0.28);
    const k = (up / 0.8) * rows,
      row = Math.floor(k),
      f = k - row;
    if (row >= rows) return ny > 0.6 && hash2(x, y >> 1, seed) < 0.3 ? flat(SINEW, v) : flat(CHITIN, v - 0.12);
    if ((1 - f) * rowH < 1) return CHITIN[0];
    // tiles across the row, offset row to row like brickwork, wider at the crown
    const n = 2 + row,
      w = Math.sqrt(Math.max(0.05, 1 - ny * ny)),
      tu = ((nx / w + 1) / 2) * n + (row % 2) * 0.5 + hash2(row, 0, seed) * 0.3,
      tf = tu - Math.floor(tu);
    if (tf * ((2 * rx * w) / n) < 0.9) return CHITIN[0];
    const r = up < bone ? PLATE : CHITIN;
    const lip = f * rowH < 1.2;
    if (lip && nx < 0.2 && hash2(x, y, seed + 5) < 0.3) return RIME[3];
    if (lip && tf > 0.3 && tf < 0.75) tiles.push([x, y]);
    return flat(r, v + (lip ? 0.22 : 0) - f * 0.22 + (0.5 - tf) * 0.14);
  });
  // a few cracks: short jagged runs down from a tile's lip
  for (let i = 0; i < tiles.length; i++) {
    if (hash2(i, 9, seed) > 0.1) continue;
    let [x, y] = tiles[i];
    for (let s = 0; s < 3; s++) {
      y++;
      x += hash2(x, y, seed) < 0.5 ? -1 : 1;
      if (l.has(x, y) && l.col(x, y) !== CHITIN[0]) l.set(x, y, CHITIN[0]);
    }
  }
}

interface Face {
  /** 1: one great pin (the Drain); 2: a pair; 4: a pair and a lesser pair outside. */
  eyes: 1 | 2 | 4;
  /** Half-width of the mouth. */
  jaw: number;
  mandibles?: boolean;
  /** Extra mouth rows (a breath opens it). */
  gape?: number;
}

/**
 * A head that reads as one: a chitin skull a step lighter than the carapace behind it, bone brow ridges slanting
 * in over the eyes (lit on top, a shadow under), the Mouth's light in the sockets, a fanged mouth and ice mandibles.
 */
function head(l: Pix, cx: number, cy: number, rx: number, ry: number, f: Face) {
  orb(l, cx, cy, rx, ry, CHITIN, 0.16);
  const ey = Math.round(cy - ry * 0.12),
    ex = Math.max(2, Math.round(rx * 0.42));
  if (f.eyes === 1) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      const dy = Math.abs(x - cx) > 1 ? 0 : -1;
      l.set(x, ey - 2 + dy, x < cx ? PLATE[4] : PLATE[3]);
      l.set(x, ey - 1 + dy, CHITIN[0]);
    }
    eye(l, cx, ey, true);
  } else
    for (const s of [-1, 1]) {
      // the ridge slants down toward the middle: the brow of a thing that is watching you
      for (let i = 0; i <= 3; i++) {
        const x = cx + s * (ex - 1 + i),
          y = ey - 2 - (i > 1 ? 1 : 0);
        l.set(x, y, s < 0 ? PLATE[4 - (i > 2 ? 1 : 0)] : PLATE[3 - (i > 2 ? 1 : 0)]);
        l.set(x, y + 1, CHITIN[0]);
      }
      const x0 = cx + s * ex;
      l.set(x0, ey, GLOW[4]);
      l.set(x0 + s, ey, GLOW[3]);
      l.set(x0, ey + 1, GLOW[1]);
      if (f.eyes === 4) l.set(cx + s * (ex + 3), ey + 1, GLOW[3]);
    }
  const my = Math.round(cy + ry * 0.5),
    g = f.gape ?? 0;
  l.rect(cx - f.jaw, my, f.jaw * 2 + 1, 1 + g, HOLLOW);
  if (g) l.rect(cx - f.jaw + 2, my + 1, f.jaw * 2 - 3, g, GLOW[2]);
  for (let x = cx - f.jaw; x <= cx + f.jaw; x += 2) l.set(x, my, ICE[3]);
  l.rect(cx - f.jaw + 1, my - 1, f.jaw * 2 - 1, 1, CHITIN[3]);
  if (f.mandibles) for (const s of [-1, 1]) blade(l, cx + s * (f.jaw + 1), my - 1, cx + s * (f.jaw + 2), my + 2, cx + s * (f.jaw - 2), my + 4 + g, 1.2);
}

/** A fan of bone plate between angles a0 and a1, ribbed in chitin and tipped in ice, its outer rim team membrane. */
function hood(l: Pix, x: number, y: number, a0: number, a1: number, n: number, len: number) {
  const pts: [number, number][] = [[x, y]];
  const tips: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const a = a0 + ((a1 - a0) * k) / (n - 1);
    const ln = len * (0.84 + 0.16 * Math.sin((k / (n - 1)) * Math.PI));
    tips.push([x + Math.cos(a) * ln, y + Math.sin(a) * ln]);
    pts.push([x + Math.cos(a) * (ln - 1.5), y + Math.sin(a) * (ln - 1.5)]);
  }
  l.poly(pts, (px, py) => {
    const d = Math.hypot(px + 0.5 - x, py + 0.5 - y) / len;
    if (d > 0.74) return TEAM[d > 0.86 ? 2 : px < x ? 4 : 3];
    return flat(PLATE, 0.62 + (x - px) * 0.03 + (y - py) * 0.04 - d * 0.3);
  });
  for (const [tx, ty] of tips) {
    l.line(x, y, tx, ty, CHITIN[1]);
    l.set(Math.round(tx), Math.round(ty), ICE[3]);
  }
}

/** A veined sac of sinew and chitin (the Overlorn's body). */
function sac(l: Pix, cx: number, cy: number, rx: number, ry: number) {
  l.ellipse(cx, cy, rx, ry, (_x, _y, nx, ny) => {
    const v = lit(nx, ny);
    return Math.abs(Math.sin(nx * 7 + ny * 3)) < 0.12 ? SINEW[1] : ny > 0.4 ? flat(SINEW, v + 0.15) : flat(CHITIN, v + 0.12);
  });
}

type Painter = (p: Pix, b: number) => void;

const PAINT: Partial<Record<UnitKey, Painter>> = {
  // the Drain: a hunched plated dome, its head tucked under the lip, one pin of light, two ice sickles raised
  worker(p, b) {
    const y = 16 + b;
    L(p, (l) => {
      for (const s of [-1, 1]) {
        limb(l, 16 + s * 9, y + 7, 16 + s * 13, y + 10, 3.4, 2.6, CHITIN, -0.12);
        limb(l, 16 + s * 13, y + 10, 16 + s * 14, 32, 2.6, 2, CHITIN, -0.18);
      }
    });
    L(p, (l) => {
      carapace(l, 16, y, 13.5, 9.5, { rows: 3, seed: 2, bias: -0.06 });
      frill(l, [[9, y - 8], [16, y - 10], [23, y - 8]], 3);
      rimlit(l);
    });
    L(p, (l) => {
      head(l, 16, 25, 7.5, 5.5, { eyes: 1, jaw: 4, mandibles: true, gape: b });
      rimlit(l);
    });
    L(p, (l) => {
      for (const s of [-1, 1]) blade(l, 16 + s * 9, y - 1, 16 + s * 14, y - 9, 16 + s * 8, y - 16 + b, 2.3);
    });
  },

  // the Rimeling: tall and narrow, a big clawed head between two scythes reared up either side of it
  melee(p, b) {
    L(p, (l) => {
      carapace(l, 16, 31, 12, 6, { rows: 2, seed: 3, bias: -0.08 });
      rimlit(l);
    });
    L(p, (l) => {
      head(l, 16, 19 + b, 8.5, 7.5, { eyes: 4, jaw: 4, mandibles: true, gape: b });
      // a short plated crest over the skull, the team frill along it
      carapace(l, 16, 13 + b, 6, 3, { rows: 1, bone: 0.6, seed: 4 });
      frill(l, [[13, 11 + b], [16, 10 + b], [19, 11 + b]], 2);
      rimlit(l);
    });
    L(p, (l) => {
      for (const s of [-1, 1]) blade(l, 16 + s * 10, 31, 16 + s * 17, 5, 16 + s * 8, 4 + b, 3);
    });
  },

  // the Brineling (a Rimeling's morph): a round sac of cold brine, the Mouth's light pooled in it, under a dark
  // plated cap, a small face all mouth
  sapper(p, b) {
    const cy = 16 - b * 0.5,
      r = 11 + b * 0.5;
    L(p, (l) => {
      for (const x of [-8, -3, 3, 8]) limb(l, 16 + x, 25, 16 + x * 1.2, 32, 2.6, 2, CHITIN, -0.15);
    });
    L(p, (l) => {
      l.ellipse(16, cy, r, r, (_x, _y, nx, ny) => {
        const core = Math.max(0, 1 - Math.hypot(nx + 0.05, ny - 0.15) * 1.5);
        if (core > 0.2) return flat(GLOW.slice(0, 4), 0.2 + core * 0.75 + b * 0.1);
        return flat(ICE, lit(nx, ny) * 0.8);
      });
      l.set(16, Math.round(cy) + 1, GLOW[4]);
      l.set(9, Math.round(cy) - 2, ICE[3]);
      l.set(10, Math.round(cy) - 3, ICE[3]);
    });
    L(p, (l) => {
      // the cap: a skullcap of chitin plates, dark against the pale brine so it holds at 1×
      carapace(l, 16, cy - r + 5, r - 2, 5, { rows: 2, bone: 0.45, seed: 6 });
      frill(l, [[12, Math.round(cy - r) + 2], [16, Math.round(cy - r) + 1], [20, Math.round(cy - r) + 2]], 2);
      rimlit(l);
    });
    L(p, (l) => {
      head(l, 16, 27, 6, 3.8, { eyes: 2, jaw: 3, gape: b });
      rimlit(l);
    });
  },

  // the Lurcher (a Hydrolisk's morph): wide and low, a fan of five spines raked out off its back, legs splayed
  cavalry(p, b) {
    L(p, (l) => {
      for (const [tx, ty] of [[1, 11], [6, 3], [16, 0], [26, 3], [31, 11]] as const) blade(l, 16 + (tx - 16) * 0.3, 18, 16 + (tx - 16) * 0.55, (18 + ty) / 2 + 1, tx, ty + b, 2.2);
    });
    L(p, (l) => {
      for (const s of [-1, 1])
        for (let k = 0; k < 3; k++) {
          limb(l, 16 + s * (7 + k * 3), 21 + k, 16 + s * (12 + k * 2), 23 + k * 2, 2.4, 2, CHITIN, -0.1 - k * 0.05);
          limb(l, 16 + s * (12 + k * 2), 23 + k * 2, 16 + s * (13 + k * 2), 32, 2, 1.6, CHITIN, -0.14 - k * 0.05);
        }
    });
    L(p, (l) => {
      carapace(l, 16, 20, 15, 5.5, { rows: 2, seed: 7, bias: -0.04 });
      frill(l, [[8, 16], [16, 14], [24, 16]], 2);
      rimlit(l);
    });
    L(p, (l) => {
      head(l, 16, 27, 8.5, 4.8, { eyes: 2, jaw: 5, mandibles: true, gape: b });
      rimlit(l);
    });
  },

  // the Hydrolisk: an upright serpent's spade of a head under a flared frost hood, the team along the hood's rim
  ranged(p, b) {
    const hy = 14;
    L(p, (l) => hood(l, 16, hy + 4, Math.PI * 0.86, Math.PI * 2.14, 11, 15 + b));
    L(p, (l) => {
      limb(l, 16, 32, 16, hy + 6, 12, 9);
      // the belly scutes: short bone arcs, a chitin seam under each
      for (let y = hy + 9; y < 32; y += 3) {
        const w = 3 + (y > 26 ? 1 : 0);
        for (let x = 16 - w; x <= 16 + w - 1; x++) {
          l.set(x, y, PLATE[x < 16 ? 3 : 2]);
          l.set(x, y + 1, PLATE[x < 16 ? 2 : 1]);
          l.set(x, y + 2, CHITIN[1]);
        }
      }
      rimlit(l);
    });
    L(p, (l) => {
      l.poly([[9, hy - 3], [11, hy - 5.5], [21, hy - 5.5], [23, hy - 3], [22.5, hy + 2], [19, hy + 6], [16, hy + 7.5], [13, hy + 6], [9.5, hy + 2]], (x, y) => flat(CHITIN, 0.9 - (x - 9) * 0.04 - (y - hy + 5) * 0.03));
      // scutes down the crown, brow ridges of bone slanting in over the eyes
      for (let y = hy - 5; y < hy + 2; y += 2) l.rect(15, y, 3, 1, PLATE[y < hy - 2 ? 3 : 2]);
      l.line(10, hy - 2, 13, hy - 1, PLATE[3]);
      l.line(19, hy - 1, 22, hy - 2, PLATE[2]);
      for (const x of [11, 19]) {
        l.set(x, hy, GLOW[4]);
        l.set(x + 1, hy, GLOW[3]);
        l.set(x + 1, hy + 1, GLOW[1]);
      }
      l.set(15, hy + 3, HOLLOW);
      l.set(17, hy + 3, HOLLOW);
      l.rect(13, hy + 5, 7, 1, b ? GLOW[3] : HOLLOW);
      if (b) l.rect(14, hy + 6, 5, 1, GLOW[2]);
      l.set(13, hy + 6, ICE[3]);
      l.set(19, hy + 6, ICE[3]);
      rimlit(l);
    });
    L(p, (l) => {
      for (const s of [-1, 1]) blade(l, 16 + s * 6, 26, 16 + s * 12, 29, 16 + s * 12, 21 - b, 1.8);
    });
  },

  // the Cold Maw: a crawling jaw, all mouth: the brow dome over a gullet lit violet deep in the throat
  siege(p, b) {
    const g = 3 + b * 2;
    L(p, (l) => {
      for (const s of [-1, 1]) limb(l, 16 + s * 12, 27, 16 + s * 15, 32, 4, 3, CHITIN, -0.15);
      carapace(l, 16, 29, 15, 4.5, { rows: 1, bone: 0, seed: 8, bias: -0.08 });
    });
    L(p, (l) => {
      for (const s of [-1, 1]) blade(l, 16 + s * 6, 6, 16 + s * 11, 1, 16 + s * 16, 0, 1.6);
      carapace(l, 16, 10, 16, 8.5, { rows: 3, seed: 9 });
      frill(l, [[8, 3], [16, 2], [24, 3]], 2);
      // the eyes set in the brow's lowest row, under ridges of bone
      for (const x of [10, 21]) {
        l.rect(x - 2, 12, 5, 1, PLATE[x < 16 ? 4 : 3]);
        l.rect(x - 2, 13, 5, 1, CHITIN[0]);
        l.set(x, 14, GLOW[4]);
        l.set(x + 1, 14, GLOW[3]);
        l.set(x, 15, GLOW[1]);
      }
      rimlit(l);
    });
    L(p, (l) => {
      const my = 22,
        ry = 1.6 + g * 0.8;
      l.ellipse(16, my, 13.5, ry, (_x, _y, nx, ny) => {
        const r = Math.hypot(nx, ny);
        return r > 0.88 ? SINEW[2] : r < 0.5 ? flat(GLOW.slice(0, 4), 1 - r * 1.1) : HOLLOW;
      });
      for (let x = 4; x <= 28; x += 2) {
        const e = Math.sqrt(Math.max(0, 1 - ((x + 0.5 - 16) / 13.5) ** 2));
        const t = Math.round(my - ry * e) + 1,
          u = Math.round(my + ry * e) - 1;
        l.set(x, t, ICE[3]);
        l.set(x, t + 1, ICE[1]);
        l.set(x + 1, u, ICE[2]);
      }
    });
  },

  // the Defroster: a hooded robe of bone wool, a hollow face with two pins, a ring of cold light over it
  caster(p, b) {
    L(p, (l) => {
      l.ellipse(16, 4, 8, 2.4, (x, y, nx, ny) => {
        const r = Math.hypot(nx, ny);
        if (r < 0.55) return null;
        return nx < -0.3 && ny < 0.3 ? GLOW[4] : ny < 0 ? GLOW[3 - (b && hash2(x, y, 3) < 0.5 ? 0 : 1)] : GLOW[2];
      });
    });
    L(p, (l) => {
      orb(l, 16, 34, 16, 9, PLATE, 0.05);
      // the team stole down the front
      for (let y = 26; y < 32; y++) for (let x = 13; x < 20; x++) l.set(x, y, TEAM[x < 15 ? 4 : x < 18 ? 3 : 2]);
      l.set(16, 27, ICE[3]);
    });
    L(p, (l) => {
      orb(l, 16, 18, 9.5, 9.5, CHITIN, 0.12);
      l.poly([[11, 12], [16, 6], [21, 12]], (x) => flat(CHITIN, 0.72 - (x - 13) * 0.06));
      // folds falling from the hood's point
      l.line(14, 10, 9, 22, CHITIN[1]);
      l.line(19, 11, 23, 21, CHITIN[0]);
      l.ellipse(16, 19.5, 5.5, 6.5, (_x, _y, nx, ny) => (ny < -0.65 || nx < -0.85 ? CHITIN[0] : HOLLOW));
      for (const x of [14, 18]) {
        l.set(x, 18 + b, GLOW[4]);
        l.set(x, 19 + b, GLOW[1]);
      }
      rimlit(l);
    });
    L(p, (l) => {
      for (const s of [-1, 1]) limb(l, 16 + s * 9, 24, 16 + s * 12, 32, 5, 6, CHITIN, -0.05);
    });
  },

  // the Mutelisk: a silent eel's face between wings of sinew raised on chitin struts
  air(p, b) {
    const w = b ? -2 : 0;
    L(p, (l) => {
      for (const s of [-1, 1]) {
        const sx = 16 + s * 5,
          sy = 17;
        const tip: [number, number] = [16 + s * 16, 2 + w],
          mid: [number, number] = [16 + s * 11, 9 + w * 0.5];
        l.poly([[sx, sy], mid, tip, [tip[0] - s * 2, tip[1] + 6], [mid[0] - s * 1, mid[1] + 9], [sx + s * 2, sy + 9]], (x, y) => (hash2(x, y, 4) < 0.07 ? null : flat(SINEW, 0.85 - (y - 4) * 0.025 + (s < 0 ? 0.08 : -0.08))));
        limb(l, sx, sy, mid[0], mid[1], 3, 2.2, CHITIN, 0.05);
        limb(l, mid[0], mid[1], tip[0], tip[1], 2.2, 1.2, CHITIN, 0.05);
        limb(l, mid[0], mid[1], mid[0] - s * 2, mid[1] + 8, 1.4, 1, CHITIN, -0.1);
        l.set(tip[0], tip[1], ICE[3]);
      }
    });
    L(p, (l) => {
      limb(l, 16, 32, 16, 24, 10, 11);
      rimlit(l);
    });
    L(p, (l) => {
      head(l, 16, 20, 9, 7.5, { eyes: 4, jaw: 4, gape: b });
      carapace(l, 16, 14, 6.5, 3, { rows: 1, bone: 0.6, seed: 10 });
      frill(l, [[13, 12], [16, 11], [19, 12]], 2);
      rimlit(l);
    });
  },

  // the Overlorn: a swollen sac under a plated cap, a hollow face under a bone brow, tendrils hanging
  scout(p, b) {
    L(p, (l) => {
      for (const [x, d] of [[-9, -1], [-4, 1], [3, -1], [8, 1]] as const) {
        limb(l, 16 + x, 26, 16 + x + d + b * d, 29, 2.6, 2, CHITIN, -0.1);
        limb(l, 16 + x + d + b * d, 29, 16 + x, 32, 2, 1.4, CHITIN, -0.15);
      }
    });
    L(p, (l) => {
      sac(l, 16, 20, 13 + b, 7.5 + b * 0.5);
      sac(l, 6, 24, 6, 5);
      sac(l, 26, 24, 6, 5);
      // the face: a hollow in the sac, a ridge of bone over it, two pins
      l.ellipse(16, 22.5, 5, 3, HOLLOW);
      for (let x = 11; x <= 21; x++) {
        l.set(x, 19 + (Math.abs(x - 16) < 2 ? 1 : 0), x < 16 ? PLATE[3] : PLATE[2]);
        l.set(x, 20 + (Math.abs(x - 16) < 2 ? 1 : 0), CHITIN[0]);
      }
      eye(l, 14, 22, true);
      eye(l, 18, 22, true);
      l.rect(14, 24, 5, 1, SINEW[1]);
    });
    L(p, (l) => {
      for (const s of [-1, 1]) limb(l, 16 + s * 11, 12, 16 + s * 17, 8 - b, 5, 2.4, CHITIN, -0.02);
      carapace(l, 16, 11, 14, 6.5, { rows: 2, bone: 0.35, seed: 11 });
      frill(l, [[9, 5], [16, 4], [23, 5]], 3);
      rimlit(l);
    });
  },

  // the Glacialisk: a hulk's plated hump, its head slung low and forward between two great tusks of bone and ice
  wearer(p, b) {
    const y = 12 + b;
    L(p, (l) => {
      blade(l, 16, y - 4, 15, y - 8, 13, y - 12, 2.2);
    });
    L(p, (l) => {
      carapace(l, 16, y + 3, 16, 10, { rows: 3, seed: 12, bias: -0.08 });
      frill(l, [[7, y - 4], [16, y - 7], [25, y - 4]], 2);
      rimlit(l);
    });
    L(p, (l) => {
      head(l, 16, 24, 8, 6.5, { eyes: 2, jaw: 4, gape: b });
      rimlit(l);
    });
    L(p, (l) => {
      // the tusks root low at the jaw's corners and sweep out and up, clear of the face
      for (const s of [-1, 1]) blade(l, 16 + s * 7, 29, 16 + s * 14, 31, 16 + s * 15, 13 + b, 2.8, true);
    });
  },

  // Hild, Queen of Shards: a woman's cold face under the icicle crown, shards fanned off her back like folded wings
  hild(p, b) {
    const cy = 16;
    L(p, (l) => {
      // the shards, three a side, team membranes slung between them
      for (const s of [-1, 1]) {
        const rx = 16 + s * 6,
          ry = 25;
        const fan: [number, number][] = [
          [16 + s * 9, 4 + b],
          [16 + s * 14, 8 + b],
          [16 + s * 15, 16 + b],
        ];
        for (let k = 0; k < 2; k++)
          l.poly([[rx, ry], fan[k], fan[k + 1]], (x, y) => {
            const d = Math.hypot(x - rx, y - ry) / 16;
            // lit on her left, darkening into the root
            return TEAM[(d > 0.72 ? 3 : d > 0.42 ? 2 : 1) + (s < 0 ? 1 : 0)];
          });
        for (const [tx, ty] of fan) blade(l, rx, ry, (rx + tx) / 2 + s, (ry + ty) / 2, tx, ty, 2);
      }
    });
    L(p, (l) => {
      // chitin shoulders under plated pauldrons
      carapace(l, 16, 32, 15, 8, { rows: 2, bone: 0.35, seed: 13, bias: -0.04 });
      rimlit(l);
    });
    L(p, (l) => {
      // the helm: chitin swept back from the brow and down past the cheeks
      orb(l, 16, cy, 7, 8.5, CHITIN, 0.12);
      rimlit(l);
    });
    L(p, (l) => {
      limb(l, 16, cy + 6, 16, 25, 4.5, 5, ICE, -0.2);
      // the face: grey-blue and narrow, frozen, the cheeks hollowed, the Mouth's light where her eyes were
      l.poly([[11.5, cy - 3], [20.5, cy - 3], [20.5, cy + 2], [18.5, cy + 6], [16, cy + 7.5], [13.5, cy + 6], [11.5, cy + 2]], (x, y) => flat(ICE, 0.8 - (x - 12) * 0.045 - (y - cy) * 0.02));
      l.rect(12, cy - 2, 9, 1, ICE[3]);
      l.rect(12, cy - 1, 3, 1, CHITIN[1]);
      l.rect(18, cy - 1, 3, 1, CHITIN[1]);
      for (const x of [13, 18]) {
        l.set(x, cy, GLOW[3]);
        l.set(x + 1, cy, GLOW[4]);
        l.set(x + 1, cy + 1, GLOW[b ? 2 : 1]);
      }
      l.set(16, cy + 2, ICE[0]);
      l.set(16, cy + 3, ICE[0]);
      for (const x of [12, 20]) l.set(x, cy + 3, ICE[0]);
      l.rect(15, cy + 5, 3, 1, SINEW[1]);
      // a clasp of ice at the throat
      l.rect(15, 25, 3, 2, ICE[2]);
      l.set(16, 25, ICE[3]);
    });
    L(p, (l) => {
      // the icicle crown: her one tall vertical
      for (const [dx, h] of [[-5, 4], [-2.5, 7], [0, 12], [2.5, 7], [5, 4]] as const) blade(l, 16 + dx, cy - 4, 16 + dx * 1.15, cy - 4 - h / 2, 16 + dx * 1.4, cy - 4 - h, 1.3);
      l.rect(11, cy - 4, 11, 1, ICE[1]);
      l.set(16, cy - 4, GLOW[3]);
    });
  },

  // the Overmaw's Hand: risen open on its torn wrist, an eye in the palm, ice nails, the cuff of carapace
  hand(p, b) {
    L(p, (l) => {
      for (let k = 0; k < 4; k++) {
        const x = 16 + (k - 1.5) * 3.6,
          len = [9, 12, 11, 8][k] - b,
          fan = (k - 1.5) * 1.2;
        limb(l, x, 18, x + fan, 18 - len, 3.6, 2.8, PLATE, 0.04);
        l.set(Math.round(x + fan), Math.round(18 - len) - 1, ICE[3]);
        l.set(Math.round(x + fan * 0.5), Math.round(18 - len * 0.45), PLATE[1]);
      }
      limb(l, 9, 23, 4, 15 + b, 3.6, 2.8, PLATE, 0.04);
      l.set(3, 14 + b, ICE[3]);
      orb(l, 16, 21, 7.5, 6, PLATE, 0.05);
      l.ellipse(16, 21, 2.6, 1.6, (_x, _y, nx) => (Math.abs(nx) < 0.3 ? HOLLOW : GLOW[b ? 3 : 2]));
      l.line(11, 18, 13, 20, PLATE[1]);
      l.line(19, 24, 21, 22, PLATE[1]);
    });
    L(p, (l) => {
      carapace(l, 16, 29, 9, 3.6, { rows: 1, bone: 0.5, seed: 14 });
      for (const s of [-1, 1]) blade(l, 16 + s * 6, 27, 16 + s * 9, 25, 16 + s * 11, 24, 1.2);
      frill(l, [[12, 26], [20, 26]], 1);
    });
    for (let x = 9; x <= 23; x++) if (hash2(x, 3, 17) > 0.45) p.set(x, 31, GLOW[1 + (hash2(x, 5, 17 + b) < 0.4 ? 1 : 0)]);
  },
};

const cache = new Map<UnitKey, Pix[] | null>();

/** Rest and a breath for a unit, or null where it has no bust of its own. */
export function rimeBust(key: UnitKey): Pix[] | null {
  if (cache.has(key)) return cache.get(key)!;
  const paint = PAINT[key];
  const out = paint
    ? [0, 1].map((b) => {
        const p = new Pix(S, S);
        paint(p, b);
        return p;
      })
    : null;
  cache.set(key, out);
  return out;
}
