/** Kingdom of Valmire units. */
import type { UnitKey } from '../../core/defs';
import type { UnitSpriteSpec } from '../unitArt';
import { texMail } from '../Raster';
import { P, TEAM, add3, faceDots, m, type Outfit } from '../rig';
import { halberd, human } from './common';

const crownMelee: Outfit = {
  skin: P.skin,
  torso: TEAM,
  skirt: m(P.steel, { tex: texMail(), bias: 0 }),
  legs: m(P.steel, { tex: texMail() }),
  boots: m(P.leather),
  sleeves: m(P.steel, { tex: texMail() }),
  belt: m(P.leather, { bias: 1 }),
  head: (f, j, b) => {
    const S = b.size;
    // kettle helm with a wide brim
    f.ell(add3(j.head, [0, 1.2 * S, 0]), [3.3 * S, 2.6 * S, 3.2 * S], m(P.steel, { gloss: 1.2, bias: 1 }));
    f.torus(add3(j.head, [0, 0.7 * S, 0]), 3.5 * S, 0.65, m(P.steel, { gloss: 1, bias: 1 }));
    faceDots(f, j, b, P.ink);
  },
  gear: (f, j, b) => {
    // shoulder plates
    f.ell(add3(j.shoulderL, [0, 0.6, 0]), [1.9 * b.size, 1.4, 2.1], m(P.steel, { gloss: 1, bias: 1 }));
    f.ell(add3(j.shoulderR, [0, 0.6, 0]), [1.9 * b.size, 1.4, 2.1], m(P.steel, { gloss: 1, bias: 1 }));
    // gold cross on the tabard
    f.dot(add3(j.chest, [0, 0.8, 2.7]), P.gold[5]);
    f.dot(add3(j.chest, [0, -0.2, 2.75]), P.gold[5]);
    f.dot(add3(j.chest, [0.9, 0.3, 2.65]), P.gold[4]);
    f.dot(add3(j.chest, [-0.9, 0.3, 2.65]), P.gold[4]);
    halberd(f, j);
  },
};


export const CROWN_UNITS: Partial<Record<UnitKey, UnitSpriteSpec>> = {
  melee: human({ size: 1, bulk: 1, style: 'swing' }, crownMelee),
};
