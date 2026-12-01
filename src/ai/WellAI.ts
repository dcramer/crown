/**
 * How a good player plays the Wellwrought (docs/AI.md, docs/factions/wellwrought.md): the storm hammer.
 * A well on every ley stone it can hold (they are supply, aether and the grid's roots; the economy claims
 * them), conduits laid out ahead of the buildings that need them, Tenders mending the wrought between
 * fights, a few heavy wrought that wait at home for a ley storm and strike in it, Ashlar kept home building
 * (and re-woken when she falls), and the Undrunk warding, siphoning and pulling foes into a knot.
 */
import { buildingDef, NEUTRAL, type BuildingKey, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import { TILE } from '../world/GameMap';
import { ashlarReady, canMend, chained, isRefining, liveNodes, needsPower, sluiceLine, stormCallReady, wrought } from '../core/Well';
import { srand } from '../core/rng';
import { dcos, dhypot, dsin } from '../core/dmath';
import { Plan, type Pt } from './People';

export class WellPlan extends Plan {
  override tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['workshop', 1], ['barracks', 2], ['tower', 1], ['arcane', 1], ['tower', 2], ['barracks', 3]];
  override share = 0.6;
  override raiders = 3;

  /** Few and heavy: the line, the Spouts behind it, Striders, Ley Lances; Golems from the pit. */
  override mix(b: Building): [UnitKey, number][] {
    if (b.key === 'workshop') return this.count('golem') < 1 + Math.floor(this.core.pushes / 3) ? [['golem', 1]] : [];
    const out = super.mix(b);
    for (const o of out) if (o[0] === 'ranged') o[1] = 5;
    return out;
  }

  /** The army waits for a ley storm: Overcharge makes a small army a big one. Ashlar calls one when it's ready. */
  override pushShare() {
    return this.g.storm === 'calm' ? this.share : this.share * 0.65;
  }
  override holding() {
    return this.g.storm === 'calm';
  }

  override owns(u: Unit) {
    return u.key === 'councillor';
  }

  override think(spells: boolean) {
    this.raise();
    if (spells) this.spells();
  }

  /** Conduits out ahead of the buildings that need the grid, and Tenders mending the wrought. */
  override economy() {
    const hall = this.core.hall();
    if (!hall) return;
    this.refine();
    this.extendGrid(hall);
    this.mend(hall);
    // Ashlar is the Commander: she clears the pack off the next ley stone (her lance takes two wargs at once),
    // comes home hurt, and otherwise stays home out of the foe's fights
    const ashlar = this.ashlar();
    if (!ashlar) return;
    const site = this.core.guardedSite();
    const far = hall.distTo(ashlar.pos.x, ashlar.pos.z) > 14;
    if (ashlar.hp < ashlar.maxHp * 0.5) {
      if (ashlar.order.type !== 'move' && far) ashlar.command({ type: 'move', x: hall.cx, z: hall.cz + hall.size * TILE * 0.5 + 4 });
    } else if (site && ashlar.hp > ashlar.maxHp * 0.8 && ashlar.order.type === 'idle' && site.distTo(hall.cx, hall.cz) < 70 * TILE) ashlar.command({ type: 'attackMove', x: site.cx, z: site.cz });
    else if (ashlar.order.type === 'idle' && far) ashlar.command({ type: 'move', x: hall.cx + (srand() - 0.5) * 6, z: hall.cz + hall.size * TILE * 0.5 + 4 });
  }

  /** Gold over what's held back is refined into aether at every Cistern; below it, they stop. */
  private refine() {
    const p = this.p;
    const surplus = p.gold > 1500 && this.core.canSpend({ gold: 1500, lumber: 0, oil: 0 });
    for (const b of p.buildings)
      if (!b.dead && b.built && b.key === 'leywell' && isRefining(b) !== surplus) this.g.apply(p.team, { k: 'refine', b: b.id, on: surplus ? 1 : 0 });
  }

  private ashlar() {
    return this.p.units.find((u) => !u.dead && u.key === 'councillor');
  }

  private extendGrid(hall: Building) {
    const p = this.p,
      g = this.g;
    if (p.units.some((u) => !u.dead && u.order.type === 'build' && u.order.key === 'conduit')) return;
    const have = p.buildings.filter((b) => !b.dead && b.key === 'conduit').length;
    const need = p.buildings.filter((b) => !b.dead && needsPower(b.key)).length;
    if (have >= Math.min(10, 2 + Math.floor(need / 2)) || !this.core.canSpend(buildingDef(p.faction, 'conduit').cost)) return;
    const near = liveNodes(g, p.team).filter((n) => n.distTo(hall.cx, hall.cz) < 36);
    if (!near.length) return;
    for (let i = 0; i < 6; i++) {
      // step out from a live node into open ground: a conduit just short of its reach widens the grid most
      const n = near[Math.floor(srand() * near.length)];
      const a = srand() * Math.PI * 2;
      const spot = this.core.findSpot('conduit', n.cx + dcos(a) * 7 * TILE, n.cz + dsin(a) * 7 * TILE, 0, 2);
      if (!spot || !chained(g, p.team, spot[0], spot[1])) continue;
      // Ashlar lays the grid when she is free: she builds four times as fast
      const ashlar = this.ashlar();
      if (ashlar && ashlar.order.type === 'idle') ashlar.command({ type: 'build', key: 'conduit', tx: spot[0], tz: spot[1] });
      else if (!this.core.assignBuilder('conduit', spot)) continue;
      return;
    }
  }

  /** Idle Tenders at home mend the hurt wrought around the hall. */
  private mend(hall: Building) {
    const p = this.p;
    const hurt = p.units.filter((u) => !u.dead && !u.hidden && wrought(u) && u.hp < u.maxHp * 0.8 && hall.distTo(u.pos.x, u.pos.z) < 40);
    if (!hurt.length) return;
    const menders = new Map<Unit, number>();
    for (const w of p.units) if (!w.dead && w.order.type === 'mend') menders.set(w.order.target, (menders.get(w.order.target) ?? 0) + 1);
    for (const w of p.units) {
      if (w.dead || w.hidden || !w.isWorker || w.order.type !== 'idle') continue;
      const t = hurt.filter((u) => (menders.get(u) ?? 0) < 2 && canMend(w, u)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (!t) return;
      w.command({ type: 'mend', target: t });
      menders.set(t, (menders.get(t) ?? 0) + 1);
    }
  }

  /** Drawers for the aether (more as gold piles up), and Ashlar re-woken at the Council Seat. */
  private raise() {
    const p = this.p;
    const wells = p.buildings.filter((b) => !b.dead && b.built && b.key === 'leywell').length;
    // gold buys them little else: every 2000 banked is another Drawer on the stones
    const want = Math.min(8, Math.max(1, Math.ceil(wells / 2) + Math.floor(p.gold / 2000)));
    if (this.count('drawer') < want && p.gold >= 900) this.train('drawer');
    const ashlar = p.units.some((u) => !u.dead && u.key === 'councillor') || p.buildings.some((b) => b.queue.some((q) => q.key === 'councillor'));
    if (!ashlar && ashlarReady(this.g, p.team)) {
      const seat = p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('councillor') && b.queue.length === 0);
      if (seat) seat.enqueue('unit', 'councillor');
    }
  }

  /** The Undrunk and Ashlar use what they know. */
  private spells() {
    const g = this.g,
      p = this.p;
    for (const u of p.units) {
      if (u.dead || u.hidden || u.order.type === 'cast') continue;
      if (u.key === 'councillor') {
        // call the storm down on a fight already joined
        if (g.storm === 'calm' && stormCallReady(g, p.team) && this.fighting() >= 6) u.command({ type: 'cast', spell: 'callstorm', x: u.pos.x, z: u.pos.z });
        else if (u.mana >= g.manaCost(60)) this.sluice(u);
        continue;
      }
      if (u.key !== 'caster') continue;
      const foe = g.findTarget(u, 8 * TILE, true, true);
      if (!(foe instanceof Unit)) continue;
      if (p.researched.has('spell3') && u.mana >= g.manaCost(110) && this.within(foe.pos, 2.5 * TILE, false) >= 4) {
        u.command({ type: 'cast', spell: 'undertow', x: foe.pos.x, z: foe.pos.z });
        continue;
      }
      if (p.researched.has('spell2') && u.mana >= g.manaCost(20) && foe.maxMana && foe.mana >= 30) {
        u.command({ type: 'cast', spell: 'siphon', x: foe.pos.x, z: foe.pos.z });
        continue;
      }
      if (u.mana < g.manaCost(60)) continue;
      // ward the knot of our own nearest the foe
      const knot = p.units.find((a) => !a.dead && !a.hidden && wrought(a) && a.ward <= 0 && a.target && dhypot(a.pos.x - u.pos.x, a.pos.z - u.pos.z) < 12 && this.within(a.pos, 1.5 * TILE, true) >= 3);
      if (knot) u.command({ type: 'cast', spell: 'ward', x: knot.pos.x, z: knot.pos.z });
    }
  }

  /** Sluice Lance at a line of foes with none of our own in it. */
  private sluice(u: Unit) {
    const foe = this.g.findTarget(u, 5 * TILE, false, true);
    if (!(foe instanceof Unit)) return;
    const d = dhypot(foe.pos.x - u.pos.x, foe.pos.z - u.pos.z) || 1;
    const hit = sluiceLine(this.g, u, (foe.pos.x - u.pos.x) / d, (foe.pos.z - u.pos.z) / d);
    if (hit.length >= 2 && !hit.some((e) => e.team === u.team)) u.command({ type: 'cast', spell: 'sluice', x: foe.pos.x, z: foe.pos.z });
  }

  /** Our soldiers already in a fight. */
  private fighting() {
    return this.p.units.filter((u) => !u.dead && !u.isWorker && u.target && !u.target.dead).length;
  }

  private within(at: Pt, r: number, own: boolean) {
    const team = this.p.team;
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && (own ? e.team === team : e.team !== team && e.team !== NEUTRAL) && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
}
