/** Shared unit-painting helpers: the humanoid sprite wrapper and common props. */
import { Solid, rotX, rotZ } from '../Raster';
import { Frame, P, along, add3, humanoid, m, type Build, type Joints, type Outfit } from '../rig';
import type { UnitSpriteSpec } from '../unitArt';

export function halberd(f: Frame, j: Joints) {
  const d = j.aimR;
  const butt = along(j.handR, d, -7);
  const tip = along(j.handR, d, 13);
  f.cap(butt, tip, 0.55, 0.55, m(P.wood, { bias: 1 }));
  // axe blade + spike
  const bladeC = along(j.handR, d, 10.5);
  f.box(add3(bladeC, [-1.8, 0, 0]), [1.6, 1.9, 0.35], m(P.steel, { gloss: 1, bias: 1 }), rotZ(Math.atan2(d[1], d[0]) - Math.PI / 2));
  f.cap(tip, along(j.handR, d, 15.5), 0.6, 0.05, m(P.steel, { gloss: 1, bias: 1 }));
}

export function axe(f: Frame, j: Joints, big = 1) {
  const d = j.aimR;
  f.cap(along(j.handR, d, -2), along(j.handR, d, 8 * big), 0.6, 0.6, m(P.wood, { bias: 1 }));
  const c = along(j.handR, d, 7 * big);
  f.ell(add3(c, [-1.6 * big, 0, 0]), [2.2 * big, 2.6 * big, 0.5], m(P.iron, { gloss: 1.2, bias: 2 }));
}

// ---------------------------------------------------------------------------
// outfits


/** A standard 44×44 infantry sprite: walks, attacks, topples over when slain. */
export const human = (b: Build, o: Outfit): UnitSpriteSpec => ({
  w: 44,
  h: 44,
  ax: 22,
  ay: 36,
  build: (s, pose) => {
    const f = new Frame(s, pose.yaw);
    if (pose.action === 'die') {
      // topple backwards, then lie flat
      const k = Math.min(1, pose.t * 1.6);
      const ff = new Frame(s, pose.yaw, [0, 0, 0], rotX(-k * 1.45));
      humanoid(ff, b, o, { ...pose, action: 'idle', t: 0 });
      return;
    }
    humanoid(f, b, o, pose);
  },
});


export type { Solid };
