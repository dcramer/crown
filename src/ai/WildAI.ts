/**
 * How the computer plays the Thornwild, beside the shared AI (AI.ts calls in at a few points):
 * groves on every vein and ley stone it can reach, armies that gather hidden in the woods and
 * strike at dusk and dawn, the Green Warden waking the trees, druids rooting clumps of foes and
 * walling off an advance with thickets.
 */
import { Game } from '../core/Game';
import { DAY, dayPos } from '../core/Weather';
import type { Player } from '../core/Player';
import { isSeat, GROVE, buildingDef, type BuildingKey, NEUTRAL } from '../core/defs';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { grovesAt, treesNear } from '../core/Wild';

type Pt = { x: number; z: number };

export class WildPlan {
  private rallyAt: Pt | null = null;
  private rallyT = -1e9;

  constructor(
    private game: Game,
    private player: Player,
  ) {}

  /** A deep patch of wood between home and the enemy: where new troops wait, unseen. */
  rally(hall: Building, enemy: Pt): Pt | null {
    if (this.game.time - this.rallyT < 60) return this.rallyAt;
    this.rallyT = this.game.time;
    const dx = enemy.x - hall.cx,
      dz = enemy.z - hall.cz;
    const d = Math.hypot(dx, dz) || 1;
    this.rallyAt = this.woodNear(hall.cx + (dx / d) * 22, hall.cz + (dz / d) * 22, 14, hall);
    return this.rallyAt;
  }

  /** The deepest reachable wood tile within `r` tiles of a point (null if there is no wood). */
  woodNear(x: number, z: number, r: number, from: { cx: number; cz: number } | Pt): Pt | null {
    const m = this.game.map;
    const cx = toTile(x),
      cz = toTile(z);
    const fx = 'cx' in from ? from.cx : from.x,
      fz = 'cz' in from ? from.cz : from.z;
    let best: Pt | null = null,
      bs = -1e9;
    for (let dz = -r; dz <= r; dz += 2)
      for (let dx = -r; dx <= r; dx += 2) {
        const tx = cx + dx,
          tz = cz + dz;
        if (!m.hasTree(tx, tz) || !m.woodFree(tx, tz)) continue;
        if (!m.landReachable(toTile(fx), toTile(fz), tx, tz, 1)) continue;
        // deep woods hide a crowd; nearer the aim point is better
        const deep = treesNear(this.game, tx - 1, tz - 1, 3, 1);
        const s = deep * 2 - Math.hypot(dx, dz) * 0.8;
        if (s > bs) {
          bs = s;
          best = { x: tc(tx), z: tc(tz) };
        }
      }
    return best;
  }

  /** Where a wave gathers before it strikes: woods some way short of the target, on our side. */
  stagePoint(dest: Pt, from: Pt): Pt | null {
    const dx = from.x - dest.x,
      dz = from.z - dest.z;
    const d = Math.hypot(dx, dz);
    if (d < 110) return null;
    // far enough back that the foe's seat and towers don't pick the wave off while it gathers
    const at = this.woodNear(dest.x + (dx / d) * 70, dest.z + (dz / d) * 70, 12, from);
    const foe = this.game.players[1 - this.player.team];
    if (at && foe.buildings.some((b) => !b.dead && (b.def.seat || b.def.weapon) && b.distTo(at.x, at.z) < 50)) return null;
    return at;
  }

  /**
   * Twilight belongs to the Thornwild: a wave that is ready close to dusk or dawn waits for it,
   * and one that is nearly ready at twilight goes anyway. Returns a multiplier on the wave's size.
   */
  waveNeed(): number {
    const D = DAY;
    const p = dayPos(this.game.time);
    const ph = this.game.phase;
    if (ph === 'dusk' || ph === 'dawn') return 0.75;
    const until = ph === 'day' ? D.day - p : D.day + D.dusk + D.night - p;
    return until < 80 ? 1.6 : 1;
  }

  /**
   * The share of the foe's army a wave must match before it goes. The Thornwild fight outnumbered:
   * they strike from hiding, with roots and woken trees, and are quickest at dusk and dawn.
   */
  matchShare(): number {
    const ph = this.game.phase;
    return ph === 'dusk' || ph === 'dawn' ? 0.55 : 0.7;
  }

  /** Plant groves beside our works and wells, and beside free veins and stones near home. */
  plantGroves(hall: Building, spend: (c: { gold: number; lumber: number; oil: number }) => boolean, findSpot: (k: BuildingKey, x: number, z: number, minR: number, maxR: number) => [number, number] | null, assign: (k: BuildingKey, spot: [number, number]) => boolean) {
    const p = this.player,
      g = this.game;
    if (p.units.some((u) => !u.dead && u.order.type === 'build' && u.order.key === 'grove')) return;
    const def = buildingDef(p.faction, 'grove');
    if (!spend(def.cost)) return;
    const have = p.buildings.filter((b) => !b.dead && b.key === 'grove').length;
    const works = p.buildings.filter((b) => !b.dead && (b.key === 'mineworks' || b.key === 'leywell')).length;
    if (have >= Math.min(8, 2 + works)) return;
    const foe = g.players[1 - p.team];
    const sites = g.entities
      .filter((e): e is Building => e instanceof Building && !e.dead && (((e.key === 'mineworks' || e.key === 'leywell') && e.team === p.team) || ((e.key === 'goldmine' || e.key === 'leystone') && e.team === NEUTRAL)))
      .filter((s) => s.distTo(hall.cx, hall.cz) < 80 && !foe.buildings.some((b) => !b.dead && (b.def.weapon || isSeat(b.key)) && b.distTo(s.cx, s.cz) < 30))
      .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz));
    for (const s of sites) {
      if (grovesAt(g, p.team, s) >= GROVE.perSite) continue;
      const spot = findSpot('grove', s.cx, s.cz, 2, GROVE.reach + 1);
      if (spot && assign('grove', spot)) return;
    }
  }

  /** The Warden, the druids and the Wild Hunters use what they know. */
  spells(hall: Building | undefined) {
    const g = this.game,
      p = this.player;
    for (const u of p.units) {
      if (u.dead || u.hidden || u.order.type === 'cast') continue;
      if (u.key === 'warden' && u.mana >= g.manaCost(100)) {
        const foe = g.findTarget(u, 8 * TILE, false, true);
        if (!foe) continue;
        // wake the wood where it is thickest: around her, or around the foe
        const here = treesNear(g, toTile(u.pos.x) - 3, toTile(u.pos.z) - 3, 7, 1);
        const there = treesNear(g, toTile(foe.pos.x) - 3, toTile(foe.pos.z) - 3, 7, 1);
        if (Math.max(here, there) < 2) continue;
        const at = there > here && foe.distTo(u.pos.x, u.pos.z) < 7 * TILE ? foe.pos : u.pos;
        u.command({ type: 'cast', spell: 'awaken', x: at.x, z: at.z });
      } else if (u.key === 'caster' || (u.key === 'cavalry' && u.maxMana)) {
        if (u.key === 'caster' && p.researched.has('spell3') && u.mana >= g.manaCost(110)) {
          // mend a hurt knot of our own
          const hurt = p.units.find((a) => !a.dead && !a.hidden && a.domain === 'land' && a.hp < a.maxHp * 0.6 && Math.hypot(a.pos.x - u.pos.x, a.pos.z - u.pos.z) < 12 && this.allies(a.pos, 2.4 * TILE) >= 3);
          if (hurt) {
            u.command({ type: 'cast', spell: 'wildgrowth', x: hurt.pos.x, z: hurt.pos.z });
            continue;
          }
        }
        if (u.key === 'caster' && hall && p.researched.has('spell2') && u.mana >= g.manaCost(80) && this.thicketHome(u, hall)) continue;
        if (u.mana < g.manaCost(70)) continue;
        const foe = g.findTarget(u, 8 * TILE, false, true);
        if (foe instanceof Unit && (this.foes(foe.pos, 1.8 * TILE, u.team) >= 3 || foe.key === 'cavalry' || foe.key === 'siege')) u.command({ type: 'cast', spell: 'entangle', x: foe.pos.x, z: foe.pos.z });
      }
    }
  }

  /** An enemy column closing on the hall: grow a thicket across its way. */
  private thicketHome(u: Unit, hall: Building) {
    const g = this.game;
    const near = g.players[1 - this.player.team].units.filter((e) => !e.dead && !e.hidden && !e.isWorker && e.domain === 'land' && hall.distTo(e.pos.x, e.pos.z) < 45);
    if (near.length < 5) return false;
    const cx = near.reduce((s, e) => s + e.pos.x, 0) / near.length,
      cz = near.reduce((s, e) => s + e.pos.z, 0) / near.length;
    const dx = hall.cx - cx,
      dz = hall.cz - cz,
      d = Math.hypot(dx, dz) || 1;
    if (d < 12) return false;
    const x = cx + (dx / d) * 7,
      z = cz + (dz / d) * 7;
    if (Math.hypot(x - u.pos.x, z - u.pos.z) > 9 * TILE || toTile(x) < 1 || toTile(z) < 1 || toTile(x) >= N - 1 || toTile(z) >= N - 1) return false;
    u.command({ type: 'cast', spell: 'thicket', x, z });
    return true;
  }

  private allies(at: Pt, r: number) {
    return this.game.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team === this.player.team && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  private foes(at: Pt, r: number, team: number) {
    return this.game.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team !== team && e.team !== NEUTRAL && Math.hypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
}
