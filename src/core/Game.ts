import { boarSlain, raiseWallows } from './Wallows';
import { flocksTick, raiseFlocks } from './Flocks';
import { raiseWrecks, wrecksTick } from './Wrecks';
import { doorsTick, raiseDoors } from './Doors';
import { denFalls, denPack } from './Dens';
import { raisePosts } from './Hirelings';
import { marketsTick } from './Market';
import { musterTick, raiseMusters } from './Muster';
import { altarsTick, raiseAltars } from './Altars';
import { Vec3 } from './vec';
import type * as THREE from 'three';
import { TEMPO } from './tempo';
import { Sites } from './Sites';
import { DAY, Weather, type Phase } from './Weather';
import { resetEntityIds } from '../entities/Entity';
import type { GameRenderer, PixelCamera } from '../render/Renderer';
import type { GameView } from '../render/GameView';
import { GameMap, N, TILE, tc, toTile, Ground, TERRAIN_SEED } from '../world/GameMap';
import type { MapId } from '../world/maps';
import type { PixelTerrain } from '../world/PixelTerrain';
import { FogOfWar } from '../world/FogOfWar';
import { Pathfinder } from '../world/Pathfinder';
import { FlowField, type Domain } from '../world/FlowField';
import { Spatial } from './Spatial';
import { Combat } from './Combat';
import { Companies } from './Companies';
import { Items } from './items';
import type { Effects } from '../fx/Effects';
import type { Herald } from '../ui/Herald';
import type { Sound, SoundName } from '../audio/Sound';
import type { CameraRig } from './CameraRig';
import { Player } from './Player';
import { isSeat, BUILDINGS, buildingDef, unitDef, RESEARCH_NAMES, unitName, type BuildingKey, type Faction, type Make, type ResearchKey, type Team, type UnitKey, NEUTRAL, MAX_SIDES, tableOf, type Side, RUINS, TECH, PURSES, START, type Purse } from './defs';
import type { Entity } from '../entities/Entity';
import { Unit, type Order } from '../entities/Unit';
import { Building } from '../entities/Building';
import { AI } from '../ai/AI';
import { makeBot, type Bot, type BotKind } from './StyleBot';
import { seedSim, simRngState, srand, srange } from './rng';
import { applyCommand, type Command } from './Commands';
import { shademeld } from './Wild';
import { Elms } from './Elms';
import { drawGold, veinGolds } from './Veins';
import { rocksDown } from './Rockfall';
import { MARK2, canPower, colossusAllowed, leyPay, powerChanged, powered, refine, shatter, wakeAshlar } from './Well';
import { relicHash, relicIncome, relicsTick, seedRelics } from './Relics';
import { wonderAllowed, wonderHash, wonderStood, wonderWinner } from './Wonder';
import { Flow } from './Flow';
import { Swarm } from './Swarm';
import { Rime } from './Rime';
import { Gnash, drudgeRefuses } from './Gnash';
import { Carry, CARRY, seatStart, startCarry } from './Carry';
import { ageReached, gloom, trainedCount } from './Lionguard';
import { NIGHT_SPOTTED, bloodBack, fallen } from './Tuskborn';
import { Timeline } from './Timeline';
import { Chronicle } from './Chronicle';
import { Outbox, type Presenter } from './outbox';
import { datan2, dcos, dhypot, dsin } from './dmath';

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
  /**
   * Where the expansions lie (veins, villages, ley stones, lairs): a seed of its own, the match `seed` when absent,
   * so every match draws a fresh layout. 0 is the classic hand-placed map. See world/mapgen.ts.
   */
  layout?: number;
  /** Which map (src/world/maps.ts); absent, or one that can't hold the sides, the first map that can. */
  map?: MapId;
  /** Map features switched off, by id (`MapInfo.features`): the balance tools' A/B of a feature. */
  featuresOff?: string[];
  /**
   * A duel's two seats take each other's halls: the balance tools' seat check. The map is a half turn of itself, so
   * a seat's edge that follows its hall is a rule tied to a compass direction (`tools/balance.mjs --swap`).
   */
  swapHalls?: boolean;
  /**
   * Alliances: an alliance id per side, in side order ([0, 0, 1, 1] is two against two). Allies never fight,
   * share sight, take villages together and win together. Absent, every side stands alone.
   */
  alliances?: number[];
  /**
   * AI seats: a difficulty for each side the computer plays (null or absent for a person), in side order. The AI
   * is deterministic, so in a lockstep match every machine runs the same AIs. Absent, single player is one AI on
   * side 1 (and side 0 too when spectating), as it always was.
   */
  ai?: (GameOptions['difficulty'] | null)[];
  /** The opening purse (`PURSES`): Default when absent. */
  purse?: Purse;
  /** Game seconds per real second to start at, `TEMPO` when absent (the scenario watch route fast-forwards; a view choice, the sim steps the same). */
  speed?: number;
  /** Scripted players (src/core/StyleBot.ts), a kind per side or null, for the AI's scenario sims: they play through commands. */
  bots?: (BotKind | null)[];
  /**
   * Nobody watches (the balance sim, the determinism check): no view is built (no model, scene, camera or
   * rig), and the outbox records no effect, sound or terrain paint. It must never change the sim: the
   * `stateHash()` sequence matches a drawn game's step for step.
   */
  headless?: boolean;
  /**
   * A replay (src/replay/): the drawn fog follows whichever side the viewer picks, while the sim keeps
   * the recorded player's own `sight`, as the original game did.
   */
  replay?: boolean;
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
  /** A side pinged the map (a `ping` command): presentation only, never read back by the sim. */
  ping?(team: Team, x: number, z: number): void;
  /** This side's work finished at (x, z): the alert log and a minimap ping (the herald calls it). */
  alert?(x: number, z: number, text: string): void;
}

export class Game {
  /** Fixed sim step: every game steps by it, so a game is a function of its seed and its command log (replays, saves). */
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
  /** Game seconds per real second (src/core/tempo.ts): how many fixed steps a real second runs, and how fast effects play. */
  speed = TEMPO;
  readonly opts: GameOptions;
  /**
   * Builds the view of a game that isn't headless: render/GameView.ts sets it (`dressGames`, from main.ts),
   * so the sim never imports what draws it.
   */
  static dress: ((g: Game, host: HTMLElement) => GameView) | null = null;
  /** The game as drawn; null when headless. */
  readonly view: GameView | null;
  // the view's parts, for the UI and tools: a headless game has none, and no rule asks for them
  get renderer(): GameRenderer {
    return this.view!.renderer;
  }
  get camera(): PixelCamera {
    return this.view!.camera;
  }
  get scene(): THREE.Scene {
    return this.view!.scene;
  }
  get rig(): CameraRig {
    return this.view!.rig;
  }
  readonly map: GameMap;
  readonly terrain: Presenter<PixelTerrain>;
  readonly forest: Presenter<PixelTerrain>;
  readonly decor: Presenter<PixelTerrain>;
  /** The fog as drawn and as the view asks it (`isVisible`). */
  readonly fog: FogOfWar;
  /**
   * The local side's sight as the sim reads it (single-player targeting, the seer's glass). The same
   * object as `fog`, except in a replay, where the viewer moves the drawn fog between sides.
   */
  readonly sight: FogOfWar;
  /** Whose sight the drawn fog shows: the local side, except when a replay's viewer picks another. */
  viewTeam: Team;
  /** A replay viewer showing everything, veiled units included. */
  private viewAll = false;
  /** Sim time owed to single-player play: it steps by the fixed `STEP`, as many as the frame has earned. */
  private owed = 0;
  readonly landPath: Pathfinder;
  /** Forest walkers' paths: woods are open to them, at half again the cost of open ground. */
  readonly woodPath: Pathfinder;
  private heavy: Pathfinder | null = null;
  /** Land without bridges, for the Colossus (made the first time one walks). */
  get heavyPath() {
    // (and through walls: it breaks them as it comes)
    return (this.heavy ??= new Pathfinder(this.map, (x, z) => {
      const m = this.map,
        i = z * N + x;
      return m.ground[i] !== Ground.Bridge && (m.landFree(x, z) || (m.walls[i] > 0 && m.occupied[i] === m.walls[i] && m.trees[i] === 0));
    }));
  }
  /** Recent flow fields by domain and goal tile, shared by every unit of a group order. */
  private flows = new Map<string, FlowField>();
  private econT = 0;
  /** Villages, tribute, treasure, lairs' relics, bridges and razed sites coming back: see Sites.ts. */
  readonly sites = new Sites(this);
  /** The Rimebound's rime, chill and whiteouts (Rime.ts); idle when no side plays them. */
  readonly rime: Rime;
  /** The Brotherhood of the Gnash's Bitterium, power, sidebar and Prophet (Gnash.ts); idle when no side plays them. */
  readonly gnash: Gnash;
  readonly carry: Carry;
  readonly swarm: Swarm;
  readonly flow: Flow;
  /** Gold each tribute wagon carries. */
  readonly spatial = new Spatial();
  readonly combat: Combat;
  /** The Free Companies' bounty, shares and camps (Companies.ts). */
  readonly companies: Companies;
  /** The Night Elms' Moonwells, Whisps at the trees and Starfell (Elms.ts). */
  readonly elms: Elms;
  /** The match over time, for the end screen's graphs. */
  readonly timeline = new Timeline(this);
  /** The match's turning points, for the end screen. */
  readonly chronicle = new Chronicle(this);
  /** Items on champions, and on the ground where one fell (items.ts). */
  readonly items: Items;
  /** Effects, sound and terrain painting as the rules call them: recorded for the view to replay (outbox.ts). */
  readonly outbox: Outbox;
  readonly fx: Presenter<Effects>;
  readonly sound: Presenter<Sound>;
  /** Notices worded in the view (ui/Herald.ts), from the people's lines. */
  readonly herald: Presenter<Herald>;
  /**
   * Aborted when the game is disposed. Everything that hangs off a game (its HUD, input, war table,
   * renderer, tips) passes this signal to its window listeners, so a disposed game leaves nothing
   * listening behind it.
   */
  readonly life = new AbortController();
  private raf = 0;
  readonly players: Player[];
  readonly ais: AI[] = [];
  /** Scripted players (GameOptions.bots), stepped beside the AIs. */
  readonly bots: Bot[] = [];
  readonly localTeam: Team;
  entities: Entity[] = [];
  selection: Entity[] = [];
  groups = new Map<number, Entity[]>();
  alerts: { x: number; z: number; t: number }[] = [];
  hud: HudLike | null = null;
  voice = true;
  private fogT = 0;
  /** The early-rush notice has been given (presentation only). */
  private rushSaid = false;
  private lastFood = -100;
  private lastVoice = 0;
  private lastFrame = performance.now(); // determinism: view (the frame clock)
  private endT = 0;

  constructor(container: HTMLElement, opts: GameOptions) {
    this.opts = opts;
    this.localTeam = opts.localTeam ?? 0;
    this.viewTeam = this.localTeam;
    // the whole sim is a function of this seed and the players' commands
    this.seed = opts.seed ?? (Math.random() * 4294967296) >>> 0;
    this.speed = opts.speed ?? TEMPO;
    resetEntityIds();
    seedSim(this.seed);
    this.weather = new Weather(this);
    const sides = opts.sides ?? [opts.faction, opts.enemyFaction];
    this.map = new GameMap(TERRAIN_SEED, sides.length, opts.layout ?? this.seed, opts.map, opts.featuresOff);
    if (opts.swapHalls && sides.length === 2) this.map.starts.reverse();
    this.fog = new FogOfWar(this.map.sightLevel);
    this.sight = opts.replay ? new FogOfWar(this.map.sightLevel) : this.fog;
    if (!opts.headless && !Game.dress) throw new Error('a drawn game needs its view: call dressGames() (render/GameView.ts) first');
    this.outbox = new Outbox(!opts.headless);
    this.view = opts.headless ? null : Game.dress!(this, container);
    this.terrain = this.outbox.presenter(2);
    this.forest = this.terrain;
    this.decor = this.terrain;
    this.fx = this.outbox.presenter(0);
    this.sound = this.outbox.presenter(1);
    this.herald = this.outbox.presenter(3);
    this.landPath = new Pathfinder(this.map, (x, z) => this.map.landFree(x, z));
    this.woodPath = new Pathfinder(this.map, (x, z) => this.map.woodFree(x, z), (i) => (this.map.trees[i] ? 1.5 : 1));
    this.combat = new Combat(this);
    this.companies = new Companies(this);
    this.elms = new Elms(this);
    this.items = new Items(this);
    this.players = sides.map((f, i) => new Player(i as Team, f, this));
    const purse = PURSES[opts.purse ?? 'default']?.x ?? 1;
    for (const p of this.players) {
      p.gold = START.gold * purse;
      p.oil = START.oil * purse;
    }
    this.rime = new Rime(this);
    this.gnash = new Gnash(this);
    this.carry = new Carry(this);
    this.swarm = new Swarm(this);
    this.flow = new Flow(this);
    this.alliance = sides.map((_, i) => opts.alliances?.[i] ?? i);
    if (opts.online) this.vision = this.players.map(() => new Uint8Array(N * N));
    this.setup();
    const diff = opts.difficulty;
    const bonus = (d: GameOptions['difficulty']) => (d === 'easy' ? 0.8 : d === 'hard' ? 1.35 : 1);
    if (opts.ai) {
      // seats the computer plays, created in side order so every machine builds the same ones
      opts.ai.forEach((d, i) => {
        if (!d || !this.players[i]) return;
        this.players[i].harvestBonus = bonus(d);
        this.ais.push(new AI(this, this.players[i], d));
      });
    } else if (!opts.online) {
      this.players[1].harvestBonus = diff === 'easy' ? 0.8 : diff === 'hard' ? 1.35 : 1;
      this.ais.push(new AI(this, this.players[1], diff));
    }
    if (opts.spectate && !opts.online && !opts.ai) {
      const d0 = opts.difficulty0 ?? diff;
      this.players[0].harvestBonus = d0 === 'easy' ? 0.8 : d0 === 'hard' ? 1.35 : 1;
      this.ais.push(new AI(this, this.players[0], d0));
      this.fog.revealAll = true;
      this.sight.revealAll = true;
    }
    // someone watching an online match sees all of it (the sim's own sight is per side, so this is view only)
    if (opts.spectate && opts.online) this.fog.revealAll = true;
    opts.bots?.forEach((k, i) => k && this.players[i] && this.bots.push(makeBot(k, i as Team, this.seed)));
    for (const p of this.players) p.ai = this.ais.some((a) => a.player === p);
    this.fog.update(this.visionSources(this.viewTeam));
    if (this.sight !== this.fog) this.sight.update(this.visionSources(this.localTeam));
  }

  private setup() {
    const m = this.map;
    const golds = veinGolds(m);
    m.mines.forEach((mine, i) => (this.spawnBuilding('goldmine', NEUTRAL, 'neutral', mine.tx, mine.tz, true).gold = golds[i]));
    for (const v of m.villages) this.spawnBuilding('village', NEUTRAL, 'neutral', v.tx, v.tz, true);
    for (const r of m.ruins) this.spawnBuilding((m.tech ? TECH : RUINS)[r.kind], NEUTRAL, 'neutral', r.tx, r.tz, true);
    for (const l of m.leys) this.spawnBuilding('leystone', NEUTRAL, 'neutral', l.tx, l.tz, true);
    // the Winterfold's Watching Stones and Rockfalls (Stones.ts, Rockfall.ts)
    for (const s of m.stones) this.spawnBuilding('watchstone', NEUTRAL, 'neutral', s.tx, s.tz, true);
    for (const r of m.rocks) this.spawnBuilding('rocks', NEUTRAL, 'neutral', r.tx, r.tz, true);
    for (const s of m.shrines) this.spawnBuilding('shrine', NEUTRAL, 'neutral', s.tx, s.tz, true);
    for (const s of m.springs) this.spawnBuilding('spring', NEUTRAL, 'neutral', s.tx, s.tz, true);
    for (const s of m.pools) this.spawnBuilding('pool', NEUTRAL, 'neutral', s.tx, s.tz, true);
    for (const s of m.derricks) this.spawnBuilding('derrick', NEUTRAL, 'neutral', s.tx, s.tz, true);
    raiseWallows(this);
    raiseFlocks(this);
    raiseWrecks(this);
    raiseDoors(this);
    raisePosts(this);
    raiseMusters(this);
    raiseAltars(this);
    for (const f of this.map.bitterium) this.gnash.wild(f.tx, f.tz, f.gold);
    // packs guard what is worth taking far from either start: contested villages, distant ley stones,
    // rich far veins. Each stands turned with its site's bearing from the middle, so every turned copy of a site
    // (a duel's half-turn, the Ring's and the Hearthmouth's) has its guards alike: at fixed angles, each seat met
    // its packs from a different side
    const far = (tx: number, tz: number) => Math.min(...m.starts.map((s) => dhypot(s.tx + 2 - tx, s.tz + 2 - tz)));
    const guard = (k: 'troll' | 'warg', cx: number, cz: number, dx: number, dz: number) => {
      const mid = (N * TILE) / 2,
        b = datan2(cz - mid, cx - mid) - Math.PI / 2,
        c = dcos(b),
        s = dsin(b);
      this.spawnUnit(k, NEUTRAL, 'neutral', cx + dx * c - dz * s, cz + dx * s + dz * c);
    };
    const pack = (cx: number, cz: number, kinds: ('troll' | 'warg')[]) =>
      kinds.forEach((k, i) => {
        const a = (i / kinds.length) * Math.PI * 2 + 0.4;
        guard(k, cx, cz, dcos(a) * 4, dsin(a) * 4);
      });
    for (const v of m.villages) {
      const d = far(v.tx + 1.5, v.tz + 1.5);
      if (d > 70) pack(tc(v.tx) + 2, tc(v.tz) + 2, d > 110 ? ['troll', 'warg', 'warg'] : ['warg', 'warg']);
    }
    for (const l of m.leys) if (far(l.tx + 1, l.tz + 1) > 60) pack(tc(l.tx) + 1, tc(l.tz) + 1, ['warg', 'warg']);
    for (const mine of m.mines) if (mine.gold >= 50000 && far(mine.tx + 1.5, mine.tz + 1.5) > 50) pack(tc(mine.tx) + 2, tc(mine.tz) + 2, ['troll', 'warg', 'warg']);
    // each bridge carries a marker that can be burnt (and a burnt one rebuilt)
    for (const c of m.crossings) if (c.kind === 'bridge') this.spawnBuilding('bridge', NEUTRAL, 'neutral', Math.floor(c.x), Math.floor(c.z), true);
    // monster lairs, each with its pack
    for (const l of m.lairs) {
      const lair = this.spawnBuilding('lair', NEUTRAL, 'neutral', l.tx, l.tz, true);
      const pack = denPack(l) ?? (['troll', 'troll', 'warg', 'warg', 'warg'] as const);
      pack.forEach((k, i) => {
        const a = (i / pack.length) * Math.PI * 2;
        guard(k, lair.cx, lair.cz, dcos(a) * 5, dsin(a) * 5 + 2);
      });
    }
    this.players.forEach((p, i) => {
      const s = m.starts[i];
      const at = seatStart(this, p.faction, p.team, s.tx, s.tz);
      const hall = this.spawnBuilding('hall', p.team, p.faction, at.tx, at.tz, true);
      const ws: Unit[] = [];
      // (the Company of Zeroes start with a squad of Pikeneers)
      for (let k = 0; k < (unitDef(p.faction, 'worker').squad ?? 4); k++) {
        const spot = this.freeTileNear(hall, 'land', new Vec3(N, 0, N));
        if (spot) ws.push(this.spawnUnit('worker', p.team, p.faction, spot.x + srange(-0.3, 0.3), spot.z + srange(-0.3, 0.3)));
      }
      // a running start (Red Alert pace): works already raised on the home vein, two workers heading in
      const vein = this.entities
        .filter((e): e is Building => e instanceof Building && e.key === 'goldmine' && !e.dead)
        .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0];
      const home = vein && vein.distTo(hall.cx, hall.cz) < 40 ? vein : null;
      // (they stake the home vein instead: Company.ts)
      if (p.faction === 'coin') this.companies.company.setup(p, ws, home);
      // (a carrying people's miners dig the vein itself and walk the gold home: Carry.ts)
      else if (home && CARRY[p.faction]) startCarry(this, p, hall, ws, home);
      else if (home) {
        const works = this.startConstruction('mineworks', p.team, home.tx, home.tz);
        works.progress = 1;
        works.finish();
        works.hp = works.maxHp;
        if (p.faction === 'horn') this.gnash.start(hall, works);
        else for (const w of ws.slice(0, 2)) w.command({ type: 'staff', target: works });
      }
      if (p.faction === 'well') wakeAshlar(this, hall);
    });
    // critters
    let placed = 0;
    for (let i = 0; i < 200 && placed < 14; i++) {
      const tx = 5 + Math.floor(srand() * (N - 10)),
        tz = 5 + Math.floor(srand() * (N - 10));
      if (!m.landFree(tx, tz)) continue;
      if (m.starts.some((s) => dhypot(s.tx - tx, s.tz - tz) < 12)) continue;
      this.spawnUnit('critter', NEUTRAL, 'neutral', tc(tx), tc(tz), srand() * 6);
      placed++;
    }
    // relics for an Empire's Monks to fetch (Relics.ts)
    seedRelics(this);
  }

  // ---------------------------------------------------------------------------
  // Spawning

  spawnUnit(key: UnitKey, team: Side, faction: Make, x: number, z: number, heading = 0): Unit {
    const u = new Unit(this, key, team, faction, x, z, heading);
    this.entities.push(u);
    this.byId.set(u.id, u);
    if (team !== NEUTRAL) this.players[team].units.push(u);
    if (key === 'worker' && faction === 'crown' && team !== NEUTRAL) gloom(this, team, u);
    return u;
  }

  /** A unit given rather than trained (a find, a hire): one pick of the side's own, so the Company's comes as its full squad and the Rimeswarm's Rimelings as their pair. */
  gift(key: UnitKey, team: Team, x: number, z: number): Unit[] {
    const u = this.spawnUnit(key, team, this.players[team].faction, x, z);
    const sq = this.companies.company.muster(u, null);
    if (sq) return sq.men;
    const out = [u];
    for (let i = 1; i < (u.def.hatch ?? 1); i++) {
      const s = this.landNear(x, z, 2) ?? { x, z };
      out.push(this.spawnUnit(key, team, u.faction, s.x, s.z));
    }
    return out;
  }

  spawnBuilding(key: BuildingKey, team: Side, faction: Make, tx: number, tz: number, built: boolean): Building {
    const b = new Building(this, key, team, faction, tx, tz, built);
    this.decor.clear(tx, tz, b.size);
    if (b.def.placement === 'land' && key !== 'thicket') this.terrain.paintDirt(tx, tz, b.size, faction === 'wild');
    this.entities.push(b);
    this.byId.set(b.id, b);
    if (team !== NEUTRAL) this.players[team].buildings.push(b);
    if (faction === 'rime' && team !== NEUTRAL) this.rime.add(b);
    this.sites.add(b);
    if (key === 'wall') this.refreshWalls(tx, tz);
    powerChanged(this, b);
    return b;
  }

  // ---------------------------------------------------------------------------
  // Flow economy: taxes and works pay every second; villages change hands by presence and send tribute.

  /** The sky (day and night, ley storms): see Weather.ts. These read through for the many callers. */
  readonly weather: Weather;
  static readonly DAY = DAY;
  get light() {
    return this.weather.light;
  }
  get storm() {
    return this.weather.storm;
  }
  get phase(): Phase {
    return this.weather.phase;
  }
  get sightMul() {
    return this.weather.sightMul;
  }
  manaCost(base: number) {
    return this.weather.manaCost(base);
  }

  private economy(dt: number) {
    this.sites.respawn();
    this.econT += dt;
    if (this.econT < 1) return;
    const step = this.econT;
    this.econT = 0;
    for (const p of this.players) {
      let g = 0,
        a = 0,
        tax = 0;
      // a raging ley storm floods the wells (and the Wellwrought draw more from them)
      const ley = leyPay(this, p.faction);
      for (const b of p.buildings) {
        if (b.dead || !b.built) continue;
        // a ley well under the Rimebound's rime is iced
        if (b.key === 'leywell' && this.rime.iced(b)) continue;
        // the side's seat of power levies a small tax: once, from its best seat (with veins running dry, a tax per
        // seat made halls a gold farm for a people whose supply comes from halls)
        tax = Math.max(tax, b.def.tax ?? 0);
        const y = b.def.yields;
        let bg = 0;
        if (y) {
          bg += y.gold ?? 0;
          a += (y.oil ?? 0) * ley;
        }
        // each worker staffing a works (or well) adds to its yield
        const cy = b.def.crewYield;
        if (cy && b.inside) {
          const n = Math.min(b.inside, b.def.crew ?? 0);
          bg += (cy.gold ?? 0) * n;
          a += (cy.oil ?? 0) * n * ley;
        }
        if (b.mark2) bg *= MARK2.yield;
        // what a works pays comes out of its vein, until the vein is spent
        g += drawGold(this, b, bg, step);
      }
      g += tax;
      // the Company of Zeroes are paid by their stakes that link home (Company.ts); staked ley floods in a storm too
      const st = this.companies.company.income(p.team, step);
      g += st.gold;
      a += st.oil * ley;
      // the Rimebound draw a trickle of aether from the sky thinning over their rime
      a += this.rime.trickle(p.team);
      // an Empire's housed relics
      g += relicIncome(this, p.team);
      // and the Night Elms' Whisps draw it from the trees they rest in
      a += this.elms.whispAether(p.team);
      g *= p.harvestBonus;
      a *= p.harvestBonus;
      p.gold += g * step;
      p.oil += a * step;
      p.stats.gold += g * step;
      p.stats.oil += a * step;
      p.income = { gold: g + this.gnash.haul(p.team) + this.carry.income(p.team), oil: a };
    }
    refine(this, step);
    this.carry.tick(step);
    this.sites.tick(step);
    relicsTick(this);
    flocksTick(this);
    wrecksTick(this, step);
    doorsTick(this);
    marketsTick(this, step);
    musterTick(this, step);
    altarsTick(this, step);
  }

  /** Is a site of this kind (a relic, a vein) waiting to appear where something fell? */
  sitePending(key: BuildingKey) {
    return this.sites.pendingSites.some((s) => s.key === key);
  }

  /** The neutral site a mine works or ley well is raised on, if one stands at (tx,tz). */
  siteFor(key: BuildingKey, tx: number, tz: number): Building | null {
    const want = key === 'mineworks' ? 'goldmine' : key === 'leywell' ? 'leystone' : null;
    if (!want) return null;
    // a spent vein takes no works
    return this.entities.find((e): e is Building => e instanceof Building && e.key === want && !e.dead && e.tx === tx && e.tz === tz && (want !== 'goldmine' || e.gold > 0)) ?? null;
  }

  startConstruction(key: BuildingKey, team: Team, tx: number, tz: number): Building {
    let gold = 0;
    if (key === 'mineworks' || key === 'leywell') {
      // the works stands on the vein (or the well on its stones); they come back if it is razed
      const site = this.siteFor(key, tx, tz);
      if (site) {
        gold = site.gold;
        site.setOccupancy(-1);
        site.dead = true;
        site.dispose();
      }
    }
    const b = this.spawnBuilding(key, team, this.players[team].faction, tx, tz, false);
    if (key === 'mineworks') b.gold = gold; // the vein's gold now sits on its works
    this.players[team].stats.buildingsBuilt++;
    if (team === this.localTeam) this.sound.play('place', b.pos);
    return b;
  }

  spawnTrained(b: Building, key: UnitKey, twin = true) {
    const p = this.players[b.team as Team];
    const spot = this.freeTileNear(b, unitDef(p.faction, key).domain, b.rally ?? new Vec3(N, 0, N));
    if (!spot) return;
    const u = this.spawnUnit(key, p.team, p.faction, spot.x, spot.z, datan2(spot.x - b.cx, spot.z - b.cz));
    p.stats.unitsTrained++;
    this.companies.trained(u, b);
    this.swarm.hatched(u, b);
    this.gnash.trained(u);
    trainedCount(this, p.team, key);
    this.onUnitTrained?.(p.team, key);
    if (b.rally) {
      const r = b.rally;
      const target = this.entityAt(r.x, r.z);
      if (target instanceof Building && target.key === 'goldmine' && this.carry.rule(u)) u.command({ type: 'mine', target });
      else if (u.isWorker && target instanceof Building && (target.key === 'goldmine' || target.key === 'leystone') && !drudgeRefuses(u, target.key === 'goldmine' ? 'mineworks' : 'leywell'))
        u.command({ type: 'build', key: target.key === 'goldmine' ? 'mineworks' : 'leywell', tx: target.tx, tz: target.tz });
      else u.command({ type: 'move', x: r.x + srange(-1, 1), z: r.z + srange(-1, 1) });
    }
    if (p.team === this.localTeam) {
      this.notify(p.team, `${u.name} ready`, 'good');
      this.sound.play('ready');
      this.speak('ready');
    }
    for (const ai of this.ais) if (ai.player === p) ai.onTrained(u);
    // Rimelings hatch two to a larva
    if (twin) for (let i = 1; i < (unitDef(p.faction, key).hatch ?? 1); i++) this.spawnTrained(b, key, false);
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

  /**
   * Can `team` see this (possibly concealed) unit or veiled building? Each side by its own eyes, never this machine's
   * view. Uncached on purpose: render, audio and UI ask about the local side at moments the sim doesn't, so a shared
   * memo would hand the two machines of a lockstep match different answers mid-tick (docs/MULTIPLAYER.md).
   */
  detected(t: Entity, team: number): boolean {
    if (this.allied(t.team, team) || !this.veiled(t)) return true;
    // a hiding unit is found by a foe who all but treads on it (under the trees or in the Night Elms' Shademeld) or
    // comes close (in the dark); a burrowed one or a veiled building only by a detector
    const u = t instanceof Unit && !t.burrowed ? t : null;
    const near = u ? (u.inWoods || shademeld(u) ? 1.6 : NIGHT_SPOTTED) * TILE : 0;
    for (const e of this.spatial.query(t.pos.x, t.pos.z, 26)) {
      if (!this.allied(e.team, team) || e.dead) continue;
      const det = e instanceof Unit ? (!!e.def.detector || e.seer) && !e.hidden : e instanceof Building && this.watching(e);
      const d = e.distTo(t.pos.x, t.pos.z);
      if (det && d <= e.sight * TILE) return true;
      if (u && e instanceof Unit && !e.hidden && e.domain === 'land' && d <= near) return true;
    }
    return false;
  }
  /** A detector building on watch: finished, rooted (not packing up or crawling) and with its side's power on. */
  private watching(b: Building) {
    return !!b.def.detector && b.built && b.packAt < 0 && powered(b) && !(b.faction === 'horn' && this.gnash.short(b.team as Team));
  }
  /** Hidden from enemy eyes: a forest walker under the trees, a Tuskborn in the dark (Unit.concealed), a Rime Tumour. */
  private veiled(e: Entity) {
    return e instanceof Unit ? e.concealed : e instanceof Building && !!e.def.veiled;
  }

  // ---------------------------------------------------------------------------
  // Placement & tiles

  canPlace(team: Team, key: BuildingKey, tx: number, tz: number, builder?: Unit): boolean {
    const def = buildingDef(this.players[team].faction, key);
    const m = this.map;
    if (def.placement === 'mine' || def.placement === 'ley') return !!this.siteFor(key, tx, tz);
    if (tx < 1 || tz < 1 || tx + def.size > N - 1 || tz + def.size > N - 1) return false;
    const lv = m.level[tz * N + tx];
    for (let z = tz; z < tz + def.size; z++)
      for (let x = tx; x < tx + def.size; x++) {
        // firm ground on one level: not astride a ramp, a ford or a bridge
        if (!m.buildable(x, z) || m.level[z * N + x] !== lv) return false;
      }
    if (key === 'colossus' && !colossusAllowed(this, team)) return false;
    if (key === 'wonder' && !wonderAllowed(this, team)) return false;
    if (!canPower(this, team, key, tx, tz)) return false;
    if (!this.rime.canPlace(team, key, tx, tz, def.size)) return false;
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
  placementTiles(key: BuildingKey, tx: number, tz: number, team: Team = this.localTeam): boolean[] {
    const def = BUILDINGS[key];
    const out: boolean[] = [];
    for (let z = tz; z < tz + def.size; z++)
      for (let x = tx; x < tx + def.size; x++) {
        if (def.placement === 'mine' || def.placement === 'ley') out.push(!!this.siteFor(key, tx, tz));
        else out.push(this.map.buildable(x, z) && this.rime.tileOk(team, key, x, z));
      }
    return out;
  }

  siteAt(tx: number, tz: number, team: Team): Building | null {
    for (const b of this.players[team].buildings) if (!b.dead && !b.built && b.tx === tx && b.tz === tz) return b;
    return null;
  }

  /**
   * Open ground beside `b`, nearest `toward`. A nook the town has closed off is the last choice: a barracks whose
   * side toward its rally opened onto one put every soldier it trained there, for good.
   */
  freeTileNear(b: Building, domain: 'land' | 'air', toward: Vec3): { x: number; z: number } | null {
    const m = this.map;
    let shut: { x: number; z: number } | null = null;
    for (let r = 1; r <= 6; r++) {
      let best: { x: number; z: number } | null = null,
        bd = 1e9,
        nook: { x: number; z: number } | null = null,
        nd = 1e9;
      for (let z = b.tz - r; z < b.tz + b.size + r; z++)
        for (let x = b.tx - r; x < b.tx + b.size + r; x++) {
          if (b.occupiesTile(x, z)) continue;
          if (x > b.tx - r && x < b.tx + b.size + r - 1 && z > b.tz - r && z < b.tz + b.size + r - 1) continue;
          const ok = domain === 'land' ? m.landFree(x, z) : m.inBounds(x, z);
          if (!ok) continue;
          const d = dhypot(tc(x) - toward.x, tc(z) - toward.z) + (this.unitOnTile(x, z) ? 30 : 0);
          if (d >= bd) continue;
          if (domain === 'land' && this.landPath.pocket(x, z, 64)) {
            if (d < nd) {
              nd = d;
              nook = { x: tc(x), z: tc(z) };
            }
          } else {
            bd = d;
            best = { x: tc(x), z: tc(z) };
          }
        }
      if (best) return best;
      shut ??= nook;
    }
    return shut;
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
        const d = dhypot(dx, dz) + (this.unitOnTile(tx + dx, tz + dz) ? 3 : 0) + srand() * 0.5;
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

  /** Whether this machine's view shows `e`. View code only: the sim asks `sight` (see findTarget). */
  isVisible(e: Entity): boolean {
    return this.seenIn(this.fog, this.viewTeam, this.viewAll, e);
  }

  private seenIn(fog: FogOfWar, team: Team, all: boolean, e: Entity): boolean {
    if (this.veiled(e) && !this.allied(e.team, team) && !all && !this.opts.spectate && !this.detected(e, team)) return false;
    // inside a whiteout, seen only by those inside with it
    if (!all && !this.opts.spectate && !fog.revealAll && !this.rime.seenBy(e, team)) return false;
    if (fog.revealAll || this.allied(e.team, team)) return true;
    // a side whose last building has fallen is revealed, so its stragglers can be hunted down
    if (e instanceof Unit && e.team !== NEUTRAL && !this.players[e.team].buildings.some((b) => !b.dead)) return true;
    if (e instanceof Building) return fog.visibleTile(e.tx + 1, e.tz + 1) || fog.visibleTile(e.tx + e.size - 1, e.tz + e.size - 1) || fog.isVisible(e.cx, e.cz);
    return fog.isVisible(e.pos.x, e.pos.z);
  }

  /** A replay's viewer picks whose sight to draw, or everything (`null`). The sim keeps to `sight`. */
  setView(team: Team | null) {
    if (this.sight === this.fog) return;
    this.viewAll = team === null;
    this.viewTeam = team ?? this.localTeam;
    this.fog.revealAll = this.viewAll;
    this.fog.update(this.visionSources(this.viewTeam));
  }

  targetable(e: Entity) {
    if (e.dead || e.removed) return false;
    // villages change hands by presence, never by the sword
    if (e instanceof Building && (e.def.capturable || e.def.pickup || (e.key === 'bridge' && e.broken) || e.key === 'watchstone' || e.key === 'shrine' || e.key === 'spring' || e.key === 'pool' || e.key === 'wallow' || e.key === 'wreck' || e.key === 'door' || e.key === 'post' || e.key === 'altar')) return false;
    if (e instanceof Unit && e.key === 'pedlar') return false;
    if (e instanceof Unit && e.hidden) return false;
    return true;
  }

  canHit(a: Unit | Building, t: Entity): boolean {
    if (!this.targetable(t)) return false;
    if (this.veiled(t) && !this.detected(t, a.team)) return false;
    if (this.rime.veiled(a, t)) return false;
    // a petard is a demolition charge: a Petardier goes for buildings, never a man, who would walk off the fuse
    if (a instanceof Unit && a.def.petard && t instanceof Unit) return false;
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

  findTarget(a: Unit | Building, range: number, hitsAir: boolean, hitsGround: boolean, only?: (e: Entity) => boolean): Entity | null {
    let best: Entity | null = null,
      bs = 1e9;
    // a shooter picks off archers and casters; melee holds the line and fights whoever is fighting it
    const shooter = !(a instanceof Unit) || a.def.range > 1;
    const x = a.pos.x,
      z = a.pos.z;
    for (const e of this.spatial.query(x, z, range + 6)) {
      // neutral things (sheep, sites) are left alone; monsters and their lairs are everyone's foe
      if (this.allied(e.team, a.team) || (e.team === NEUTRAL && !this.isMonster(e)) || !this.targetable(e)) continue;
      const air = e instanceof Unit && e.domain === 'air';
      if ((air ? !hitsAir : !hitsGround) || (only && !only(e))) continue;
      if (this.veiled(e) && !this.detected(e, a.team)) continue;
      if (this.rime.veiled(a, e)) continue;
      const d = e.distTo(x, z);
      if (d > range) continue;
      // people's soldiers only pick fights they can see; in a lockstep match, by their own side's sight
      if (this.vision ? a.team !== NEUTRAL && !this.teamSees(a.team as Team, e) : a.team === this.localTeam && !this.seenIn(this.sight, this.localTeam, false, e)) continue;
      // threats first: whoever is fighting this side, before the nearest body
      let s = d;
      if (e instanceof Building) s += e.def.weapon ? 3 : 10;
      else if (e instanceof Unit) {
        const armed = e.def.basic + e.def.piercing > 0;
        if (e.target && !e.target.dead && this.allied(e.target.team, a.team)) s -= 2 * TILE;
        if (shooter && ((armed && e.def.range > 1) || e.maxMana)) s -= 1.5 * TILE;
        else if (!armed) s += 4;
      }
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

  researching(team: Team, key: ResearchKey) {
    return this.players[team].buildings.some((b) => !b.dead && b.queue.some((q) => q.kind === 'research' && q.key === key));
  }

  // ---------------------------------------------------------------------------
  // Events

  onDeath(e: Entity, killer: Entity | null) {
    this.companies.onDeath(e, killer);
    if (e instanceof Unit) this.items.drop(e);
    // a razed works leaves its vein, a razed well its stones
    // a razed lair gives up its hoard
    if (e instanceof Building && e.key === 'lair' && !denFalls(this, e, killer)) {
      this.sites.pendingSites.push({ key: 'relic', tx: e.tx + 1, tz: e.tz + 1, t: this.time + 1.5 });
      if (killer && killer.team !== NEUTRAL) this.notify(killer.team as Team, 'The lair is broken: claim its relic', 'good');
    }
    if (e instanceof Building && e.key === 'rocks') rocksDown(this, e, killer);
    if (e instanceof Unit && e.key === 'boar') boarSlain(this, killer);
    // (a camp beside a vein leaves no vein behind)
    if (e instanceof Building && (e.key === 'mineworks' || e.key === 'leywell') && e.def.placement !== 'land') {
      const b = e;
      this.sites.pendingSites.push({ key: b.key === 'mineworks' ? 'goldmine' : 'leystone', tx: b.tx, tz: b.tz, t: this.time + 6, gold: b.gold });
    }
    // summoned things (woken trees) and thickets come and go: they are no one's losses or kills
    const fleeting = (e instanceof Unit && !!e.def.lifetime) || (e instanceof Building && e.key === 'thicket');
    if (e.team !== NEUTRAL && !fleeting) {
      const p = this.players[e.team];
      if (e instanceof Building) p.stats.buildingsLost++;
      else p.stats.unitsLost++;
      if (killer && killer.team !== NEUTRAL && killer.team !== e.team) {
        const kp = this.players[killer.team];
        if (e instanceof Building) kp.stats.razed++;
        else kp.stats.kills++;
      }
      this.chronicle.fell(e, killer);
      if (e instanceof Building && e.team === this.localTeam && e.built) this.herald.destroyed(this.localTeam, e.name, e.key === 'farm' ? (e.def.food ?? 0) : 0);
    }
    bloodBack(e, killer);
    fallen(e);
    if (e instanceof Unit && e.key === 'councillor') shatter(this, e);
    this.rime.onDeath(e);
    this.released(e);
  }

  /** It dies where it stands, at no one's hand and leaving nothing to clear (withered, blown up, burst, made a sheep). */
  perish(e: Entity) {
    if (e.dead) return;
    e.hp = 0;
    e.dead = true;
    e.setSelected(false);
    this.onDeath(e, null);
    e.dispose();
  }

  /**
   * It is gone without dying (hymned over, morphed, set up, spent, sent home): no corpse, no kill, no loss counted,
   * but every book that held it lets it go. Anything that removes an entity some other way than a death comes here.
   */
  vanish(e: Entity) {
    if (e.dead) return;
    e.hp = 0;
    e.dead = true;
    e.setSelected(false);
    this.companies.onDeath(e, null);
    if (e instanceof Unit) this.items.drop(e);
    this.released(e);
    e.dispose();
  }

  /** It leaves its side, fallen or seized: the selection, the walls, the grid and each people's books let it go. */
  released(e: Entity) {
    this.deselect(e);
    if (e instanceof Building && e.key === 'wall') this.refreshWalls(e.tx, e.tz);
    if (e instanceof Building) powerChanged(this, e);
    this.rime.released(e);
    this.gnash.onDeath(e);
    for (const ai of this.ais) ai.onDeath(e);
  }

  onBuildingComplete(b: Building) {
    this.joined(b);
    this.chronicle.built(b);
    if (b.key === 'wonder') wonderStood(b);
    // (a lane from each working building to the hall; a house keeps to its own door yard, or a row of them is all lanes)
    if (b.team !== NEUTRAL && b.def.placement === 'land' && b.key !== 'wall' && b.size >= 3) {
      const hall = this.players[b.team as Team].buildings.find((h) => h !== b && !h.dead && isSeat(h.key));
      if (hall && hall.distTo(b.cx, b.cz) < 40) this.terrain.paintPath(b.cx, b.cz + b.size, hall.cx, hall.cz + hall.size);
    }
    // (the works a side starts with is no news)
    if (b.team === this.localTeam && this.frameNo > 0) {
      this.herald.workDone(this.localTeam, tableOf(b.faction), b.name, b.pos);
      this.sound.play('ready', b.pos);
      if (b.key !== 'wall') this.speak('built');
    }
  }

  /** A finished building joins its side, raised or seized: the grid, the Company's books and the Gnash's fields take it up. */
  joined(b: Building) {
    powerChanged(this, b);
    this.companies.company.built(b);
    this.gnash.onBuilt(b);
  }

  onUpgraded(b: Building) {
    ageReached(b.game, b.team as Team, b.key);
    this.chronicle.grown(b);
    if (b.team === this.localTeam) {
      this.herald.upgraded(this.localTeam, b.name, isSeat(b.key), b.pos);
      this.sound.play('ready');
    }
  }

  onResearched(team: Team, key: ResearchKey) {
    if (key === 'feudal') ageReached(this, team, key);
    if (key === 'gloom') gloom(this, team);
    this.gnash.onResearched(team, key);
    if (team === this.localTeam) {
      this.herald.researched(team, key, RESEARCH_NAMES[this.players[team].faction][key]);
      this.sound.play('ready');
    }
  }

  depleteMine(b: Building) {
    if (b.dead) return;
    const near = this.players[this.localTeam].buildings.some((h) => isSeat(h.key) && h.distTo(b.cx, b.cz) < 30);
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
    if (u.dead || u.domain !== 'land' || u.key === 'critter' || u.key === 'pedlar') return;
    this.fx.poof(u.pos);
    const sheep = this.spawnUnit('critter', NEUTRAL, 'neutral', u.pos.x, u.pos.z, u.heading);
    sheep.command({ type: 'idle' });
    this.perish(u);
  }

  alertAttack(e: Entity, from?: Entity | null) {
    if (!this.rushSaid && from && from.team !== NEUTRAL && !this.allied(from.team, this.localTeam) && this.time < 240) {
      this.rushSaid = true;
      this.herald.rush(this.localTeam);
    }
    this.alerts.push({ x: e.pos.x, z: e.pos.z, t: this.time });
    this.herald.attacked(this.localTeam, e.pos, e instanceof Building, this.time, e instanceof Unit ? e.key : undefined);
  }

  warnFood(team: Team) {
    if (team !== this.localTeam || this.time - this.lastFood < 15) return;
    this.lastFood = this.time;
    this.herald.lowSupply(team, this.players[team].faction);
    this.speak('lowFood', true);
  }

  notify(team: Team, text: string, kind: 'good' | 'bad' | 'warn' | 'info') {
    if (team === this.localTeam && !this.opts.spectate) this.hud?.message(text, kind);
  }

  /** A faction call (wordless and procedural; there are no recorded lines). */
  speak(kind: 'select' | 'ack' | 'ready' | 'workDone' | 'attacked' | 'lowFood' | 'built', force = false, faction?: Faction, unit?: UnitKey) {
    if (!this.voice) return;
    const now = performance.now(); // determinism: view (voice throttle)
    if (!force && now - this.lastVoice < 900) return;
    this.lastVoice = now;
    const f = faction ?? this.players[this.localTeam].faction;
    this.sound.voice(f, kind, unit);
  }

  say(u: Unit, kind: 'select' | 'ack' | 'workDone') {
    if (u.team !== this.localTeam || u.key === 'critter') {
      if (u.key === 'critter' && kind === 'select') this.sound.play('baa', u.pos);
      return;
    }
    this.speak(kind, kind === 'workDone', tableOf(u.faction), u.key);
  }

  deselect(e: Entity) {
    if (!this.selection.includes(e)) return;
    e.setSelected(false);
    this.selection = this.selection.filter((s) => s !== e);
  }

  // ---------------------------------------------------------------------------
  // Group orders

  /** The ground each kind of walker crosses. */
  pathfinder(domain: Domain): Pathfinder {
    return domain === 'wood' ? this.woodPath : domain === 'heavy' ? this.heavyPath : this.landPath;
  }

  /**
   * A flow field to (x,z) that covers every tile of `from` (the soldiers' own), reused while the map's walkability is
   * unchanged. `near` (tiles) also takes a current field whose goal lies that close, so orders to a point that drifts
   * (a rally, soldiers sent one by one round a spot) share one search. `build` false: only a field laid already.
   */
  flowField(domain: Domain, x: number, z: number, from: readonly number[], near = 0, build = true): FlowField | null {
    const pf = this.pathfinder(domain);
    const open = pf.nearestOpen(toTile(x), toTile(z), 12);
    if (!open) return null;
    const key = `${domain}:${open[0]},${open[1]}`;
    const fits = (f: FlowField) => {
      if (f.domain !== domain || f.version !== this.map.version || this.time - f.made >= 60) return false;
      for (const t of from) if (!f.start(t % N, (t / N) | 0)) return false;
      return true;
    };
    const hit = this.flows.get(key);
    if (hit && fits(hit)) return hit;
    if (near > 0)
      for (const f of this.flows.values()) if (Math.max(Math.abs((f.goal % N) - open[0]), Math.abs(((f.goal / N) | 0) - open[1])) <= near && fits(f)) return f;
    if (!build) return null;
    return this.keepFlow(key, new FlowField(pf, domain, open[0], open[1], this.map.version, this.time, from));
  }

  /** The same goal's field, over the same ground, as that ground is now (one search, shared again by everyone carrying the old one). */
  remakeFlow(f: FlowField): FlowField {
    const tx = f.goal % N,
      tz = (f.goal / N) | 0;
    const key = `${f.domain}:${tx},${tz}`;
    const hit = this.flows.get(key);
    if (hit && hit.version === this.map.version && hit.reach === f.reach) return hit;
    return this.keepFlow(key, new FlowField(this.pathfinder(f.domain), f.domain, tx, tz, this.map.version, this.time, f.reach));
  }

  private keepFlow(key: string, f: FlowField) {
    this.flows.delete(key);
    this.flows.set(key, f);
    // keep only the most recent few (each is a full-map float array)
    while (this.flows.size > 24) this.flows.delete(this.flows.keys().next().value!);
    return f;
  }

  issueMove(units: Unit[], x: number, z: number, type: 'move' | 'attackMove' | 'patrol', queue = false) {
    if (!units.length) return;
    // groups share one flow field per domain instead of one A* search per soldier (a queued leg finds its own way)
    if (!queue && type !== 'patrol' && units.length >= 3) {
      // soldiers who can't reach the goal now (water between) make for the near shore (Unit.goTo): their field is laid
      // to that, not to a goal a search would hunt the whole far side for
      const gx = toTile(x),
        gz = toTile(z);
      const groups = new Map<string, { d: Domain; tx: number; tz: number; from: number[] }>();
      const keyOf: (string | null)[] = [];
      for (const u of units) {
        const tx = toTile(u.pos.x),
          tz = toTile(u.pos.z);
        const to = u.domain === 'air' ? null : this.map.landReachable(tx, tz, gx, gz, 1) ? [gx, gz] : this.map.landToward(tx, tz, gx, gz);
        const key = to && `${u.walkDomain}:${to[0]},${to[1]}`;
        keyOf.push(key);
        if (!key) continue;
        const gr = groups.get(key) ?? { d: u.walkDomain, tx: to![0], tz: to![1], from: [] };
        gr.from.push(tz * N + tx);
        groups.set(key, gr);
      }
      const fields = new Map<string, FlowField | null>();
      for (const [key, gr] of groups) {
        let f = this.flowField(gr.d, tc(gr.tx), tc(gr.tz), gr.from, 2);
        // a goal shut in (a walled yard, a ring of buildings): its field never leaves the yard, and each soldier's
        // own search would hunt to its cap. One search finds the nearest ground outside, and the field is laid from there.
        const out = f ? gr.from.find((t) => !f!.start(t % N, (t / N) | 0)) : undefined;
        if (f && out !== undefined) {
          const p = this.pathfinder(gr.d).find(tc(out % N), tc((out / N) | 0), tc(gr.tx), tc(gr.tz));
          const end = p[p.length - 1];
          if (end) f = this.flowField(gr.d, end.x, end.z, gr.from, 2);
        }
        fields.set(key, f);
      }
      units.forEach((u, i) => {
        const key = keyOf[i];
        if (u.domain !== 'air') u.flow = key ? (fields.get(key) ?? null) : null;
      });
    }
    // a queued leg sets out from where each unit's earlier orders leave it
    const from = units.map((u) => (queue ? u.lastWaypoint() : u.pos));
    const cx = from.reduce((s, p) => s + p.x, 0) / units.length;
    const cz = from.reduce((s, p) => s + p.z, 0) / units.length;
    const n = units.length;
    const cols = Math.ceil(Math.sqrt(n));
    // slots as far apart as separation holds soldiers (Unit.move: twice their radii, on land), a little looser, so a
    // group that arrives stands in ranks rather than shoving for slots too close to keep (the mean, not the biggest:
    // one Colossus mustn't spread a whole army)
    const spacing = units.reduce((s, u) => s + u.radius * (u.domain === 'land' ? 4 : 2), 0) / n + 0.3;
    const ang = datan2(x - cx, z - cz);
    const s = dsin(ang),
      c = dcos(ang);
    // row 0 is the front, at the destination; each row fills from its middle out, so a short row stays centred
    const mid = (cols - 1) / 2;
    const order = Array.from({ length: cols }, (_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
    const slots: { x: number; z: number }[] = [];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / cols),
        col = order[i % cols];
      const lx = (col - mid) * spacing,
        lz = -row * spacing;
      slots.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c });
    }
    // fighters take the front rows; archers, casters and workers fall in behind
    const melee = (u: Unit) => u.def.basic + u.def.piercing > 0 && u.stats.range <= 1;
    const fore = units.filter(melee),
      aft = units.filter((u) => !melee(u));
    const marching = !queue && type !== 'patrol' && n > 1;
    // a gathered group marches at its slowest member's pace (per domain); one strung across the map doesn't wait
    const pace: Record<string, number> = {};
    if (marching && from.every((p) => dhypot(p.x - cx, p.z - cz) < 12 * TILE)) for (const u of units) pace[u.domain] = Math.min(pace[u.domain] ?? 1e9, u.def.speed);
    for (const [band, first] of [
      [fore, 0],
      [aft, fore.length],
    ] as [Unit[], number][]) {
      const rest = band.map((u) => ({ u, p: queue ? u.lastWaypoint() : u.pos }));
      for (let si = first; si < first + band.length; si++) {
        const slot = slots[si];
        let bi = 0,
          bd = 1e9;
        rest.forEach(({ p }, i) => {
          const d = dhypot(p.x - slot.x, p.z - slot.z);
          if (d < bd) {
            bd = d;
            bi = i;
          }
        });
        const { u, p } = rest.splice(bi, 1)[0];
        const tx = n === 1 ? x : slot.x,
          tz = n === 1 ? z : slot.z;
        const o: Order = type === 'patrol' ? { type: 'patrol', ax: p.x, az: p.z, bx: tx, bz: tz, leg: 0 } : { type, x: tx, z: tz };
        if (queue) u.enqueueOrder(o);
        else u.command(o);
        if (marching && pace[u.domain] < u.def.speed) u.pace = pace[u.domain];
      }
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
    if ('u' in c && Array.isArray(c.u) && !c.u.length) return null;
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
    int(this.rime.hash());
    int(this.gnash.hash());
    int(this.swarm.hash());
    int(this.companies.company.hash());
    int(this.flow.hash());
    int(wonderHash(this));
    int(relicHash(this));
    int(this.elms.hash());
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
        num(e.gold); // what a vein (or its works) holds
      }
    }
    return h >>> 0;
  }

  /** What each side sees, by tile, in a lockstep match (null otherwise): soldiers only target what their side sees. */
  private vision: Uint8Array[] | null = null;
  /** Until when each side sees the whole map (a seer's glass from a chest). */
  readonly revealed: number[] = [];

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
      const r = e instanceof Building ? e.sight + e.size / 2 : (e as Unit).seeing + 0.5;
      // the same reach as the drawn fog's "visible" threshold (FogOfWar.visibleTile)
      this.seeAround(vis, e.pos.x, e.pos.z, this.rime.sightCap(e, r + 0.55), this.eyeLevel(e));
    }
    for (const s of this.sites.sights) if (s.team === team) this.seeAround(vis, s.x, s.z, s.r + 0.55, 2);
  }

  /**
   * Does `team` (or an ally) see the point now? Read from sim state as `updateVision` marks it, so it answers alike on
   * every machine, online or not; a walk over every entity, so for a rare check (a call-in), never a scan.
   */
  sightOn(team: Team, x: number, z: number): boolean {
    const lv = this.map.levelAt(x, z);
    const near = (sx: number, sz: number, r: number, eye: number) => {
      const dx = (sx - x) / TILE,
        dz = (sz - z) / TILE;
      return dx * dx + dz * dz < r * r && lv <= eye;
    };
    for (const t of this.teams()) if (this.allied(t, team) && this.time < (this.revealed[t] ?? -1)) return true;
    for (const e of this.entities) {
      if (e.dead || e.team === NEUTRAL || !this.allied(e.team, team) || (e instanceof Unit && e.hidden)) continue;
      const r = e instanceof Building ? e.sight + e.size / 2 : (e as Unit).seeing + 0.5;
      if (near(e.pos.x, e.pos.z, this.rime.sightCap(e, r + 0.55), this.eyeLevel(e))) return true;
    }
    for (const s of this.sites.sights) if (this.allied(s.team, team) && near(s.x, s.z, s.r + 0.55, 2)) return true;
    return false;
  }

  /** The level an entity sees from: its ground's, or above them all for a flier. */
  private eyeLevel(e: Entity) {
    return e instanceof Unit && e.domain === 'air' ? 2 : this.map.levelAt(e.pos.x, e.pos.z);
  }

  /** A shot from `a` at `t` goes up onto higher ground (and may miss: UPHILL_MISS). Fliers are never uphill. */
  uphill(a: Entity, t: Entity) {
    if ((a instanceof Unit && a.domain === 'air') || (t instanceof Unit && t.domain === 'air')) return false;
    return this.map.levelAt(t.pos.x, t.pos.z) > this.map.levelAt(a.pos.x, a.pos.z);
  }

  /** Mark the tiles within `reach` tiles of a world point, and no higher than level `lv`, as seen. */
  private seeAround(vis: Uint8Array, wx: number, wz: number, reach: number, lv: number) {
    const levels = this.map.sightLevel;
    const cx = wx / TILE,
      cz = wz / TILE;
    const x0 = Math.max(0, Math.floor(cx - reach)),
      x1 = Math.min(N - 1, Math.ceil(cx + reach));
    const z0 = Math.max(0, Math.floor(cz - reach)),
      z1 = Math.min(N - 1, Math.ceil(cz + reach));
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx,
          dz = z + 0.5 - cz;
        if (dx * dx + dz * dz < reach * reach && levels[z * N + x] <= lv) vis[z * N + x] = 1;
      }
  }

  private teamSees(team: Team, e: Entity): boolean {
    if (!this.rime.seenBy(e, team)) return false;
    if (e instanceof Building) return this.sees(team, e.tx + 1, e.tz + 1) || this.sees(team, e.tx + e.size - 1, e.tz + e.size - 1) || this.sees(team, toTile(e.cx), toTile(e.cz));
    return this.sees(team, toTile(e.pos.x), toTile(e.pos.z));
  }

  /** Does `team`, or an ally (allies share sight), see this tile? Asked per candidate in every target scan: no allocation. */
  private sees(team: Team, tx: number, tz: number): boolean {
    if (tx < 0 || tz < 0 || tx >= N || tz >= N) return false;
    const i = tz * N + tx;
    for (let t = 0; t < this.players.length; t++) if (this.vision![t][i] === 1 && this.allied(t, team)) return true;
    return false;
  }

  private visionSources(team: Team) {
    const out: { x: number; z: number; r: number; lv?: number }[] = [];
    for (const e of this.entities) {
      if (!this.allied(e.team, team) || e.dead) continue;
      if (e instanceof Unit && e.hidden) continue;
      // at night units see less; buildings keep their torches lit
      out.push({ x: e.pos.x, z: e.pos.z, r: e instanceof Building ? e.sight + e.size / 2 : (e as Unit).seeing + 0.5, lv: this.eyeLevel(e) });
    }
    for (const s of this.sites.sights) if (this.allied(s.team, team)) out.push(s);
    return out;
  }

  run(onFrame?: (dt: number) => void) {
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      const now = performance.now(); // determinism: view (the frame clock)
      const real = (now - this.lastFrame) / 1000;
      const dt = Math.min(0.05, real);
      this.lastFrame = now;
      // a lockstep match keeps to the real clock in fixed steps (and catches up after a stall)
      if (this.lockstep) this.lockstep.update(Math.min(0.25, real));
      else if (this.state === 'playing') {
        // fixed steps, not the frame's dt: a game must be a function of its seed and commands
        this.owed += dt * this.speed;
        while (this.owed >= Game.STEP && this.state === 'playing') {
          this.owed -= Game.STEP;
          this.tick(Game.STEP);
        }
      }
      this.frame(dt);
      onFrame?.(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Stop the frame loop (`run`). */
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /** Draw one frame: the frame loop's, and the determinism check's (drawing must never move the sim). */
  frame(dt: number) {
    this.view?.frame(dt);
  }

  /** Optional observer for every unit a building finishes training (used by the balance sim). */
  onUnitTrained?: (team: number, key: string) => void;

  /**
   * Done with this game: stop its loop, drop every listener hung on `life`, close its audio, and free
   * the GPU context and canvas. The title's backdrop is disposed before a match is built, and a match
   * before the title comes back (the balance sim builds many in one page).
   */
  dispose() {
    this.stop();
    this.life.abort();
    this.hud = null;
    this.view?.dispose();
  }

  simulate(seconds: number, step = 1 / 30) {
    for (let t = 0; t < seconds; t += step) {
      this.tick(step);
      this.view?.settle(step);
    }
  }

  /** One fixed step of the simulation (lockstep and headless runs). */
  step() {
    this.tick(Game.STEP);
  }

  private tick(dt: number) {
    // scripted players command between frames, as a person's commands land: logged at the frame a replay applies them
    for (const b of this.bots) b.update(this, (c) => this.apply(b.team, c));
    this.frameNo++;
    this.time += dt;
    this.spatial.rebuild(this.entities);
    for (const p of this.players) p.update();
    this.flow.tick(dt);
    for (let i = 0; i < this.entities.length; i++) this.entities[i].update(dt);
    this.combat.update(dt);
    this.rime.tick(dt);
    this.gnash.tick(dt);
    this.swarm.tick(dt);
    this.companies.tick(dt);
    this.elms.tick(dt);
    this.items.tick(dt);
    for (const ai of this.ais) ai.update(dt);
    this.economy(dt);
    this.weather.tick(dt);
    this.fogT -= dt;
    if (this.fogT <= 0) {
      this.fogT = 0.12;
      this.fog.update(this.visionSources(this.viewTeam));
      if (this.sight !== this.fog) this.sight.update(this.visionSources(this.localTeam));
      if (this.vision) for (const t of this.teams()) this.updateVision(t);
    }
    // the removed leave the list in place (no copy a step)
    let kept = 0;
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.removed) this.byId.delete(e.id);
      else this.entities[kept++] = e;
    }
    this.entities.length = kept;
    // (alerts are pushed in time order, so the stale ones are at the front)
    let stale = 0;
    while (stale < this.alerts.length && this.time - this.alerts[stale].t >= 4) stale++;
    if (stale) this.alerts.splice(0, stale);
    this.timeline.tick();
    this.checkEnd(dt);
  }

  /** Every player's side, in order. */
  teams(): Team[] {
    return this.players.map((p) => p.team);
  }

  /** Each side's alliance id (GameOptions.alliances; each side its own when absent). */
  alliance: number[] = [];
  /** Same side, or allies. Nobody is allied with the neutral world (monsters, critters, sites). */
  allied(a: number, b: number): boolean {
    return a === b || (a !== NEUTRAL && b !== NEUTRAL && this.alliance[a] !== undefined && this.alliance[a] === this.alliance[b]);
  }
  /** A side's allies, itself included, in side order. */
  alliesOf(team: number): Team[] {
    return this.teams().filter((t) => this.allied(t, team));
  }
  /** The sides still standing that aren't allied with this one, in side order: who an AI may fight. */
  foes(team: number): Team[] {
    return this.teams().filter((t) => !this.allied(t, team) && !this.players[t].defeated);
  }
  /**
   * The foe an AI on this side should go after: the standing foe whose seat of power is nearest its own (ties to the
   * lower side), or null when none stands. Deterministic: reads only sim state.
   */
  pickFoe(team: number): Team | null {
    const home = this.players[team]?.buildings.find((b) => !b.dead && isSeat(b.key)) ?? null;
    const at = home ? { x: home.cx, z: home.cz } : { x: tc(this.map.starts[team].tx) + 2, z: tc(this.map.starts[team].tz) + 2 };
    let best: Team | null = null,
      bd = Infinity;
    // a near tie (two neighbours on an evenly spaced ring) goes to the next seat round the table, not the lowest:
    // by seat order every side would pile onto the low seats and leave the high ones alone
    const n = this.players.length;
    const after = (t: number) => (t - team + n) % n;
    for (const t of this.foes(team)) {
      const seat = this.players[t].buildings.find((b) => !b.dead && isSeat(b.key));
      const s = seat ? { x: seat.cx, z: seat.cz } : { x: tc(this.map.starts[t].tx) + 2, z: tc(this.map.starts[t].tz) + 2 };
      const d = dhypot(s.x - at.x, s.z - at.z);
      if (d < bd - 4 || (d < bd + 4 && best !== null && after(t) < after(best))) {
        bd = Math.min(bd, d);
        best = t;
      }
    }
    return best;
  }

  private toldDefeat = false;
  private checkEnd(dt: number) {
    if (this.state !== 'playing') return;
    for (const p of this.players) {
      const alive = p.buildings.some((b) => !b.dead && b.key !== 'thicket' && b.key !== 'tumour') || p.units.some((u) => !u.dead && u.isWorker) || this.companies.hasCamp(p.team);
      if (!alive) p.defeated = true;
    }
    // a Wonder that has stood its time ends the war for its alliance
    const w = wonderWinner(this);
    if (w !== null) for (const p of this.players) if (this.alliance[p.team] !== w) p.defeated = true;
    this.chronicle.beatenNow();
    const me = this.players[this.localTeam];
    const standing = new Set(this.players.filter((p) => !p.defeated).map((p) => this.alliance[p.team]));
    // the match is over when one alliance (or none) stands; allies beaten along the way share its victory
    if (standing.size <= 1) {
      this.endT += dt;
      if (this.endT > 2) {
        const won = standing.has(this.alliance[this.localTeam]);
        this.state = won ? 'won' : 'lost';
        if (this.toldDefeat) return;
        this.sound.play(won || this.opts.spectate ? 'victory' : 'defeat');
        this.hud?.showEnd(won);
      }
    } else if (me.defeated && !this.toldDefeat && !this.opts.spectate) {
      // beaten in a bigger match: the others play on (every machine keeps simulating), and this one may watch
      this.toldDefeat = true;
      this.sound.play('defeat');
      this.fog.revealAll = true;
      this.sight.revealAll = true;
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
