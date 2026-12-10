import type { XYZ } from '../core/vec';
import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Entity } from '../entities/Entity';
import { Unit, type Order } from '../entities/Unit';
import { moveCmd, orderCmd, toWire } from '../core/Commands';
import { canMend } from '../core/Well';
import { canAssist } from '../core/Assist';
import { PowerOverlay, gridWhy } from './PowerOverlay';
import { GnashReach } from './gnashReach';
import { drudgeRefusal } from '../core/Gnash';
import { Building } from '../entities/Building';
import { notEnough } from './notices';
import { buildingName, ageSteps, buildingDef, SPELLS, type BuildingKey, type SpellKey, type Team, NEUTRAL, type WareKey } from '../core/defs';
import { buildingModel, type SpriteBuildingModel } from '../pixel/sprites';
import { PPU } from '../render/Renderer';
import type { MarkKind } from '../render/SelectMarks';
import { N, TILE } from '../world/GameMap';
import { pesterClick } from './pester';
import { Pings } from './Pings';
import { Alerts } from './alerts';
import { annoyClick, orderQuip } from './quips';
import { UnitHit } from './hitbox';
import { ObserverControls } from './ObserverControls';

/** `a` is drawn over `b`: flyers over the ground, then painter's order (the southmost last). */
const drawnOver = (a: Unit, b: Unit) => (a.domain === 'air') !== (b.domain === 'air') ? a.domain === 'air' : a.pos.z > b.pos.z;

export type Mode =
  | { kind: 'move' | 'attack' | 'patrol' | 'ground' | 'repair' | 'harvest' | 'rally' | 'callin' | 'barrage' | 'ping' }
  | { kind: 'cast'; spell: SpellKey }
  | { kind: 'build'; key: BuildingKey }
  /** Reading a ware bought from the Pedlar's Wagon over a spot. */
  | { kind: 'scroll'; pedlar: number; ware: WareKey }
  /** Calling the Altars' Thunder down on a spot (core/Altars.ts). */
  | { kind: 'favour' };

/** A sanity bound only: armies are commanded in the hundreds. */
const MAX_SEL = 500;
/** What a drag in placement lays as a line, and the longest line one drag lays. */
const LINE: BuildingKey = 'wall';
const MAX_LINE = 48;
/** A refused site's tile marks, a third of a tile across. */
const SMALL_MARK = new THREE.Vector3(0.35, 1, 0.35);

/**
 * The tiles from one to another, edge to edge (each a step east-west or north-south from the last), so
 * every segment of a wall line joins its neighbours. Into `out`, as tz * N + tx.
 */
function tileLine(x0: number, z0: number, x1: number, z1: number, out: number[]): number[] {
  const dx = Math.abs(x1 - x0),
    dz = Math.abs(z1 - z0),
    sx = Math.sign(x1 - x0),
    sz = Math.sign(z1 - z0);
  out.length = 0;
  let x = x0,
    z = z0,
    ix = 0,
    iz = 0;
  out.push(z * N + x);
  // step along whichever axis lags the straight line more
  while ((ix < dx || iz < dz) && out.length < MAX_LINE) {
    if ((0.5 + ix) / dx < (0.5 + iz) / dz) {
      x += sx;
      ix++;
    } else {
      z += sz;
      iz++;
    }
    out.push(z * N + x);
  }
  return out;
}

export class Input {
  hovered: Entity | null = null;
  dragStart: { x: number; y: number } | null = null;
  dragCur: { x: number; y: number } | null = null;
  mode: Mode | null = null;
  mouse = { x: 0, y: 0 };
  readonly ground = new THREE.Vector3();
  hasGround = false;
  onSelectionChange: () => void = () => {};
  /** A building (or a wall's line) was placed without Shift: the card leaves the build menu. */
  onPlaced: () => void = () => {};
  private ghost: THREE.Group | null = null;
  private ghostModel: SpriteBuildingModel | null = null;
  private marks: THREE.InstancedMesh;
  /** The Wellwrought's grid: its field while placing or with a node selected, and what is off it. */
  private power: PowerOverlay;
  private reach: GnashReach;
  placeTx = 0;
  placeTz = 0;
  placeOk = false;
  private shiftBuilder: Unit | null = null;
  /** Tiles already ordered for shift-queued construction (so previews don't overlap). */
  private reserved = new Set<number>();
  /** This placement has queued a building with Shift held. */
  private queuedHere = false;
  private lastClick = { t: 0, e: null as Entity | null };
  private lastGroup = { k: -1, t: 0 };
  private panDrag: { x: number; y: number; tx: number; tz: number } | null = null;
  /** Held Shift: queued waypoints show for the whole selection. */
  shift = false;
  /** The unit type the command card follows in a mixed selection (Tab moves it on). */
  private activeType: string | null = null;
  /** Where the local side was attacked or finished work lately (Space walks back through them). */
  readonly alerts: Alerts;
  private lastIdle = -1;
  private lastArmy = 0;
  private canvas: HTMLCanvasElement;

  constructor(private game: Game) {
    this.pings = new Pings(game);
    this.alerts = new Alerts(game);
    this.canvas = game.renderer.renderer.domElement;
    const g = new THREE.PlaneGeometry(TILE * 0.92, TILE * 0.92).rotateX(-Math.PI / 2);
    this.marks = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false, depthTest: false }), MAX_LINE);
    this.marks.visible = false;
    this.marks.frustumCulled = false;
    this.marks.renderOrder = 40;
    game.scene.add(this.marks);
    this.power = new PowerOverlay(game);
    this.reach = new GnashReach(game);
    this.hit = new UnitHit(game);
    this.bind();
    this.observer = game.opts.spectate ? new ObserverControls(game, this) : null;
  }
  /** Watching: drags pan, taps show, pinches zoom (./ObserverControls.ts), in place of selecting and ordering. */
  readonly observer: ObserverControls | null;

  get local(): Team {
    return this.game.localTeam;
  }
  /** Allies' map marks (Alt + click, the ping key, the minimap). */
  readonly pings: Pings;

  /** Ping (x, z) for one's allies; too many too fast and it says so instead. */
  ping(x: number, z: number) {
    if (!this.active) return;
    if (!this.pings.send(x, z)) this.game.hud?.message('Too many pings: wait a moment', 'warn');
  }

  private get active() {
    return this.game.state === 'playing' && !this.game.opts.spectate;
  }

  private bind() {
    const c = this.canvas;
    const life = { signal: this.game.life.signal };
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointermove', (e) => this.onMove(e), life);
    window.addEventListener('pointerup', (e) => this.onUp(e), life);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.game.state !== 'won' && this.game.state !== 'lost') this.game.rig.zoomBy(e.deltaY);
    }, { passive: false });
    c.addEventListener('pointerenter', () => (this.game.rig.mouse.inside = true));
    document.addEventListener('pointerleave', () => (this.game.rig.mouse.inside = false), life);
    window.addEventListener('blur', () => this.game.rig.keys.clear(), life);
    window.addEventListener('keyup', (e) => this.game.rig.keys.delete(e.key.toLowerCase()), life);
    const shift = (e: KeyboardEvent) => (this.shift = e.shiftKey);
    window.addEventListener('keydown', shift, life);
    window.addEventListener('keyup', shift, life);
    window.addEventListener('blur', () => (this.shift = false), life);
    // Shift let go after Shift-placing: the placement ends there (SC2's), or its ghost stayed on the pointer
    window.addEventListener('keyup', (e) => {
      if (e.key !== 'Shift' || !this.queuedHere || this.mode?.kind !== 'build') return;
      this.setMode(null);
      this.onPlaced();
    }, life);
  }

  // ---------------------------------------------------------------------------

  screenToGround(x: number, y: number, out = new THREE.Vector3()): THREE.Vector3 | null {
    const r = this.game.renderer,
      cam = this.game.camera;
    const u = x / r.scale,
      v = y / r.scale;
    out.set(cam.cx - cam.viewW / 2 + u / PPU, 0, cam.cz - cam.viewH / 2 + v / PPU);
    return out;
  }

  toScreen(p: XYZ) {
    const r = this.game.renderer;
    const v = new THREE.Vector3().copy(p).project(this.game.camera);
    const k = r.scale / r.density;
    return { x: (v.x * 0.5 + 0.5) * r.rtW * k, y: (-v.y * 0.5 + 0.5) * r.rtH * k, behind: false };
  }

  /**
   * What is drawn under the pointer: a unit whose pixels are under it, the front-most as drawn (flyers
   * over the ground, then the southmost); else a building; else a unit whose box is, nearest its middle.
   */
  pick(x: number, y: number): Entity | null {
    const g = this.game;
    const p = this.screenToGround(x, y, this.pickAt)!;
    let exact: Unit | null = null,
      loose: Unit | null = null,
      ld = 1e9,
      bb: Building | null = null;
    // what is drawn here stands at most a sprite's or a roof's height (and a flyer's lift) south of the ground point
    for (const e of g.spatial.near(p.x, p.z + 6, 13)) {
      if (e instanceof Unit) {
        if (!this.hit.place(e)) continue;
        if (this.hit.exact(x, y)) {
          if (!exact || drawnOver(e, exact)) exact = e;
        } else if (!exact) {
          const d = this.hit.loose(x, y);
          if (d >= 0 && d < ld) {
            ld = d;
            loose = e;
          }
        }
        continue;
      }
      // buildings: the footprint, plus the roof/tower art rising above it
      if (!(e instanceof Building) || e.dead || !this.game.view?.shown(e)) continue;
      const x0 = e.tx * TILE,
        x1 = (e.tx + e.size) * TILE,
        z1 = (e.tz + e.size) * TILE,
        z0 = e.tz * TILE - Math.max(0, e.height - e.size * TILE) * 0.8;
      if (p.x >= x0 && p.x < x1 && p.z >= z0 && p.z < z1 && (!bb || e.tz > bb.tz)) bb = e;
    }
    // a unit behind a building (north of its front edge, a worker inside its works) is drawn under its art, where it has art
    if (exact && !(bb && exact.domain !== 'air' && exact.pos.z < (bb.tz + bb.size) * TILE && this.hit.building(bb, x, y))) return exact;
    return bb ?? loose;
  }
  private pickAt = new THREE.Vector3();
  private hit: UnitHit;
  /** `?hitboxes`: draw every unit's hit box over the battle (a debug overlay). */
  private readonly showHits = new URLSearchParams(location.search).has('hitboxes');
  /** Input's marks on the HUD's overlay: a wall line's cost, and the hit boxes when asked for. */
  drawOverlay(ctx: CanvasRenderingContext2D) {
    this.drawLineCost(ctx);
    if (this.showHits) for (const p of this.game.players) if (p) this.hit.draw(ctx, p.units, this.hovered);
  }

  ownUnits(): Unit[] {
    return this.game.selection.filter((e): e is Unit => e instanceof Unit && e.team === this.local && !e.dead);
  }
  ownBuilding(): Building | null {
    const s = this.game.selection;
    return s.length === 1 && s[0] instanceof Building && s[0].team === this.local ? s[0] : null;
  }
  /** Several of our buildings of one kind, selected together (they train and rally as one). */
  ownBuildings(): Building[] {
    const s = this.game.selection;
    const b = s[0];
    if (!(b instanceof Building) || b.team !== this.local) return [];
    return s.every((e) => e instanceof Building && e.key === b.key && e.team === this.local) ? (s as Building[]).filter((e) => !e.dead) : [];
  }

  /** The unit types in the selection, biggest group first (the order the panel draws them). */
  selectionTypes(): string[] {
    const n = new Map<string, number>();
    for (const u of this.ownUnits()) n.set(u.key, (n.get(u.key) ?? 0) + 1);
    return [...n.keys()].sort((a, b) => n.get(b)! - n.get(a)!);
  }
  /** The type the command card follows, when the selection mixes types. */
  activeKey(): string | null {
    const types = this.selectionTypes();
    if (types.length < 2) return null;
    return this.activeType && types.includes(this.activeType) ? this.activeType : types[0];
  }
  /** The units the command card's own abilities are for: the active type's, or all of them. */
  activeUnits(): Unit[] {
    const k = this.activeKey();
    const units = this.ownUnits();
    return k ? units.filter((u) => u.key === k) : units;
  }
  /** Tab: the command card moves to the next unit type in the selection. */
  cycleType(dir: 1 | -1) {
    const types = this.selectionTypes();
    if (types.length < 2) return;
    const i = types.indexOf(this.activeKey()!);
    this.activeType = types[(i + dir + types.length) % types.length];
    this.mode = null;
    this.cancelGhost();
    this.onSelectionChange();
  }

  setSelection(list: Entity[]) {
    for (const e of this.game.selection) e.setSelected(false);
    // (a Company of Zeroes squad is one selection: Company.ts)
    this.game.selection = this.game.companies.company.expand(list).slice(0, MAX_SEL);
    for (const e of this.game.selection) e.setSelected(true);
    this.activeType = null;
    this.mode = null;
    this.cancelGhost();
    this.onSelectionChange();
  }

  // ---------------------------------------------------------------------------

  private onDown(e: PointerEvent) {
    this.mouse = { x: e.clientX, y: e.clientY };
    // (a watcher's middle drag pans with its glide: ./ObserverControls.ts)
    if (e.button === 1 && !this.observer) {
      e.preventDefault();
      this.panDrag = { x: e.clientX, y: e.clientY, tx: this.game.rig.target.x, tz: this.game.rig.target.z };
      return;
    }
    if (this.game.state === 'paused' || (this.observer && e.button <= 1)) return;
    if (e.button === 2) {
      if (this.mode) this.setMode(null);
      else if (this.active) this.smartOrder(e.clientX, e.clientY, e.shiftKey);
      return;
    }
    if (e.button !== 0) return;
    if (e.altKey || this.mode?.kind === 'ping') {
      const p = this.screenToGround(e.clientX, e.clientY);
      if (this.mode?.kind === 'ping') this.setMode(null);
      if (p) this.ping(p.x, p.z);
      return;
    }
    if (this.mode && this.active) {
      // a wall goes down on release, so a drag first lays a line of them (a camp wagon unpacks on the click)
      if (this.mode.kind === 'build' && this.mode.key === LINE && !this.ownUnits().some((u) => u.key === 'camp' || u.key === 'ancient')) {
        this.lineFrom = { tx: this.placeTx, tz: this.placeTz };
        return;
      }
      this.executeMode(e.clientX, e.clientY, e.shiftKey);
      return;
    }
    this.dragStart = { x: e.clientX, y: e.clientY };
    this.dragCur = { x: e.clientX, y: e.clientY };
  }

  private onMove(e: PointerEvent) {
    this.mouse = { x: e.clientX, y: e.clientY };
    this.game.rig.mouse.x = e.clientX;
    this.game.rig.mouse.y = e.clientY;
    if (this.panDrag) {
      const k = this.game.rig.currentZoom / 600;
      this.game.rig.target.x = this.panDrag.tx - (e.clientX - this.panDrag.x) * k;
      this.game.rig.target.z = this.panDrag.tz - (e.clientY - this.panDrag.y) * k * 1.3;
    }
    if (this.dragStart) this.dragCur = { x: e.clientX, y: e.clientY };
  }

  private onUp(e: PointerEvent) {
    if (e.button === 1) {
      this.panDrag = null;
      return;
    }
    if (e.button === 0 && this.lineFrom) {
      this.layLine(e.shiftKey);
      return;
    }
    // (a watcher's box is ObserverControls' own: it only borrows dragStart for the HUD to draw)
    if (e.button !== 0 || !this.dragStart || this.observer) return;
    const ds = this.dragStart;
    this.dragStart = this.dragCur = null;
    if (Math.hypot(e.clientX - ds.x, e.clientY - ds.y) > 6) this.boxSelect(ds.x, ds.y, e.clientX, e.clientY, e.shiftKey);
    else this.clickSelect(e.clientX, e.clientY, e.shiftKey);
  }

  private clickSelect(x: number, y: number, shift: boolean) {
    const g = this.game;
    const hit = this.pick(x, y);
    if (!hit) {
      if (!shift) this.setSelection([]);
      return;
    }
    const now = performance.now();
    if (hit.team !== this.local) {
      this.setSelection([hit]);
      pesterClick(g, hit);
      if (hit instanceof Unit) g.say(hit, 'select');
      return;
    }
    annoyClick(g, hit);
    if (hit === this.lastClick.e && now - this.lastClick.t < 350) {
      // every one of its kind on screen: soldiers, or buildings to train from together
      const same = g.entities.filter((e) => e.kind === hit.kind && e.team === this.local && !e.dead && !(e instanceof Unit && e.hidden) && (e as Unit | Building).key === (hit as Unit | Building).key && (!(e instanceof Building) || e.built) && this.onScreen(e.pos));
      this.setSelection(same);
      this.lastClick.e = null;
      return;
    }
    this.lastClick = { t: now, e: hit };
    const sameBuildings = hit instanceof Building && hit.built && this.ownBuildings().length > 0 && this.ownBuildings()[0].key === hit.key;
    if (shift && ((hit instanceof Unit && g.selection.every((s) => s instanceof Unit && s.team === this.local)) || sameBuildings)) {
      if (g.selection.includes(hit)) this.setSelection(g.selection.filter((s) => s !== hit));
      else this.setSelection([...g.selection, hit]);
    } else this.setSelection([hit]);
    if (hit instanceof Unit) g.say(hit, 'select');
    g.sound.play('click');
  }

  private onScreen(p: XYZ) {
    const s = this.toScreen(p);
    return !s.behind && s.x >= 0 && s.y >= 0 && s.x <= window.innerWidth && s.y <= window.innerHeight;
  }

  private boxSelect(x0: number, y0: number, x1: number, y1: number, shift: boolean) {
    const g = this.game;
    const [ax, bx] = [Math.min(x0, x1), Math.max(x0, x1)],
      [ay, by] = [Math.min(y0, y1), Math.max(y0, y1)];
    // a unit whose drawn figure the box touches (a centre point missed tall and flying units at the box's edge)
    let picked = (g.players[this.local]?.units ?? []).filter((u) => this.hit.place(u) && this.hit.overlaps(ax, ay, bx, by));
    // a box over an army and its workers takes just the army (SC2)
    if (picked.some((u) => !u.isWorker)) picked = picked.filter((u) => !u.isWorker);
    if (shift) this.setSelection([...new Set([...g.selection.filter((s) => s.team === this.local), ...picked])]);
    else if (picked.length) this.setSelection(picked);
    else this.setSelection([]);
    if (picked.length) {
      g.say(picked[0], 'select');
      g.sound.play('click');
    }
  }

  // ---------------------------------------------------------------------------
  // Orders

  setMode(m: Mode | null) {
    this.mode = m;
    this.lineFrom = null;
    this.queuedHere = false;
    if (!m) this.reserved.clear();
    this.cancelGhost();
    if (m?.kind === 'build') this.beginGhost(m.key);
  }

  /** An order given: a ring shrinks onto the spot, or the unit or building it was given at blinks (SC2's). */
  private ack(units: Unit[], p: XYZ | null, kind: MarkKind, target?: Entity | null) {
    this.cue(p, kind, target);
    if (units.length) this.game.say(units[0], 'ack');
    this.game.sound.play('ack');
  }

  private cue(p: XYZ | null, kind: MarkKind, target?: Entity | null) {
    const looks = this.game.view?.looks;
    if (target) looks?.flash(target, kind);
    else if (p) looks?.cue(p.x, p.z, kind);
  }

  /** Classic smart right-click; `queue` (Shift) adds it after the orders already given. */
  smartOrder(x: number, y: number, queue = false) {
    const g = this.game;
    const units = this.ownUnits();
    const target = this.pick(x, y);
    const p = this.screenToGround(x, y);
    if (!units.length) {
      const bs = this.ownBuildings().filter((b) => b.def.trains);
      if (bs.length && p) {
        for (const b of bs) g.issue({ k: 'rally', b: b.id, x: p.x, z: p.z });
        this.cue(p, 'own', target);
        g.sound.play('ack');
      }
      return;
    }
    // the orders given here, so the movers below are known before the commands land (a lockstep match applies them later)
    const given = new Map<Unit, Order>();
    // units given the same order go out as one command, not one each (a hundred archers, one message)
    const batches = new Map<string, { o: Order; units: Unit[] }>();
    const order = (u: Unit, o: Order) => {
      given.set(u, o);
      const key = JSON.stringify(toWire(o));
      const b = batches.get(key);
      if (b) b.units.push(u);
      else batches.set(key, { o, units: [u] });
    };
    let noWell = false;
    for (const u of units) {
      if (target && target !== u) {
        // a Gnash Drudge sent into a foe building under half health captures it (Gnash.ts)
        if (target instanceof Building && g.gnash.canCapture(u, target)) {
          order(u, { type: 'repair', target });
          continue;
        }
        if (!g.allied(target.team, this.local) && (target.team !== NEUTRAL || g.isMonster(target) || (target instanceof Building && target.def.breakable)) && g.canHit(u, target)) {
          order(u, { type: 'attack', target });
          continue;
        }
        if (target instanceof Building) {
          // a worker sent to a vein or ley stones raises the works (or well) on it; a Drudge raises no well (the Yurt places it)
          if (u.isWorker && target.key === 'leystone' && u.faction === 'horn') noWell = true;
          // a carrying people's worker mines the vein itself (Carry.ts)
          else if (target.key === 'goldmine' && g.carry.rule(u)) {
            order(u, { type: 'mine', target });
            continue;
          }
          else if (u.isWorker && (target.key === 'goldmine' || target.key === 'leystone')) {
            order(u, { type: 'build', key: target.key === 'goldmine' ? 'mineworks' : 'leywell', tx: target.tx, tz: target.tz });
            continue;
          }
          // workers rebuild a burnt (or mend a damaged) bridge
          if (u.isWorker && target.key === 'bridge' && target.hp < target.maxHp) {
            order(u, { type: 'repair', target });
            continue;
          }
          if (target.team === this.local) {
            if (u.isWorker && !target.built) {
              order(u, { type: 'build', key: target.key, tx: target.tx, tz: target.tz });
              continue;
            }
            // workers join a works' (or well's) crew while there's room; the rest repair it
            if (u.isWorker && target.built && target.def.crew && target.inside < target.def.crew && !(target.hp < target.maxHp && units.filter((w) => w.isWorker).length > target.def.crew - target.inside)) {
              order(u, { type: 'staff', target });
              continue;
            }
            if (u.isWorker && target.hp < target.maxHp && target.built) {
              order(u, { type: 'repair', target });
              continue;
            }
            // a Council Ingeneer stands by a factory and its queue runs faster (Assist.ts)
            if (canAssist(u, target)) {
              order(u, { type: 'assist', target });
              continue;
            }
          }
        }
        // a Tender mends a hurt wrought
        if (target instanceof Unit && canMend(u, target)) {
          order(u, { type: 'mend', target });
          continue;
        }
        // one Ingeneer on another copies its task
        if (target instanceof Unit && canAssist(u, target)) {
          order(u, { type: 'assist', target });
          continue;
        }
        if (target instanceof Unit && target.team === this.local) {
          order(u, { type: 'follow', target });
          continue;
        }
      }
    }
    for (const b of batches.values()) g.issue(orderCmd(b.units, b.o, queue));
    if (noWell) g.notify(this.local, drudgeRefusal('leywell'), 'warn');
    const movers = units.filter((u) => {
      const o = given.get(u) ?? u.order;
      return !(target && target !== u && ((o.type === 'attack' && o.target === target) || o.type === 'build' || o.type === 'repair' || o.type === 'mend' || o.type === 'staff' || o.type === 'follow' || o.type === 'assist'));
    });
    if (p && movers.length) {
      g.issue(moveCmd(movers, p.x, p.z, 'move', queue));
    }
    const attacked = target && !g.allied(target.team, this.local) && target.team !== NEUTRAL;
    const followed = !attacked && target instanceof Unit && target.team === this.local && units.some((u) => given.get(u)?.type === 'follow');
    // a unit or building given an order blinks (foe red, a followed friend teal, the rest green); a spot gets a ring
    const aimed = target && !units.includes(target as Unit) && movers.length < units.length ? target : null;
    const hostile = aimed && units.some((u) => given.get(u)?.type === 'attack');
    this.ack(units, p, hostile ? 'enemy' : followed ? 'ally' : 'own', aimed);
    orderQuip(g, units.length, p);
  }

  /** A right-click on the minimap: the selection moves there (Shift queues it), or our buildings rally there. */
  minimapOrder(x: number, z: number, queue: boolean) {
    if (!this.active) return;
    const g = this.game;
    const units = this.ownUnits();
    if (units.length) g.issue(moveCmd(units, x, z, 'move', queue));
    else {
      const bs = this.ownBuildings().filter((b) => b.def.trains);
      if (!bs.length) return;
      for (const b of bs) g.issue({ k: 'rally', b: b.id, x, z });
    }
    g.sound.play('ack');
  }

  /** A left-click on the minimap while aiming a move, attack-move, patrol or rally point: given there. */
  minimapTarget(x: number, z: number, queue: boolean): boolean {
    const m = this.mode;
    if (!this.active || !m || (m.kind !== 'move' && m.kind !== 'attack' && m.kind !== 'patrol' && m.kind !== 'rally')) return false;
    const g = this.game;
    if (m.kind === 'rally') for (const b of this.ownBuildings()) g.issue({ k: 'rally', b: b.id, x, z });
    else g.issue(moveCmd(this.ownUnits(), x, z, m.kind === 'attack' ? 'attackMove' : m.kind, queue));
    g.sound.play('ack');
    if (!queue || m.kind === 'rally') this.setMode(null);
    return true;
  }

  private executeMode(x: number, y: number, shift: boolean) {
    const g = this.game;
    const m = this.mode!;
    const units = this.ownUnits();
    const p = this.screenToGround(x, y);
    const target = this.pick(x, y);
    if (m.kind === 'build') {
      this.tryPlace(shift);
      return;
    }
    if (m.kind === 'rally') {
      const bs = this.ownBuildings();
      if (bs.length && p) {
        for (const b of bs) g.issue({ k: 'rally', b: b.id, x: p.x, z: p.z });
        this.cue(p, 'own', target);
      }
      this.setMode(null);
      return;
    }
    if (!p) return;
    switch (m.kind) {
      case 'move':
        g.issue(moveCmd(units, p.x, p.z, 'move', shift));
        this.ack(units, p, 'own');
        break;
      case 'attack':
        if (target && !g.allied(target.team, this.local)) {
          g.issue(orderCmd(units.filter((u) => g.canHit(u, target)), { type: 'attack', target }, shift));
          this.ack(units, target.pos, 'enemy', target);
        } else {
          g.issue(moveCmd(units, p.x, p.z, 'attackMove', shift));
          this.ack(units, p, 'enemy');
        }
        break;
      case 'patrol':
        g.issue(moveCmd(units, p.x, p.z, 'patrol', shift));
        this.ack(units, p, 'ally');
        break;
      case 'ground':
        g.issue(orderCmd(units.filter((u) => u.key === 'siege'), { type: 'attackGround', x: p.x, z: p.z }, shift));
        this.ack(units, p, 'enemy');
        break;
      case 'barrage': {
        const err = g.issue({ k: 'barrage', u: units.map((u) => u.id), x: p.x, z: p.z });
        if (err) g.notify(this.local, err, 'warn');
        else this.ack(units, p, 'enemy');
        break;
      }
      case 'callin': {
        const err = g.issue({ k: 'callin', x: p.x, z: p.z });
        if (err) g.notify(this.local, err, 'warn');
        else this.cue(p, 'neutral');
        break;
      }
      case 'repair':
        if (target instanceof Building && target.team === this.local) g.issue(orderCmd(units.filter((u) => u.isWorker), { type: 'repair', target }, shift));
        else if (target instanceof Unit) g.issue(orderCmd(units.filter((u) => canMend(u, target)), { type: 'mend', target }, shift));
        this.ack(units, p, 'own', target);
        break;
      case 'harvest': {
        for (const u of units)
          if (u.isWorker && target instanceof Building && (target.key === 'goldmine' || target.key === 'leystone')) g.issue(orderCmd([u], { type: 'build', key: target.key === 'goldmine' ? 'mineworks' : 'leywell', tx: target.tx, tz: target.tz }, shift));
        this.ack(units, p, 'neutral', target);
        break;
      }
      case 'favour':
      case 'scroll': {
        const err = m.kind === 'favour' ? g.issue({ k: 'favour', f: 'bolt', x: p.x, z: p.z }) : g.issue({ k: 'buy', p: m.pedlar, w: m.ware, x: p.x, z: p.z });
        if (err) {
          g.hud?.message(err, 'warn');
          g.sound.play('error');
        } else this.cue(p, 'ally');
        break;
      }
      case 'cast': {
        const sp = SPELLS[m.spell];
        const casters = units.filter((u) => u.spellList().includes(m.spell));
        const c = casters.sort((a, b) => b.mana - a.mana)[0];
        if (!c) break;
        if (sp.target === 'ground') g.issue(orderCmd([c], { type: 'cast', spell: m.spell, x: p.x, z: p.z }, shift));
        else if (target instanceof Unit && ((sp.target === 'enemy' && !g.allied(target.team, this.local)) || (sp.target === 'ally' && g.allied(target.team, this.local)))) g.issue(orderCmd([c], { type: 'cast', spell: m.spell, target }, shift));
        else {
          g.sound.play('error');
          return;
        }
        this.ack([c], p, 'spell', sp.target === 'ground' ? null : target);
        break;
      }
    }
    if (!shift) this.setMode(null);
  }

  // ---------------------------------------------------------------------------
  // Placement

  private makeGhost(key: BuildingKey, links = 0): SpriteBuildingModel {
    const p = this.game.players[this.local];
    // the Empire's ghost in its Age's look (hero/empire.ts: the Age in the high bits)
    const m = buildingModel(key, p.faction, this.local, p.faction === 'crown' ? (ageSteps(p.researched) << 4) | links : links);
    m.setStage('built');
    // the ghost alone: the finished building's cast shadow, at full strength under a see-through body, showed through
    // it and beside it as a dark slab the ghost hovered over (and its lamps lit nothing yet)
    for (const o of m.root.children) if (o !== m.body) o.visible = false;
    const mm = (m.body as THREE.Mesh).material as THREE.MeshBasicMaterial;
    mm.transparent = true;
    mm.opacity = 0.7;
    mm.depthTest = false;
    m.body.renderOrder = 41;
    this.game.scene.add(m.root);
    return m;
  }

  /** Green where it can stand; refused, a red-tinted ghost of the building, fainter (SC2's), not a red block. */
  private tintGhost(m: SpriteBuildingModel, ok: boolean) {
    const mm = (m.body as THREE.Mesh).material as THREE.MeshBasicMaterial;
    mm.color.setRGB(ok ? 0.8 : 1.25, ok ? 1.25 : 0.42, ok ? 0.8 : 0.36);
    mm.opacity = ok ? 0.7 : 0.62;
  }

  private beginGhost(key: BuildingKey) {
    this.ghostModel = this.makeGhost(key);
    this.ghost = this.ghostModel.root;
    this.marks.visible = true;
    this.power.show(key);
    this.reach.show(key);
  }

  private cancelGhost() {
    if (this.ghost) this.game.scene.remove(this.ghost);
    this.ghost = null;
    for (const pool of this.lineGhosts.values()) for (const m of pool) this.game.scene.remove(m.root);
    this.lineGhosts.clear();
    this.line.length = 0;
    this.marks.visible = false;
    this.power.hide();
    this.reach.hide();
  }

  /** Where a wall line was started (the pointer went down in wall placement), until it comes up. */
  private lineFrom: { tx: number; tz: number } | null = null;
  /** The previewed line's tiles (tz * N + tx), whether each can be built, and its ghosts by wall joint. */
  private line: number[] = [];
  private lineOk: boolean[] = [];
  private lineSet = new Set<number>();
  private lineGhosts = new Map<number, SpriteBuildingModel[]>();
  private lineUsed = new Map<number, number>();

  /** A wall's preview: one ghost per segment from where the drag began, red where it can't be built. */
  private updateLine(key: BuildingKey, tx: number, tz: number, builder: Unit | undefined) {
    const g = this.game;
    const from = this.lineFrom ?? { tx, tz };
    const line = tileLine(from.tx, from.tz, tx, tz, this.line);
    const set = this.lineSet;
    set.clear();
    for (const t of line) set.add(t);
    this.ghost!.visible = false;
    this.lineUsed.clear();
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    for (let i = 0; i < line.length; i++) {
      const t = line[i],
        x = t % N,
        z = (t - x) / N;
      const ok = g.canPlace(this.local, key, x, z, builder) && g.fog.isExplored(x * TILE + 1, z * TILE + 1) && !this.reserved.has(t);
      this.lineOk[i] = ok;
      // joined to its neighbours in the line, as it will stand (N=1 E=2 S=4 W=8, Game.refreshWalls)
      const links = (set.has(t - N) ? 1 : 0) | (set.has(t + 1) ? 2 : 0) | (set.has(t + N) ? 4 : 0) | (set.has(t - 1) ? 8 : 0);
      const n = this.lineUsed.get(links) ?? 0;
      this.lineUsed.set(links, n + 1);
      let pool = this.lineGhosts.get(links);
      if (!pool) this.lineGhosts.set(links, (pool = []));
      const m = pool[n] ?? (pool[n] = this.makeGhost(key, links));
      m.root.visible = true;
      m.root.position.set((x + 0.5) * TILE, 0, (z + 0.5) * TILE);
      this.tintGhost(m, ok);
      const wx = (x + 0.5) * TILE,
        wz = (z + 0.5) * TILE;
      m4.makeTranslation(wx, Math.max(-0.05, g.map.heightAt(wx, wz)) + 0.1, wz);
      this.marks.setMatrixAt(i, m4);
      this.marks.setColorAt(i, col.set(ok ? 0x33ff77 : 0xff2a2a).multiplyScalar(1.4));
    }
    for (const [links, pool] of this.lineGhosts) for (let i = this.lineUsed.get(links) ?? 0; i < pool.length; i++) pool[i].root.visible = false;
    this.lineOk.length = line.length;
    this.placeOk = this.lineOk.some((ok) => ok);
    this.marks.count = line.length;
    this.marks.instanceMatrix.needsUpdate = true;
    if (this.marks.instanceColor) this.marks.instanceColor.needsUpdate = true;
  }

  /**
   * The pointer came up in wall placement: lay the previewed line (one segment if it never moved). The
   * selected workers split it into runs, each taking the run nearest it and queueing its segments in order.
   */
  private layLine(shift: boolean) {
    const g = this.game;
    this.lineFrom = null;
    const m = this.mode;
    if (m?.kind !== 'build' || !this.active) return;
    const p = g.players[this.local];
    const def = buildingDef(p.faction, m.key);
    const tiles = this.line.filter((_, i) => this.lineOk[i]);
    if (!tiles.length) {
      g.sound.play('error');
      g.notify(this.local, 'Cannot build there', 'warn');
      return;
    }
    // as many as the purse holds now (each is paid for when its building starts)
    let n = 0;
    while (n < tiles.length && p.gold >= def.cost.gold * (n + 1) && p.oil >= def.cost.oil * (n + 1)) n++;
    if (!n) {
      const lack = p.lacking(def.cost);
      g.sound.play('error');
      g.notify(this.local, notEnough(p.faction, lack ?? 'gold'), 'warn');
      return;
    }
    if (n < tiles.length) g.notify(this.local, `Enough for ${n} of ${tiles.length} walls`, 'warn');
    tiles.length = n;
    const free = this.ownUnits().filter((u) => u.isWorker);
    if (!free.length) return;
    const runs = Math.min(free.length, tiles.length);
    const at = (t: number) => ({ x: ((t % N) + 0.5) * TILE, z: (Math.floor(t / N) + 0.5) * TILE });
    for (let r = 0; r < runs; r++) {
      const run = tiles.slice(Math.floor((r * tiles.length) / runs), Math.floor(((r + 1) * tiles.length) / runs));
      const s = at(run[0]);
      free.sort((a, b) => Math.hypot(a.pos.x - s.x, a.pos.z - s.z) - Math.hypot(b.pos.x - s.x, b.pos.z - s.z));
      const b = free.shift()!;
      run.forEach((t, i) => g.issue(orderCmd([b], { type: 'build', key: m.key, tx: t % N, tz: Math.floor(t / N) }, shift || i > 0)));
      if (r === 0) g.say(b, 'ack');
    }
    for (const t of tiles) {
      if (shift) this.reserved.add(t);
      const c = at(t);
      g.fx.ping(new THREE.Vector3(c.x, 0, c.z), 0xffcc44);
    }
    this.queuedHere = shift;
    if (shift) return;
    this.setMode(null);
    this.onPlaced();
  }

  /** The line's count and cost by the pointer, red when the purse can't cover it. */
  private drawLineCost(ctx: CanvasRenderingContext2D) {
    if (this.mode?.kind !== 'build' || this.mode.key !== LINE || this.line.length < 2) return;
    const p = this.game.players[this.local];
    const def = buildingDef(p.faction, LINE);
    const n = this.lineOk.filter((ok) => ok).length;
    const gold = def.cost.gold * n,
      oil = def.cost.oil * n;
    const text = `${n} × ${buildingName(p.faction, LINE, p.researched)} · ${gold} gold${oil ? ` · ${oil} aether` : ''}`;
    ctx.font = "600 14px 'Alegreya Sans', sans-serif";
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8,6,4,0.9)';
    const x = Math.round(this.mouse.x + 18),
      y = Math.round(this.mouse.y + 14);
    ctx.strokeText(text, x, y);
    ctx.fillStyle = p.gold >= gold && p.oil >= oil ? '#f0dc9a' : '#ff8a70';
    ctx.fillText(text, x, y);
  }

  private updateGhost(key: BuildingKey) {
    if (!this.ghost || !this.hasGround) return;
    const g = this.game;
    const def = buildingDef(g.players[this.local].faction, key);
    const tx = Math.round(this.ground.x / TILE - def.size / 2),
      tz = Math.round(this.ground.z / TILE - def.size / 2);
    this.placeTx = tx;
    this.placeTz = tz;
    const builder = this.ownUnits().find((u) => u.isWorker);
    if (key === LINE) return this.updateLine(key, tx, tz, builder);
    this.ghost.visible = true;
    this.placeOk = g.canPlace(this.local, key, tx, tz, builder) && g.fog.isExplored(tx * TILE + 1, tz * TILE + 1) && !this.overlapsReserved(tx, tz, def.size);
    // the Gnash's sidebar puts a building down within reach of another of theirs (a Yak deploys anywhere)
    if (this.placeOk && g.gnash.isReady(this.local, key) && !this.ownUnits().some((u) => u.key === 'camp')) this.placeOk = g.gnash.inReach(this.local, key, tx, tz);
    const tiles = g.placementTiles(key, tx, tz);
    this.ghost.position.set((tx + def.size / 2) * TILE, 0, (tz + def.size / 2) * TILE);
    this.power.ghostAt(tx, tz, g.map.heightAt((tx + 0.5) * TILE, (tz + 0.5) * TILE));
    this.tintGhost(this.ghostModel!, this.placeOk);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    let i = 0;
    for (let z = 0; z < def.size; z++)
      for (let x = 0; x < def.size; x++) {
        const wx = (tx + x + 0.5) * TILE,
          wz = (tz + z + 0.5) * TILE;
        m4.makeTranslation(wx, Math.max(-0.05, g.map.heightAt(wx, wz)) + 0.1, wz);
        // a refused site marks its tiles small (blocked red, the rest amber), so the ghost over them reads as the building
        if (!this.placeOk) m4.scale(SMALL_MARK);
        this.marks.setMatrixAt(i, m4);
        col.set(tiles[i] ? (this.placeOk ? 0x33ff77 : 0xffaa33) : 0xff2a2a).multiplyScalar(this.placeOk ? 1.4 : 1.1);
        this.marks.setColorAt(i, col);
        i++;
      }
    this.marks.count = def.size * def.size;
    this.marks.instanceMatrix.needsUpdate = true;
    if (this.marks.instanceColor) this.marks.instanceColor.needsUpdate = true;
  }

  private overlapsReserved(tx: number, tz: number, size: number) {
    for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) if (this.reserved.has((tz + z) * N + tx + x)) return true;
    return false;
  }

  private tryPlace(shift: boolean) {
    const g = this.game;
    const m = this.mode;
    if (m?.kind !== 'build') return;
    const p = g.players[this.local];
    const def = buildingDef(p.faction, m.key);
    // a Free Company's camp wagon sets up, and a Night Elm ancient roots, where it is sent (Companies.ts)
    const wagon = this.ownUnits().find((u) => u.key === 'camp' || u.key === 'ancient');
    if (wagon) {
      const err = g.issue({ k: 'unpack', u: [wagon.id], tx: this.placeTx, tz: this.placeTz });
      if (err) g.notify(this.local, err, 'warn');
      this.setMode(null);
      return;
    }
    // the Gnash's sidebar: its finished building goes down whole (Gnash.ts)
    if (g.gnash.isReady(this.local, m.key)) {
      const err = g.issue({ k: 'place', tx: this.placeTx, tz: this.placeTz, key: m.key });
      if (err) {
        g.sound.play('error');
        g.notify(this.local, err, 'warn');
        return;
      }
      g.fx.ping(new THREE.Vector3((this.placeTx + def.size / 2) * TILE, 0, (this.placeTz + def.size / 2) * TILE), 0x9be05a);
      this.setMode(null);
      return;
    }
    const why = gridWhy(g, this.local, m.key, this.placeTx, this.placeTz);
    if (!this.placeOk) {
      g.sound.play('error');
      g.notify(this.local, why?.refuse || (!g.fog.isExplored(this.placeTx * TILE + 1, this.placeTz * TILE + 1) ? 'Cannot build on unexplored ground' : 'Cannot build there'), 'warn');
      return;
    }
    const lack = p.lacking(def.cost);
    if (lack) {
      g.sound.play('error');
      g.notify(this.local, notEnough(p.faction, lack), 'warn');
      return;
    }
    const builders = this.ownUnits().filter((u) => u.isWorker);
    const cx = (this.placeTx + def.size / 2) * TILE,
      cz = (this.placeTz + def.size / 2) * TILE;
    const b = shift && this.shiftBuilder && builders.includes(this.shiftBuilder) ? this.shiftBuilder : builders.sort((a, c) => Math.hypot(a.pos.x - cx, a.pos.z - cz) - Math.hypot(c.pos.x - cx, c.pos.z - cz))[0];
    if (!b) return;
    const order = { type: 'build' as const, key: m.key, tx: this.placeTx, tz: this.placeTz };
    if (shift) {
      this.shiftBuilder = b;
      g.issue(orderCmd([b], order, true));
      // every tile of it, so the next one queued can't overlap it (only its corner was kept)
      for (let z = 0; z < def.size; z++) for (let x = 0; x < def.size; x++) this.reserved.add((this.placeTz + z) * N + this.placeTx + x);
    } else g.issue(orderCmd([b], order));
    g.fx.ping(new THREE.Vector3(cx, 0, cz), 0xffcc44);
    if (why?.warn) g.notify(this.local, why.warn, 'warn');
    g.say(b, 'ack');
    this.queuedHere = shift;
    if (shift) return;
    this.setMode(null);
    this.onPlaced();
  }

  // ---------------------------------------------------------------------------

  centerOn(list: Entity[]) {
    if (!list.length) return;
    const x = list.reduce((s, e) => s + e.pos.x, 0) / list.length,
      z = list.reduce((s, e) => s + e.pos.z, 0) / list.length;
    this.game.rig.lookAt(x, z + 6);
  }

  recallGroup(n: number, assign: boolean) {
    const g = this.game;
    if (assign) {
      g.groups.set(n, g.selection.filter((s) => s.team === this.local));
      g.hud?.message(`Group ${n} assigned`, 'info');
      return;
    }
    const grp = (g.groups.get(n) ?? []).filter((s) => !s.dead && !(s instanceof Unit && s.hidden));
    if (!grp.length) return;
    this.setSelection(grp);
    const now = performance.now();
    if (this.lastGroup.k === n && now - this.lastGroup.t < 400) this.centerOn(grp);
    this.lastGroup = { k: n, t: now };
  }

  /** Space: the latest alert; again (within a few seconds) for the one before. With none, the selection. */
  jumpToAlert() {
    if (!this.alerts.jumpTo()) this.centerOn(this.game.selection);
  }

  /** Our workers with nothing to do. */
  idleWorkers(): Unit[] {
    const g = this.game;
    return (g.players[this.local]?.units ?? []).filter((u) => u.isWorker && !u.dead && !u.hidden && u.order.type === 'idle' && !u.orderQueue.length);
  }

  /** The idle-worker key: the next idle worker in turn (camera follows), or all of them. */
  selectIdleWorker(all: boolean) {
    const idle = this.idleWorkers();
    if (!idle.length) {
      this.game.sound.play('error');
      return;
    }
    if (all) return this.setSelection(idle);
    const next = idle.find((u) => u.id > this.lastIdle) ?? idle[0];
    this.lastIdle = next.id;
    this.setSelection([next]);
    this.centerOn([next]);
    this.game.say(next, 'select');
  }

  /** The select-army key: every soldier we have (tap twice to jump to them). */
  selectArmy() {
    const army = (this.game.players[this.local]?.units ?? []).filter((u) => !u.dead && !u.hidden && !u.isWorker && u.key !== 'wagon' && u.def.basic + u.def.piercing + (u.def.mana ?? 0) > 0);
    if (!army.length) return;
    this.setSelection(army);
    const now = performance.now();
    if (now - this.lastArmy < 400) this.centerOn(army);
    this.lastArmy = now;
  }

  update() {
    this.observer?.update();
    this.hasGround = !!this.screenToGround(this.mouse.x, this.mouse.y, this.ground);
    this.hovered = this.dragStart ? null : this.pick(this.mouse.x, this.mouse.y);
    // the builder left the selection (gone inside its site, or fallen): the placement ends with it, ghost and all
    if (this.mode?.kind === 'build' && !this.game.selection.some((e) => e.team === this.local && !e.dead)) this.setMode(null);
    if (this.mode?.kind === 'build') this.updateGhost(this.mode.key);
    this.power.frame();
    this.reach.frame();
    const units = this.ownUnits();
    let cur = 'cur-default';
    const k = this.mode?.kind;
    // a site that won't take the building, or a target order off the map, says no before the click (SC2's)
    if (k === 'build') cur = this.placeOk ? 'cur-build' : 'cur-no';
    else if (k && !this.hasGround && !this.hovered) cur = 'cur-no';
    else if (k === 'cast') cur = 'cur-cast';
    else if (k) cur = k === 'attack' || k === 'ground' || k === 'barrage' ? 'cur-attack' : 'cur-target';
    else if (this.hovered && !this.game.allied(this.hovered.team, this.local) && this.hovered.team !== NEUTRAL && units.length) cur = 'cur-attack';
    else if (units.some((u) => u.isWorker) && this.hovered instanceof Building && (this.hovered.key === 'goldmine' || this.hovered.key === 'leystone')) cur = 'cur-harvest';
    else if (this.hovered) cur = 'cur-select';
    const c = this.canvas;
    if (c.dataset.cur !== cur) {
      c.classList.remove(c.dataset.cur ?? 'x');
      c.classList.add(cur);
      c.dataset.cur = cur;
    }
  }
}
