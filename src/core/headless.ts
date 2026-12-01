/**
 * Stand-ins for a headless `Game` (`GameOptions.headless`): the balance sim, the determinism check and
 * anything else that steps the sim without showing it. Every effect and terrain-paint call becomes a
 * no-op, so a step does only the rules. These objects only ever *show* the sim: none of their methods
 * returns a value the rules read, and none writes game state, so headless must give the same
 * `stateHash()` sequence as a drawn game. Calling a method is fine; reading a field from one is a bug.
 */
const noop = () => {};

export function nullPresenter<T extends object>(): T {
  return new Proxy({} as T, { get: () => noop, set: () => true });
}
