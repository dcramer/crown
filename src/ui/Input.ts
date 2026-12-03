import * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Entity } from '../entities/Entity';
import { Unit, type Order } from '../entities/Unit';
import { moveCmd, orderCmd, toWire } from '../core/Commands';
import { canMend } from '../core/Well';
import { PowerOverlay, gridWhy } from './PowerOverlay';
import { Building } from '../entities/Building';
import { notEnough } from './notices';
import { BUILDINGS, BUILDING_NAMES, buildingDef, SPELLS, type BuildingKey, type SpellKey, type Team, NEUTRAL, type WareKey } from '../core/defs';
import { buildingModel, type SpriteBuildingModel } from '../pixel/sprites';
import { PPU } from '../render/Renderer';
import { N, TILE, toTile } from '../world/GameMap';
import { pesterClick } from './pester';
import { Pings } from './Pings';
import { annoyClick, orderQuip } from './quips';
import { UnitHit } from './hitbox';
import { ObserverControls } from './ObserverControls';

/** `a` is drawn over `b`: flyers over the ground, then painter's order (the southmost last). */
const drawnOver = (a: Unit, b: Unit) => (a.domain === 'air') !== (b.domain === 'air') ? a.domain === 'air' : a.model.root.position.z > b.model.root.position.z;

export type Mode =
  | { kind: 'move' | 'attack' | 'patrol' | 'ground' | 'repair' | 'harvest' | 'unload' | 'rally' | 'callin' | 'ping' }
  | { kind: 'cast'; spell: SpellKey }
  | { kind: 'build'; key: BuildingKey }
  /** Reading a ware bought from the Pedlar's Wagon over a spot. */
  | { kind: 'scroll'; pedlar: number; ware: WareKey };

/** A sanity bound only: armies are commanded in the hundreds. */
const MAX_SEL = 500;
/** What a drag in placement lays as a line, and the longest line one drag lays. */
const LINE: BuildingKey = 'wall';
const MAX_LINE = 48;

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
  hoverTree = -1;
  dragStart: { x: number; y: number } | null = null;
  dragCur: { x: number; y: number } | null = null;
  mode: Mode | null = null;
  mouse = { x: 0, y: 0 };
  readonly ground = new THREE.Vector3();
  hasGround = false;
  onSelectionChange: () => void = () => {};
  private ghost: THREE.Group | null = null;
  private ghostModel: SpriteBuildingModel | null = null;
  private marks: THREE.InstancedMesh;
  /** The Wellwrought's grid: its field while placing or with a node selected, and what is off it. */
  private power: PowerOverlay;
  private okMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.4, 0.5), transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending });
  private badMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.25, 0.2), transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending });
  placeTx = 0;
  placeTz = 0;
  placeOk = false;
  private shiftBuilder: Unit | null = null;
  /** Tiles already ordered for shift-queued construction (so previews don't overlap). */
  private reserved = new Set<number>();
  private ray = new THREE.Raycaster();
  private lastClick = { t: 0, e: null as Entity | null };
  private lastGroup = { k: -1, t: 0 };
  private panDrag: { x: number; y: number; tx: number; tz: number } | null = null;
  /** Held Shift: queued waypoints show for the whole selection. */
  shift = false;
  /** The unit type the command card follows in a mixed selection (Tab moves it on). */
  private activeType: string | null = null;
  /** Where the local side was attacked lately, newest last (Space walks back through them). */
  private alertLog: { x: number; z: number; t: number }[] = [];
  private alertSeen = new WeakSet<object>();
  private alertJump = { i: 0, t: 0 };
  private lastIdle = -1;
  private lastArmy = 0;
  private canvas: HTMLCanvasElement;
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);

  constructor(private game: Game) {
    this.pings = new Pings(game);
    this.canvas = game.renderer.renderer.domElement;
    const g = new THREE.PlaneGeometry(TILE * 0.92, TILE * 0.92).rotateX(-Math.PI / 2);
    this.marks = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false, depthTest: false }), MAX_LINE);
    this.marks.visible = false;
    this.marks.frustumCulled = false;
    this.marks.renderOrder = 40;
    game.scene.add(this.marks);
    this.power = new PowerOverlay(game);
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

  toScreen(p: THREE.Vector3) {
    const r = this.game.renderer;
    const v = p.clone().project(this.game.camera);
    return { x: (v.x * 0.5 + 0.5) * r.rtW * r.scale, y: (-v.y * 0.5 + 0.5) * r.rtH * r.scale, behind: false };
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
      if (!(e instanceof Building) || e.dead || !e.model.root.visible) continue;
      const x0 = e.tx * TILE,
        x1 = (e.tx + e.size) * TILE,
        z1 = (e.tz + e.size) * TILE,
        z0 = e.tz * TILE - Math.max(0, e.model.height - e.size * TILE) * 0.8;
      if (p.x >= x0 && p.x < x1 && p.z >= z0 && p.z < z1 && (!bb || e.tz > bb.tz)) bb = e;
    }
    // a unit behind a building (north of its front edge, a worker inside its works) is drawn under its art
    if (exact && !(bb && exact.domain !== 'air' && exact.model.root.position.z < (bb.tz + bb.size) * TILE)) return exact;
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
    this.game.selection = list.slice(0, MAX_SEL);
    for (const e of this.game.selection) e.setSelected(true);
    this.activeType = null;
    this.mode = null;
    this.cancelGhost();
    this.onSelectionChange();
  }

  // ---------------------------------------------------------------------------

  private onDown(e: PointerEvent) {
    this.mouse = { x: e.clientX, y: e.clientY };
    if (e.button === 1) {
      e.preventDefault();
      this.panDrag = { x: e.clientX, y: e.clientY, tx: this.game.rig.target.x, tz: this.game.rig.target.z };
      return;
    }
    if (this.game.state === 'paused' || (this.observer && e.button === 0)) return;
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
      if (this.mode.kind === 'build' && this.mode.key === LINE && !this.ownUnits().some((u) => u.key === 'camp')) {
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
    if (e.button !== 0 || !this.dragStart) return;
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

  private onScreen(p: THREE.Vector3) {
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
    if (!m) this.reserved.clear();
    this.cancelGhost();
    if (m?.kind === 'build') this.beginGhost(m.key);
  }

  private ack(units: Unit[], p: THREE.Vector3 | null, color: number) {
    if (p) this.game.fx.ping(p, color);
    if (units.length) this.game.say(units[0], 'ack');
    this.game.sound.play('ack');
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
        g.fx.ping(p, 0x66ff99);
        g.sound.play('ack');
      }
      return;
    }
    const tile = p ? toTile(p.z) * N + toTile(p.x) : -1;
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
    for (const u of units) {
      if (target && target !== u) {
        // a Gnash Drudge sent into a foe building under half health captures it (Gnash.ts)
        if (target instanceof Building && g.gnash.canCapture(u, target)) {
          order(u, { type: 'repair', target });
          continue;
        }
        if (!g.allied(target.team, this.local) && (target.team !== NEUTRAL || g.isMonster(target)) && g.canHit(u, target)) {
          order(u, { type: 'attack', target });
          continue;
        }
        if (target instanceof Building) {
          // a worker sent to a vein or ley stones raises the works (or well) on it
          if (u.isWorker && (target.key === 'goldmine' || target.key === 'leystone')) {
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
            if (u.carry && target.accepts(u.carry)) {
              order(u, { type: 'return' });
              continue;
            }
            // workers join a works' (or well's) crew while there's room; the rest repair it
            if (u.isWorker && target.built && target.def.crew && target.inside < target.def.crew && !(target.hp < target.maxHp && units.filter((w) => w.isWorker).length > target.def.crew - target.inside)) {
              order(u, { type: 'staff', target });
              continue;
            }
            if (u.def.tanker && target.key === 'oilrig' && target.built) {
              order(u, { type: 'gather', res: 'oil', source: target });
              continue;
            }
            if (u.isWorker && target.hp < target.maxHp && target.built) {
              order(u, { type: 'repair', target });
              continue;
            }
          }
        }
        // a Tender mends a hurt wrought
        if (target instanceof Unit && canMend(u, target)) {
          order(u, { type: 'mend', target });
          continue;
        }
        // (Lionguard longbowmen climb into the Colossus's gallery the same way)
        if (target instanceof Unit && target.team === this.local && ((target.key === 'transport' && u.domain === 'land') || (target.key === 'colossus' && u.key === 'ranged' && u.faction === 'crown'))) {
          order(u, { type: 'board', transport: target });
          continue;
        }
        if (target instanceof Unit && target.team === this.local) {
          order(u, { type: 'follow', target });
          continue;
        }
      }
    }
    for (const b of batches.values()) g.issue(orderCmd(b.units, b.o, queue));
    const movers = units.filter((u) => {
      const o = given.get(u) ?? u.order;
      return !(target && target !== u && ((o.type === 'attack' && o.target === target) || o.type === 'gather' || o.type === 'build' || o.type === 'return' || o.type === 'repair' || o.type === 'mend' || o.type === 'board' || o.type === 'staff' || o.type === 'follow')) && !(u.isWorker && o.type === 'gather' && o.tile === tile);
    });
    if (p && movers.length) {
      const transports = movers.filter((u) => u.key === 'transport' && u.passengers.length && g.map.landFree(toTile(p.x), toTile(p.z)));
      if (transports.length) g.issue(orderCmd(transports, { type: 'unload', x: p.x, z: p.z }, queue));
      g.issue(moveCmd(movers.filter((u) => !transports.includes(u)), p.x, p.z, 'move', queue));
    }
    const attacked = target && !g.allied(target.team, this.local) && target.team !== NEUTRAL;
    const followed = !attacked && target instanceof Unit && target.team === this.local && units.some((u) => given.get(u)?.type === 'follow');
    this.ack(units, attacked || followed ? target.pos : p, attacked ? 0xff4433 : followed ? 0x55aaff : 0x55ff88);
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
        g.fx.ping(p, 0x66ff99);
      }
      this.setMode(null);
      return;
    }
    if (!p) return;
    switch (m.kind) {
      case 'move':
        g.issue(moveCmd(units, p.x, p.z, 'move', shift));
        this.ack(units, p, 0x55ff88);
        break;
      case 'attack':
        if (target && !g.allied(target.team, this.local)) {
          g.issue(orderCmd(units.filter((u) => g.canHit(u, target)), { type: 'attack', target }, shift));
          this.ack(units, target.pos, 0xff4433);
        } else {
          g.issue(moveCmd(units, p.x, p.z, 'attackMove', shift));
          this.ack(units, p, 0xff5544);
        }
        break;
      case 'patrol':
        g.issue(moveCmd(units, p.x, p.z, 'patrol', shift));
        this.ack(units, p, 0x55aaff);
        break;
      case 'ground':
        g.issue(orderCmd(units.filter((u) => u.key === 'siege'), { type: 'attackGround', x: p.x, z: p.z }, shift));
        this.ack(units, p, 0xff4433);
        break;
      case 'callin': {
        const err = g.issue({ k: 'callin', x: p.x, z: p.z });
        if (err) g.notify(this.local, err, 'warn');
        else g.fx.ping(p, 0xffcc44);
        break;
      }
      case 'repair':
        if (target instanceof Building && target.team === this.local) g.issue(orderCmd(units.filter((u) => u.isWorker), { type: 'repair', target }, shift));
        else if (target instanceof Unit) g.issue(orderCmd(units.filter((u) => canMend(u, target)), { type: 'mend', target }, shift));
        this.ack(units, p, 0xffcc44);
        break;
      case 'harvest': {
        const tile = toTile(p.z) * N + toTile(p.x);
        for (const u of units) {
          void tile;
          if (u.isWorker && target instanceof Building && (target.key === 'goldmine' || target.key === 'leystone')) g.issue(orderCmd([u], { type: 'build', key: target.key === 'goldmine' ? 'mineworks' : 'leywell', tx: target.tx, tz: target.tz }, shift));
          else if (u.def.tanker) g.issue(orderCmd([u], { type: 'gather', res: 'oil', source: target instanceof Building && target.key === 'oilrig' ? target : undefined }, shift));
        }
        this.ack(units, p, 0xffcc44);
        break;
      }
      case 'unload':
        g.issue(orderCmd(units.filter((u) => u.key === 'transport' || u.key === 'colossus'), { type: 'unload', x: p.x, z: p.z }, shift));
        this.ack(units, p, 0x55aaff);
        break;
      case 'scroll': {
        const err = g.issue({ k: 'buy', p: m.pedlar, w: m.ware, x: p.x, z: p.z });
        if (err) {
          g.hud?.message(err, 'warn');
          g.sound.play('error');
        } else g.fx.ping(p, 0x88aaff);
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
        this.ack([c], p, 0xaa66ff);
        break;
      }
    }
    if (!shift) this.setMode(null);
  }

  // ---------------------------------------------------------------------------
  // Placement

  private makeGhost(key: BuildingKey, links = 0): SpriteBuildingModel {
    const m = buildingModel(key, this.game.players[this.local].faction, this.local, links);
    m.setStage('built');
    const mm = (m.body as THREE.Mesh).material as THREE.MeshBasicMaterial;
    mm.transparent = true;
    mm.opacity = 0.7;
    mm.depthTest = false;
    m.body.renderOrder = 41;
    this.game.scene.add(m.root);
    return m;
  }

  private tintGhost(m: SpriteBuildingModel, ok: boolean) {
    ((m.body as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setRGB(ok ? 0.8 : 1.3, ok ? 1.25 : 0.55, ok ? 0.8 : 0.5);
  }

  private beginGhost(key: BuildingKey) {
    this.ghostModel = this.makeGhost(key);
    this.ghost = this.ghostModel.root;
    this.marks.visible = true;
    this.power.show(key);
  }

  private cancelGhost() {
    if (this.ghost) this.game.scene.remove(this.ghost);
    this.ghost = null;
    for (const pool of this.lineGhosts.values()) for (const m of pool) this.game.scene.remove(m.root);
    this.lineGhosts.clear();
    this.line.length = 0;
    this.marks.visible = false;
    this.power.hide();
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
    if (!shift) this.setMode(null);
  }

  /** The line's count and cost by the pointer, red when the purse can't cover it. */
  private drawLineCost(ctx: CanvasRenderingContext2D) {
    if (this.mode?.kind !== 'build' || this.mode.key !== LINE || this.line.length < 2) return;
    const p = this.game.players[this.local];
    const def = buildingDef(p.faction, LINE);
    const n = this.lineOk.filter((ok) => ok).length;
    const gold = def.cost.gold * n,
      oil = def.cost.oil * n;
    const text = `${n} × ${BUILDING_NAMES[p.faction].wall} · ${gold} gold${oil ? ` · ${oil} aether` : ''}`;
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
    let tx = Math.round(this.ground.x / TILE - def.size / 2),
      tz = Math.round(this.ground.z / TILE - def.size / 2);
    if (def.placement === 'oil') {
      const patch = g.entities.find((e): e is Building => e instanceof Building && e.key === 'oilpatch' && !e.dead && Math.hypot(e.cx - this.ground.x, e.cz - this.ground.z) < 5);
      if (patch) [tx, tz] = [patch.tx, patch.tz];
    }
    this.placeTx = tx;
    this.placeTz = tz;
    const builder = this.ownUnits().find((u) => u.isWorker || u.def.tanker);
    if (key === LINE) return this.updateLine(key, tx, tz, builder);
    this.ghost.visible = true;
    this.placeOk = g.canPlace(this.local, key, tx, tz, builder) && g.fog.isExplored(tx * TILE + 1, tz * TILE + 1) && !this.overlapsReserved(tx, tz, def.size);
    // the Gnash's sidebar puts a building down within reach of another of theirs (a Yak deploys anywhere)
    if (this.placeOk && g.gnash.ready(this.local) === key && !this.ownUnits().some((u) => u.key === 'camp')) this.placeOk = g.gnash.inReach(this.local, key, tx, tz);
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
        this.marks.setMatrixAt(i, m4);
        col.set(tiles[i] ? (this.placeOk ? 0x33ff77 : 0xffaa33) : 0xff2a2a).multiplyScalar(1.4);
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
    // a Free Company's camp wagon sets up where it is sent (Companies.ts)
    const wagon = this.ownUnits().find((u) => u.key === 'camp');
    if (wagon) {
      const err = g.issue({ k: 'unpack', u: [wagon.id], tx: this.placeTx, tz: this.placeTz });
      if (err) g.notify(this.local, err, 'warn');
      this.setMode(null);
      return;
    }
    // the Gnash's sidebar: its finished building goes down whole (Gnash.ts)
    if (g.gnash.ready(this.local) === m.key) {
      const err = g.issue({ k: 'place', tx: this.placeTx, tz: this.placeTz });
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
    const builders = this.ownUnits().filter((u) => (def.placement === 'oil' ? u.def.tanker : u.isWorker));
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
    if (!shift) this.setMode(null);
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

  /** Space: the latest place we were attacked; again (within a few seconds) for the one before. */
  jumpToAlert() {
    const log = this.alertLog;
    if (!log.length) return this.centerOn(this.game.selection);
    const now = performance.now();
    this.alertJump.i = now - this.alertJump.t < 3000 ? (this.alertJump.i + 1) % log.length : 0;
    this.alertJump.t = now;
    const a = log[log.length - 1 - this.alertJump.i];
    this.game.rig.lookAt(a.x, a.z + 6);
  }

  /** Fold the game's fresh attack alerts into the log, one spot per fight. */
  private logAlerts() {
    const g = this.game;
    for (const a of g.alerts) {
      if (this.alertSeen.has(a)) continue;
      this.alertSeen.add(a);
      const i = this.alertLog.findIndex((s) => Math.hypot(s.x - a.x, s.z - a.z) < 16);
      if (i >= 0) this.alertLog.splice(i, 1);
      this.alertLog.push({ x: a.x, z: a.z, t: a.t });
    }
    while (this.alertLog.length > 8 || (this.alertLog.length && g.time - this.alertLog[0].t > 120)) this.alertLog.shift();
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
    const army = (this.game.players[this.local]?.units ?? []).filter((u) => !u.dead && !u.hidden && !u.isWorker && !u.def.tanker && u.key !== 'wagon' && u.def.basic + u.def.piercing + (u.def.mana ?? 0) > 0);
    if (!army.length) return;
    this.setSelection(army);
    const now = performance.now();
    if (now - this.lastArmy < 400) this.centerOn(army);
    this.lastArmy = now;
  }

  update() {
    this.observer?.update();
    this.logAlerts();
    this.hasGround = !!this.screenToGround(this.mouse.x, this.mouse.y, this.ground);
    this.hovered = this.dragStart ? null : this.pick(this.mouse.x, this.mouse.y);
    this.hoverTree = this.hasGround && this.game.map.trees[toTile(this.ground.z) * N + toTile(this.ground.x)] ? toTile(this.ground.z) * N + toTile(this.ground.x) : -1;
    if (this.mode?.kind === 'build') this.updateGhost(this.mode.key);
    this.power.frame();
    const units = this.ownUnits();
    let cur = 'cur-default';
    if (this.mode) cur = this.mode.kind === 'build' ? 'cur-build' : this.mode.kind === 'attack' || this.mode.kind === 'ground' || this.mode.kind === 'cast' ? 'cur-attack' : 'cur-target';
    else if (this.hovered && !this.game.allied(this.hovered.team, this.local) && this.hovered.team !== NEUTRAL && units.length) cur = 'cur-attack';
    else if (units.some((u) => u.isWorker) && ((this.hovered instanceof Building && this.hovered.key === 'goldmine') || this.hoverTree >= 0)) cur = 'cur-harvest';
    else if (this.hovered) cur = 'cur-select';
    const c = this.canvas;
    if (c.dataset.cur !== cur) {
      c.classList.remove(c.dataset.cur ?? 'x');
      c.classList.add(cur);
      c.dataset.cur = cur;
    }
  }
}
