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
  /** A battle is being played or watched live (not a replay): nothing may reload the page unasked. */
  inBattle: () => false,
  watch: (id: number, frame = 0) => {
    location.href = `${location.pathname}?replay=${id}${frame ? `&at=${frame}` : ''}`;
  },
};

/**
 * A dialog with its own URL hash (the title's codex and About, `#codex/units/crown/cavalry`): opening it
 * is a history entry, so the browser's Back closes it; one opened from a link takes the entry it came on.
 */
export const hashDialog = {
  open(hash: string) {
    if (location.hash) history.replaceState(history.state, '', hash);
    else history.pushState({ ...history.state, hash: true }, '', hash);
  },
  /** Point the open dialog's hash elsewhere (the codex's card), without another entry. */
  set: (hash: string) => history.replaceState(history.state, '', hash),
  /** Closed: drop the hash, by going Back over its entry when it has one. Nothing to do when Back closed it. */
  close(prefix: string) {
    if (!location.hash.startsWith(prefix)) return;
    if (history.state?.hash) history.back();
    else history.replaceState(history.state, '', location.pathname + location.search);
  },
};
