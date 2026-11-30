/** Grimhorn Warbands units. */
import type { UnitKey } from '../../core/defs';
import type { UnitSpriteSpec } from '../unitArt';
import { texSpeckle } from '../Raster';
import { P, TEAM, add3, faceDots, m, type Outfit } from '../rig';
import { axe, human } from './common';
import { HORN_SHIPS } from './horn-ships';

const hornMelee: Outfit = {
  skin: P.skinGreen,
  torso: m(P.skinGreen),
  skirt: m(P.hide, { tex: texSpeckle(0.2) }),
  legs: m(P.skinGreen),
  boots: m(P.fur),
  sleeves: m(P.skinGreen),
  belt: m(P.leather, { bias: 1 }),
  head: (f, j, b) => {
    const S = b.size;
    // horned iron cap
    f.ell(add3(j.head, [0, 1.6 * S, -0.3]), [3.1 * S, 2.1 * S, 3.0 * S], m(P.iron, { gloss: 1, bias: 1 }));
    f.cap(add3(j.head, [2.4 * S, 2.2 * S, 0]), add3(j.head, [5.2 * S, 4.6 * S, 0.5]), 1.0, 0.25, m(P.bone, { bias: 1 }));
    f.cap(add3(j.head, [-2.4 * S, 2.2 * S, 0]), add3(j.head, [-5.2 * S, 4.6 * S, 0.5]), 1.0, 0.25, m(P.bone, { bias: 1 }));
    // heavy jaw
    f.ell(add3(j.head, [0, -1.6 * S, 0.9]), [2.6 * S, 1.6 * S, 2.2 * S], m(P.skinGreen));
    faceDots(f, j, b, P.red[5], { brow: P.skinGreen[1], tusks: P.bone[6] });
  },
  gear: (f, j, b) => {
    // spiked pauldron (left) + team war-paint sash
    f.ell(add3(j.shoulderL, [0.4, 0.8, 0]), [2.3 * b.size, 1.8, 2.4], m(P.iron, { gloss: 1, bias: 1 }));
    f.cap(add3(j.shoulderL, [1.2, 2.2, 0]), add3(j.shoulderL, [2.2, 4.2, -0.4]), 0.7, 0.1, m(P.bone, { bias: 1 }));
    f.cap(add3(j.shoulderL, [1, 1.2, 1.6]), add3(j.hip, [-3.2, 0.6, 1.8]), 0.9, 0.9, TEAM);
    axe(f, j, 1.15);
  },
};

// ---------------------------------------------------------------------------


export const HORN_UNITS: Partial<Record<UnitKey, UnitSpriteSpec>> = {
  ...HORN_SHIPS,
  melee: human({ size: 1.08, bulk: 1.25, style: 'swing', hunch: 0.5, legs: 0.85 }, hornMelee),
};
