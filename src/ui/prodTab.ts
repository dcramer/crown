/**
 * SC2's production tab, docked under the top bar: what every building is making, the research under way
 * and the army by kind. It stays up whatever is selected; its head folds it away (a setting, so it stays
 * folded). A click on a job selects its building, a right-click cancels that building's last order; a
 * click on a kind selects every one of it.
 *
 * Also the queues of several buildings selected at once, one row each, so any order can be cancelled.
 */
import type { Game } from '../core/Game';
import { BUILDING_NAMES, RESEARCH_NAMES, tableOf, unitName, type BuildingKey, type ResearchKey, type Side, type UnitKey } from '../core/defs';
import { setSetting, settings } from '../core/settings';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import type { Unit } from '../entities/Unit';
import { uiScale } from './dialogs';
import { bound, keyLabel } from './keybinds';
import { cmdIcon, jobIcon } from './icons';
import type { Input } from './Input';

type Job = Building['queue'][number];
// a row's tiles before the rest are counted
const ROW = 12;
// how far right the notices (top left) reach, unzoomed: a tip docked left of the top bar stays clear of them
const NOTICES = 480;

/** What a job is called, in its people's words. */
function jobName(g: Game, b: Building, q: Job) {
  const f = tableOf(b.faction);
  return q.kind === 'unit' ? unitName(f, q.key as UnitKey, g.players[b.team as number]?.researched) : q.kind === 'upgrade' ? BUILDING_NAMES[f][q.key as BuildingKey] : RESEARCH_NAMES[f][q.key as ResearchKey];
}

export class ProdTab {
  readonly el = document.createElement('div');
  private key = '';
  private drop = 0;

  constructor(
    private g: Game,
    private input: Input,
  ) {
    this.el.className = 'prod-tab';
    this.el.onclick = (ev) => this.click(ev, false);
    this.el.oncontextmenu = (ev) => this.click(ev, true);
  }

  /** On the HUD's slow tick: the DOM is rewritten only when what it shows changes. */
  update() {
    const g = this.g;
    const p = g.players[g.localTeam];
    if (g.opts.spectate || !p) return this.show('');
    this.clearTip();
    const making: string[] = [],
      research: string[] = [];
    let jobs = 0;
    let k = settings.prodTab ? 'o' : 'c';
    for (const b of p.buildings) {
      if (b.dead) continue;
      const q = b.queue[0];
      if (b.built && !q) continue;
      const prog = q ? q.progress : b.progress;
      k += `${b.id}${q?.key ?? 's'}${b.queue.length}${Math.floor(prog * 20)},`;
      jobs++;
      if (!settings.prodTab) continue;
      const name = q ? jobName(g, b, q) : `${b.name} (building)`;
      const more = b.queue.length > 1 ? `<b>+${b.queue.length - 1}</b>` : '';
      const tile = `<div class="pt-t" data-b="${b.id}" title="${name}${b.queue.length > 1 ? `, ${b.queue.length - 1} more after` : ''} · click: select · right-click: cancel the last"><img src="${q ? jobIcon(q, b.faction, b.team as Side, 'lg') : cmdIcon('building', b.key, b.faction, b.team as Side)}"/>${more}<div class="bar prog-bar"><i style="width:${prog * 100}%"></i></div></div>`;
      (q?.kind === 'research' ? research : making).push(tile);
    }
    const kinds = new Map<string, { u: Unit; n: number }>();
    for (const u of p.units) {
      if (u.dead || u.hidden || u.isWorker) continue;
      const id = `${u.faction}:${u.key}`;
      const e = kinds.get(id);
      if (e) e.n++;
      else kinds.set(id, { u, n: 1 });
    }
    const army = [...kinds.entries()].sort((a, b) => b[1].n - a[1].n);
    k += army.map(([id, { n }]) => id + n).join(',');
    if (k === this.key) return;
    this.key = k;
    if (!jobs && !army.length) return this.show('');
    const head = `<button class="pt-head" title="${settings.prodTab ? 'Fold the production tab away' : 'Show what is being made'} (${keyLabel(bound('prodTab'))})">Production${jobs ? ` <b>${jobs}</b>` : ''}<span>${settings.prodTab ? '▴' : '▾'}</span></button>`;
    if (!settings.prodTab) return this.show(head, true);
    const row = (label: string, tiles: string[]) => (tiles.length ? `<div class="pt-row"><i>${label}</i><div class="pt-tiles">${tiles.slice(0, ROW).join('')}${tiles.length > ROW ? `<span class="pt-more">+${tiles.length - ROW}</span>` : ''}</div></div>` : '');
    const armyTiles = army.map(([id, { u, n }]) => `<div class="pt-t" data-k="${id}" title="${n} ${u.name} · click: select them all"><img src="${cmdIcon('unit', u.key, u.faction, u.team as Side)}"/><b>${n}</b></div>`);
    this.show(head + row('Making', making) + row('Research', research) + row('Army', armyTiles), false);
  }

  /** Fold or open the tab (its head, or the key). */
  toggle() {
    setSetting('prodTab', !settings.prodTab);
    this.g.sound.play('click');
    this.update();
  }

  /**
   * A docked tip (Tips.ts) and this tab share the top right. Where the screen has room the tip docks left of the
   * top bar, clear of the tab and of the notices; on a narrower screen it stays under the bar and the tab steps
   * down below it (the tip had stacked over the tab and pushed it halfway down the screen).
   */
  private clearTip() {
    const card = document.querySelector<HTMLElement>('.shell-modal.tut-dock');
    const tip = card?.querySelector<HTMLElement>('.panel');
    const bar = this.el.parentElement;
    if (!card || !tip?.offsetParent || !bar) return this.setDrop(0);
    const s = uiScale();
    const b = bar.getBoundingClientRect();
    const beside = !this.el.closest('.hud.compact') && b.left - tip.getBoundingClientRect().width - 24 * s >= NOTICES * s;
    const right = beside ? `${Math.round((window.innerWidth - b.left + 12 * s) / s)}px` : '';
    if (card.style.right !== right) {
      card.style.right = right;
      card.style.top = beside ? '8px' : '';
    }
    this.setDrop(beside ? 0 : Math.max(0, Math.round((tip.getBoundingClientRect().bottom - b.bottom) / s)));
  }

  private setDrop(drop: number) {
    if (drop === this.drop) return;
    this.drop = drop;
    this.el.style.marginTop = drop ? `${drop + 4}px` : '';
  }

  private show(html: string, folded = false) {
    if (!html) this.key = '';
    this.el.style.display = html ? '' : 'none';
    this.el.classList.toggle('folded', folded);
    this.el.innerHTML = html;
  }

  private click(ev: MouseEvent, right: boolean) {
    const t = ev.target as HTMLElement;
    const g = this.g;
    if (right) ev.preventDefault();
    if (t.closest('.pt-head')) {
      if (!right) this.toggle();
      return;
    }
    const tile = t.closest<HTMLElement>('.pt-t');
    if (!tile) return;
    const me = g.players[g.localTeam];
    if (tile.dataset.b) {
      const b = me.buildings.find((x) => x.id === Number(tile.dataset.b));
      if (!b || b.dead) return;
      if (right) {
        if (b.queue.length) g.issue({ k: 'unqueue', b: b.id, i: b.queue.length - 1 });
        return;
      }
      g.sound.play('click');
      this.input.setSelection([b]);
    } else if (tile.dataset.k && !right) {
      const us = me.units.filter((u) => !u.dead && !u.hidden && `${u.faction}:${u.key}` === tile.dataset.k);
      g.sound.play('click');
      this.input.setSelection(us);
    }
  }
}

/** Several own buildings selected: one row each, the building then its whole queue (a click cancels that order). */
export function queueRows(g: Game, bs: Building[]) {
  return `<div class="q-rows">${bs
    .map((b) => {
      const t = b.team as Side;
      const items = b.queue
        .map((q, i) => `<span class="q-it${i ? '' : ' now'}" data-b="${b.id}" data-i="${i}" title="${jobName(g, b, q)} · click: cancel"><img src="${jobIcon(q, b.faction, t)}"/>${i ? '' : `<span class="bar prog-bar"><i style="width:${q.progress * 100}%"></i></span>`}</span>`)
        .join('');
      return `<div class="q-row"><span class="q-b" data-b="${b.id}" title="${b.name} · click: only this one"><img src="${cmdIcon('building', b.key, b.faction, t, 'sm')}"/></span>${items || '<small>Idle</small>'}</div>`;
    })
    .join('')}</div>`;
}

/** Whether a selection is shown as queue rows: own buildings only, a few, at least one making something. */
export function showsQueues(g: Game, sel: Entity[]): sel is Building[] {
  return sel.length > 1 && sel.length <= 8 && sel.every((e) => e instanceof Building && e.team === g.localTeam && e.built) && sel.some((e) => (e as Building).queue.length > 0);
}

/** The key for queue rows: rewritten when an order is added, finished or cancelled, or moves on a twentieth. */
export function queuesKey(bs: Building[]) {
  return 'q' + bs.map((b) => `${b.id}:${b.queue.map((q) => q.key).join('.')}:${Math.floor((b.queue[0]?.progress ?? 0) * 20)}`).join('|');
}
