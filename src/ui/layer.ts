/**
 * The dialog stack. Every modal (settings, confirmations, the codex, About, the field manual, the
 * game menu, the end screen, the lobby) is pushed here, and the stack owns the keyboard while it is
 * open: Esc backs out of the top layer only, the top layer may claim other keys, and every other key
 * stops here, so nothing leaks into the game behind (camera keys, group recall, hotkeys, Tab for the
 * war table). Typing in a field inside the top layer still works.
 *
 * Opening focuses the layer's first button; closing puts focus back where it was. While any layer
 * that `pauses` is open, the pause hook (set by the running game) is on.
 */
export interface Layer {
  el: HTMLElement;
  /** Esc, or a click on the dimmed backdrop: close, or whatever "back" means here. */
  back: () => void;
  /** Stop a local game while this is open. */
  pauses?: boolean;
  /** Keys the layer handles itself (arrows in the codex). Return true when used. */
  key?: (e: KeyboardEvent) => boolean | void;
  /** What a screen change does with it (clearLayers), when that isn't `back`: the lobby's back leaves the room. */
  dismiss?: () => void;
  /** What to focus on open, when not the first button (a confirmation focuses Cancel). */
  initial?: HTMLElement | null;
}

interface Open extends Layer {
  focus: Element | null;
}

const stack: Open[] = [];
let pauseHook: ((on: boolean) => void) | null = null;
let paused = false;

/** Whether a dialog is up: the game's own key handlers stand down while one is. */
export const layersOpen = () => stack.length > 0;

/** Set by the running game: called with true while a pausing layer is open. */
export function setPauseHook(fn: ((on: boolean) => void) | null) {
  if (pauseHook && paused) pauseHook(false);
  pauseHook = fn;
  paused = false;
  syncPause();
}

function syncPause() {
  const want = stack.some((l) => l.pauses);
  if (want === paused) return;
  paused = want;
  pauseHook?.(want);
}

const isField = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;

// one listener for the page's life, in the capture phase so it runs before any game's
window.addEventListener(
  'keydown',
  (e) => {
    const top = stack[stack.length - 1];
    if (!top) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      top.back();
      return;
    }
    if (top.key?.(e)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    // a field inside the dialog gets its keys (Enter to join, typing); nothing else does
    if (isField(e.target) && top.el.contains(e.target as Node)) return;
    e.stopPropagation();
  },
  true,
);

/** Open a layer on top of the stack. Returns its close, which is safe to call twice. */
export function pushLayer(layer: Layer): () => void {
  const open: Open = { ...layer, focus: document.activeElement };
  stack.push(open);
  syncPause();
  // a click on the dimmed backdrop itself (not the panel) is "back"
  const backdrop = (e: PointerEvent) => e.target === layer.el && stack[stack.length - 1] === open && layer.back();
  layer.el.addEventListener('pointerdown', backdrop);
  const first = layer.initial ?? layer.el.querySelector<HTMLElement>('button:not([disabled]), input, [tabindex]');
  first?.focus({ preventScroll: true });
  return () => {
    const i = stack.indexOf(open);
    if (i < 0) return;
    stack.splice(i, 1);
    layer.el.removeEventListener('pointerdown', backdrop);
    syncPause();
    if (open.focus instanceof HTMLElement && open.focus.isConnected) open.focus.focus({ preventScroll: true });
    else (document.activeElement as HTMLElement | null)?.blur?.();
  };
}

/** The top layer's back, as Esc would (the browser's Back button). */
export function backLayer() {
  stack[stack.length - 1]?.back();
}

/** Close every layer, top first (a screen change). A layer that stays open after its dismiss is removed anyway. */
export function clearLayers() {
  for (const l of [...stack].reverse()) if (stack.includes(l)) (l.dismiss ?? l.back)();
  for (const l of stack.splice(0)) l.el.remove();
  syncPause();
}
