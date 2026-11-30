/**
 * Posable figures for unit sprites. Everything is in sprite pixels: a footman is
 * ~24px tall with a big readable head, like the chunky 32px heroes of the era.
 */
import { Solid, add3, apply, lerp3, mul, rotX, rotY, rotZ, scale3, sub3, type M3, type Mat, type V3 } from './Raster';
import { P, TEAM_KEY, type Ramp } from './palette';

export const m = (ramp: Ramp, o: Partial<Mat> = {}): Mat => ({ ramp, ...o });
export const TEAM: Mat = m(TEAM_KEY);

export type Action = 'idle' | 'walk' | 'attack' | 'die';
export type Carry = 'gold' | 'lumber' | 'oil';
export interface Pose {
  action: Action;
  /** Resource being hauled (workers, tankers): drawn on the walk/idle frames that ask for it. */
  carry?: Carry;
  /** 0..1 within the action. */
  t: number;
  /** Facing (radians, 0 = toward the viewer/south). */
  yaw: number;
}

/** Frame layout shared by every land unit. */
export interface FrameSet {
  action: Action;
  n: number;
  carry?: Carry;
}
export const FRAMES: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];

/** A transform helper: model-space → sprite-space for one facing. */
export class Frame {
  readonly R: M3;
  constructor(
    readonly s: Solid,
    readonly yaw: number,
    readonly origin: V3 = [0, 0, 0],
    extra: M3 | null = null,
  ) {
    this.R = extra ? mul(rotY(yaw), extra) : rotY(yaw);
  }
  /** Transform a model-space point. */
  p(v: V3): V3 {
    return add3(this.origin, apply(this.R, v));
  }
  rot(local: M3 | null = null): M3 {
    return local ? mul(this.R, local) : this.R;
  }
  child(offset: V3, local: M3): Frame {
    const f = Object.create(Frame.prototype) as Frame;
    (f as { s: Solid }).s = this.s;
    (f as { yaw: number }).yaw = this.yaw;
    (f as { origin: V3 }).origin = this.p(offset);
    (f as { R: M3 }).R = mul(this.R, local);
    return f;
  }
  sphere(c: V3, r: number, mt: Mat) {
    this.s.sphere(this.p(c), r, mt);
  }
  ell(c: V3, r: V3, mt: Mat, local: M3 | null = null) {
    this.s.ell(this.p(c), r, mt, this.rot(local));
  }
  box(c: V3, h: V3, mt: Mat, local: M3 | null = null, round = 0) {
    this.s.box(this.p(c), h, mt, this.rot(local), round);
  }
  cap(a: V3, b: V3, ra: number, rb: number, mt: Mat) {
    this.s.cap(this.p(a), this.p(b), ra, rb, mt);
  }
  cyl(a: V3, b: V3, r: number, mt: Mat, rb = r) {
    this.s.cyl(this.p(a), this.p(b), r, mt, rb);
  }
  roof(c: V3, hx: number, hz: number, h: number, mt: Mat, local: M3 | null = null) {
    this.s.roof(this.p(c), hx, hz, h, mt, this.rot(local));
  }
  hip(c: V3, hx: number, hz: number, h: number, mt: Mat, local: M3 | null = null) {
    this.s.hip(this.p(c), hx, hz, h, mt, this.rot(local));
  }
  torus(c: V3, R: number, r: number, mt: Mat, local: M3 | null = null) {
    this.s.torus(this.p(c), R, r, mt, this.rot(local));
  }
  dot(c: V3, col: number, tol = 1.5) {
    this.s.dot(this.p(c), col, tol);
  }
}

export interface Joints {
  hip: V3;
  chest: V3;
  neck: V3;
  head: V3;
  shoulderL: V3;
  shoulderR: V3;
  elbowL: V3;
  elbowR: V3;
  handL: V3;
  handR: V3;
  kneeL: V3;
  kneeR: V3;
  footL: V3;
  footR: V3;
  /** Direction the right-hand weapon points (unit vector, model space). */
  aimR: V3;
  aimL: V3;
}

export interface Build {
  /** Overall height scale (1 = footman). */
  size: number;
  /** Width scale for torso and limbs. */
  bulk: number;
  /** How the arms move when attacking. */
  style: 'swing' | 'thrust' | 'bow' | 'throw' | 'cast' | 'chop' | 'none';
  /** Leg length factor (short goblins, long elves). */
  legs?: number;
  /** Hunched forward (orcs). */
  hunch?: number;
}

const TAU = Math.PI * 2;

/** Solve joints for a pose. Model space: x right, y up, z forward (toward viewer at yaw 0). */
export function solve(b: Build, pose: Pose): Joints {
  const S = b.size,
    W = b.bulk;
  const legLen = 7 * S * (b.legs ?? 1);
  let hipY = legLen + 0.5;
  let lean = b.hunch ?? 0;
  let swing = 0,
    lift = 0,
    bob = 0;
  if (pose.action === 'walk') {
    const ph = pose.t * TAU;
    swing = Math.sin(ph) * 3 * S;
    lift = Math.max(0, Math.cos(ph)) * 1.5;
    bob = Math.abs(Math.sin(ph)) * 0.8;
  }
  hipY += bob;
  const hip: V3 = [0, hipY, 0];
  const torsoH = 7 * S;
  const chest: V3 = [0, hipY + torsoH * 0.55, lean * 2];
  const neck: V3 = [0, hipY + torsoH, lean * 3.2];
  const head: V3 = [0, neck[1] + 3.6 * S, lean * 4 + 0.4];
  const sw = 4.6 * S * W;
  const shoulderL: V3 = [sw, neck[1] - 1.2, neck[2] - 0.3];
  const shoulderR: V3 = [-sw, neck[1] - 1.2, neck[2] - 0.3];
  const arm = 4.2 * S;
  // default: arms hang slightly forward, swinging opposite the legs
  let handR: V3 = [-sw - 0.8, shoulderR[1] - arm * 1.7, 1.5 - swing * 0.6];
  let handL: V3 = [sw + 0.8, shoulderL[1] - arm * 1.7, 1.5 + swing * 0.6];
  let aimR: V3 = [0.05, 1, 0.35];
  let aimL: V3 = [0, 0.3, 1];
  if (pose.action === 'attack') {
    const t = pose.t;
    if (b.style === 'swing' || b.style === 'chop') {
      // wind up overhead, strike down and across
      const k = t < 0.45 ? t / 0.45 : 1 - (t - 0.45) / 0.55;
      const up = Math.sin(Math.min(1, k) * Math.PI * 0.5);
      handR = lerp3([-sw + 0.5, shoulderR[1] - arm * 0.9, arm * 1.4], [-sw * 0.6, shoulderR[1] + arm * 1.2, -arm * 0.4], up);
      aimR = lerp3([0.1, -0.5, 1], [0, 1, -0.4], up);
      if (t > 0.45 && t < 0.7) aimR = [0.15, -0.9, 0.5];
    } else if (b.style === 'thrust') {
      const k = t < 0.5 ? t / 0.5 : 1 - (t - 0.5) / 0.5;
      handR = lerp3([-sw, shoulderR[1] - arm * 0.8, 1], [-sw * 0.4, shoulderR[1] - arm * 0.3, arm * 2.1], k);
      handL = lerp3([sw * 0.5, shoulderL[1] - arm * 0.9, 2], [sw * 0.2, shoulderL[1] - arm * 0.5, arm * 1.3], k);
      aimR = [0, 0.15, 1];
    } else if (b.style === 'bow') {
      const draw = t < 0.6 ? t / 0.6 : 0;
      handL = [sw * 0.35, shoulderL[1] - 0.3, arm * 1.9];
      handR = [-sw * 0.3, shoulderR[1] - 0.2, arm * 1.7 - draw * arm * 1.4];
      aimL = [0, 0, 1];
      aimR = [0, 0, 1];
    } else if (b.style === 'throw') {
      const k = t < 0.5 ? t / 0.5 : Math.max(0, 1 - (t - 0.5) * 4);
      handR = lerp3([-sw * 0.7, shoulderR[1] + arm * 0.2, arm * 1.6], [-sw * 1.1, shoulderR[1] + arm * 1.1, -arm * 0.8], k);
      aimR = lerp3([0, 0.2, 1], [0, 0.5, 0.8], k);
    } else if (b.style === 'cast') {
      const k = Math.sin(Math.min(1, t * 1.6) * Math.PI);
      handR = [-sw * 0.9, shoulderR[1] + arm * 0.2 + k * arm * 0.8, arm * 1.2];
      handL = [sw * 0.9, shoulderL[1] - arm * 0.3 + k * arm * 0.6, arm * 1.3];
      aimR = [0, 1, 0.2];
    }
  }
  const footL: V3 = [2.0 * S * W, lift * (swing < 0 ? 1 : 0), swing];
  const footR: V3 = [-2.0 * S * W, lift * (swing > 0 ? 1 : 0), -swing];
  const knee = (f: V3): V3 => [f[0] * 0.95, hipY * 0.5 + f[1] * 0.5, f[2] * 0.5 + 1.2];
  const elbow = (sh: V3, hd: V3, out: number): V3 => {
    const mid = lerp3(sh, hd, 0.5);
    return [mid[0] + out, mid[1], mid[2] - 0.8];
  };
  return {
    hip,
    chest,
    neck,
    head,
    shoulderL,
    shoulderR,
    elbowL: elbow(shoulderL, handL, 1.2),
    elbowR: elbow(shoulderR, handR, -1.2),
    handL,
    handR,
    kneeL: knee(footL),
    kneeR: knee(footR),
    footL,
    footR,
    aimR: norm(aimR),
    aimL: norm(aimL),
  };
}

function norm(v: V3): V3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

export interface Outfit {
  skin: Ramp;
  /** Torso garment. */
  torso: Mat;
  /** Lower garment / skirt. */
  skirt?: Mat;
  legs: Mat;
  boots: Mat;
  sleeves: Mat;
  belt?: Mat;
  /** Extra decoration drawn on the frame (helmets, weapons...). */
  head: (f: Frame, j: Joints, b: Build) => void;
  gear?: (f: Frame, j: Joints, b: Build, pose: Pose) => void;
}

/** Build the body of a humanoid into a frame. */
export function humanoid(f: Frame, b: Build, o: Outfit, pose: Pose) {
  const j = solve(b, pose);
  const S = b.size,
    W = b.bulk;
  const skin = m(o.skin);
  // legs
  const legR = 1.35 * S * W;
  f.cap(add3(j.hip, [1.6 * S * W, 0, 0]), j.kneeL, legR * 1.15, legR, o.legs);
  f.cap(j.kneeL, add3(j.footL, [0, 1.2, 0]), legR, legR * 0.9, o.legs);
  f.cap(add3(j.hip, [-1.6 * S * W, 0, 0]), j.kneeR, legR * 1.15, legR, o.legs);
  f.cap(j.kneeR, add3(j.footR, [0, 1.2, 0]), legR, legR * 0.9, o.legs);
  // boots
  f.ell(add3(j.footL, [0, 1, 0.8]), [1.5 * S * W, 1.2, 2.1 * S], o.boots);
  f.ell(add3(j.footR, [0, 1, 0.8]), [1.5 * S * W, 1.2, 2.1 * S], o.boots);
  // torso: a broad barrel chest tapering to the waist
  const tw = 3.9 * S * W;
  f.ell(j.chest, [tw, 3.9 * S, 2.7 * S * W], o.torso);
  f.ell(lerp3(j.hip, j.chest, 0.35), [tw * 0.85, 2.6 * S, 2.3 * S * W], o.skirt ?? o.torso);
  if (o.belt) f.torus(add3(lerp3(j.hip, j.chest, 0.28), [0, 0, 0]), tw * 0.78, 0.7, o.belt);
  // arms
  const armR = 1.25 * S * W;
  f.cap(j.shoulderL, j.elbowL, armR * 1.15, armR, o.sleeves);
  f.cap(j.elbowL, j.handL, armR, armR * 0.85, o.sleeves);
  f.cap(j.shoulderR, j.elbowR, armR * 1.15, armR, o.sleeves);
  f.cap(j.elbowR, j.handR, armR, armR * 0.85, o.sleeves);
  f.sphere(j.handL, 1.25 * S * W, skin);
  f.sphere(j.handR, 1.25 * S * W, skin);
  // neck + head
  f.cap(j.neck, add3(j.neck, [0, 1.2, 0]), 1.2 * S, 1.2 * S, skin);
  f.ell(j.head, [3.1 * S, 3.3 * S, 3.0 * S], skin);
  o.head(f, j, b);
  o.gear?.(f, j, b, pose);
  return j;
}

/** Point along a direction from a joint. */
export const along = (p: V3, d: V3, k: number): V3 => add3(p, scale3(d, k));
export { rotX, rotY, rotZ, sub3, add3, lerp3 };

/** Eyes and mouth: drawn after painting as detail pixels. */
export function faceDots(f: Frame, j: Joints, b: Build, eye: number, opts: { brow?: number; tusks?: number } = {}) {
  const S = b.size;
  const hz = 2.9 * S;
  const mark = (p: V3, c: number) => f.s.dot(p, c, 1.2);
  mark(f.p(add3(j.head, [1.1 * S, 0.2 * S, hz])), eye);
  mark(f.p(add3(j.head, [-1.1 * S, 0.2 * S, hz])), eye);
  if (opts.brow !== undefined) {
    mark(f.p(add3(j.head, [1.2 * S, 1.2 * S, hz - 0.2])), opts.brow);
    mark(f.p(add3(j.head, [-1.2 * S, 1.2 * S, hz - 0.2])), opts.brow);
  }
  if (opts.tusks !== undefined) {
    mark(f.p(add3(j.head, [1.2 * S, -1.6 * S, hz - 0.1])), opts.tusks);
    mark(f.p(add3(j.head, [-1.2 * S, -1.6 * S, hz - 0.1])), opts.tusks);
  }
}

export { P };
