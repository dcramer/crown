/**
 * The game's lazy chunks (the codex, About, the replays, the tips, the lore) and what happens when one
 * won't load. Every deploy renames them, and the site serves only the latest names, so a page loaded
 * before a deploy that first asks for one afterwards gets a 404. The first screen therefore warms them
 * all in idle time (a module loaded once is kept), and a load that fails anyway says Crown was updated:
 * out of a battle with a Refresh button; in a battle it never reloads unasked, says what can't open
 * until the battle is over, and offers the refresh once it is left (main.ts calls `offerRefresh`).
 */
import { shell } from '../shell';

export const chunks = {
  codex: () => import('./codex'),
  about: () => import('./about'),
  archive: () => import('../replay/archive'),
  games: () => import('./openGames'),
  viewer: () => import('../replay/viewer'),
  tips: () => import('./Tips'),
  lore: () => import('./lore'),
};

/** A chunk failed: this page is older than the site. */
let stale = false;
let note: HTMLElement | null = null;

let warmed = false;
/** Fetch every chunk once, when the browser is idle, so a later deploy can't strand them. */
export function warmChunks() {
  if (warmed) return;
  warmed = true;
  const go = () => Object.values(chunks).forEach((load) => load().catch(noteStale));
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 4000 });
  else setTimeout(go, 1500);
}

/** Remember quietly that the page is stale (a warm-up that failed): the refresh is offered out of a battle. */
export function noteStale(e: unknown) {
  console.warn('a chunk would not load: Crown was updated', e);
  stale = true;
  offerRefresh();
}

/** `what` (the codex, About…) was asked for and won't load. */
export function chunkFailed(what: string) {
  return (e: unknown) => {
    noteStale(e);
    if (shell.inBattle()) show(`${what} can't open until this battle is over: Crown has been updated since this page loaded. You'll be offered a refresh when you leave the battle.`, false);
  };
}

/** Out of a battle, once the page is known to be stale: a small note with a Refresh button. */
export function offerRefresh() {
  if (stale && !shell.inBattle()) show('Crown has been updated since this page loaded.', true);
}

function show(text: string, refresh: boolean) {
  note?.remove();
  note = document.createElement('div');
  note.className = 'stale-note';
  note.setAttribute('role', 'status');
  note.innerHTML = `<p></p>${refresh ? '<button class="primary refresh">Refresh</button>' : ''}<button class="close" aria-label="Dismiss">×</button>`;
  note.querySelector('p')!.textContent = text;
  note.querySelector<HTMLButtonElement>('.refresh')?.addEventListener('click', () => location.reload());
  const el = note;
  el.querySelector<HTMLButtonElement>('.close')!.onclick = () => {
    el.remove();
    if (note === el) note = null;
  };
  document.body.appendChild(el);
}

// a failed preload of a chunk's own dependencies (Vite's event): the same story
addEventListener('vite:preloadError', (e) => noteStale((e as Event & { payload?: unknown }).payload));
