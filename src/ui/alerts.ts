/**
 * The alert log (SC2's): where this side was attacked and where its work finished, newest last. Space
 * (the `alert` key) looks at the latest, and again within a few seconds at the one before; the strip
 * over the minimap shows the last few as buttons, a click to look. Attacks come from `g.alerts` (the
 * sim's, folded here one spot per fight); finished work comes from the herald, which knows where.
 * All of it is this player's view: nothing here reaches the sim.
 */
import type { Game } from '../core/Game';
import { glyph } from './icons';
import { bound, keyLabel, keyWord } from './keybinds';

export type AlertKind = 'attack' | 'done';
export interface Alert {
  kind: AlertKind;
  x: number;
  z: number;
  /** Game time it came in. */
  t: number;
  text: string;
}

/** How many the log keeps, how long one lives (game seconds), and how far apart two fights are (world units). */
const KEEP = 6;
const LIFE = 120;
const SAME_FIGHT = 16;

export class Alerts {
  readonly list: Alert[] = [];
  readonly el = document.createElement('div');
  private seen = new WeakSet<object>();
  private jump = { i: 0, at: 0 };
  private key = '';

  constructor(private game: Game) {
    this.el.className = 'alert-log';
    this.el.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button');
      const a = b && this.list[Number(b.dataset.i)];
      if (!a) return;
      game.sound.play('click');
      this.look(a);
    });
  }

  /** Finished work at (x, z): a research, an upgrade, a building. */
  add(kind: AlertKind, x: number, z: number, text: string) {
    const g = this.game;
    // one entry a fight: a fresh blow near an old one moves it to the front
    if (kind === 'attack') {
      const i = this.list.findIndex((a) => a.kind === 'attack' && Math.abs(a.x - x) + Math.abs(a.z - z) < SAME_FIGHT);
      if (i >= 0) this.list.splice(i, 1);
    }
    this.list.push({ kind, x, z, t: g.time, text });
    if (this.list.length > KEEP) this.list.shift();
  }

  /** The alert key: the latest, then (pressed again soon) the one before, and so on round. */
  jumpTo(): boolean {
    const n = this.list.length;
    if (!n) return false;
    const now = performance.now();
    this.jump.i = now - this.jump.at < 3000 ? (this.jump.i + 1) % n : 0;
    this.jump.at = now;
    this.look(this.list[n - 1 - this.jump.i]);
    return true;
  }

  private look(a: Alert) {
    this.game.rig.lookAt(a.x, a.z + 6);
  }

  /** On the HUD's slow tick: fold in fresh attacks, drop the stale, and redraw the strip if it changed. */
  update() {
    const g = this.game;
    for (const a of g.alerts) {
      if (this.seen.has(a)) continue;
      this.seen.add(a);
      this.add('attack', a.x, a.z, 'Under attack');
    }
    while (this.list.length && g.time - this.list[0].t > LIFE) this.list.shift();
    if (g.opts.spectate) return;
    // a minute in, an alert fades back (SC2 keeps the strip but dims the old)
    let key = '';
    for (const a of this.list) key += `${a.kind}${a.t}${g.time - a.t > 30 ? 'o' : ''},`;
    if (key === this.key) return;
    this.key = key;
    const k = keyWord(keyLabel(bound('alert')));
    let html = '';
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      const ago = Math.round(g.time - a.t);
      html += `<button class="al ${a.kind}${ago > 30 ? ' old' : ''}" data-i="${i}" title="${a.text}: look (${k})"><img src="${glyph(a.kind === 'attack' ? 'attack' : 'skill')}" alt=""/></button>`;
    }
    this.el.innerHTML = html;
  }
}
