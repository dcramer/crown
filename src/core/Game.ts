import * as THREE from 'three';
import { resetEntityIds, setCompactRings } from '../entities/Entity';
import { GameRenderer } from '../render/Renderer';
import { GameMap, N, TILE, tc, toTile, Ground } from '../world/GameMap';
import { PixelTerrain } from '../world/PixelTerrain';
import { FogOfWar, fowUniforms, fogOverlay } from '../world/FogOfWar';
import { PPU, PixelCamera } from '../render/Renderer';
import { Pathfinder } from '../world/Pathfinder';
import { FlowField } from '../world/FlowField';
import { Spatial } from './Spatial';
import { Combat } from './Combat';
import { Effects } from '../fx/Effects';
import { Sound, type SoundName } from '../audio/Sound';
import { CameraRig } from './CameraRig';
import { Player } from './Player';
import { BUILDINGS, BUILDING_NAMES, buildingDef, RESEARCH_NAMES, unitName, type BuildingKey, type Faction, type ResearchKey, type Team, type UnitKey, NEUTRAL, MAX_SIDES, type Side } from './defs';
import type { Entity } from '../entities/Entity';
import { Unit, type Order } from '../entities/Unit';
import { Building } from '../entities/Building';
import { AI } from '../ai/AI';
import { seedSim, simRngState, srand, srange } from './rng';
import { applyCommand, type Command } from './Commands';
import { canPlantGrove, groveYield } from './Wild';
import { rand } from './util';

export interface GameOptions {
  faction: Faction;
  enemyFaction: Faction;
  difficulty: 'easy' | 'normal' | 'hard';
  /** Spectating: difficulty of the first AI (defaults to `difficulty`); lets the balance sim pit levels against each other. */
  difficulty0?: 'easy' | 'normal' | 'hard';
  spectate: boolean;
  /** Seed for the sim's random numbers (src/core/rng.ts); a fresh one when absent. */
  seed?: number;
  /** The side this machine plays (default 0). */
  localTeam?: Team;
  /** Every side is a person on their own machine (a lockstep match): no AI, and each side's sight is simulated. */
  online?: boolean;
  /** Each side's people, in side order, for a match of more than two (up to MAX_SIDES); `faction` and `enemyFaction` otherwise. */
  sides?: Faction[];
  /** The guided first game (src/ui/Tutorial.ts): the foe never acts, and `tutorial` commands are honoured. */
  tutorial?: boolean;
}

/** Drives a lockstep match: owns the clock, and carries this machine's commands to the other. */
export interface Lockstep {
  /** Called once per drawn frame with the real time elapsed; steps the game as the match allows. */
  update(dt: number): void;
  /** A command from this machine's player. */
  send(c: Command): void;
}

export interface HudLike {
  message(text: string, kind: 'good' | 'bad' | 'warn' | 'info'): void;
  /** `watch`: the match goes on without this player, who may stay and watch it. */
  showEnd(won: boolean, watch?: boolean): void;
  update(dt: number): void;
}

export class Game {
  /** Fixed sim step for lockstep play and the headless runs (single player steps by the frame). */
  static readonly STEP = 1 / 60;
  /** Sides a game can hold (src/net/session.ts caps a lobby's seats at this). */
  static readonly MAX_SIDES = MAX_SIDES;
  time = 0;
  /** Ticks simulated so far: the lockstep clock. */
  frameNo = 0;
  readonly seed: number;
  /** Set for a networked match: it steps the game, and `issue` goes through it. */
  lockstep: Lockstep | null = null;
  /** Every command applied, with its frame and side, when recording (the determinism check). */
  commandLog: { f: number; t: Team; c: Command }[] | null = null;
  state: 'playing' | 'won' | 'lost' | 'paused' = 'playing';
  speed = 1;
  readonly opts: GameOptions;
  readonly renderer: GameRenderer;
  readonly scene: THREE.Scene;
  readonly camera: PixelCamera;
  readonly map: GameMap;
  readonly terrain: PixelTerrain;
  readonly forest: PixelTerrain;
  readonly decor: PixelTerrain;
  readonly fog: FogOfWar;
  readonly landPath: Pathfinder;
  readonly seaPath: Pathfinder;
  /** Forest walkers' paths: woods are open to them, at half again the cost of open ground. */
  readonly woodPath: Pathfinder;
  /** Recent flow fields by domain and goal tile, shared by every unit of a group order. */
  private flows = new Map<string, FlowField>();
  private econT = 0;
  /** Daylight 0 (deep night) … 1 (full day), from the clock. */
  light = 1;
  private nightSaid = false;
  private compactSel = false;
  /** Veins and ley stones waiting to reappear where their works or well was razed. */
  private pendingSites: { key: BuildingKey; tx: number; tz: number; t: number }[] = [];
  /** Capture progress and tribute timers per village. */
  private villageState = new Map<Building, { who: number; prog: number; tribute: number }>();
  /** Gold each tribute wagon carries. */
  readonly wagonCargo = new Map<Unit, number>();
  readonly spatial = new Spatial();
  readonly combat: Combat;
  readonly fx: Effects;
  readonly sound = new Sound();
  readonly rig: CameraRig;
  readonly players: Player[];
  readonly ais: AI[] = [];
  readonly localTeam: Team;
  entities: Entity[] = [];
  selection: Entity[] = [];
  groups = new Map<number, Entity[]>();
  alerts: { x: number; z: number; t: number }[] = [];
  hud: HudLike | null = null;
  voice = true;
  private fogT = 0;
  private lastAlert = -100;
  private lastFood = -100;
  private lastVoice = 0;
  private lastFrame = performance.now();
  private endT = 0;

  constructor(container: HTMLElement, opts: GameOptions) {
    this.opts = opts;
    this.localTeam = opts.localTeam ?? 0;
    // the whole sim is a function of this seed and the players' commands
    this.seed = opts.seed ?? (Math.random() * 2 ** 32) >>> 0;
    resetEntityIds();
    seedSim(this.seed);
    this.stormT = 420 + srand() * 120;
    const sides = opts.sides ?? [opts.faction, opts.enemyFaction];
    this.renderer = new GameRenderer(container);
    this.scene = this.renderer.scene;
    this.camera = this.renderer.camera;
    this.map = new GameMap(7, sides.length);
    this.fog = new FogOfWar();
    // paint the home ground first; the rest of the realm fills in behind the fog
    this.terrain = new PixelTerrain(this.map, this.map.starts[this.localTeam]);
    this.terrain.renderer = this.renderer.renderer;
    this.scene.add(this.terrain.mesh);
    this.forest = this.terrain;
    this.decor = this.terrain;
    fowUniforms.uFowOn.value = 0;
    this.scene.add(fogOverlay(this.fog));
    this.landPath = new Pathfinder((x, z) => this.map.landFree(x, z));
    this.seaPath = new Pathfinder((x, z) => this.map.seaFree(x, z));
    this.woodPath = new Pathfinder((x, z) => this.map.woodFree(x, z), (i) => (this.map.trees[i] ? 1.5 : 1));
    this.combat = new Combat(this);
    this.fx = new Effects(this.scene, this.map);
    this.fx.camera = this.camera;
    this.rig = new CameraRig(this.renderer, this.map);
    this.fx.onShake = (pos, amt) => {
      const d = Math.hypot(pos.x - this.rig.focus.x, pos.z - this.rig.focus.z);
      const k = Math.max(0, 1 - d / (this.rig.currentZoom * 1.1));
      if (k > 0) this.rig.shake(amt * k);
    };
    this.players = sides.map((f, i) => new Player(i as Team, f, this));
    if (opts.online) this.vision = this.players.map(() => new Uint8Array(N * N));
    this.setup();
    const diff = opts.difficulty;
    if (!opts.online && !opts.tutorial) {
      this.players[1].harvestBonus = diff === 'easy' ? 0.8 : diff === 'hard' ? 1.35 : 1.05;
      this.ais.push(new AI(this, this.players[1], diff));
    }
    if (opts.spectate && !opts.online) {
      const d0 = opts.difficulty0 ?? diff;
      this.players[0].harvestBonus = d0 === 'easy' ? 0.8 : d0 === 'hard' ? 1.35 : 1.05;
      this.ais.push(new AI(this, this.players[0], d0));
      this.fog.revealAll = true;
    }
    for (const p of this.players) p.ai = this.ais.some((a) => a.player === p);
    const s = this.map.starts[this.localTeam];
    this.rig.jumpTo(tc(s.tx) + 4, tc(s.tz) - 6);
    this.fog.update(this.visionSources());
  }

  private setup() {
    const m = this.map;
    for (const mine of m.mines) {
      const b = this.spawnBuilding('goldmine', NEUTRAL, 'crown', mine.tx, mine.tz, true);
      b.gold = mine.gold;
    }
    for (const o of m.oil) this.spawnBuilding('oilpatch', NEUTRAL, 'crown', o.tx, o.tz, true);
    for (const v of m.villages) this.spawnBuilding('village', NEUTRAL, 'crown', v.tx, v.tz, true);
    for (const l of m.leys) this.spawnBuilding('leystone', NEUTRAL, 'crown', l.tx, l.tz, true);
    // packs guard what is worth taking far from either start: contested villages, distant ley stones,
    // rich far veins (the map is mirrored, so both sides face the same guards)
    const far = (tx: number, tz: number) => Math.min(...m.starts.map((s) => Math.hypot(s.tx + 2 - tx, s.tz + 2 - tz)));
    const pack = (cx: number, cz: number, kinds: ('troll' | 'warg')[]) =>
      kinds.forEach((k, i) => {
        const a = (i / kinds.length) * Math.PI * 2 + 0.4;
        this.spawnUnit(k, NEUTRAL, 'horn', cx + Math.cos(a) * 4, cz + Math.sin(a) * 4);
      });
    for (const v of m.villages) {
      const d = far(v.tx + 1.5, v.tz + 1.5);
      if (d > 70) pack(tc(v.tx) + 2, tc(v.tz) + 2, d > 110 ? ['troll', 'warg', 'warg'] : ['warg', 'warg']);
    }
    for (const l of m.leys) if (far(l.tx + 1, l.tz + 1) > 60) pack(tc(l.tx) + 1, tc(l.tz) + 1, ['warg', 'warg']);
    for (const mine of m.mines) if (mine.gold >= 50000 && far(mine.tx + 1.5, mine.tz + 1.5) > 50) pack(tc(mine.tx) + 2, tc(mine.tz) + 2, ['troll', 'warg', 'warg']);
    // each bridge carries a marker that can be burnt (and a burnt one rebuilt)
    for (const c of m.crossings) if (c.kind === 'bridge') this.spawnBuilding('bridge', NEUTRAL, 'crown', Math.floor(c.x), Math.floor(c.z), true);
    // monster lairs, each with its pack
    for (const l of m.lairs) {
      const lair = this.spawnBuilding('lair', NEUTRAL, 'horn', l.tx, l.tz, true);
      (['troll', 'troll', 'warg', 'warg', 'warg'] as const).forEach((k, i) => {
        const a = (i / 5) * Math.PI * 2;
        this.spawnUnit(k, NEUTRAL, 'horn', lair.cx + Math.cos(a) * 5, lair.cz + Math.sin(a) * 5 + 2);
      });
    }
    this.players.forEach((p, i) => {
      const s = m.starts[i];
      const hall = this.spawnBuilding('hall', p.team, p.faction, s.tx, s.tz, true);
      const ws: Unit[] = [];
      for (let k = 0; k < 4; k++) {
        const spot = this.freeTileNear(hall, 'land', new THREE.Vector3(N, 0, N));
        if (spot) ws.push(this.spawnUnit('worker', p.team, p.faction, spot.x + srange(-0.3, 0.3), spot.z + srange(-0.3, 0.3)));
      }
      // a running start (Red Alert pace): works already raised on the home vein, two workers heading in
      const vein = this.entities
        .filter((e): e is Building => e instanceof Building && e.key === 'goldmine' && !e.dead)
        .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0];
      if (vein && vein.distTo(hall.cx, hall.cz) < 40) {
        const works = this.startConstruction('mineworks', p.team, vein.tx, vein.tz);
        works.progress = 1;
        works.finish();
        works.hp = works.maxHp;
        for (const w of ws.slice(0, 2)) w.command({ type: 'staff', target: works });
      }
    });
    // critters
    let placed = 0;
    for (let i = 0; i < 200 && placed < 14; i++) {
      const tx = 5 + Math.floor(srand() * (N - 10)),
        tz = 5 + Math.floor(srand() * (N - 10));
      if (!m.landFree(tx, tz)) continue;
      if (m.starts.some((s) => Math.hypot(s.tx - tx, s.tz - tz) < 12)) continue;
      this.spawnUnit('critter', NEUTRAL, 'crown', tc(tx), tc(tz), srand() * 6);
      placed++;
    }
  }

  // ---------------------------------------------------------------------------
  // Spawning

  spawnUnit(key: UnitKey, team: Side, faction: Faction, x: number, z: number, heading = 0): Unit {
    const u = new Unit(this, key, team, faction, x, z, heading);
    this.entities.push(u);
    this.byId.set(u.id, u);
    if (team !== NEUTRAL) this.players[team].units.push(u);
    return u;
  }

  spawnBuilding(key: BuildingKey, team: Side, faction: Faction, tx: number, tz: number, built: boolean): Building {
    const b = new Building(this, key, team, faction, tx, tz, built);
    this.decor.clear(tx, tz, b.size);
    if ((b.def.placement === 'land' || b.def.placement === 'coast') && key !== 'thicket' && key !== 'grove') this.terrain.paintDirt(tx, tz, b.size);
    this.entities.push(b);
    this.byId.set(b.id, b);
    if (team !== NEUTRAL) this.players[team].buildings.push(b);
    if (key === 'wall') this.refreshWalls(tx, tz);
    return b;
  }

  // ---------------------------------------------------------------------------
  // Flow economy: taxes and works pay every second; villages change hands by presence and send tribute.

  /**
   * The day: six minutes of light, dusk, three minutes of night, dawn (10.5 minutes in all).
   * At night units' sight (and the reach at which they notice foes) falls to 60%.
   */
  static readonly DAY = { day: 360, dusk: 45, night: 180, dawn: 45 };
  private daylight(t: number) {
    const D = Game.DAY;
    const p = t % (D.day + D.dusk + D.night + D.dawn);
    if (p < D.day) return 1;
    if (p < D.day + D.dusk) return 1 - (p - D.day) / D.dusk;
    if (p < D.day + D.dusk + D.night) return 0;
    return (p - D.day - D.dusk - D.night) / D.dawn;
  }
  // ---------------------------------------------------------------------------
  // Ley storms: every 6-8 minutes, announced a minute ahead, a storm rages for a minute. Wells pay
  // double, spells cost half, towers' aim wavers; violet lightning walks the land.

  storm: 'calm' | 'gathering' | 'raging' = 'calm';
  private stormT: number;
  private stormVis = 0;
  private flash = 0;
  private boltT = 0;
  manaCost(base: number) {
    return this.storm === 'raging' ? Math.ceil(base / 2) : base;
  }
  private tickStorm(dt: number) {
    this.stormT -= dt;
    if (this.stormT > 0) return;
    if (this.storm === 'calm') {
      this.storm = 'gathering';
      this.stormT = 60;
      for (const t of this.teams()) this.notify(t, 'A ley storm gathers: in a minute, wells pay double, spells cost half and towers shoot wild', 'info');
    } else if (this.storm === 'gathering') {
      this.storm = 'raging';
      this.stormT = 60;
      for (const t of this.teams()) this.notify(t, 'The ley storm breaks: towers shoot wild', 'warn');
      this.sound.play('thunder');
    } else {
      this.storm = 'calm';
      this.stormT = 360 + srand() * 120;
      for (const t of this.teams()) this.notify(t, 'The ley storm passes', 'info');
    }
  }
  /** Visuals only: the cast eases in and out, lightning strikes near the camera. */
  private stormFrame(dt: number) {
    const want = this.storm === 'raging' ? 1 : this.storm === 'gathering' ? 0.35 : 0;
    this.stormVis += (want - this.stormVis) * Math.min(1, dt * 0.8);
    this.flash = Math.max(0, this.flash - dt * 4);
    if (this.storm === 'raging' && this.state === 'playing') {
      this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT = 1.5 + Math.random() * 3.5;
        this.flash = 1;
        const f = this.rig.focus;
        const p = new THREE.Vector3(f.x + (Math.random() - 0.5) * 60, 0.5, f.z + (Math.random() - 0.5) * 40);
        this.fx.magicBurst(p.clone().setY(1.2), [1.2, 0.9, 2.2], 18);
        this.fx.scorch(p, 1.2);
        this.sound.play('thunder');
      }
    }
    this.renderer.setStorm(this.stormVis + this.flash * 0.8);
  }

  /** Where in the day we are, for the clock. */
  get phase(): 'day' | 'dusk' | 'night' | 'dawn' {
    const D = Game.DAY;
    const p = this.time % (D.day + D.dusk + D.night + D.dawn);
    return p < D.day ? 'day' : p < D.day + D.dusk ? 'dusk' : p < D.day + D.dusk + D.night ? 'night' : 'dawn';
  }
  get sightMul() {
    return 0.6 + 0.4 * this.light;
  }
  private tickDay() {
    this.light = this.daylight(this.time);
    const night = this.light < 0.5;
    if (night !== this.nightSaid) {
      this.nightSaid = night;
      if (!this.opts.spectate) this.notify(this.localTeam, night ? 'Night falls: sight is short until dawn' : 'Dawn breaks: sight returns', 'info');
    }
  }

  private economy(dt: number) {
    for (let i = this.pendingSites.length - 1; i >= 0; i--) {
      const ps = this.pendingSites[i];
      if (this.time < ps.t) continue;
      let clear = true;
      for (let z = ps.tz; z < ps.tz + BUILDINGS[ps.key].size; z++) for (let x = ps.tx; x < ps.tx + BUILDINGS[ps.key].size; x++) if (this.map.occupied[z * N + x]) clear = false;
      if (!clear) continue;
      this.pendingSites.splice(i, 1);
      const b = this.spawnBuilding(ps.key, NEUTRAL, 'crown', ps.tx, ps.tz, true);
      if (ps.key === 'goldmine') b.gold = 1e9;
    }
    this.econT += dt;
    if (this.econT < 1) return;
    const step = this.econT;
    this.econT = 0;
    for (const p of this.players) {
      let g = 0,
        a = 0;
      for (const b of p.buildings) {
        if (b.dead || !b.built) continue;
        // every seat of power levies a small tax
        if (b.key === 'hall' || b.key === 'keep' || b.key === 'castle') g += 6;
        // a Thornwild grove draws a little from the vein or stones beside it
        const y = b.key === 'grove' ? groveYield(b) : b.def.yields;
        if (y) {
          g += y.gold ?? 0;
          // a raging ley storm floods the wells
          a += (y.oil ?? 0) * (this.storm === 'raging' ? 2 : 1);
        }
        // each worker staffing a works (or well) adds to its yield
        const cy = b.def.crewYield;
        if (cy && b.inside) {
          const n = Math.min(b.inside, b.def.crew ?? 0);
          g += (cy.gold ?? 0) * n;
          a += (cy.oil ?? 0) * n * (this.storm === 'raging' ? 2 : 1);
        }
      }
      g *= p.harvestBonus;
      a *= p.harvestBonus;
      p.gold += g * step;
      p.oil += a * step;
      p.stats.gold += g * step;
      p.stats.oil += a * step;
      p.income = { gold: g, oil: a };
    }
    this.tendVillages(step);
    this.tendPickups(step);
    this.mendBridges();
  }

  // ---------------------------------------------------------------------------
  // Treasure: crates turn up in the wilds in mirrored pairs; relics are what a razed lair leaves.

  private crateT = 90;
  private revealUntil = -1;

  private tendPickups(step: number) {
    if (this.revealUntil > 0 && this.time > this.revealUntil) {
      this.revealUntil = -1;
      if (!this.opts.spectate) this.fog.revealAll = false;
    }
    for (const b of [...this.entities]) {
      if (!(b instanceof Building) || !b.def.pickup || b.dead || b.removed) continue;
      // the first soldier or worker to reach it claims it
      let who: Unit | null = null;
      for (const e of this.spatial.query(b.cx, b.cz, 3)) {
        if (!(e instanceof Unit) || e.dead || e.hidden || e.team === NEUTRAL || e.domain === 'air' || e.key === 'wagon') continue;
        if (b.distTo(e.pos.x, e.pos.z) < 1.4) who = e;
      }
      if (who) this.claimPickup(b, who);
    }
    this.crateT -= step;
    if (this.crateT <= 0) {
      this.crateT = 110 + srand() * 40;
      if (this.entities.filter((e) => e instanceof Building && e.key === 'crate' && !e.dead).length < 4) this.spawnCratePair();
    }
  }

  private spawnCratePair() {
    const m = this.map;
    const halls = this.players.flatMap((p) => p.buildings.filter((b) => !b.dead && (b.key === 'hall' || b.key === 'keep' || b.key === 'castle')));
    const ok = (tx: number, tz: number) => m.buildable(tx, tz) && !halls.some((h) => Math.hypot(h.cx - tc(tx), h.cz - tc(tz)) < 50) && !this.spatial.query(tc(tx), tc(tz), 3).some((e) => e instanceof Building);
    for (let tries = 0; tries < 60; tries++) {
      const tx = 4 + Math.floor(srand() * (N - 8)),
        tz = 4 + Math.floor(srand() * (N - 8));
      const mx = N - 1 - tx,
        mz = N - 1 - tz;
      if (!ok(tx, tz) || !ok(mx, mz) || Math.hypot(tx - mx, tz - mz) < 20) continue;
      this.spawnBuilding('crate', NEUTRAL, 'crown', tx, tz, true);
      this.spawnBuilding('crate', NEUTRAL, 'crown', mx, mz, true);
      return;
    }
  }

  private claimPickup(b: Building, u: Unit) {
    const team = u.team as Team;
    const p = this.players[team];
    const r = srand();
    let text: string;
    const near = (k: 'melee' | 'ranged' | 'cavalry' | 'troll', n: number, t: Team) => {
      for (let i = 0; i < n; i++) {
        const s = this.freeTileNear(b, 'land', u.pos);
        if (s) this.spawnUnit(k, t, p.faction, s.x, s.z);
      }
    };
    if (b.def.pickup === 'relic') {
      if (r < 0.3) {
        p.gold += 2000;
        text = "A drake's hoard: 2,000 gold";
      } else if (r < 0.6) {
        p.bannerUntil = this.time + 180;
        text = 'A war banner: your army strikes harder for three minutes';
      } else if (r < 0.8) {
        for (const x of p.units) if (!x.dead) x.hp = x.maxHp;
        for (const x of p.buildings) if (!x.dead && x.built) x.hp = Math.min(x.maxHp, x.hp + x.maxHp * 0.5);
        text = 'A mending stone: your army is made whole and your buildings half-mended';
      } else {
        near('troll', 2, team);
        text = 'The brood bends the knee: two hill trolls join you';
      }
    } else {
      if (r < 0.4) {
        p.gold += 500;
        text = 'A strongbox of gold: 500';
      } else if (r < 0.6) {
        p.oil += 150;
        text = 'A cache of ley crystals: 150 aether';
      } else if (r < 0.85) {
        near(srand() < 0.5 ? 'melee' : 'ranged', 2, team);
        text = 'Two lost veterans were guarding it: they join you';
      } else {
        text = "A seer's glass: the whole Vale is revealed for 30 seconds";
        if (team === this.localTeam && !this.opts.spectate) {
          this.fog.revealAll = true;
          this.revealUntil = this.time + 30;
        }
        this.revealed[team] = this.time + 30;
      }
    }
    this.notify(team, text, 'good');
    if (b.def.pickup === 'relic') for (const t of this.teams()) if (t !== team) this.notify(t, 'The enemy has claimed a relic', 'warn');
    this.sound.play('coin', b.pos);
    this.fx.magicBurst(b.pos.clone().setY(1), [1.4, 1.1, 0.4], 14);
    b.dead = true;
    b.setOccupancy(-1);
    b.dispose();
  }

  private seatOf(team: Team, x: number, z: number): Building | null {
    let best: Building | null = null,
      bd = 1e9;
    for (const b of this.players[team].buildings) {
      if (b.dead || !b.built || !(b.key === 'hall' || b.key === 'keep' || b.key === 'castle')) continue;
      const d = b.distTo(x, z);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  private tendVillages(step: number) {
    const R = 5 * TILE;
    for (const v of [...this.entities]) {
      if (!(v instanceof Building) || v.key !== 'village' || v.dead || v.removed) continue;
      let st = this.villageState.get(v);
      if (!st) {
        st = { who: -1, prog: 0, tribute: 25 };
        this.villageState.set(v, st);
      }
      const near = this.players.map(() => 0);
      // the Thornwild never take a village; their presence only contests it, or frees one held by a foe
      const wild = this.players.map(() => 0);
      let guarded = false;
      for (const e of this.spatial.query(v.cx, v.cz, R + v.size * TILE + 8)) {
        if (!(e instanceof Unit) || e.dead || e.hidden || e.domain === 'air' || e.key === 'wagon' || e.key === 'critter') continue;
        // a village's monster guards must fall before anyone can claim it
        if (e.def.monster) {
          if (v.distTo(e.pos.x, e.pos.z) < R + 8) guarded = true;
          continue;
        }
        if (e.team === NEUTRAL || v.distTo(e.pos.x, e.pos.z) > R) continue;
        if (e.faction === 'wild') wild[e.team]++;
        else near[e.team]++;
      }
      // one side alone takes it; two or more contest it
      const here = near.map((n, t) => n + wild[t]);
      const present = here.flatMap((n, t) => (n ? [t] : []));
      const holder = guarded || present.length !== 1 ? -1 : present[0];
      const frees = holder >= 0 && !near[holder];
      if (holder >= 0 && holder !== v.team && !(frees && v.team === NEUTRAL)) {
        if (st.who !== holder) {
          st.who = holder;
          st.prog = 0;
        }
        // a few soldiers take it faster than one; ten seconds for one alone
        st.prog += step * Math.min(3, 0.6 + here[holder] * 0.4);
        if (st.prog >= 10) {
          this.claimVillage(v, frees ? NEUTRAL : (holder as Team), holder as Team);
          continue;
        }
      } else st.prog = Math.max(0, st.prog - step * 2);
      if (v.team !== NEUTRAL) {
        st.tribute -= step;
        if (st.tribute <= 0) {
          st.tribute = 45;
          this.sendTribute(v);
        }
      }
    }
    // wagons that reach a hall pay out; lost ones head for the nearest one again
    for (const p of this.players)
      for (const u of p.units) {
        if (u.dead || u.key !== 'wagon') continue;
        const seat = this.seatOf(p.team, u.pos.x, u.pos.z);
        if (!seat) continue;
        if (seat.distTo(u.pos.x, u.pos.z) < seat.size * TILE * 0.5 + 2.5) {
          const amt = this.wagonCargo.get(u) ?? 300;
          p.gold += amt * p.harvestBonus;
          p.stats.gold += amt * p.harvestBonus;
          this.wagonCargo.delete(u);
          if (p.team === this.localTeam) this.fx.floatText(u.pos.clone().setY(1.5), `+${Math.round(amt * p.harvestBonus)}`, '#ffe58a');
          u.dead = true;
          u.setSelected(false);
          u.dispose();
        } else if (u.order.type === 'idle') u.command({ type: 'move', x: seat.cx, z: seat.cz + seat.size });
      }
  }

  private claimVillage(v: Building, team: Side, by: Team = team as Team) {
    const { tx, tz } = v;
    const was = v.team;
    if (was !== NEUTRAL) {
      const list = this.players[was].buildings;
      const i = list.indexOf(v);
      if (i >= 0) list.splice(i, 1);
    }
    v.setOccupancy(-1);
    v.dead = true;
    v.setSelected(false);
    v.dispose();
    this.villageState.delete(v);
    const nv = this.spawnBuilding('village', team, team === NEUTRAL ? 'crown' : this.players[team].faction, tx, tz, true);
    this.villageState.set(nv, { who: -1, prog: 0, tribute: 20 });
    if (team === NEUTRAL) this.notify(by, 'A village is freed from the foe', 'good');
    else this.notify(team, 'A village swears fealty', 'good');
    if (was !== NEUTRAL) this.notify(was as Team, team === NEUTRAL ? 'A village no longer pays us' : 'A village now pays the enemy', 'bad');
  }

  private sendTribute(v: Building) {
    const team = v.team as Team;
    const seat = this.seatOf(team, v.cx, v.cz);
    if (!seat) return;
    const spot = this.freeTileNear(v, 'land', new THREE.Vector3(seat.cx, 0, seat.cz));
    if (!spot) return;
    const w = this.spawnUnit('wagon', team, this.players[team].faction, spot.x, spot.z);
    this.wagonCargo.set(w, 300);
    w.command({ type: 'move', x: seat.cx, z: seat.cz + seat.size });
  }

  // ---------------------------------------------------------------------------
  // Bridges burn: the deck falls into the river (taking anyone on it), and workers can rebuild it.

  private crossingOf(b: Building) {
    return this.map.crossings.find((c) => c.kind === 'bridge' && Math.floor(c.x) === b.tx && Math.floor(c.z) === b.tz) ?? null;
  }

  /** The bank end of a bridge nearest a point: workers rebuild from the shore. */
  bridgeEnd(b: Building, x: number, z: number): { x: number; z: number } | null {
    const c = this.crossingOf(b);
    if (!c) return null;
    const ends = [1, -1].map((s) => ({ x: tc(0) - TILE / 2 + (c.x + c.ux * c.len * s) * TILE, z: (c.z + c.uz * c.len * s) * TILE }));
    return ends.sort((a, e) => Math.hypot(a.x - x, a.z - z) - Math.hypot(e.x - x, e.z - z))[0];
  }

  breakBridge(b: Building) {
    const c = this.crossingOf(b);
    if (!c) return;
    const m = this.map;
    c.broken = true;
    c.tiles = [];
    const r = Math.ceil(c.len + 2);
    for (let z = Math.floor(c.z) - r; z <= c.z + r; z++)
      for (let x = Math.floor(c.x) - r; x <= c.x + r; x++) {
        if (!m.inBounds(x, z) || m.ground[z * N + x] !== Ground.Bridge) continue;
        m.ground[z * N + x] = Ground.Water;
        c.tiles.push(z * N + x);
      }
    m.version++;
    // anyone on the deck goes into the river
    const on = new Set(c.tiles);
    for (const p of this.players)
      for (const u of p.units) if (!u.dead && !u.hidden && u.domain === 'land' && on.has(toTile(u.pos.z) * N + toTile(u.pos.x))) u.damage(u.hp + 999, null);
    this.terrain.repaintTiles(Math.floor(c.x) - r, Math.floor(c.z) - r, Math.ceil(c.x) + r, Math.ceil(c.z) + r);
    this.sound.play('collapse', b.pos);
    for (let i = 0; i < 6; i++) this.fx.splash(new THREE.Vector3(tc(Math.floor(c.x)) + (Math.random() - 0.5) * 6, 0, tc(Math.floor(c.z)) + (Math.random() - 0.5) * 6), 1);
    for (const t of this.teams()) if (this.fog.isExplored(b.cx, b.cz) || t !== this.localTeam) this.notify(t, 'A bridge burns: the crossing is cut', 'warn');
  }

  private mendBridges() {
    for (const e of this.entities) {
      if (!(e instanceof Building) || e.key !== 'bridge' || !e.broken || e.hp < e.maxHp * 0.5) continue;
      const c = this.crossingOf(e);
      if (!c) continue;
      for (const i of c.tiles ?? []) this.map.ground[i] = Ground.Bridge;
      c.broken = false;
      e.broken = false;
      this.map.version++;
      const r = Math.ceil(c.len + 2);
      this.terrain.repaintTiles(Math.floor(c.x) - r, Math.floor(c.z) - r, Math.ceil(c.x) + r, Math.ceil(c.z) + r);
      this.notify(this.localTeam, 'A bridge stands again: the crossing is open', 'info');
    }
  }

  /** The neutral site a mine works or ley well is raised on, if one stands at (tx,tz). */
  siteFor(key: BuildingKey, tx: number, tz: number): Building | null {
    const want = key === 'mineworks' ? 'goldmine' : key === 'leywell' ? 'leystone' : key === 'oilrig' ? 'oilpatch' : null;
    if (!want) return null;
    return this.entities.find((e): e is Building => e instanceof Building && e.key === want && !e.dead && e.tx === tx && e.tz === tz) ?? null;
  }

  startConstruction(key: BuildingKey, team: Team, tx: number, tz: number): Building {
    if (key === 'mineworks' || key === 'leywell') {
      // the works stands on the vein (or the well on its stones); they come back if it is razed
      const site = this.siteFor(key, tx, tz);
      if (site) {
        site.setOccupancy(-1);
        site.dead = true;
        site.dispose();
      }
    }
    if (key === 'oilrig') {
      const patch = this.entities.find((e): e is Building => e instanceof Building && e.key === 'oilpatch' && !e.dead && e.tx === tx && e.tz === tz);
      if (patch) {
        patch.setOccupancy(-1);
        patch.dead = true;
        patch.dispose();
      }
    }
    const b = this.spawnBuilding(key, team, this.players[team].faction, tx, tz, false);
    if (key === 'oilrig') b.gold = 25000; // oil held by the seep
    this.players[team].stats.buildingsBuilt++;
    if (team === this.localTeam) this.sound.play('place', b.pos);
    return b;
  }

  spawnTrained(b: Building, key: UnitKey) {
    const p = this.players[b.team as Team];
    const domain = key === 'air' || key === 'scout' ? 'air' : ['tanker', 'destroyer', 'transport', 'battleship', 'submarine'].includes(key) ? 'sea' : 'land';
    const spot = this.freeTileNear(b, domain, b.rally ?? new THREE.Vector3(N, 0, N));
    if (!spot) return;
    const u = this.spawnUnit(key, p.team, p.faction, spot.x, spot.z, Math.atan2(spot.x - b.cx, spot.z - b.cz));
    p.stats.unitsTrained++;
    this.onUnitTrained?.(p.team, key);
    if (b.rally) {
      const r = b.rally;
      const target = this.entityAt(r.x, r.z);
      if (u.isWorker && target instanceof Building && (target.key === 'goldmine' || target.key === 'leystone')) u.command({ type: 'build', key: target.key === 'goldmine' ? 'mineworks' : 'leywell', tx: target.tx, tz: target.tz });
      else u.command({ type: 'move', x: r.x + srange(-1, 1), z: r.z + srange(-1, 1) });
    }
    if (p.team === this.localTeam) {
      this.notify(p.team, `${u.name} ready`, 'good');
      this.sound.play('ready');
      this.speak('ready');
    }
    for (const ai of this.ais) if (ai.player === p) ai.onTrained(u);
  }

  /** Re-link wall segments around a tile. */
  refreshWalls(tx: number, tz: number) {
    const at = new Map<number, Building>();
    for (const e of this.entities) if (e instanceof Building && e.key === 'wall' && !e.dead && Math.abs(e.tx - tx) <= 2 && Math.abs(e.tz - tz) <= 2) at.set(e.tz * N + e.tx, e);
    for (const w of at.values()) {
      if (Math.abs(w.tx - tx) > 1 || Math.abs(w.tz - tz) > 1) continue;
      const has = (dx: number, dz: number) => {
        const o = at.get((w.tz + dz) * N + w.tx + dx);
        return !!o && o.team === w.team;
      };
      w.setLinks((has(0, -1) ? 1 : 0) | (has(1, 0) ? 2 : 0) | (has(0, 1) ? 4 : 0) | (has(-1, 0) ? 8 : 0));
    }
  }

  /** Can `team` see this (possibly stealthed) unit? */
  detected(u: Unit, team: number): boolean {
    if (u.team === team) return true;
    const hid = u.concealed;
    if (!u.def.stealth && !hid) return true;
    // the answer holds for a moment: hidden Thornwild are asked about by every nearby searcher
    const memo = this.detectMemo.get(u);
    if (memo && memo.team === team && this.time - memo.t < 0.25) return memo.v;
    let v = false;
    for (const e of this.spatial.query(u.pos.x, u.pos.z, 26)) {
      if (e.team !== team || e.dead) continue;
      const det = e instanceof Unit ? !!e.def.detector && !e.hidden : e instanceof Building && e.built && (e.key === 'tower' || e.key === 'guardtower' || e.key === 'cannontower');
      const d = e.distTo(u.pos.x, u.pos.z);
      if (det && d <= e.sight * TILE) v = true;
      // someone in the woods is found by a foe who walks right up to them
      else if (hid && e instanceof Unit && !e.hidden && e.domain === 'land' && d <= 1.6 * TILE) v = true;
      if (v) break;
    }
    this.detectMemo.set(u, { team, t: this.time, v });
    return v;
  }
  private detectMemo = new WeakMap<Unit, { team: number; t: number; v: boolean }>();
  /** Hidden from enemy eyes: stealth (submarines) or Thornwild in the woods. */
  private veiled(e: Entity): e is Unit {
    return e instanceof Unit && (!!e.def.stealth || e.concealed);
  }

  // ---------------------------------------------------------------------------
  // Placement & tiles

  canPlace(team: Team, key: BuildingKey, tx: number, tz: number, builder?: Unit): boolean {
    const def = buildingDef(this.players[team].faction, key);
    const m = this.map;
    if (def.placement === 'oil' || def.placement === 'mine' || def.placement === 'ley') return !!this.siteFor(key, tx, tz);
    if (tx < 1 || tz < 1 || tx + def.size > N - 1 || tz + def.size > N - 1) return false;
    const lv = m.level[tz * N + tx];
    for (let z = tz; z < tz + def.size; z++)
      for (let x = tx; x < tx + def.size; x++) {
        // firm ground on one level: not astride a ramp, a ford or a bridge
        if (!m.buildable(x, z) || m.level[z * N + x] !== lv) return false;
      }
    if (def.placement === 'coast' && !m.touchesWater(tx, tz, def.size)) return false;
    if (key === 'grove' && !canPlantGrove(this, team, tx, tz)) return false;
    // town halls keep a distance from gold mines (classic rule)
    if (key === 'hall') {
      for (const e of this.entities) if (e instanceof Building && e.key === 'goldmine' && !e.dead && Math.max(Math.abs(e.tx + 1.5 - (tx + 2)), Math.abs(e.tz + 1.5 - (tz + 2))) < 6.4) return false;
    }
    const x0 = tx * TILE,
      z0 = tz * TILE,
      x1 = (tx + def.size) * TILE,
      z1 = (tz + def.size) * TILE;
    for (const e of this.spatial.query((x0 + x1) / 2, (z0 + z1) / 2, def.size * TILE)) {
      if (e === builder || e.kind !== 'unit' || e.dead || (e as Unit).hidden || (e as Unit).domain !== 'land') continue;
      if (e.pos.x > x0 - e.radius * 0.5 && e.pos.x < x1 + e.radius * 0.5 && e.pos.z > z0 - e.radius * 0.5 && e.pos.z < z1 + e.radius * 0.5) return false;
    }
    void team;
    return true;
  }

  /** Tile-by-tile validity for placement previews. */
  placementTiles(key: BuildingKey, tx: number, tz: number): boolean[] {
    const def = BUILDINGS[key];
    const out: boolean[] = [];
    for (let z = tz; z < tz + def.size; z++)
      for (let x = tx; x < tx + def.size; x++) {
        if (def.placement === 'oil') out.push(this.map.groundAt(x, z) === Ground.Water);
        else if (def.placement === 'mine' || def.placement === 'ley') out.push(!!this.siteFor(key, tx, tz));
        else out.push(this.map.buildable(x, z));
      }
    return out;
  }

  siteAt(tx: number, tz: number, team: Team): Building | null {
    for (const b of this.players[team].buildings) if (!b.dead && !b.built && b.tx === tx && b.tz === tz) return b;
    return null;
  }

  freeTileNear(b: Building, domain: 'land' | 'sea' | 'air', toward: THREE.Vector3): { x: number; z: number } | null {
    const m = this.map;
    for (let r = 1; r <= 6; r++) {
      let best: { x: number; z: number } | null = null,
        bd = 1e9;
      for (let z = b.tz - r; z < b.tz + b.size + r; z++)
        for (let x = b.tx - r; x < b.tx + b.size + r; x++) {
          if (b.occupiesTile(x, z)) continue;
          if (x > b.tx - r && x < b.tx + b.size + r - 1 && z > b.tz - r && z < b.tz + b.size + r - 1) continue;
          const ok = domain === 'land' ? m.landFree(x, z) : domain === 'sea' ? m.seaFree(x, z) : m.inBounds(x, z);
          if (!ok) continue;
          const d = Math.hypot(tc(x) - toward.x, tc(z) - toward.z) + (this.unitOnTile(x, z) ? 30 : 0);
          if (d < bd) {
            bd = d;
            best = { x: tc(x), z: tc(z) };
          }
        }
      if (best) return best;
    }
    return null;
  }

  private unitOnTile(tx: number, tz: number) {
    for (const e of this.spatial.query(tc(tx), tc(tz), 1.5)) if (e.kind === 'unit' && !e.dead && toTile(e.pos.x) === tx && toTile(e.pos.z) === tz) return true;
    return false;
  }

  landNear(x: number, z: number, r: number): { x: number; z: number } | null {
    const tx = toTile(x),
      tz = toTile(z);
    let best: { x: number; z: number } | null = null,
      bd = 1e9;
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (!this.map.landFree(tx + dx, tz + dz)) continue;
        const d = Math.hypot(dx, dz) + (this.unitOnTile(tx + dx, tz + dz) ? 3 : 0) + srand() * 0.5;
        if (d < bd) {
          bd = d;
          best = { x: tc(tx + dx), z: tc(tz + dz) };
        }
      }
    return best;
  }

  entityAt(x: number, z: number): Entity | null {
    for (const e of this.spatial.query(x, z, 3)) if (!e.dead && e.distTo(x, z) < 0.5) return e;
    return null;
  }

  // ---------------------------------------------------------------------------
  // Queries

  isVisible(e: Entity): boolean {
    if (this.veiled(e) && e.team !== this.localTeam && !this.opts.spectate && !this.detected(e, this.localTeam)) return false;
    if (this.fog.revealAll || e.team === this.localTeam) return true;
    // a side whose last building has fallen is revealed, so its stragglers can be hunted down
    if (e instanceof Unit && e.team !== NEUTRAL && !this.players[e.team].buildings.some((b) => !b.dead)) return true;
    if (e instanceof Building) return this.fog.visibleTile(e.tx + 1, e.tz + 1) || this.fog.visibleTile(e.tx + e.size - 1, e.tz + e.size - 1) || this.fog.isVisible(e.cx, e.cz);
    return this.fog.isVisible(e.pos.x, e.pos.z);
  }

  targetable(e: Entity) {
    if (e.dead || e.removed) return false;
    // villages change hands by presence, never by the sword
    if (e instanceof Building && (e.def.capturable || e.def.pickup || (e.key === 'bridge' && e.broken))) return false;
    if (e instanceof Unit && e.hidden) return false;
    return true;
  }

  canHit(a: Unit | Building, t: Entity): boolean {
    if (!this.targetable(t)) return false;
    if (this.veiled(t) && !this.detected(t, a.team)) return false;
    const air = t instanceof Unit && t.domain === 'air';
    if (a instanceof Unit) return air ? a.def.hitsAir : a.def.hitsGround;
    return air ? !!a.def.weapon?.hitsAir : true;
  }

  armorOf(e: Entity) {
    return e.armor;
  }

  isMonster(e: Entity) {
    return (e instanceof Unit && !!e.def.monster) || (e instanceof Building && !!e.def.monster);
  }

  findTarget(a: Unit | Building, range: number, hitsAir: boolean, hitsGround: boolean): Entity | null {
    let best: Entity | null = null,
      bs = 1e9;
    const x = a.pos.x,
      z = a.pos.z;
    for (const e of this.spatial.query(x, z, range + 6)) {
      // neutral things (sheep, sites) are left alone; monsters and their lairs are everyone's foe
      if (e.team === a.team || (e.team === NEUTRAL && !this.isMonster(e)) || !this.targetable(e)) continue;
      const air = e instanceof Unit && e.domain === 'air';
      if (air ? !hitsAir : !hitsGround) continue;
      if (this.veiled(e) && !this.detected(e, a.team)) continue;
      const d = e.distTo(x, z);
      if (d > range) continue;
      // people's soldiers only pick fights they can see; in a lockstep match, by their own side's sight
      if (this.vision ? a.team !== NEUTRAL && !this.teamSees(a.team as Team, e) : a.team === this.localTeam && !this.isVisible(e)) continue;
      let s = d;
      if (e instanceof Building) s += e.def.weapon ? 3 : 10;
      else if (e instanceof Unit && !(e.def.basic + e.def.piercing)) s += 4;
      if (s < bs) {
        bs = s;
        best = e;
      }
    }
    return best;
  }

  nearestMine(x: number, z: number, landOnly = true): Building | null {
    let best: Building | null = null,
      bd = 1e9;
    for (const e of this.entities) {
      if (!(e instanceof Building) || e.key !== 'goldmine' || e.dead || e.gold <= 0) continue;
      if (landOnly && !this.map.landReachable(toTile(x), toTile(z), e.tx, e.tz, e.size)) continue;
      const d = e.distTo(x, z);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  nearestRig(u: Unit): Building | null {
    let best: Building | null = null,
      bd = 1e9;
    for (const b of this.players[u.team as Team].buildings) {
      if (b.key !== 'oilrig' || !b.built || b.dead) continue;
      const d = b.distTo(u.pos.x, u.pos.z);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  researching(team: Team, key: ResearchKey) {
    return this.players[team].buildings.some((b) => !b.dead && b.queue.some((q) => q.kind === 'research' && q.key === key));
  }

  // ---------------------------------------------------------------------------
  // Events

  onDeath(e: Entity, killer: Entity | null) {
    // a razed works leaves its vein, a razed well its stones
    // a razed lair gives up its hoard
    if (e instanceof Building && e.key === 'lair') {
      this.pendingSites.push({ key: 'relic', tx: e.tx + 1, tz: e.tz + 1, t: this.time + 1.5 });
      if (killer && killer.team !== NEUTRAL) this.notify(killer.team as Team, 'The lair is broken: claim its relic', 'good');
    }
    if (e instanceof Building && (e.key === 'mineworks' || e.key === 'leywell')) {
      const b = e;
      this.pendingSites.push({ key: b.key === 'mineworks' ? 'goldmine' : 'leystone', tx: b.tx, tz: b.tz, t: this.time + 6 });
    }
    if (e.team !== NEUTRAL) {
      const p = this.players[e.team];
      if (e instanceof Building) p.stats.buildingsLost++;
      else p.stats.unitsLost++;
      if (killer && killer.team !== NEUTRAL && killer.team !== e.team) {
        const kp = this.players[killer.team];
        if (e instanceof Building) kp.stats.razed++;
        else kp.stats.kills++;
      }
      if (e instanceof Building && e.team === this.localTeam && e.built) this.notify(this.localTeam, `${e.name} destroyed`, 'bad');
    }
    this.deselect(e);
    if (e instanceof Building && e.key === 'wall') this.refreshWalls(e.tx, e.tz);
    for (const ai of this.ais) ai.onDeath(e);
  }

  onBuildingComplete(b: Building) {
    if (b.team !== NEUTRAL && b.def.placement === 'land' && b.key !== 'wall') {
      const hall = this.players[b.team as Team].buildings.find((h) => h !== b && !h.dead && (h.key === 'hall' || h.key === 'keep' || h.key === 'castle'));
      if (hall && hall.distTo(b.cx, b.cz) < 40) this.terrain.paintPath(b.cx, b.cz + b.size, hall.cx, hall.cz + hall.size);
    }
    if (b.team === this.localTeam) {
      this.notify(this.localTeam, `${b.name} complete`, 'good');
      this.sound.play('ready', b.pos);
      if (b.key !== 'wall') this.speak('built');
    }
  }

  onUpgraded(b: Building) {
    if (b.team === this.localTeam) {
      this.notify(this.localTeam, `Upgrade complete: ${b.name}`, 'good');
      this.sound.play('ready');
    }
  }

  onResearched(team: Team, key: ResearchKey) {
    if (team === this.localTeam) {
      this.notify(team, `Research complete: ${RESEARCH_NAMES[this.players[team].faction][key]}`, 'good');
      this.sound.play('ready');
    }
  }

  depleteMine(b: Building) {
    if (b.dead) return;
    const near = this.players[this.localTeam].buildings.some((h) => (h.key === 'hall' || h.key === 'keep' || h.key === 'castle') && h.distTo(b.cx, b.cz) < 30);
    if (near) this.notify(this.localTeam, 'A gold vein runs thin', 'warn');
    b.damage(b.hp + 1, null);
  }

  fellTree(tile: number) {
    if (!this.map.trees[tile]) return;
    this.map.trees[tile] = 0;
    this.map.version++;
    this.forest.fell(tile);
  }

  polymorph(u: Unit) {
    if (u.dead || u.domain !== 'land' || u.key === 'critter') return;
    this.fx.poof(u.pos);
    const sheep = this.spawnUnit('critter', NEUTRAL, 'crown', u.pos.x, u.pos.z, u.heading);
    sheep.command({ type: 'idle' });
    u.hp = 0;
    u.dead = true;
    this.onDeath(u, null);
    u.dispose();
  }

  alertAttack(e: Entity) {
    this.alerts.push({ x: e.pos.x, z: e.pos.z, t: this.time });
    if (this.time - this.lastAlert < 12) return;
    const d = Math.hypot(e.pos.x - this.rig.focus.x, e.pos.z - this.rig.focus.z);
    if (d < this.rig.currentZoom * 0.45) return;
    this.lastAlert = this.time;
    this.sound.play('horn');
    this.notify(this.localTeam, e instanceof Building ? 'Our town is under attack' : 'Our soldiers are under attack', 'bad');
    this.speak('attacked', true);
  }

  warnFood(team: Team) {
    if (team !== this.localTeam || this.time - this.lastFood < 15) return;
    this.lastFood = this.time;
    const f = this.players[team].faction;
    this.notify(team, `Not enough supply: ${f === 'wild' ? 'plant' : 'build'} more ${BUILDING_NAMES[f].farm}s or claim a village`, 'warn');
    this.speak('lowFood', true);
  }

  notify(team: Team, text: string, kind: 'good' | 'bad' | 'warn' | 'info') {
    if (team === this.localTeam && !this.opts.spectate) this.hud?.message(text, kind);
  }

  /** Speak a faction voice line (recorded clips, or wordless faction calls). */
  speak(kind: 'select' | 'ack' | 'ready' | 'workDone' | 'attacked' | 'lowFood' | 'built', force = false, faction?: Faction) {
    if (!this.voice || this.sound.muted) return;
    const now = performance.now();
    if (!force && now - this.lastVoice < 900) return;
    this.lastVoice = now;
    const f = faction ?? this.players[this.localTeam].faction;
    // recorded clips, or the faction's wordless calls where it has none; never speech synthesis
    this.sound.voice(f, kind);
  }

  say(u: Unit, kind: 'select' | 'ack' | 'workDone') {
    if (u.team !== this.localTeam || u.key === 'critter') {
      if (u.key === 'critter' && kind === 'select') this.sound.play('baa', u.pos);
      return;
    }
    this.speak(kind, kind === 'workDone', u.faction);
  }

  deselect(e: Entity) {
    if (!this.selection.includes(e)) return;
    e.setSelected(false);
    this.selection = this.selection.filter((s) => s !== e);
  }

  // ---------------------------------------------------------------------------
  // Group orders

  /** A flow field to (x,z), reused while the map's walkability is unchanged. */
  flowField(domain: 'land' | 'sea' | 'wood', x: number, z: number): FlowField | null {
    const pf = domain === 'sea' ? this.seaPath : domain === 'wood' ? this.woodPath : this.landPath;
    const open = pf.nearestOpen(toTile(x), toTile(z), 12);
    if (!open) return null;
    const key = `${domain}:${open[0]},${open[1]}`;
    const hit = this.flows.get(key);
    if (hit && hit.version === this.map.version && this.time - hit.made < 60) return hit;
    const f = new FlowField(pf, open[0], open[1], this.map.version, this.time);
    this.flows.delete(key);
    this.flows.set(key, f);
    // keep only the most recent few (each is a full-map float array)
    while (this.flows.size > 24) this.flows.delete(this.flows.keys().next().value!);
    return f;
  }

  issueMove(units: Unit[], x: number, z: number, type: 'move' | 'attackMove' | 'patrol') {
    if (!units.length) return;
    // groups share one flow field per domain instead of one A* search per soldier
    if (type !== 'patrol' && units.length >= 3) {
      const fields: Record<string, FlowField | null> = {};
      for (const u of units) {
        if (u.domain === 'air') continue;
        const d = u.woods ? 'wood' : (u.domain as 'land' | 'sea');
        if (!(d in fields)) fields[d] = this.flowField(d, x, z);
        u.flow = fields[d];
      }
    }
    const cx = units.reduce((s, u) => s + u.pos.x, 0) / units.length;
    const cz = units.reduce((s, u) => s + u.pos.z, 0) / units.length;
    const n = units.length;
    const cols = Math.ceil(Math.sqrt(n));
    const spacing = Math.max(...units.map((u) => u.radius)) * 2 + 0.6;
    const ang = Math.atan2(x - cx, z - cz);
    const s = Math.sin(ang),
      c = Math.cos(ang);
    const slots: { x: number; z: number }[] = [];
    for (let i = 0; i < n; i++) {
      const col = i % cols,
        row = Math.floor(i / cols);
      const lx = (col - (cols - 1) / 2) * spacing,
        lz = -row * spacing;
      slots.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c });
    }
    const rest = [...units];
    for (const slot of slots) {
      let bi = 0,
        bd = 1e9;
      rest.forEach((u, i) => {
        const d = Math.hypot(u.pos.x - slot.x, u.pos.z - slot.z);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      });
      const u = rest.splice(bi, 1)[0];
      const tx = n === 1 ? x : slot.x,
        tz = n === 1 ? z : slot.z;
      if (type === 'patrol') u.command({ type: 'patrol', ax: u.pos.x, az: u.pos.z, bx: tx, bz: tz, leg: 0 });
      else u.command({ type, x: tx, z: tz } as Order);
    }
  }

  // ---------------------------------------------------------------------------

  // ---------------------------------------------------------------------------
  // Commands and lockstep

  private byId = new Map<number, Entity>();
  entityById(id: number): Entity | undefined {
    return this.byId.get(id);
  }

  /**
   * A command from this machine's player (src/core/Commands.ts). Single player applies it now; a lockstep
   * match sends it on, to be applied on both machines at the frame the host gives it. Returns an error
   * to show the player, when one is known at once.
   */
  issue(c: Command): string | null {
    if ('u' in c && !c.u.length) return null;
    if (this.lockstep) {
      this.lockstep.send(c);
      return null;
    }
    return this.apply(this.localTeam, c);
  }

  /** Apply a command for a side: at once in single player, at its frame in a lockstep match. */
  apply(team: Team, c: Command): string | null {
    this.commandLog?.push({ f: this.frameNo, t: team, c });
    return applyCommand(this, team, c);
  }

  /** A side gives up: it is beaten at once, and the end plays out as for any defeat. */
  surrender(team: Team) {
    this.players[team].defeated = true;
    this.players[team].surrendered = true;
  }

  /**
   * FNV-1a over the state that matters, exact to the bit: the frame, the random stream, both treasuries
   * and every entity's place, health and order. Two machines in step agree on it every frame.
   */
  stateHash(): number {
    let h = 0x811c9dc5;
    const f64 = new Float64Array(1);
    const u32 = new Uint32Array(f64.buffer);
    const int = (v: number) => {
      h = Math.imul(h ^ (v | 0), 0x01000193);
    };
    const num = (v: number) => {
      f64[0] = v;
      int(u32[0]);
      int(u32[1]);
    };
    int(this.frameNo);
    int(simRngState());
    for (const p of this.players) {
      num(p.gold);
      num(p.oil);
      int(p.defeated ? 1 : 0);
      int(p.researched.size);
    }
    int(this.entities.length);
    for (const e of this.entities) {
      int(e.id);
      int(e.team);
      int(e.dead ? 1 : 0);
      num(e.hp);
      num(e.pos.x);
      num(e.pos.z);
      if (e instanceof Unit) {
        int(e.order.type.length * 31 + e.order.type.charCodeAt(0));
        num(e.heading);
      } else if (e instanceof Building) {
        int(e.queue.length);
        num(e.queue[0]?.progress ?? 0);
      }
    }
    return h >>> 0;
  }

  /** What each side sees, by tile, in a lockstep match (null otherwise): soldiers only target what their side sees. */
  private vision: Uint8Array[] | null = null;
  /** Until when each side's seer's glass shows it everything. */
  private revealed: number[] = [];

  private updateVision(team: Team) {
    const vis = this.vision![team];
    if (this.time < (this.revealed[team] ?? -1)) {
      vis.fill(1);
      return;
    }
    vis.fill(0);
    for (const e of this.entities) {
      if (e.team !== team || e.dead) continue;
      if (e instanceof Unit && e.hidden) continue;
      const r = e instanceof Building ? e.sight + e.size / 2 : e.sight * this.sightMul + 0.5;
      // the same reach as the drawn fog's "visible" threshold (FogOfWar.visibleTile)
      const reach = r + 0.55;
      const cx = e.pos.x / TILE,
        cz = e.pos.z / TILE;
      const x0 = Math.max(0, Math.floor(cx - reach)),
        x1 = Math.min(N - 1, Math.ceil(cx + reach));
      const z0 = Math.max(0, Math.floor(cz - reach)),
        z1 = Math.min(N - 1, Math.ceil(cz + reach));
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const dx = x + 0.5 - cx,
            dz = z + 0.5 - cz;
          if (dx * dx + dz * dz < reach * reach) vis[z * N + x] = 1;
        }
    }
  }

  private teamSees(team: Team, e: Entity): boolean {
    const vis = this.vision![team];
    const at = (tx: number, tz: number) => tx >= 0 && tz >= 0 && tx < N && tz < N && vis[tz * N + tx] === 1;
    if (e instanceof Building) return at(e.tx + 1, e.tz + 1) || at(e.tx + e.size - 1, e.tz + e.size - 1) || at(toTile(e.cx), toTile(e.cz));
    return at(toTile(e.pos.x), toTile(e.pos.z));
  }

  private visionSources() {
    const out: { x: number; z: number; r: number }[] = [];
    for (const e of this.entities) {
      if (e.team !== this.localTeam || e.dead) continue;
      if (e instanceof Unit && e.hidden) continue;
      // at night units see less; buildings keep their torches lit
      out.push({ x: e.pos.x, z: e.pos.z, r: e instanceof Building ? e.sight + e.size / 2 : e.sight * this.sightMul + 0.5 });
    }
    return out;
  }

  run(onFrame?: (dt: number) => void) {
    const loop = () => {
      requestAnimationFrame(loop);
      const now = performance.now();
      const real = (now - this.lastFrame) / 1000;
      const dt = Math.min(0.05, real);
      this.lastFrame = now;
      // a lockstep match keeps to the real clock in fixed steps (and catches up after a stall)
      if (this.lockstep) this.lockstep.update(Math.min(0.25, real));
      else if (this.state === 'playing') this.tick(dt * this.speed);
      this.frame(dt);
      onFrame?.(dt);
    };
    requestAnimationFrame(loop);
  }

  private perf = { start: 0, frames: 0, done: false };
  /** After a few seconds of play, step down from High if the frame rate is poor. */
  private autoQuality(now: number) {
    const p = this.perf;
    if (p.done || this.state !== 'playing') return;
    if (!p.start) {
      p.start = now + 3000; // let shaders compile first
      return;
    }
    if (now < p.start) return;
    p.frames++;
    if (now - p.start < 5000) return;
    p.done = true;
    const fps = (p.frames / (now - p.start)) * 1000;
    if (fps < 40 && this.renderer.quality === 'high') {
      this.renderer.setQuality('medium');
      this.hud?.message('Graphics set to Medium for smoother play', 'info');
    }
  }

  private frame(dt: number) {
    this.renderer.setNight(1 - this.light);
    this.stormFrame(dt);
    this.fx.update(this.state === 'paused' ? 0 : dt * this.speed);
    this.terrain.update(performance.now() / 1000);
    // crowds and the 1× view get compact selection marks instead of bracket boxes
    const compact = this.renderer.scale <= 1 || this.selection.length > 24;
    if (compact !== this.compactSel) {
      this.compactSel = compact;
      setCompactRings(compact);
      for (const e of this.selection) e.setSelected(true);
    }
    this.rig.update(dt, this.state !== 'paused');
    // land every sprite on a whole art pixel so nothing shimmers
    for (const e of this.entities) {
      const p = e.model.root.position;
      p.set(Math.round(p.x * PPU) / PPU, Math.round(p.y * PPU) / PPU, Math.round(p.z * PPU) / PPU);
    }
    this.renderer.updateShadow(this.rig.focus, this.rig.currentZoom);
    this.sound.listener.x = this.rig.focus.x;
    this.sound.listener.z = this.rig.focus.z;
    this.sound.listener.zoom = this.rig.currentZoom;
    this.sound.update(this, dt);
    this.hud?.update(dt);
    this.renderer.render(dt);
  }

  /** Optional observer for every unit a building finishes training (used by the balance sim). */
  onUnitTrained?: (team: number, key: string) => void;

  /** Free the GPU context and canvas (the balance sim builds many games in one page). */
  dispose() {
    this.renderer.renderer.dispose();
    this.renderer.renderer.forceContextLoss();
    this.renderer.renderer.domElement.remove();
  }

  simulate(seconds: number, step = 1 / 30) {
    for (let t = 0; t < seconds; t += step) {
      this.tick(step);
      this.fx.update(step);
    }
  }

  /** One fixed step of the simulation (lockstep and headless runs). */
  step() {
    this.tick(Game.STEP);
  }

  private tick(dt: number) {
    this.frameNo++;
    this.time += dt;
    this.spatial.rebuild(this.entities.filter((e) => !(e instanceof Unit && e.hidden)));
    for (const p of this.players) p.update();
    for (let i = 0; i < this.entities.length; i++) this.entities[i].update(dt);
    this.combat.update(dt);
    for (const ai of this.ais) ai.update(dt);
    this.economy(dt);
    this.tickDay();
    this.tickStorm(dt);
    this.fogT -= dt;
    if (this.fogT <= 0) {
      this.fogT = 0.12;
      this.fog.update(this.visionSources());
      if (this.vision) for (const t of this.teams()) this.updateVision(t);
    }
    for (const e of this.entities) {
      if (e.team === this.localTeam || e.removed) continue;
      if (e instanceof Unit) {
        if (!e.hidden) e.model.root.visible = this.isVisible(e) || (e.dead && this.fog.isExplored(e.pos.x, e.pos.z) && this.isVisible(e));
      } else e.model.root.visible = this.fog.isExplored((e as Building).cx, (e as Building).cz);
    }
    if (this.entities.some((e) => e.removed)) {
      for (const e of this.entities) if (e.removed) this.byId.delete(e.id);
      this.entities = this.entities.filter((e) => !e.removed);
    }
    this.alerts = this.alerts.filter((a) => this.time - a.t < 4);
    this.checkEnd(dt);
  }

  /** Every player's side, in order. */
  teams(): Team[] {
    return this.players.map((p) => p.team);
  }

  private toldDefeat = false;
  private checkEnd(dt: number) {
    if (this.state !== 'playing') return;
    for (const p of this.players) {
      const alive = p.buildings.some((b) => !b.dead && b.key !== 'oilrig' && b.key !== 'thicket') || p.units.some((u) => !u.dead && u.isWorker);
      if (!alive) p.defeated = true;
    }
    const me = this.players[this.localTeam];
    const standing = this.players.filter((p) => !p.defeated);
    // the match is over when one side (or none) stands
    if (standing.length <= 1) {
      this.endT += dt;
      if (this.endT > 2) {
        const won = !me.defeated;
        this.state = won ? 'won' : 'lost';
        if (this.toldDefeat) return;
        this.sound.play(won ? 'victory' : 'defeat');
        this.hud?.showEnd(won);
      }
    } else if (me.defeated && !this.toldDefeat && !this.opts.spectate) {
      // beaten in a bigger match: the others play on (every machine keeps simulating), and this one may watch
      this.toldDefeat = true;
      this.sound.play('defeat');
      this.fog.revealAll = true;
      this.hud?.showEnd(false, true);
    }
  }

  unitLabel(u: Unit) {
    return unitName(u.faction, u.key, u.team === NEUTRAL ? undefined : this.players[u.team].researched);
  }

  setPaused(p: boolean) {
    // a networked match pauses only for a missing player (src/net/session.ts)
    if (this.state === 'won' || this.state === 'lost' || this.lockstep) return;
    this.state = p ? 'paused' : 'playing';
  }

  revealMap(on: boolean) {
    this.fog.revealAll = on;
  }
}


export type { SoundName };
