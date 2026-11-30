import * as THREE from 'three';
import { GameRenderer } from '../render/Renderer';
import { Terrain } from '../world/Terrain';
import { Water } from '../world/Water';
import { CrystalField } from '../world/Crystals';
import { FogOfWar, fowUniforms } from '../world/FogOfWar';
import { Pathfinder } from '../world/Pathfinder';
import { Props } from '../world/Props';
import { Spatial } from './Spatial';
import { Combat } from './Combat';
import { Effects } from '../fx/Effects';
import { Sound, type SoundName } from '../audio/Sound';
import { CameraRig } from './CameraRig';
import { Player } from './Player';
import { BUILDINGS, type BuildingType, type Team, type UnitType } from './defs';
import type { Entity } from '../entities/Entity';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { ENEMY_BASE, MAP_TILES, PLAYER_BASE, TILE, tileCenter, WORLD } from '../world/constants';
import type { HUD } from '../ui/HUD';
import { EnemyAI } from '../ai/EnemyAI';

export type GameState = 'title' | 'playing' | 'won' | 'lost';

export class Game {
  time = 0;
  state: GameState = 'title';
  readonly renderer: GameRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly terrain: Terrain;
  readonly water: Water;
  readonly crystals: CrystalField;
  readonly fog: FogOfWar;
  readonly pathfinder: Pathfinder;
  readonly spatial = new Spatial();
  readonly combat: Combat;
  readonly fx: Effects;
  readonly sound = new Sound();
  readonly rig: CameraRig;
  readonly players: Player[];
  readonly ai: EnemyAI;
  entities: Entity[] = [];
  selection: Entity[] = [];
  controlGroups = new Map<number, Entity[]>();
  hud!: HUD;
  /** Recent alert locations for minimap pings. */
  alerts: { x: number; z: number; t: number }[] = [];
  private fogTimer = 0;
  private lastAttackNotify = -100;
  private lastFrame = performance.now();
  private endTimer = 0;
  voice = true;

  constructor(container: HTMLElement) {
    this.renderer = new GameRenderer(container);
    this.scene = this.renderer.scene;
    this.camera = this.renderer.camera;

    this.fog = new FogOfWar();
    this.terrain = new Terrain(1337);
    this.scene.add(this.terrain.mesh);
    this.water = new Water(this.terrain, this.renderer.sunDir);
    this.scene.add(this.water.mesh);
    this.addBackdrop();

    const crystalSeeds = [
      { x: PLAYER_BASE.x + 16, z: PLAYER_BASE.z - 12, r: 5 },
      { x: PLAYER_BASE.x - 6, z: PLAYER_BASE.z - 20, r: 4 },
      { x: ENEMY_BASE.x - 14, z: ENEMY_BASE.z + 16, r: 5 },
      { x: ENEMY_BASE.x + 6, z: ENEMY_BASE.z + 22, r: 4 },
      { x: 64, z: 64, r: 6 },
      { x: 64, z: 92, r: 4 },
      { x: 92, z: 104, r: 5 },
      { x: 30, z: 40, r: 5 },
      { x: 100, z: 76, r: 5 },
      { x: 50, z: 120, r: 3 },
    ];
    this.crystals = new CrystalField(this.terrain, crystalSeeds);
    this.scene.add(this.crystals.mesh);
    const props = new Props(
      this.terrain,
      (tx, tz) => {
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const t = (tz + dz) * MAP_TILES + tx + dx;
            if (t >= 0 && t < MAP_TILES * MAP_TILES && this.crystals.amount[t] > 0) return true;
          }
        return false;
      },
      () => this.terrain.connected(),
    );
    this.scene.add(props.group);

    this.pathfinder = new Pathfinder(this.terrain);
    this.combat = new Combat(this);
    this.fx = new Effects(this.scene, this.terrain);
    this.rig = new CameraRig(this.camera, this.terrain);
    this.fx.onShake = (pos, amt) => {
      const d = Math.hypot(pos.x - this.rig.focus.x, pos.z - this.rig.focus.z);
      const k = Math.max(0, 1 - d / (this.rig.currentZoom * 1.2));
      if (k > 0) this.rig.shake(amt * k);
    };
    this.players = [new Player(0, 7000, this), new Player(1, 6000, this)];
    this.ai = new EnemyAI(this, this.players[1]);
    this.setupBases();
    this.rig.jumpTo(128, 128);
    this.rig.zoom = 120;
    this.rig.orbit = true;
    this.fog.update(this.visionSources());
    fowUniforms.uFowOn.value = 0;
  }

  /** Dark ground skirt beyond the map edge so the horizon isn't a void. */
  private addBackdrop() {
    const g = new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ color: 0x050607 });
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(WORLD / 2, -4, WORLD / 2);
    this.scene.add(mesh);
  }

  private setupBases() {
    const P = PLAYER_BASE,
      E = ENEMY_BASE;
    this.spawnBuilding('hq', 0, P.x, P.z, true);
    const layout: [BuildingType, number, number][] = [
      ['hq', E.x, E.z],
      ['power', E.x - 5, E.z - 1],
      ['power', E.x - 5, E.z + 2],
      ['power', E.x - 5, E.z - 4],
      ['refinery', E.x + 2, E.z + 6],
      ['barracks', E.x - 4, E.z + 6],
      ['factory', E.x - 2, E.z + 11],
      ['uplink', E.x + 4, E.z + 1],
      ['tower', E.x - 7, E.z + 12],
      ['tower', E.x + 4, E.z + 13],
      ['tower', E.x - 9, E.z + 6],
      ['cannon', E.x - 3, E.z + 16],
    ];
    for (const [type, tx, tz] of layout) {
      const spot = this.findPlacement(1, type, tx, tz, true);
      if (spot) this.spawnBuilding(type, 1, spot[0], spot[1], true);
    }
    // starting forces
    const px = tileCenter(P.x) + 10,
      pz = tileCenter(P.z) - 6;
    this.spawnUnit('striker', 0, px, pz, Math.PI * 0.75);
    this.spawnUnit('striker', 0, px + 4, pz + 1, Math.PI * 0.75);
    for (let i = 0; i < 4; i++) this.spawnUnit('trooper', 0, px - 2 + i * 1.4, pz + 5, Math.PI * 0.75);
    this.spawnUnit('raider', 0, px + 8, pz + 5, Math.PI * 0.75);

    const ex = tileCenter(E.x) - 10,
      ez = tileCenter(E.z) + 16;
    this.spawnUnit('striker', 1, ex, ez, -Math.PI * 0.25);
    this.spawnUnit('striker', 1, ex + 4, ez, -Math.PI * 0.25);
    for (let i = 0; i < 4; i++) this.spawnUnit('trooper', 1, ex - 3 + i * 1.4, ez + 4, -Math.PI * 0.25);
    this.spawnUnit('lancer', 1, ex + 2, ez + 6, -Math.PI * 0.25);
  }

  // ---------------------------------------------------------------------------
  // Spawning

  spawnUnit(type: UnitType, team: Team, x: number, z: number, heading = 0): Unit {
    const u = new Unit(this, type, team, x, z, heading);
    this.entities.push(u);
    this.players[team].units.push(u);
    return u;
  }

  spawnBuilding(type: BuildingType, team: Team, tx: number, tz: number, instant = false): Building {
    const b = new Building(this, type, team, tx, tz, instant);
    this.entities.push(b);
    this.players[team].buildings.push(b);
    if (instant) this.onBuildingComplete(b, true);
    return b;
  }

  spawnProduced(player: Player, type: UnitType, producer: Building) {
    const ex = producer.exitPoint;
    const u = this.spawnUnit(type, player.team, ex.x, ex.z, 0);
    producer.doorTimer = 2.5;
    if (type === 'harvester') {
      u.harvest();
    } else {
      const r = producer.rally;
      const off = (this.players[player.team].units.length % 5) - 2;
      u.moveTo(r.x + off * 1.5, r.z + (Math.random() - 0.5) * 2);
    }
    if (player.team === 0) this.announce('Unit ready', 'good', 'ack');
    else this.ai.onUnitProduced(u);
  }

  onBuildingComplete(b: Building, initial = false) {
    if (b.def.id === 'refinery') {
      const dp = b.dockPoint;
      const u = this.spawnUnit('harvester', b.team, dp.x, dp.z + 2, 0);
      u.harvest();
    }
    if (!initial && b.team === 0) this.sound.play('place', b.pos);
  }

  onBuildingLost(b: Building) {
    if (b.team === 0) this.announce(`${b.def.name} destroyed`, 'bad', 'alert');
    this.selection = this.selection.filter((e) => e !== b);
  }

  // ---------------------------------------------------------------------------
  // Placement

  canPlace(team: Team, type: BuildingType, tx: number, tz: number, ignoreRadius = false): { ok: boolean; tiles: boolean[] } {
    const [w, h] = BUILDINGS[type].size;
    const tiles: boolean[] = [];
    let ok = true;
    const info = this.terrain.footprintInfo(tx, tz, w, h);
    const flat = info.max - info.min < 1.3 && info.min > 0.3;
    for (let z = tz; z < tz + h; z++)
      for (let x = tx; x < tx + w; x++) {
        let good = flat && !this.terrain.isBlockedTile(x, z) && x > 2 && z > 2 && x < MAP_TILES - 3 && z < MAP_TILES - 3;
        if (good) {
          for (const b of this.players[0].buildings.concat(this.players[1].buildings))
            if (!b.dead && b.occupiesTile(x, z)) {
              good = false;
              break;
            }
        }
        if (good) {
          // no units in the way
          const cx = tileCenter(x),
            cz = tileCenter(z);
          for (const e of this.spatial.query(cx, cz, 3))
            if (e.kind === 'unit' && !e.dead && Math.abs(e.pos.x - cx) < 1 + e.radius && Math.abs(e.pos.z - cz) < 1 + e.radius) {
              good = false;
              break;
            }
        }
        tiles.push(good);
        if (!good) ok = false;
      }
    if (ok && !ignoreRadius) {
      // must be near an existing friendly structure
      const near = this.players[team].buildings.some((b) => {
        if (b.dead) return false;
        const dx = Math.max(b.tx - (tx + w), tx - (b.tx + b.w), 0);
        const dz = Math.max(b.tz - (tz + h), tz - (b.tz + b.h), 0);
        return Math.max(dx, dz) <= 5;
      });
      if (!near) ok = false;
    }
    return { ok, tiles };
  }

  findPlacement(team: Team, type: BuildingType, tx: number, tz: number, ignoreRadius = false): [number, number] | null {
    for (let r = 0; r < 14; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          if (this.canPlace(team, type, tx + dx, tz + dz, ignoreRadius).ok) return [tx + dx, tz + dz];
        }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Queries

  isVisibleToPlayer(e: Entity): boolean {
    if (e.team === 0) return true;
    if (e.kind === 'building') {
      const b = e as Building;
      return this.fog.isVisible(b.cx, b.cz) || this.fog.isVisible(b.tx * TILE + 0.5, b.tz * TILE + 0.5) || this.fog.isVisible((b.tx + b.w) * TILE - 0.5, (b.tz + b.h) * TILE - 0.5);
    }
    return this.fog.isVisible(e.pos.x, e.pos.z);
  }

  findTarget(attacker: Entity, range: number): Entity | null {
    let best: Entity | null = null,
      bestScore = 1e9;
    const w = attacker.kind === 'unit' ? (attacker as Unit).def.weapon : (attacker as Building).def.weapon;
    for (const e of this.spatial.query(attacker.pos.x, attacker.pos.z, range + 6)) {
      if (e.team === attacker.team || e.dead) continue;
      const d = e.distTo(attacker.pos.x, attacker.pos.z);
      if (d > range) continue;
      if (attacker.team === 0 && !this.isVisibleToPlayer(e)) continue;
      let score = d;
      if (e.kind === 'building') score += (e as Building).def.weapon ? 2 : 10;
      else if (!(e as Unit).def.weapon) score += 4;
      if (w) score -= w.mult[e.armor] * 5;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  claimedTiles(self: Unit): Set<number> {
    const s = new Set<number>();
    for (const u of this.players[self.team].units) {
      if (u === self || !u.isHarvester || u.dead) continue;
      const t = u.harvTile;
      if (t >= 0 && (u.harvState === 'toField' || u.harvState === 'harvesting')) s.add(t);
    }
    return s;
  }

  nearestRefinery(u: Unit): Building | null {
    let best: Building | null = null,
      bd = 1e9;
    for (const b of this.players[u.team].buildings) {
      if (b.dead || !b.built || b.def.id !== 'refinery') continue;
      const d = Math.hypot(b.cx - u.pos.x, b.cz - u.pos.z) + (b.dockedBy && b.dockedBy !== u ? 25 : 0);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  entityAtTile(tx: number, tz: number): Building | null {
    for (const p of this.players)
      for (const b of p.buildings) if (!b.dead && b.occupiesTile(tx, tz)) return b;
    return null;
  }

  // ---------------------------------------------------------------------------
  // Orders

  issueMove(units: Unit[], x: number, z: number, attackMove: boolean) {
    if (!units.length) return;
    // formation: grid around the target, assigned by proximity
    const cx = units.reduce((s, u) => s + u.pos.x, 0) / units.length;
    const cz = units.reduce((s, u) => s + u.pos.z, 0) / units.length;
    const n = units.length;
    const cols = Math.ceil(Math.sqrt(n));
    const spacing = Math.max(...units.map((u) => u.radius)) * 2 + 0.8;
    const ang = Math.atan2(x - cx, z - cz);
    const s = Math.sin(ang),
      c = Math.cos(ang);
    const slots: { x: number; z: number }[] = [];
    for (let i = 0; i < n; i++) {
      const col = i % cols,
        row = Math.floor(i / cols);
      const lx = (col - (cols - 1) / 2) * spacing;
      const lz = -row * spacing;
      slots.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c });
    }
    const remaining = [...units];
    for (const slot of slots) {
      let bi = 0,
        bd = 1e9;
      remaining.forEach((u, i) => {
        const d = Math.hypot(u.pos.x - slot.x, u.pos.z - slot.z);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      });
      const u = remaining.splice(bi, 1)[0];
      u.moveTo(n === 1 ? x : slot.x, n === 1 ? z : slot.z, attackMove);
    }
  }

  issueAttack(units: Unit[], target: Entity) {
    for (const u of units) {
      if (u.def.weapon) u.attack(target);
      else u.moveTo(target.pos.x, target.pos.z);
    }
  }

  // ---------------------------------------------------------------------------
  // Notifications

  announce(text: string, kind: 'good' | 'bad' | 'warn' | 'info', sound?: SoundName) {
    this.hud?.message(text, kind);
    if (sound) this.sound.play(sound);
    if (this.voice && 'speechSynthesis' in window && !this.sound.muted) {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.05;
      u.pitch = 0.6;
      u.volume = 0.7;
      const voices = speechSynthesis.getVoices();
      const v = voices.find((v) => /female|samantha|zira|google uk english female/i.test(v.name)) ?? voices.find((v) => v.lang.startsWith('en'));
      if (v) u.voice = v;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    }
  }

  notifyAttack(e: Entity) {
    this.alerts.push({ x: e.pos.x, z: e.pos.z, t: this.time });
    if (this.time - this.lastAttackNotify < 14) return;
    // only if the player isn't already looking at it
    const d = Math.hypot(e.pos.x - this.rig.focus.x, e.pos.z - this.rig.focus.z);
    if (d < this.rig.currentZoom * 0.6) return;
    this.lastAttackNotify = this.time;
    this.announce(e.kind === 'building' ? 'Our base is under attack' : 'Unit under attack', 'bad', 'alert');
  }

  // ---------------------------------------------------------------------------

  private visionSources() {
    const out: { x: number; z: number; r: number }[] = [];
    for (const e of this.entities) if (e.team === 0 && !e.dead) out.push({ x: e.pos.x, z: e.pos.z, r: e.sight + (e.kind === 'building' ? e.radius : 0) });
    return out;
  }

  start() {
    this.state = 'playing';
    fowUniforms.uFowOn.value = 1;
    this.rig.orbit = false;
    this.rig.yaw = 0;
    this.rig.zoom = 62;
    this.rig.lookAt(tileCenter(PLAYER_BASE.x) + 8, tileCenter(PLAYER_BASE.z) - 4);
    this.sound.init();
    this.announce('Commander, welcome to the front', 'info');
  }

  run() {
    const loop = () => {
      requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.frame(dt);
    };
    requestAnimationFrame(loop);
  }

  private frame(dt: number) {
    const playing = this.state === 'playing';
    if (playing) this.tick(dt);
    else if (this.state === 'title') {
      // living world behind the title screen (no AI / production)
      this.spatial.rebuild(this.entities);
      for (let i = 0; i < this.entities.length; i++) this.entities[i].update(dt);
      this.combat.update(dt);
      this.crystals.update(dt, performance.now() / 1000);
    }
    this.fx.update(dt);
    this.water.update(performance.now() / 1000);
    this.rig.update(dt, playing);
    this.renderer.updateShadow(this.rig.focus, this.rig.currentZoom);
    this.sound.listener.x = this.rig.focus.x;
    this.sound.listener.z = this.rig.focus.z;
    this.sound.listener.zoom = this.rig.currentZoom;
    this.hud?.update(dt);
    this.renderer.render(dt);
  }

  /** Advance the simulation without rendering (debug / testing). */
  simulate(seconds: number, step = 1 / 30) {
    for (let t = 0; t < seconds; t += step) {
      this.tick(step);
      this.fx.update(step);
    }
  }

  private tick(dt: number) {
    this.time += dt;
    this.spatial.rebuild(this.entities);
    for (const p of this.players) p.update(dt);
    for (let i = 0; i < this.entities.length; i++) this.entities[i].update(dt);
    this.combat.update(dt);
    this.crystals.update(dt, this.time);
    this.ai.update(dt);

    this.fogTimer -= dt;
    if (this.fogTimer <= 0) {
      this.fogTimer = 0.1;
      this.fog.update(this.visionSources());
    }
    for (const e of this.entities) {
      if (e.team === 0 || e.removed) continue;
      e.model.root.visible = e.kind === 'building' ? this.fog.isExplored((e as Building).cx, (e as Building).cz) : this.isVisibleToPlayer(e);
    }
    if (this.entities.some((e) => e.removed)) {
      this.entities = this.entities.filter((e) => !e.removed);
    }
    this.selection = this.selection.filter((e) => !e.dead);
    this.alerts = this.alerts.filter((a) => this.time - a.t < 4);
    this.checkEnd(dt);
  }

  private checkEnd(dt: number) {
    if (this.state !== 'playing') return;
    const enemyAlive = this.players[1].buildings.some((b) => !b.dead);
    const playerAlive = this.players[0].buildings.some((b) => !b.dead) || this.players[0].units.some((u) => !u.dead && u.def.weapon);
    if (!enemyAlive || !playerAlive) {
      this.endTimer += dt;
      if (this.endTimer > 2.5) {
        this.state = enemyAlive ? 'lost' : 'won';
        this.announce(this.state === 'won' ? 'Mission accomplished' : 'Mission failed', this.state === 'won' ? 'good' : 'bad');
        this.hud.showEnd(this.state === 'won');
      }
    }
  }
}
