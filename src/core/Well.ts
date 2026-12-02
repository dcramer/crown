/**
 * The Wellwrought's mechanics, kept apart from the shared systems that call into them: the power
 * grid (halls and wells feed conduits and coping walls; a building off the grid falls silent),
 * wrought that mend only under a Tender's hands or near Councillor Ashlar, Overcharge in a ley
 * storm, the Spout's scalding line, the Ley Lance's ramp, the Cistern Golem, and the spells.
 */
import * as THREE from 'three';
import { BUILDINGS, NEUTRAL, REFINE, isSeat, type BuildingKey, type Faction, type Team } from './defs';
import type { Game } from './Game';
import type { Player } from './Player';
import { Building } from '../entities/Building';
import { Unit, type Order } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { TILE, toTile } from '../world/GameMap';
import { datan2, dcos, dhypot, dsin } from './dmath';
import { srand } from './rng';

const tmp = new THREE.Vector3();
/** Aether cyan, for bursts and sparks. */
export const AETHER: [number, number, number] = [1.1, 4.2, 4.6];

export const GRID = {
  /** A building works within this many tiles of a live node (or of a Cistern Golem). */
  cover: 6,
  /** A conduit (or a run of coping wall) is live within this many tiles of another live node. */
  chain: 8,
};

/** Live whenever they stand: the seats of power and the wells. */
const isRoot = (k: BuildingKey) => isSeat(k) || k === 'leywell';
/** Carry power on from a live node. */
const isLink = (k: BuildingKey) => k === 'conduit' || k === 'wall';
/** Everything else the Wellwrought raise needs the grid, but for the mine works. */
export const needsPower = (k: BuildingKey) => !isRoot(k) && !isLink(k) && k !== 'mineworks';
/** Halls, Cisterns, conduits and walls: what the grid is made of. */
export const isNode = (k: BuildingKey) => isRoot(k) || isLink(k);

class Grid {
  /** Live nodes. Rebuilt only when a node is raised or falls, never per frame. */
  live: Building[] = [];
  /** Whether each building sits inside the live nodes' reach (cleared with `live`). */
  readonly covered = new Map<Building, boolean>();
  /** Ashlar's shattering puts the whole grid out until this time. */
  darkUntil = -1;
  /** When Ashlar last fell (she can be re-woken four minutes later). */
  ashlarFell = -1e9;
}
const grids = new WeakMap<Game, Grid[]>();
function gridOf(g: Game, team: Team): Grid {
  let gs = grids.get(g);
  if (!gs) grids.set(g, (gs = []));
  return (gs[team] ??= new Grid());
}

/** Squared gap between two footprints, in whole tiles (exact: no roots, no rounding). */
function gap2(ax: number, az: number, as: number, bx: number, bz: number, bs: number) {
  const gx = Math.max(bx - (ax + as), ax - (bx + bs), 0),
    gz = Math.max(bz - (az + as), az - (bz + bs), 0);
  return gx * gx + gz * gz;
}

/** A node was raised or fell (or is spawned standing): flood the side's grid again from its halls and wells. */
export function powerChanged(g: Game, b: Building) {
  if (b.team === NEUTRAL || b.faction !== 'well' || !(isRoot(b.key) || isLink(b.key))) return;
  const gr = gridOf(g, b.team);
  const nodes = g.players[b.team].buildings.filter((n) => !n.dead && n.built && (isRoot(n.key) || isLink(n.key)));
  const live = nodes.filter((n) => isRoot(n.key));
  const rest = nodes.filter((n) => !isRoot(n.key));
  const R = GRID.chain * GRID.chain;
  for (let i = 0; i < live.length; i++) {
    const a = live[i];
    for (let j = 0; j < rest.length; j++) {
      const c = rest[j];
      if (gap2(a.tx, a.tz, a.size, c.tx, c.tz, c.size) > R) continue;
      live.push(c);
      rest.splice(j--, 1);
    }
  }
  gr.live = live;
  gr.covered.clear();
}

function onGrid(gr: Grid, tx: number, tz: number, size: number) {
  const R = GRID.cover * GRID.cover;
  for (const n of gr.live) if (gap2(n.tx, n.tz, n.size, tx, tz, size) <= R) return true;
  return false;
}

/** A Cistern Golem within reach of the footprint: it powers what stands around it. */
function golemNear(p: Player, tx: number, tz: number, size: number) {
  const x0 = tx * TILE,
    x1 = (tx + size) * TILE,
    z0 = tz * TILE,
    z1 = (tz + size) * TILE;
  const r = GRID.cover * TILE;
  for (const u of p.units) {
    if (u.key !== 'golem' || u.dead) continue;
    const dx = Math.max(x0 - u.pos.x, 0, u.pos.x - x1),
      dz = Math.max(z0 - u.pos.z, 0, u.pos.z - z1);
    if (dx * dx + dz * dz <= r * r) return true;
  }
  return false;
}

/**
 * Does this building have power? Only the Wellwrought's buildings ever lack it. A conduit or wall
 * has it when it links back to a hall or Cistern (it carries power but needs none to stand).
 */
export function powered(b: Building): boolean {
  if (b.faction !== 'well' || b.team === NEUTRAL) return true;
  const gr = gridOf(b.game, b.team);
  if (b.game.time < gr.darkUntil) return false;
  if (!needsPower(b.key) && !(isLink(b.key) && b.built)) return true;
  let on = gr.covered.get(b);
  if (on === undefined) {
    on = isLink(b.key) ? gr.live.includes(b) : onGrid(gr, b.tx, b.tz, b.size);
    gr.covered.set(b, on);
  }
  return on || (!isLink(b.key) && golemNear(b.game.players[b.team], b.tx, b.tz, b.size));
}

/** Seconds left of Ashlar's blackout on this side's grid (0 when it is lit). */
export function gridDark(g: Game, team: Team) {
  return Math.max(0, gridOf(g, team).darkUntil - g.time);
}

/** Placement: a Wellwrought building that needs power goes only where the grid (or a golem) reaches. */
export function canPower(g: Game, team: Team, key: BuildingKey, tx: number, tz: number) {
  const p = g.players[team];
  if (p.faction !== 'well' || !needsPower(key)) return true;
  const size = BUILDINGS[key].size;
  return onGrid(gridOf(g, team), tx, tz, size) || golemNear(p, tx, tz, size);
}

/** Would a conduit (or wall) at this tile be live? */
export function chained(g: Game, team: Team, tx: number, tz: number) {
  const R = GRID.chain * GRID.chain;
  return gridOf(g, team).live.some((n) => gap2(n.tx, n.tz, n.size, tx, tz, 1) <= R);
}

/** The side's live nodes, for drawing the grid's reach (read only: the view never rebuilds the grid). */
export function liveNodes(g: Game, team: Team): readonly Building[] {
  return gridOf(g, team).live;
}

// ---------------------------------------------------------------------------
// Economy and the storm

/**
 * What a ley well pays its owner against its base yield: ×2 in a raging storm, ×3 for the Wellwrought,
 * whose storm it is, and a tenth more for them always. (The rest of their aether rides on the Drawers:
 * the half again the design gave a Cistern was too much with the Drawers' loads on top.)
 */
export function leyPay(g: Game, f: Faction) {
  const raging = g.storm === 'raging';
  return f === 'well' ? (raging ? 3 : 1) * 1.1 : raging ? 2 : 1;
}

/** Overcharge: in a raging ley storm the wrought move and strike a quarter harder. */
export function overcharge(g: Game) {
  return g.storm === 'raging' ? 1.25 : 1;
}

/** A Spillgate's beam costs a drop of aether a shot: dry, it goes dark. */
export function drawShot(b: Building) {
  const p = b.game.players[b.team as Team];
  if (!p || p.oil < 1) return false;
  p.oil -= 1;
  return true;
}

// ---------------------------------------------------------------------------
// The wrought in a fight

/** The Ley Lance's lock on its target: the beam builds while it stays on one foe. */
const lances = new WeakMap<Unit, { t: Entity | null; since: number; last: number }>();

/** How much harder a Wellwrought blow lands: Overcharge, and the Ley Lance's ramp (×1 to ×3 over 4 s on one target). */
export function surge(u: Unit, t: Entity | null) {
  let k = overcharge(u.game);
  if (u.key === 'siege') {
    const now = u.game.time;
    let s = lances.get(u);
    if (!s) lances.set(u, (s = { t: null, since: now, last: now }));
    // a new target, or a lock let go of, starts the beam over
    if (s.t !== t || now - s.last > 3) {
      s.t = t;
      s.since = now;
    }
    s.last = now;
    k *= 1 + Math.min(1, (now - s.since) / 4) * 2;
  }
  return k;
}

/** The Spout's scalding jet hits every foe on the ground along three tiles of line through its target. */
export function spout(u: Unit, t: Entity, basic: number, piercing: number) {
  const g = u.game;
  t.damage(g.combat.roll(u, t, basic, piercing), u);
  const dx = t.pos.x - u.pos.x,
    dz = t.pos.z - u.pos.z;
  const d = dhypot(dx, dz) || 1;
  const ux = dx / d,
    uz = dz / d;
  // from a tile short of the target to two beyond it
  const a = Math.max(0, d - TILE),
    b = d + 2 * TILE;
  const mx = u.pos.x + (ux * (a + b)) / 2,
    mz = u.pos.z + (uz * (a + b)) / 2;
  for (const e of g.spatial.query(mx, mz, (b - a) / 2 + 3)) {
    if (e === t || e.dead || e.team === u.team || (e.team === NEUTRAL && !g.isMonster(e)) || !g.canHit(u, e)) continue;
    if (e instanceof Unit && e.domain === 'air') continue;
    const rx = e.pos.x - u.pos.x,
      rz = e.pos.z - u.pos.z;
    const along = rx * ux + rz * uz;
    if (along < a || along > b || Math.abs(rx * uz - rz * ux) > TILE * 0.6 + e.radius * 0.5) continue;
    e.damage(g.combat.roll(u, e, basic, piercing), u);
  }
  if (g.isVisible(u) || g.isVisible(t)) {
    for (let s = 0.3; s <= 1; s += 0.35) {
      tmp.set(u.pos.x + ux * (d + 2 * TILE) * s, t.pos.y + 0.5, u.pos.z + uz * (d + 2 * TILE) * s);
      g.fx.magicBurst(tmp, AETHER, 4);
    }
    t.aimPoint(tmp);
    g.fx.steam(tmp);
    g.sound.play('zap', u.pos);
  }
}

/** Mended by Tenders and near Ashlar: every Wellwrought fighter (wrought never heal on their own). */
export function wrought(u: Unit) {
  return u.faction === 'well' && u.team !== NEUTRAL && !u.isWorker;
}

const mendState = new WeakMap<Unit, { work: number; repath: number }>();

/**
 * A Tender mends a wrought as a worker repairs a building, at twice the pace: a share of its
 * gold price for each piece of health put back.
 */
export function mend(u: Unit, dt: number) {
  const o = u.order as Extract<Order, { type: 'mend' }>;
  const t = o.target;
  const g = u.game;
  if (!u.isWorker || t.dead || t.hidden || t.team !== u.team || !wrought(t) || t.hp >= t.maxHp) {
    u.anim.work = -1;
    return u.idle();
  }
  let s = mendState.get(u);
  if (!s) mendState.set(u, (s = { work: 0, repath: 0 }));
  const gap = dhypot(t.pos.x - u.pos.x, t.pos.z - u.pos.z) - t.radius - u.radius;
  if (gap > TILE * 0.8) {
    s.repath -= dt;
    if (s.repath <= 0 || !u.moving) {
      s.repath = 0.8;
      u.goTo(t.pos.x, t.pos.z);
    }
    return;
  }
  u.path = [];
  u.heading = datan2(t.pos.x - u.pos.x, t.pos.z - u.pos.z);
  s.work += dt;
  u.anim.work = (s.work % 0.8) / 0.8;
  if (s.work < 0.5) return;
  s.work = 0;
  const p = g.players[u.team as Team];
  const hp = Math.min(t.maxHp - t.hp, Math.max(3, t.maxHp * 0.024));
  const cost = { gold: Math.ceil(t.def.cost.gold * (hp / t.maxHp) * 0.3), lumber: 0, oil: 0 };
  if (!p.canAfford(cost)) {
    g.notify(p.team, 'Not enough gold to mend', 'warn');
    return u.idle();
  }
  p.spend(cost);
  t.hp += hp;
  if (g.isVisible(t)) {
    t.aimPoint(tmp);
    g.fx.sparks(tmp, 3);
    g.sound.play('hammer', t.pos);
  }
}

/** Can this worker mend that unit? */
export function canMend(w: Unit, t: Unit) {
  return w.isWorker && w.faction === 'well' && t.team === w.team && wrought(t) && t.hp < t.maxHp;
}

/** A Ward's skin takes the blow first, until it is spent (or its half-minute is up). */
export function soak(u: Unit, amount: number) {
  if (u.game.time > u.wardUntil) {
    u.ward = 0;
    return amount;
  }
  const s = Math.min(u.ward, amount);
  u.ward -= s;
  return amount - s;
}

// ---------------------------------------------------------------------------
// Councillor Ashlar, the Commander

export const ASHLAR = { reach: 5, mend: 3, build: 4, burst: 600, burstReach: 5, dark: 90, rewake: 240, sluiceEvery: 20, sluiceLen: 5, sluiceWide: 2, sluiceHit: 400 };

/** The last councillor starts the game on the field beside the Wellhouse. */
export function wakeAshlar(g: Game, hall: Building) {
  const spot = g.freeTileNear(hall, 'land', new THREE.Vector3(hall.cx, 0, hall.cz + 40));
  if (spot) g.spawnUnit('councillor', hall.team, 'well', spot.x, spot.z);
}

/** Has Ashlar been gone long enough to be re-woken at the Council Seat? */
export function ashlarReady(g: Game, team: Team) {
  return g.time - gridOf(g, team).ashlarFell >= ASHLAR.rewake;
}

/** Ashlar falls and shatters: everything near her is caught in the burst, and her people's grid goes dark while her stone takes her back. */
export function shatter(g: Game, u: Unit) {
  if (u.faction !== 'well' || u.team === NEUTRAL) return;
  const gr = gridOf(g, u.team as Team);
  gr.ashlarFell = g.time;
  gr.darkUntil = g.time + ASHLAR.dark;
  const r = ASHLAR.burstReach * TILE;
  for (const e of g.spatial.query(u.pos.x, u.pos.z, r + 6)) {
    if (e === u || e.dead || (e instanceof Unit && (e.hidden || e.domain === 'air'))) continue;
    if (e.distTo(u.pos.x, u.pos.z) <= r) e.damage(ASHLAR.burst, u);
  }
  for (const t of g.teams()) g.notify(t, t === u.team ? 'Ashlar has shattered: the grid is dark' : 'Councillor Ashlar shatters', t === u.team ? 'bad' : 'good');
  u.aimPoint(tmp);
  if (g.fog.isVisible(u.pos.x, u.pos.z) || u.team === g.localTeam) {
    g.fx.explosion(tmp, 3);
    g.fx.magicBurst(tmp, AETHER, 40);
  }
}

const sluiceAt = new WeakMap<Unit, number>();

/** Sluice Lance: a two-tile jet of raw ley five tiles long, toward the point, that hits everything on the ground in it. */
export function sluice(g: Game, caster: Unit, x: number, z: number) {
  if (g.time - (sluiceAt.get(caster) ?? -1e9) < ASHLAR.sluiceEvery) {
    g.notify(caster.team as Team, 'The sluice is still building pressure', 'warn');
    return false;
  }
  sluiceAt.set(caster, g.time);
  const d = dhypot(x - caster.pos.x, z - caster.pos.z) || 1;
  const ux = (x - caster.pos.x) / d,
    uz = (z - caster.pos.z) / d;
  const len = ASHLAR.sluiceLen * TILE,
    half = (ASHLAR.sluiceWide * TILE) / 2;
  for (const e of sluiceLine(g, caster, ux, uz, len, half)) e.damage(ASHLAR.sluiceHit, caster);
  if (g.fog.isVisible(caster.pos.x, caster.pos.z) || caster.team === g.localTeam)
    for (let s = 0.15; s <= 1; s += 0.2) {
      tmp.set(caster.pos.x + ux * len * s, caster.pos.y + 0.5, caster.pos.z + uz * len * s);
      g.fx.magicBurst(tmp, AETHER, 10);
      g.fx.steam(tmp);
    }
  g.sound.play('boom', caster.pos);
  return true;
}

/** Who a Sluice Lance from `caster` along (ux,uz) would hit: every ground unit in the strip, friend or foe. */
export function sluiceLine(g: Game, caster: Unit, ux: number, uz: number, len = ASHLAR.sluiceLen * TILE, half = (ASHLAR.sluiceWide * TILE) / 2): Unit[] {
  const out: Unit[] = [];
  for (const e of g.spatial.query(caster.pos.x + (ux * len) / 2, caster.pos.z + (uz * len) / 2, len / 2 + half + 2)) {
    if (!(e instanceof Unit) || e === caster || e.dead || e.hidden || e.domain === 'air' || e.key === 'critter') continue;
    const rx = e.pos.x - caster.pos.x,
      rz = e.pos.z - caster.pos.z;
    const along = rx * ux + rz * uz;
    if (along < 0 || along > len || Math.abs(rx * uz - rz * ux) > half + e.radius * 0.5) continue;
    out.push(e);
  }
  return out;
}

const tickT = new WeakMap<Unit, number>();
/** The golem's aether store, which tops up the Undrunk around it. */
const stores = new WeakMap<Unit, number>();
export const GOLEM = { store: 200, give: 4, refill: 2, reach: 3 };

/** Twice a second: Ashlar mends the wrought around her; a golem pours aether into the Undrunk and refills on the grid. */
export function wroughtTick(u: Unit, dt: number) {
  const left = (tickT.get(u) ?? 0) - dt;
  if (left > 0) return void tickT.set(u, left);
  tickT.set(u, 0.5);
  const g = u.game;
  const reach = (u.key === 'councillor' ? ASHLAR.reach : GOLEM.reach) * TILE;
  if (u.key === 'councillor') {
    for (const e of g.spatial.query(u.pos.x, u.pos.z, reach + 1)) {
      if (!(e instanceof Unit) || e === u || e.dead || e.team !== u.team || !wrought(e) || e.hp >= e.maxHp) continue;
      if (dhypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z) > reach) continue;
      e.hp = Math.min(e.maxHp, e.hp + ASHLAR.mend * 0.5);
      if (g.isVisible(e) && Math.random() < 0.3) g.fx.magicMote(e.pos, 'well');
    }
    return;
  }
  let store = stores.get(u) ?? GOLEM.store;
  for (const e of g.spatial.query(u.pos.x, u.pos.z, reach + 1)) {
    if (store < 1) break;
    if (!(e instanceof Unit) || e.dead || e.team !== u.team || e.key !== 'caster' || e.mana >= e.maxMana) continue;
    if (dhypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z) > reach) continue;
    const give = Math.min(store, GOLEM.give * 0.5, e.maxMana - e.mana);
    e.mana += give;
    store -= give;
  }
  if (store < GOLEM.store && onGrid(gridOf(g, u.team as Team), toTile(u.pos.x), toTile(u.pos.z), 1)) store = Math.min(GOLEM.store, store + GOLEM.refill * 0.5);
  stores.set(u, store);
}

// ---------------------------------------------------------------------------
// Spells

/** Ward: every ally in the area soaks the next 60 damage. */
export function ward(g: Game, caster: Unit, x: number, z: number, r: number) {
  for (const e of g.spatial.query(x, z, r + 1)) {
    if (!(e instanceof Unit) || e.dead || e.team !== caster.team || dhypot(e.pos.x - x, e.pos.z - z) > r) continue;
    e.ward = 60;
    e.wardUntil = g.time + 30;
    if (g.isVisible(e)) {
      e.aimPoint(tmp);
      g.fx.magicBurst(tmp, AETHER, 6);
    }
  }
}

/** Siphon: up to 50 aether from every foe caster in the area, into the Undrunk's own store. */
export function siphon(g: Game, caster: Unit, x: number, z: number, r: number) {
  let took = 0;
  for (const e of g.spatial.query(x, z, r + 1)) {
    if (!(e instanceof Unit) || e.dead || e.team === caster.team || e.team === NEUTRAL || !e.maxMana || dhypot(e.pos.x - x, e.pos.z - z) > r) continue;
    const t = Math.min(50, e.mana);
    e.mana -= t;
    took += t;
    if (t && g.isVisible(e)) {
      e.aimPoint(tmp);
      g.fx.magicBurst(tmp, AETHER, 8);
    }
  }
  caster.mana = Math.min(caster.maxMana, caster.mana + took);
  return took;
}

/** Undertow: every foe on the ground in the area is dragged most of the way to its centre. */
export function undertow(g: Game, caster: Unit, x: number, z: number, r: number) {
  tmp.set(x, g.map.heightAt(x, z) + 0.3, z);
  if (g.fog.isVisible(x, z) || caster.team === g.localTeam) g.fx.magicBurst(tmp, AETHER, 24);
  for (const e of g.spatial.query(x, z, r + 1)) {
    if (!(e instanceof Unit) || e.dead || e.hidden || e.team === caster.team || e.team === NEUTRAL || e.domain !== 'land') continue;
    if (dhypot(e.pos.x - x, e.pos.z - z) > r) continue;
    const nx = x + (e.pos.x - x) * 0.25,
      nz = z + (e.pos.z - z) * 0.25;
    if (!g.map.landFree(toTile(nx), toTile(nz))) continue;
    e.pos.set(nx, g.map.heightAt(nx, nz), nz);
    e.path = [];
    e.pathIdx = 0;
  }
}

/** When each side last called the storm (Call the Storm works once every eight minutes). */
const calls = new WeakMap<Game, number[]>();
export const STORM_CALL = { every: 480, lead: 20 };

export function stormCallReady(g: Game, team: Team) {
  return g.time - (calls.get(g)?.[team] ?? -1e9) >= STORM_CALL.every;
}

/** Call the Storm: the next ley storm breaks in twenty seconds, announced to everyone as usual. */
export function callStorm(g: Game, caster: Unit) {
  const team = caster.team as Team;
  if (!stormCallReady(g, team)) return g.notify(team, 'The valves are still resetting', 'warn');
  if (!g.weather.hasten(STORM_CALL.lead)) return g.notify(team, 'A storm is already on its way', 'warn');
  let c = calls.get(g);
  if (!c) calls.set(g, (c = []));
  c[team] = g.time;
  caster.aimPoint(tmp);
  if (g.isVisible(caster)) g.fx.magicBurst(tmp, AETHER, 30);
}

// ---------------------------------------------------------------------------
// The Drawer: fills at free ley stones and at the pools a ley storm leaves, and walks the aether home

export const DRAWER = { load: 100, pool: 10, stone: 4, poolAether: 120, poolsPerSite: 2, maxPools: 16 };

/** The pools on the ground now (each a neutral, non-blocking `puddle` holding its aether in `gold`). */
const pools = new WeakMap<Game, Building[]>();

/** A storm has passed: last storm's pools dry up and new ones lie by every ley stone and well. Only where a Wellwrought side plays. */
export function stormPassed(g: Game) {
  if (!g.players.some((p) => p.faction === 'well')) return;
  for (const b of pools.get(g) ?? []) dry(g, b);
  const out: Building[] = [];
  const sites = g.entities.filter((e): e is Building => e instanceof Building && !e.dead && (e.key === 'leystone' || e.key === 'leywell'));
  for (const s of sites) {
    let n = 0;
    for (let tries = 0; tries < 8 && n < DRAWER.poolsPerSite && out.length < DRAWER.maxPools; tries++) {
      const a = srand() * Math.PI * 2,
        r = 3 + srand() * 3;
      const tx = toTile(s.cx + dcos(a) * r * TILE),
        tz = toTile(s.cz + dsin(a) * r * TILE);
      if (!g.map.landFree(tx, tz) || g.map.hasTree(tx, tz) || out.some((o) => o.tx === tx && o.tz === tz)) continue;
      const b = g.spawnBuilding('puddle', NEUTRAL, 'well', tx, tz, true);
      b.gold = DRAWER.poolAether;
      out.push(b);
      n++;
    }
  }
  pools.set(g, out);
  gens.set(g, (gens.get(g) ?? 0) + 1);
}
/** Counts storms passed, so a Drawer trickling at a stone turns to the fresh pools. */
const gens = new WeakMap<Game, number>();

function dry(g: Game, b: Building) {
  if (b.dead) return;
  b.hp = 0;
  b.dead = true;
  g.deselect(b);
  b.dispose();
}

interface Round {
  load: number;
  src: Building | null;
  home: boolean;
  scan: number;
  repath: number;
  gen: number;
}
const rounds = new WeakMap<Unit, Round>();

/** How much aether a Drawer carries, for the HUD. */
export const drawerLoad = (u: Unit) => rounds.get(u)?.load ?? 0;

/** The nearest pool with aether left, or free ley stones, that the Drawer can walk to. */
function source(g: Game, u: Unit): Building | null {
  let best: Building | null = null,
    bd = 1e9;
  const tx = toTile(u.pos.x),
    tz = toTile(u.pos.z);
  for (const e of g.entities) {
    if (!(e instanceof Building) || e.dead || e.team !== NEUTRAL) continue;
    if (!((e.key === 'puddle' && e.gold > 0) || e.key === 'leystone')) continue;
    // a pool is worth the walk; free stones only trickle
    const d = e.distTo(u.pos.x, u.pos.z) * (e.key === 'puddle' ? 0.5 : 1);
    if (d >= bd || !g.map.landReachable(tx, tz, e.tx, e.tz, e.size)) continue;
    bd = d;
    best = e;
  }
  return best;
}

/** Where the Drawer pours out: the nearest standing Cistern, or a seat of power if it has none. */
function home(g: Game, u: Unit): Building | null {
  let best: Building | null = null,
    bd = 1e9;
  for (const b of g.players[u.team as Team].buildings) {
    if (b.dead || !b.built || !(b.key === 'leywell' || isSeat(b.key))) continue;
    const d = b.distTo(u.pos.x, u.pos.z) * (b.key === 'leywell' ? 1 : 1.5);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}

const beside = (u: Unit, b: Building) => b.distTo(u.pos.x, u.pos.z) <= 1.6 * TILE * 0.75 + u.radius;

function walkTo(g: Game, u: Unit, b: Building, s: Round, dt: number) {
  s.repath -= dt;
  if (u.moving && s.repath > 0) return;
  s.repath = 2;
  u.goTo(b.cx, b.cz, (tx, tz) => b.adjacentTile(tx, tz, 1) && g.map.landFree(tx, tz));
}

/** A Drawer's round (its `draw` order): fill, carry home, pour, go again. */
export function draw(u: Unit, dt: number) {
  const g = u.game;
  let s = rounds.get(u);
  if (!s) rounds.set(u, (s = { load: 0, src: null, home: false, scan: 0, repath: 0, gen: 0 }));
  if (s.home) {
    const h = home(g, u);
    if (!h) return;
    if (!beside(u, h)) return walkTo(g, u, h, s, dt);
    u.path = [];
    const p = g.players[u.team as Team];
    const amt = s.load * p.harvestBonus;
    p.oil += amt;
    p.stats.oil += amt;
    if (u.team === g.localTeam && amt >= 1) {
      u.aimPoint(tmp);
      g.fx.floatText(tmp.setY(tmp.y + 1.2), `+${Math.round(amt)}`, '#8ae8c4');
    }
    s.load = 0;
    s.home = false;
    s.src = null;
    return;
  }
  // new pools after a storm: look again rather than trickle on at the stones
  const gen = gens.get(g) ?? 0;
  if (s.gen !== gen) {
    s.gen = gen;
    if (s.src?.key === 'leystone') {
      s.src = null;
      s.scan = 0;
    }
  }
  if (!s.src || s.src.dead || s.src.team !== NEUTRAL || (s.src.key === 'puddle' && s.src.gold <= 0)) {
    s.src = null;
    s.scan -= dt;
    if (s.scan > 0) return;
    s.scan = 2;
    s.src = source(g, u);
    if (!s.src) {
      // nothing left to fill at: carry home what it has
      if (s.load > 0) s.home = true;
      return;
    }
    s.repath = 0;
  }
  const src = s.src;
  if (!beside(u, src)) return walkTo(g, u, src, s, dt);
  u.path = [];
  u.heading = datan2(src.cx - u.pos.x, src.cz - u.pos.z);
  u.anim.work = (g.time % 0.8) / 0.8;
  let take = Math.min((src.key === 'puddle' ? DRAWER.pool : DRAWER.stone) * dt, DRAWER.load - s.load);
  if (src.key === 'puddle') {
    take = Math.min(take, src.gold);
    src.gold -= take;
    if (src.gold <= 0) dry(g, src);
  }
  s.load += take;
  if (g.isVisible(u) && Math.random() < dt * 3) {
    src.aimPoint(tmp);
    g.fx.magicMote(tmp, 'well');
  }
  if (s.load >= DRAWER.load - 1e-6) {
    u.anim.work = -1;
    s.home = true;
    s.repath = 0;
  }
}

/** Cisterns set to refine (the `refine` command): gold in, aether out, every economy tick. */
const refining = new WeakSet<Building>();
export const isRefining = (b: Building) => refining.has(b);
export function setRefining(b: Building, on: boolean) {
  if (b.key !== 'leywell' || b.faction !== 'well') return 'Only a Cistern refines';
  if (on) refining.add(b);
  else refining.delete(b);
  return null;
}
/** Each economy tick (`step` seconds): every refining Cistern takes its gold and pours its aether, while the gold lasts. */
export function refine(g: Game, step: number) {
  for (const p of g.players) {
    if (p.faction !== 'well') continue;
    for (const b of p.buildings) {
      if (b.dead || !b.built || !refining.has(b)) continue;
      const gold = REFINE.gold * step;
      if (p.gold < gold) break;
      p.gold -= gold;
      p.oil += REFINE.aether * step;
      p.stats.oil += REFINE.aether * step;
    }
  }
}
