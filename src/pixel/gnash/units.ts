/**
 * The Brotherhood of the Gnash's units in production art (ART-BIBLE §2), by key. mwUnits.ts asks here first for the
 * `horn` table and falls back to its own drawing for anything not listed. Flyers come back marked, for the sky's
 * lighting rather than the ground's.
 */
import type { UnitKey } from '../../core/defs';
import type { MWFrames } from '../mwUnits';
import type { Painter } from '../elms/rig';
import { rigFrames } from '../elms/rig';
import { bladderFrames, porcaFrames } from './air';
import { hogtillery, hogvester, hogvesterEmpty, hogvesterPart, mammoth, tuskRider } from './beasts';
import { flameTankard } from './tankard';
import { yak } from './yak';
import { litHats } from '../companiesUnits';
import { BRONZE, SOOT } from './kit';
import { CONSCRIPT_F, DEAD_F, DRUDGE_F, HAND_F, ROCKET_F, RUK_F, SABO_F, SPOTTER_F, folk } from './folk';

const PAINTERS: Partial<Record<UnitKey, Painter>> = {
  worker: folk(DRUDGE_F),
  melee: folk(CONSCRIPT_F),
  ranged: folk(ROCKET_F),
  caster: folk(HAND_F),
  sapper: folk(SABO_F),
  oldtusk: folk(RUK_F),
  borrowed: folk(DEAD_F),
  cavalry: tuskRider,
  siege: hogtillery,
  tusker: mammoth,
  hogvester,
  tankard: flameTankard,
  camp: yak,
};
/** Looks within a key (render/Looks.ts `unitVariant`): the Rocket Spotter, and the Hogvester's sledge empty and part full. */
const VARIANTS: Record<string, Painter> = { spotter: folk(SPOTTER_F), sledge0: hogvesterEmpty, sledge1: hogvesterPart };
/** Flyers, drawn in the flyers' layout rather than on the rig. */
const FLYERS: Partial<Record<UnitKey, (team: number) => MWFrames>> = { air: porcaFrames, scout: bladderFrames };

/** Who is on foot (a bust cuts their head-on frame); the rest show their map sprite in the portrait. */
export const GNASH_FOOT: ReadonlySet<UnitKey> = new Set<UnitKey>(['worker', 'melee', 'ranged', 'caster', 'sapper', 'oldtusk', 'borrowed']);
export const hasGnashArt = (k: UnitKey) => !!(PAINTERS[k] || FLYERS[k]);

const cache = new Map<string, MWFrames>();
const UNLIT = new Set([...BRONZE, SOOT[0]]);

/** A Gnash unit's frames before the shared outline pass, or null when it has no production art yet. */
export function gnashUnitFrames(k: UnitKey, team: number, variant = ''): { m: MWFrames; flyer: boolean } | null {
  const p = VARIANTS[variant] ?? PAINTERS[k],
    fly = FLYERS[k];
  if (!p && !fly) return null;
  const key = k + team + variant;
  let m = cache.get(key);
  // (those on foot get a lit top edge: cap, hood and shoulders, so a brown line keeps its shape on brown ground; not
  // the dark helm and its crest, where the lift drew a pale line over the head: the head rule)
  if (!m) cache.set(key, (m = fly ? fly(team) : GNASH_FOOT.has(k) ? litHats(rigFrames(p!, team), undefined, UNLIT) : rigFrames(p!, team)));
  return { m, flyer: !!fly };
}
