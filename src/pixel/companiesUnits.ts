/**
 * The Free Companies' figures, on the paper-doll kit (doll.ts, dollUnits.ts).
 * First pass: stand-ins from the Lionguard's kit until the company's own dolls are drawn.
 */
import type { UnitKey } from '../core/defs';
import { FOOTMAN, SERF, LONGBOWMAN, MAGUS, SAPPER, KNIGHT, type FigureSpec } from './dollUnits';

export const COIN_DOLLS: Partial<Record<UnitKey, FigureSpec>> = {
  worker: SERF,
  melee: FOOTMAN,
  ranged: LONGBOWMAN,
  caster: MAGUS,
  sapper: SAPPER,
  cavalry: KNIGHT,
  lairbreaker: FOOTMAN,
  captain: KNIGHT,
};
