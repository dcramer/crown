/**
 * The Supreme Council's assist (docs/factions/wellwrought.md, stage 2): an Ingeneer sent to a friendly factory
 * stands beside it and its queue runs faster, half its own pace again for each helper (four at most). One sent to
 * another Ingeneer copies its task, the site it raises or the factory it helps, and otherwise keeps close.
 * (Assisting a site is the build order itself: Unit.updateBuild, Lionguard.assistColossus.)
 */
import type { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import type { Team } from './defs';
import { assistColossus } from './Lionguard';
import { datan2, dhypot } from './dmath';
import { TILE } from '../world/GameMap';
import { count, defineUsage } from './usage';

export const ASSIST = { rate: 0.5, most: 4 };

const USE = {
  factory: defineUsage({ id: 'factory.assisted', about: 'Ingeneer-seconds spent speeding a factory’s queue', people: 'well', min: 20, after: 12 }),
};

/** May this Ingeneer assist that: a friendly built factory, or another Ingeneer? */
export function canAssist(u: Unit, t: Entity) {
  if (u.faction !== 'well' || !u.isWorker || t === u || t.dead || t.team !== u.team) return false;
  if (t instanceof Building) return t.built && !!(t.def.trains?.length || t.def.researches?.length);
  return t.kind === 'unit' && (t as Unit).isWorker && t.faction === 'well';
}

/** Each factory's helpers this step (the step's time stamps it), to cap them. */
const helpers = new WeakMap<Building, { t: number; n: number }>();
const repath = new WeakMap<Unit, number>();

/** The `assist` order's step. */
export function assist(u: Unit, dt: number) {
  const o = u.order as { type: 'assist'; target: Building | Unit };
  const t = o.target;
  if (!canAssist(u, t)) {
    u.anim.work = -1;
    return u.idle();
  }
  if (t instanceof Building) return speed(u, t, dt);
  // another Ingeneer: what it raises or helps, we do too
  const to = t.order;
  if (to.type === 'build') {
    const site = u.game.siteAt(to.tx, to.tz, u.team as Team);
    if (site && !site.built) return raise(u, site, dt);
  } else if (to.type === 'assist' && to.target instanceof Building && canAssist(u, to.target)) return speed(u, to.target, dt);
  u.anim.work = -1;
  if (dhypot(t.pos.x - u.pos.x, t.pos.z - u.pos.z) > 3 * TILE && due(u, dt)) u.goTo(t.pos.x, t.pos.z);
}

/** Beside the factory, its queue runs on. */
function speed(u: Unit, b: Building, dt: number) {
  if (!beside(u, b, dt)) return;
  const g = u.game;
  let h = helpers.get(b);
  if (!h || h.t !== g.time) helpers.set(b, (h = { t: g.time, n: 0 }));
  if (h.n >= ASSIST.most || !b.queue.length) {
    u.anim.work = -1;
    return;
  }
  h.n++;
  b.assistQueue(dt * ASSIST.rate);
  u.anim.work = (g.time % 0.8) / 0.8;
  count(g, u.team, USE.factory, dt);
}

/** Beside the site, it rises (as a second hand on a build order does). */
function raise(u: Unit, b: Building, dt: number) {
  if (!beside(u, b, dt)) return;
  if (assistColossus(b, dt)) u.anim.work = (u.game.time % 0.8) / 0.8;
}

/** Walk up to the building, then face it: true once there. */
function beside(u: Unit, b: Building, dt: number) {
  if (!u.nearBuilding(b)) {
    if (due(u, dt)) u.goAdjacent(b);
    return false;
  }
  if (u.path.length) u.path = [];
  u.heading = datan2(b.cx - u.pos.x, b.cz - u.pos.z);
  return true;
}

/** Time to look for a path again (a second apart, and only when stopped)? */
function due(u: Unit, dt: number) {
  if (u.moving) return false;
  const left = (repath.get(u) ?? 0) - dt;
  repath.set(u, left > 0 ? left : 1);
  return left <= 0;
}
