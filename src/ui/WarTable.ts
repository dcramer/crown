import { pressed } from './keybinds';
import { layersOpen } from './layer';
import { uiScale } from './dialogs';
import { isSeat } from '../core/defs';
/**
 * The war table: zoom out past 1× and the realm becomes an inked parchment map on the commander's
 * table. Armies are heraldic tokens (one shield per cluster, with its strength), buildings are seals,
 * villages little cottages, veins gold marks; unexplored land is blank vellum. Box-select and
 * right-click orders work here as on the field; roll the wheel forward to descend where you point.
 * The ` key (below Esc) toggles it.
 */
import { TEAM_CSS, TEAM_RAMPS } from '../pixel/palette';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import type { Game } from '../core/Game';
import type { Input } from './Input';
import { Ground, N, TILE, type GameMap } from '../world/GameMap';
import { hash2 } from '../pixel/Pix';
import { moveCmd } from '../core/Commands';
import { NEUTRAL } from '../core/defs';

const PX = 4; // parchment pixels per tile
const SIZE = N * PX;
/** Side colours on the war table's parchment: each seat's own (pixel/palette.ts), and its ramp's dark step for the ink round it. */
const TEAM = (t: number) => (t === NEUTRAL ? '#7a7466' : TEAM_CSS[t]);
const TEAM_DK = (t: number) => (t === NEUTRAL ? '#3a3630' : `#${TEAM_RAMPS[t][1].toString(16).padStart(6, '0')}`);
const INK = '#3a2c1e';

type Cluster = { team: number; x: number; z: number; units: Unit[] };

/** The unit most of a band are (by key), for its strategic icon. */
function mostOf(units: Unit[]): Unit {
  const n = new Map<string, number>();
  let best = units[0],
    top = 0;
  for (const u of units) {
    const c = (n.get(u.key) ?? 0) + 1;
    n.set(u.key, c);
    if (c > top) (top = c), (best = u);
  }
  return best;
}

export class WarTable {
  open = false;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private base: HTMLCanvasElement;
  private fogged: HTMLCanvasElement;
  private fogT = 0;
  private baseVer = -1;
  private drag: { x: number; y: number; cx: number; cy: number } | null = null;
  private pings: { x: number; z: number; t: number; c: string }[] = [];
  private view = { ox: 0, oy: 0, k: 1 };
  /** Where the field's camera stood when the table opened: a descent into the unknown goes back there. */
  private back = { x: 0, z: 0, zoom: 1 };

  constructor(
    private game: Game,
    private input: Input,
  ) {
    this.base = document.createElement('canvas');
    this.base.width = this.base.height = SIZE;
    this.fogged = document.createElement('canvas');
    this.fogged.width = this.fogged.height = SIZE;
    const c = document.createElement('canvas');
    c.className = 'war-table';
    // between the battlefield and the HUD: the bottom bar (minimap, selection, orders) stays usable
    c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;z-index:4;display:none;cursor:crosshair;image-rendering:auto';
    document.body.appendChild(c);
    this.canvas = c;
    this.ctx = c.getContext('2d')!;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => this.onDown(e));
    const life = { signal: game.life.signal };
    window.addEventListener('pointermove', (e) => this.onMove(e), life);
    window.addEventListener('pointerup', (e) => this.onUp(e), life);
    game.life.signal.addEventListener('abort', () => c.remove());
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.deltaY < 0) this.descend(e.clientX, e.clientY);
      },
      { passive: false },
    );
    window.addEventListener('keydown', (e) => {
      // Tab is the HUD's (unit types in a mixed selection); a dialog's field (the chat box) keeps its keys
      if (layersOpen()) return;
      if (pressed(e, 'warTable') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (this.game.state === 'playing' || this.open) this.toggle();
      }
      // Esc is the HUD's: it folds the table in its turn (HUD.escape)
    }, life);
    game.rig.onZoomPast = () => this.toggle(true);
  }

  toggle(on = !this.open) {
    if (on === this.open) return;
    this.open = on;
    this.canvas.style.display = on ? 'block' : 'none';
    // the field's floating bars and labels belong to the 3D view
    for (const el of document.querySelectorAll<HTMLElement>('.hud .overlay, .hud .text-layer')) el.style.visibility = on ? 'hidden' : '';
    this.game.rig.mouse.inside = false;
    if (on) {
      const rig = this.game.rig;
      // the view before the wheel-out began (it passed through every step down to 1x on the way here)
      this.back = { ...rig.restView() };
      this.fogT = 0;
      this.game.sound.play('parchment');
    } else {
      // back to the field as it was: the spot and the zoom (descend then moves to the cursor over known ground)
      this.game.rig.setZoom(this.back.zoom);
      this.game.rig.jumpTo(this.back.x, this.back.z);
      this.game.sound.play('uiBack');
    }
  }

  /**
   * Back down to the field: at the point under the cursor if that ground is known, else to where the table
   * was opened (a wheel back in over blank vellum dropped the camera into black unexplored ground).
   */
  private descend(sx: number, sy: number) {
    const g = this.game;
    const w = this.toWorld(sx, sy);
    const known = w.x >= 0 && w.z >= 0 && w.x < N * TILE && w.z < N * TILE && (g.fog.revealAll || g.fog.isExplored(w.x, w.z));
    const to = known ? w : this.back;
    this.toggle(false);
    g.rig.jumpTo(to.x, to.z);
  }

  // ---------------------------------------------------------------------------
  // painting

  /** The parchment itself: terrain inked once (redrawn when the map's walkability changes). */
  private paintBase() {
    const m = this.game.map;
    const ctx = this.base.getContext('2d')!;
    ctx.putImageData(paintVellum(m, SIZE, PX), 0, 0);
    // a double ink frame round the sheet
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, SIZE - 3, SIZE - 3);
    ctx.lineWidth = 1;
    ctx.strokeRect(7.5, 7.5, SIZE - 15, SIZE - 15);
    this.baseVer = m.version;
  }

  /** Unexplored land is blank vellum, as on the field and the minimap: only the faintest lie of the land shows through. */
  private paintFog() {
    const f = this.game.fog;
    const ctx = this.fogged.getContext('2d')!;
    ctx.drawImage(this.base, 0, 0);
    if (f.revealAll) return;
    ctx.fillStyle = 'rgba(239,229,198,0.96)';
    for (let tz = 0; tz < N; tz++)
      for (let tx = 0; tx < N; tx++) if (!f.isExplored(tx * TILE + 1, tz * TILE + 1)) ctx.fillRect(tx * PX, tz * PX, PX, PX);
  }

  private layout() {
    const c = this.canvas;
    // the console's height (style.css --hud-h) at the player's interface size
    const hudH = Math.round(156 * uiScale());
    const W = window.innerWidth,
      H = window.innerHeight - hudH;
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
      c.style.height = `${H}px`;
    }
    const k = Math.min((W - 40) / N, (H - 40) / N);
    this.view = { k, ox: (W - k * N) / 2, oy: (H - k * N) / 2 };
  }

  private toScreen(x: number, z: number) {
    const v = this.view;
    return { x: v.ox + (x / TILE) * v.k, y: v.oy + (z / TILE) * v.k };
  }
  private toWorld(sx: number, sy: number) {
    const v = this.view;
    return { x: ((sx - v.ox) / v.k) * TILE, z: ((sy - v.oy) / v.k) * TILE };
  }

  update(dt: number) {
    if (!this.open) return;
    const g = this.game;
    if (this.baseVer !== g.map.version) {
      this.paintBase();
      this.fogT = 0;
    }
    this.fogT -= dt;
    if (this.fogT <= 0) {
      this.fogT = 1;
      this.paintFog();
    }
    this.layout();
    const ctx = this.ctx;
    const v = this.view;
    const W = this.canvas.width,
      H = this.canvas.height;
    // the table under the sheet
    ctx.fillStyle = '#2a1d12';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(v.ox + 6, v.oy + 8, v.k * N, v.k * N);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.fogged, v.ox, v.oy, v.k * N, v.k * N);

    const me = g.localTeam;
    // a building is remembered once its ground is explored; a vein or village out in the blank is not yet known
    const seen = (e: Entity) => e.team === me || g.isVisible(e) || (e instanceof Building && (g.fog.revealAll || g.fog.isExplored(e.cx, e.cz)));
    // seals: buildings and sites
    for (const e of g.entities) {
      if (!(e instanceof Building) || e.dead || e.removed || !seen(e)) continue;
      const s = this.toScreen(e.cx, e.cz);
      const r = Math.max(3, (e.size * v.k) / 2);
      if (e.key === 'goldmine') this.diamond(s.x, s.y, r * 0.8, '#d8a830', INK);
      else if (e.key === 'leystone') this.diamond(s.x, s.y, r * 0.7, '#9c70b8', INK);
      else if (e.key === 'village') this.cottage(s.x, s.y, r, e.team);
      else {
        ctx.fillStyle = TEAM(e.team);
        ctx.strokeStyle = TEAM_DK(e.team);
        ctx.lineWidth = 1;
        ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
        ctx.strokeRect(s.x - r + 0.5, s.y - r + 0.5, r * 2 - 1, r * 2 - 1);
        if (isSeat(e.key)) this.crown(s.x, s.y - r - 2, r);
        else if (e.key === 'mineworks') this.diamond(s.x, s.y, r * 0.5, '#f0c848', INK);
        else if (e.key === 'leywell') this.diamond(s.x, s.y, r * 0.5, '#c8a8ff', INK);
      }
    }
    // tokens: units gathered into clusters per team
    const clusters = this.clusters(seen);
    const sel = new Set(g.selection);
    const fights: { x: number; y: number }[] = [];
    // the Supreme Council read the war in strategic icons, a shape per class (their SupCom nod, ART-BIBLE §4)
    const strat = g.players[me]?.faction === 'well';
    for (const cl of clusters) {
      const s = this.toScreen(cl.x, cl.z);
      const n = cl.units.length;
      const picked = cl.units.some((u) => sel.has(u));
      if (cl.units.every((u) => u.key === 'wagon')) {
        ctx.fillStyle = '#e8c560';
        ctx.strokeStyle = TEAM_DK(cl.team);
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        continue;
      }
      if (n <= 2) {
        for (const u of cl.units) {
          const p = this.toScreen(u.pos.x, u.pos.z);
          if (strat) {
            this.strategic(p.x, p.y, u, cl.team, picked);
            continue;
          }
          ctx.fillStyle = TEAM(cl.team);
          ctx.strokeStyle = picked ? '#ffffff' : TEAM_DK(cl.team);
          ctx.lineWidth = picked ? 2 : 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        const r = 7 + Math.sqrt(n) * 1.6;
        this.shield(s.x, s.y, r, cl.team, n, picked);
        // the class most of the band are, over the shield
        if (strat) this.strategic(s.x, s.y - r * 0.9 - 6, mostOf(cl.units), cl.team, false, 4);
      }
      for (const o of clusters) if (o.team !== cl.team && Math.hypot(o.x - cl.x, o.z - cl.z) < 14 * TILE) fights.push({ x: (s.x + this.toScreen(o.x, o.z).x) / 2, y: (s.y + this.toScreen(o.x, o.z).y) / 2 });
    }
    // crossed swords where armies meet, pulsing
    const pulse = 0.6 + Math.sin(g.time * 6) * 0.4;
    for (const f of fights) this.swords(f.x, f.y, 7 + pulse * 2);
    // order pings
    this.pings = this.pings.filter((p) => g.time - p.t < 0.8);
    for (const p of this.pings) {
      const s = this.toScreen(p.x, p.z);
      ctx.strokeStyle = p.c;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4 + (g.time - p.t) * 18, 0, Math.PI * 2);
      ctx.stroke();
    }
    // box selection
    if (this.drag && Math.hypot(this.drag.cx - this.drag.x, this.drag.cy - this.drag.y) > 4) {
      ctx.strokeStyle = '#f4ecd0';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(Math.min(this.drag.x, this.drag.cx) + 0.5, Math.min(this.drag.y, this.drag.cy) + 0.5, Math.abs(this.drag.cx - this.drag.x), Math.abs(this.drag.cy - this.drag.y));
      ctx.setLineDash([]);
    }
    // a title cartouche
    ctx.font = '600 15px "Cinzel", serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8d8b0';
    ctx.fillText(this.game.map.name, v.ox + 4, Math.max(16, v.oy - 8));
    // the hint sits beside the title, clear of the resource bar on the right
    const tw = ctx.measureText(this.game.map.name).width;
    ctx.font = '13px "Alegreya Sans", sans-serif';
    ctx.fillStyle = '#b8a888';
    ctx.fillText('·  wheel up to descend  ·  ` to return  ·  right-click to march', v.ox + 16 + tw, Math.max(16, v.oy - 8));
  }

  /** Units of each side gathered on an 8-tile grid, then merged with near neighbours. */
  private clusters(seen: (e: Entity) => boolean): Cluster[] {
    const cell = 8 * TILE;
    const map = new Map<string, Cluster>();
    for (const t of this.game.players)
      for (const u of t.units) {
        if (u.dead || u.hidden || u.key === 'critter' || !seen(u)) continue;
        const k = `${t.team}:${Math.floor(u.pos.x / cell)},${Math.floor(u.pos.z / cell)}`;
        let c = map.get(k);
        if (!c) map.set(k, (c = { team: t.team, x: 0, z: 0, units: [] }));
        c.units.push(u);
      }
    const out = [...map.values()];
    for (const c of out) {
      c.x = c.units.reduce((s, u) => s + u.pos.x, 0) / c.units.length;
      c.z = c.units.reduce((s, u) => s + u.pos.z, 0) / c.units.length;
    }
    // fold clusters that ended up on top of each other
    for (let i = 0; i < out.length; i++)
      for (let j = out.length - 1; j > i; j--) {
        const a = out[i],
          b = out[j];
        if (a.team !== b.team || Math.hypot(a.x - b.x, a.z - b.z) > cell * 0.9) continue;
        const n = a.units.length + b.units.length;
        a.x = (a.x * a.units.length + b.x * b.units.length) / n;
        a.z = (a.z * a.units.length + b.z * b.units.length) / n;
        a.units.push(...b.units);
        out.splice(j, 1);
      }
    return out;
  }

  // ---- glyphs -----------------------------------------------------------------

  /**
   * A strategic icon: the frame says where it fights (a square on the ground, a delta in the air, a diamond for a
   * champion or a walking engine), the mark inside what it does (a cross builds, a bar closes in, a dot shoots,
   * a ring throws from afar, nothing for a scout).
   */
  private strategic(x: number, y: number, u: Unit, team: number, picked: boolean, s = 5) {
    const ctx = this.ctx;
    const d = u.def;
    const big = !!d.hero || u.key === 'colossus' || u.key === 'golem';
    const r = big ? s * 1.4 : s;
    ctx.beginPath();
    if (u.domain === 'air') {
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * 1.15, y + r * 0.8);
      ctx.lineTo(x - r * 1.15, y + r * 0.8);
    } else if (big) {
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
    } else ctx.rect(x - r, y - r, r * 2, r * 2);
    ctx.closePath();
    ctx.fillStyle = TEAM(team);
    ctx.fill();
    ctx.lineWidth = picked ? 2 : 1.2;
    ctx.strokeStyle = picked ? '#fff6d8' : TEAM_DK(team);
    ctx.stroke();
    const m = r * 0.5;
    const my = u.domain === 'air' ? y + r * 0.2 : y;
    ctx.strokeStyle = ctx.fillStyle = '#fff6e0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (d.worker) {
      ctx.moveTo(x - m, my);
      ctx.lineTo(x + m, my);
      ctx.moveTo(x, my - m);
      ctx.lineTo(x, my + m);
      ctx.stroke();
    } else if (d.range >= 6) {
      ctx.arc(x, my, m * 0.8, 0, Math.PI * 2);
      ctx.stroke();
    } else if (d.range >= 2) {
      ctx.arc(x, my, m * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.basic + d.piercing > 0) {
      ctx.moveTo(x - m, my);
      ctx.lineTo(x + m, my);
      ctx.stroke();
    }
  }

  private shield(x: number, y: number, r: number, team: number, n: number, picked: boolean) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r * 0.9);
    ctx.lineTo(x + r, y - r * 0.9);
    ctx.lineTo(x + r, y);
    ctx.quadraticCurveTo(x + r, y + r * 0.8, x, y + r * 1.15);
    ctx.quadraticCurveTo(x - r, y + r * 0.8, x - r, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.save();
    ctx.translate(2, 3);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = TEAM(team);
    ctx.fill();
    ctx.lineWidth = picked ? 2.5 : 1.5;
    ctx.strokeStyle = picked ? '#fff6d8' : TEAM_DK(team);
    ctx.stroke();
    // a pale chief across the top, the count on the field
    ctx.fillStyle = 'rgba(255,240,200,0.35)';
    ctx.fillRect(x - r + 2, y - r * 0.9 + 2, r * 2 - 4, r * 0.45);
    ctx.font = `700 ${Math.round(r * 0.95)}px "Cinzel", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(String(n), x, y + r * 0.15);
    ctx.textBaseline = 'alphabetic';
  }

  private diamond(x: number, y: number, r: number, fill: string, stroke: string) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  private cottage(x: number, y: number, r: number, team: number) {
    const ctx = this.ctx;
    ctx.fillStyle = team === NEUTRAL ? '#d8c8a0' : TEAM(team);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.fillRect(x - r * 0.7, y - r * 0.2, r * 1.4, r * 0.9);
    ctx.strokeRect(x - r * 0.7, y - r * 0.2, r * 1.4, r * 0.9);
    ctx.beginPath();
    ctx.moveTo(x - r * 0.9, y - r * 0.2);
    ctx.lineTo(x, y - r);
    ctx.lineTo(x + r * 0.9, y - r * 0.2);
    ctx.closePath();
    ctx.fillStyle = '#9a7838';
    ctx.fill();
    ctx.stroke();
  }

  private crown(x: number, y: number, r: number) {
    const ctx = this.ctx;
    const w = Math.max(5, r * 0.9);
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x - w, y - w * 0.8);
    ctx.lineTo(x - w * 0.5, y - w * 0.35);
    ctx.lineTo(x, y - w);
    ctx.lineTo(x + w * 0.5, y - w * 0.35);
    ctx.lineTo(x + w, y - w * 0.8);
    ctx.lineTo(x + w, y);
    ctx.closePath();
    ctx.fillStyle = '#e8c560';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  private swords(x: number, y: number, r: number) {
    const ctx = this.ctx;
    ctx.strokeStyle = '#2a1a10';
    ctx.lineWidth = 3;
    for (const s of [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(x - r * s, y - r);
      ctx.lineTo(x + r * s, y + r);
      ctx.stroke();
    }
    ctx.strokeStyle = '#e8e0c8';
    ctx.lineWidth = 1.5;
    for (const s of [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(x - r * s, y - r);
      ctx.lineTo(x + r * s, y + r);
      ctx.stroke();
    }
  }

  // ---- orders -----------------------------------------------------------------

  private onDown(e: PointerEvent) {
    if (e.button === 0) this.drag = { x: e.offsetX, y: e.offsetY, cx: e.offsetX, cy: e.offsetY };
    else if (e.button === 2) this.order(e.offsetX, e.offsetY);
  }
  private onMove(e: PointerEvent) {
    if (!this.drag) return;
    const r = this.canvas.getBoundingClientRect();
    this.drag.cx = e.clientX - r.left;
    this.drag.cy = e.clientY - r.top;
  }
  private onUp(e: PointerEvent) {
    const d = this.drag;
    if (!d || e.button !== 0) return;
    this.drag = null;
    const g = this.game;
    const own = g.players[g.localTeam].units.filter((u) => !u.dead && !u.hidden && u.key !== 'wagon');
    let picked: Unit[];
    if (Math.hypot(d.cx - d.x, d.cy - d.y) <= 4) {
      // a click takes the whole token under the cursor
      const w = this.toWorld(d.x, d.y);
      const reach = Math.max(6 * TILE, (10 / this.view.k) * TILE);
      const near = own.filter((u) => Math.hypot(u.pos.x - w.x, u.pos.z - w.z) < reach);
      const c = this.clusters((x) => near.includes(x as Unit)).sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0];
      picked = c ? c.units : [];
    } else {
      const a = this.toWorld(Math.min(d.x, d.cx), Math.min(d.y, d.cy)),
        b = this.toWorld(Math.max(d.x, d.cx), Math.max(d.y, d.cy));
      picked = own.filter((u) => u.pos.x >= a.x && u.pos.x <= b.x && u.pos.z >= a.z && u.pos.z <= b.z);
      if (picked.some((u) => !u.isWorker)) picked = picked.filter((u) => !u.isWorker);
    }
    if (e.shiftKey) picked = [...new Set([...(g.selection.filter((s) => s instanceof Unit && s.team === g.localTeam) as Unit[]), ...picked])];
    this.input.setSelection(picked);
  }

  private order(sx: number, sy: number) {
    const g = this.game;
    const units = g.selection.filter((s): s is Unit => s instanceof Unit && s.team === g.localTeam && !s.dead);
    if (!units.length) return;
    const w = this.toWorld(sx, sy);
    // from the table, soldiers march ready to fight; workers simply go
    const soldiers = units.filter((u) => !u.isWorker),
      workers = units.filter((u) => u.isWorker);
    if (soldiers.length) g.issue(moveCmd(soldiers, w.x, w.z, 'attackMove'));
    if (workers.length) g.issue(moveCmd(workers, w.x, w.z, 'move'));
    this.pings.push({ x: w.x, z: w.z, t: g.time, c: soldiers.length ? '#ff8a6a' : '#9aff9a' });
    g.sound.play('click');
  }
}

/**
 * The war table's parchment: the map inked in vellum, `px` parchment pixels per tile (the war table
 * uses 4; the skirmish screen's preview a fraction of one).
 */
export function paintVellum(m: GameMap, size: number, px: number): ImageData {
  const img = new ImageData(size, size);
  const d = img.data;
  const put = (x: number, y: number, c: number) => {
    const o = (y * size + x) * 4;
    d[o] = (c >> 16) & 255;
    d[o + 1] = (c >> 8) & 255;
    d[o + 2] = c & 255;
    d[o + 3] = 255;
  };
  const g = (tx: number, tz: number) => (m.inBounds(tx, tz) ? m.ground[tz * N + tx] : Ground.Rock);
  const isWater = (v: number) => v === Ground.Water || v === Ground.Shallow;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const tx = (x / px) | 0,
        tz = (y / px) | 0;
      const i = tz * N + tx;
      const gr = m.ground[i];
      const lx = x % px,
        ly = y % px;
      // vellum: a warm ground with slow stains and fine grain
      const stain = hash2(x >> 5, y >> 5, 3) * 0.5 + hash2(x >> 3, y >> 3, 4) * 0.3 + hash2(x, y, 5) * 0.2;
      let c = stain > 0.62 ? 0xdfcfa4 : stain > 0.4 ? 0xe6d7b0 : 0xebdeb9;
      if (m.level[i]) c = stain > 0.5 ? 0xd9c594 : 0xe0cd9e; // high ground, washed a shade darker
      if (isWater(gr)) {
        const shore = [g(tx + 1, tz), g(tx - 1, tz), g(tx, tz + 1), g(tx, tz - 1)].some((v) => !isWater(v) && v !== Ground.Ford && v !== Ground.Bridge);
        c = gr === Ground.Water ? 0x7894a4 : 0x9ab4ba;
        if (shore && (lx === 0 || ly === 0 || lx === px - 1 || ly === px - 1) && hash2(x, y, 6) < 0.7) c = 0x4c5e68;
        else if ((x + y * 3) % 11 === 0) c = 0x7c98a4; // a wash of ripples
      } else if (gr === Ground.Ford) c = (x + y) % 3 === 0 ? 0x7c98a4 : 0xb7c6c0;
      else if (gr === Ground.Bridge) c = lx === 0 || lx === px - 1 ? 0x4a3420 : 0x8a6440;
      else if (gr === Ground.Ice) c = (x * 3 + y) % 13 === 0 ? 0x7c98a4 : 0xc4d0cc; // a frozen mere, its cracks inked
      else if (gr === Ground.Rock) {
        // mountains: hachured slopes
        c = 0xcdb98c;
        if ((x - y + 64) % 3 === 0) c = 0x7a6448;
        if (hash2(tx, tz, 7) < 0.25 && ly < 2 && lx > 0) c = 0x4a3a28;
      } else if (gr === Ground.Cliff) c = (x + y) % 2 === 0 ? 0x5a4630 : 0x8a7454;
      else if (gr === Ground.Marsh) {
        if (ly === 2 && (lx === 1 || lx === 3) && hash2(tx, tz, 8) < 0.6) c = 0x6f7a4a;
      }
      if (m.road[i] && !isWater(gr) && gr !== Ground.Bridge) c = (x + y) % 4 < 2 ? 0x9a6a3e : 0xb8885a;
      if (m.trees[i] && (gr === Ground.Grass || gr === Ground.Dirt || gr === Ground.Marsh)) {
        // a wood: little inked crowns on a green wash
        c = 0xb6b986;
        const t = hash2(tx, tz, 9);
        if (t < 0.8 && ((lx === 1 && ly === 1) || (lx === 2 && ly === 1) || (lx === 1 && ly === 2) || (lx === 2 && ly === 2))) c = ly === 1 ? 0x6e7a46 : 0x4e5a32;
        // too small a sheet for crowns (a preview): ink the wood as a stipple instead
        else if (px < 2) c = hash2(x, y, 9) < 0.45 ? 0x6e7a46 : (x + y) % 2 ? 0xa8ab78 : 0x8a9058;
      }
      put(x, y, c);
    }
  return img;
}
