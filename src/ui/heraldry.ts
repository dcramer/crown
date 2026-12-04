/**
 * The front end's own pixel art, drawn at native resolution like every sprite: each people's banner,
 * the Crown's crest over the wordmark, the gilt corners and rules of the menu frames. The title shows
 * all of it at one pixel scale (`--px`), the same scale the live battle behind it is drawn at, so
 * nothing on screen is a sprite blown up past its grid.
 */
import { ALL_FACTIONS, type Faction } from '../core/defs';
import { Pix } from '../pixel/Pix';
import { P, TEAM_RAMPS, bayer, grade, shadeOf, type Ramp } from '../pixel/palette';

const hex = (s: string) => parseInt(s.slice(1), 16);
const ramp = (...c: string[]) => c.map(hex);

/** Field, trim and emblem colours for each people (team colours from docs/lore: steel-blue, oxblood, moss). */
const HERALDRY: Record<Faction, { field: Ramp; trim: Ramp; charge: Ramp }> = {
  crown: { field: TEAM_RAMPS[0], trim: P.gold, charge: P.gold },
  horn: { field: TEAM_RAMPS[1], trim: ramp('#2a170a', '#46280f', '#6a4318', '#8e6228', '#b08240', '#c9a060'), charge: P.bone },
  wild: { field: ramp('#0c180e', '#142616', '#1e3820', '#2b4c2a', '#3a6034', '#4c7440'), trim: ramp('#3a4030', '#56604a', '#76806a', '#98a088', '#b8bea4', '#d4d8c0'), charge: ramp('#3a4030', '#56604a', '#76806a', '#98a088', '#b8bea4', '#d4d8c0') },
  // verdigris and pale limestone
  well: { field: ramp('#0e2622', '#163a34', '#205048', '#2c665c', '#3e8072', '#569a8a'), trim: ramp('#4a463c', '#6a6456', '#8c8676', '#aca594', '#c8c2b0', '#e0dccb'), charge: ramp('#4a463c', '#6a6456', '#8c8676', '#aca594', '#c8c2b0', '#e0dccb') },
  // pale violet and ice
  rime: { field: ramp('#1a1828', '#262338', '#36324e', '#4a4568', '#615c84', '#7e7aa2'), trim: ramp('#3a4a58', '#5a7080', '#7a96a8', '#a0bccc', '#c8dee8', '#e6f2f8'), charge: ramp('#3a4a58', '#5a7080', '#7a96a8', '#a0bccc', '#c8dee8', '#e6f2f8') },
  // ochre and leather
  coin: { field: ramp('#2e1c08', '#4a2e0e', '#6a4414', '#8a5c1e', '#a8762c', '#c0903e'), trim: P.leather, charge: P.gold },
};

/** A canvas of the art through the game's colour grade, so it sits with the battle behind it. */
export const toCanvas = (p: Pix) => graded(p.toCanvas());

/** A canvas put through the game's colour grade, in place. */
export function graded(c: HTMLCanvasElement): HTMLCanvasElement {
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
const hash = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * A people's war banner on its crossbar: the Lionguard's dagged silk with the crowned lion, the
 * Tuskborn's torn hide with the bound tusks of the Red Mother, the Thornwild's leaf-cut weave with
 * the Gloaming Hart, the Wellwrought's weighted cloth with a well-head and its conduits, the
 * Rimebound's icicle-hemmed pall with the frost star, the Free Companies' swallowtail with Orm's
 * tallied coin.
 */
/** A people's banner; with a seat, its field is that seat's colour (the end screen's), not the people's own heraldry. */
export function banner(f: Faction, team?: number): Pix {
  const { w: W, h: H } = BANNER;
  const { trim, charge } = HERALDRY[f];
  const field = team === undefined ? HERALDRY[f].field : TEAM_RAMPS[team];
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
      } else if (f === 'well') {
        // a stiff engineered cloth, square at the hem (a bronze weight-bar is hung there below)
        inside = x >= l && x < r && y < 78;
      } else if (f === 'rime') {
        // a pall hemmed in icicles of uneven length
        const seg = Math.floor((x - l) / 4),
          off = (x - l) % 4;
        const len = [12, 5, 9, 3, 15, 7, 11, 4, 9][seg] ?? 6;
        inside = x >= l && x < r && y < 66 + len * (1 - Math.abs(off - 1.5) / 2);
      } else if (f === 'coin') {
        // a company's swallowtail: a V cut up into the hem
        inside = x >= l && x < r && y < 64 + 20 * Math.min(1, Math.abs(x + 0.5 - cx) / ((r - l) / 2));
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
      let v = ({ wild: 0.62, horn: 0.36, crown: 0.34, well: 0.44, rime: 0.5, coin: 0.42 } as Record<Faction, number>)[f] + fold - Math.max(0, (y - 60) / 120) - (y < top + 3 ? 0.18 : 0);
      if (f === 'horn') v += (Math.sin(x * 3.1 + y * 1.3) * Math.sin(y * 0.7)) * 0.08; // scraped hide
      if (f === 'wild') v += ((x * 7 + y * 3) % 5 === 0 ? -0.08 : 0) + ((y & 3) === 0 ? -0.06 : 0); // woven rush
      const d = edgeDist(x, y);
      let c = shadeOf(field, v, bayer(x, y));
      if (f === 'crown' || f === 'well') {
        if (d <= 2) c = shadeOf(trim, 0.5 + fold * 1.4 + (d === 1 ? 0.12 : 0), bayer(x, y));
        else if (d === 3) c = field[0];
      } else if (f === 'rime') {
        if (d === 1) c = trim[4];
        else if (d === 2 && hash(x, y) < 0.4) c = trim[2]; // rime creeping in from the edge
      } else if (f === 'coin') {
        if (d === 1) c = trim[1];
        else if (d === 2 && (x + y) % 2 === 0) c = trim[3]; // stitching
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
  } else if (f === 'well') {
    const cy = 40;
    // the proper way to draw a well: a limestone curb, bronze posts and beam, the rope and its bucket
    m.rect(cx - 11, cy + 3, 22, 11, C1);
    m.rect(cx - 12, cy + 2, 24, 2, C1);
    for (const y of [cy + 7, cy + 11]) m.rect(cx - 10, y, 20, 1, C2);
    for (const [x, y] of [[cx - 4, cy + 4], [cx + 5, cy + 4], [cx, cy + 8], [cx - 7, cy + 8], [cx + 7, cy + 8], [cx - 3, cy + 12], [cx + 3, cy + 12]]) m.rect(x, y, 1, 3, C2);
    m.rect(cx - 10, cy - 13, 2, 15, C4);
    m.rect(cx + 8, cy - 13, 2, 15, C4);
    m.poly([[cx - 14, cy - 13], [cx, cy - 21], [cx + 14, cy - 13], [cx + 12, cy - 11], [cx, cy - 18], [cx - 12, cy - 11]], C4);
    m.rect(cx - 9, cy - 11, 18, 2, C2);
    m.rect(cx, cy - 9, 1, 6, C3);
    m.rect(cx - 2, cy - 3, 5, 4, C4);
    m.rect(cx - 2, cy - 3, 5, 1, C2);
    rim(p, m, P.ink);
    emboss(p, m, (cls, lt, x, y) => (cls === 3 ? 0x0a1416 : cls === 4 ? HERALDRY.horn.trim[[2, 3, 5][lt * 2]] : cls === 2 ? charge[2] : shadeOf(charge, 0.5 + lt * 0.4, 0.5)));
  } else if (f === 'rime') {
    const cy = 40;
    // the frost star: six arms, barbed, round a hollow
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const ux = Math.cos(a),
        uy = Math.sin(a);
      stroke(m, [cx + ux * 4, cy + uy * 4], [cx + ux * 9, cy + uy * 9], [cx + ux * 15, cy + uy * 15], 1.3, 0.6, C1);
      for (const [t, len] of [[8, 4], [12, 3]]) {
        for (const s2 of [-1, 1]) {
          const b = a + s2 * 0.9;
          stroke(m, [cx + ux * t, cy + uy * t], [cx + ux * t + Math.cos(b) * len * 0.5, cy + uy * t + Math.sin(b) * len * 0.5], [cx + ux * t + Math.cos(b) * len, cy + uy * t + Math.sin(b) * len], 0.6, 0.5, C1);
        }
      }
    }
    m.ellipse(cx, cy, 5.5, 5.5, C1);
    m.ellipse(cx, cy, 3.5, 3.5, C3);
    rim(p, m, field[0]);
    emboss(p, m, (cls, lt) => (cls === 3 ? 0x07060c : charge[[2, 4, 5][lt * 2]]));
  } else if (f === 'coin') {
    const cy = 38;
    // Orm's coin, with a tally cut across it
    m.ellipse(cx, cy, 13, 13, C2);
    m.ellipse(cx, cy, 11, 11, C1);
    for (let a = 0; a < 24; a += 2) m.set(cx + Math.cos((a / 24) * Math.PI * 2) * 12.6, cy + Math.sin((a / 24) * Math.PI * 2) * 12.6, C3); // milled edge
    for (const dx of [-6, -2, 2, 6]) m.rect(cx + dx - 0.5, cy - 7, 1, 14, C3);
    m.line(cx - 9, cy + 5, cx + 9, cy - 5, C3);
    m.line(cx - 9, cy + 6, cx + 9, cy - 4, C3);
    rim(p, m, P.ink);
    emboss(p, m, (cls, lt, x, y) => (cls === 3 ? P.gold[1] : cls === 2 ? P.gold[[2, 3, 4][lt * 2]] : shadeOf(P.gold, 0.5 + lt * 0.35, bayer(x, y))));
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
  } else if (f === 'well') {
    // bronze caps on the bar, and a bronze weight-bar with three plumb-weights at the hem
    for (const x of [2, W - 3]) p.rect(x - 1, 3, 3, 6, HERALDRY.horn.trim[4]);
    for (let x = l - 1; x <= r; x++) {
      p.set(x, 78, HERALDRY.horn.trim[4]);
      p.set(x, 79, HERALDRY.horn.trim[2]);
    }
    for (const x of [l + 3, cx - 0.5, r - 4]) {
      p.set(x, 80, HERALDRY.horn.trim[1]);
      p.rect(x - 1, 81, 3, 3, HERALDRY.horn.trim[3]);
      p.set(x - 1, 81, HERALDRY.horn.trim[5]);
    }
  } else if (f === 'rime') {
    // the bar rimed white
    for (let x = 2; x < W - 2; x++) if (hash(x, 3) < 0.6) p.set(x, 4, HERALDRY.rime.trim[5]);
    for (const x of [2, W - 3]) p.poly([[x - 2, 4], [x + 2, 4], [x, 12]], HERALDRY.rime.trim[3]);
  } else if (f === 'coin') {
    // iron finials, and the company's tally-cord tied off at one end
    for (const x of [2, W - 3]) p.ellipse(x, 5.5, 2.2, 2.2, P.iron[4]);
    for (let y = 8; y < 30; y++) p.set(W - 4 + (y % 6 < 3 ? 0 : 1), y, P.leather[3]);
    for (const y of [14, 20, 26]) p.rect(W - 5, y, 3, 1, P.gold[4]);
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
  ALL_FACTIONS.forEach((f, i) => gem(10 + i * 5, f === 'crown' ? TEAM_RAMPS[0] : f === 'horn' ? TEAM_RAMPS[1] : HERALDRY[f].field.map((_, k, r) => r[Math.min(5, k + 1)])));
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

/**
 * The wordmark as pixel art: the display face drawn at the art grid with no smoothing, in banded
 * gilt lit from above, cut out in ink with a hard drop. The font must be loaded first.
 */
export function wordmark(text: string, size = 30): Pix {
  const font = `800 ${size}px Cinzel`;
  const c = document.createElement('canvas');
  let ctx = c.getContext('2d')!;
  ctx.font = font;
  const gap = Math.round(size * 0.1);
  const letters = [...text.toUpperCase()];
  const widths = letters.map((l) => Math.ceil(ctx.measureText(l).width));
  c.width = widths.reduce((a, b) => a + b, 0) + gap * (letters.length - 1) + 6;
  c.height = Math.ceil(size * 1.05) + 8;
  ctx = c.getContext('2d')!;
  ctx.font = font;
  ctx.fillStyle = '#fff';
  let x = 3;
  letters.forEach((l, i) => {
    ctx.fillText(l, x, Math.round(size * 0.86) + 3);
    x += widths[i] + gap;
  });
  const { width: W, height: H } = c;
  const a = ctx.getImageData(0, 0, W, H).data;
  const m = new Pix(W, H);
  let top = H,
    bot = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (a[(y * W + x) * 4 + 3] >= 120) {
        m.set(x, y, 1);
        top = Math.min(top, y);
        bot = Math.max(bot, y);
      }
  const p = new Pix(W, H);
  const band = [P.gold[7], P.gold[6], P.gold[5], P.gold[4], P.gold[3]];
  emboss(p, m, (_, lt, _x, y) => {
    const t = (y - top) / Math.max(1, bot - top);
    const i = t < 0.22 ? 0 : t < 0.46 ? 1 : t < 0.7 ? 2 : t < 0.88 ? 3 : 4;
    return band[Math.max(0, Math.min(4, i + (lt === 1 ? -1 : lt === 0 ? 1 : 0)))];
  });
  p.outline(0x2a1606);
  // a hard drop, two pixels down
  const drop = p.clone();
  for (let y = H - 1; y >= 0; y--)
    for (let x = 0; x < W; x++) if (!p.has(x, y) && (drop.has(x, y - 1) || drop.has(x, y - 2))) p.set(x, y, 0x0c0602);
  return p;
}

/** A dark dressed-stone tile for the inside of the menu's boards, 32 art pixels square. */
export function panelTile(): Pix {
  const S = 32;
  const p = new Pix(S, S);
  const r = ramp('#0f0c0a', '#14110e', '#191512', '#1e1a16');
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      // seamless value noise: sample on a torus
      const n = (Math.sin((x / S) * Math.PI * 2 * 2 + Math.cos((y / S) * Math.PI * 2) * 1.3) + Math.sin((y / S) * Math.PI * 2 * 3 + 1) * 0.6 + hash(x, y) * 0.9) / 3;
      p.set(x, y, shadeOf(r, 0.45 + n * 0.5, bayer(x, y)));
    }
  return p;
}
