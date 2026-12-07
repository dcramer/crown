/**
 * Which look a Company of Zeroes unit wears (pixel/companiesUnits.ts), from the plain state of itself and its squad:
 * which man of the squad he is (`m0`…), the same man prone while a Ribald Gun has him pinned (`p`), or the gun his
 * team crews, carried by the squad's first man (`gun`; the Powder Cart's `gun1` once it has stood long enough to
 * unlimber). A man just let up from a pin rises through a crouch (`k`) for half a second; one standing in cover
 * crouches (`c`). View only: the sim never
 * reads it, and the memo of when each man was last seen pinned is the view's own.
 */
import type { Unit } from '../entities/Unit';
import { COIN_MEN } from '../pixel/companiesUnits';

const RISE = 0.5;
/** Seconds standing before a man in cover crouches. */
const STILL = 0.3;
const downAt = new WeakMap<Unit, number>();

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
  if (u.key === 'cavalry') return man;
  if (co.pinned(u)) {
    downAt.set(u, u.game.time);
    return man + 'p';
  }
  const t = downAt.get(u);
  if (t !== undefined && u.game.time - t < RISE) return man + 'k';
  // in cover (a Shearman's lee, a wall, trees) and standing, the line and the handgunners crouch (`c`)
  return (u.key === 'melee' || u.key === 'worker') && co.inCover(u) && u.game.time - u.stillAt > STILL ? man + 'c' : man;
}
