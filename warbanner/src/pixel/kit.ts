/**
 * Building parts, in sprite pixels. Origin = centre of the footprint on the ground;
 * x east, y up, z south (toward the viewer). A tile is 32px. In the map's oblique
 * view you see roofs/tops and the south-facing fronts, never the east/west sides.
 */
import { Solid, texBricks, texPlanks, texShingles, texSpeckle, texThatch, rotY, type Mat, type V3 } from './Raster';
import { P, TEAM_KEY, type Ramp } from './palette';
import { hash2 } from './Pix';

export const mat = (ramp: Ramp, o: Partial<Mat> = {}): Mat => ({ ramp, ...o });
export const TEAMM: Mat = mat(TEAM_KEY, { bias: 1 });

export const M = {
  stone: mat(P.stone, { tex: texBricks(7, 4, 1) }),
  stoneWarm: mat(P.stoneWarm, { tex: texBricks(6, 4, 2) }),
  cobble: mat(P.stone, { tex: texBricks(4, 3, 5), bias: -1 }),
  plaster: mat(P.plaster, { tex: texSpeckle(0.08, 3), bias: -1 }),
  timber: mat(P.wood, { tex: texPlanks(3, 2), bias: 0 }),
  planks: mat(P.wood, { tex: texPlanks(3, 7), bias: 1 }),
  logs: mat(P.wood, { tex: texPlanks(4, 8, true), bias: 1 }),
  greyWood: mat(P.woodGrey, { tex: texPlanks(3, 9) }),
  shingle: mat(P.shingle, { tex: texShingles(3, 4, 2), bias: 1 }),
  slate: mat(P.slate, { tex: texShingles(3, 5, 4), bias: 1 }),
  thatch: mat(P.thatch, { tex: texThatch(3), bias: 0 }),
  hide: mat(P.hide, { tex: texSpeckle(0.18, 6) }),
  bone: mat(P.bone, { bias: 1 }),
  iron: mat(P.iron, { gloss: 1, bias: 1 }),
  gold: mat(P.gold, { gloss: 1.2, bias: 1 }),
  dirt: mat(P.dirt, { tex: texSpeckle(0.2, 11), flat: 0.6 }),
  dark: mat(P.oil, { flat: 1, emit: 1, contour: false }),
  glow: mat(P.fire, { emit: 5, contour: false }),
  rock: mat(P.rock, { tex: texSpeckle(0.22, 12), bias: 1 }),
  leaf: mat(P.leaf, { tex: texSpeckle(0.3, 13), bias: 1 }),
  hay: mat(P.thatch, { tex: texThatch(14), bias: 1 }),
  cloth: mat(P.cloth, { bias: 1 }),
  water: mat(P.water, { flat: 0.6, bias: 2 }),
};

/** A solid block of wall from the ground up. */
export function block(s: Solid, c: [number, number], hx: number, hz: number, h: number, m: Mat) {
  s.box([c[0], h / 2, c[1]], [hx, h / 2, hz], m);
}

/** Gable roof with its ridge running east-west (or north-south when `ns`). */
export function gable(s: Solid, c: [number, number], y: number, hx: number, hz: number, h: number, m: Mat, ns = false) {
  s.roof([c[0], y, c[1]], ns ? hz : hx, ns ? hx : hz, h, m, ns ? rotY(Math.PI / 2) : null);
  // ridge cap
  if (!ns) s.cap([c[0] - hx, y + h - 0.6, c[1]], [c[0] + hx, y + h - 0.6, c[1]], 1.1, 1.1, { ...m, tex: undefined, bias: (m.bias ?? 0) - 1 });
  else s.cap([c[0], y + h - 0.6, c[1] - hx], [c[0], y + h - 0.6, c[1] + hx], 1.1, 1.1, { ...m, tex: undefined, bias: (m.bias ?? 0) - 1 });
}

/** Dark window set into a south wall at (x, y) on the face z. */
export function window(s: Solid, x: number, y: number, z: number, w = 3, h = 4, lit = false, frame: Mat = M.timber) {
  s.box([x, y, z + 0.3], [w / 2 + 0.8, h / 2 + 0.8, 0.6], frame);
  s.box([x, y, z + 0.6], [w / 2, h / 2, 0.6], lit ? mat(P.fire, { emit: 4, contour: false }) : M.dark);
  if (lit) s.box([x, y + h / 2 - 0.5, z + 1], [w / 2, 0.5, 0.3], mat(P.fire, { emit: 5, contour: false }));
}

/** Arched door on a south face. */
export function door(s: Solid, x: number, z: number, w = 6, h = 9, m: Mat = M.planks) {
  s.box([x, h / 2 - 1, z + 0.4], [w / 2 + 1, h / 2, 0.8], M.timber);
  s.box([x, h / 2 - 1, z + 0.9], [w / 2, h / 2 - 0.5, 0.6], m);
  s.cyl([x, h - 1.5, z + 0.9], [x, h - 1.5, z + 1.6], w / 2, m);
  s.dot([x + w / 4, h * 0.4, z + 1.6], P.gold[5]);
}

/** Half-timbering: dark posts and beams over a plastered south face. */
export function timbering(s: Solid, x0: number, x1: number, z: number, y0: number, y1: number, bays = 3) {
  const m = mat(P.wood, { bias: 0 });
  for (let i = 0; i <= bays; i++) {
    const x = x0 + ((x1 - x0) * i) / bays;
    s.box([x, (y0 + y1) / 2, z + 0.5], [0.9, (y1 - y0) / 2, 0.7], m);
  }
  s.box([(x0 + x1) / 2, y0 + 0.8, z + 0.5], [(x1 - x0) / 2, 0.8, 0.7], m);
  s.box([(x0 + x1) / 2, (y0 + y1) / 2 + 1, z + 0.5], [(x1 - x0) / 2, 0.7, 0.7], m);
  s.box([(x0 + x1) / 2, y1 - 0.8, z + 0.5], [(x1 - x0) / 2, 0.8, 0.7], m);
  // a diagonal brace in alternate bays
  for (let i = 0; i < bays; i += 2) {
    const a = x0 + ((x1 - x0) * i) / bays,
      b = x0 + ((x1 - x0) * (i + 1)) / bays;
    s.cap([a + 1, y0 + 1.5, z + 0.6], [b - 1, (y0 + y1) / 2, z + 0.6], 0.6, 0.6, m);
  }
}

export function chimney(s: Solid, x: number, z: number, y: number, h: number) {
  s.box([x, y + h / 2, z], [2.5, h / 2, 2.5], M.stone);
  s.box([x, y + h + 0.5, z], [3, 0.8, 3], mat(P.stone, { bias: 1 }));
  s.box([x, y + h + 1.2, z], [1.6, 0.3, 1.6], M.dark);
}

/** Team pennant on a pole. */
export function banner(s: Solid, x: number, z: number, y: number, h = 12, w = 5) {
  s.cyl([x, y, z], [x, y + h, z], 0.55, mat(P.wood, { bias: 1 }));
  s.sphere([x, y + h + 0.6, z], 1, M.gold);
  s.box([x + w / 2 + 0.4, y + h - 3, z], [w / 2, 2.8, 0.4], TEAMM);
  s.box([x + w - 0.4, y + h - 6.5, z], [0.8, 1, 0.4], TEAMM);
}

export function barrel(s: Solid, x: number, z: number, r = 2.6, h = 5) {
  s.cyl([x, 0, z], [x, h, z], r, mat(P.wood, { tex: texPlanks(2, 21), bias: 1 }));
  s.torus([x, h * 0.25, z], r + 0.1, 0.35, M.iron);
  s.torus([x, h * 0.78, z], r + 0.1, 0.35, M.iron);
}

export function crate(s: Solid, x: number, z: number, r = 2.6) {
  s.box([x, r, z], [r, r, r], mat(P.wood, { tex: texPlanks(2, 22, true), bias: 1 }));
}

export function haystack(s: Solid, x: number, z: number, r = 5) {
  s.ell([x, r * 0.55, z], [r, r * 0.9, r * 0.9], M.hay);
}

export function woodpile(s: Solid, x: number, z: number, n = 3) {
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n - i; j++) s.cyl([x - 5, 1.2 + i * 2.1, z + (j - (n - i - 1) / 2) * 2.3], [x + 5, 1.2 + i * 2.1, z + (j - (n - i - 1) / 2) * 2.3], 1.1, mat(P.wood, { bias: 1 }));
}

/** Low fence of posts and rails along a line. */
export function fence(s: Solid, a: [number, number], b: [number, number], m: Mat = M.greyWood) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / 6));
  for (let i = 0; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n,
      z = a[1] + ((b[1] - a[1]) * i) / n;
    s.cyl([x, 0, z], [x, 5, z], 0.7, m);
  }
  s.cap([a[0], 3.8, a[1]], [b[0], 3.8, b[1]], 0.45, 0.45, m);
  s.cap([a[0], 1.8, a[1]], [b[0], 1.8, b[1]], 0.45, 0.45, m);
}

/** Rows of crops (painted as low lumpy ridges). */
export function crops(s: Solid, x0: number, z0: number, x1: number, z1: number, seed = 1, ripe = true) {
  const rows = Math.floor((z1 - z0) / 4);
  for (let r = 0; r < rows; r++) {
    const z = z0 + 2 + r * 4;
    s.box([(x0 + x1) / 2, 0.4, z + 1.2], [(x1 - x0) / 2, 0.4, 1.2], mat(P.dirt, { bias: 0 }));
    for (let x = x0 + 1.5; x < x1 - 1; x += 3) {
      const h = 2 + hash2(Math.floor(x), r, seed) * 1.5;
      s.ell([x, h * 0.6, z], [1.6, h * 0.6, 1.4], ripe ? mat(P.thatch, { bias: 2 }) : mat(P.grass, { bias: 1 }));
    }
  }
}

/** Rubble/stones scattered on the ground. */
export function stones(s: Solid, x: number, z: number, n: number, r = 2, seed = 1) {
  for (let i = 0; i < n; i++) {
    const a = hash2(i, seed, 3) * Math.PI * 2,
      d = hash2(i, seed, 4) * r * 2;
    s.ell([x + Math.cos(a) * d, 0.8, z + Math.sin(a) * d], [1.6, 1.2, 1.4], M.rock);
  }
}

export type { V3 };
