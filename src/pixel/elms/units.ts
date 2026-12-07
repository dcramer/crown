/**
 * The Night Elms' units in production art (ART-BIBLE §3), by key. mwUnits.ts asks here first for the `wild` table and
 * falls back to its own drawing for anything not listed.
 */
import type { UnitKey } from '../../core/defs';
import type { MWFrames } from '../mwUnits';
import { rigFrames, type Painter } from './rig';
import { hauntress, priestess } from './riders';
import { warden } from './folk';
import { clauseDruid, sentinelFoot, talionDruid } from './foot';
import { bear, gaunt, hippogriff, owl } from './beasts';
import { walker } from './walkers';
import { litHats } from '../companiesUnits';
import { MARK, UNLIFTED } from './kit';

const PAINTERS: Partial<Record<UnitKey, Painter>> = {
  cavalry: hauntress,
  melee: clauseDruid,
  ranged: sentinelFoot,
  caster: talionDruid,
  priestess,
  warden,
  bear,
  air: hippogriff,
  scout: owl,
  siege: gaunt,
};

/**
 * Who is on foot: a lit top edge (crest, shoulders, weapon) so a crowd of them reads by shape, not only by cloak. Half
 * the usual lift: at full strength their crests and staves went near-white and stood pasted on the night.
 */
const FOOT = new Set<string>(['melee', 'ranged', 'caster', 'warden']);

const cache = new Map<string, MWFrames>();

/**
 * A Night Elm unit's frames before the shared outline pass, or null when it has no production art yet. `variant` is
 * what an uprooted ancient was (its building's key): each walks as its own tree.
 */
export function elmsUnitFrames(k: UnitKey, team: number, variant = ''): MWFrames | null {
  const p = k === 'ancient' ? walker(variant) : PAINTERS[k];
  if (!p) return null;
  const key = k + team + variant;
  let m = cache.get(key);
  if (!m) cache.set(key, (m = FOOT.has(k) ? litHats(rigFrames(p, team), 0.18, k === 'caster' ? UNLIFTED : MARK) : rigFrames(p, team)));
  return m;
}
