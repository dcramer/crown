/**
 * Which look a Company of Zeroes unit wears (pixel/companiesUnits.ts), from the plain state of itself and its squad:
 * which man of the squad he is (`m0`…), the same man prone while a Ribald Gun has him pinned (`p`), or the gun his
 * team crews, carried by the squad's first man (`gun`; the Powder Cart's `gun1` once it has stood long enough to
 * unlimber). View only: the sim never reads it.
 */
import type { Unit } from '../entities/Unit';
import { COIN_MEN } from '../pixel/companiesUnits';

export function coinLook(u: Unit): string {
  const n = COIN_MEN[u.key];
  if (!n) return '';
  const co = u.game.companies.company;
  if (u.key === 'ribald' || u.key === 'siege') {
    const sq = co.squadOf(u);
    if (!sq || sq.men[0] === u) return u.key === 'ribald' ? 'gun' : u.game.time - u.stillAt >= (u.def.unlimber ?? 0) ? 'gun1' : 'gun0';
  }
  // (a mustered squad's men have consecutive ids: each a different man)
  const man = 'm' + (u.id % n);
  return u.key !== 'cavalry' && co.pinned(u) ? man + 'p' : man;
}
