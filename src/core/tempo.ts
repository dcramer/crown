/**
 * How fast a battle runs: game seconds per real second. Every rule, cost and timer is in game seconds, so the
 * tempo only decides how many fixed steps run each real second, never what a step does (docs/TEMPO.md).
 * Normal is 1.4, StarCraft II's "Faster" ladder default; online matches always run at Normal.
 */
export const TEMPO = 1.4;

/** The menu's speeds, slowest first; each is a multiple of Normal. */
export const SPEEDS = [
  { name: 'Slow', x: 0.5 },
  { name: 'Normal', x: 1 },
  { name: 'Fast', x: 1.5 },
  { name: 'Fastest', x: 2 },
] as const;

/** The menu speed nearest a game's `speed` (game seconds per real second). */
export const speedIndex = (speed: number) => {
  let best = 1;
  for (let i = 0; i < SPEEDS.length; i++) if (Math.abs(SPEEDS[i].x * TEMPO - speed) < Math.abs(SPEEDS[best].x * TEMPO - speed)) best = i;
  return best;
};
