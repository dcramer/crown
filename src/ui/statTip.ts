/**
 * The card's hover tooltips (WC3's): a stat slot, the name or the description line carries its meaning in
 * `data-tip`, and one board shows the one under the pointer, just above the console over it, kept on screen.
 * The command card's tooltip (`.status`) is a fixed board of its own; this one follows what it explains.
 */
import { uiScale } from './dialogs';

export function mountStatTip(root: HTMLElement, signal: AbortSignal) {
  const tip = document.createElement('div');
  tip.className = 'hud-tip';
  root.append(tip);
  let on: Element | null = null,
    html = '';
  const show = (el: Element | null) => {
    if (!el) {
      if (on) tip.classList.remove('show');
      on = null;
      return;
    }
    const t = el.getAttribute('data-tip') ?? '';
    if (el === on && t === html) return;
    on = el;
    html = t;
    tip.innerHTML = t;
    tip.classList.add('show');
    // its left edge over what it explains, inside the screen; the board is zoomed with the chrome, so its left
    // is in the chrome's pixels
    const s = uiScale(),
      r = el.getBoundingClientRect(),
      box = root.getBoundingClientRect(),
      w = tip.getBoundingClientRect().width;
    const x = Math.max(8, Math.min(r.left - box.left - 8, box.width - w - 8));
    tip.style.left = `${x / s}px`;
  };
  root.addEventListener('pointerover', (e) => show((e.target as Element).closest?.('[data-tip]') ?? null), { signal });
  root.addEventListener('pointerleave', () => show(null), { signal });
  // the card redraws under a still pointer (health ticking, a kind changing): the slot under it now, or none
  return { refresh: () => show(root.querySelector('[data-tip]:hover')) };
}
