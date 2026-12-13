import { WALLOW } from '../core/Wallows';
import { WRECK } from '../core/Wrecks';
import { DOOR } from '../core/Doors';
import { DENS } from '../core/Dens';
import { HIRE } from '../core/Hirelings';
import { MUSTER } from '../core/Muster';
import { postCmds, postSide } from './postCard';
import { altarCmds, altarSide } from './altarCard';
import { ALTAR } from '../core/Altars';
import * as THREE from 'three';
import { RIME } from '../core/Rime';
import { confirmDialog, openSettings, uiScale } from './dialogs';
import { MARK2, isRefining, powered } from '../core/Well';
import { FOUNDRY, foundryError, foundryOf } from '../core/Foundry';
import { knowsSpell } from '../core/Autocast';
import { offGridLine } from './PowerOverlay';
import { WARD } from '../core/Ward';
import { TOTEM } from '../core/Tuskborn';
import { layersOpen, pushLayer, setPauseHook } from './layer';
import { shell } from '../shell';
import { chunkFailed, chunks } from './chunks';
import type { Game } from '../core/Game';
import { SPEEDS, TEMPO, speedIndex } from '../core/tempo';
import type { Input } from './Input';
import { BUILDINGS, FACTION_SPELLS, GLOOM, RESEARCH, RESEARCH_NAMES, SPELLS, SPELL_DESC, SPELL_NAMES, UNITS, UNIT_DESC, BUILDING_NAMES, costString, unitName, buildingName, type BuildingKey, type Cost, type Faction, type ResearchKey, type Team, type UnitKey, type SpellKey, PALADIN_NAMES, ENDINGS, BUILD_MENU, buildingDef, isSeat, unitDef, NEUTRAL, type Side, WARE_NAMES, MENDING, REFINE, VEIN, MORPHS, unitDesc, unitCard, cardLine, tableOf } from '../core/defs';
import { CARRY } from '../core/Carry';
import { CRAWL, RANKS } from '../core/Companies';
import { CONTRACTS, CONTRACT_KEYS, ZERO } from '../core/Company';
import { drawStakes } from './stakeMap';
import { rankBadgeUrl } from '../pixel/companyMarks';
import { BELL } from '../core/Lionguard';
import { WONDER } from '../core/Wonder';
import { RELIC, relicsAt } from '../core/Relics';
import { SWARM } from '../core/Swarm';
import { ELMS } from '../core/Elms';
import { ITEMS } from '../core/items';
import { SKILLS } from '../core/Nell';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { cmdIcon, glyph, jobIcon, researchGlyph } from './icons';
import { trainedLook, unitLook } from '../render/Looks';
import { crest, plateFrame, slotFrame } from './hudArt';
import { scale2x } from './fine';
import { LivePortrait } from './portrait';
import { N, TILE, WORLD } from '../world/GameMap';
import { TEAM_CSS, grade } from '../pixel/palette';
import { orderCmd } from '../core/Commands';
import { pauseControl } from './pause';
import { sideName, sideShort } from './sideName';
import { drawWaypoints } from './Waypoints';
import { FieldBars, hpColor } from './fieldBars';
import { ProdTab, queueRows, queuesKey, showsQueues } from './prodTab';
import { controlsHtml } from './controls';

/** A burrowed Rimeswarm soldier, for the Burrow button and its research. */
const BURROWED = 'hidden from all but detectors, and unable to move or strike. A Lurcher strikes only from below.';

/** What a Maw's own card hatches; the rest of its list is on the larvae card. */
const MAW_CARD: UnitKey[] = ['worker', 'scout', 'hild'];
import { endHeroHtml, endTabsHtml, keyMomentsHtml, mountEndTabs, ordersPerMinute } from './endGraphs';
import { onSettings } from '../core/settings';
import { applyGrid, bound, cameraLetters, keyLabel, keyWord, letterTaken, orderKey, orderLetters, pressed, slotPressed } from './keybinds';
import { pedlarCmds, pedlarSide } from './pedlarCard';
import { gnashCard, gnashDesc, gnashSeatCmds } from './gnashCard';
import { GNASH, yurt } from '../core/Gnash';
import { hadHelp, lastWord, notEnough, shrug, supplyRemedy, watchHoard } from './notices';
import { touchOnly } from './touch';
import { RES_ICON, resourceCells, type ResCell } from './topbar';
import { Tray } from './tray';
import { attr, counterNote, kindWell, statsOf, unitStrip } from './selCard';
import { mountStatTip } from './statTip';
import { SHRINE } from '../core/Shrines';
import { SPRING } from '../core/Springs';
import { STONE } from '../core/Stones';
import { SEAM, seamYield } from '../core/Seams';

export interface Cmd {
  icon: string;
  title: string;
  key: string;
  cost?: Cost;
  desc?: string;
  enabled: boolean;
  reason?: string;
  run: () => void;
  level?: number;
  /** Right-click: toggle the spell's autocast. */
  alt?: () => void;
  auto?: boolean;
  /** A count badge (idle workers, army size). */
  count?: number;
  /** The supply a unit takes, shown beside its cost. */
  supply?: number;
  /** Lit as the current choice (the side being watched). */
  on?: boolean;
  /** A spell's aether, against what its caster holds (the tooltip's cost, red while short). */
  mana?: { need: number; have: number };
  /** The share of a wait still to run, 0..1: a reload, or aether still to gather (the button's sweep). */
  cd?: number;
}

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html !== undefined) el.innerHTML = html;
  return el;
};

export class HUD {
  private root: HTMLDivElement;
  private overlay: HTMLCanvasElement;
  private octx: CanvasRenderingContext2D;
  private bars: FieldBars;
  private mini: HTMLCanvasElement;
  private mctx: CanvasRenderingContext2D;
  private terrainImg!: HTMLCanvasElement;
  private terrainVer = -1;
  private terrainAt = 0;
  private fogCanvas: HTMLCanvasElement;
  private fogImg: ImageData;
  private fogCtx!: CanvasRenderingContext2D;
  private info: HTMLDivElement;
  private card: HTMLDivElement;
  private prodTab: ProdTab;
  private pause: ReturnType<typeof pauseControl>;
  private cardBtns: HTMLButtonElement[] = [];
  private tbClock!: HTMLElement;
  /** The top bar's resource cells (./topbar.ts), for the people whose bar it is. */
  private resEl!: HTMLDivElement;
  private cells: { c: ResCell; el: HTMLElement; v: HTMLSpanElement }[] = [];
  private cellsFor: Faction | null = null;
  private status: HTMLDivElement;
  private msgs: HTMLDivElement;
  private menuEl: HTMLDivElement;
  private helpEl: HTMLDivElement;
  /** A builder's build menus, or a Rimeswarm Maw's larvae (the soldiers it hatches). */
  private submenu: 'basic' | 'advanced' | 'larvae' | null = null;
  private cmds: (Cmd | null)[] = [];
  private infoKey = '';
  private cardKey = '';
  private slowT = 0;
  private miniT = 0;
  private miniDrag = false;
  private hoverCmd: Cmd | null = null;
  /** The card's hover tooltips (./statTip.ts). */
  private tips!: { refresh(): void };
  private portrait = new LivePortrait();
  /** When the last attack alert landed, for the minimap frame's red flash. */
  private alertSeen = 0;
  private alertFlash = 0;
  private mmFrame!: HTMLDivElement;
  private tray: Tray;
  private con: HTMLDivElement;
  textLayer: HTMLDivElement;

  constructor(
    private game: Game,
    private input: Input,
  ) {
    this.watchedTeam = game.localTeam;
    this.applyTheme(game.players[game.localTeam].faction);
    this.root = h('div', 'hud');
    document.body.appendChild(this.root);
    this.overlay = h('canvas', 'overlay');
    this.octx = this.overlay.getContext('2d')!;
    this.bars = new FieldBars(game, input);
    this.textLayer = h('div', 'text-layer');
    this.root.append(this.overlay, this.textLayer);

    // left console
    const con = (this.con = h('div', 'console'));
    const mmFrame = (this.mmFrame = h('div', 'mm-frame'));
    this.mini = h('canvas', 'minimap');
    this.mini.width = this.mini.height = 256;
    this.mctx = this.mini.getContext('2d')!;
    mmFrame.append(this.mini, input.alerts.el);
    this.info = h('div', 'info');
    this.card = h('div', 'card');
    for (let i = 0; i < 9; i++) {
      const b = h('button', 'cmd');
      b.onclick = () => this.click(i);
      b.onmouseenter = () => {
        this.hoverCmd = this.cmds[i] ?? null;
        this.renderStatus();
      };
      b.onmouseleave = () => {
        this.hoverCmd = null;
        this.renderStatus();
      };
      b.oncontextmenu = (e) => {
        e.preventDefault();
        const c = this.cmds[i];
        if (c?.alt) {
          this.game.sound.play('click');
          c.alt();
          this.cardKey = '';
        }
      };
      this.cardBtns.push(b);
      this.card.appendChild(b);
    }
    // the production list shares the info panel's cell (shown only while nothing is selected)
    con.append(mmFrame, this.info, this.card);
    // stepped shoulders join the raised wings to the bar, so the console reads as one cast piece
    con.append(h('i', 'shoulder l'), h('i', 'shoulder r'));
    this.tray = new Tray(game, input);
    con.append(this.tray.el);
    this.root.appendChild(con);

    // top bar
    const top = h('div', 'topbar');
    this.resEl = h('div', 'res-cells');
    this.prodTab = new ProdTab(game, input);
    top.append(this.resEl, this.resTip, this.prodTab.el);
    this.buildCells();
    // game clock at the left of the bar (WC2 leaves this strip bare; a clock earns the space)
    this.tbClock = h('div', 'tb-clock', '0:00');
    top.prepend(this.tbClock);
    const menuBtn = h('button', 'menu-btn', `Menu&nbsp;&nbsp;<small>${keyLabel(bound('menu'))}</small>`);
    menuBtn.onclick = () => this.toggleMenu();
    top.appendChild(menuBtn);
    this.root.appendChild(top);

    this.msgs = h('div', 'messages');
    this.status = h('div', 'status');
    this.root.append(this.msgs, this.status);
    this.menuEl = this.buildMenu();
    this.helpEl = this.buildHelp();
    this.root.append(this.menuEl, this.helpEl);

    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = this.fogCanvas.height = N;
    this.fogCtx = this.fogCanvas.getContext('2d')!;
    this.fogImg = this.fogCtx.createImageData(N, N);
    this.bindMinimap();
    this.bindKeys();
    // dialogs pause a local game while they're open (./layer.ts), as does the pause key (./pause.ts)
    this.pause = pauseControl(game, this.root, (t) => this.message(t, 'warn'));
    setPauseHook((on) => this.pause.layer(on));
    const life = { signal: game.life.signal };
    this.tips = mountStatTip(this.root, game.life.signal);
    window.addEventListener('resize', () => this.resize(), life);
    // the interface size zooms the bar: the camera has to know how much of the field it covers
    const off = onSettings(() => this.fitCamera());
    game.life.signal.addEventListener('abort', off);
    // a disposed game takes its HUD with it
    game.life.signal.addEventListener('abort', () => {
      setPauseHook(null);
      this.root.remove();
      // the faction theme and frame art were set on <body>: take them back, or the title (and the
      // next battle as another faction) inherit this one's colours
      if (this.themed) document.body.classList.remove(`theme-${this.themed}`);
      for (const k of ['--panel-tex', '--hf-plate', '--hf-slot', '--hf-slot-hot', '--hf-crest']) document.body.style.removeProperty(k);
    });
    this.resize();
    input.onSelectionChange = () => {
      this.submenu = null;
      this.cardKey = '';
      this.infoKey = '';
    };
    // a building placed (Shift keeps the menu, to queue more): back to the worker's own card
    input.onPlaced = () => {
      if (this.submenu !== 'basic' && this.submenu !== 'advanced') return;
      this.submenu = null;
      this.cardKey = '';
    };
    if (game.view) game.view.fx.textLayer = this.textLayer;
    if (game.opts.spectate) this.observerChrome(top, con);
  }

  /** The side whose console is shown, by crest and name (spectating): a tap moves on to the next side's home. */
  private sideBtn: HTMLButtonElement | null = null;

  /** Watching: a button that cycles the watched side, and one that folds the board away on a small screen. */
  private observerChrome(top: HTMLElement, con: HTMLElement) {
    this.root.classList.add('spectate');
    // five sides or more: a phone's board needs a taller bar (portrait) or two halves (landscape)
    this.root.classList.toggle('many', this.game.players.length > 4);
    const side = (this.sideBtn = h('button', 'obs-side'));
    side.title = 'Watch the next side';
    side.onclick = () => this.nextSide();
    top.insertBefore(side, top.querySelector('.menu-btn'));
    const fold = h('button', 'obs-fold');
    fold.setAttribute('aria-label', 'Fold the board away');
    fold.onclick = () => this.root.classList.toggle('folded');
    con.appendChild(fold);
    this.sideKey = -1;
  }
  private sideKey = -1;

  /** The camera to the next side still standing, at its seat (or wherever its people are). */
  private nextSide() {
    const sides = this.game.players.filter((p) => !p.defeated);
    if (!sides.length) return;
    const i = sides.findIndex((p) => p.team === this.watchedTeam);
    this.watchSide(sides[(i + 1) % sides.length].team);
  }

  /** Watching: the camera to a side's seat, and its console on the board (SC2's player keys). */
  private watchSide(team: Team) {
    const g = this.game;
    const next = g.players[team];
    if (!next || next.defeated) return;
    const at = next.buildings.find((b) => !b.dead && (b.key === 'castle' || b.key === 'keep' || b.key === 'hall')) ?? next.buildings.find((b) => !b.dead) ?? next.units.find((u) => !u.dead && !u.hidden);
    this.input.observer?.stop();
    this.input.setSelection([]);
    if (at) g.rig.jumpTo(at.pos.x, at.pos.z);
    this.watchedTeam = next.team;
    this.watch();
    g.sound.play('click');
  }

  private resize() {
    // small screens and touchscreens get the compact observer console (style.css, mobile observer)
    this.root.classList.toggle('compact', touchOnly() || innerWidth <= 900 || innerHeight <= 520);
    // a phone leaves the selection card too narrow for name, stats and progress side by side: the stats go under
    // the health (upright, or on its side beside the command card); a turned phone redraws the card
    this.root.classList.toggle('stack-card', innerWidth <= 600 || (innerHeight <= 520 && !this.game.opts.spectate));
    this.infoKey = '';
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.overlay.width = window.innerWidth * dpr;
    this.overlay.height = window.innerHeight * dpr;
    this.octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fitCamera();
  }

  /** The camera's south margin is the console's drawn height (the compact bar, or zoomed by the interface size). */
  private fitCamera() {
    this.game.rig.setHud(this.con.getBoundingClientRect().height || 156);
  }

  /** The resource cells for the people shown (a spectator's bar follows the watched side). */
  private buildCells() {
    const f = this.me.faction;
    this.cellsFor = f;
    this.cells = resourceCells(f, this.game).map((c) => {
      const el = h('div', `res res-${c.id}`, `<i>${c.icon}</i>`);
      const v = h('span', 'v', '');
      el.appendChild(v);
      // a hover panel under the cell (the browser's title came late and held one line)
      el.onmouseenter = () => {
        this.resHover = c;
        this.renderResTip(el);
      };
      el.onmouseleave = () => {
        this.resHover = null;
        this.resTip.classList.remove('show');
      };
      return { c, el, v };
    });
    this.resEl.replaceChildren(...this.cells.map((x) => x.el));
  }

  private resTip = h('div', 'res-tip');
  private resHover: ResCell | null = null;
  private resTipKey = '';
  /** The hovered cell's panel: its title and its lines, rewritten only when they change. */
  private renderResTip(at?: HTMLElement) {
    const c = this.resHover;
    if (!c) return;
    if (at) {
      this.resTip.style.left = `${at.offsetLeft}px`;
      this.resTipKey = '';
    }
    const lines = c.detail?.(this.me, this.game) ?? [];
    const key = c.id + lines.join('|');
    if (key !== this.resTipKey) {
      this.resTipKey = key;
      this.resTip.innerHTML = `<b>${c.title}</b>${lines.map((l) => `<span>${l}</span>`).join('')}`;
    }
    this.resTip.classList.add('show');
  }

  /** The supply cell pulses while a building waits to train for want of it (SC2's red supply). */
  private supplyBlocked() {
    const p = this.me;
    const blocked = p.foodUsed >= p.foodCap && p.buildings.some((b) => {
      const q = b.queue[0];
      return !b.dead && q?.kind === 'unit' && !q.started && p.foodUsed + UNITS[q.key as UnitKey].food > p.foodCap;
    });
    this.cells.find((x) => x.c.id === 'food')?.el.classList.toggle('blocked', blocked);
  }

  /** Notices on screen and the seconds each has left; they wait while a dialog is up, so none is missed. */
  private notes: { el: HTMLElement; text: string; n: number; left: number; life: number }[] = [];
  /** At most this many at once over the field (five stacked, with a tip beside them, buried the top of a fight). */
  private static readonly NOTES = 3;

  /** The herald: this side's work finished at (x, z). */
  alert(x: number, z: number, text: string) {
    if (!this.game.opts.spectate) this.input.alerts.add('done', x, z, text);
  }

  message(text: string, kind: 'good' | 'bad' | 'warn' | 'info') {
    const life = kind === 'info' ? 2.2 : 5;
    // the same notice by its first sentence ("Not enough gold." comes with a different grumble each
    // time) counts up on one line (×3) and moves to the newest place, even with others between
    // (three "Not enough supply" lines stacked round a "Barracks complete")
    const head = (t: string) => t.split(/[.:!?]/)[0];
    const same = this.notes.find((m) => m.left > -1 && head(m.text) === head(text));
    if (same) {
      same.el.dataset.n = `×${++same.n}`;
      same.el.textContent = same.text = text;
      same.el.classList.remove('fade');
      same.left = same.life;
      this.notes.splice(this.notes.indexOf(same), 1);
      this.notes.push(same);
      this.msgs.appendChild(same.el);
      return;
    }
    const el = h('div', `msg ${kind === 'info' ? 'note' : kind}`);
    el.textContent = text;
    this.msgs.appendChild(el);
    this.notes.push({ el, text, n: 1, left: life, life });
    while (this.notes.length > HUD.NOTES) this.notes.shift()!.el.remove();
  }

  /** A line made elsewhere (a chat line, ./chat.ts) among the notices for `life` seconds; it never merges with another. */
  notice(el: HTMLElement, life: number) {
    el.classList.add('msg');
    this.msgs.appendChild(el);
    this.notes.push({ el, text: '\u0000', n: 1, left: life, life });
    while (this.notes.length > HUD.NOTES) this.notes.shift()!.el.remove();
  }

  /** Each notice's clock, on the frame loop; held while a dialog is up. */
  private tickNotes(dt: number) {
    if (layersOpen() || !this.notes.length) return;
    for (const m of this.notes) {
      m.left -= dt;
      if (m.left <= 0) m.el.classList.add('fade');
    }
    // a short notice can run out before an older, longer one: drop it where it stands, or it leaves a hole
    for (let i = this.notes.length - 1; i >= 0; i--) if (this.notes[i].left <= -1) this.notes.splice(i, 1)[0].el.remove();
  }


  // ---------------------------------------------------------------------------
  // Commands

  /** The side the panels speak for: the local one, or (spectating) the one being watched. */
  private get me() {
    return this.game.players[this.game.opts.spectate ? this.watchedTeam : this.game.localTeam];
  }

  private watchedTeam: Team = 0;
  private themed: Faction | null = null;

  /** The console's colours and frame language (./hudArt.ts: a plate for boards, a slot for buttons and cells). */
  private applyTheme(f: Faction) {
    if (f === this.themed) return;
    const body = document.body;
    if (this.themed) body.classList.remove(`theme-${this.themed}`);
    this.themed = f;
    body.classList.add(`theme-${f}`);
    body.style.setProperty('--panel-tex', `url(${panelTexture(f)})`);
    for (const [k, v] of [
      ['--hf-plate', plateFrame(f)],
      ['--hf-slot', slotFrame(f)],
      ['--hf-slot-hot', slotFrame(f, true)],
      ['--hf-crest', crest(f)],
    ])
      body.style.setProperty(k, `url(${v})`);
  }

  /** Spectating, the console follows the side on screen: the selection's owner, else whoever holds the nearest building. */
  private watch() {
    const g = this.game;
    const sel = g.selection.find((e) => !e.dead && e.team !== NEUTRAL);
    let team = sel ? (sel.team as Team) : this.watchedTeam;
    if (!sel) {
      const c = g.rig.focus;
      let best = Infinity;
      for (const p of g.players)
        for (const b of p.buildings) {
          if (b.dead) continue;
          const dx = b.pos.x - c.x,
            dz = b.pos.z - c.z,
            d = dx * dx + dz * dz;
          if (d < best) {
            best = d;
            team = p.team;
          }
        }
    }
    this.watchedTeam = team;
    this.applyTheme(this.me.faction);
    if (this.sideBtn && this.sideKey !== team) {
      this.sideKey = team;
      this.sideBtn.innerHTML = `<img src="${crest(this.me.faction, this.me.team)}" alt=""/><span>${sideShort(this.game, this.me)}</span>`;
      this.sideBtn.style.setProperty('--team', TEAM_CSS[team]);
    }
  }

  private buildCmds(): (Cmd | null)[] {
    const g = this.game;
    const p = this.me;
    const sel = g.selection.filter((e) => !e.dead);
    const out: (Cmd | null)[] = Array(9).fill(null);
    if (!sel.length && !g.opts.spectate) return this.idleCmds(out);
    if (g.opts.spectate) return this.sideCmds(out);
    if (!g.opts.spectate && sel.length === 1 && sel[0] instanceof Unit && sel[0].key === 'pedlar') return pedlarCmds(g, this.input, sel[0], out);
    if (!g.opts.spectate && sel.length === 1 && sel[0] instanceof Building && sel[0].key === 'post') return postCmds(g, sel[0], out);
    if (!g.opts.spectate && sel.length === 1 && sel[0] instanceof Building && sel[0].key === 'altar') return altarCmds(g, this.input, out);
    if (g.opts.spectate || !sel.length || sel[0].team !== g.localTeam) return out;
    const f = p.faction;
    const cancel = (run: () => void, title = 'Cancel'): Cmd => ({ icon: glyph('cancel'), title, key: 'Escape', enabled: true, run });

    if (sel[0] instanceof Building) {
      const b = sel[0];
      // several of a kind selected train as one: a button works while any of them has room
      const bs = this.input.ownBuildings().filter((x) => x.built);
      const room = Math.min(...bs.map((x) => x.queue.length), b.queue.length);
      if (!b.built) {
        out[8] = cancel(() => g.issue({ k: 'cancelBuild', b: b.id }), 'Cancel construction');
        return out;
      }
      let i = 0;
      // a Maw's card holds its Drains, Overlorns and Hild; its soldiers are one step down, on the larvae card
      const maw = g.swarm.isMaw(b);
      const hatching = maw && this.submenu === 'larvae';
      const trains = maw ? (b.def.trains ?? []).filter((k) => MAW_CARD.includes(k) !== hatching) : (b.def.trains ?? []);
      const cap = maw ? SWARM.queue : 5;
      for (const uk of trains) {
        const d = unitDef(f, uk);
        const missing = p.missing(d.requires);
        out[i++] = {
          icon: cmdIcon('unit', uk, f, g.localTeam, 'lg', trainedLook(f, uk, p.researched)),
          title: `Train ${unitName(f, uk, p.researched)}`,
          key: hotkeyFor(unitName(f, uk, p.researched), out),
          cost: d.cost,
          supply: d.food,
          desc: `${unitDesc(f, uk)}${unitStrip(d, p.unitStats(d), undefined, true)}${counterNote(d)}`,
          enabled: missing.length === 0 && room < cap,
          reason: missing.length ? `Requires ${missing.map((m) => nameOf(f, m)).join(', ')}` : undefined,
          run: () => this.queue(b, 'unit', uk),
        };
      }
      if (hatching) {
        out[8] = cancel(() => {
          this.submenu = null;
          this.cardKey = '';
        }, 'Back');
        return out;
      }
      if (maw) out[i++] = { icon: glyph('larvae'), title: 'Hatch', key: 'S', enabled: true, desc: `What its larvae become. ${Math.max(0, b.larvae)} of ${SWARM.larvae.max} wait here; another wriggles out every ${SWARM.larvae.every} seconds.`, run: () => this.openSub('larvae') };
      for (const rk of b.def.researches ?? []) {
        const r = RESEARCH[rk];
        if (r.local ? b.mark2 || b.queue.some((q) => q.key === rk) : p.researched.has(rk) || g.researching(p.team, rk)) continue;
        const prereq = r.requires.find((q) => q in RESEARCH) as ResearchKey | undefined;
        if (prereq && !p.researched.has(prereq) && !g.researching(p.team, prereq)) continue;
        const missing = p.missing(r.requires);
        out[i++] = {
          icon: glyph(researchGlyph(rk, f), rk.endsWith('2') ? 2 : 1),
          title: `Research ${RESEARCH_NAMES[f][rk]}`,
          key: hotkeyFor(RESEARCH_NAMES[f][rk], out),
          cost: r.cost,
          desc: researchDesc(rk, f),
          enabled: missing.length === 0 && room === 0,
          reason: missing.length ? `Requires ${missing.map((m) => nameOf(f, m)).join(', ')}` : room ? 'Busy' : undefined,
          run: () => this.queue(b, 'research', rk),
        };
      }
      for (const uk of b.def.upgradesTo ?? []) {
        const d = buildingDef(f, uk);
        const missing = p.missing(d.requires);
        out[i++] = {
          icon: cmdIcon('building', uk, f, g.localTeam),
          title: `Upgrade to ${BUILDING_NAMES[f][uk]}`,
          key: hotkeyFor(BUILDING_NAMES[f][uk], out),
          cost: d.cost,
          desc: uk === 'keep' ? `Unlocks the ${BUILDING_NAMES[f].stables}, the ${BUILDING_NAMES[f].workshop} and ${RESEARCH_NAMES[f].ranger}.` : uk === 'castle' ? `Unlocks the ${BUILDING_NAMES[f].arcane}, the ${BUILDING_NAMES[f].aviary} and the ${BUILDING_NAMES[f].chapel}.` : d.weapon ? `Range ${d.weapon.range}, ${d.weapon.hitsAir ? 'hits air' : 'ground only'}` : '',
          enabled: missing.length === 0 && b.queue.length === 0,
          reason: missing.length ? `Requires ${missing.map((m) => nameOf(f, m)).join(', ')}${shrug(uk, missing)}` : b.queue.length ? 'Busy' : undefined,
          run: () => this.queue(b, 'upgrade', uk),
        };
      }
      // the Gnash's Construction Yurt: its sidebar (gnashCard.ts)
      if (yurt(b) && gnashSeatCmds(g, this.input, b, out, this.submenu === 'larvae' ? null : this.submenu, (m) => (m ? this.openSub(m) : ((this.submenu = null), (this.cardKey = ''))))) return out;
      // the Company of Zeroes: a Contract signed at the Fortified Camp, and its call-in from any HQ (Company.ts)
      if (b.faction === 'coin' && b.def.seat && b.built) {
        const co = g.companies.company,
          signed = co.contract[p.team];
        if (signed) {
          const C = CONTRACTS[signed],
            err = co.callError(p.team);
          out[6] = { icon: glyph('callin'), title: C.callin, key: 'C', desc: `${C.desc} ${C.renown} Renown (you hold ${Math.floor(co.renown[p.team])}); once every ${C.every} s.`, enabled: !err, reason: err ?? undefined, run: () => this.input.setMode({ kind: 'callin' }) };
        } else if (b.key !== 'hall')
          CONTRACT_KEYS.forEach((k, j) => {
            const C = CONTRACTS[k];
            out[3 + j] = { icon: glyph('contract'), title: `Sign the ${C.name}`, key: ['1', '2', '3'][j], desc: `One Contract a game. Its call-in: ${C.callin.toLowerCase()}. ${C.desc} ${C.renown} Renown, earned by kills.`, enabled: true, run: () => g.issue({ k: 'contract', c: k }) };
          });
      }
      // a Free Company's camp packs into a wagon and moves on
      if (!out[7] && b.faction === 'coin' && !g.companies.packError(b)) out[7] = { icon: glyph('pack'), title: 'Pack Up', key: 'K', enabled: true, desc: 'Packs into a camp wagon in five seconds. Its work waits until it is set up again.', run: () => g.issue({ k: 'pack', b: b.id }) };
      // and a Night Elm ancient pulls up its roots and walks
      if (!out[7] && b.faction === 'wild' && !g.companies.packError(b)) out[7] = { icon: glyph('pack'), title: 'Uproot', key: 'K', enabled: true, desc: 'Pulls up its roots in two seconds and walks as a slow ancient that fights and can eat a tree. Its work waits until it roots again.', run: () => g.issue({ k: 'pack', b: b.id }) };
      // a Shrunken Colony pulls itself up and crawls
      if (!out[6] && b.faction === 'rime' && !g.companies.packError(b)) out[6] = { icon: glyph('pack'), title: 'Uproot', key: 'K', enabled: true, desc: `Pulls itself up in ${CRAWL.pack} seconds and crawls, unarmed, until it roots again on the rime.`, run: () => g.issue({ k: 'pack', b: b.id }) };
      // a Rime Spire is where the Speaker calls the Mouth's Hand down
      if (!out[7] && b.faction === 'rime' && b.key === 'tower') {
        const fav = Math.floor(g.rime.favour[p.team]);
        out[7] = { icon: glyph('hand'), title: "Call the Overmaw's Hand", key: 'H', enabled: fav >= 100, reason: fav < 100 ? `The Thinning stands at ${fav} of 100` : undefined, desc: "The sky splits over this spire for all to see, and five seconds later the Hand comes down. It takes a foe every five seconds, stands only on rime, and burns in a ley storm.", run: () => g.issue({ k: 'callHand', b: b.id }) };
      }
      // a Council Cistern or Wellhouse fabricates aether out of gold, at a poor rate
      if (!out[7] && b.faction === 'well' && (b.key === 'leywell' || isSeat(b.key)) && b.built) {
        const on = isRefining(b);
        out[7] = { icon: glyph('harvest'), title: on ? 'Stop fabricating' : 'Fabricate', key: 'F', enabled: true, desc: `Turns ${REFINE.gold} gold into ${REFINE.aether} aether every second while the gold lasts. ${on ? 'Fabricating now.' : 'Gold is never dead to the Council; aether stays dear.'}`, run: () => g.issue({ k: 'refine', b: b.id, on: on ? 0 : 1 }) };
      }
      const last = bs.reduce((a, x) => (x.queue.length > a.queue.length ? x : a), b);
      if (last.queue.length) out[8] = cancel(() => g.issue({ k: 'unqueue', b: last.id, i: last.queue.length - 1 }), 'Cancel last order');
      else if (b.def.trains) out[8] = { icon: glyph('rally'), title: 'Set rally point', key: 'Y', enabled: true, run: () => this.input.setMode({ kind: 'rally' }), desc: 'Or right-click the ground.' };
      // the Town Sentry's bell: Villeins in, and out again
      if (b.faction === 'crown' && b.def.seat) out[6] = { icon: glyph('bell'), title: b.inside ? 'Ring the All-Clear' : 'Ring the Bell', key: 'Q', enabled: true, run: () => g.issue({ k: 'bell', b: b.id }), desc: b.inside ? `${b.inside} Villeins inside, each an arrow more. Ring again and they go back to work.` : `Every Villein within ${BELL.reach} tiles runs inside, and the Town Sentry shoots an arrow more for each.` };
      else if (b.def.crew) out[6] = { icon: glyph('return'), title: 'Release crew', key: 'Q', enabled: b.inside > 0, reason: b.inside ? undefined : 'No one is working here', run: () => g.issue({ k: 'release', b: b.id }), desc: `Workers inside: ${b.inside} of ${b.def.crew}. Right-click it with workers to staff it.` };
      return out;
    }

    // Stop goes to everyone; the rest of the card is the active type's in a mixed selection (Tab)
    const all = sel.filter((e): e is Unit => e instanceof Unit);
    const units = this.input.activeUnits();
    const workers = units.filter((u) => u.isWorker);
    if (this.submenu && this.submenu !== 'larvae' && workers.length) {
      const list: BuildingKey[] = BUILD_MENU[f][this.submenu];
      list.forEach((k, i) => {
        const d = buildingDef(f, k);
        const missing = p.missing(d.requires);
        out[i] = {
          icon: cmdIcon('building', k, f, g.localTeam),
          title: `Build ${buildingName(f, k, p.researched)}`,
          key: hotkeyFor(BUILDING_NAMES[f][k], out),
          cost: d.cost,
          desc: buildingDesc(k, f),
          enabled: missing.length === 0,
          reason: missing.length ? `Requires ${missing.map((m) => nameOf(f, m)).join(', ')}` : undefined,
          run: () => this.input.setMode({ kind: 'build', key: k }),
        };
      });
      out[8] = cancel(() => {
        this.submenu = null;
        this.cardKey = '';
      });
      return out;
    }
    const fighters = units.filter((u) => u.def.basic + u.def.piercing > 0);
    out[0] = { icon: glyph('move'), title: 'Move', key: orderKey('move'), enabled: true, run: () => this.input.setMode({ kind: 'move' }) };
    out[1] = { icon: glyph('stop'), title: 'Stop', key: orderKey('stop'), enabled: true, run: () => g.issue({ k: 'stop', u: all.map((u) => u.id) }) };
    if (fighters.length) {
      out[2] = { icon: glyph('attack'), title: 'Attack', key: orderKey('attack'), enabled: true, run: () => this.input.setMode({ kind: 'attack' }) };
      out[3] = { icon: glyph('patrol'), title: 'Patrol', key: orderKey('patrol'), enabled: true, run: () => this.input.setMode({ kind: 'patrol' }) };
      // like Stop, it reaches every fighter selected, not only the kind the card shows
      out[4] = { icon: glyph('stand'), title: 'Stand Ground', key: orderKey('stand'), enabled: true, run: () => g.issue(orderCmd(all.filter((u) => u.def.basic + u.def.piercing > 0), { type: 'standGround' })) };
    }
    if (workers.length && workers.length === units.length) {
      out[3] = { icon: glyph('repair'), title: 'Repair', key: 'R', enabled: true, run: () => this.input.setMode({ kind: 'repair' }) };
      out[4] = { icon: glyph('harvest'), title: 'Raise Works', key: 'H', enabled: true, desc: 'Pick a gold vein or ley stones to raise mine works or a well there.', run: () => this.input.setMode({ kind: 'harvest' }) };
      // a Gnash Drudge seeds blossoms and captures; the Yurt's sidebar builds the rest (Gnash.ts)
      if (f === 'horn') out[4] = { icon: glyph('harvest'), title: 'Seed a Bitter Blossom', key: 'H', enabled: true, desc: `Pick a gold vein: its gold pours out as Bitterium for the Hogvesters. Right-click a foe building under ${GNASH.capture * 100}% health to capture it (the Drudge is spent).`, run: () => this.input.setMode({ kind: 'harvest' }) };
      else {
        out[6] = { icon: glyph('build'), title: 'Build Basic Structure', key: 'B', enabled: true, run: () => this.openSub('basic') };
        out[7] = { icon: glyph('build2'), title: 'Build Advanced Structure', key: 'V', enabled: true, run: () => this.openSub('advanced') };
      }
    }
    if (units.some((u) => u.key === 'siege')) out[5] = { icon: glyph('ground'), title: 'Attack Ground', key: 'G', enabled: true, run: () => this.input.setMode({ kind: 'ground' }) };
    // the Company's Powder Carts lay a barrage past their range (Company.ts)
    const carts = units.filter((u) => u.key === 'siege' && u.faction === 'coin');
    if (!out[6] && carts.length) {
      const wait = Math.min(...carts.map((u) => g.companies.company.reload(u)));
      out[6] = { icon: glyph('barrage'), title: 'Barrage', key: 'B', cost: { gold: 0, oil: ZERO.barrage.cost }, enabled: wait <= 0, cd: wait / ZERO.barrage.every, reason: wait > 0 ? `Reloading (${Math.ceil(wait)} s)` : undefined, desc: `Halts, unlimbers and lobs ${ZERO.barrage.shells} shells round a spot up to ${ZERO.barrage.reach} tiles off, seen or not. Moving it off stops the rest. Once every ${ZERO.barrage.every} s, for ${ZERO.barrage.cost} Munitions.`, run: () => this.input.setMode({ kind: 'barrage' }) };
    }
    if (units.some((u) => u.def.explodes)) out[5] = { icon: glyph('bomb'), title: 'Detonate', key: 'E', enabled: true, desc: 'Burst right here, taking whatever is near with it.', run: () => g.issue({ k: 'explode', u: units.filter((u) => u.def.explodes).map((u) => u.id) }) };
    // the Speaker's Slap: the Rimebound hurry, for a little blood
    if (!out[5] && units.every((u) => u.faction === 'rime' && u.domain === 'land')) out[5] = { icon: glyph('slap'), title: 'Slap', key: 'L', enabled: units.some((u) => g.rime.slapReady(u)), cd: Math.min(...units.map((u) => g.rime.slapLeft(u))) / RIME.slap.cooldown, reason: 'Still smarting', desc: 'Half again as fast for five seconds, for a twentieth of its health. Each can be slapped once every twenty seconds.', run: () => g.issue({ k: 'slap', u: units.map((u) => u.id) }) };
    const camp = units.length === 1 ? g.companies.cargo(units[0]) : null;
    if (camp) {
      // (an ancient's own spell, Eat a Tree, keeps the spell slots)
      const wild = units[0].faction === 'wild',
        rime = units[0].faction === 'rime';
      const desc = wild ? 'Pick a spot: the ancient walks there and roots again in five seconds.' : rime ? `Pick a spot on the rime: it crawls there and roots again in ${CRAWL.unpack} seconds.` : 'Pick a spot: the wagon drives there and the camp stands again in ten seconds.';
      out[wild ? 5 : 6] = { icon: cmdIcon('building', camp, f, g.localTeam), title: wild || rime ? `Root the ${BUILDING_NAMES[f][camp]}` : `Set up the ${BUILDING_NAMES[f][camp]}`, key: 'U', enabled: true, desc, run: () => this.input.setMode({ kind: 'build', key: camp }) };
    }
    // a Whisp spends itself in a burst (one at a time: the build buttons keep the spell slots)
    const whisp = workers.find((w) => w.spellList().includes('detonate'));
    if (!out[5] && whisp) out[5] = { icon: glyph('detonate'), title: SPELL_NAMES.detonate, key: 'E', desc: SPELL_DESC.detonate, enabled: true, run: () => g.issue({ k: 'order', u: [whisp.id], o: { type: 'cast', spell: 'detonate', x: whisp.pos.x, z: whisp.pos.z } }) };
    // the Company of Zeroes fall back home: quicker, half of every blow, and they refill there (Company.ts)
    const runners = units.filter((u) => u.faction === 'coin' && u.domain === 'land' && u.key !== 'camp');
    if (runners.length && runners.length === units.length && !out[7] && units.some((u) => g.companies.company.squadOf(u))) {
      const held = g.companies.company.hold[g.localTeam];
      out[7] = { icon: glyph('hold'), title: held ? 'Buy reinforcements again' : 'Hold reinforcements', key: hotkeyFor('Reinforce', out), enabled: true, desc: held ? 'Every short squad is holding its gold: no man is bought back. Let it go.' : 'Short squads buy back their men beside a camp building, Nell or a Tallyman. Hold that, to save the gold for something dearer.', run: () => g.issue({ k: 'hold', on: held ? 0 : 1 }) };
    }
    if (!out[5] && runners.length && runners.length === units.length) out[5] = { icon: glyph('retreat'), title: 'Retreat', key: 'Z', enabled: true, desc: 'The whole squad runs home at four tenths more pace, taking half of every blow on the way, and buys back its lost men there.', run: () => g.issue({ k: 'retreat', u: runners.map((u) => u.id) }) };
    // a Whisp's burst has its slot above; a builder who casts more (Ashlar) still gets her spells
    const caster = units.find((u) => u.spellList().some((s) => !u.isWorker || s !== 'detonate'));
    if (caster) {
      caster.spellList().forEach((sk, i) => {
        const sp = SPELLS[sk];
        const learned = knowsSpell(caster, sk);
        const casters = units.filter((u) => u.spellList().includes(sk));
        const auto = casters.every((u) => u.autocast.has(sk));
        // a builder who casts (Ashlar) keeps her build menus: her spells take the gathering slots
        // (a fourth spell, the Defroster's Consume, takes the special slot)
        out[i > 2 ? 5 : (caster.isWorker ? 4 : 6) + i] = {
          icon: glyph(sk),
          title: SPELL_NAMES[sk],
          key: hotkeyFor(SPELL_NAMES[sk], out),
          desc: SPELL_DESC[sk],
          mana: { need: g.manaCost(sp.mana), have: caster.mana },
          cd: learned ? charging(caster.mana, g.manaCost(sp.mana)) : 0,
          enabled: learned && caster.mana >= g.manaCost(sp.mana),
          reason: !learned ? `Research ${SPELL_NAMES[sk]} at the ${BUILDING_NAMES[f][sk === 'heal' || sk === 'runes' ? 'chapel' : 'arcane']}` : caster.mana < g.manaCost(sp.mana) ? 'Too drained' : undefined,
          run: () => this.input.setMode({ kind: 'cast', spell: sk as SpellKey }),
          ...(sp.auto && { auto, alt: () => g.issue({ k: 'autocast', u: casters.map((u) => u.id), s: sk, on: auto ? 0 : 1 }) }),
        };
      });
    }
    // Captain Nell: her skills from slot 5 on, and a pick between two skills when she levels
    const nell = units.length === 1 && units[0].key === 'captain' && units[0].faction === 'coin' ? units[0] : null;
    if (nell) {
      for (let i = 5; i < 9; i++) out[i] = null;
      nell.spellList().forEach((sk, i) => {
        const sp = SPELLS[sk];
        out[5 + i] = { icon: glyph(sk), title: SPELL_NAMES[sk], key: hotkeyFor(SPELL_NAMES[sk], out), desc: SPELL_DESC[sk], mana: { need: g.manaCost(sp.mana), have: nell.mana }, cd: charging(nell.mana, g.manaCost(sp.mana)), enabled: nell.mana >= g.manaCost(sp.mana), reason: nell.mana < g.manaCost(sp.mana) ? 'Too drained' : undefined, run: () => this.input.setMode({ kind: 'cast', spell: sk }) };
      });
      const offer = g.companies.nell.offer(p.team);
      offer?.forEach((s, i) => {
        const r = g.companies.nell.rank(p.team, s);
        out[3 + i] = { icon: glyph(SKILLS[s].spell ?? 'skill'), title: `Learn ${SKILLS[s].name}${r ? ` (rank ${r + 1})` : ''}`, key: i ? 'J' : 'L', desc: SKILLS[s].desc, enabled: true, run: () => g.issue({ k: 'skill', s }) };
      });
    }
    // a Night Elm Druid of the Clause: bear shape and back (Elms.ts)
    const druids = units.filter((u) => u.faction === 'wild' && (u.key === 'melee' || u.key === 'bear'));
    if (druids.length && !out[6]) {
      const bear = druids.every((u) => u.key === 'bear');
      const err = bear ? null : g.elms.shiftError(druids.find((u) => u.key === 'melee')!);
      out[6] = { icon: glyph(bear ? 'druidshape' : 'bearshape'), title: bear ? 'Druid Shape' : 'Bear Shape', key: 'O', enabled: !err, reason: err ?? undefined, desc: bear ? 'Back to the druid in two seconds: quicker, and able to hide in the woods and the shade.' : 'Takes bear shape in two seconds: a thicker hide and a heavier paw, but slower, and too big to hide.', run: () => g.issue({ k: 'morph', u: druids.filter((u) => u.key === (bear ? 'bear' : 'melee')).map((u) => u.id) }) };
    }
    // the Rimeswarm: a cocoon into the next shape, and digging in
    if (units.length && units.every((u) => u.faction === 'rime')) {
      const k = units[0].key;
      const m = MORPHS[k];
      const shapers = m ? units.filter((u) => u.key === k && !(m.seer && u.seer)) : [];
      if (m && shapers.length && units.every((u) => u.key === k) && !out[6]) {
        const into = m.seer ? 'Oversneer' : unitName(f, m.into, p.researched);
        const missing = p.missing(m.requires);
        out[6] = { icon: glyph('morph'), title: `Morph into ${into}`, key: 'O', cost: m.cost, desc: `Spins an icy cocoon for ${m.time} seconds and comes out a${/^[AEIOU]/.test(into) ? 'n' : ''} ${into}. It can't move or strike meanwhile, and blows on it are halved.`, enabled: !missing.length, reason: missing.length ? `Requires ${missing.map((r) => nameOf(f, r)).join(', ')}` : undefined, run: () => g.issue({ k: 'morph', u: shapers.map((u) => u.id) }) };
      }
      const diggers = units.filter((u) => g.swarm.canBurrow(u));
      if (diggers.length && !out[7]) {
        const up = diggers.every((u) => u.burrowed);
        out[7] = { icon: glyph('burrow'), title: up ? 'Unburrow' : 'Burrow', key: 'D', enabled: true, desc: up ? 'Come up. A move order brings them up too.' : `Dig in: ${BURROWED}`, run: () => g.issue({ k: 'burrow', u: diggers.map((u) => u.id), on: up ? 0 : 1 }) };
      }
    }
    // the Supreme Council's Fat Golem builds as it walks (Foundry.ts)
    const golem = units.length === 1 && units[0].key === 'golem' && units[0].faction === 'well' ? units[0] : null;
    if (golem) {
      FOUNDRY.trains.forEach((uk, i) => {
        const d = unitDef(f, uk);
        const why = foundryError(golem, uk);
        out[5 + i] = { icon: cmdIcon('unit', uk, f, g.localTeam), title: `Build ${unitName(f, uk, p.researched)}`, key: hotkeyFor(unitName(f, uk, p.researched), out), cost: d.cost, supply: d.food, desc: `${unitDesc(f, uk)} The golem builds it on the move, paying as it goes.`, enabled: !why, reason: why ?? undefined, run: () => g.issue({ k: 'foundry', u: golem.id, key: uk }) };
      });
      if (foundryOf(golem).length) out[8] = cancel(() => g.issue({ k: 'foundry', u: golem.id }), 'Cancel last order');
    }
    return out;
  }

  private openSub(s: 'basic' | 'advanced' | 'larvae') {
    this.submenu = s;
    this.cardKey = '';
    this.cmds = applyGrid(this.buildCmds());
    this.game.sound.play('click');
  }

  private queue(b: Building, kind: 'unit' | 'research' | 'upgrade', key: UnitKey | ResearchKey | BuildingKey) {
    const alt = this.input.ownBuildings().filter((x) => x !== b && x.built).map((x) => x.id);
    const free = [b, ...this.input.ownBuildings()].some((x) => x.built && !x.queueError(kind, key));
    const err = (free ? null : b.queueError(kind, key)) ?? this.game.issue(alt.length ? { k: 'queue', b: b.id, kind, key, alt } : { k: 'queue', b: b.id, kind, key });
    if (err) {
      this.message(err, 'warn');
      this.game.sound.play('error');
    } else this.game.sound.play('click');
    this.cardKey = '';
  }

  private click(i: number) {
    const c = this.cmds[i];
    if (!c) return;
    if (!c.enabled) {
      if (c.reason) this.message(c.reason, 'warn');
      this.game.sound.play('error');
      return;
    }
    if (c.cost) {
      const lack = this.me.lacking(c.cost);
      if (lack) {
        this.message(notEnough(this.me.faction, lack), 'warn');
        this.game.sound.play('error');
        return;
      }
    }
    this.game.sound.play('click');
    c.run();
    this.cardKey = '';
    this.renderCard();
  }

  /**
   * Nothing selected: the card holds the town-wide shortcuts (WC3's idle-worker button, SC2's select
   * army). Each only selects and looks, which is this player's own view, not a command to the sim.
   */
  private idleCmds(out: (Cmd | null)[]): (Cmd | null)[] {
    const g = this.game,
      p = this.me,
      f = p.faction;
    // the idle-worker and army keys live in Input ('.' and F2); these buttons are the same actions
    const idle = this.input.idleWorkers();
    const army = p.units.filter((u) => !u.dead && !u.hidden && !u.isWorker && u.key !== 'wagon' && u.def.basic + u.def.piercing + (u.def.mana ?? 0) > 0);
    const seat = p.buildings.find((b) => !b.dead && (b.key === 'castle' || b.key === 'keep' || b.key === 'hall'));
    const look = (list: Entity[]) => {
      this.input.setSelection(list);
      this.input.centerOn(list);
    };
    const workerName = unitName(f, 'worker', p.researched);
    out[0] = {
      icon: cmdIcon('unit', 'worker', f, g.localTeam),
      title: `Idle ${workerName}`,
      key: keyLabel(bound('idle')),
      desc: idle.length ? `${idle.length} idle. Selects the next one and looks at it.` : `Every ${workerName.toLowerCase()} is at work.`,
      enabled: idle.length > 0,
      reason: 'No idle workers',
      count: idle.length,
      run: () => this.input.selectIdleWorker(false),
    };
    out[1] = {
      icon: cmdIcon('unit', 'melee', f, g.localTeam, 'lg', trainedLook(f, 'melee', p.researched)),
      title: 'Select army',
      key: keyLabel(bound('army')),
      desc: army.length ? `All ${army.length} of your fighting units. Twice to go to them.` : 'You have no army yet.',
      enabled: army.length > 0,
      reason: 'No army yet',
      count: army.length,
      run: () => this.input.selectArmy(),
    };
    if (seat)
      out[2] = {
        icon: cmdIcon('building', seat.key, f, g.localTeam),
        title: `Select ${seat.name}`,
        key: 'H',
        desc: 'Your seat: train workers and raise its tier here.',
        enabled: true,
        run: () => look([seat]),
      };
    // a worker to build with, even when every one is in a crew (an opening that staffed the works had no way to a House)
    if (f !== 'horn' && p.units.some((u) => u.isWorker && !u.dead && !u.def.hero)) {
      const why = 'Picks a worker, calling one out of a crew if none is outside, and opens what it can build.';
      out[6] = { icon: glyph('build'), title: 'Build Basic Structure', key: 'B', enabled: true, desc: why, run: () => this.buildWith('basic') };
      out[7] = { icon: glyph('build2'), title: 'Build Advanced Structure', key: 'V', enabled: true, desc: why, run: () => this.buildWith('advanced') };
    }
    const alert = this.input.alerts.list.length > 0;
    out[3] = {
      icon: glyph('ground'),
      title: 'Last alert',
      key: keyLabel(bound('alert')) === 'Space' ? 'Spc' : keyLabel(bound('alert')),
      desc: alert ? 'Look at the latest attack or finished work. Again for the one before.' : 'No alerts lately.',
      enabled: alert,
      reason: 'No alerts lately',
      run: () => this.input.jumpToAlert(),
    };
    return out;
  }

  /** A worker called out of a crew to build, picked up once it is outside (at once in single player, a few frames on online). */
  private calling: { id: number; sub: 'basic' | 'advanced' } | null = null;

  /** Nothing selected, B or V: the idle worker nearest the view (else any outside), else one called out of the nearest crew. */
  private buildWith(sub: 'basic' | 'advanced') {
    const g = this.game,
      p = this.me,
      at = g.rig.focus;
    const near = <T extends Entity>(list: T[]) => list.reduce<T | null>((a, e) => (!a || e.pos.distanceToSquared(at) < a.pos.distanceToSquared(at) ? e : a), null);
    const out = p.units.filter((u) => u.isWorker && !u.dead && !u.hidden && !u.def.hero);
    const w = near(out.filter((u) => u.order.type === 'idle')) ?? near(out);
    if (w) return this.takeBuilder(w, sub);
    const works = near(p.buildings.filter((b) => !b.dead && b.def.crew && b.inside > 0));
    // release lets out the first of its crew in the side's roster: that one
    const crew = works && p.units.find((u) => !u.dead && u.inside === works);
    if (!works || !crew) {
      this.message(`No ${unitName(p.faction, 'worker', p.researched)} to build with`, 'warn');
      return this.game.sound.play('error');
    }
    g.issue({ k: 'release', b: works.id, n: 1 });
    this.calling = { id: crew.id, sub };
    this.pickUpCalled();
  }

  private pickUpCalled() {
    const c = this.calling;
    const u = c && this.me.units.find((x) => x.id === c.id);
    if (!c || !u || u.dead) return void (this.calling = null);
    if (u.hidden) return;
    this.calling = null;
    this.takeBuilder(u, c.sub);
  }

  private takeBuilder(w: Unit, sub: 'basic' | 'advanced') {
    this.input.setSelection([w]);
    this.input.centerOn([w]);
    this.game.say(w, 'select');
    this.openSub(sub);
  }

  /** Watching: a button per side to look at its seat (its number key does the same), then the next side. */
  private sideCmds(out: (Cmd | null)[]): (Cmd | null)[] {
    const g = this.game;
    g.players.slice(0, 8).forEach((p, i) => {
      out[i] = {
        icon: crest(p.faction, p.team),
        title: `Watch the ${sideShort(g, p)}`,
        key: String(i + 1),
        desc: p.defeated ? 'Beaten.' : `Look at their seat, and show their purse and work on the board.`,
        enabled: !p.defeated,
        reason: p.defeated ? 'Out of the battle' : undefined,
        on: p.team === this.watchedTeam,
        run: () => this.watchSide(p.team),
      };
    });
    if (g.players.length < 9) out[8] = { icon: glyph('ground'), title: 'Next side', key: 'N', desc: 'The next side still standing.', enabled: true, run: () => this.nextSide() };
    return out;
  }

  private renderCard() {
    this.cmds = applyGrid(this.buildCmds());
    // the sweep moves on its own: a style write, not a rebuild (24 steps a turn)
    for (let i = 0; i < 9; i++) {
      const v = String(Math.ceil(Math.max(0, Math.min(1, this.cmds[i]?.cd ?? 0)) * 24) / 24);
      const b = this.cardBtns[i];
      if (b.dataset.cd !== v) {
        b.dataset.cd = v;
        b.style.setProperty('--cd', v);
        b.classList.toggle('cooling', v !== '0');
      }
    }
    const key = this.cmds.map((c) => (c ? c.title + c.enabled + (c.level ?? '') + (c.auto ?? '') + (c.on ?? '') + (c.count ?? '') : '-')).join('|') + this.me.gold + this.me.oil;
    if (key === this.cardKey) return;
    this.cardKey = key;
    this.card.classList.toggle('idle', this.cmds.every((c) => !c));
    this.cmds.forEach((c, i) => {
      const b = this.cardBtns[i];
      if (!c) {
        b.className = 'cmd empty';
        b.innerHTML = '';
        delete b.dataset.cmd;
        return;
      }
      // tests find buttons by title
      b.dataset.cmd = c.title;
      const lack = c.cost ? this.me.lacking(c.cost) : null;
      b.className = `cmd${c.enabled ? '' : ' disabled'}${lack ? ' poor' : ''}${c.auto ? ' auto' : ''}${c.on ? ' on' : ''}${b.dataset.cd !== '0' ? ' cooling' : ''}`;
      // can't afford it: the price it lacks, in red across the button's foot (AoE IV's red cost)
      const need = lack && c.cost && c.enabled ? `<span class="need"><i>${RES_ICON[lack]}</i>${c.cost[lack]}</span>` : '';
      b.innerHTML = `<img src="${c.icon}" draggable="false"/><kbd${c.key.length === 1 && !/\w/.test(c.key) ? ' class="punct"' : ''}>${keyText(c.key)}</kbd>${c.count ? `<b class="count">${c.count}</b>` : ''}${need}`;
    });
    if (this.hoverCmd) {
      const idx = this.cardBtns.findIndex((b) => b.matches(':hover'));
      this.hoverCmd = idx >= 0 ? this.cmds[idx] : null;
    }
    this.renderStatus();
  }

  private renderStatus() {
    const c = this.hoverCmd;
    if (!c) {
      const m = this.input.mode;
      this.status.innerHTML = m ? `<b>${modeText(m)}</b><span class="hint">Left-click to choose · right-click or Esc to cancel</span>` : '';
      this.status.classList.toggle('show', !!m);
      return;
    }
    const p = this.me;
    const supply = c.supply ? `<span class="c${p.foodUsed + c.supply > p.foodCap ? ' short' : ''}"><i>${RES_ICON.food}</i>${c.supply}</span>` : '';
    const mana = c.mana ? `<span class="c${c.mana.have < c.mana.need ? ' short' : ''}" title="The caster's aether"><i>${RES_ICON.oil}</i>${c.mana.need}</span>` : '';
    const cost = c.cost ? costHtml(c.cost, p, supply + mana) : mana ? `<span class="cost">${mana}</span>` : '';
    const auto = c.alt ? `<span class="desc">Right-click to ${c.auto ? 'stop casting it by itself' : 'cast it by itself'}.</span>` : '';
    this.status.innerHTML = `<b>${c.title}</b> <kbd>${keyWord(keyText(c.key))}</kbd>${cost}${c.desc ? `<span class="desc">${c.desc}</span>` : ''}${auto}${!c.enabled && c.reason ? `<span class="why">${c.reason}</span>` : ''}`;
    this.status.classList.add('show');
  }

  // ---------------------------------------------------------------------------
  // Info panel

  /**
   * Big roster icons only while they fit beside the ledger and the production list. Called wherever
   * either changes (a check on the slow tick alone left the row overflowing under the list for a beat).
   */
  private fitRoster() {
    const roster = this.info.querySelector('.army');
    if (roster && !roster.classList.contains('compact') && roster.scrollWidth > roster.clientWidth) roster.classList.add('compact');
  }

  /**
   * Spectating with nothing selected: every side on one board (SC2's observer strip): crest, gold,
   * workers, army, supply, kills and what each is making now. The watched side's row is lit.
   */
  private renderObserver() {
    const g = this.game;
    const rows = g.players.map((p) => {
      let workers = 0,
        army = 0;
      const kinds = new Map<string, { u: Unit; n: number }>();
      for (const u of p.units) {
        if (u.dead) continue;
        // a worker inside a works is hidden but still at work
        if (u.isWorker) {
          workers++;
          continue;
        }
        if (u.hidden) continue;
        army++;
        const k = u.faction + u.key;
        const e = kinds.get(k);
        if (e) e.n++;
        else kinds.set(k, { u, n: 1 });
      }
      const forces = [...kinds.values()].sort((a, b) => b.n - a.n);
      const making = p.buildings.filter((b) => !b.dead && b.queue.length).slice(0, 5);
      return { p, cells: [Math.floor(p.gold), workers, army, `${p.foodUsed}/${p.foodCap}`, p.stats.kills], making, forces };
    });
    const key = 'obs' + this.watchedTeam + rows.map((r) => r.cells.join(',') + r.p.defeated + r.making.map((b) => b.queue[0].key).join(',') + r.forces.map((f) => f.n).join(',')).join('|');
    if (key === this.infoKey) return;
    this.infoKey = key;
    // each heading with a short form for the phone's narrow columns ("Workers" ran into "Army")
    const head = ['', 'Gold', 'Workers|Wkrs', 'Army', 'Supply|Sup', 'Slain', 'Making', 'Forces'];
    const icon = (b: Building) => {
      const q = b.queue[0];
      return jobIcon(q, b.faction, b.team as Side, 'sm', trainedLook(b.faction, q.key, g.players[b.team]?.researched));
    };
    this.info.innerHTML = `<div class="obs n${Math.min(rows.length, 5)}"><span class="obs-h">${head.map((h) => { const [l, sh] = h.split('|'); return sh ? `<i><span class="hl">${l}</span><span class="hs">${sh}</span></i>` : `<i>${l}</i>`; }).join('')}</span>${rows
      .map(
        ({ p, cells, making, forces }) =>
          `<span class="obs-r${p.team === this.watchedTeam ? ' on' : ''}${p.defeated ? ' out' : ''}" style="--team:${TEAM_CSS[p.team]}"><i class="obs-who"><img src="${crest(p.faction, p.team)}"/>${sideShort(g, p)}</i>${cells.map((c) => `<b>${c}</b>`).join('')}<i class="obs-mk">${making.map((b) => `<img src="${icon(b)}"/>`).join('')}</i><i class="obs-mk">${forces.map(({ u, n }) => `<img src="${cmdIcon('unit', u.key, u.faction, u.team as Side, 'sm')}"/><small>${n}</small>`).join('')}</i></span>`,
      )
      .join('')}</div>`;
  }

  private renderInfo() {
    const g = this.game;
    const sel = g.selection.filter((e) => !e.dead);
    if (!sel.length && g.opts.spectate) return this.renderObserver();
    if (!sel.length) {
      const p = this.me;
      const workers = p.units.filter((u) => !u.dead && u.isWorker).length;
      const army = p.units.filter((u) => !u.dead && !u.isWorker).length;
      const blds = p.buildings.filter((b) => !b.dead).length;
      const tierName = ['', BUILDING_NAMES[p.faction].hall, BUILDING_NAMES[p.faction].keep, BUILDING_NAMES[p.faction].castle][p.tier()];
      const seat = p.buildings.find((b) => !b.dead && b.built && (b.key === 'castle' || b.key === 'keep' || b.key === 'hall'));
      const key = `none${p.foodUsed}/${p.foodCap}${workers}${army}${blds}${p.units.length}:${seat?.id}:${p.stats.kills}/${p.stats.unitsLost}`;
      const m = Math.floor(g.time / 60),
        s = Math.floor(g.time % 60);
      const clock = `${m}:${String(s).padStart(2, '0')}`;
      if (key === this.infoKey) {
        const t = this.info.querySelector('.clock');
        if (t && t.textContent !== clock) t.textContent = clock;
        return;
      }
      this.infoKey = key;
      // the seat itself, alive in its frame, with the crest pinned to it; the bare crest once it falls
      this.info.innerHTML = `<div class="info-empty">${seat ? `<div class="portrait seat" style="--team:${TEAM_CSS[p.team]}"><i class="emblem crest"></i></div>` : `<div class="emblem ${p.faction} crest"></div>`}
        <div class="ledger">${(
          [
            ['Seat', tierName],
            ['Workers', workers],
            ['Warriors', army],
            ['Buildings', blds],
            ['Supply', `${p.foodUsed} / ${p.foodCap}`],
            ['Slain / lost', `${p.stats.kills} / ${p.stats.unitsLost}`],
          ] as [string, string | number][]
        )
          .map(([k, v]) => `<span class="li${k === 'Supply' && p.foodUsed >= p.foodCap ? ' full' : ''}"><i>${k}</i><b>${v}</b></span>`)
          .join('')}</div>
        ${(() => {
          // one row of big icons, biggest kind first; fitRoster folds it to small ones only once it overflows
          // (six kinds went small at once and left most of the bar empty brick)
          // keyed by the unit's own people: a Monk's convert keeps its faction and has no art in ours
          const kinds = Object.entries(p.units.filter((u) => !u.dead && !u.hidden).reduce((a, u) => ((a[`${u.faction}:${u.key}`] = (a[`${u.faction}:${u.key}`] ?? 0) + 1), a), {} as Record<string, number>)).sort((a, b) => b[1] - a[1]);
          return `<div class="army">${kinds.map(([fk, n]) => { const [f, k] = fk.split(':') as [Faction, string]; return `<span title="${n} ${unitName(f, k as UnitKey, p.researched)}"><img src="${cmdIcon('unit', k, f, g.localTeam, 'lg', trainedLook(f, k, p.researched))}"/><b>${n}</b></span>`; }).join('')}</div>`;
        })()}</div>`;
      if (seat) {
        this.portrait.show(seat);
        this.info.querySelector('.portrait')!.appendChild(this.portrait.canvas);
      }
      this.fitRoster();
      return;
    }
    if (sel.length === 1) return this.renderSingle(sel[0]);
    // the type the card follows (Tab cycles it) is lit among the chips
    const active = this.input.activeKey();
    if (showsQueues(g, sel)) return this.renderQueues(sel, active);
    const key = 'multi' + active + sel.map((e) => `${e.id}:${sel.length <= WIDE_CHIPS && e instanceof Unit ? e.order.type + e.orderQueue.length + (e.target?.id ?? '') : ''}${Math.ceil((e.hp / e.maxHp) * 20)}:${(e as Unit).maxMana ? Math.ceil(((e as Unit).mana / (e as Unit).maxMana) * 10) : ''}${e instanceof Building && e.queue.length ? `q${e.queue[0].key}${Math.floor(e.queue[0].progress * 20)}` : ''}`).join(',');
    if (key === this.infoKey) return;
    this.infoKey = key;
    if (sel.length > 12) return this.renderGroups(sel);
    // the phone's console has no room for chips beside the group well (a Company squad's health went to a sliver)
    if (this.root.classList.contains('compact') && matchMedia(PHONE).matches) return this.renderSmallGroup(sel);
    // SC2's wireframes: each kind together, the biggest first, so a subgroup reads as one run of chips
    const types = this.input.selectionTypes();
    const rank = (e: Entity) => (e instanceof Unit && e.team === g.localTeam ? types.indexOf(e.key) : types.length);
    const chips = sel.slice().sort((a, b) => rank(a) - rank(b) || a.id - b.id);
    // one row of full chips while they fit beside the group well, else two rows of small ones
    const w = this.info.clientWidth;
    const room = w - Math.min(540, Math.max(440, w * 0.4)) - 16;
    const compact = sel.length * 76 > room;
    const wide = sel.length <= WIDE_CHIPS && sel.length * 204 <= room;
    this.info.innerHTML = `<div class="multi-wrap"><div class="multi-main">${this.multiHead(sel, active)}<div class="multi${compact ? ' compact' : wide ? ' wide' : ''}">${chips
      .map((e) => {
        const u = e as Unit;
        const f = e.hp / e.maxHp;
        const mana = u instanceof Unit && u.maxMana ? `<div class="bar chip-mana"><i style="width:${(u.mana / u.maxMana) * 100}%"></i></div>` : '';
        // several halls or barracks: what each is making, on its chip
        const q = e instanceof Building && e.team === g.localTeam ? e.queue[0] : undefined;
        const making = q ? `<img class="chip-q" src="${jobIcon(q, e.faction, e.team as Side, 'sm', trainedLook(e.faction, q.key, g.players[e.team]?.researched))}"/><div class="bar chip-prog"><i style="width:${q.progress * 100}%"></i></div>` : '';
        // a box-drag can catch a building with the units: draw it as one, not as a unit
        const words = wide ? `<div class="chip-words"><b>${e.name}</b><small>${Math.ceil(e.hp)} / ${e.maxHp}</small>${u instanceof Unit && u.team === g.localTeam ? `<span>${doing(u)}</span>` : ''}</div>` : '';
        return `<div class="chip${active && u.key === active ? ' active' : ''}${f < 0.34 ? ' low' : f < 0.67 ? ' hurt' : ''}" data-id="${e.id}" title="${e.name} · ${Math.ceil(e.hp)} / ${e.maxHp}"><img src="${cmdIcon(e instanceof Building ? 'building' : 'unit', u.key, u.faction, u.team as Side, compact ? 'sm' : 'lg', u instanceof Unit ? unitLook(u) : 0)}"/>${words}${making}<div class="bar chip-hp"><i style="width:${f * 100}%;background:${hpColor(f)}"></i></div>${mana}</div>`;
      })
      .join('')}</div></div>${kindWell(sel, active)}</div>`;
    this.info.querySelectorAll<HTMLElement>('.chip').forEach((el) => {
      el.onclick = (ev) => {
        const e = sel.find((s) => s.id === Number(el.dataset.id));
        if (e) this.pickChip(sel, (s) => s === e, (s) => sameKind(s, e), ev);
      };
    });
  }

  /**
   * A chip clicked (SC2's wireframes): that one alone; Shift drops it; Ctrl keeps only its kind;
   * Ctrl+Shift drops its kind. `one` and `kind` say which of the selection the chip stands for.
   */
  private pickChip(sel: Entity[], one: (e: Entity) => boolean, kind: (e: Entity) => boolean, ev: MouseEvent) {
    const ctrl = ev.ctrlKey || ev.metaKey;
    const next = ctrl && ev.shiftKey ? sel.filter((s) => !kind(s)) : ctrl ? sel.filter(kind) : ev.shiftKey ? sel.filter((s) => !one(s)) : sel.filter(one);
    this.game.sound.play('click');
    this.input.setSelection(next);
  }

  /** "10 selected", and in a mix the kind the card follows, with the key that moves it on. */
  private multiHead(sel: Entity[], active: string | null) {
    if (!active) return `<div class="multi-head">${sel.length} selected</div>`;
    let n = 0,
      name = '';
    for (const e of sel)
      if (e instanceof Unit && e.key === active) {
        n++;
        name = e.name;
      }
    return `<div class="multi-head">${sel.length} selected <span class="sub-on">${n} ${name}</span> <span class="sub-key"><kbd>${keyWord(keyLabel(bound('cycle')))}</kbd> next kind</span></div>`;
  }

  /** A small group on the narrow console: one card as a single unit's, named for its count and kind, its health pooled. */
  private renderSmallGroup(sel: Entity[]) {
    const g = this.game;
    const lead = sel[0];
    const { hp, max, kinds, stats } = groupSums(sel);
    const f = max ? hp / max : 0;
    const name = kinds.length === 1 ? `${sel.length} ${lead.name}` : `${sel.length} selected`;
    this.portrait.show(lead);
    this.info.innerHTML = `<div class="single group"><div class="portrait" style="--team:${TEAM_CSS[lead.team]}"></div><div class="who"><div class="name" title="${name} · ${ownerOf(g, lead)}"><span class="nm">${name}</span><span class="owner">${ownerOf(g, lead)}</span></div><div class="bar hp"><i style="width:${f * 100}%;background:${hpColor(f)}"></i><span>${Math.ceil(hp)} / ${max}</span></div></div>${stats}</div>`;
    this.info.querySelector('.portrait')!.appendChild(this.portrait.canvas);
  }

  /** Several of our buildings at work: each one's whole queue (SC2's), so any order can be cancelled from here. */
  private renderQueues(sel: Building[], active: string | null) {
    const key = queuesKey(sel) + active + sel.map((b) => Math.ceil((b.hp / b.maxHp) * 20)).join(',');
    if (key === this.infoKey) return;
    this.infoKey = key;
    this.info.innerHTML = `<div class="multi-wrap"><div class="multi-main">${this.multiHead(sel, active)}${queueRows(this.game, sel)}</div>${kindWell(sel, active)}</div>`;
    this.info.querySelectorAll<HTMLElement>('.q-it').forEach((el) => {
      el.onclick = () => {
        this.game.issue({ k: 'unqueue', b: Number(el.dataset.b), i: Number(el.dataset.i) });
        this.cardKey = '';
      };
    });
    this.info.querySelectorAll<HTMLElement>('.q-b').forEach((el) => {
      el.onclick = (ev) => {
        const id = Number(el.dataset.b);
        this.pickChip(sel, (e) => e.id === id, (e) => e.id === id, ev);
      };
    });
  }

  /** A big selection: one chip per unit type, with its count and pooled health. */
  private renderGroups(sel: Entity[]) {
    const active = this.input.activeKey();
    const groups = new Map<string, Unit[]>();
    for (const e of sel) {
      const u = e as Unit;
      const k = `${u.faction}:${u.key}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(u);
    }
    const list = [...groups.values()].sort((a, b) => b.length - a.length);
    // the kinds go to two rows of small chips once a row of full ones would wrap out of the bar
    const w = this.info.clientWidth;
    const compact = list.length * 112 > w - Math.min(540, Math.max(440, w * 0.4)) - 16;
    this.info.innerHTML = `<div class="multi-wrap"><div class="multi-main">${this.multiHead(sel, active)}<div class="multi groups${compact ? ' compact' : ''}">${list
      .map((us, i) => {
        const u = us[0];
        const f = us.reduce((a, x) => a + x.hp, 0) / us.reduce((a, x) => a + x.maxHp, 0);
        return `<div class="chip group${active && u.key === active ? ' active' : ''}${f < 0.34 ? ' low' : f < 0.67 ? ' hurt' : ''}" data-i="${i}" title="${us.length} ${u.name} · click: only these, Shift: drop them"><img src="${cmdIcon(u instanceof Building ? 'building' : 'unit', u.key, u.faction, u.team as Side, 'lg', u instanceof Unit ? unitLook(u) : 0)}"/><b>${us.length}</b><div class="bar chip-hp"><i style="width:${f * 100}%;background:${hpColor(f)}"></i></div></div>`;
      })
      .join('')}</div></div>${kindWell(sel, active)}</div>`;
    this.info.querySelectorAll<HTMLElement>('.chip.group').forEach((el) => {
      el.onclick = (ev) => {
        // a chip here is a whole kind: a click keeps it, Shift drops it
        const us = new Set<Entity>(list[Number(el.dataset.i)]);
        this.pickChip(sel, (s) => us.has(s), (s) => us.has(s), ev);
      };
    });
  }

  private renderSingle(e: Entity) {
    const g = this.game;
    const own = e.team === g.localTeam;
    const hpF = e.hp / e.maxHp;
    const owner = ownerOf(g, e);
    // `extra` goes under the name (stats, blurb); `side` is the right-hand column (progress, queue, mana, cargo)
    let extra = '',
      stats = '',
      side = '';
    if (e instanceof Unit) {
      stats = statsOf(e);
      if (e.maxMana) side += `<div class="mana"><small>Aether ${Math.floor(e.mana)} / ${e.maxMana}</small><div class="bar mana-bar"><i style="width:${(e.mana / e.maxMana) * 100}%"></i></div></div>`;
      if (e.bloodrageUntil > g.time) side += `<div class="buff">Bloodrage!</div>`;
      if (e.ward > 0 && e.wardUntil > g.time) side += `<div class="buff">Warded: ${Math.ceil(e.ward)}</div>`;
      if (e.key === 'hogvester' && own) side += `<div class="carry">Bitterium aboard <b>${Math.floor(g.gnash.load(e))} / ${GNASH.hog.load}</b> <i>${RES_ICON.gold}</i></div>`;
      if (e.key === 'pedlar') extra += pedlarSide(g, e);
      const forging = own && e.key === 'golem' ? foundryOf(e) : [];
      if (forging.length) side += `<div class="prog"><small>Building ${unitName(e.faction, forging[0].key, this.me.researched)}</small><div class="bar prog-bar"><i style="width:${forging[0].progress * 100}%"></i></div></div><div class="queue">${forging.map((it, i) => `<img class="${i ? 'q-next' : 'q-now'}" src="${cmdIcon('unit', it.key, e.faction, g.localTeam, i ? 'sm' : 'lg')}"/>`).join('')}</div>`;
      // a Free Company soldier's rank; the captain's level and what she carries
      // (the badge over the head, the same art: render/CompanyView.ts)
      if (e.rank) side += `<div class="buff"><img class="rank-badge" src="${rankBadgeUrl(e.rank)}" alt="">${RANKS[e.rank].name}${e.key === 'captain' ? ` · level ${g.companies.nell.of(e.team as Team)?.level ?? 1}` : ''}</div>`;
      const held = g.items.of(e);
      if (held.length) side += `<div class="carry">${held.map((k) => ITEMS[k].name).join(' · ')}</div>`;
      if (own && e.key !== 'critter') side = doingHtml(e) + side;
    } else {
      const b = e as Building;
      if (b.built && b.team === g.localTeam && !powered(b)) side += `<div class="buff off-grid">${offGridLine(b)}</div>`;
      if (b.key === 'post' && !g.opts.spectate) extra += postSide(g);
      if (b.key === 'altar' && !g.opts.spectate) extra += altarSide(g);
      // (the Company raises no works or wells: it stakes the site with a squad)
      // (a carrying people's workers dig the vein itself: Carry.ts)
      const raise = (k: 'mineworks' | 'leywell') =>
        this.me.faction === 'coin' ? 'stake it with a squad' : k === 'mineworks' && CARRY[this.me.faction] ? `send ${unitName(this.me.faction, 'worker')}s to mine it` : `raise ${BUILDING_NAMES[this.me.faction][k]} here`;
      // a Bright Seam (Seams.ts) pays half again a load
      if (b.key === 'goldmine' && b.gold > 0 && seamYield(g, b) > 1) side += `<div class="carry">Bright Seam: <b>×${SEAM.yield}</b> a load, so it runs dry sooner</div>`;
      if (b.key === 'goldmine') side += b.gold > 0 ? `<div class="carry">Gold left <b>${Math.ceil(b.gold)}</b>: ${raise('mineworks')} <i>${RES_ICON.gold}</i></div>` : `<div class="carry">Worked out: nothing left to raise works on</div>`;
      else if (b.key === 'leystone') side += `<div class="carry">Ley stones: ${raise('leywell')} <i>${RES_ICON.oil}</i></div>`;
      else if (!b.built) side += `<div class="prog"><small>Under construction ${Math.floor(b.progress * 100)}%</small><div class="bar prog-bar"><i style="width:${b.progress * 100}%"></i></div></div>`;
      // (a works yields; the Town Sentry's crew is a garrison, and its training queue shows below)
      else if (b.def.crew && (b.def.yields || b.def.crewYield)) {
        // crew and what the works yields right now
        const y = b.def.yields ?? {},
          cy = b.def.crewYield ?? {};
        const gold = (y.gold ?? 0) + (cy.gold ?? 0) * b.inside,
          ae = (y.oil ?? 0) + (cy.oil ?? 0) * b.inside;
        side += `<div class="carry">Crew <b>${b.inside} / ${b.def.crew}</b> · yields <b>${gold ? `${gold} gold` : `${ae.toFixed(1)} aether`}</b>/s</div>`;
        // a works draws its vein down: what's left, and roughly how long that lasts at this crew
        if (b.key === 'mineworks') side += `<div class="carry${b.gold <= VEIN.warn ? ' thin' : ''}">Gold left <b>${Math.ceil(b.gold)}</b>${gold ? ` · about ${Math.ceil(b.gold / gold / 60)} min` : ''} <i>${RES_ICON.gold}</i></div>`;
      }
      else if (own && b.queue.length) {
        const q = b.queue[0];
        // the sim holds a unit that hasn't started while there's no supply for it (Building.updateQueue): say so
        const stalled = q.kind === 'unit' && !q.started && this.me.foodUsed + UNITS[q.key as UnitKey].food > this.me.foodCap;
        const fix = stalled ? supplyRemedy(this.me.faction) : '';
        const label = stalled ? `No supply: ${fix[0].toLowerCase()}${fix.slice(1)}` : q.kind === 'unit' ? `${g.swarm.isMaw(b) ? 'Hatching' : 'Training'} ${unitName(b.faction, q.key as UnitKey, this.me.researched)}` : q.kind === 'research' ? `Researching ${RESEARCH_NAMES[tableOf(b.faction)][q.key as ResearchKey]}` : `Upgrading to ${BUILDING_NAMES[tableOf(b.faction)][q.key as BuildingKey]}`;
        // the order in hand large with its progress beside it, the ones waiting behind it small under that (SC2's);
        // held for supply, the bar gives way to the reason in red
        const img = (i: number) => `<img data-i="${i}" class="${i ? 'q-next' : 'q-now'}" title="Cancel" src="${jobIcon(b.queue[i], b.faction, g.localTeam, i ? 'sm' : 'lg', trainedLook(b.faction, b.queue[i].key, this.me.researched))}"/>`;
        side += `<div class="prog job${stalled ? ' stalled' : ''}"><div class="queue job-now">${img(0)}</div><div class="job-t"><small${stalled ? ' class="job-block"' : ''}>${label}</small>${stalled ? '' : `<div class="bar prog-bar"><i style="width:${q.progress * 100}%"></i></div>`}</div>${b.queue.length > 1 ? `<div class="queue job-next">${b.queue.slice(1).map((_, i) => img(i + 1)).join('')}</div>` : ''}</div>`;
      }
      if (own && b.built && b.key === 'arcane' && b.faction === 'crown') side = `<div class="carry">Relics <b>${relicsAt(g, b)}</b> · ${(relicsAt(g, b) * RELIC.gold).toFixed(2)} gold/s</div>` + side;
      if (own && b.built && b.key === 'wardstone' && b.faction === 'well') side = `<div class="carry">Ward <b>${Math.floor(b.shield)} / ${WARD.pool}</b></div>` + side;
      if (own && b.built && g.swarm.isMaw(b)) side = `<div class="carry">Larvae <b>${Math.max(0, b.larvae)} / ${SWARM.larvae.max}</b> · cocoons <b>${b.queue.filter((q) => q.kind === 'unit' && q.started).length}</b></div>` + side;
      if (b.team !== NEUTRAL && b.built) stats = statsOf(b);
    }
    const full = e instanceof Unit ? (e.key === 'critter' ? UNIT_DESC[e.key] : unitDesc(tableOf(e.faction), e.key)) : buildingDesc((e as Building).key, tableOf(e.faction)) || ((e as Building).key === 'goldmine' ? 'Rock cooked rich by the Sundering. Raise mine works on it to draw gold, until the vein runs dry.' : '');
    // the card's line, whole sentences that fit two lines; the whole of it on hover over the name and the line
    const line = e instanceof Unit ? (e.key === 'critter' ? full : unitCard(tableOf(e.faction), e.key)) : buildingCard((e as Building).key, tableOf(e.faction)) ?? full;
    const tip = attr(`<b>${e.name}</b><span>${owner}</span>${full && full !== line ? `<span>${full}</span>` : ''}`);
    if (line) extra += `<div class="blurb"${full !== line ? ` data-tip="${tip}"` : ''}>${line}</div>`;
    const key = `single${e.id}${Math.ceil(hpF * 50)}${extra}${stats}${side}`;
    if (key === this.infoKey) return;
    this.infoKey = key;
    this.portrait.show(e);
    this.info.innerHTML = `<div class="single"><div class="portrait" style="--team:${TEAM_CSS[e.team]}"></div><div class="who"><div class="name"${full !== line ? ` data-tip="${tip}"` : ''}><span class="nm">${e.name}</span><span class="owner">${owner}</span></div>${e.team !== NEUTRAL || e.kind === 'unit' ? `<div class="bar hp"><i style="width:${hpF * 100}%;background:${hpColor(hpF)}"></i><span>${Math.ceil(e.hp)} / ${e.maxHp}</span></div>` : ''}${extra}</div>${stats}${side ? `<div class="sel-side">${side}</div>` : ''}</div>`;
    this.info.querySelector('.portrait')!.appendChild(this.portrait.canvas);
    this.info.querySelectorAll<HTMLImageElement>('.queue img').forEach((im) => {
      im.onclick = () => {
        this.game.issue({ k: 'unqueue', b: e.id, i: Number(im.dataset.i) });
        this.cardKey = '';
      };
    });
  }

  // ---------------------------------------------------------------------------
  // Minimap

  private renderTerrain() {
    const c = (this.terrainImg ??= document.createElement('canvas'));
    c.width = c.height = N;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(N, N);
    const m = this.game.map;
    const px = img.data,
      fog = this.fogImg.data;
    // each tile the painting's mean, so the minimap matches the world's colours
    this.game.view!.terrain.tileColors(px);
    let wr = 0,
      wg = 0,
      wb = 0,
      wn = 0,
      gl = 0;
    for (let o = 0; o < N * N * 4; o += 4) {
      const r = px[o],
        g = px[o + 1],
        b = px[o + 2];
      if (m.trees[o >> 2]) (wr += r), (wg += g), (wb += b), wn++;
      else {
        gl += luma(r, g, b);
        this.put(px, fog, o, this.shade(r, g, b));
      }
    }
    // the woods one flat colour: the painted woods' hue (spruce and snow, black snags, rust) at a fixed share of
    // the open ground's value, a clear step darker and never ink. Tile by tile a wood was crowns and gaps; the
    // fixed olive read as ink blots on the snow, and the Hearthmouth's black snags did the same on its ash.
    if (wn) {
      (wr /= wn), (wg /= wn), (wb /= wn);
      const k = Math.min((WOOD_VALUE * gl) / Math.max(1, N * N - wn) / Math.max(1, luma(wr, wg, wb)), 255 / Math.max(1, wr, wg, wb));
      const wood = this.shade(wr * k, wg * k, wb * k);
      for (let i = 0; i < N * N; i++) if (m.trees[i]) this.put(px, fog, i * 4, wood);
    }
    ctx.putImageData(img, 0, 0);
  }
  /**
   * One minimap pixel, and the fog's colour there: the same ground dimmed and greyed a step (SC2's pre-explored
   * map), so a new match shows the lie of the land (woods, fields, river, cliffs) while unseen ground still reads apart.
   */
  private put(px: Uint8ClampedArray, fog: Uint8ClampedArray, o: number, col: number) {
    const r = col >> 16,
      g = (col >> 8) & 255,
      b = col & 255,
      l = luma(r, g, b) * FOG_GREY;
    px[o] = r;
    px[o + 1] = g;
    px[o + 2] = b;
    px[o + 3] = 255;
    fog[o] = (r * (1 - FOG_GREY) + l) * UNKNOWN + FOG_FLOOR;
    fog[o + 1] = (g * (1 - FOG_GREY) + l) * UNKNOWN + FOG_FLOOR;
    fog[o + 2] = (b * (1 - FOG_GREY) + l) * UNKNOWN + FOG_FLOOR;
  }
  /** A painted colour graded and lifted, as 0xRRGGBB, memoised at 6 bits a channel (grading all 65k tiles every pass was the minimap's cost). */
  private shade(r: number, g: number, b: number) {
    const qr = r >> 2,
      qg = g >> 2,
      qb = b >> 2,
      key = (qr << 12) | (qg << 6) | qb;
    const hit = this.shadeMemo[key];
    if (hit) return hit & 0xffffff;
    const [R, G, B] = vivid(lift(grade(qr * 4 + 2, qg * 4 + 2, qb * 4 + 2)));
    const col = (Math.round(R) << 16) | (Math.round(G) << 8) | Math.round(B);
    this.shadeMemo[key] = col | 0x1000000;
    return col;
  }
  private shadeMemo = new Int32Array(1 << 18);

  private bindMinimap() {
    const toWorld = (e: PointerEvent) => {
      const r = this.mini.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * WORLD, z: ((e.clientY - r.top) / r.height) * WORLD };
    };
    this.mini.addEventListener('contextmenu', (e) => e.preventDefault());
    this.mini.addEventListener('pointerdown', (e) => {
      const w = toWorld(e);
      if (e.button === 0 && (e.altKey || this.input.mode?.kind === 'ping')) {
        if (this.input.mode?.kind === 'ping') this.input.setMode(null);
        this.input.ping(w.x, w.z);
      } else if (e.button === 0 && this.input.minimapTarget(w.x, w.z, e.shiftKey)) {
        // (an order aimed from the card, given on the minimap)
      } else if (e.button === 0) {
        this.input.observer?.stop();
        this.miniDrag = true;
        this.game.rig.lookAt(w.x, w.z + 8);
      } else if (e.button === 2) this.input.minimapOrder(w.x, w.z, e.shiftKey);
    });
    const life = { signal: this.game.life.signal };
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!this.miniDrag) return;
        const w = toWorld(e);
        this.game.rig.lookAt(Math.max(0, Math.min(WORLD, w.x)), Math.max(0, Math.min(WORLD, w.z + 8)));
      },
      life,
    );
    window.addEventListener('pointerup', () => (this.miniDrag = false), life);
  }

  private drawMinimap() {
    const g = this.game;
    const ctx = this.mctx;
    // one canvas pixel per screen pixel, so pings and the view box land crisp
    // (clientWidth is the unzoomed size: the interface size (Settings) zooms the console)
    const want = Math.round(this.mini.clientWidth * uiScale() * Math.min(window.devicePixelRatio, 2)) || 256;
    if (this.mini.width !== want) this.mini.width = this.mini.height = want;
    const S = this.mini.width;
    const k = S / WORLD;
    const px = Math.max(1, Math.round(S / 214));
    // re-sample the terrain when the map changes, but while the background painter is still working
    // (the first minute) at most every two seconds: a full 256×256 pass each tick was 2 ms a frame
    const ver = g.map.version * 4096 + (g.view?.terrain.painted ?? 0);
    if (ver !== this.terrainVer && (Math.floor(ver / 4096) !== Math.floor(this.terrainVer / 4096) || performance.now() - this.terrainAt > 2000)) {
      this.terrainVer = ver;
      this.terrainAt = performance.now();
      this.renderTerrain();
    }
    // the terrain resampled smooth (256 tiles to ~214 px nearest left lone-pixel speckle); marks after it stay crisp
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.terrainImg, 0, 0, S, S);
    ctx.imageSmoothingEnabled = false;
    // buildings first, then units in one pass per colour: a fillStyle change per dot was most of the cost
    const view = g.view!;
    for (const e of g.entities) {
      if (e.dead || !(e instanceof Building) || !view.shown(e)) continue;
      // an ink edge round every block, so a base reads as buildings and not a smear of team colour
      const bx = Math.round(e.tx * TILE * k),
        bz = Math.round(e.tz * TILE * k),
        bs = Math.max(3, Math.round(e.size * TILE * k));
      ctx.fillStyle = '#0c0a08';
      ctx.fillRect(bx - 1, bz - 1, bs + 2, bs + 2);
      ctx.fillStyle = e.key === 'goldmine' ? '#ffd84a' : TEAM_CSS[e.team];
      ctx.fillRect(bx, bz, bs, bs);
      // allies' buildings carry a teal rim, so friend and foe part at a glance whatever their colours
      if (e.team !== NEUTRAL && e.team !== g.localTeam && g.allied(e.team, g.localTeam)) {
        ctx.strokeStyle = '#40d0e0';
        ctx.lineWidth = 1;
        ctx.strokeRect(e.tx * TILE * k + 0.5, e.tz * TILE * k + 0.5, e.size * TILE * k - 1, e.size * TILE * k - 1);
      }
    }
    // the Company's stakes: held sectors tinted, a flag on each (stakeMap.ts)
    drawStakes(ctx, g, k, px);
    if (!g.fog.revealAll) {
      // the fog's colour is the sunken ground (renderTerrain): only its alpha is written each time
      const fd = this.fogImg.data;
      const vis = g.fog.visible,
        exp = g.fog.explored;
      // unexplored ground is dark and grey, as on the field: a click on ground the minimap showed bright landed the
      // camera on black; only the lie of the land shows
      for (let i = 0; i < N * N; i++) fd[i * 4 + 3] = vis[i] > 0.35 ? 0 : exp[i] ? REMEMBERED : 255;
      this.fogCtx.putImageData(this.fogImg, 0, 0);
      ctx.drawImage(this.fogCanvas, 0, 0, S, S);
      // where the gold lies is the map's, known from the start (SC2's): a dull gold block on ground not yet seen;
      // once seen, the vein itself (or its absence) is drawn above
      const ms = Math.max(4, Math.round(3 * TILE * k));
      for (const mine of g.map.mines) {
        if (exp[(mine.tz + 1) * N + mine.tx + 1]) continue;
        const bx = Math.round(mine.tx * TILE * k),
          bz = Math.round(mine.tz * TILE * k);
        ctx.fillStyle = '#0c0a08';
        ctx.fillRect(bx - 1, bz - 1, ms + 2, ms + 2);
        ctx.fillStyle = '#b8963a';
        ctx.fillRect(bx, bz, ms, ms);
      }
    }
    // attack pings: red corner brackets that pulse in, and a square ring that runs out from them
    for (const a of g.alerts) {
      if (a.t > this.alertSeen) {
        this.alertSeen = a.t;
        this.alertFlash = 1.4;
      }
      const age = g.time - a.t;
      const t = (age % 0.8) / 0.8;
      const x = Math.round(a.x * k),
        y = Math.round(a.z * k);
      const r = (age < 0.3 ? 22 - age * 40 : 10 + (t < 0.5 ? 1 : 0)) * px;
      brackets(ctx, x, y, Math.round(r), px, '#0c0a08', 2);
      brackets(ctx, x, y, Math.round(r), px, age % 0.4 < 0.2 ? '#ff5a3a' : '#c02a1a', 0);
      if (age < 2.4) {
        const rr = Math.round((10 + t * 18) * px);
        ctx.globalAlpha = 1 - t;
        squareRing(ctx, x, y, rr, px, '#ff6a4a');
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#ffd0a0';
      ctx.fillRect(x - px, y - px, px * 2, px * 2);
    }
    // finished work: a gold ring that runs out twice from the spot (attacks keep their red brackets)
    for (const a of this.input.alerts.list) {
      const age = g.time - a.t;
      if (a.kind !== 'done' || age > 2.4) continue;
      const t = (age % 1.2) / 1.2;
      ctx.globalAlpha = 1 - t;
      squareRing(ctx, Math.round(a.x * k), Math.round(a.z * k), Math.round((6 + t * 16) * px), px, '#f0d070');
      ctx.globalAlpha = 1;
    }
    // units over the fog and the alerts (a raid's brackets hid the very soldiers they pointed at): an ink
    // square under every dot first (one fill colour for all), then each colour in one pass; 6 px in a lifted
    // team colour so an army reads at a glance, beasts smaller and dimmer
    const big = 4 + 2 * px,
      small = 2 + px;
    ctx.fillStyle = '#0c0a08';
    for (const e of g.entities) {
      if (e.dead || e instanceof Building || (e as Unit).hidden || !view.shown(e)) continue;
      const sz = e.team === NEUTRAL && !e.selected ? small : big;
      ctx.fillRect(Math.round(e.pos.x * k) - (sz >> 1) - 1, Math.round(e.pos.z * k) - (sz >> 1) - 1, sz + 2, sz + 2);
    }
    for (let team = 0; team <= NEUTRAL + 1; team++) {
      // the selection last, in white, on top
      const sel = team === NEUTRAL + 1;
      ctx.fillStyle = sel ? '#fff' : team === NEUTRAL ? '#8a826e' : (MINI_DOT[team] ??= liftCss(TEAM_CSS[team]));
      const sz = !sel && team === NEUTRAL ? small : big;
      for (const e of g.entities) {
        if (e.dead || e instanceof Building || (sel ? !e.selected : e.selected || e.team !== team)) continue;
        if ((e as Unit).hidden || !view.shown(e)) continue;
        ctx.fillRect(Math.round(e.pos.x * k) - (sz >> 1), Math.round(e.pos.z * k) - (sz >> 1), sz, sz);
      }
    }
    this.input.pings.drawMinimap(ctx, k, px);
    const pts: { x: number; z: number }[] = [];
    const inset = 290 * uiScale();
    for (const [x, y] of [
      [inset, 40],
      [window.innerWidth, 40],
      [window.innerWidth, window.innerHeight],
      [inset, window.innerHeight],
    ]) {
      const p = this.input.screenToGround(x, y, new THREE.Vector3());
      if (p) pts.push({ x: p.x, z: p.z });
    }
    if (pts.length === 4) {
      // the view box: a crisp white line with an ink rim, on whole pixels
      let x0 = S,
        y0 = S,
        x1 = 0,
        y1 = 0;
      for (const p of pts) {
        x0 = Math.min(x0, p.x * k);
        x1 = Math.max(x1, p.x * k);
        y0 = Math.min(y0, p.z * k);
        y1 = Math.max(y1, p.z * k);
      }
      const rx = Math.round(x0),
        ry = Math.round(y0),
        rw = Math.round(x1) - rx,
        rh = Math.round(y1) - ry;
      // two pixels of white between ink, so it holds over snow and over the fog alike
      ctx.fillStyle = 'rgba(12,10,8,0.9)';
      box(ctx, rx - px * 2, ry - px * 2, rw + px * 4, rh + px * 4, px * 4);
      ctx.fillStyle = '#f4efe2';
      box(ctx, rx - px, ry - px, rw + px * 2, rh + px * 2, px * 2);
    }
    this.mmFrame.classList.toggle('alert', this.alertFlash > 0 && this.alertFlash % 0.35 > 0.12);
  }

  // ---------------------------------------------------------------------------
  // Overlay

  /** A side pinged the map (Game.HudLike): the input's ping queue shows it to allies. */
  ping(team: Team, x: number, z: number) {
    this.input.pings.add(team, x, z);
  }

  private drawOverlay() {
    const g = this.game;
    const ctx = this.octx;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    this.bars.draw(ctx);
    drawWaypoints(ctx, g, this.input);
    this.input.drawOverlay(ctx);
    const b = this.input.ownBuilding();
    if (b?.rally) {
      const a = this.input.toScreen(new THREE.Vector3(b.cx, b.baseY + 1, b.cz));
      const r = this.input.toScreen(new THREE.Vector3(b.rally.x, Math.max(0, g.map.heightAt(b.rally.x, b.rally.z)), b.rally.z));
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(140,255,170,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = TEAM_CSS[g.localTeam];
      ctx.fillRect(r.x, r.y - 18, 2, 18);
      ctx.beginPath();
      ctx.moveTo(r.x + 2, r.y - 18);
      ctx.lineTo(r.x + 14, r.y - 14);
      ctx.lineTo(r.x + 2, r.y - 10);
      ctx.fill();
    }
    this.input.pings.draw(ctx, (p) => this.input.toScreen(p));
    const ds = this.input.dragStart,
      dc = this.input.dragCur;
    if (ds && dc && Math.hypot(dc.x - ds.x, dc.y - ds.y) > 6) {
      ctx.strokeStyle = 'rgba(120,255,140,0.95)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(Math.min(ds.x, dc.x) + 0.5, Math.min(ds.y, dc.y) + 0.5, Math.abs(dc.x - ds.x), Math.abs(dc.y - ds.y));
      ctx.fillStyle = 'rgba(120,255,140,0.07)';
      ctx.fillRect(Math.min(ds.x, dc.x), Math.min(ds.y, dc.y), Math.abs(dc.x - ds.x), Math.abs(dc.y - ds.y));
    }
  }

  // ---------------------------------------------------------------------------
  // Keys, menus

  private bindKeys() {
    window.addEventListener('keydown', (e) => {
      // a dialog owns the keys while it's up (./layer.ts)
      if (layersOpen()) return;
      const g = this.game;
      const k = e.key;
      if (pressed(e, 'menu')) {
        e.preventDefault();
        this.openMenu();
        return;
      }
      if (pressed(e, 'manual')) {
        e.preventDefault();
        this.openHelp();
        return;
      }
      if (k === 'Escape') {
        e.preventDefault();
        this.escape();
        return;
      }
      if (pressed(e, 'pause')) {
        e.preventDefault();
        this.pause.toggle();
        return;
      }
      if (g.state === 'paused' || g.state === 'won' || g.state === 'lost') return;
      // the arrows pan the camera, and WASD under the WASD preset (./keybinds.ts); no command hotkey uses a camera letter
      if (k.startsWith('Arrow') || (k.length === 1 && cameraLetters().includes(k.toUpperCase()) && !e.ctrlKey && !e.metaKey && !e.altKey)) {
        e.preventDefault();
        g.rig.keys.add(k.toLowerCase());
        return;
      }
      if (/^[0-9]$/.test(k)) {
        e.preventDefault();
        // watching, the number keys are the sides (there are no groups to recall)
        if (g.opts.spectate) this.watchSide((Number(k) - 1) as Team);
        else this.input.recallGroup(Number(k), e.ctrlKey || e.metaKey);
        return;
      }
      if (pressed(e, 'cycle')) {
        e.preventDefault();
        this.input.cycleType(e.shiftKey ? -1 : 1);
        return;
      }
      if (pressed(e, 'idle') && !g.opts.spectate) {
        e.preventDefault();
        this.input.selectIdleWorker(e.ctrlKey || e.metaKey);
        return;
      }
      if (pressed(e, 'ping') && !g.opts.spectate) {
        e.preventDefault();
        this.input.setMode({ kind: 'ping' });
        return;
      }
      if (pressed(e, 'army') && !g.opts.spectate) {
        e.preventDefault();
        this.input.selectArmy();
        return;
      }
      if (pressed(e, 'prodTab') && !g.opts.spectate) {
        e.preventDefault();
        this.prodTab.toggle();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (pressed(e, 'alert')) {
        e.preventDefault();
        this.input.jumpToAlert();
        return;
      }
      if (pressed(e, 'faster')) return this.setSpeed(Math.min(SPEEDS.length - 1, speedIndex(g.speed) + 1));
      if (pressed(e, 'slower')) return this.setSpeed(Math.max(0, speedIndex(g.speed) - 1));
      const up = k.toUpperCase();
      this.cmds = applyGrid(this.buildCmds());
      const slot = slotPressed(e);
      const idx = slot >= 0 ? (this.cmds[slot] ? slot : -1) : this.cmds.findIndex((c) => c && c.key === up);
      if (idx >= 0) {
        e.preventDefault();
        this.click(idx);
      }
    }, { signal: this.game.life.signal });
  }

  /** Set the menu speed `i` (`SPEEDS`). */
  private setSpeed(i: number) {
    if (this.game.opts.online) return; // a networked match runs at one speed for everyone
    this.game.speed = SPEEDS[i].x * TEMPO;
    this.message(`Game speed ${SPEEDS[i].name.toLowerCase()}`, 'info');
  }

  /** The war table, when the game has one: Esc folds it before it clears the selection. */
  warTable: { open: boolean; toggle(on?: boolean): void } | null = null;

  /**
   * Esc backs out one step at a time: a targeting mode, the war table, the card's [Esc] button (a
   * submenu's Back, Cancel construction, Cancel last order), the selection, then the menu.
   */
  private escape() {
    if (this.input.mode) return this.input.setMode(null);
    if (this.warTable?.open) return this.warTable.toggle(false);
    if (this.game.state === 'playing') {
      this.cmds = applyGrid(this.buildCmds());
      const i = this.cmds.findIndex((c) => c?.key === 'Escape');
      if (i >= 0) return this.click(i);
    }
    if (this.submenu) {
      this.submenu = null;
      this.cardKey = '';
    } else if (this.game.selection.length) this.input.setSelection([]);
    else this.openMenu();
  }

  private closeMenuLayer: (() => void) | null = null;
  private openMenu() {
    if (this.closeMenuLayer) return;
    this.menuEl.classList.remove('hidden');
    const pop = pushLayer({ el: this.menuEl, back: () => this.closeMenu(), pauses: true, key: (e) => pressed(e, 'menu') && (this.closeMenu(), true) });
    this.closeMenuLayer = pop;
  }
  private closeMenu() {
    const pop = this.closeMenuLayer;
    if (!pop) return;
    this.closeMenuLayer = null;
    this.menuEl.classList.add('hidden');
    pop();
  }
  private toggleMenu() {
    if (this.closeMenuLayer) this.closeMenu();
    else this.openMenu();
  }

  /** Bindings may have changed in Settings: relabel the menu button, the manual and the card. */
  private keysChanged() {
    this.root.querySelector('.menu-btn small')!.textContent = keyLabel(bound('menu'));
    const help = this.buildHelp();
    this.helpEl.replaceWith(help);
    this.helpEl = help;
    this.cardKey = '';
  }

  private closeHelpLayer: (() => void) | null = null;
  private openHelp() {
    if (this.closeHelpLayer) return;
    this.helpEl.classList.remove('hidden');
    this.closeHelpLayer = pushLayer({ el: this.helpEl, back: () => this.closeHelp(), pauses: true, key: (e) => pressed(e, 'manual') && (this.closeHelp(), true) });
  }
  private closeHelp() {
    const pop = this.closeHelpLayer;
    if (!pop) return;
    this.closeHelpLayer = null;
    this.helpEl.classList.add('hidden');
    pop();
  }

  private buildMenu() {
    const el = h('div', 'modal hidden');
    const online = this.game.opts.online;
    el.innerHTML = `<div class="panel game-menu"><h2>Game Menu</h2>
      <button data-a="resume" class="primary">Return to Game</button>
      <div class="menu-group">
      ${online ? '' : `<button data-a="speed" class="toggle"><span>Game Speed</span><span class="sp">${SPEEDS[speedIndex(this.game.speed)].name}</span></button>`}
      <button data-a="music" class="toggle"><span>Music</span><span class="mu">On</span></button>
      <button data-a="voice" class="toggle"><span>Voices</span><span class="vo">On</span></button>
      <button data-a="settings">Settings</button>
      <button data-a="help">Field Manual</button>
      <button data-a="codex">Codex</button>
      <button data-a="about">About</button>
      </div>
      <div class="menu-group danger-group">
      ${this.game.opts.spectate ? '' : '<button data-a="surrender" class="danger">Surrender</button>'}
      ${online ? '' : '<button data-a="restart" class="danger">Restart Battle</button>'}
      <button data-a="quit" class="danger">Quit to Main Menu</button></div></div>`;
    el.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
      b.onclick = () => {
        const g = this.game;
        g.sound.play('click');
        switch (b.dataset.a) {
          case 'resume':
            this.closeMenu();
            break;
          case 'speed': {
            // Normal, Fast, Fastest, then round to Slow
            const sp = SPEEDS[(speedIndex(g.speed) + 1) % SPEEDS.length];
            g.speed = sp.x * TEMPO;
            el.querySelector('.sp')!.textContent = sp.name;
            break;
          }
          case 'music':
            el.querySelector('.mu')!.textContent = g.view?.sound.toggleMusic() ? 'On' : 'Off';
            break;
          case 'voice':
            g.voice = !g.voice;
            el.querySelector('.vo')!.textContent = g.voice ? 'On' : 'Off';
            break;
          case 'help':
            this.openHelp();
            break;
          case 'settings':
            openSettings(() => this.keysChanged());
            break;
          case 'codex':
            void chunks.codex().then((m) => m.openCodex({}, { faction: this.me.faction }), chunkFailed('The codex'));
            break;
          case 'about':
            void chunks.about().then((m) => m.openAbout(), chunkFailed('About'));
            break;
          case 'restart':
            confirmDialog('Restart the battle? Everyone back to their places. Nobody will mention it.', 'Restart', () => shell.again());
            break;
          case 'surrender':
            confirmDialog('Yield the field? Your side is beaten at once, and the Vale is set up again for the next war.', 'Surrender', () => {
              g.issue({ k: 'surrender' });
              this.closeMenu();
            });
            break;
          case 'quit':
            this.askQuit();
            break;
        }
      };
    });
    return el;
  }

  /** Leave the battle for the title, once the player says so (the menu's Quit, the browser's Back). */
  askQuit() {
    const g = this.game;
    const online = g.opts.online;
    confirmDialog(online ? 'Leave the battle? Your side surrenders.' : 'Leave the battle for the main menu? Your soldiers will stand where you left them.', 'Quit', () => {
      if (!online) return shell.toTitle();
      // give the surrender a moment to reach the host before the link closes
      g.issue({ k: 'surrender' });
      setTimeout(() => shell.toTitle(), 400);
    });
  }

  private buildHelp() {
    const el = h('div', 'modal help hidden');
    // the night is the Night Elms' alone
    const elms = this.game.players[this.game.localTeam]?.faction === 'wild';
    const night = elms
      ? 'Your foes\' sight shrinks to just over half until dawn; yours does not. After dark, a Night Elm that stands still a moment melds into the shade, hidden until it moves, strikes or casts. Buildings keep their torches lit.'
      : 'Sight shrinks to just over half until dawn (but not the Night Elms\', and theirs melt into the shade after dark); buildings keep their torches lit.';
    el.innerHTML = `<div class="panel wide"><h2>Field Manual</h2><div class="cols">
      <div>${controlsHtml()}
      <h3>Armies</h3><p>Select as many units as you like. Past twelve, the panel groups them by type: click a group to keep only that type, shift-click to drop it.</p>
      <h3>Victory</h3><p>Destroy every enemy building and worker. The Vale will do the rest.</p></div>
      <div><h3>The war-chest</h3><p>Gold comes in by the second. Send a worker to a <em>gold vein</em> to raise <em>mine works</em> on it, and your hall levies ${BUILDINGS.hall.tax} gold a second in tolls besides (once, however many halls you raise). Right-click a works or a well with workers to staff it: each one inside raises the yield. A vein runs dry: your hall's own lasts a quarter of an hour of full working, the far ones hold more, and you hear when a works is running thin.</p>
      <p><em>Aether</em> is raw magic, drawn by <em>ley wells</em> raised on the old <em>ley stones</em>. It pays for casters, fliers and the stronger upgrades, and casters spend it in battle.</p>
      <p>Every soldier eats: each takes one <em>supply</em>, and farms feed ${say(buildingDef(this.game.players[this.game.localTeam]?.faction ?? 'crown', 'farm').food)}. <em>Villages</em> feed more and pay tribute besides: stand soldiers by one, with no enemy near, and it swears fealty to you. Its tribute wagons roll to your nearest hall, and the enemy will try to rob them. Monsters guard the far villages; kill them first.</p>
      <p>Upgrade your hall to reach stronger troops, and research upgrades at your smithy, your archery yard and your casters' hall.</p>
      <h3>The Vale</h3><p><em>Night</em> falls every ten minutes or so and lasts three. ${night} A <em>ley storm</em> is announced a minute before it breaks: for a minute, wells pay double, spells cost half and towers shoot wild.</p>
      <p><em>Monster lairs</em> hold trolls and wargs. Break one and it leaves a <em>relic</em>: claim it before the enemy does. <em>Strongboxes</em> turn up in the wilds; the first soldier to reach one claims it. <em>Bridges</em> burn, and workers can repair them.</p>
</div></div>
      <button class="close primary">Done</button></div>`;
    el.querySelector<HTMLButtonElement>('.close')!.onclick = () => this.closeHelp();
    return el;
  }

  /** The end of the battle, or of this player's part in it (`watch`: the others play on, and this one may stay to watch). */
  showEnd(won: boolean, watch = false) {
    const g = this.game;
    const [a, b] = g.players;
    const me = g.players[g.localTeam];
    const foes = g.players.filter((p) => p !== me);
    const foe = foes[0];
    // orders a minute, from the command log: a row only when someone gave orders (the computer gives none: a dash)
    const opm = ordersPerMinute(g);
    const orders = opm.some((x) => x !== null);
    const stat = (p: (typeof g.players)[number]): (number | null)[] => [p.stats.unitsTrained, p.stats.unitsLost, p.stats.kills, p.stats.buildingsBuilt, p.stats.razed, Math.round(p.stats.gold), Math.round(p.stats.oil), ...(orders ? [opm[p.team]] : [])];
    const names = ['Troops mustered', 'Troops lost', 'Enemies slain', 'Buildings raised', 'Buildings razed', 'Gold earned', 'Aether drawn', ...(orders ? ['Orders a minute'] : [])];
    const num = (x: number | null) => (x === null ? '—' : x.toLocaleString());
    const m = Math.floor(g.time / 60),
      s = Math.floor(g.time % 60);
    const many = g.players.length > 2;
    const why = won
      ? many
        ? 'The last banner standing is yours.'
        : `${foe.surrendered ? `${sideName(g, foe)} yield.` : `${sideName(g, foe)} are broken.`}`
      : `${sideName(g, me)} have fallen.`;
    const table = many
      ? `<table><tr><th></th>${g.players.map((p) => `<th style="color:${TEAM_CSS[p.team]}">${sideShort(g, p)}${p === me && !g.opts.spectate ? ' (you)' : ''}</th>`).join('')}</tr>
        ${names.map((n, r) => `<tr><td>${n}</td>${g.players.map((p) => `<td class="num">${num(stat(p)[r])}</td>`).join('')}</tr>`).join('')}</table>`
      : `<table><tr><th></th><th style="color:${TEAM_CSS[a.team]}">${sideShort(g, a)}</th><th></th><th style="color:${TEAM_CSS[b.team]}">${sideShort(g, b)}</th></tr>
      ${names
        .map((n, r) => [n, stat(a)[r], stat(b)[r]] as const)
        .map(([n, x, y]) => `<tr><td>${n}</td><td class="num">${num(x)}</td><td class="bars"><div class="b0" style="width:${((x ?? 0) / Math.max(1, x ?? 0, y ?? 0)) * 100}%"></div><div class="b1" style="width:${((y ?? 0) / Math.max(1, x ?? 0, y ?? 0)) * 100}%"></div></td><td class="num">${num(y)}</td></tr>`)
        .join('')}
      </table>`;
    // watching, the tally names who won: the seat the camera sat behind isn't "you"
    const victors = g.players.filter((p) => !p.defeated);
    const v = victors[0];
    const head = g.opts.spectate ? (v ? `${victors.map((p) => sideShort(g, p)).join(' and ')} ${victors.length > 1 ? 'Win' : 'Wins'}` : 'No One Wins') : won ? 'Victory' : 'Defeat';
    const sub = g.opts.spectate ? (v ? `${sideName(g, v)} hold the field. ${ENDINGS[v.faction].victory}` : 'Every side is broken.') : `${why} ${won ? ENDINGS[me.faction].victory : ENDINGS[me.faction].defeat}`;
    const el = h('div', `modal end ${won || g.opts.spectate ? 'won' : 'lost'}`);
    const verdict = `<h1>${head}</h1><p class="sub">${sub} ${watch ? 'Fell at' : 'Time'} ${m}:${String(s).padStart(2, '0')}</p>${many || g.opts.spectate ? '' : `<p class="sub">${lastWord((won ? foe : me).faction, sideShort(g, won ? foe : me))} ${hadHelp(foe.harvestBonus)}</p>`}`;
    el.innerHTML = `<div class="panel wide end-board">${endHeroHtml(g, verdict)}<div class="end-body">${keyMomentsHtml(g)}<div class="end-main">${endTabsHtml(table)}</div></div><div class="row">${watch ? '<button data-a="watch">Watch the Battle</button>' : ''}<button data-a="again" class="primary">Play Again</button><button data-a="menu">Main Menu</button></div></div>`;
    // the battle is over: no menu or manual stays open under the tally, and only its buttons leave it
    this.closeMenu();
    this.closeHelp();
    this.root.appendChild(el);
    const pop = pushLayer({ el, back: () => {}, key: mountEndTabs(el, g) });
    el.querySelector<HTMLButtonElement>('[data-a=watch]')?.addEventListener('click', () => {
      el.remove();
      pop();
    });
    el.querySelector<HTMLButtonElement>('[data-a=again]')!.onclick = () => shell.again();
    el.querySelector<HTMLButtonElement>('[data-a=menu]')!.onclick = () => shell.toTitle();
  }

  update(dt: number) {
    this.input.update();
    const p = this.me;
    // write only on change: pixel-font text is re-rendered on every DOM mutation
    const m = Math.floor(this.game.time / 60),
      sec = Math.floor(this.game.time % 60);
    if (p.faction !== this.cellsFor) this.buildCells();
    const vals: [HTMLElement, string][] = [
      [this.tbClock, `${m}:${String(sec).padStart(2, '0')}${{ day: '', dusk: ' Dusk', night: ' Night', dawn: ' Dawn' }[this.game.phase]}${this.game.storm === 'raging' ? ' Storm' : ''}`],
    ];
    watchHoard(this.game, p.faction, p.gold, this.game.time, (t) => this.message(t, 'info'));
    for (const { c, v } of this.cells) vals.push([v, c.value(p, this.game)]);
    for (const [el, v] of vals)
      if (el.dataset.v !== v) {
        el.dataset.v = v;
        el.textContent = v;
      }
    for (const { c, v } of this.cells) if (c.warn) v.classList.toggle('low', c.warn(p, this.game));
    this.slowT -= dt;
    if (this.slowT <= 0) {
      this.slowT = 0.12;
      if (this.game.opts.spectate) this.watch();
      if (this.calling) this.pickUpCalled();
      this.supplyBlocked();
      this.tray.update();
      this.input.alerts.update();
      this.prodTab.update();
      this.renderResTip();
      this.renderInfo();
      this.tips.refresh();
      this.renderCard();
      this.fitRoster();
      if (this.input.mode && !this.hoverCmd) this.renderStatus();
      else if (!this.input.mode && !this.hoverCmd && this.status.classList.contains('show')) this.renderStatus();
    }
    this.alertFlash -= dt;
    this.miniT -= dt;
    if (this.miniT <= 0) {
      this.miniT = 1 / 12;
      this.drawMinimap();
    }
    this.portrait.update(dt);
    this.tickNotes(dt);
    this.drawOverlay();
  }
}

// ---------------------------------------------------------------------------

/**
 * Console texture in the art pack's own palette and pixel scale: flagstones for
 * the Crown, rough planks for the Horn. Drawn at 1:1 and scaled up crisply.
 */
function panelTexture(f: Faction) {
  // docs/ART-DIRECTION.md: the chrome is part of the world. The Lionguard's is blackened iron
  // plate with rivets and rust; the Tuskborn's is charred planking bound with iron bands.
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d')!;
  const px = (x: number, y: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, 1, 1);
  };
  const h = (x: number, y: number) => {
    const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  if (f === 'crown') {
    // dressed stone: courses of blocks, offset by row, a lit top edge, dark mortar, chips and stains
    ctx.fillStyle = '#141311';
    ctx.fillRect(0, 0, S, S);
    for (let r = 0; r < 4; r++) {
      const off = (r & 1) * 12;
      for (let x = -off; x < S; x += 24) {
        const v = h(x, r);
        ctx.fillStyle = v < 0.33 ? '#24231f' : v < 0.66 ? '#282622' : '#2c2a25';
        ctx.fillRect(x + 1, r * 16 + 1, 23, 15);
        ctx.fillStyle = '#36342e';
        ctx.fillRect(x + 1, r * 16 + 1, 23, 1);
        ctx.fillStyle = '#1b1a17';
        ctx.fillRect(x + 1, r * 16 + 15, 23, 1);
        for (let k = 0; k < 7; k++) {
          const xx = x + 3 + Math.floor(h(x + k, r * 5) * 19),
            yy = r * 16 + 3 + Math.floor(h(r + k, x) * 10);
          px(xx, yy, h(xx, yy) < 0.4 ? '#1e1d1a' : '#33312b');
        }
      }
    }
  } else if (f === 'wild') {
    // the Thornwild's chrome is living bark: deep furrows, lichen and a creeping root
    ctx.fillStyle = '#1a1712';
    ctx.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x++) {
      const ridge = Math.sin(x * 0.55 + Math.sin(x * 0.13) * 2) > 0.2;
      for (let y = 0; y < S; y++) {
        const w = Math.sin(y * 0.09 + x * 0.7) * 0.5 + h(x, y >> 2) * 0.5;
        if (ridge) px(x, y, w > 0.62 ? '#38302a' : w > 0.3 ? '#2c261f' : '#241f19');
        else if (h(x, y) > 0.9) px(x, y, '#120f0c');
      }
    }
    // lichen in dull grey-green flecks
    for (let k = 0; k < 60; k++) {
      const xx = Math.floor(h(k, 3) * S),
        yy = Math.floor(h(7, k) * S);
      px(xx, yy, h(xx, yy) < 0.5 ? '#3a4232' : '#465038');
      px(xx + 1, yy, '#323a2c');
    }
    // a root winding across
    for (let x = 0; x < S; x++) {
      const y = Math.round(40 + Math.sin(x * 0.12) * 6);
      px(x, y, '#3e3226');
      px(x, y + 1, '#2e251c');
      px(x, y + 2, '#110e0b');
    }
  } else {
    ctx.fillStyle = '#1e1610';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 8; i++) {
      const x = i * 8;
      const base = h(i, 1) < 0.5 ? '#2c2018' : '#281d15';
      ctx.fillStyle = base;
      ctx.fillRect(x + 1, 0, 7, S);
      ctx.fillStyle = '#120c08';
      ctx.fillRect(x, 0, 1, S);
      ctx.fillStyle = '#382a1f';
      ctx.fillRect(x + 1, 0, 1, S);
      // grain and char
      for (let y = 0; y < S; y += 3) if (h(i, y) > 0.68) px(x + 2 + Math.floor(h(y, i) * 5), y, h(y, i * 3) < 0.4 ? '#160f0a' : '#33261b');
    }
    // an iron band across the planks, nailed
    for (const by of [14, 46]) {
      ctx.fillStyle = '#24242a';
      ctx.fillRect(0, by, S, 4);
      ctx.fillStyle = '#34343a';
      ctx.fillRect(0, by, S, 1);
      ctx.fillStyle = '#0e0e10';
      ctx.fillRect(0, by + 4, S, 1);
      for (let x = 4; x < S; x += 8) px(x, by + 2, '#4a4a50');
    }
  }
  // through Scale2x and shown 1:1 (128px tiles), a step finer than the world like the rest of the HUD
  return scale2x(c).toDataURL();
}

/** What a unit is doing, for the selection panel. */
/** What a unit is doing, as the card's side column heads it: the order's glyph and words, and the orders queued after it. */
function doingHtml(u: Unit) {
  const type = u.order.type;
  // idle, advancing or patrolling with a foe in hand, it is fighting (as doing() says)
  const icon = singing(u) ? 'convert' : channelling(u) ? 'starfell' : u.target && !u.target.dead && (type === 'idle' || type === 'attackMove' || type === 'patrol') ? 'attack' : (ORDER_GLYPH[type] ?? '');
  const n = u.orderQueue.length;
  return `<div class="doing">${icon ? `<img src="${glyph(icon)}" alt=""/>` : ''}<span>${doing(u)}${n ? `<small>then ${n} more order${n > 1 ? 's' : ''}</small>` : ''}</span></div>`;
}
const ORDER_GLYPH: Partial<Record<Unit['order']['type'], string>> = {
  idle: 'stop',
  move: 'move',
  attackMove: 'attack',
  attack: 'attack',
  patrol: 'patrol',
  standGround: 'stand',
  attackGround: 'ground',
  build: 'build',
  repair: 'repair',
  staff: 'harvest',
};

/** A Priestess calling Starfell stands on an idle order (Elms.starfell) for its whole length: she isn't idle. */
const channelling = (u: Unit) => u.key === 'priestess' && u.game.elms.falling(u);
/** A Monk singing the Hymn of Turning (Lionguard.hymnTick) stands on whatever order he had: he is singing. */
const singing = (u: Unit) => !!u.hymnOn && !u.hymnOn.dead;

function doing(u: Unit): string {
  const o = u.order;
  if (channelling(u)) return `Channelling ${SPELL_NAMES.starfell}`;
  if (singing(u)) return `Singing the ${SPELL_NAMES.convert} to ${u.hymnOn!.name}`;
  const t = u.target && !u.target.dead ? u.target.name : '';
  switch (o.type) {
    case 'idle':
      return t ? `Fighting ${t}` : 'Idle';
    case 'move':
      return 'Moving';
    case 'attackMove':
      return t ? `Fighting ${t}` : 'Advancing';
    case 'patrol':
      return t ? `Fighting ${t}` : 'Patrolling';
    case 'standGround':
      return t ? `Holding against ${t}` : 'Holding ground';
    case 'attack':
      // (a Petardier short of Munitions stands at its mark till they come: Company.petard)
      if (u.def.petard && u.game.players[u.team as Team].oil < ZERO.petard.cost) return `Waiting for ${ZERO.petard.cost} Munitions to light a petard`;
      return `Attacking ${o.target.name}`;
    case 'attackGround':
      return 'Bombarding';
    case 'build':
      return `Building ${BUILDING_NAMES[tableOf(u.faction)][o.key]}`;
    case 'repair':
      return `Repairing ${o.target.name}`;
    case 'cast':
      return `Casting ${SPELL_NAMES[o.spell]}`;
    default:
      return o.type === 'staff' ? 'Working' : o.type === 'mine' ? 'Mining' : 'Busy';
  }
}

/** An outline of whole-pixel rects (no antialiasing): x, y, w, h and the line width. */
function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lw: number) {
  ctx.fillRect(x, y, w, lw);
  ctx.fillRect(x, y + h - lw, w, lw);
  ctx.fillRect(x, y, lw, h);
  ctx.fillRect(x + w - lw, y, lw, h);
}
function squareRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, px: number, col: string) {
  ctx.fillStyle = col;
  box(ctx, x - r, y - r, r * 2, r * 2, px * 2);
}
/** Four corner brackets around a point; `grow` thickens them (for an ink rim drawn first). */
function brackets(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, px: number, col: string, grow: number) {
  const lw = px * 2 + grow * px,
    len = Math.max(3 * px, Math.round(r * 0.55)) + grow * px,
    o = r + (grow * px) / 2;
  ctx.fillStyle = col;
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const cx = sx < 0 ? x - o : x + o - lw,
        cy = sy < 0 ? y - o : y + o - lw;
      ctx.fillRect(sx < 0 ? cx : cx - len + lw, cy, len, lw);
      ctx.fillRect(cx, sy < 0 ? cy : cy - len + lw, lw, len);
    }
}

/** A framed stat cell: glyph and value, the name on hover. */

/** At most this many selected get a wide chip each (name, health, what it is doing) when the bar has room. */
const WIDE_CHIPS = 4;

/** A phone upright or on its side: too small for a group's chips beside its well (a tablet keeps them). */
const PHONE = '(max-width: 600px), (max-height: 520px)';

/** A group's pooled health and aether, its kinds by count, and its biggest kind's strip. */
function groupSums(sel: Entity[]) {
  let hp = 0,
    max = 0,
    mana = 0,
    maxMana = 0;
  const counts = new Map<string, { n: number; e: Entity }>();
  for (const e of sel) {
    hp += e.hp;
    max += e.maxHp;
    const k = (e as Unit).key + (e instanceof Building ? ':b' : '');
    const c = counts.get(k);
    if (c) c.n++;
    else counts.set(k, { n: 1, e });
    if (!(e instanceof Unit)) continue;
    if (e.maxMana) {
      mana += e.mana;
      maxMana += e.maxMana;
    }
  }
  const kinds = [...counts.values()].sort((a, b) => b.n - a.n);
  // the biggest kind's strip, as a mixed group's well shows it: sums over kinds that share nothing said nothing
  const lead = kinds[0]?.e;
  const stats = lead && (lead instanceof Unit || (lead.team !== NEUTRAL && (lead as Building).built)) ? statsOf(lead, true) : '';
  return { hp, max, mana, maxMana, kinds, stats };
}

/** Whose it is, as the selection card names it. */
function ownerOf(g: Game, e: Entity) {
  if (e.team === NEUTRAL) return (e as Unit | Building).def.monster ? 'The wilds' : 'Unclaimed';
  return `${sideShort(g, g.players[e.team])}${e.team !== g.localTeam && g.allied(e.team, g.localTeam) ? ' (ally)' : ''}`;
}

/** Team colours for minimap dots, a step brighter than on the field (dark blue vanished on dark green). */
const MINI_DOT: string[] = [];
function liftCss(css: string) {
  const n = parseInt(css.slice(1), 16);
  const up = (v: number) => Math.min(255, v * 1.45 + 14);
  return `rgb(${up(n >> 16) | 0},${up((n >> 8) & 255) | 0},${up(n & 255) | 0})`;
}

/**
 * How much of the minimap's ground shows through where it is unexplored, and how far toward grey it goes there.
 * 0.26, then 0.4, left a new match's map a dark square with a faint river: the map's shape should read at a glance.
 * 0.66 with little grey was a dim of an eighth, under the woods' own light and dark, so a scouted road didn't show
 * (r35). Now the unexplored ground is grey and flattened over a higher floor: the shape reads in grey, and what was
 * seen reads in its colours.
 */
const UNKNOWN = 0.3;
const FOG_GREY = 0.7;
/** A floor under the fog, so the woods (the darkest ground) keep their shape unexplored rather than going ink. */
const FOG_FLOOR = 20;
/** The fog's alpha over ground explored but out of sight: halfway, as the field veils it. */
const REMEMBERED = 128;
/** A wood's value on the minimap, as a share of the open ground's: what the Vale's woods measure painted (0.54). */
const WOOD_VALUE = 0.55;
const luma = (r: number, g: number, b: number) => r * 0.3 + g * 0.59 + b * 0.11;

/**
 * The minimap's terrain, lifted toward the light: the darks ×1.45, the lights eased under a ceiling a step off
 * white. Clipped at white, the snow went paper white and every wood on it read as ink.
 */
function lift(c: [number, number, number]): [number, number, number] {
  const up = (v: number) => (v < 120 ? v * 1.45 + 14 : 232 - 44 * Math.exp(-((v - 120) * 1.45) / 44));
  return [up(c[0]), up(c[1]), up(c[2])];
}

/** The minimap's ground pushed apart by type: the world's muted greens and browns are too alike at a pixel a tile. */
function vivid([r, g, b]: [number, number, number]): [number, number, number] {
  const l = luma(r, g, b),
    s = (v: number) => Math.max(0, Math.min(255, l + (v - l) * 1.5));
  return [s(r), s(g), s(b)];
}

export function hotkeyFor(name: string, taken: (Cmd | null)[]): string {
  const used = new Set(taken.filter(Boolean).map((c) => c!.key));
  const letters = name.toUpperCase().replace(/[^A-Z]/g, '');
  // the camera's letters are never a command's; a letter the player bound to a field shortcut (./keybinds.ts) is theirs
  for (const ch of cameraLetters()) used.add(ch);
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (letterTaken(ch)) used.add(ch);
  const orders = orderLetters();
  for (const ch of letters) if (!used.has(ch) && !orders.includes(ch)) return ch;
  for (const ch of letters) if (!used.has(ch)) return ch;
  for (const ch of 'QERTZXCVBNMUIOPGHJKLY') if (!used.has(ch)) return ch;
  return 'Q';
}

function nameOf(f: Faction, k: string) {
  if (k in RESEARCH && !(k in BUILDINGS)) return RESEARCH_NAMES[f][k as ResearchKey];
  return BUILDING_NAMES[f][k as BuildingKey];
}

export function researchDesc(k: ResearchKey, f?: Faction) {
  if (k === 'bitterblood') return 'Gnash infantry eat enough of it to stop minding: Bitterium no longer hurts them.';
  if (k === 'exactor2') return `This Mass Exactor pays ${Math.round((MARK2.yield - 1) * 100)}% more, and empties its vein as much sooner: the vein holds no more.`;
  if (k === 'paladin' && f === 'horn') return 'Tusk Riders become Stealth Boars: unseen until they strike, or a foe comes close. They gain aether and a spell.';
  if (k.startsWith('melee')) return '+2 damage for infantry and cavalry.';
  if (k.startsWith('armor')) return '+2 armour for infantry and cavalry.';
  if (k.startsWith('ranged')) return '+1 piercing damage for ranged troops.';
  if (k === 'ranger') return 'Ranged troops gain +1 range and +3 sight.';
  if (k.startsWith('siege')) return '+15 damage for siege engines.';
  if (k === 'paladin') return 'Cavalry swear an oath: they gain aether and a spell.';
  if (k === 'burrow') return `Every ground soldier can dig in: ${BURROWED}`;
  if (k === 'gloom') return `Villeins work on into the dark: +${GLOOM.hp} health and +${GLOOM.armor} armour, those standing included.`;
  // what an Age opens, read from the data that holds it back
  if (k === 'feudal' || k === 'castleage' || k === 'imperiousage') {
    const t = f ?? 'crown';
    const opens = [
      ...(Object.keys(BUILDINGS) as BuildingKey[]).filter((b) => buildingDef(t, b).requires.includes(k)).map((b) => BUILDING_NAMES[t][b]),
      ...(Object.keys(UNITS) as UnitKey[]).filter((u) => unitDef(t, u).requires.includes(k)).map((u) => unitName(t, u)),
    ];
    return opens.length ? `The next Age. Opens the ${opens.join(', the ')}.` : 'The next Age, which comes with the seat\'s tier.';
  }
  if (k === 'brood') return `Earned by razing a lair, not researched: ${unitName(f ?? 'coin', 'troll')}s and ${unitName(f ?? 'coin', 'warg')}s for hire.`;
  // a research that teaches a spell: the spell's own words
  const sk = (f ? FACTION_SPELLS[f] : (Object.keys(SPELLS) as SpellKey[])).find((s) => SPELLS[s].requires === k || (f && SPELL_NAMES[s] === RESEARCH_NAMES[f][k]));
  return sk ? `Teaches ${SPELL_NAMES[sk]}: ${SPELL_DESC[sk]}` : '';
}

/** Small numbers in words, for prose whose numbers come from defs. */
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const say = (n = 0) => WORDS[n] ?? String(n);

export function buildingDesc(k: BuildingKey, f: Faction) {
  const own = f === 'horn' ? gnashDesc(k) : undefined;
  if (own) return own;
  // numbers come from the data, so the text can't drift from the balance
  const mw = buildingDef(f, 'mineworks'),
    lw = buildingDef(f, 'leywell');
  const tax = buildingDef(f, 'hall').tax ?? 0;
  const d: Partial<Record<BuildingKey, string>> = {
    farm: `Feeds ${say(buildingDef(f, 'farm').food)} soldiers (+${buildingDef(f, 'farm').food ?? 0} supply).`,
    barracks: 'Trains infantry, archers, cavalry and siege.',
    mill: 'Needed for archers. Researches ranged upgrades.',
    mineworks: CARRY[f]
      ? `Raised beside a gold vein, never on it. ${unitName(f, 'worker')}s dig ${CARRY[f]!.load} gold at a time, ${say(CARRY[f]!.miners)} to a vein, and carry it here or to the ${buildingName(f, 'hall')}, whichever is nearer.`
      : `Built on a gold vein. Yields ${mw.yields?.gold ?? 0} gold a second, plus ${mw.crewYield?.gold ?? 0} for each of up to ${mw.crew ?? 0} workers inside, until its vein runs dry: then it falls in.`,
    leywell: `Built on ley stones. Yields ${lw.yields?.oil ?? 0} aether a second, plus ${lw.crewYield?.oil ?? 0} for each of up to ${lw.crew ?? 0} workers inside.`,
    village: 'Swears fealty to whoever holds the ground around it. Adds supply and sends tribute wagons.',
    pumphouse: `A Wellwright ruin, taken by standing soldiers beside it. Draws ${BUILDINGS.pumphouse.yields?.oil ?? 0} aether a second for its holder. Still pumping, mostly.`,
    watchfire: `A Wellwright ruin, taken by standing soldiers beside it. Its holder sees ${BUILDINGS.watchfire.sight} tiles around it. Somebody keeps it lit.`,
    mendinghouse: `A Wellwright ruin, taken by standing soldiers beside it. Its holder's soldiers within ${MENDING.reach} tiles heal ${MENDING.hp} health a second. The beds are still made.`,
    derrick: `Taken by standing soldiers beside it. Pumps ${BUILDINGS.derrick.yields?.gold ?? 0} gold a second for its holder out of the tar under the Waste. Nobody asks how.`,
    infirmary: `Taken by standing soldiers beside it. Its holder's soldiers within ${MENDING.reach} tiles heal ${MENDING.hp} health a second. Bring your own bandages.`,
    smith: 'Researches weapons and armour. Needed for siege.',
    tower: `Lookout post. Upgrade into a ${BUILDING_NAMES[f].guardtower} or a ${BUILDING_NAMES[f].cannontower}.`,
    hall: `Seat of power: levies ${tax} gold a second in tolls (one levy a side, however many seats). Trains workers.`,
    leystone: 'Old standing stones where aether pools. Raise a well on them.',
    lair: `A sour pool and its brood. Break it and claim the relic it leaves. Where dens are graded, the bones at the mouth tell how hungry: a Quiet Den keeps a ${DENS[0].pack.length}-warg brood and a purse of ${DENS[0].purse} gold instead of a relic, a Hungry Den a bigger brood and a champion's item as well.`,
    relic: "Steeped in a lair's aether. The first to reach it claims its power.",
    crate: "Left in the wilds by someone who isn't coming back for it. The first to reach it claims it.",
    bridge: 'Timber on old stone piers. It burns; workers can repair it.',
    watchstone: `Stand beside it with no foe there and see ${STONE.sight} tiles around it. It wears its holder's colour for all to see, hidden or not.`,
    spring: `Anyone's units within ${SPRING.reach} tiles heal ${SPRING.hp} health a second, foes included. Nobody owns it.`,
    wallow: `Two wild boars keep to this mud. Strike one and it fights back; each slain pays ${WALLOW.gold} gold.`,
    wreck: `An engine of the last war, frozen where it fell, gold still in it. Workers standing beside it strip it, ${WRECK.rate} gold a second each (Ingeneers twice that), up to ${WRECK.crew} at once, unless a foe stands there too.`,
    door: `One of a pair of old stone arches, folded into each other. Anything that stands at one, still, for ${DOOR.wait} seconds steps out of its twin across the vale. Anyone may use either.`,
    post: `Sellswords of the brood, a troll and two wargs, wait here for whoever brings a soldier and ${HIRE.cost.gold} gold. Once a side has hired, it waits ${HIRE.again} seconds for more.`,
    muster: `A ring of old standing stones where the levies muster. Stand soldiers beside it, with no foe there, to take it; it stays yours until a foe takes it back. Once the harvest is in, every side holding fewer stones than its foes loses ${MUSTER.bleed} Resolve a second for each stone short, out of ${MUSTER.resolve}. At none, it is beaten.`,
    altar: `A low stone table where a flame still gutters for the old powers. Hold the altars ${ALTAR.hold} seconds in all, soldiers by one with no foe there, and they grant one Favour for the game: the realm laid bare, your army mended, or lightning where you choose. Every side may earn one.`,
    pool: `Anyone's casters within ${SPRING.reach} tiles regain ${SPRING.mana} aether a second, foes included. Nobody owns it.`,
    shrine: `Stand beside it with no foe there, and while its relic rests on it your units within ${SHRINE.aura} tiles see a tenth farther. A Monastery's Monk may lift the relic and carry it home.`,
    rocks: 'Boulders shutting a narrow way through the ridge. Order an army to break them and the way is open for good.',
    stables: `Needed to train ${unitName(f, 'cavalry')}s.`,
    arcane: `Trains ${unitName(f, 'caster')}s and researches spells.`,
    aviary: `Trains ${unitName(f, 'air')}s.`,
    wall: 'Cheap barrier. Drag to lay a line of walls; hold Shift to keep building.',
    fortress: `A fortress of the Castle Age: it shoots arrows ${BUILDINGS.fortress.weapon!.range} tiles and trains ${unitName(f, 'longbow')}s, who outrange every archer.`,
    wonder: `Every side hears it laid out. Standing, it starts a ${WONDER.hold / 60}-minute countdown every side can see (${WONDER.wide / 60} with more than two sides); if it still stands at the end, the war is won. Up to ${WONDER.crew} Villeins raise it together.`,
    // asymmetry (docs/factions): the Lionguard's dome and the Tuskborn's totem
    wardstone: `Raises a dome ${WARD.r} tiles out: it soaks every blow struck from range at allies under it, up to ${WARD.pool}, then pops; ${WARD.after} seconds unhit and it fills again. Drinks ${WARD.drain} Energy a second; down with none.`,
    workshop: `Builds ${unitName(f, 'scout')}s and ${unitName(f, 'sapper')}s.`,
    chapel: `Researches the cavalry upgrade (${PALADIN_NAMES[f] ?? unitName(f, 'cavalry')}s).`,
  };
  if (f === 'horn' && k === 'cannontower') return `Calls lightning on a foe that leaps to up to ${TOTEM.arcs} more within ${TOTEM.hop} tiles, weaker each time. Runs on power: short of it, it falls silent.`;
  if (f === 'wild') {
    const w: Partial<Record<BuildingKey, string>> = {
      hall: `Seat of the wood: levies ${tax} gold a second (one levy a side). Trains ${unitName(f, 'worker')}s and the Green Warden.`,
      tower: 'Strikes with roots that hold a foe in place for a moment.',
      farm: `Feeds six. Its pool mends the health and aether of our own within ${ELMS.well.reach} tiles while it holds light, and fills twice as fast at night.`,
    };
    const walks = ['hall', 'keep', 'castle', 'barracks', 'arcane', 'aviary', 'tower'].includes(k) ? ' Can uproot and walk.' : '';
    return (w[k] ?? d[k] ?? '') + ' Grows by itself once planted, faster near trees.' + walks;
  }
  if (f === 'rime') {
    const reach = RIME.reach[k] ?? 0;
    const r: Partial<Record<BuildingKey, string>> = {
      tower: `Fires a chilling bolt. Spreads rime ${reach} tiles. The Speaker calls the Overmaw's Hand down over a colony.`,
      wall: 'Cheap, and stands only on rime. Weeps in a ley storm.',
      tumour: `Laid by Hild on her rime. Spreads rime ${reach} tiles about it. Easy to kill, and worth killing.`,
      hall: `A Maw: every one of them hatches here, from its larvae (up to ${SWARM.larvae.max}, one every ${SWARM.larvae.every} seconds). Feeds six. Only one Maw levies tolls (${tax} gold a second). ${unitName(f, 'worker')}s carry their gold to the nearest Maw: put one down by a vein.`,
      barracks: `Lets the Maws hatch ${unitName(f, 'melee')}s, and morph them into ${unitName(f, 'sapper')}s.`,
      mill: `Lets the Maws hatch ${unitName(f, 'ranged')}s. Researches their spines.`,
      stables: `Lets ${unitName(f, 'ranged')}s morph into ${unitName(f, 'cavalry')}s.`,
      arcane: `Lets the Maws hatch ${unitName(f, 'caster')}s. Researches their spells.`,
      aviary: `Lets the Maws hatch ${unitName(f, 'air')}s.`,
      workshop: `Lets the Maws hatch ${unitName(f, 'siege')}s and ${unitName(f, 'wearer')}s.`,
    };
    if (k === 'keep' || k === 'castle') return r.hall + ` Researches Burrow. Spreads rime ${reach} tiles.`;
    if (k === 'hall') return r.hall + ` May go down off the rime, and spreads its own ${reach} tiles.`;
    return (r[k] ?? d[k] ?? '') + (k === 'tower' || k === 'wall' || k === 'tumour' ? '' : ' Stands only on rime.');
  }
  return d[k] ?? '';
}

/**
 * A building's line on the selection card: its own short line where its description opens past the card or says
 * too little there, else the description's opening sentences that fit (cardLine in defs.ts). Numbers from the data.
 */
export function buildingCard(k: BuildingKey, f: Faction) {
  const own = f === 'horn' ? gnashCard(k) : undefined;
  if (own) return own;
  if (f === 'wild' && k === 'farm') return 'Feeds six. Its pool mends the health and aether of our own nearby.';
  const mw = buildingDef(f, 'mineworks'),
    lw = buildingDef(f, 'leywell');
  const each = (crew: number | undefined, more: number | undefined) => (crew && more ? `, and ${more} more for each worker inside` : '');
  const d: Partial<Record<BuildingKey, string>> = {
    mineworks: `Built on a gold vein. Yields ${mw.yields?.gold ?? 0} gold a second${each(mw.crew, mw.crewYield?.gold)}, until it runs dry.`,
    leywell: `Built on ley stones. Yields ${lw.yields?.oil ?? 0} aether a second${each(lw.crew, lw.crewYield?.oil)}.`,
    wardstone: `Raises a dome that soaks blows struck from range at allies under it, up to ${WARD.pool}.`,
    fortress: `A Castle Age fortress: shoots arrows ${BUILDINGS.fortress.weapon!.range} tiles and trains ${unitName(f, 'longbow')}s.`,
    wonder: `If it stands through a ${WONDER.hold / 60}-minute countdown every side can see, the war is won.`,
    village: 'Swears fealty to whoever holds the ground around it: supply and tribute wagons.',
    pumphouse: `A Wellwright ruin, held by standing beside it: draws ${BUILDINGS.pumphouse.yields?.oil ?? 0} aether a second.`,
    watchfire: `A Wellwright ruin, held by standing beside it: its holder sees ${BUILDINGS.watchfire.sight} tiles round it.`,
    mendinghouse: "A Wellwright ruin, held by standing beside it: heals its holder's soldiers nearby.",
    derrick: `Held by standing beside it: pumps ${BUILDINGS.derrick.yields?.gold ?? 0} gold a second.`,
    infirmary: "Held by standing beside it: heals its holder's soldiers nearby.",
    rocks: 'Boulders shutting a way through the ridge. Break them and it is open for good.',
  };
  return d[k] ?? cardLine(buildingDesc(k, f));
}

/** A command's key as its card tab shows it. */
const keyText = (k: string) => (k === 'Escape' ? 'Esc' : k);

/** Two of the same kind (a chip's Ctrl-click): units by key, buildings by key, never a unit and a building. */
const sameKind = (a: Entity, b: Entity) => (a as Unit).key === (b as Unit).key && a instanceof Building === b instanceof Building && a.team === b.team;

/** The share of a spell's aether its caster still lacks. */
const charging = (have: number, need: number) => (need > 0 && have < need ? 1 - have / need : 0);

function costHtml(c: Cost, p: { gold: number; oil: number }, extra = '') {
  const part = (k: 'gold' | 'oil') => (c[k] ? `<span class="c ${p[k] < c[k] ? 'short' : ''}"><i>${RES_ICON[k]}</i>${c[k]}</span>` : '');
  return `<span class="cost">${part('gold')}${part('oil')}${extra}</span>`;
}

function modeText(m: NonNullable<Input['mode']>) {
  switch (m.kind) {
    case 'build':
      return 'Choose a building site';
    case 'cast':
      return `Cast ${SPELL_NAMES[m.spell]}`;
    case 'ground':
      return 'Attack ground';
    case 'callin':
      return 'Where should the company march?';
    case 'rally':
      return 'Set rally point';
    case 'ping':
      return 'Ping for your allies';
    case 'scroll':
      return `Read ${WARE_NAMES[m.ware]}`;
    case 'favour':
      return 'Where should the Thunder fall?';
    default:
      return m.kind[0].toUpperCase() + m.kind.slice(1);
  }
}

export { costString };
export type { Team };
