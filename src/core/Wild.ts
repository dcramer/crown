/**
 * The Thornwild's mechanics, kept apart from the shared systems that call into them:
 * living buildings that grow and heal, groves, the druids' thicket and entangle, the Briar Ward's
 * roots, the Green Warden waking the trees, and twilight.
 */
import * as THREE from 'three';
import { GROVE, type Team } from './defs';
import type { Game } from './Game';
import { Building } from '../entities/Building';
import { Unit } from '../entities/Unit';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { srand } from './rng';
import { datan2, dhypot } from './dmath';

const tmp = new THREE.Vector3();
const GREEN: [number, number, number] = [1.2, 4, 0.9];

/** Dusk and dawn belong to the Thornwild: they move faster and see further. */
export function twilight(g: Game) {
  const ph = g.phase;
  return ph === 'dusk' || ph === 'dawn';
}

/** Trees within `r` tiles of a footprint's edge. */
export function treesNear(g: Game, tx: number, tz: number, size: number, r: number) {
  let n = 0;
  for (let z = tz - r; z < tz + size + r; z++) for (let x = tx - r; x < tx + size + r; x++) if (g.map.hasTree(x, z)) n++;
  return n;
}

/**
 * A planted building grows by itself: a little slower than a worker would raise it out in the open,
 * up to half again as fast at the edge of a wood.
 */
export function growthRate(b: Building) {
  return 0.8 + Math.min(0.8, treesNear(b.game, b.tx, b.tz, b.size, 3) * 0.035);
}

/** A grown Thornwild building mends itself once it has been left alone for a few seconds. */
export const HEAL = { rate: 0.006, after: 6 };

// ---------------------------------------------------------------------------
// Groves

/** The vein, works, ley stones or well a grove at (tx,tz) would feed on, if one is within reach. */
export function groveSite(g: Game, tx: number, tz: number, size = 2): Building | null {
  let best: Building | null = null,
    bd = 1e9;
  for (const e of g.spatial.query(tc(tx) + size, tc(tz) + size, (GROVE.reach + 4) * TILE)) {
    if (!(e instanceof Building) || e.dead) continue;
    if (e.key !== 'goldmine' && e.key !== 'mineworks' && e.key !== 'leystone' && e.key !== 'leywell') continue;
    if (e.key === 'goldmine' && e.gold <= 0) continue; // a spent vein feeds nothing
    // footprint-to-footprint gap in tiles
    const gx = Math.max(e.tx - (tx + size), tx - (e.tx + e.size), 0),
      gz = Math.max(e.tz - (tz + size), tz - (e.tz + e.size), 0);
    const d = Math.max(gx, gz);
    if (d <= GROVE.reach && d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/** Groves of `team` already feeding on a site. */
export function grovesAt(g: Game, team: Team, site: Building, except?: Building) {
  return g.players[team].buildings.filter((b) => b !== except && !b.dead && b.key === 'grove' && groveSite(g, b.tx, b.tz) === site).length;
}

export function canPlantGrove(g: Game, team: Team, tx: number, tz: number) {
  if (g.players[team].faction !== 'wild') return false;
  const site = groveSite(g, tx, tz);
  return !!site && grovesAt(g, team, site) < GROVE.perSite;
}

/** What a standing grove pays per second. */
export function groveYield(b: Building): { gold: number; oil: number } {
  const site = groveSite(b.game, b.tx, b.tz);
  if (!site) return { gold: 0, oil: 0 };
  return site.key === 'goldmine' || site.key === 'mineworks' ? { gold: GROVE.gold, oil: 0 } : { gold: 0, oil: GROVE.oil };
}

// ---------------------------------------------------------------------------
// Spells and roots

/** Hold a land unit in place. */
export function root(u: Unit, seconds: number) {
  if (u.dead || u.domain !== 'land') return;
  u.rootedUntil = Math.max(u.rootedUntil, u.game.time + seconds);
  u.path = [];
}

/** Entangle: roots burst up under every foe in the area. */
export function entangle(g: Game, caster: Unit, x: number, z: number, r: number) {
  tmp.set(x, 0.4, z);
  if (g.fog.isVisible(x, z) || caster.team === g.localTeam) g.fx.magicBurst(tmp, GREEN, 26);
  for (const e of g.spatial.query(x, z, r + 2)) {
    if (!(e instanceof Unit) || e.dead || e.hidden || g.allied(e.team, caster.team) || e.domain !== 'land' || e.key === 'critter') continue;
    if (dhypot(e.pos.x - x, e.pos.z - z) > r) continue;
    root(e, 4);
    e.damage(10, caster);
    e.aimPoint(tmp);
    if (g.isVisible(e)) g.fx.magicBurst(tmp, GREEN, 6);
  }
}

/** Thicket: a short-lived wall of thorns over open ground (bridges included) around a point. */
export function growThicket(g: Game, caster: Unit, x: number, z: number, r: number) {
  const ctx = toTile(x),
    ctz = toTile(z);
  const R = Math.ceil(r);
  let n = 0;
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      if (dhypot(dx, dz) > r) continue;
      const tx = ctx + dx,
        tz = ctz + dz;
      const m = g.map;
      if (!m.isLandTile(tx, tz) || m.hasTree(tx, tz) || m.occupied[tz * N + tx]) continue;
      // never close over anyone standing there
      if (g.spatial.query(tc(tx), tc(tz), 2).some((e) => e instanceof Unit && !e.dead && !e.hidden && e.domain === 'land' && toTile(e.pos.x) === tx && toTile(e.pos.z) === tz)) continue;
      const b = g.spawnBuilding('thicket', caster.team as Team, 'wild', tx, tz, true);
      b.expireAt = g.time + 25 + srand() * 2;
      n++;
    }
  tmp.set(x, 0.5, z);
  if (n && (g.fog.isVisible(x, z) || caster.team === g.localTeam)) g.fx.magicBurst(tmp, GREEN, 20);
  return n;
}

/** Wake the Wood: up to four trees near the point step out and fight for a while. */
export function awaken(g: Game, caster: Unit, x: number, z: number, r: number) {
  const ctx = toTile(x),
    ctz = toTile(z);
  const R = Math.ceil(r);
  const trees: [number, number, number][] = [];
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      const d = dhypot(dx, dz);
      if (d <= r && g.map.hasTree(ctx + dx, ctz + dz) && !g.map.occupied[(ctz + dz) * N + ctx + dx]) trees.push([ctx + dx, ctz + dz, d + srand()]);
    }
  trees.sort((a, b) => a[2] - b[2]);
  const woke = trees.slice(0, 4);
  for (const [tx, tz] of woke) {
    const t = g.spawnUnit('treant', caster.team as Team, 'wild', tc(tx), tc(tz), datan2(x - tc(tx), z - tc(tz)));
    t.aimPoint(tmp);
    if (g.isVisible(t)) g.fx.magicBurst(tmp, GREEN, 14);
  }
  return woke.length;
}
