/**
 * The front end's own pixel art, drawn at native resolution like every sprite: each people's banner,
 * the Crown's crest over the wordmark, the gilt corners and rules of the menu frames. The title shows
 * all of it at one pixel scale (`--px`), the same scale the live battle behind it is drawn at, so
 * nothing on screen is a sprite blown up past its grid.
 */
import type { Faction } from '../core/defs';
import { Pix } from '../pixel/Pix';
import { P, TEAM_RAMPS, bayer, grade, shadeOf, type Ramp } from '../pixel/palette';

const hex = (s: string) => parseInt(s.slice(1), 16);
const ramp = (...c: string[]) => c.map(hex);

/** Field, trim and emblem colours for each people (team colours from docs/lore: steel-blue, oxblood, moss). */
const HERALDRY: Record<Faction, { field: Ramp; trim: Ramp; charge: Ramp }> = {
  crown: { field: TEAM_RAMPS[0], trim: P.gold, charge: P.gold },
  horn: { field: TEAM_RAMPS[1], trim: ramp('#2a170a', '#46280f', '#6a4318', '#8e6228', '#b08240', '#c9a060'), charge: P.bone },
  wild: { field: ramp('#0c180e', '#142616', '#1e3820', '#2b4c2a', '#3a6034', '#4c7440'), trim: ramp('#3a4030', '#56604a', '#76806a', '#98a088', '#b8bea4', '#d4d8c0'), charge: ramp('#3a4030', '#56604a', '#76806a', '#98a088', '#b8bea4', '#d4d8c0') },
};

/** A canvas of the art through the game's colour grade, so it sits with the battle behind it. */
export function toCanvas(p: Pix): HTMLCanvasElement {
  const c = p.toCanvas();
  const ctx = c.getContext('2d')!;
  const d = ctx.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) {
    if (!d.data[i + 3]) continue;
    [d.data[i], d.data[i + 1], d.data[i + 2]] = grade(d.data[i], d.data[i + 1], d.data[i + 2]);
  }
  ctx.putImageData(d, 0, 0);
  return c;
}

/** A shape's pixels lit from the top left: highlight where the pixel up-left is outside it, shadow down-right. */
function emboss(dst: Pix, mask: Pix, pick: (cls: number, light: number, x: number, y: number) => number) {
  for (let y = 0; y < mask.h; y++)
    for (let x = 0; x < mask.w; x++) {
      const cls = mask.col(x, y);
      if (!mask.has(x, y)) continue;
      const lit = !mask.has(x - 1, y - 1) || !mask.has(x, y - 1);
      const dark = !mask.has(x + 1, y + 1) || !mask.has(x + 1, y);
      dst.set(x, y, pick(cls, lit && !dark ? 1 : dark && !lit ? 0 : 0.5, x, y));
    }
}

/** An ink line round a shape, drawn onto `dst` where the shape isn't. */
function rim(dst: Pix, mask: Pix, c: number) {
  for (let y = 0; y < mask.h; y++)
    for (let x = 0; x < mask.w; x++)
      if (!mask.has(x, y) && (mask.has(x + 1, y) || mask.has(x - 1, y) || mask.has(x, y + 1) || mask.has(x, y - 1))) dst.set(x, y, c);
}

/** A thick quadratic stroke, `w0` wide at the start tapering to `w1`. */
function stroke(p: Pix, a: [number, number], ctl: [number, number], b: [number, number], w0: number, w1: number, c: number) {
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      u = 1 - t;
    const x = u * u * a[0] + 2 * u * t * ctl[0] + t * t * b[0];
    const y = u * u * a[1] + 2 * u * t * ctl[1] + t * t * b[1];
    const r = w0 + (w1 - w0) * t;
    if (r < 0.75) p.set(x, y, c);
    else p.ellipse(x, y, r, r, c);
  }
}

export const BANNER = { w: 52, h: 92 };

/**
 * A people's war banner on its crossbar: the Lionguard's dagged silk with the crowned lion, the
 * Tuskborn's torn hide with the bound tusks of the Red Mother, the Thornwild's leaf-cut weave with
 * the Gloaming Hart.
 */
export function banner(f: Faction): Pix {
  const { w: W, h: H } = BANNER;
  const { field, trim, charge } = HERALDRY[f];
  const cx = W / 2;
  const p = new Pix(W, H);
  // ---- the cloth's shape
  const cloth = new Pix(W, H);
  const top = 8;
  const l = 8,
    r = W - 8;
  for (let y = top; y < H; y++)
    for (let x = 0; x < W; x++) {
      let inside = false;
      if (f === 'crown') {
        // three dags: the long centre point and two short ones at the sides
        const t = Math.abs(x + 0.5 - cx) / ((r - l) / 2);
        const bottom = 70 + (t < 0.5 ? 16 * (1 - t * 2) : 6 * (1 - Math.abs(t - 0.82) / 0.18));
        inside = x >= l && x < r && y < bottom;
      } else if (f === 'horn') {
        // hide, wider, cut ragged and torn up from the hem
        const n = Math.sin(x * 1.7) * 1.6 + Math.sin(x * 0.63 + 1) * 2.4;
        const tear = (x === 19 || x === 20 ? 10 : 0) + (x === 33 ? 7 : 0) + (x === 34 ? 4 : 0);
        const edge = y > 14 ? Math.round(Math.sin(y * 0.9) * 0.7) : 0;
        inside = x >= l - 1 + edge && x < r + 1 - edge && y < 80 + n - tear;
      } else {
        // a leaf: straight shoulders, a long curved taper to a tip, the edge notched
        const hw = y < 46 ? 18 : 18 * Math.sqrt(Math.max(0, 1 - ((y - 46) / 42) ** 2));
        const notch = y > 20 && y % 9 === 0 ? 1 : 0;
        inside = Math.abs(x + 0.5 - cx) < hw - notch;
      }
      if (inside) cloth.set(x, y, 1);
    }
  const edgeDist = (x: number, y: number) => {
    for (let d = 1; d <= 4; d++) if (!cloth.has(x + d, y) || !cloth.has(x - d, y) || !cloth.has(x, y + d) || (!cloth.has(x, y - d) && y - d >= top)) return d;
    return 5;
  };
  // ---- cloth: vertical folds, darker under the bar and toward the hem
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!cloth.has(x, y)) continue;
      const fold = Math.sin((x - l) * 0.52 + 0.6) * 0.16 + Math.sin((x - l) * 0.21) * 0.07;
      let v = (f === 'wild' ? 0.62 : f === 'horn' ? 0.36 : 0.4) + fold - Math.max(0, (y - 60) / 120) - (y < top + 3 ? 0.18 : 0);
      if (f === 'horn') v += (Math.sin(x * 3.1 + y * 1.3) * Math.sin(y * 0.7)) * 0.08; // scraped hide
      if (f === 'wild') v += ((x * 7 + y * 3) % 5 === 0 ? -0.08 : 0) + ((y & 3) === 0 ? -0.06 : 0); // woven rush
      const d = edgeDist(x, y);
      let c = shadeOf(field, v, bayer(x, y));
      if (f === 'crown') {
        if (d <= 2) c = shadeOf(trim, 0.5 + fold * 1.4 + (d === 1 ? 0.12 : 0), bayer(x, y));
        else if (d === 3) c = field[0];
      } else if (f === 'horn') {
        if (d === 1) c = field[0];
        else if (d === 2 && (x + y) % 3 === 0) c = trim[1]; // sinew lacing
      } else {
        if (d === 1) c = trim[1];
        else if (d === 2) c = field[0];
      }
      p.set(x, y, c);
    }
  // ---- the charge
  const m = new Pix(W, H);
  const C1 = 0x000001, // metal / bone
    C2 = 0x000002, // its shadowed parts
    C3 = 0x000003, // dark detail
    C4 = 0x000004; // a second metal (binding, sun)
  if (f === 'crown') {
    const cy = 44;
    // mane: a sunburst of points (the Lion and the Sworn Sun in one)
    const star: [number, number][] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? 11 : 15;
      star.push([cx + Math.cos(a) * rr, cy + 1 + Math.sin(a) * rr * 1.05]);
    }
    m.poly(star, C2);
    m.ellipse(cx, cy + 1, 11, 11.5, C2);
    m.ellipse(cx, cy + 2, 8, 9, C3);
    m.ellipse(cx, cy + 2, 7, 8, C1);
    // ears
    m.ellipse(cx - 6.5, cy - 5, 2.2, 2.2, C1);
    m.ellipse(cx + 6.5, cy - 5, 2.2, 2.2, C1);
    m.set(cx - 7, cy - 5, C3);
    m.set(cx + 6, cy - 5, C3);
    // brow, eyes, nose, muzzle, mouth
    m.line(cx - 5, cy - 1, cx - 2, cy, C2);
    m.line(cx + 4, cy - 1, cx + 1, cy, C2);
    m.rect(cx - 4, cy + 1, 2, 1, C3);
    m.rect(cx + 2, cy + 1, 2, 1, C3);
    m.poly([[cx - 2.5, cy + 4], [cx + 2.5, cy + 4], [cx, cy + 7]], C3);
    m.line(cx, cy + 7, cx, cy + 8, C3);
    m.ellipse(cx - 2, cy + 9, 2.2, 1.6, C2);
    m.ellipse(cx + 2, cy + 9, 2.2, 1.6, C2);
    m.line(cx - 2, cy + 11, cx + 1, cy + 11, C3);
    // the crown over the mane
    const cb = cy - 13;
    m.rect(cx - 7, cb, 14, 3, C4);
    m.poly([[cx - 7, cb], [cx - 8, cb - 6], [cx - 4, cb - 2], [cx, cb - 8], [cx + 4, cb - 2], [cx + 8, cb - 6], [cx + 7, cb]], C4);
    m.set(cx - 8, cb - 7, C4);
    m.set(cx + 7, cb - 7, C4);
    m.rect(cx - 1, cb - 10, 2, 2, C4);
    m.set(cx - 1, cb + 1, C3);
    m.set(cx + 1, cb + 1, C3);
    rim(p, m, P.ink);
    emboss(p, m, (cls, lt, x, y) =>
      cls === 3 ? P.gold[0] : cls === 2 ? shadeOf(P.gold, 0.3 + lt * 0.3, bayer(x, y)) : cls === 4 ? P.gold[[3, 5, 7][lt * 2]] : shadeOf(P.gold, 0.55 + lt * 0.35, bayer(x, y)),
    );
  } else if (f === 'horn') {
    const cy = 42;
    // the night between two tusks: a dark moon with a sliver of bone light
    m.ellipse(cx, cy - 1, 7, 7, C3);
    for (let y = -6; y <= 4; y++) m.set(Math.round(cx - Math.sqrt(Math.max(0, 36 - (y + 1) ** 2)) + 1), cy + y, C2);
    // two tusks curving up and in, each bound at the root with bronze
    stroke(m, [cx - 5, cy + 16], [cx - 20, cy + 4], [cx - 8, cy - 16], 3.4, 0.6, C1);
    stroke(m, [cx + 5, cy + 16], [cx + 20, cy + 4], [cx + 8, cy - 16], 3.4, 0.6, C1);
    for (const [x, y] of [[cx - 15, cy + 2], [cx - 15, cy - 5], [cx - 12, cy - 11]] as [number, number][]) {
      m.set(x, y, C2);
      m.set(x + 1, y, C2);
      m.set(x + 2, y, C2);
      m.set(W - x - 1, y, C2);
      m.set(W - x - 2, y, C2);
      m.set(W - x - 3, y, C2);
    }
    for (const s of [-1, 1]) {
      m.rect(cx + s * 7 - 3, cy + 12, 6, 4, C4);
      m.rect(cx + s * 7 - 3, cy + 13, 6, 1, C3);
    }
    // a thong between the roots, and a tooth hanging from it
    m.line(cx - 4, cy + 15, cx + 4, cy + 15, C4);
    m.ellipse(cx, cy + 19, 1.6, 2.6, C1);
    rim(p, m, P.ink);
    emboss(p, m, (cls, lt, x, y) => (cls === 3 ? 0x120806 : cls === 4 ? trim[[2, 3, 5][lt * 2]] : cls === 2 ? charge[3] : shadeOf(charge, 0.45 + lt * 0.4, bayer(x, y))));
  } else {
    const cy = 40;
    // the hour between: a pale ring of dusk behind the hart
    m.ellipse(cx, cy - 4, 11, 11, (x, y) => (Math.hypot(x + 0.5 - cx, y + 0.5 - (cy - 4)) > 9 ? C4 : null));
    // the hart's head
    m.ellipse(cx, cy + 6, 5, 4.5, C1);
    m.poly([[cx - 5, cy + 7], [cx + 5, cy + 7], [cx + 1.5, cy + 20], [cx - 1.5, cy + 20]], C1);
    m.poly([[cx - 5, cy + 4], [cx - 11, cy + 2], [cx - 6, cy + 7]], C1);
    m.poly([[cx + 5, cy + 4], [cx + 11, cy + 2], [cx + 6, cy + 7]], C1);
    m.rect(cx - 3, cy + 8, 1, 1, C3);
    m.rect(cx + 2, cy + 8, 1, 1, C3);
    m.rect(cx - 1, cy + 18, 2, 2, C3);
    // antlers: a beam each side with three tines
    for (const s of [-1, 1]) {
      const X = (v: number) => cx + s * v;
      stroke(m, [X(3), cy + 3], [X(11), cy], [X(13), cy - 22], 1.6, 0.7, C1);
      stroke(m, [X(9), cy - 3], [X(14), cy - 5], [X(19), cy - 9], 1.0, 0.5, C1);
      stroke(m, [X(12), cy - 10], [X(17), cy - 14], [X(19), cy - 20], 1.0, 0.5, C1);
      stroke(m, [X(12), cy - 14], [X(9), cy - 18], [X(8), cy - 24], 0.9, 0.5, C1);
      stroke(m, [X(6), cy + 1], [X(4), cy - 4], [X(5), cy - 8], 0.8, 0.5, C1);
    }
    rim(p, m, field[0]);
    emboss(p, m, (cls, lt, x, y) =>
      cls === 3 ? field[0] : cls === 4 ? shadeOf(ramp('#4a3418', '#6a4c22', '#8a6a34', '#a88a4a'), 0.35 + lt * 0.4, bayer(x, y)) : shadeOf(charge, 0.55 + lt * 0.35, 0.5),
    );
  }
  // ---- the crossbar and its fittings, over the cloth's head
  const bar = f === 'wild' ? P.wood : f === 'horn' ? P.woodGrey : P.wood;
  for (let x = 2; x < W - 2; x++) {
    const bend = f === 'wild' ? Math.round(Math.sin(x * 0.3) * 0.8) : 0;
    p.set(x, 4 + bend, bar[5]);
    p.set(x, 5 + bend, bar[3]);
    p.set(x, 6 + bend, bar[2]);
    p.set(x, 7 + bend, bar[1]);
  }
  if (f === 'crown') {
    // gilt finials and a gilt ring at each corner of the silk
    for (const x of [2, W - 3]) {
      p.ellipse(x, 5.5, 2.6, 2.6, P.gold[4]);
      p.set(x - 1, 4, P.gold[6]);
      p.set(x + 1, 7, P.gold[2]);
    }
    for (const x of [l + 1, r - 2]) p.rect(x, 3, 2, 6, P.gold[5]);
    // a gold fringe under the dags
    for (let x = l; x < r; x++) {
      let y = H - 1;
      while (y > 0 && !cloth.has(x, y)) y--;
      if (y > 60 && x % 2 === 0) {
        p.set(x, y + 1, P.gold[4]);
        p.set(x, y + 2, P.gold[2]);
      }
    }
  } else if (f === 'horn') {
    // tusk tips for finials, and bone beads on thongs hanging from the bar
    for (const [x, s] of [[2, -1], [W - 3, 1]] as [number, number][]) {
      p.ellipse(x, 5.5, 2, 2, P.bone[4]);
      p.set(x + s, 3, P.bone[5]);
      p.set(x + s, 2, P.bone[6]);
      p.set(x + s * 2, 1, P.bone[6]);
    }
    for (const x of [3, W - 4]) {
      for (let y = 8; y < 22; y++) p.set(x, y, P.leather[2]);
      p.ellipse(x, 23, 1.5, 2, P.bone[4]);
      p.set(x, 22, P.bone[6]);
      p.ellipse(x, 14, 1, 1, P.red[3]);
    }
  } else {
    // a living branch: knots, a twig and leaves at each end, a vine trailing down the cloth
    for (const [x, s] of [[2, -1], [W - 3, 1]] as [number, number][]) {
      p.set(x + s, 3, P.wood[3]);
      p.set(x + s * 2, 2, P.wood[3]);
      p.ellipse(x + s * 3, 1.5, 1.6, 1.2, P.leaf[5]);
      p.set(x + s * 3, 1, P.leaf[7]);
    }
    for (let y = 8; y < 64; y++) {
      const x = Math.round(l + 1 + Math.sin(y * 0.35) * 1.5);
      if (!cloth.has(x, y)) continue;
      p.set(x, y, P.leaf[3]);
      if (y % 7 === 0) {
        p.set(x + 1, y - 1, P.leaf[5]);
        p.set(x + 2, y - 1, P.leaf[6]);
        p.set(x + 1, y, P.leaf[4]);
      }
    }
  }
  p.outline(P.ink);
  return p;
}

/** The Crown's crest over the wordmark: a gilt crown set with a stone for each people. */
export function crest(): Pix {
  const W = 44,
    H = 30;
  const p = new Pix(W, H);
  const m = new Pix(W, H);
  const cx = W / 2;
  const C1 = 1,
    C2 = 2;
  m.poly([[5, 26], [3, 12], [11, 18], [14, 8], [18.5, 16], [cx, 5], [25.5, 16], [30, 8], [33, 18], [41, 12], [39, 26]], C1);
  m.rect(5, 21, 34, 6, C2);
  m.ellipse(3.5, 11, 2, 2, C1);
  m.ellipse(40.5, 11, 2, 2, C1);
  m.ellipse(14, 7, 1.8, 1.8, C1);
  m.ellipse(30, 7, 1.8, 1.8, C1);
  // the cross on the centre point
  m.rect(cx - 1, 0, 2, 6, C1);
  m.rect(cx - 3, 2, 6, 2, C1);
  rim(p, m, P.ink);
  emboss(p, m, (cls, lt, x, y) => {
    const v = (cls === 2 ? 0.5 : 0.62 - y / 70) + (lt - 0.5) * 0.5;
    return shadeOf(P.gold, v, bayer(x, y));
  });
  // the band's beading, top and bottom
  for (let x = 6; x < 39; x += 2) {
    p.set(x, 21, P.gold[6]);
    p.set(x, 26, P.gold[2]);
  }
  // a stone for each people: steel-blue, oxblood, moss
  const gem = (x: number, r: Ramp) => {
    p.rect(x - 1, 22, 3, 3, r[2]);
    p.set(x, 22, r[4]);
    p.set(x - 1, 22, r[5]);
    p.set(x + 1, 24, r[0]);
    p.set(x - 2, 23, P.ink);
    p.set(x + 2, 23, P.ink);
  };
  gem(12, TEAM_RAMPS[0]);
  gem(cx, TEAM_RAMPS[1]);
  gem(32, HERALDRY.wild.field.map((c, i) => HERALDRY.wild.field[Math.min(5, i + 1)] ?? c));
  return p;
}

/** A gilt frame corner (top left; mirror it for the others): a bracket with a stud and a curl. */
export function corner(): Pix {
  const S = 16;
  const p = new Pix(S, S);
  const g = P.gold;
  for (let i = 0; i < S; i++) {
    // two bars meeting at the corner, lit along their outer edge
    p.set(i, 0, g[5]);
    p.set(i, 1, g[3]);
    p.set(i, 2, g[1]);
    p.set(0, i, g[5]);
    p.set(1, i, g[3]);
    p.set(2, i, g[1]);
  }
  // a curl off each bar
  for (const [x, y] of [[9, 3], [10, 4], [10, 5], [9, 6], [8, 6], [7, 5]] as [number, number][]) {
    p.set(x, y, g[4]);
    p.set(y, x, g[4]);
  }
  // the stud
  p.ellipse(4.5, 4.5, 2.6, 2.6, g[3]);
  p.set(4, 3, g[6]);
  p.set(3, 4, g[6]);
  p.set(5, 5, g[1]);
  p.set(4, 4, g[5]);
  p.outline(P.ink);
  return p;
}

/** The marker by the chosen menu entry: a small gilt lozenge. */
export function pip(): Pix {
  const p = new Pix(9, 9);
  p.poly([[4.5, 0], [9, 4.5], [4.5, 9], [0, 4.5]], P.gold[4]);
  p.poly([[4.5, 0], [9, 4.5], [4.5, 4.5]], P.gold[6]);
  p.poly([[4.5, 9], [0, 4.5], [4.5, 4.5]], P.gold[2]);
  p.set(4, 4, P.gold[7]);
  p.outline(P.ink);
  return p;
}

/** A rule under the wordmark: a gilt line that thins to points, with a lozenge at its heart. */
export function rule(w = 128): Pix {
  const p = new Pix(w, 9);
  const c = w / 2;
  for (let x = 2; x < w - 2; x++) {
    const t = 1 - Math.abs(x + 0.5 - c) / (c - 2);
    p.set(x, 4, t > 0.15 ? P.gold[4] : P.gold[2]);
    if (t > 0.45) p.set(x, 3, P.gold[6]);
    if (t > 0.6) p.set(x, 5, P.gold[2]);
  }
  p.poly([[c, 0], [c + 4.5, 4.5], [c, 9], [c - 4.5, 4.5]], P.gold[4]);
  p.poly([[c, 0], [c + 4.5, 4.5], [c, 4.5]], P.gold[6]);
  p.outline(P.ink);
  return p;
}

/** The war table's colour for a side's seat marker on the map preview. */
export function seatShield(r: Ramp): Pix {
  const p = new Pix(9, 11);
  p.poly([[0.5, 0.5], [8.5, 0.5], [8.5, 5], [4.5, 10.5], [0.5, 5]], r[3]);
  p.rect(1, 1, 7, 1, r[5]);
  p.rect(1, 1, 1, 5, r[4]);
  p.rect(4, 2, 1, 6, P.gold[5]);
  p.rect(2, 4, 5, 1, P.gold[5]);
  p.outline(P.ink);
  return p;
}

export const FIELD = (f: Faction) => HERALDRY[f].field;
