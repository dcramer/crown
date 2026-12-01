/**
 * Where the game's own buttons send the player: back to the title, or the same battle again.
 * main.ts fills these in with its screen switch, so leaving a battle tears it down and builds the
 * title in the same page instead of reloading it. The defaults (page loads) only run if a screen is
 * used outside main.ts.
 */
export const shell = {
  toTitle: () => {
    location.href = location.pathname;
  },
  again: () => location.reload(),
  /** Watch the kept replay `id` (src/replay/), from `frame`. */
  watch: (id: number, frame = 0) => {
    location.href = `${location.pathname}?replay=${id}${frame ? `&at=${frame}` : ''}`;
  },
};
