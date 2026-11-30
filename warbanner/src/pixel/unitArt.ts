/**
 * Unit sprites: each unit type is a posed figure painted at native resolution for
 * 8 facings × (idle, 4 walk, 4 attack, 3 death) frames.
 */
import { Solid, paint, orthoView, rotX, rotZ, type V3 } from './Raster';
import { Frame, FRAMES, P, TEAM, along, add3, faceDots, humanoid, m, solve, type Action, type Build, type Carry, type FrameSet, type Joints, type Outfit, type Pose } from './rig';
import { texMail, texSpeckle } from './Raster';
import type { Faction, UnitKey } from '../core/defs';
import type { Pix } from './Pix';

export interface UnitSpriteSpec {
  w: number;
  h: number;
  /** Pixel where the feet land. */
  ax: number;
  ay: number;
  build: (s: Solid, pose: Pose) => void;
  frames?: FrameSet[];
  pitch?: number;
}

const VIEW_PITCH = 0.62;

import { CROWN_UNITS } from './units/crown';
import { HORN_UNITS } from './units/horn';
import { NEUTRAL_UNITS } from './units/neutral';

const SPECS: Record<Faction, Partial<Record<UnitKey, UnitSpriteSpec>>> = {
  crown: { ...NEUTRAL_UNITS, ...CROWN_UNITS },
  horn: { ...NEUTRAL_UNITS, ...HORN_UNITS },
};

export function unitSpec(f: Faction, k: UnitKey): UnitSpriteSpec | null {
  return SPECS[f]?.[k] ?? null;
}

export const MOVE_FRAMES: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 2 },
  { action: 'attack', n: 2 },
  { action: 'die', n: 2 },
];

/** Stand-in art for anything not painted yet. */
export function fallbackSpec(k: UnitKey): UnitSpriteSpec {
  const sea = ['tanker', 'destroyer', 'transport', 'battleship', 'submarine'].includes(k);
  const air = k === 'air' || k === 'scout';
  if (sea)
    return {
      w: 72,
      h: 64,
      ax: 36,
      ay: 40,
      frames: MOVE_FRAMES,
      build: (s, pose) => {
        const f = new Frame(s, pose.yaw);
        const sink = pose.action === 'die' ? pose.t * 10 : 0;
        f.ell([0, 3 - sink, 0], [7, 4, 20], m(P.wood, { bias: 1 }));
        f.box([0, 6 - sink, 0], [6, 1, 17], m(P.wood, { bias: 2 }));
        f.cyl([0, 6 - sink, 2], [0, 30 - sink, 2], 0.8, m(P.wood));
        f.box([0, 20 - sink, 2], [9, 8, 0.6], TEAM);
      },
    };
  if (air)
    return {
      w: 64,
      h: 56,
      ax: 32,
      ay: 40,
      frames: MOVE_FRAMES,
      build: (s, pose) => {
        const f = new Frame(s, pose.yaw);
        const flap = pose.action === 'walk' ? (pose.t < 0.5 ? 0.5 : -0.3) : 0.2;
        f.ell([0, 8, 0], [5, 4, 11], m(P.fur, { bias: 1 }));
        f.sphere([0, 11, 10], 3.5, m(P.bone, { bias: 1 }));
        f.ell([13, 9 + flap * 8, 0], [12, 1, 6], TEAM, rotZ(-flap));
        f.ell([-13, 9 + flap * 8, 0], [12, 1, 6], TEAM, rotZ(flap));
      },
    };
  if (k === 'critter')
    return {
      w: 28,
      h: 24,
      ax: 14,
      ay: 18,
      frames: MOVE_FRAMES,
      build: (s, pose) => {
        const f = new Frame(s, pose.yaw);
        f.ell([0, 5, 0], [4, 3.4, 5.5], m(P.furWhite, { tex: texSpeckle(0.25) }));
        f.ell([0, 6.5, 5.5], [1.8, 2, 2.2], m(P.fur, { bias: 2 }));
        for (const [x, z] of [[2, 3], [-2, 3], [2, -3], [-2, -3]]) f.cap([x, 2.5, z], [x, 0, z + (pose.action === 'walk' ? (pose.t < 0.5 ? 1 : -1) * Math.sign(x * z) : 0)], 0.7, 0.6, m(P.fur));
      },
    };
  return unitSpec('crown', 'melee')!;
}

/** Paint one frame. dir: 0..7 clockwise from south (facing the viewer). */
export function paintUnitFrame(spec: UnitSpriteSpec, dir: number, action: Action, t: number, carry?: Carry): Pix {
  const s = new Solid();
  spec.build(s, { action, t, yaw: (dir * Math.PI) / 4, carry });
  return paint(s, orthoView(spec.pitch ?? VIEW_PITCH), spec.w, spec.h, spec.ax, spec.ay).pix;
}

export { FRAMES, solve };
export type { V3 };
