/**
 * How a good player plays the Supreme Council (docs/AI.md, docs/factions/wellwrought.md): the storm hammer.
 * A Cistern on every ley stone it can hold (they are supply, Energy and the grid's roots; the economy claims
 * them), conduits laid out ahead of the buildings that need them, Ingeneers mending the wrought between
 * fights, a few heavy bots that wait at home for a ley storm and strike in it, Ashlar kept home building
 * (and re-woken when she falls), and the Parishields warding, siphoning and pulling foes into a knot.
 */
import { FOUNDRY, foundryError, foundryOf } from '../core/Foundry';
import { buildingDef, isSeat, NEUTRAL, RESEARCH, unitDef, type BuildingKey, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Team } from '../core/defs';
import type { Building } from '../entities/Building';
import { TILE } from '../world/GameMap';
import { ashlarReady, canMend, colossusAllowed, chained, isRefining, liveNodes, needsPower, sluiceLine, stormCallReady, wrought } from '../core/Well';
import { srand } from '../core/rng';
import { dcos, dhypot, dsin } from '../core/dmath';
import { Plan, type Pt } from './People';
import { canAssist } from '../core/Assist';

/** Aether in hand, over what's saved, past which refining stops. */
const REFINE_UNTIL = 500;
/** Aether in hand, over what's saved, that counts as banked: the mix leans on what costs the most of it. */
const BANKED = 800;
/**
 * The Mason's Lodge waits for the first three wrought. They wait on aether, and the Lodge's 600 gold in the first
 * minute held them back and the second Cistern with them (192 Vale games against the Empire, minute 10: 13% fewer
 * lost, 5% more standing, 2% more aether).
 */
const OPENING: [BuildingKey, number][] = [['barracks', 1], ['mill', 1]];
const FIRST_FLOOR: [BuildingKey, number][] = [['barracks', 1]];

export class WellPlan extends Plan {
  override tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['wardstone', 1], ['workshop', 1], ['barracks', 2], ['tower', 1], ['arcane', 1], ['tower', 2], ['barracks', 3], ['wardstone', 2]];
  override share = 0.7;
  override raiders = 3;

  /** Few and heavy: the Mech Masons' line, the Lobbers behind it, Mangooses and Parcivals; Golems from the pit. */
  override mix(b: Building): [UnitKey, number][] {
    // aether in hand beyond what's saved: every Council unit costs some, so lean on the ones that cost the most of it
    const banked = this.core.canSpend({ gold: 0, oil: BANKED });
    if (b.key === 'workshop') return this.count('golem') < 1 + Math.floor(this.core.pushes / 3) + (banked ? 1 : 0) ? [['golem', 1]] : [];
    const out = super.mix(b);
    for (const o of out) {
      if (o[0] === 'ranged' && !banked) o[1] = 5;
      if (banked) {
        const c = unitDef(this.p.faction, o[0]).cost,
          k = c.oil / Math.max(1, c.gold);
        o[1] *= 1 + 40 * k * k;
      }
    }
    return out;
  }

  /** The army waits for a ley storm: Overcharge makes a small army a big one. Ashlar calls one when it's ready. */
  override pushShare() {
    return this.g.storm === 'calm' ? this.share : this.share * 0.65;
  }
  override holding() {
    return this.g.storm === 'calm';
  }

  /** Ingeneers to build and assist with: one, and one more for every two Wrighting Floors. */
  override builders() {
    return 1 + Math.floor(this.p.buildings.filter((b) => !b.dead && b.key === 'barracks').length / 2);
  }

  /**
   * Where the grid reaches, nearest the hall first: not in a town. The town's front row and lanes cost the Council
   * (192 Vale games against the Empire, minute 10: 7% of its aether and 9% of its army); its supply is Cisterns on the
   * stones, so it has no rows of houses for a town to lay.
   */
  override spot(k: BuildingKey): [number, number] | null {
    const hall = this.core.hall();
    if (!hall || k === 'tower' || k === 'wardstone' || isSeat(k)) return null;
    return this.core.findSpot(k, hall.cx, hall.cz, 5, 16);
  }

  override owns(u: Unit) {
    return u.key === 'councillor';
  }

  override opening = FIRST_FLOOR;

  override think(spells: boolean) {
    let made = 0;
    for (const u of this.p.units) if (!u.dead && !u.isWorker) made++;
    this.opening = made >= 3 ? OPENING : FIRST_FLOOR;
    this.raise();
    if (spells) this.spells();
  }

  /** Conduits out ahead of the buildings that need the grid, and Ingeneers mending the wrought. */
  override economy() {
    const hall = this.core.hall();
    if (!hall) return;
    this.refine();
    this.mark();
    this.forge();
    this.extendGrid(hall);
    this.assist();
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

  /**
   * Gold over what's held back is refined into aether at every Cistern and Wellhouse (their wrought wait on aether);
   * below it, or with aether enough in hand for what's planned and a Parcival over, they stop: refining past
   * that only banks it.
   */
  private refine() {
    const p = this.p;
    const surplus = this.core.canSpend({ gold: 600, oil: 0 }) && !this.core.canSpend({ gold: 0, oil: REFINE_UNTIL });
    for (const b of p.buildings)
      if (!b.dead && b.built && (b.key === 'leywell' || isSeat(b.key)) && isRefining(b) !== surplus) this.g.apply(p.team, { k: 'refine', b: b.id, on: surplus ? 1 : 0 });
  }

  /** An Exactor with a long vein ahead goes to Mark II once a Wellhouse Mark II stands. */
  private mark() {
    const p = this.p,
      r = RESEARCH.exactor2;
    if (!p.meets(r.requires) || !this.core.canSpend(r.cost)) return;
    p.buildings.find((b) => !b.dead && b.built && b.key === 'mineworks' && !b.mark2 && !b.queue.length && b.gold > 8000)?.enqueue('research', 'exactor2');
  }

  /** Each Fat Golem keeps one unit building as it walks with the army: a Mech Mason, Lobber or Mangoose. */
  private forge() {
    const p = this.p;
    for (const u of p.units) {
      if (u.dead || u.key !== 'golem' || foundryOf(u).length) continue;
      const can = FOUNDRY.trains.filter((k) => !foundryError(u, k) && this.core.canSpend(unitDef(p.faction, k).cost));
      if (can.length) this.g.apply(p.team, { k: 'foundry', u: u.id, key: can[Math.floor(srand() * can.length)] });
    }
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

  /** Idle Ingeneers at home mend the hurt wrought around the hall. */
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

  /** Idle Ingeneers assist the nearest site going up, else the factory with the longest queue (the Council builds in streams). */
  private assist() {
    const p = this.p;
    const sites = p.buildings.filter((b) => !b.dead && !b.built && b.key !== 'colossus');
    let busiest: Building | null = null;
    for (const b of p.buildings) if (b.built && !b.dead && b.queue.length > 0 && (!busiest || b.queue.length > busiest.queue.length)) busiest = b;
    if (!sites.length && !busiest) return;
    for (const u of p.units) {
      if (u.dead || !u.isWorker || u.hidden || u.key === 'councillor' || u.order.type !== 'idle') continue;
      const b = sites.length ? sites.reduce((a, x) => (x.distTo(u.pos.x, u.pos.z) < a.distTo(u.pos.x, u.pos.z) ? x : a)) : null;
      if (b && b.distTo(u.pos.x, u.pos.z) < 30 * TILE) u.command({ type: 'build', key: b.key, tx: b.tx, tz: b.tz });
      else if (busiest && canAssist(u, busiest)) u.command({ type: 'assist', target: busiest });
    }
  }

  /** Ashlar re-woken at the Mark III Wellhouse, and the Colossus raised. */
  /** The Galvanic Colossus near home once they can, with four Ingeneers on it together. */
  private colossus() {
    const p = this.p,
      g = this.g;
    const hall = this.core.hall();
    if (!hall || !p.has('castle')) return;
    const cost = buildingDef('well', 'colossus').cost;
    const site = p.buildings.find((b) => !b.dead && b.key === 'colossus' && !b.built);
    // (it pays as it rises, spend as you earn: a third in hand is enough to lay it)
    if (!site && (!colossusAllowed(g, p.team as Team) || p.gold < cost.gold / 3 || p.oil < cost.oil / 3)) return;
    const at = site ? [site.tx, site.tz] : this.core.findSpot('colossus', hall.cx, hall.cz, 6, 18);
    if (!at) return;
    const crew = p.units.filter((u) => !u.dead && u.isWorker && u.order.type === 'build' && u.order.key === 'colossus').length;
    for (const u of p.units.filter((u) => !u.dead && u.isWorker && !u.hidden && u.order.type !== 'build').slice(0, Math.max(0, 4 - crew))) u.command({ type: 'build', key: 'colossus', tx: at[0], tz: at[1] });
  }

  private raise() {
    const p = this.p;
    this.colossus();
    // the first Fat Golem as soon as its Pit stands: the flow pays it as it rises, and the army's mix, which waits on
    // banked aether, never let 300 pile up for it
    if (!this.count('golem')) this.train('golem');
    if (!this.ashlarDue()) return;
    // behind whatever Ingeneer is in hand: the seat is seldom idle, and she is worth the wait
    const seat = p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('councillor') && b.queue.length < 2);
    if (seat) seat.enqueue('unit', 'councillor');
  }

  /** Ashlar has fallen, may be woken again, and nobody is waking her yet. */
  private ashlarDue() {
    const p = this.p;
    if (p.units.some((u) => !u.dead && u.key === 'councillor') || p.buildings.some((b) => b.queue.some((q) => q.key === 'councillor'))) return false;
    return ashlarReady(this.g, p.team) && p.buildings.some((b) => b.built && !b.dead && b.def.trains?.includes('councillor'));
  }

  /**
   * Her price is saved for once she can be woken again (the flow pays it as she wakes, but a dry store stalls her), in
   * step with her aether like every champion's: held whole, it would keep off the refining that earns her 400 (refining
   * wants 600 gold free).
   */
  override reserve() {
    return this.ashlarDue() ? this.held('councillor') : 0;
  }
  override reserveAether() {
    return this.ashlarDue() ? unitDef(this.p.faction, 'councillor').cost.oil : 0;
  }

  /** The Parishields and Ashlar use what they know. */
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
