/**
 * Crown painting kit: a posable figure with per-unit joint tweaks, plus props shared by
 * the Kingdom of Valmire's men, beasts, engines and ships.
 */
import { Solid, rotX, type Mat, type V3 } from '../Raster';
import { Frame, P, add3, lerp3, m, solve, type Build, type Joints, type Outfit, type Pose } from '../rig';
import type { FrameSet } from '../rig';
import type { UnitSpriteSpec } from '../unitArt';

export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scl = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const nrm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const TAU = Math.PI * 2;

/** Common materials. */
export const CM = {
  steel: m(P.steel, { gloss: 1.2, bias: 1 }),
  iron: m(P.iron, { gloss: 1, bias: 1 }),
  gold: m(P.gold, { gloss: 1.2, bias: 1 }),
  brass: m(P.gold, { gloss: 1, bias: -1 }),
  wood: m(P.wood, { bias: 1 }),
  darkWood: m(P.wood, { bias: 0 }),
  leather: m(P.leather, { bias: 1 }),
  rope: m(P.thatch, { bias: -1 }),
  white: m(P.furWhite, { bias: 1 }),
  glow: m(P.fire, { emit: 5, contour: false }),
  flame: m(P.fire, { emit: 4, contour: false }),
  dark: m(P.oil, { flat: 1, emit: 1, contour: false }),
};

export type Tweak = (j: Joints, pose: Pose, b: Build) => void;

/** The rig's humanoid, with a hook to re-pose joints before painting and a head-size knob. */
export function figure(f: Frame, b: Build, o: Outfit, pose: Pose, tweak?: Tweak, headK = 1) {
  const j = solve(b, pose);
  tweak?.(j, pose, b);
  const S = b.size,
    W = b.bulk;
  const skin = m(o.skin);
  const legR = 1.35 * S * W;
  f.cap(add3(j.hip, [1.6 * S * W, 0, 0]), j.kneeL, legR * 1.15, legR, o.legs);
  f.cap(j.kneeL, add3(j.footL, [0, 1.2, 0]), legR, legR * 0.9, o.legs);
  f.cap(add3(j.hip, [-1.6 * S * W, 0, 0]), j.kneeR, legR * 1.15, legR, o.legs);
  f.cap(j.kneeR, add3(j.footR, [0, 1.2, 0]), legR, legR * 0.9, o.legs);
  f.ell(add3(j.footL, [0, 1, 0.8]), [1.5 * S * W, 1.2, 2.1 * S], o.boots);
  f.ell(add3(j.footR, [0, 1, 0.8]), [1.5 * S * W, 1.2, 2.1 * S], o.boots);
  const tw = 3.9 * S * W;
  f.ell(j.chest, [tw, 3.9 * S, 2.7 * S * W], o.torso);
  f.ell(lerp3(j.hip, j.chest, 0.35), [tw * 0.85, 2.6 * S, 2.3 * S * W], o.skirt ?? o.torso);
  if (o.belt) f.torus(lerp3(j.hip, j.chest, 0.28), tw * 0.78, 0.7, o.belt);
  const armR = 1.25 * S * W;
  f.cap(j.shoulderL, j.elbowL, armR * 1.15, armR, o.sleeves);
  f.cap(j.elbowL, j.handL, armR, armR * 0.85, o.sleeves);
  f.cap(j.shoulderR, j.elbowR, armR * 1.15, armR, o.sleeves);
  f.cap(j.elbowR, j.handR, armR, armR * 0.85, o.sleeves);
  f.sphere(j.handL, 1.3 * S * W, skin);
  f.sphere(j.handR, 1.3 * S * W, skin);
  f.cap(j.neck, add3(j.neck, [0, 1.2, 0]), 1.2 * S, 1.2 * S, skin);
  f.ell(j.head, [3.1 * S * headK, 3.3 * S * headK, 3.0 * S * headK], skin);
  o.head(f, j, b);
  o.gear?.(f, j, b, pose);
  return j;
}

/** Re-derive elbows after moving hands. */
export function elbows(j: Joints, outL = 1.2, outR = -1.2) {
  const e = (sh: V3, hd: V3, out: number): V3 => {
    const mid = lerp3(sh, hd, 0.5);
    return [mid[0] + out, mid[1] - 0.4, mid[2] - 0.8];
  };
  j.elbowL = e(j.shoulderL, j.handL, outL);
  j.elbowR = e(j.shoulderR, j.handR, outR);
}

export interface FigureOpts {
  tweak?: Tweak;
  frames?: FrameSet[];
  headK?: number;
  /** Fall direction for the death: -1 backwards, +1 forwards. */
  fall?: number;
}

/** A 44×44 infantry sprite built on `figure`. */
export function infantry(b: Build, o: Outfit, opts: FigureOpts = {}): UnitSpriteSpec {
  return {
    w: 44,
    h: 44,
    ax: 22,
    ay: 36,
    frames: opts.frames,
    build: (s, pose) => {
      if (pose.action === 'die') {
        const k = Math.min(1, pose.t * 1.6);
        const ff = new Frame(s, pose.yaw, [0, 0, 0], rotX((opts.fall ?? -1) * k * 1.45));
        figure(ff, b, o, { ...pose, action: 'idle', t: 0 }, opts.tweak, opts.headK);
        return;
      }
      figure(new Frame(s, pose.yaw), b, o, pose, opts.tweak, opts.headK);
    },
  };
}

/** A curved chain of capsules through the given points. */
export function chain(f: Frame, pts: V3[], r0: number, r1: number, mt: Mat) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = r0 + ((r1 - r0) * i) / (pts.length - 1),
      bb = r0 + ((r1 - r0) * (i + 1)) / (pts.length - 1);
    f.cap(pts[i], pts[i + 1], a, bb, mt);
  }
}

/** A line of detail dots (strings, ropes, rigging) that don't get an outline. */
export function dotLine(f: Frame, a: V3, b: V3, col: number, n = 0, tol = 2) {
  const d = sub(b, a);
  const k = n || Math.max(2, Math.ceil(Math.hypot(d[0], d[1], d[2]) * 1.4));
  for (let i = 0; i <= k; i++) f.dot(add3(a, scl(d, i / k)), col, tol);
}

/** Cut every solid in `s` off below world height h (waterline). */
export function clipBelow(s: Solid, h: number) {
  for (const p of s.prims) {
    const fn = p.sdf,
      c = p.c,
      rot = p.rot;
    p.sdf = (q) => {
      const wy = c[1] + (rot ? rot[3] * q[0] + rot[4] * q[1] + rot[5] * q[2] : q[1]);
      return Math.max(fn(q), h - wy);
    };
    p.bmin = [p.bmin[0], Math.max(p.bmin[1], h - 0.5), p.bmin[2]];
  }
}

/** Spoked wheel facing along local x (axle = x). `spin` turns the spokes. */
export function wheel(f: Frame, c: V3, r: number, spin: number, rim: Mat = CM.iron, hub: Mat = CM.wood) {
  f.cyl(add3(c, [-0.9, 0, 0]), add3(c, [0.9, 0, 0]), r, m(P.wood, { bias: 1 }));
  f.cyl(add3(c, [-1.0, 0, 0]), add3(c, [1.0, 0, 0]), r - 0.4, m(P.wood, { bias: -1 }));
  f.cyl(add3(c, [-0.4, 0, 0]), add3(c, [1.5, 0, 0]), 1.1, hub);
  // rim studs + spokes as dots on the outer face
  for (let i = 0; i < 4; i++) {
    const a = spin + (i * Math.PI) / 2;
    for (let k = 1; k <= 3; k++) {
      const rr = (k / 3.4) * (r - 0.4);
      f.dot(add3(c, [1.05, Math.cos(a) * rr, Math.sin(a) * rr]), P.wood[5], 1.2);
    }
    f.dot(add3(c, [1.0, Math.cos(a + 0.78) * (r - 0.2), Math.sin(a + 0.78) * (r - 0.2)]), P.iron[5], 1.2);
  }
  void rim;
}

/** Keep the frames painting fast and consistent: ship/flier frame layouts. */
export const SHIP_FRAMES: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 2 },
  { action: 'attack', n: 2 },
  { action: 'die', n: 3 },
];
export const FLY_FRAMES: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 3 },
  { action: 'die', n: 3 },
];

/** Gold cross / crown emblem dots on a flat face (u,v axes in frame space). */
export function emblem(f: Frame, c: V3, u: V3, v: V3, kind: 'cross' | 'crown' | 'star' = 'cross', col = P.gold[5]) {
  const at = (x: number, y: number) => f.dot(add3(c, add3(scl(u, x), scl(v, y))), col, 1.2);
  if (kind === 'cross') {
    for (let i = -1; i <= 2; i++) at(0, i);
    at(-1, 1);
    at(1, 1);
  } else if (kind === 'crown') {
    for (let i = -1; i <= 1; i++) at(i, 0);
    at(-1, 1);
    at(1, 1);
    at(0, 1);
    at(-1, 2);
    at(1, 2);
  } else {
    at(0, 0);
    at(1, 0);
    at(-1, 0);
    at(0, 1);
    at(0, -1);
  }
}
export { add3, lerp3, m, P };
export type { Joints, Pose, Build, Outfit };
