/**
 * The simulation's random numbers. Everything that changes game state draws from here, never from
 * `Math.random()`, so a game is a pure function of (seed, commands) and two browsers in a lockstep
 * match stay in step (docs/MULTIPLAYER.md). `Game` seeds it on construction.
 *
 * Purely visual randomness (sparks, debris, voice lines, a farm's facing) keeps `Math.random()` and
 * `rand`/`pick` from util.ts. The split matters: visual code often runs only when the local player can
 * see something, and the two players see different things, so a visual draw from this stream would
 * put the two machines out of step.
 */
let s = 1;

/** Start the stream over. One game at a time owns it. */
export function seedSim(seed: number) {
  s = seed >>> 0 || 1;
}

/** mulberry32: a uniform draw in [0, 1). */
export function srand(): number {
  s = (s + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Uniform in [a, b). */
export const srange = (a: number, b: number) => a + srand() * (b - a);

/** One element, uniformly. */
export const spick = <T>(arr: readonly T[]): T => arr[(srand() * arr.length) | 0];

/** The stream's position, for state hashes. */
export const simRngState = () => s;
