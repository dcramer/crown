/**
 * The Night Elms' units in production art (ART-BIBLE §3), by key. mwUnits.ts asks here first for the `wild` table and
 * falls back to its own drawing for anything not listed.
 */
import type { UnitKey } from '../../core/defs';
import type { MWFrames } from '../mwUnits';
import { rigFrames, type Painter } from './rig';
import { hauntress, priestess } from './riders';
import { clause, sentinel, talion } from './folk';
import { bear, gaunt, hippogriff } from './beasts';

const PAINTERS: Partial<Record<UnitKey, Painter>> = {
  cavalry: hauntress,
  melee: clause,
  ranged: sentinel,
  caster: talion,
  priestess,
  bear,
  air: hippogriff,
  siege: gaunt,
};

const cache = new Map<string, MWFrames>();

/** A Night Elm unit's frames before the shared outline pass, or null when it has no production art yet. */
export function elmsUnitFrames(k: UnitKey, team: number): MWFrames | null {
  const p = PAINTERS[k];
  if (!p) return null;
  const key = k + team;
  let m = cache.get(key);
  if (!m) cache.set(key, (m = rigFrames(p, team)));
  return m;
}
