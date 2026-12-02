/**
 * The tray over the console's bar, by the minimap: the idle-worker button (WC3's, always in reach,
 * not only on an empty card) and a tab per control group (SC2's), each with its count. A click is the
 * same as the key: the next idle worker, or the group (twice to look at it). It shows nothing until
 * there is an idle worker or a group, and is rebuilt only when what it shows changes.
 */
import type { Game } from '../core/Game';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Input } from './Input';
import { cmdIcon } from './icons';
import { bound, keyLabel, keyWord } from './keybinds';

export class Tray {
  readonly el = document.createElement('div');
  private key = '';

  constructor(
    private game: Game,
    private input: Input,
  ) {
    this.el.className = 'tray';
    this.el.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!b) return;
      game.sound.play('click');
      if (b.dataset.g) input.recallGroup(Number(b.dataset.g), false);
      else input.selectIdleWorker(e.ctrlKey);
    });
  }

  /** On the HUD's slow tick. */
  update() {
    const g = this.game;
    if (g.opts.spectate) return;
    const idle = this.input.idleWorkers().length;
    const groups: [number, (Unit | Building)[]][] = [];
    for (const [n, list] of g.groups) {
      const live = list.filter((e): e is Unit | Building => (e instanceof Unit || e instanceof Building) && !e.dead && !(e instanceof Unit && e.hidden));
      if (live.length) groups.push([n, live]);
    }
    groups.sort((a, b) => a[0] - b[0]);
    const key = `${idle}|${groups.map(([n, l]) => `${n}:${l.length}:${l[0].key}`).join(',')}`;
    if (key === this.key) return;
    this.key = key;
    const team = g.localTeam;
    const icon = (e: Unit | Building) => cmdIcon(e instanceof Building ? 'building' : 'unit', e.key, e.faction, team, 'sm');
    const worker = g.players[team].units.find((u) => u.isWorker);
    this.el.innerHTML =
      (idle && worker ? `<button class="tray-idle" title="Idle workers: the next one (${keyWord(keyLabel(bound('idle')))}), Ctrl-click for all"><img src="${icon(worker)}" alt=""/><b>${idle}</b></button>` : '') +
      groups.map(([n, l]) => `<button class="tray-group" data-g="${n}" title="Group ${n}: select (${n}), twice to look"><kbd>${n}</kbd><img src="${icon(mostOf(l))}" alt=""/><b>${l.length}</b></button>`).join('');
  }
}

/** The kind a group holds most of, for its tab's face. */
function mostOf(list: (Unit | Building)[]): Unit | Building {
  const n = new Map<string, number>();
  let best = list[0],
    top = 0;
  for (const e of list) {
    const c = (n.get(e.key) ?? 0) + 1;
    n.set(e.key, c);
    if (c > top) [top, best] = [c, e];
  }
  return best;
}
