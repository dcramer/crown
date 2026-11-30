import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Input } from './Input';
import { BUILDINGS, UNITS, TEAM_INFO, type BuildingType, type UnitType } from '../core/defs';
import { itemCost, type QueueKind } from '../core/Player';
import { Unit, HARVEST_CAPACITY } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { MAP_TILES, TILE, WORLD } from '../world/constants';

interface Cameo {
  kind: 'unit' | 'building';
  type: string;
  el: HTMLButtonElement;
  clock: HTMLDivElement;
  count: HTMLDivElement;
  status: HTMLDivElement;
}

const TABS: { id: QueueKind; label: string; items: { kind: 'unit' | 'building'; type: string }[] }[] = [
  {
    id: 'structure',
    label: 'Base',
    items: (['power', 'refinery', 'barracks', 'factory', 'uplink'] as BuildingType[]).map((type) => ({ kind: 'building' as const, type })),
  },
  { id: 'defense', label: 'Defense', items: (['tower', 'cannon'] as BuildingType[]).map((type) => ({ kind: 'building' as const, type })) },
  { id: 'infantry', label: 'Infantry', items: (['trooper', 'lancer'] as UnitType[]).map((type) => ({ kind: 'unit' as const, type })) },
  {
    id: 'vehicle',
    label: 'Vehicles',
    items: (['raider', 'striker', 'titan', 'harvester'] as UnitType[]).map((type) => ({ kind: 'unit' as const, type })),
  },
];

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
};

export class HUD {
  private root: HTMLDivElement;
  private overlay: HTMLCanvasElement;
  private octx: CanvasRenderingContext2D;
  private minimap: HTMLCanvasElement;
  private mctx: CanvasRenderingContext2D;
  private terrainImg: HTMLCanvasElement;
  private fogCanvas: HTMLCanvasElement;
  private fogImg: ImageData;
  private noSignal: HTMLDivElement;
  private creditsEl: HTMLDivElement;
  private powerFill: HTMLDivElement;
  private powerUse: HTMLDivElement;
  private powerLabel: HTMLDivElement;
  private tabEls = new Map<QueueKind, HTMLButtonElement>();
  private grid: HTMLDivElement;
  private cameos: Cameo[] = [];
  private tab: QueueKind = 'structure';
  private msgBox: HTMLDivElement;
  private selPanel: HTMLDivElement;
  private tooltip: HTMLDivElement;
  private help: HTMLDivElement;
  private shownCredits = 0;
  private slowTimer = 0;
  private miniTimer = 0;
  private selKey = '';
  private miniDrag = false;

  constructor(
    private game: Game,
    private input: Input,
    private icons: Record<string, string>,
  ) {
    this.root = h('div', 'hud hidden');
    document.body.appendChild(this.root);

    this.overlay = h('canvas', 'overlay');
    this.octx = this.overlay.getContext('2d')!;
    this.root.appendChild(this.overlay);

    // sidebar
    const side = h('div', 'sidebar');
    const mmWrap = h('div', 'minimap-wrap');
    this.minimap = h('canvas', 'minimap');
    this.minimap.width = this.minimap.height = 256;
    this.mctx = this.minimap.getContext('2d')!;
    this.noSignal = h('div', 'nosignal');
    this.noSignal.innerHTML = '<span>NO UPLINK</span><small>Build an Uplink Array</small>';
    mmWrap.append(this.minimap, this.noSignal, h('div', 'mm-frame'));
    side.appendChild(mmWrap);

    const res = h('div', 'resources');
    this.creditsEl = h('div', 'credits', '0');
    const power = h('div', 'power');
    const bar = h('div', 'power-bar');
    this.powerFill = h('div', 'power-fill');
    this.powerUse = h('div', 'power-use');
    bar.append(this.powerFill, this.powerUse);
    this.powerLabel = h('div', 'power-label');
    power.append(h('div', 'power-icon', '⚡'), bar, this.powerLabel);
    res.append(this.creditsEl, power);
    side.appendChild(res);

    const tabs = h('div', 'tabs');
    for (const t of TABS) {
      const b = h('button', 'tab', t.label);
      b.onclick = () => {
        this.setTab(t.id);
        game.sound.play('click');
      };
      this.tabEls.set(t.id, b);
      tabs.appendChild(b);
    }
    side.appendChild(tabs);
    this.grid = h('div', 'build-grid');
    side.appendChild(this.grid);
    const foot = h('div', 'side-foot');
    const helpBtn = h('button', 'mini-btn', '? Controls');
    helpBtn.onclick = () => this.toggleHelp();
    const qBtn = h('button', 'mini-btn', '◐ Quality');
    qBtn.onclick = () => {
      const order = ['high', 'medium', 'low'] as const;
      const next = order[(order.indexOf(game.renderer.quality) + 1) % 3];
      game.renderer.setQuality(next);
      this.message(`Graphics: ${next}`, 'info');
    };
    foot.append(helpBtn, qBtn);
    side.appendChild(foot);
    this.root.appendChild(side);

    this.msgBox = h('div', 'messages');
    this.root.appendChild(this.msgBox);
    this.selPanel = h('div', 'sel-panel');
    this.root.appendChild(this.selPanel);
    this.tooltip = h('div', 'tooltip');
    this.root.appendChild(this.tooltip);
    this.help = h('div', 'help hidden');
    this.help.innerHTML = `
      <h2>Field Manual</h2>
      <div class="help-grid">
        <b>Left click / drag</b><span>Select units</span>
        <b>Double click</b><span>Select all of type on screen</span>
        <b>Right click</b><span>Move / attack / harvest</span>
        <b>F then click</b><span>Attack-move</span>
        <b>Ctrl + right click</b><span>Attack-move</span>
        <b>X</b><span>Stop</span>
        <b>Ctrl+1-9 / 1-9</b><span>Assign / recall group (tap twice to jump)</span>
        <b>WASD / arrows / edges</b><span>Pan camera</span>
        <b>Q / E, middle drag</b><span>Rotate camera</span>
        <b>Wheel</b><span>Zoom</span>
        <b>Space / H</b><span>Jump to selection / HQ</span>
        <b>Right click building</b><span>(with factory selected) set rally point</span>
        <b>G</b><span>Graphics quality</span>
        <b>M / V</b><span>Mute sound / voice</span>
      </div>
      <p>Build a <em>Fusion Plant</em>, then a <em>Refinery</em> to harvest glowing Lumenite. Destroy every enemy structure to win.</p>
      <button class="btn">Close</button>`;
    this.help.querySelector('button')!.onclick = () => this.toggleHelp();
    this.root.appendChild(this.help);

    this.terrainImg = this.renderTerrainImage();
    this.fogCanvas = document.createElement('canvas');
    this.fogCanvas.width = this.fogCanvas.height = MAP_TILES;
    this.fogImg = this.fogCanvas.getContext('2d')!.createImageData(MAP_TILES, MAP_TILES);

    this.bindMinimap();
    this.setTab('structure');
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.shownCredits = game.players[0].credits;
  }

  show() {
    this.root.classList.remove('hidden');
  }

  private resize() {
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.overlay.width = window.innerWidth * dpr;
    this.overlay.height = window.innerHeight * dpr;
    this.octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  toggleHelp() {
    this.help.classList.toggle('hidden');
  }

  private setTab(id: QueueKind) {
    this.tab = id;
    for (const [k, el] of this.tabEls) el.classList.toggle('active', k === id);
    this.grid.innerHTML = '';
    this.cameos = [];
    const tab = TABS.find((t) => t.id === id)!;
    for (const item of tab.items) {
      const def = item.kind === 'unit' ? UNITS[item.type as UnitType] : BUILDINGS[item.type as BuildingType];
      const el = h('button', 'cameo');
      const img = h('img');
      img.src = this.icons[item.type];
      img.draggable = false;
      const name = h('div', 'cameo-name', def.name);
      const cost = h('div', 'cameo-cost', `$${def.cost}`);
      const clock = h('div', 'cameo-clock');
      const count = h('div', 'cameo-count');
      const status = h('div', 'cameo-status');
      el.append(img, clock, name, cost, count, status);
      el.onclick = () => this.onCameo(item.kind, item.type);
      el.oncontextmenu = (e) => {
        e.preventDefault();
        if (this.game.players[0].cancel(item.kind, item.type)) {
          this.game.sound.play('click');
          if (this.input.placing === item.type) this.input.cancelPlacement();
        }
      };
      el.onmouseenter = () => this.showTooltip(el, item.kind, item.type);
      el.onmouseleave = () => this.tooltip.classList.remove('show');
      this.grid.appendChild(el);
      this.cameos.push({ kind: item.kind, type: item.type, el, clock, count, status });
    }
    this.refreshCameos();
  }

  private onCameo(kind: 'unit' | 'building', type: string) {
    const g = this.game;
    const p = g.players[0];
    const q = p.queueFor(kind, type);
    if (kind === 'building' && q.ready && q.ready.type === type) {
      this.input.beginPlacement(type as BuildingType);
      g.sound.play('click');
      return;
    }
    if (!p.canProduce(kind, type)) {
      g.sound.play('error');
      return;
    }
    if (p.enqueue(kind, type)) {
      g.sound.play('click');
      if (kind === 'unit') this.message(`Training ${UNITS[type as UnitType].name}`, 'info');
      else this.message('Building', 'info');
    } else g.sound.play('error');
  }

  private showTooltip(el: HTMLElement, kind: 'unit' | 'building', type: string) {
    const def = kind === 'unit' ? UNITS[type as UnitType] : BUILDINGS[type as BuildingType];
    const p = this.game.players[0];
    const missing = def.requires.filter((r) => !p.has(r)).map((r) => BUILDINGS[r].name);
    let stats = '';
    if (kind === 'unit') {
      const u = def as (typeof UNITS)[UnitType];
      stats = `<div class="tt-stats"><span>HP ${u.hp}</span><span>SPD ${u.speed}</span>${u.weapon ? `<span>DMG ${u.weapon.damage}</span><span>RNG ${u.weapon.range}</span>` : ''}</div>`;
    } else {
      const b = def as (typeof BUILDINGS)[BuildingType];
      stats = `<div class="tt-stats"><span>HP ${b.hp}</span><span class="${b.power < 0 ? 'neg' : 'pos'}">PWR ${b.power > 0 ? '+' : ''}${b.power}</span></div>`;
    }
    this.tooltip.innerHTML = `<div class="tt-title">${def.name}<span>$${def.cost}</span></div><div class="tt-desc">${def.desc}</div>${stats}${missing.length ? `<div class="tt-req">Requires: ${missing.join(', ')}</div>` : ''}<div class="tt-hint">Right-click to cancel</div>`;
    const r = el.getBoundingClientRect();
    this.tooltip.style.top = `${Math.min(window.innerHeight - 160, r.top)}px`;
    this.tooltip.style.right = `${window.innerWidth - r.left + 10}px`;
    this.tooltip.classList.add('show');
  }

  private refreshCameos() {
    const p = this.game.players[0];
    for (const c of this.cameos) {
      const q = p.queueFor(c.kind, c.type);
      const can = p.canProduce(c.kind, c.type);
      const head = q.items[0];
      const isHead = head && head.type === c.type;
      const n = q.count(c.type);
      const ready = q.ready && q.ready.type === c.type;
      const busy = c.kind === 'building' && !ready && (q.ready || (q.items.length > 0 && !isHead));
      c.el.classList.toggle('locked', !can);
      c.el.classList.toggle('busy', !!busy);
      c.el.classList.toggle('ready', !!ready);
      c.el.classList.toggle('building', !!isHead);
      const prog = ready ? 1 : isHead ? head.progress : 0;
      c.clock.style.setProperty('--p', `${prog * 360}deg`);
      c.clock.style.opacity = isHead || ready ? '1' : '0';
      c.count.textContent = c.kind === 'unit' && n > 1 ? `×${n}` : '';
      let status = '';
      if (ready) status = 'READY';
      else if (isHead && p.credits < 1) status = 'ON HOLD';
      else if (isHead) status = `${Math.floor(prog * 100)}%`;
      else if (!can) status = '🔒';
      c.status.textContent = status;
    }
    for (const t of TABS) {
      const q = p.queues[t.id];
      const el = this.tabEls.get(t.id)!;
      el.classList.toggle('has-ready', !!q.ready);
      el.classList.toggle('has-work', q.items.length > 0);
      el.classList.toggle('locked', !t.items.some((i) => p.canProduce(i.kind, i.type)));
    }
  }

  message(text: string, kind: 'good' | 'bad' | 'warn' | 'info') {
    const el = h('div', `msg ${kind}`, text);
    this.msgBox.prepend(el);
    while (this.msgBox.children.length > 5) this.msgBox.lastElementChild!.remove();
    setTimeout(() => el.classList.add('fade'), 3800);
    setTimeout(() => el.remove(), 4600);
  }

  showEnd(won: boolean) {
    const el = h('div', `end-screen ${won ? 'won' : 'lost'}`);
    const mins = Math.floor(this.game.time / 60),
      secs = Math.floor(this.game.time % 60);
    el.innerHTML = `<div class="end-inner"><h1>${won ? 'VICTORY' : 'DEFEAT'}</h1><p>${won ? 'The Crimson Ascendancy has been routed.' : 'Your base has fallen.'}</p><p class="end-time">Mission time ${mins}:${String(secs).padStart(2, '0')}</p><button class="btn">Play again</button></div>`;
    el.querySelector('button')!.onclick = () => location.reload();
    this.root.appendChild(el);
  }

  // ---------------------------------------------------------------------------
  // Minimap

  private renderTerrainImage() {
    const c = document.createElement('canvas');
    c.width = c.height = MAP_TILES;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(MAP_TILES, MAP_TILES);
    const t = this.game.terrain;
    const toS = (v: number) => Math.round(Math.pow(Math.min(1, v), 1 / 2.2) * 255);
    for (let z = 0; z < MAP_TILES; z++)
      for (let x = 0; x < MAP_TILES; x++) {
        const wx = x * TILE + 1,
          wz = z * TILE + 1;
        const vi = (Math.round(wz) * (WORLD + 1) + Math.round(wx)) * 3;
        let r = t.colors[vi],
          g = t.colors[vi + 1],
          b = t.colors[vi + 2];
        const hgt = t.heightAt(wx, wz);
        const n = t.normalAt(wx, wz);
        const shade = Math.max(0.35, n.x * -0.5 + n.y * 0.7 + n.z * 0.4) * 1.25;
        r *= shade;
        g *= shade;
        b *= shade;
        if (hgt < 0) {
          const d = Math.min(1, -hgt / 2.5);
          r = 0.02 + 0.04 * (1 - d);
          g = 0.12 + 0.1 * (1 - d);
          b = 0.16 + 0.08 * (1 - d);
        }
        const i = (z * MAP_TILES + x) * 4;
        img.data[i] = toS(r);
        img.data[i + 1] = toS(g);
        img.data[i + 2] = toS(b);
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  private minimapOnline() {
    const p = this.game.players[0];
    return p.buildings.some((b) => b.def.id === 'uplink' && b.active);
  }

  private bindMinimap() {
    const toWorld = (e: PointerEvent) => {
      const r = this.minimap.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * WORLD, z: ((e.clientY - r.top) / r.height) * WORLD };
    };
    this.minimap.addEventListener('contextmenu', (e) => e.preventDefault());
    this.minimap.addEventListener('pointerdown', (e) => {
      if (!this.minimapOnline()) return;
      const w = toWorld(e);
      if (e.button === 0) {
        this.miniDrag = true;
        this.game.rig.lookAt(w.x, w.z);
      } else if (e.button === 2) {
        const units = this.game.selection.filter((s): s is Unit => s instanceof Unit && s.team === 0);
        if (units.length) {
          this.game.issueMove(units, w.x, w.z, e.ctrlKey);
          this.game.sound.play('ack');
        }
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (this.miniDrag) {
        const w = toWorld(e);
        this.game.rig.lookAt(Math.max(0, Math.min(WORLD, w.x)), Math.max(0, Math.min(WORLD, w.z)));
      }
    });
    window.addEventListener('pointerup', () => (this.miniDrag = false));
  }

  private drawMinimap() {
    const ctx = this.mctx;
    const S = this.minimap.width;
    const online = this.minimapOnline();
    this.noSignal.style.display = online ? 'none' : 'flex';
    if (!online) {
      const img = ctx.createImageData(S / 4, S / 4);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 60;
        img.data[i] = v * 0.6;
        img.data[i + 1] = v * 0.9;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.imageSmoothingEnabled = false;
      const tmpC = document.createElement('canvas');
      tmpC.width = tmpC.height = S / 4;
      tmpC.getContext('2d')!.putImageData(img, 0, 0);
      ctx.drawImage(tmpC, 0, 0, S, S);
      return;
    }
    const g = this.game;
    const k = S / WORLD;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.terrainImg, 0, 0, S, S);
    // crystals
    ctx.fillStyle = '#4fffd8';
    for (const t of g.crystals.tiles) {
      if (!g.crystals.hasCrystal(t)) continue;
      const x = (t % MAP_TILES) * TILE,
        z = Math.floor(t / MAP_TILES) * TILE;
      ctx.fillRect(x * k, z * k, TILE * k, TILE * k);
    }
    // fog
    const fd = this.fogImg.data;
    const vis = g.fog.visible,
      exp = g.fog.explored;
    for (let i = 0; i < MAP_TILES * MAP_TILES; i++) {
      const a = vis[i] > 0.35 ? 0 : exp[i] ? 120 : 255;
      fd[i * 4] = 4;
      fd[i * 4 + 1] = 6;
      fd[i * 4 + 2] = 8;
      fd[i * 4 + 3] = a;
    }
    this.fogCanvas.getContext('2d')!.putImageData(this.fogImg, 0, 0);
    ctx.drawImage(this.fogCanvas, 0, 0, S, S);
    // entities
    for (const e of g.entities) {
      if (e.dead) continue;
      if (e.team !== 0 && !e.model.root.visible) continue;
      const col = e.team === 0 ? '#5fb0ff' : '#ff4a4a';
      ctx.fillStyle = col;
      if (e instanceof Building) {
        ctx.fillRect(e.tx * TILE * k, e.tz * TILE * k, e.w * TILE * k, e.h * TILE * k);
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.strokeRect(e.tx * TILE * k, e.tz * TILE * k, e.w * TILE * k, e.h * TILE * k);
      } else {
        const s = e.selected ? 5 : 3.5;
        ctx.fillRect(e.pos.x * k - s / 2, e.pos.z * k - s / 2, s, s);
        if (e.selected) {
          ctx.strokeStyle = '#fff';
          ctx.strokeRect(e.pos.x * k - s / 2, e.pos.z * k - s / 2, s, s);
        }
      }
    }
    // alerts
    for (const a of g.alerts) {
      const t = (g.time - a.t) % 1;
      ctx.strokeStyle = `rgba(255,80,60,${1 - t})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(a.x * k, a.z * k, 4 + t * 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    // camera footprint
    const corners = [
      [0, 0],
      [window.innerWidth - 300, 0],
      [window.innerWidth - 300, window.innerHeight],
      [0, window.innerHeight],
    ];
    const pts: { x: number; z: number }[] = [];
    for (const [x, y] of corners) {
      const p = this.input.screenToGround(x, y, new THREE.Vector3());
      if (p) pts.push({ x: p.x, z: p.z });
    }
    if (pts.length === 4) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x * k, p.z * k) : ctx.moveTo(p.x * k, p.z * k)));
      ctx.closePath();
      ctx.stroke();
    }
  }

  // ---------------------------------------------------------------------------
  // Selection panel

  private updateSelPanel() {
    const sel = this.game.selection.filter((e) => !e.dead);
    const key = sel.map((e) => e.id).join(',');
    if (!sel.length) {
      this.selPanel.classList.remove('show');
      this.selKey = '';
      return;
    }
    this.selPanel.classList.add('show');
    if (sel.length === 1) {
      const e = sel[0];
      const def = e instanceof Unit ? e.def : (e as Building).def;
      const hpPct = Math.round((e.hp / e.maxHp) * 100);
      let extra = '';
      if (e instanceof Unit && e.isHarvester) extra = `<div class="sp-row"><span>Cargo</span><div class="sp-bar cargo"><i style="width:${(e.cargo / HARVEST_CAPACITY) * 100}%"></i></div></div>`;
      if (e instanceof Unit && e.def.weapon) extra = `<div class="sp-stats"><span>DMG ${e.def.weapon.damage}</span><span>RNG ${e.def.weapon.range}</span><span>${e.def.armor.toUpperCase()}</span></div>`;
      if (e instanceof Building) {
        extra = `<div class="sp-stats"><span class="${e.def.power < 0 ? 'neg' : 'pos'}">PWR ${e.def.power > 0 ? '+' : ''}${e.def.power}</span>${e.active ? '' : '<span class="neg">OFFLINE</span>'}${!e.built ? '<span>DEPLOYING</span>' : ''}</div>`;
        if (e.team === 0 && ['barracks', 'factory'].includes(e.def.id)) extra += '<div class="sp-hint">Right-click ground to set rally point</div>';
      }
      const owner = TEAM_INFO[e.team].name;
      const html = `<img src="${this.icons[def.id]}"/><div class="sp-info"><div class="sp-name">${def.name}</div><div class="sp-owner t${e.team}">${owner}</div><div class="sp-row"><span>${Math.ceil(e.hp)}/${e.maxHp}</span><div class="sp-bar"><i style="width:${hpPct}%;background:${this.hpColor(e.hp / e.maxHp)}"></i></div></div>${extra}</div>`;
      this.selPanel.innerHTML = html;
      this.selPanel.className = 'sel-panel show single';
    } else {
      if (key !== this.selKey) {
        const counts = new Map<string, Entity[]>();
        for (const e of sel) {
          const id = e instanceof Unit ? e.def.id : (e as Building).def.id;
          counts.set(id, [...(counts.get(id) ?? []), e]);
        }
        this.selPanel.innerHTML = `<div class="sp-multi">${[...counts.entries()]
          .map(([id, list]) => `<div class="sp-chip" data-id="${id}"><img src="${this.icons[id]}"/><b>${list.length}</b><div class="sp-chip-hp"><i></i></div></div>`)
          .join('')}</div><div class="sp-count">${sel.length} units selected</div>`;
        this.selPanel.className = 'sel-panel show multi';
        this.selPanel.querySelectorAll<HTMLElement>('.sp-chip').forEach((chip) => {
          chip.onclick = () => {
            const id = chip.dataset.id;
            this.input.setSelection(sel.filter((e) => (e instanceof Unit ? e.def.id : (e as Building).def.id) === id));
          };
        });
      }
      this.selPanel.querySelectorAll<HTMLElement>('.sp-chip').forEach((chip) => {
        const id = chip.dataset.id;
        const list = sel.filter((e) => (e instanceof Unit ? e.def.id : (e as Building).def.id) === id);
        const f = list.reduce((s, e) => s + e.hp / e.maxHp, 0) / Math.max(1, list.length);
        const bar = chip.querySelector<HTMLElement>('.sp-chip-hp i')!;
        bar.style.width = `${f * 100}%`;
        bar.style.background = this.hpColor(f);
      });
    }
    this.selKey = key;
  }

  private hpColor(f: number) {
    return f > 0.6 ? '#4dff88' : f > 0.3 ? '#ffd23f' : '#ff4a3d';
  }

  // ---------------------------------------------------------------------------
  // Overlay (health bars, drag box)

  private drawOverlay() {
    const ctx = this.octx;
    const g = this.game;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    const show = new Set<Entity>();
    for (const e of g.selection) show.add(e);
    if (this.input.hovered) show.add(this.input.hovered);
    for (const e of g.entities) if (!e.dead && e.hp < e.maxHp && e.model.root.visible && (e.team === 0 || g.isVisibleToPlayer(e))) show.add(e);
    const p = new THREE.Vector3();
    for (const e of show) {
      if (e.dead) continue;
      p.copy(e.pos);
      p.y += e.model.height + (e.kind === 'building' ? 0.5 : 0.6);
      const s = this.input.toScreen(p);
      if (s.behind || s.x < -50 || s.y < -50 || s.x > window.innerWidth + 50 || s.y > window.innerHeight + 50) continue;
      const scale = 70 / g.rig.currentZoom;
      const w = Math.max(18, Math.min(90, (e.kind === 'building' ? 26 : 10) * e.radius * scale));
      const hpf = e.hp / e.maxHp;
      const x = s.x - w / 2,
        y = s.y;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(x - 1.5, y - 1.5, w + 3, 6);
      ctx.fillStyle = e.team === 0 ? this.hpColor(hpf) : hpf > 0.3 ? '#ff5a4a' : '#ff2a1a';
      const segs = Math.max(3, Math.round(w / 6));
      const segW = w / segs;
      const filled = hpf * segs;
      for (let i = 0; i < segs; i++) {
        const f = Math.min(1, Math.max(0, filled - i));
        if (f <= 0) break;
        ctx.fillRect(x + i * segW + 0.5, y, (segW - 1) * f, 3);
      }
      if (e instanceof Unit && e.isHarvester && e.team === 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(x - 1.5, y + 5, w + 3, 4);
        ctx.fillStyle = '#4fffd8';
        ctx.fillRect(x, y + 6, w * (e.cargo / HARVEST_CAPACITY), 2);
      }
      if (e === this.input.hovered && !e.selected) {
        ctx.font = '600 12px Rajdhani, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = e.team === 0 ? '#bfe3ff' : '#ffb3a8';
        ctx.fillText(e.name, s.x, y - 5);
      }
    }
    // rally line for selected producer
    const prod = g.selection.find((e): e is Building => e instanceof Building && e.team === 0 && ['barracks', 'factory'].includes(e.def.id));
    if (prod) {
      const a = this.input.toScreen(new THREE.Vector3(prod.cx, prod.baseY + 1, prod.cz));
      const r = prod.rally;
      const b = this.input.toScreen(new THREE.Vector3(r.x, g.terrain.heightAt(r.x, r.z), r.z));
      if (!a.behind && !b.behind) {
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -performance.now() / 40;
        ctx.strokeStyle = 'rgba(120,255,170,0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#7dffaa';
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x, b.y - 18);
        ctx.lineTo(b.x + 11, b.y - 14);
        ctx.lineTo(b.x, b.y - 10);
        ctx.fill();
      }
    }
    // drag box
    const ds = this.input.dragStart,
      dc = this.input.dragCur;
    if (ds && dc && Math.hypot(dc.x - ds.x, dc.y - ds.y) > 6) {
      const x = Math.min(ds.x, dc.x),
        y = Math.min(ds.y, dc.y),
        w = Math.abs(dc.x - ds.x),
        hh = Math.abs(dc.y - ds.y);
      ctx.fillStyle = 'rgba(90,200,255,0.08)';
      ctx.fillRect(x, y, w, hh);
      ctx.strokeStyle = 'rgba(120,220,255,0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w, hh);
    }
  }

  // ---------------------------------------------------------------------------

  update(dt: number) {
    if (this.game.state === 'title') return;
    this.input.update();
    const p = this.game.players[0];
    // ticking credits counter
    const diff = p.credits - this.shownCredits;
    this.shownCredits += Math.sign(diff) * Math.min(Math.abs(diff), Math.max(4, Math.abs(diff) * 6 * dt));
    this.creditsEl.textContent = Math.floor(this.shownCredits).toLocaleString();
    this.creditsEl.classList.toggle('flash', diff > 0.5);

    this.slowTimer -= dt;
    if (this.slowTimer <= 0) {
      this.slowTimer = 0.1;
      const max = Math.max(100, p.powerProduced, p.powerUsed) * 1.15;
      this.powerFill.style.height = `${(p.powerProduced / max) * 100}%`;
      this.powerUse.style.bottom = `${(p.powerUsed / max) * 100}%`;
      this.powerLabel.textContent = `${p.powerUsed}/${p.powerProduced}`;
      this.root.classList.toggle('low-power', p.lowPower);
      this.refreshCameos();
      this.updateSelPanel();
    }
    this.miniTimer -= dt;
    if (this.miniTimer <= 0) {
      this.miniTimer = 1 / 15;
      this.drawMinimap();
    }
    this.drawOverlay();
  }
}
