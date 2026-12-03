/**
 * The Rimebound's mechanics (docs/factions/rimebound.md), kept apart from the shared systems that call in:
 * the rime grid their buildings and walkers spread, chill and Frozen, the Thinning (aether from spent
 * magic and from deaths on rime), ley storms melting it all, the Whitesingers' spells and Hild's Long Winter.
 *
 * The grid is sim state: a per-tile cover count and owner, changed only at the spreading or melting front
 * (one ring of tiles per source per step), never by a full scan.
 */
import { Vec3 } from './vec';
import { NEUTRAL, type Side, type SpellDef, type Team } from './defs';
import type { Game } from './Game';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { N, TILE, toTile } from '../world/GameMap';
import { dhypot } from './dmath';
import { announce } from './announce';

/** The numbers, in one place for the balance passes. */
export const RIME = {
  /** Seconds per tile of spread (and of melt once a source is gone); in a raging storm, seconds per tile of melt. */
  step: 2,
  stormStep: 4,
  /** A storm melts a standing source's rime back to this many rings, not to nothing: the heart of a base holds. */
  stormFloor: 2,
  /** How far each building spreads rime beyond its footprint, in tiles. */
  reach: { hall: 7, keep: 7, castle: 7, tower: 6, wall: 1, tumour: 5 } as Partial<Record<string, number>>,
  reachOther: 3,
  /** Walking sources: the Wearer and Hild. */
  walker: { wearer: 2, hild: 3 } as Partial<Record<string, number>>,
  /** Rime a walker leaves behind thaws this long after it passes. */
  trail: 20,
  slow: 0.75,
  regen: 1,
  /** Off rime in a raging storm, a Rimebound unit loses this a second, down to `stormLeaves` hp (the storm weakens, it doesn't finish); an Ice Wall loses `wallBurn` of its hp. */
  stormBurn: 0.5,
  stormLeaves: 10,
  wallBurn: 0.02,
  chill: { max: 3, per: 0.1, dur: 4 },
  freeze: 2,
  /** The Thinning: share of every spell's cost, and aether per unit dying on rime. */
  castShare: 0.3,
  deathPay: 3,
  /** And a trickle from the rime itself, the sky thinning over the frost: aether a second for each tile of their rime. */
  perTile: 0.001,
  /** The Cold Maw bites the living for a quarter of what it takes from walls. */
  mawOnUnits: 0.25,
  whiteout: 12,
  sky: { dur: 6, dps: 15 },
  stealWarmth: { drain: 30, heal: 20, reach: 2.5 },
  longWinter: 3,
  /** The Mouth's Hand: favour fills to 100 (1 per 10 aether spent on spells, 1 per death on rime). */
  hand: { favour: 100, perAether: 0.1, perDeath: 1, delay: 5, take: 150, tear: 80, offRime: 25, storm: 15 },
  /** The Speaker's Slap: a burst of speed for a little blood. */
  slap: { speed: 1.5, dur: 5, cost: 0.05, cooldown: 20 },
};

type Source = { b: Building | null; u: Unit | null; team: Team; r: number; cx: number; cz: number };
type Cloud = { x: number; z: number; r: number; until: number };
type Sky = { x: number; z: number; r: number; waves: number; t: number; team: Side; source: Unit };

const tmp = new Vec3();
const ICE: [number, number, number] = [2.4, 3.2, 6];

export class Rime {
  /** Per tile: how many sources cover it, and whose rime it is (team + 1; 0 for none). */
  readonly cover = new Uint16Array(N * N);
  readonly owner = new Uint8Array(N * N);
  /** Per tile and side: how many of that side's sources cover it (where two sides' rime overlaps, the tile passes to the other when its owner's leaves). */
  private bySide: Uint16Array;
  /** Tiles of rime each side holds (kept at the front as tiles freeze and thaw). */
  readonly tiles: number[];
  /** Bumped whenever a tile freezes or thaws (the overlay redraws from `owner`). */
  version = 0;
  /** Any Rimebound side in the match: everything here is skipped when not. */
  readonly active: boolean;
  private sources: Source[] = [];
  /** Tiles a walker left behind, thawing in order (the delay is constant, so the queue stays sorted). */
  private trailTile: number[] = [];
  private trailTeam: Team[] = [];
  private trailAt: number[] = [];
  private trailHead = 0;
  readonly clouds: Cloud[] = [];
  private skies: Sky[] = [];
  private growT = RIME.step;
  private meltT = RIME.stormStep;
  private effT = 0;
  private acc = 0x811c9dc5;
  /** Each side's favour (the Thinning, 0–100): only the Rimebound's ever fills. Shown to every player. */
  readonly favour: number[];
  private hands: { team: Team; x: number; z: number; at: number }[] = [];
  private slaps = new Map<Unit, { until: number; ready: number }>();
  /** The crust drawn over the terrain (view only, built on the first drawn tick). */

  constructor(private game: Game) {
    this.active = game.players.some((p) => p.faction === 'rime');
    this.favour = game.players.map(() => 0);
    this.tiles = game.players.map(() => 0);
    this.bySide = new Uint16Array(this.active ? N * N * game.players.length : 0);
  }

  // ---------------------------------------------------------------------------
  // The grid

  /** Whose rime is on this tile: team + 1, or 0. */
  at(tx: number, tz: number) {
    return tx < 0 || tz < 0 || tx >= N || tz >= N ? 0 : this.owner[tz * N + tx];
  }
  private under(e: Entity) {
    return this.at(toTile(e.pos.x), toTile(e.pos.z));
  }

  private inc(i: number, team: Team) {
    this.bySide[i * this.tiles.length + team]++;
    if (this.cover[i]++ === 0) {
      this.owner[i] = team + 1;
      this.tiles[team]++;
      this.version++;
      this.acc = Math.imul(this.acc ^ (i * 2 + 1), 0x01000193);
    }
  }
  private dec(i: number, team: Team) {
    const T = this.tiles.length;
    if (this.bySide[i * T + team] === 0) return;
    this.bySide[i * T + team]--;
    if (--this.cover[i] === 0) {
      this.tiles[this.owner[i] - 1]--;
      this.owner[i] = 0;
      this.version++;
      this.acc = Math.imul(this.acc ^ (i * 2), 0x01000193);
    } else if (this.owner[i] === team + 1 && this.bySide[i * T + team] === 0) {
      // its owner's rime has gone from under it: the tile is the other side's that still covers it (the lowest, for determinism)
      let t = 0;
      while (this.bySide[i * T + t] === 0) t++;
      this.tiles[team]--;
      this.tiles[t]++;
      this.owner[i] = t + 1;
      this.version++;
      this.acc = Math.imul(this.acc ^ (i * 2 + t), 0x01000193);
    }
  }

  /**
   * The ring of land tiles at distance `r` around a footprint (r = 0: the footprint). A rounded square:
   * a tile is inside radius r when its squared gap to the footprint is at most r² + r.
   */
  private ring(s: Source, r: number, f: (i: number) => void) {
    const size = s.b ? s.b.size : 1;
    const x0 = s.cx,
      z0 = s.cz;
    const inR = (d2: number, k: number) => k >= 0 && d2 <= k * k + k;
    const m = this.game.map;
    for (let z = z0 - r; z < z0 + size + r; z++)
      for (let x = x0 - r; x < x0 + size + r; x++) {
        if (!m.isLandTile(x, z)) continue;
        const dx = x < x0 ? x0 - x : x >= x0 + size ? x - (x0 + size - 1) : 0;
        const dz = z < z0 ? z0 - z : z >= z0 + size ? z - (z0 + size - 1) : 0;
        const d2 = dx * dx + dz * dz;
        if (inR(d2, r) && !inR(d2, r - 1)) f(z * N + x);
      }
  }
  private grow(s: Source) {
    s.r++;
    this.ring(s, s.r, (i) => this.inc(i, s.team));
  }
  private shrink(s: Source) {
    this.ring(s, s.r, (i) => this.dec(i, s.team));
    s.r--;
  }
  /** A walker's whole disc, laid down or left to thaw. */
  private disc(s: Source, on: boolean) {
    for (let r = 0; r <= s.r; r++)
      this.ring(s, r, (i) => {
        if (on) this.inc(i, s.team);
        else {
          this.trailTile.push(i);
          this.trailTeam.push(s.team);
          this.trailAt.push(this.game.time + RIME.trail);
        }
      });
  }

  /** A Rimebound building or walker joins the grid (from Game.spawnBuilding / spawnUnit). */
  add(e: Building | Unit) {
    if (!this.active) return;
    if (e instanceof Building) {
      const s: Source = { b: e, u: null, team: e.team as Team, r: -1, cx: e.tx, cz: e.tz };
      this.sources.push(s);
      // the starting hall stands in its rime from the first moment
      if (e.built) while (s.r < this.reachOf(e)) this.grow(s);
      return;
    }
    const r = RIME.walker[e.key];
    if (r === undefined) return;
    const s: Source = { b: null, u: e, team: e.team as Team, r, cx: toTile(e.pos.x), cz: toTile(e.pos.z) };
    this.sources.push(s);
    this.disc(s, true);
  }

  private reachOf(b: Building) {
    return RIME.reach[b.key] ?? RIME.reachOther;
  }

  // ---------------------------------------------------------------------------
  // The tick

  tick(dt: number) {
    if (!this.active) return;
    const g = this.game;
    const storm = g.storm === 'raging';
    this.growT -= dt;
    const grow = this.growT <= 0;
    if (grow) this.growT += RIME.step;
    this.meltT -= dt;
    const melt = storm && this.meltT <= 0;
    if (this.meltT <= 0) this.meltT += RIME.stormStep;
    for (let i = this.sources.length - 1; i >= 0; i--) {
      const s = this.sources[i];
      if (s.u) {
        this.walk(s, i);
        continue;
      }
      const b = s.b!;
      if (b.dead || b.removed) {
        // the rime melts back from a fallen source
        if (grow) this.shrink(s);
        if (s.r < 0) this.sources.splice(i, 1);
      } else if (!b.built) continue;
      else if (melt && s.r > RIME.stormFloor) this.shrink(s);
      else if (grow && !storm && s.r < this.reachOf(b)) this.grow(s);
    }
    while (this.trailHead < this.trailAt.length && this.trailAt[this.trailHead] <= g.time) {
      this.dec(this.trailTile[this.trailHead], this.trailTeam[this.trailHead]);
      this.trailHead++;
    }
    if (this.trailHead > 4096) {
      this.trailTile.splice(0, this.trailHead);
      this.trailTeam.splice(0, this.trailHead);
      this.trailAt.splice(0, this.trailHead);
      this.trailHead = 0;
    }
    for (let i = this.clouds.length - 1; i >= 0; i--) if (this.clouds[i].until <= g.time) this.clouds.splice(i, 1);
    for (let i = this.hands.length - 1; i >= 0; i--) {
      const h = this.hands[i];
      if (!g.opts.headless && Math.random() < dt * 25) g.fx.iceShard(h.x + (Math.random() - 0.5) * 4, h.z + (Math.random() - 0.5) * 4); // determinism: view (the sky splitting)
      if (h.at > g.time) continue;
      this.hands.splice(i, 1);
      if (!g.players[h.team].defeated) g.spawnUnit('hand', h.team, 'rime', h.x, h.z);
    }
    this.tickSkies(dt);
    this.effT -= dt;
    if (this.effT <= 0) {
      this.effT += 0.5;
      this.mend(0.5, storm);
    }
  }

  private walk(s: Source, i: number) {
    const u = s.u!;
    if (u.dead || u.removed || u.hidden) {
      // aboard a transport (or fallen), the walker's rime is left to thaw
      if (s.cx !== -99) this.disc(s, false);
      s.cx = -99;
      if (u.dead || u.removed) this.sources.splice(i, 1);
      return;
    }
    const cx = toTile(u.pos.x),
      cz = toTile(u.pos.z);
    if (cx === s.cx && cz === s.cz) return;
    // lay the new ground before the old thaws, so a step never leaves a gap
    const was = { ...s };
    s.cx = cx;
    s.cz = cz;
    this.disc(s, true);
    if (was.cx !== -99) this.disc(was, false);
  }

  /** Rime mends its own, a storm burns them off it, and Ice Walls weep. */
  private mend(dt: number, storm: boolean) {
    const g = this.game;
    for (const p of g.players) {
      if (p.faction !== 'rime') continue;
      const mine = p.team + 1;
      for (const u of p.units) {
        if (u.dead || u.hidden) continue;
        const o = this.under(u);
        // the Hand stands only on rime, and a storm burns it anywhere
        if (u.key === 'hand') u.damage(((o === mine ? 0 : RIME.hand.offRime) + (storm ? RIME.hand.storm : 0)) * dt, null);
        if (u.dead) continue;
        if (o === mine) {
          if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + RIME.regen * dt);
        } else if (storm && !o && u.domain === 'land' && u.hp > RIME.stormLeaves) u.damage(Math.min(RIME.stormBurn * dt, u.hp - RIME.stormLeaves), null);
      }
      if (storm) for (const b of p.buildings) if (b.key === 'wall' && !b.dead && b.built) b.damage(b.maxHp * RIME.wallBurn * dt, null);
    }
  }

  // ---------------------------------------------------------------------------
  // Movement, chill and Frozen (Unit.move / Unit.update / Entity.damage call in)

  /** Speed multiplier: foes are slowed on rime, chill slows, Frozen stops. */
  moveMul(u: Unit) {
    if (!this.active) return 1;
    const t = this.game.time;
    if (u.frozenUntil > t) return 0;
    let m = u.chillUntil > t ? 1 - RIME.chill.per * u.chill : 1;
    if (this.slaps.size && (this.slaps.get(u)?.until ?? -1) > t) m *= RIME.slap.speed;
    if (u.domain === 'land') {
      const o = this.under(u);
      if (o && !this.game.allied(o - 1, u.team)) m *= RIME.slow;
    }
    return m;
  }
  /** Attack-speed multiplier from chill. */
  attackMul(u: Unit) {
    return this.active && u.chillUntil > this.game.time ? 1 - RIME.chill.per * u.chill : 1;
  }

  /** Every blow passes through here: Frozen halves it; a Rimeswarm blow chills (not a Rimeling's); a Cold Maw eats. */
  hit(target: Entity, amount: number, from: Entity | null) {
    if (!this.active) return amount;
    const t = this.game.time;
    const cold = !!from && from.faction === 'rime' && from.team !== NEUTRAL && from.team !== target.team;
    // the Hand's grasp: anything small is taken whole (and feeds it), anything else torn
    if (cold && from instanceof Unit && from.key === 'hand') {
      const whole = target instanceof Unit && target.hp <= RIME.hand.take;
      if (whole) from.hp = Math.min(from.maxHp, from.hp + target.hp);
      return whole ? target.hp + 1 : RIME.hand.tear;
    }
    if (target instanceof Unit) {
      if (target.frozenUntil > t) amount *= 0.5;
      // Rimelings come too quick and too many to chill as well: the cold is in the spines and the bolts
      if (cold && !(from instanceof Unit && (from.isWorker || from.key === 'melee'))) {
        if (from instanceof Unit && from.key === 'siege') amount *= RIME.mawOnUnits;
        this.chill(target);
      }
    } else if (cold && from instanceof Unit && from.key === 'siege' && !from.dead) from.hp = Math.min(from.maxHp, from.hp + amount);
    return amount;
  }

  private chill(u: Unit) {
    const t = this.game.time;
    if (u.dead || u.frozenUntil > t) return;
    u.chill = u.chillUntil > t ? Math.min(RIME.chill.max, u.chill + 1) : 1;
    u.chillUntil = t + RIME.chill.dur;
    if (u.chill >= RIME.chill.max && u.domain === 'land' && this.under(u)) this.freeze(u, RIME.freeze);
  }

  freeze(u: Unit, seconds: number) {
    if (u.dead) return;
    u.frozenUntil = Math.max(u.frozenUntil, this.game.time + seconds);
    u.chill = 0;
    u.chillUntil = -1;
    if (this.game.isVisible(u)) {
      u.aimPoint(tmp);
      this.game.fx.magicBurst(tmp, ICE, 10);
    }
  }

  // ---------------------------------------------------------------------------
  // The Thinning, placement and iced wells

  /** Whenever anyone casts, every Rimebound side takes a share of what was spent. */
  onCast(sp: SpellDef) {
    if (!this.active) return;
    const spent = this.game.manaCost(sp.mana);
    for (const p of this.game.players) {
      if (p.faction !== 'rime' || p.defeated) continue;
      p.oil += spent * RIME.castShare;
      p.stats.oil += spent * RIME.castShare;
      this.addFavour(p.team, spent * RIME.hand.perAether);
    }
  }

  /** The Thinning's own trickle for a side, aether a second: the sky thins over their frost. */
  trickle(team: Team) {
    return this.active && this.game.players[team].faction === 'rime' ? this.tiles[team] * RIME.perTile : 0;
  }

  /** A unit dying on rime feeds the side whose rime it is. */
  onDeath(e: Entity) {
    if (!this.active || !(e instanceof Unit) || e.def.lifetime) return;
    this.slaps.delete(e);
    const o = this.under(e);
    if (!o) return;
    const p = this.game.players[o - 1];
    if (p.faction !== 'rime') return;
    p.oil += RIME.deathPay;
    p.stats.oil += RIME.deathPay;
    this.addFavour(p.team, RIME.hand.perDeath);
  }

  private addFavour(team: Team, n: number) {
    const was = this.favour[team];
    this.favour[team] = Math.min(RIME.hand.favour, was + n);
    if (was < RIME.hand.favour && this.favour[team] >= RIME.hand.favour) this.game.notify(team, "The sky is thin enough: call the Overmaw's Hand over a Shrunken Colony", 'good');
  }

  // ---------------------------------------------------------------------------
  // The Mouth's Hand and the Speaker's Slap (commands)

  /** Call the Hand down over one of our Rime Spires: the favour empties, the sky splits for all to see, then it comes. */
  callHand(team: Team, spire: Building): string | null {
    const g = this.game;
    if (g.players[team].faction !== 'rime' || spire.key !== 'tower' || !spire.built || spire.dead) return null;
    if (this.favour[team] < RIME.hand.favour) return 'The sky is not thin enough yet';
    this.favour[team] = 0;
    this.hands.push({ team, x: spire.cx, z: spire.cz + spire.size * TILE * 0.5 + 3 * TILE, at: g.time + RIME.hand.delay });
    // every side sees the split sky, and the ground under it, until the Hand is through
    announce(g, { x: spire.cx, z: spire.cz, text: 'The sky splits. Something is reaching through.', textFor: (t) => (t === team ? "The sky splits. The Overmaw's Hand is coming down." : 'The sky splits. Something is reaching through.'), reveal: RIME.hand.delay + 2, r: 6 });
    return null;
  }

  /** The Speaker slaps their own: half again as fast for a few seconds, for a little of its blood. */
  slap(u: Unit) {
    const t = this.game.time;
    if (u.faction !== 'rime' || u.dead || u.hidden || u.domain !== 'land') return;
    const s = this.slaps.get(u);
    if (s && s.ready > t) return;
    u.hp = Math.max(1, u.hp - u.maxHp * RIME.slap.cost);
    this.slaps.set(u, { until: t + RIME.slap.dur, ready: t + RIME.slap.cooldown });
  }
  slapReady(u: Unit) {
    return (this.slaps.get(u)?.ready ?? -1) <= this.game.time;
  }

  /** Rimebound buildings other than mine works stand only on their own rime. */
  canPlace(team: Team, key: string, tx: number, tz: number, size: number) {
    // a new Maw may go down anywhere and spread its own
    if (!this.active || this.game.players[team].faction !== 'rime' || key === 'mineworks' || key === 'hall') return true;
    for (let z = tz; z < tz + size; z++) for (let x = tx; x < tx + size; x++) if (this.at(x, z) !== team + 1) return false;
    return true;
  }
  /** Placement preview, tile by tile. */
  tileOk(team: Team, key: string, tx: number, tz: number) {
    return !this.active || this.game.players[team].faction !== 'rime' || key === 'mineworks' || key === 'hall' || this.at(tx, tz) === team + 1;
  }

  /** A ley well under rime is iced and pays no one. */
  iced(b: Building) {
    if (!this.active) return false;
    for (let z = b.tz; z < b.tz + b.size; z++) for (let x = b.tx; x < b.tx + b.size; x++) if (this.cover[z * N + x]) return true;
    return false;
  }

  // ---------------------------------------------------------------------------
  // Whiteout: sight for every side, in the sim

  private cloudOf(x: number, z: number) {
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      if (dhypot(x - c.x, z - c.z) <= c.r) return i;
    }
    return -1;
  }
  /** Nobody inside a whiteout sees out or is seen from outside: `a` can't pick `e` across its edge. */
  veiled(a: Entity, e: Entity) {
    return this.clouds.length > 0 && this.cloudOf(a.pos.x, a.pos.z) !== this.cloudOf(e.pos.x, e.pos.z);
  }
  /** A tower inside a whiteout falls silent. */
  silenced(b: Building) {
    return this.clouds.length > 0 && this.cloudOf(b.pos.x, b.pos.z) >= 0;
  }
  /** Per-side vision (lockstep): a side's eye inside a cloud sees only the cloud. */
  sightCap(e: Entity, reach: number) {
    if (!this.clouds.length) return reach;
    const i = this.cloudOf(e.pos.x, e.pos.z);
    return i < 0 ? reach : Math.min(reach, this.clouds[i].r / TILE);
  }
  /** Does this side see into the cloud `e` stands in? Only with someone of its own inside. */
  seenBy(e: Entity, team: Side) {
    if (!this.clouds.length || e.team === team) return true;
    const i = this.cloudOf(e.pos.x, e.pos.z);
    if (i < 0) return true;
    const c = this.clouds[i];
    for (const o of this.game.spatial.query(c.x, c.z, c.r + 2)) if (o.team === team && !o.dead && dhypot(o.pos.x - c.x, o.pos.z - c.z) <= c.r) return true;
    return false;
  }

  whiteout(x: number, z: number, r: number) {
    this.clouds.push({ x, z, r, until: this.game.time + RIME.whiteout });
  }

  // ---------------------------------------------------------------------------
  // Spells

  stealWarmth(caster: Unit, target: Unit) {
    const g = this.game;
    target.damage(RIME.stealWarmth.drain, caster);
    const R = RIME.stealWarmth.reach * TILE;
    let n = 0;
    for (const e of g.spatial.query(caster.pos.x, caster.pos.z, R + 1)) {
      if (n >= 4 || !(e instanceof Unit) || e.dead || e.team !== caster.team || e.hp >= e.maxHp) continue;
      if (dhypot(e.pos.x - caster.pos.x, e.pos.z - caster.pos.z) > R) continue;
      e.hp = Math.min(e.maxHp, e.hp + RIME.stealWarmth.heal);
      n++;
      if (g.isVisible(e)) g.fx.magicMote(e.aimPoint(tmp), 'rime');
    }
    if (g.isVisible(target)) g.fx.magicBurst(target.aimPoint(tmp), ICE, 12);
  }

  openSky(caster: Unit, x: number, z: number, r: number) {
    this.skies.push({ x, z, r, waves: RIME.sky.dur, t: 0, team: caster.team, source: caster });
  }
  private tickSkies(dt: number) {
    const g = this.game;
    for (let i = this.skies.length - 1; i >= 0; i--) {
      const s = this.skies[i];
      if (!g.opts.headless && (g.fog.isVisible(s.x, s.z) || s.team === g.localTeam) && Math.random() < dt * 20) g.fx.iceShard(s.x + (Math.random() - 0.5) * s.r * 1.6, s.z + (Math.random() - 0.5) * s.r * 1.6); // determinism: view (shards)
      s.t -= dt;
      if (s.t > 0) continue;
      s.t = 1;
      s.waves--;
      for (const e of g.spatial.query(s.x, s.z, s.r + 4)) {
        if (e.dead || !g.targetable(e) || e.distTo(s.x, s.z) > s.r) continue;
        // the caster's own side and its allies are spared (and the swarm among them mended); everyone else burns
        if (e.team !== NEUTRAL && g.allied(e.team, s.team)) {
          if (e.faction === 'rime' && e instanceof Unit && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + RIME.sky.dps);
        } else e.damage(RIME.sky.dps, s.source);
      }
      if (s.waves <= 0) this.skies.splice(i, 1);
    }
  }

  /** Hild's Long Winter: every foe around her freezes solid. */
  longWinter(caster: Unit, r: number) {
    const g = this.game;
    for (const e of g.spatial.query(caster.pos.x, caster.pos.z, r + 2)) {
      if (!(e instanceof Unit) || e.dead || e.hidden || this.game.allied(e.team, caster.team) || e.key === 'critter') continue;
      if (dhypot(e.pos.x - caster.pos.x, e.pos.z - caster.pos.z) <= r) this.freeze(e, RIME.longWinter);
    }
    if (g.isVisible(caster)) {
      for (let k = 0; k < 10; k++) g.fx.iceShard(caster.pos.x + (Math.random() - 0.5) * r * 2, caster.pos.z + (Math.random() - 0.5) * r * 2); // determinism: view (shards)
    }
  }

  // ---------------------------------------------------------------------------

  /** Folded into Game.stateHash. */
  hash() {
    let f = 0;
    for (const v of this.favour) f = Math.imul(f, 131) + Math.floor(v * 16);
    return (this.acc ^ (this.clouds.length * 31 + this.skies.length + this.hands.length * 7) ^ f) >>> 0;
  }
}
