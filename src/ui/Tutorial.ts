/**
 * Onboarding: a short guided first game, and one-time tips during ordinary games.
 *
 * The tutorial is a normal game on the usual map against an enemy that never moves (its AI is
 * removed). A card at the right of the screen gives one instruction at a time, an arrow marks the
 * spot on the map, and the command button to press glows. Each step advances on game state, never
 * on a click, so a player who already knows a step sails through it. Skippable at any time; the
 * outcome is kept in localStorage so the main menu stops suggesting it.
 *
 * Tips are the same card, shown once each (across games) the first time something happens.
 */
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Input } from './Input';
import type { WarTable } from './WarTable';
import { isSeat, BUILDINGS, BUILDING_NAMES, UNITS, unitName, type BuildingKey, type Faction, NEUTRAL } from '../core/defs';
import { Building } from '../entities/Building';
import { N, TILE } from '../world/GameMap';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { shell } from '../shell';

export const TUTORIAL_KEY = 'crown.tutorial';
/** Small numbers in words, for the cards' prose; the numbers themselves come from defs. */
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const say = (n = 0) => WORDS[n] ?? String(n);
const FARM_SUPPLY = say(BUILDINGS.farm.food);
const VILLAGE_SUPPLY = say(BUILDINGS.village.food);
const TIPS_KEY = 'crown.tips';

/** 'done' or 'skipped' once the player has been through (or past) the tutorial. */
export function tutorialState(): string | null {
  try {
    return localStorage.getItem(TUTORIAL_KEY);
  } catch {
    return null;
  }
}
function store(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* private mode: the tutorial simply isn't remembered */
  }
}

// ---------------------------------------------------------------------------
// The marker: a bobbing arrow over a spot on the field, pinned to the screen edge when it's off view

class Marker {
  readonly el: HTMLDivElement;
  private v = new THREE.Vector3();
  constructor(private input: Input) {
    this.el = document.createElement('div');
    this.el.className = 'tut-arrow hidden';
    this.el.innerHTML = '<i></i>';
    document.body.appendChild(this.el);
  }
  /** Point at a world spot (or hide with null). `lift` raises the arrow over tall sprites. */
  show(at: { x: number; z: number } | null, lift = 0) {
    if (!at) {
      this.el.classList.add('hidden');
      return;
    }
    this.el.classList.remove('hidden');
    this.v.set(at.x, 0.3, at.z);
    const s = this.input.toScreen(this.v);
    const W = window.innerWidth,
      H = window.innerHeight;
    // keep clear of the top bar and the console at the bottom
    const x0 = 40,
      x1 = W - 40,
      y0 = 70,
      y1 = H - 260;
    const ty = s.y - lift;
    const inside = s.x >= x0 && s.x <= x1 && ty >= y0 && ty <= y1;
    let x = s.x,
      y = ty,
      rot = 0;
    if (!inside) {
      // ride the edge of the view, pointing out toward the spot
      const cx = W / 2,
        cy = (y0 + y1) / 2;
      const dx = s.x - cx,
        dy = ty - cy;
      const k = Math.min(Math.abs((dx > 0 ? x1 - cx : x0 - cx) / (dx || 1e-6)), Math.abs((dy > 0 ? y1 - cy : y0 - cy) / (dy || 1e-6)));
      x = cx + dx * k;
      y = cy + dy * k;
      // the arrow art points down (+y); turn it toward the target
      rot = (Math.atan2(dy, dx) * 180) / Math.PI - 90;
    }
    this.el.classList.toggle('edge', !inside);
    this.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${rot.toFixed(1)}deg)`;
  }
  dispose() {
    this.el.remove();
  }
}

/**
 * Lights the command buttons with the given titles. The HUD's nine card buttons are fixed elements
 * that it relabels (data-cmd, see HUD.renderCard), so they're looked up once and only compared after.
 */
class Glow {
  private btns: HTMLElement[] = [];
  set(titles: readonly string[]) {
    if (!this.btns.length) this.btns = [...document.querySelectorAll<HTMLElement>('.hud .card .cmd')];
    for (const b of this.btns) {
      const on = !!b.dataset.cmd && titles.includes(b.dataset.cmd);
      // the HUD rewrites a button's class when it relabels it, so this is re-checked each frame
      if (b.classList.contains('tut-glow') !== on) b.classList.toggle('tut-glow', on);
    }
  }
}

/** Our own frame loop (`game.run` would start a second simulation loop). Returns a stop function. */
function everyFrame(fn: (dt: number) => void) {
  let last = performance.now();
  let id = 0;
  const loop = (now: number) => {
    id = requestAnimationFrame(loop);
    fn(Math.min(0.1, (now - last) / 1000));
    last = now;
  };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
}

/** A card in the shell-dialog look, docked at the right under the top bar. */

function makeCard(cls: string) {
  const el = document.createElement('div');
  el.className = `modal shell-modal tut-dock ${cls}`;
  el.innerHTML = '<div class="panel"></div>';
  // inside the HUD, so its text goes to the pixel font like every other in-game panel
  (document.querySelector('.hud') ?? document.body).appendChild(el);
  return { el, panel: el.querySelector<HTMLDivElement>('.panel')! };
}

// ---------------------------------------------------------------------------
// The guided game

interface Step {
  id: string;
  title: string;
  /** The instruction (HTML). */
  text: () => string;
  /** Sub-goals shown as a checklist; the step is done when `done` says so. */
  checks?: () => [string, boolean][];
  done: () => boolean;
  /** Where the arrow points, if anywhere. */
  target?: () => { x: number; z: number; lift?: number } | null;
  /** Command buttons to light up (by title). */
  buttons?: () => string[];
  enter?: () => void;
}

export class Tutorial {
  readonly steps: Step[];
  index = 0;
  private card: ReturnType<typeof makeCard>;
  private marker: Marker;
  private shownKey = '';
  private finished = false;
  private glow = new Glow();
  private stopLoop: () => void;
  /** Bookkeeping the steps read. */
  private start = { x: 0, z: 0, zoom: 0 };
  private panned = false;
  private zoomed = false;
  private homeWorks: Building | null = null;
  private works: Building | null = null;
  private vein: Building | null = null;
  private ley: Building | null = null;
  private village: Building | null = null;
  private lair: Building | null = null;
  private tableOpened = false;
  private tableOrdered = false;
  private nightFrom = 0;
  private onTablePointer: (e: PointerEvent) => void;

  constructor(
    private game: Game,
    private input: Input,
    private table: WarTable,
  ) {
    // the foe never acts: a tutorial game is started without its AI (GameOptions.tutorial)
    const me = this.me;
    this.homeWorks = me.buildings.find((b) => b.key === 'mineworks') ?? null;
    const hall = this.hall;
    const near = <T extends Entity>(list: T[]) => list.sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0] ?? null;
    const neutral = (k: BuildingKey) => game.entities.filter((e): e is Building => e instanceof Building && e.key === k && !e.dead && e.team === NEUTRAL);
    this.vein = near(neutral('goldmine'));
    this.ley = near(neutral('leystone'));
    // the nearest village no monsters stand guard over
    this.village = near(neutral('village').filter((v) => !game.entities.some((e) => e instanceof Unit && e.def.monster && !e.dead && v.distTo(e.pos.x, e.pos.z) < 20)));
    this.lair = near(neutral('lair'));
    // the places the guide sends you to are charted, so they can be seen and clicked from the start
    for (const b of [this.vein, this.ley, this.village, this.lair]) if (b) this.chart(b.cx, b.cz, b.size + 3);
    const f = me.faction;
    const B = (k: BuildingKey) => BUILDING_NAMES[f][k];
    const soldierName = unitName(f, 'melee');
    // every worker can end up inside a works, building or staffing: then the next step needs another
    const noHands = () => !me.units.some((u) => u.isWorker && !u.dead && !u.hidden);
    const trainWorker = `Train ${unitName(f, 'worker')}`;
    const handsHint = () => (noHands() ? `<span class="tut-hint">Every worker is busy inside a building. Select your hall and train another ${unitName(f, 'worker')}, or select a works and release its crew.</span>` : '');

    this.steps = [
      {
        id: 'camera',
        title: 'The Lay of the Land',
        text: () => 'Look around your realm. Scroll with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys, or push the mouse against the edge of the screen. Roll the <b>mouse wheel</b> to zoom.',
        enter: () => {
          const r = game.rig;
          this.start = { x: r.focus.x, z: r.focus.z, zoom: r.zoom };
        },
        checks: () => [
          ['Scroll the view', this.panned],
          ['Zoom in or out', this.zoomed],
        ],
        done: () => this.panned && this.zoomed,
      },
      {
        id: 'select',
        title: 'Your Workers',
        text: () => `Your ${unitName(f, 'worker')}s build and staff your works. <b>Click</b> a worker to select it, or <b>drag a box</b> around several.`,
        target: () => {
          const w = me.units.find((u) => u.isWorker && !u.dead && !u.hidden);
          return w ? { x: w.pos.x, z: w.pos.z, lift: 30 } : null;
        },
        done: () => game.selection.some((e) => e instanceof Unit && e.team === game.localTeam && e.isWorker && !e.dead),
      },
      {
        id: 'mine',
        title: 'Gold from the Veins',
        text: () => `Gold flows every second from <b>${B('mineworks')}</b> raised on gold veins. Your first already stands. With workers selected, <b>right-click the marked gold vein</b> to raise another.`,
        enter: () => this.purse(BUILDINGS.mineworks.cost.gold),
        target: () => (this.vein && !this.vein.dead ? { x: this.vein.cx, z: this.vein.cz, lift: 30 } : null),
        done: () => {
          this.works = me.buildings.find((b) => b.key === 'mineworks' && b !== this.homeWorks && !b.dead) ?? null;
          return !!this.works;
        },
      },
      {
        id: 'staff',
        title: 'Staff the Works',
        text: () => `Each worker inside a works adds to its yield (up to ${BUILDINGS.mineworks.crew}). When the new works stands, select a worker and <b>right-click the works</b> to send them in.`,
        target: () => (this.works && !this.works.dead ? { x: this.works.cx, z: this.works.cz, lift: 40 } : null),
        checks: () => [
          ['The works is built', !!this.works?.built],
          ['A worker is inside', !!this.works && this.works.inside > 0],
        ],
        done: () => {
          // a razed works is replaced by whichever one the player raises next
          if (!this.works || this.works.dead) this.works = me.buildings.find((b) => b.key === 'mineworks' && b !== this.homeWorks && !b.dead) ?? null;
          return !!this.works && this.works.built && this.works.inside > 0;
        },
      },
      {
        id: 'ley',
        title: 'Aether from the Ley',
        text: () => `<b>Aether</b> pays for magic, fliers and upgrades. It wells up at ley stones. <b>Right-click the marked ley stones</b> with a worker to raise a <b>${B('leywell')}</b>.${handsHint()}`,
        enter: () => this.purse(BUILDINGS.leywell.cost.gold),
        target: () => (noHands() ? this.hallSpot() : this.ley && !this.ley.dead ? { x: this.ley.cx, z: this.ley.cz, lift: 24 } : null),
        buttons: () => (noHands() ? [trainWorker] : []),
        done: () => me.buildings.some((b) => b.key === 'leywell' && !b.dead),
      },
      {
        id: 'base',
        title: 'Supply and Steel',
        text: () => `Every soldier takes one <b>supply</b>, and a <b>${B('farm')}</b> gives ${FARM_SUPPLY}. With a worker selected, open <b>Build Basic Structure</b> <kbd>B</kbd>, then place a <b>${B('farm')}</b> and a <b>${B('barracks')}</b> near your hall.${handsHint()}`,
        enter: () => this.purse(BUILDINGS.farm.cost.gold + BUILDINGS.barracks.cost.gold),
        target: () => (noHands() ? this.hallSpot() : null),
        buttons: () => (noHands() ? [trainWorker] : ['Build Basic Structure', `Build ${B('farm')}`, `Build ${B('barracks')}`]),
        checks: () => [
          [`${B('farm')} placed`, me.buildings.some((b) => b.key === 'farm' && !b.dead)],
          [`${B('barracks')} placed`, me.buildings.some((b) => b.key === 'barracks' && !b.dead)],
        ],
        done: () => me.buildings.some((b) => b.key === 'farm' && !b.dead) && me.buildings.some((b) => b.key === 'barracks' && !b.dead),
      },
      {
        id: 'train',
        title: 'Raise an Army',
        text: () => `When the ${B('barracks')} stands, <b>select it</b> and train <b>four ${soldierName}s</b>. If training stalls, you are out of supply: finish the ${B('farm')} first.`,
        enter: () => this.purse(UNITS.melee.cost.gold * 4),
        target: () => {
          const b = me.buildings.find((x) => x.key === 'barracks' && !x.dead);
          return b && !game.selection.includes(b) ? { x: b.cx, z: b.cz, lift: 40 } : null;
        },
        buttons: () => [`Train ${soldierName}`],
        checks: () => [
          [`${B('barracks')} built`, me.buildings.some((b) => b.key === 'barracks' && b.built)],
          [`${this.soldiers().length} of 4 ${soldierName}s`, this.soldiers().length >= 4],
        ],
        done: () => this.soldiers().length >= 4,
      },
      {
        id: 'village',
        title: 'Claim a Village',
        text: () => `Villages swear fealty to whoever stands beside them. Each adds ${VILLAGE_SUPPLY} supply and sends <b>tribute wagons</b> of gold to your hall. Select your soldiers, <b>right-click beside the marked village</b>, and hold there until it is yours.`,
        target: () => (this.village && !this.village.dead ? { x: this.village.cx, z: this.village.cz, lift: 34 } : null),
        done: () => me.buildings.some((b) => b.key === 'village' && !b.dead),
      },
      {
        id: 'table',
        title: 'The War Table',
        text: () => `Veterans have ridden out to join you. Press <kbd>\`</kbd> (below Esc) for the <b>war table</b>, the commander's map. <b>Drag a box</b> around your army's tokens, then <b>right-click beside the monster lair</b> to march them on it. Press <kbd>\`</kbd> again to return.`,
        enter: () => {
          // veterans for the lair (a first army is rarely big enough), and a lair that falls in a minute
          game.issue({ k: 'tutorial', a: 'veterans', b: this.lair?.id });
          if (this.lair) game.issue({ k: 'tutorial', a: 'weaken', b: this.lair.id });
        },
        checks: () => [
          ['Open the war table', this.tableOpened],
          ['Order an army from it', this.tableOrdered],
        ],
        done: () => this.tableOrdered,
      },
      {
        id: 'lair',
        title: 'Clear the Lair',
        text: () => `Monster lairs hide <b>relics</b>. This old lair is crumbling: break it and kill its brood, then walk a soldier onto the relic it leaves. (Strongboxes in the wilds work the same way.)`,
        target: () => {
          const relic = this.relic();
          if (relic) return { x: relic.cx, z: relic.cz, lift: 20 };
          return this.lair && !this.lair.dead ? { x: this.lair.cx, z: this.lair.cz, lift: 40 } : null;
        },
        checks: () => [
          ['Raze the lair', !this.lair || this.lair.dead],
          ['Claim the relic', this.relicTaken()],
        ],
        done: () => this.relicTaken(),
      },
      {
        id: 'night',
        title: 'Nightfall',
        text: () => 'Dusk is falling. At <b>night</b> your soldiers see less and the fog closes in, but buildings keep their torches lit. Raiders love the dark: guard your works.',
        enter: () => {
          game.issue({ k: 'tutorial', a: 'dusk' });
          this.nightFrom = game.time;
        },
        // the card stays up a few seconds even if night had already fallen
        done: () => game.phase === 'night' && game.time - this.nightFrom > 8,
      },
    ];

    this.card = makeCard('tut-card');
    this.marker = new Marker(input);
    // the war table step watches for an order given on the table itself
    this.onTablePointer = (e: PointerEvent) => {
      if (e.button !== 2 || !(e.target instanceof HTMLElement) || !e.target.classList.contains('war-table')) return;
      if (this.step?.id === 'table' && game.selection.some((s) => s instanceof Unit && s.team === game.localTeam && !s.dead && !s.isWorker)) this.tableOrdered = true;
    };
    window.addEventListener('pointerdown', this.onTablePointer, true);
    this.stopLoop = everyFrame(() => this.update());
    // leaving the game takes the guide with it
    game.life.signal.addEventListener('abort', () => this.close());
    this.steps[0].enter?.();
    game.notify(game.localTeam, 'Tutorial: follow the card at the right', 'info');
  }

  private get me() {
    return this.game.players[this.game.localTeam];
  }
  private get hall() {
    return this.me.buildings.find((b) => isSeat(b.key)) ?? this.me.buildings[0];
  }
  get step(): Step | null {
    return this.steps[this.index] ?? null;
  }
  private hallSpot() {
    const h = this.hall;
    return h && !this.game.selection.includes(h) ? { x: h.cx, z: h.cz, lift: 50 } : null;
  }
  soldiers() {
    return this.me.units.filter((u) => !u.dead && !u.isWorker && u.key !== 'wagon');
  }
  private relic(): Building | null {
    if (!this.lair) return null;
    const l = this.lair;
    const r = this.game.entities.find((e): e is Building => e instanceof Building && e.key === 'relic' && !e.dead && e.distTo(l.cx, l.cz) < 8) ?? null;
    return r;
  }
  private relicTaken() {
    if (!this.lair || !this.lair.dead) return false;
    // the relic appears a moment after the lair falls, and a soldier standing there takes it at once
    return !this.game.sitePending('relic') && !this.relic();
  }

  /** Mark the ground around a spot as explored (as though scouts had mapped it). */
  private chart(x: number, z: number, r: number) {
    const fog = this.game.fog;
    const cx = Math.floor(x / TILE),
      cz = Math.floor(z / TILE);
    for (let tz = cz - r; tz <= cz + r; tz++)
      for (let tx = cx - r; tx <= cx + r; tx++) if (tx >= 0 && tz >= 0 && tx < N && tz < N && Math.hypot(tx - cx, tz - cz) <= r) fog.explored[tz * N + tx] = 1;
  }

  /** The tutorial keeps the treasury topped up so no step waits on income. */
  private purse(gold: number) {
    this.game.issue({ k: 'tutorial', a: 'purse', n: gold });
  }

  /** Called every frame. */
  update() {
    if (this.finished) return;
    const g = this.game;
    const s = this.step;
    if (!s) return;
    if (s.id === 'camera') {
      const r = g.rig;
      if (Math.hypot(r.focus.x - this.start.x, r.focus.z - this.start.z) > 12) this.panned = true;
      if (r.zoom !== this.start.zoom) this.zoomed = true;
    }
    if (this.table.open) this.tableOpened = true;
    if (s.done()) {
      g.sound.play('ready');
      this.index++;
      this.shownKey = '';
      if (!this.step) return this.finish();
      this.step.enter?.();
    }
    this.render();
    const t = this.step?.target?.();
    this.marker.show(this.table.open ? null : (t ?? null), t?.lift ?? 0);
    this.glow.set(this.step?.buttons?.() ?? []);
  }

  private render() {
    const s = this.step!;
    const checks = s.checks?.() ?? [];
    const text = s.text();
    const key = `${this.index}|${text}|${checks.map((c) => +c[1] + c[0]).join(',')}`;
    if (key === this.shownKey) return;
    this.shownKey = key;
    const n = this.steps.length;
    this.card.panel.innerHTML = `
      <div class="tut-head"><span class="tut-count">Step ${this.index + 1} of ${n}</span><button class="tut-skipstep" data-snd="none" title="Skip this step">Skip step ›</button></div>
      <h2>${s.title}</h2>
      <p>${text}</p>
      ${checks.length ? `<ul class="tut-checks">${checks.map(([label, ok]) => `<li class="${ok ? 'ok' : ''}">${label}</li>`).join('')}</ul>` : ''}
      <div class="tut-pips">${this.steps.map((_, i) => `<i class="${i < this.index ? 'done' : i === this.index ? 'now' : ''}"></i>`).join('')}</div>
      <div class="tut-actions">${s.target ? '<button class="tut-show">Show me</button>' : ''}<button class="tut-skip back">Skip tutorial</button></div>`;
    this.card.panel.querySelector<HTMLButtonElement>('.tut-skip')!.onclick = () => this.skip();
    this.card.panel.querySelector<HTMLButtonElement>('.tut-skipstep')!.onclick = () => this.skipStep();
    const show = this.card.panel.querySelector<HTMLButtonElement>('.tut-show');
    if (show)
      show.onclick = () => {
        const t = this.step?.target?.();
        if (!t) return;
        this.table.toggle(false);
        this.game.rig.jumpTo(t.x, t.z);
      };
  }

  skipStep() {
    if (this.finished) return;
    this.index++;
    this.shownKey = '';
    if (!this.step) return this.finish();
    this.step.enter?.();
  }

  skip() {
    store(TUTORIAL_KEY, 'skipped');
    this.close();
    this.game.notify(this.game.localTeam, 'Tutorial skipped. Press F1 for the field manual', 'info');
  }

  private finish() {
    this.finished = true;
    this.stopLoop();
    store(TUTORIAL_KEY, 'done');
    this.marker.show(null);
    this.glow.set([]);
    this.card.panel.innerHTML = `
      <h2>The Realm Is Yours</h2>
      <p>You have raised works and wells, fed and trained an army, claimed a village, marched from the war table and cleared a lair. Control groups (<kbd>Ctrl</kbd>+<kbd>1</kbd>–<kbd>9</kbd>) keep an army a keypress away, <kbd>F10</kbd> opens the game menu and <kbd>F1</kbd> the field manual.</p>
      <p class="tut-dim">The foe here never stirs. A real one will come for your works.</p>
      <div class="tut-actions"><button class="tut-stay">Keep playing</button><button class="tut-menu primary">Main menu</button></div>`;
    this.card.el.classList.add('tut-final');
    this.card.panel.querySelector<HTMLButtonElement>('.tut-stay')!.onclick = () => this.close();
    this.card.panel.querySelector<HTMLButtonElement>('.tut-menu')!.onclick = () => shell.toTitle();
  }

  private close() {
    this.finished = true;
    this.stopLoop();
    this.card.el.remove();
    this.marker.dispose();
    this.glow.set([]);
    window.removeEventListener('pointerdown', this.onTablePointer, true);
  }

  get active() {
    return !this.finished;
  }
}

export function startTutorial(game: Game, input: Input, table: WarTable) {
  const t = new Tutorial(game, input, table);
  Object.assign(window, { tutorial: t });
  return t;
}

// ---------------------------------------------------------------------------
// First-time tips: each fires once, ever, the first time its moment comes in a normal game

interface Tip {
  id: string;
  title: string;
  text: (f: Faction) => string;
  /** The spot it's about, if the moment has come; `true` for a tip with no spot. */
  check: () => { x: number; z: number } | true | null;
}

export class Tips {
  private seen: Set<string>;
  private tips: Tip[];
  private card: ReturnType<typeof makeCard> | null = null;
  private t = 0;
  private stopLoop: () => void = () => {};
  /** Tips that fired while another was up wait their turn. */
  private queue: { tip: Tip; at: { x: number; z: number } | null }[] = [];

  constructor(private game: Game) {
    let saved: string[] = [];
    try {
      saved = JSON.parse(localStorage.getItem(TIPS_KEY) ?? '[]');
    } catch {
      saved = [];
    }
    this.seen = new Set(saved);
    const me = () => game.players[game.localTeam];
    this.tips = [
      {
        id: 'village',
        title: 'A Village',
        text: () => `Stand soldiers beside a village to claim it. It adds ${VILLAGE_SUPPLY} supply and sends tribute wagons of gold to your hall, and your foe can take it back the same way.`,
        check: () => {
          for (const e of game.entities) if (e instanceof Building && e.key === 'village' && !e.dead && e.team !== game.localTeam && game.fog.isVisible(e.cx, e.cz)) return { x: e.cx, z: e.cz };
          return null;
        },
      },
      {
        id: 'night',
        title: 'Night Falls',
        text: () => 'Until dawn your soldiers see less and the fog closes in. Buildings keep their torches lit. Night is when raiders come for your works.',
        check: () => (game.phase === 'night' ? true : null),
      },
      {
        id: 'raid',
        title: 'Your Works Is Raided',
        text: () => 'Works and wells are what raiders come for. Guard them with soldiers or a tower. A razed works leaves its vein behind to be raised again.',
        check: () => {
          for (const b of me().buildings)
            if ((b.key === 'mineworks' || b.key === 'leywell') && !b.dead && b.lastAttacker && b.lastAttacker.team !== game.localTeam && game.time - b.lastHitTime < 3) return { x: b.cx, z: b.cz };
          return null;
        },
      },
      {
        id: 'food',
        title: 'Out of Supply',
        text: (f) => `Training has stopped: every soldier takes one supply. Build a ${BUILDING_NAMES[f].farm} (${FARM_SUPPLY} supply) or claim a village (${VILLAGE_SUPPLY}).`,
        check: () => {
          const p = me();
          for (const b of p.buildings) {
            const q = b.queue[0];
            if (!b.dead && q && q.kind === 'unit' && !q.started && p.foodUsed + 1 > p.foodCap) return true;
          }
          return null;
        },
      },
    ];
    this.stopLoop = everyFrame((dt) => this.update(dt));
    game.life.signal.addEventListener('abort', () => {
      this.stopLoop();
      this.card?.el.remove();
      this.card = null;
    });
    Object.assign(window, { tips: this });
  }

  private save() {
    store(TIPS_KEY, JSON.stringify([...this.seen]));
  }

  update(dt: number) {
    if (this.game.state !== 'playing') return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.5;
    for (const tip of this.tips) {
      if (this.seen.has(tip.id)) continue;
      const hit = tip.check();
      if (!hit) continue;
      // shown once, even if the page closes before it is dismissed
      this.seen.add(tip.id);
      this.save();
      this.queue.push({ tip, at: hit === true ? null : hit });
    }
    if (!this.card && this.queue.length) this.show(this.queue.shift()!);
    // every tip has had its moment: nothing left to watch for
    if (!this.queue.length && this.tips.every((t) => this.seen.has(t.id))) this.stopLoop();
  }

  private show({ tip, at }: { tip: Tip; at: { x: number; z: number } | null }) {
    const g = this.game;
    const card = makeCard('tut-tip');
    this.card = card;
    card.panel.innerHTML = `<div class="tut-head"><span class="tut-count">Tip</span></div><h2>${tip.title}</h2><p>${tip.text(g.players[g.localTeam].faction)}</p>
      <div class="tut-actions">${at ? '<button class="tut-show">Show me</button>' : ''}<button class="tut-ok primary">Got it</button><button class="tut-off back" title="Turn off all tips">No more tips</button></div>`;
    const close = () => {
      card.el.remove();
      this.card = null;
    };
    card.panel.querySelector<HTMLButtonElement>('.tut-ok')!.onclick = close;
    card.panel.querySelector<HTMLButtonElement>('.tut-off')!.onclick = () => {
      for (const t of this.tips) this.seen.add(t.id);
      this.queue.length = 0;
      this.save();
      close();
    };
    const show = card.panel.querySelector<HTMLButtonElement>('.tut-show');
    if (show && at) show.onclick = () => g.rig.jumpTo(at.x, at.z);
    g.sound.play('uiSelect');
  }

  /** For tests: the tips seen so far. */
  get shown() {
    return [...this.seen];
  }
}

export function startTips(game: Game) {
  if (game.opts.spectate) return null;
  return new Tips(game);
}

