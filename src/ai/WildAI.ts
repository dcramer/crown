/**
 * How a good player plays the Thornwild (docs/AI.md, docs/factions/thornwild.md): the ambush in the woods.
 * Groves on every vein and ley stone it reaches; an army that waits hidden in a deep wood between the
 * homes and strikes at dusk and dawn; raids from the trees; the Green Warden waking the wood, druids
 * rooting clumps and walling off an advance with thickets, Old Rowan cloaking the last pushes.
 */
import { DAY, dayPos } from '../core/Weather';
import { isSeat, GROVE, SPELLS, buildingDef, type BuildingKey, NEUTRAL } from '../core/defs';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { grovesAt, treesNear } from '../core/Wild';
import { dhypot } from '../core/dmath';
import { Plan, type Pt } from './People';

export class WildPlan extends Plan {
  override share = 0.62;
  private rallyAt: Pt | null = null;
  private rallyT = -1e9;
  private wardenFell = -1e9;

  /** A deep patch of wood between home and the enemy: where the army waits, unseen, and falls back to. */
  override rally(hall: Building, enemy: Pt): Pt {
    if (this.g.time - this.rallyT >= 60) {
      this.rallyT = this.g.time;
      const dx = enemy.x - hall.cx,
        dz = enemy.z - hall.cz;
      const d = dhypot(dx, dz) || 1;
      this.rallyAt = this.woodNear(hall.cx + (dx / d) * 22, hall.cz + (dz / d) * 22, 14, hall);
    }
    return this.rallyAt ?? super.rally(hall, enemy);
  }
  /** Waiting in the woods is the plan: hidden, between the foe and home. */
  override holding() {
    return this.rallyAt !== null;
  }

  /**
   * Twilight belongs to the Thornwild: they go at dusk and dawn outnumbered, wait for it when it's close,
   * and otherwise strike at their share (from hiding, with roots and woken trees).
   */
  override pushShare() {
    const ph = this.g.phase;
    if (ph === 'dusk' || ph === 'dawn') return this.share * 0.75;
    const p = dayPos(this.g.time);
    const until = ph === 'day' ? DAY.day - p : DAY.day + DAY.dusk + DAY.night - p;
    return until < 80 ? this.share * 1.6 : this.share;
  }

  override reserve() {
    return this.wardenDue() ? 900 : 0;
  }
  private wardenDue() {
    return this.p.has('keep') && !this.count('warden') && this.g.time - this.wardenFell > 240;
  }
  override onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'warden' && e.team === this.p.team) this.wardenFell = this.g.time;
  }

  override economy() {
    const hall = this.core.hall();
    if (hall) this.plantGroves(hall);
  }

  override think(spells: boolean) {
    const p = this.p;
    if (this.wardenDue() && p.gold >= 900 && p.oil >= 100) this.train('warden');
    this.rowan();
    if (spells) this.spells(this.core.hall());
  }

  /** The deepest reachable wood tile within `r` tiles of a point (null if there is no wood). */
  woodNear(x: number, z: number, r: number, from: { cx: number; cz: number } | Pt): Pt | null {
    const m = this.g.map;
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
        const deep = treesNear(this.g, tx - 1, tz - 1, 3, 1);
        const s = deep * 2 - dhypot(dx, dz) * 0.8;
        if (s > bs) {
          bs = s;
          best = { x: tc(tx), z: tc(tz) };
        }
      }
    return best;
  }

  /** Plant groves beside our works and wells, and beside free veins and stones near home. */
  private plantGroves(hall: Building) {
    const p = this.p,
      g = this.g;
    if (p.units.some((u) => !u.dead && u.order.type === 'build' && u.order.key === 'grove')) return;
    // the first Hunting Lodge comes first: a grove that wins the race for its builder and gold puts the first soldier back a minute
    if (!p.buildings.some((b) => !b.dead && b.key === 'barracks')) return;
    const def = buildingDef(p.faction, 'grove');
    if (!this.core.canSpend(def.cost)) return;
    const have = p.buildings.filter((b) => !b.dead && b.key === 'grove').length;
    const works = p.buildings.filter((b) => !b.dead && (b.key === 'mineworks' || b.key === 'leywell')).length;
    if (have >= Math.min(8, 2 + works)) return;
    const foes = g.foes(p.team).map((t) => g.players[t]);
    const sites = g.entities
      .filter((e): e is Building => e instanceof Building && !e.dead && (((e.key === 'mineworks' || e.key === 'leywell') && e.team === p.team) || ((e.key === 'goldmine' || e.key === 'leystone') && e.team === NEUTRAL)))
      .filter((s) => s.distTo(hall.cx, hall.cz) < 80 && !foes.some((f) => this.core.intel.buildingsOf(f.team).some((b) => (b.def.weapon || isSeat(b.key)) && b.distTo(s.cx, s.cz) < 30)))
      .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz));
    for (const s of sites) {
      if (grovesAt(g, p.team, s) >= GROVE.perSite) continue;
      const spot = this.core.findSpot('grove', s.cx, s.cz, 2, GROVE.reach + 1);
      if (spot && this.core.assignBuilder('grove', spot)) return;
    }
  }

  /** The Warden, the druids and the Wild Hunters use what they know. */
  private spells(hall: Building | undefined) {
    const g = this.g,
      p = this.p;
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
          const hurt = p.units.find((a) => !a.dead && !a.hidden && a.domain === 'land' && a.hp < a.maxHp * 0.6 && dhypot(a.pos.x - u.pos.x, a.pos.z - u.pos.z) < 12 && this.allies(a.pos, 2.4 * TILE) >= 3);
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
    const g = this.g;
    const near = g.foes(this.p.team).flatMap((t) => this.core.intel.unitsOf(t)).filter((e) => !e.dead && !e.hidden && !e.isWorker && e.domain === 'land' && hall.distTo(e.pos.x, e.pos.z) < 45);
    if (near.length < 5) return false;
    const cx = near.reduce((s, e) => s + e.pos.x, 0) / near.length,
      cz = near.reduce((s, e) => s + e.pos.z, 0) / near.length;
    const dx = hall.cx - cx,
      dz = hall.cz - cz,
      d = dhypot(dx, dz) || 1;
    if (d < 12) return false;
    const x = cx + (dx / d) * 7,
      z = cz + (dz / d) * 7;
    if (dhypot(x - u.pos.x, z - u.pos.z) > 9 * TILE || toTile(x) < 1 || toTile(z) < 1 || toTile(x) >= N - 1 || toTile(z) >= N - 1) return false;
    u.command({ type: 'cast', spell: 'thicket', x, z });
    return true;
  }

  private allies(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && this.g.allied(e.team, this.p.team) && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  private foes(at: Pt, r: number, team: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && !this.g.allied(e.team, team) && e.team !== NEUTRAL && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  /** Old Rowan, called at the Mother Tree, gathers a far band to a fight; hurt Stoneroots eat a tree. */
  private rowan() {
    const p = this.p,
      g = this.g;
    const rowan = p.units.find((u) => !u.dead && u.key === 'rowan');
    if (!rowan) {
      if (p.has('castle') && p.gold >= 2300 && p.oil >= 550 && !this.count('rowan')) this.train('rowan');
    } else if (rowan.mana >= g.manaCost(SPELLS.recall.mana) && rowan.order.type !== 'cast') {
      // facing foes it has seen, Rowan gathers a band that is far off (never a band out on a push: that stalled games)
      const foes = g.foes(rowan.team).reduce((n: number, t) => n + this.core.intel.armyOf(t).filter((e) => !e.dead && e.distTo(rowan.pos.x, rowan.pos.z) <= 10 * TILE).length, 0) >= 6;
      const far = p.units.filter((u) => !u.dead && u.woods && !u.isWorker && !this.core.committed(u) && u.distTo(rowan.pos.x, rowan.pos.z) > 20 * TILE);
      if (foes && far.length >= 6) {
        const x = far.reduce((s, u) => s + u.pos.x, 0) / far.length,
          z = far.reduce((s, u) => s + u.pos.z, 0) / far.length;
        rowan.command({ type: 'cast', spell: 'recall', x, z });
      }
    }
    for (const u of p.units) {
      if (u.dead || u.key !== 'siege' || u.hp >= u.maxHp * 0.5 || u.mana < g.manaCost(SPELLS.eattree.mana) || u.order.type === 'cast') continue;
      const tx = Math.floor(u.pos.x / TILE),
        tz = Math.floor(u.pos.z / TILE);
      let tree: [number, number] | null = null;
      for (let dz = -1; dz <= 1 && !tree; dz++) for (let dx = -1; dx <= 1 && !tree; dx++) if (g.map.hasTree(tx + dx, tz + dz)) tree = [tx + dx, tz + dz];
      if (tree) u.command({ type: 'cast', spell: 'eattree', x: (tree[0] + 0.5) * TILE, z: (tree[1] + 0.5) * TILE });
    }
  }
}
