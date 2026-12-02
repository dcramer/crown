/**
 * How a good player plays the Free Companies (docs/AI.md, docs/factions/free-companies.md): the
 * mercenaries, always fighting something. Lairs hunted early for their bounty and their brood (the army
 * picks them first, with a smaller band), Outriders raiding, Lairbreakers and hired trolls and wargs at the
 * Muster Post, Captain Nell paying double in a fight, tallymen pricing foes, paying the wounded and seizing
 * broken buildings, caltrops across a column closing on the camp, and a camp that packs up and runs when
 * its seat is about to fall.
 */
import { isSeat, unitDef, type BuildingKey, type SpellKey, type UnitKey, NEUTRAL } from '../core/defs';
import type { Skill } from '../core/Nell';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';
import { Plan, type Pt } from './People';

/** The skills the AI's captain prefers, best first. */
const PREFER: Skill[] = ['last', 'doublepay', 'ledger', 'watch', 'charge', 'dirty'];

export class CompaniesPlan extends Plan {
  override opening: [BuildingKey, number][] = [['barracks', 1], ['mill', 1], ['tower', 1]];
  override tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['barracks', 2], ['workshop', 1], ['arcane', 1], ['barracks', 3], ['barracks', 4]];
  /** A company eats from bounty, so it fights outnumbered rather than sit at home. */
  override share = 0.6;
  override raiders = 5;
  override pushFloor = 1500;
  /** When Nell was last seen alive: a new captain is hired no sooner than three minutes after. */
  private nellSeen = -1e9;
  private caltropsT = 0;

  /** The usual line with plenty of Outriders, Lairbreakers, and the brood once a lair has fallen. */
  override mix(b: Building): [UnitKey, number][] {
    const out = super.mix(b);
    if (b.key !== 'barracks') return out;
    const p = this.p;
    for (const o of out) if (o[0] === 'cavalry') o[1] = 3;
    for (const o of out) if (o[0] === 'ranged') o[1] = 4;
    if (p.meets(unitDef(p.faction, 'lairbreaker').requires) && this.count('lairbreaker') < 3 + this.count('troll')) out.push(['lairbreaker', 2]);
    if (p.researched.has('brood')) out.push(['warg', 1], ['troll', 1]);
    return out;
  }

  override owns(u: Unit) {
    return u.key === 'camp';
  }

  override think(spells: boolean) {
    const hall = this.core.hall();
    this.captain();
    if (spells) this.spells(hall);
    this.camp(hall, this.core.enemyBase());
    this.callin(hall, this.core.enemyBase());
  }

  /** Hire Captain Nell once the camp is fortified (once: after that she comes back by herself), and pick her skills. */
  private captain() {
    const p = this.p,
      g = this.g;
    // skills by a fixed preference, from the two on offer
    const offer = g.companies.nell.offer(p.team);
    if (offer) g.apply(p.team, { k: 'skill', s: PREFER.find((s) => offer.includes(s)) ?? offer[0] });
    if (this.count('captain')) {
      this.nellSeen = g.time;
      return;
    }
    if (g.companies.nell.of(p.team) || g.time - this.nellSeen < 180 || !p.has('keep') || p.gold < 900 || p.oil < 100) return;
    if (p.buildings.some((b) => b.queue.some((q) => q.key === 'captain'))) return;
    const seat = p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('captain') && b.queue.length === 0);
    seat?.enqueue('unit', 'captain');
  }

  /** The tallymen, the captain and the camp hands use what they know. */
  private spells(hall: Building | undefined) {
    const g = this.g,
      p = this.p;
    for (const u of p.units) {
      if (u.dead || u.hidden || u.order.type === 'cast') continue;
      if (u.key === 'captain') this.nell(u);
      else if (u.key === 'caster') this.tally(u);
    }
    if (hall) this.caltrops(hall);
  }

  /** Captain Nell in a fight: Last Contract when the line is breaking, then Double Pay, the watch, a charge. */
  private nell(u: Unit) {
    const g = this.g;
    const spells = u.spellList();
    const foe = g.findTarget(u, 6 * TILE, false, true);
    if (!foe) return;
    const near = this.allies(u.pos, 5 * TILE);
    const can = (s: SpellKey, mana: number) => spells.includes(s) && u.mana >= g.manaCost(mana);
    if (can('last', 150) && near >= 6 && this.hurt(u.pos, 5 * TILE) >= 4) return u.command({ type: 'cast', spell: 'last', x: u.pos.x, z: u.pos.z });
    if (can('doublepay', 100) && near >= 5) return u.command({ type: 'cast', spell: 'doublepay', x: u.pos.x, z: u.pos.z });
    if (can('watch', 120) && this.foes(u.pos, 7 * TILE) >= 4) return u.command({ type: 'cast', spell: 'watch', x: u.pos.x, z: u.pos.z });
    // ride down a caster, a siege engine or a champion
    if (can('charge', 60) && foe instanceof Unit && (foe.key === 'caster' || foe.key === 'siege' || foe.def.hero)) u.command({ type: 'cast', spell: 'charge', target: foe });
  }

  /** The Second Bridge Company: against a push on the camp, or else at the foe's seat. */
  private callin(hall: Building | undefined, enemy: Pt) {
    const g = this.g,
      p = this.p;
    if (g.companies.callinError(p.team) || p.gold < 2400 + 600 || g.pickFoe(p.team) === null) return;
    const push = hall ? this.foeUnits().filter((e) => !e.hidden && !e.isWorker && e.domain === 'land' && hall.distTo(e.pos.x, e.pos.z) < 40 * TILE) : [];
    if (push.length >= 8) {
      const x = push.reduce((s, e) => s + e.pos.x, 0) / push.length,
        z = push.reduce((s, e) => s + e.pos.z, 0) / push.length;
      g.apply(p.team, { k: 'callin', x, z });
    } else g.apply(p.team, { k: 'callin', x: enemy.x, z: enemy.z });
  }

  private tally(u: Unit) {
    const g = this.g,
      p = this.p;
    // a broken building within reach: seize it
    if (p.researched.has('spell3') && u.mana >= g.manaCost(120)) {
      const b = g
        .foes(p.team)
        .flatMap((t) => this.core.intel.buildingsOf(t))
        .find((x) => !x.dead && x.built && !isSeat(x.key) && x.hp < x.maxHp * 0.28 && x.distTo(u.pos.x, u.pos.z) < 9 * TILE);
      if (b) return u.command({ type: 'cast', spell: 'writ', target: b });
    }
    // a knot of wounded: pay them
    if (p.researched.has('spell2') && p.gold >= 450 && u.mana >= g.manaCost(30)) {
      const hurt = p.units.find((a) => !a.dead && !a.hidden && a.domain === 'land' && a.hp < a.maxHp * 0.55 && dhypot(a.pos.x - u.pos.x, a.pos.z - u.pos.z) < 10 && this.hurt(a.pos, 2 * TILE) >= 3);
      if (hurt) return u.command({ type: 'cast', spell: 'paywounded', x: hurt.pos.x, z: hurt.pos.z });
    }
    // the dearest foe in reach: price it
    if (u.mana < g.manaCost(50)) return;
    let best: Unit | null = null,
      bv = 0;
    for (const e of g.spatial.query(u.pos.x, u.pos.z, 9 * TILE)) {
      if (!(e instanceof Unit) || e.dead || e.hidden || g.allied(e.team, p.team) || e.team === NEUTRAL || dhypot(e.pos.x - u.pos.x, e.pos.z - u.pos.z) > 8 * TILE || !g.canHit(u, e)) continue;
      const v = unitDef(e.faction, e.key).cost.gold + (e.def.hero ? 2000 : 0);
      if (v > bv) {
        bv = v;
        best = e;
      }
    }
    if (best && bv >= 500) u.command({ type: 'cast', spell: 'appraise', target: best });
  }

  /** A column closing on the camp: a camp hand scatters caltrops across its way. */
  private caltrops(hall: Building) {
    const g = this.g,
      p = this.p;
    if (g.time < this.caltropsT || p.gold < 400) return;
    const near = this.foeUnits().filter((e) => !e.hidden && !e.isWorker && e.domain === 'land' && hall.distTo(e.pos.x, e.pos.z) < 30);
    if (near.length < 5) return;
    const cx = near.reduce((s, e) => s + e.pos.x, 0) / near.length,
      cz = near.reduce((s, e) => s + e.pos.z, 0) / near.length;
    const hand = p.units.find((w) => !w.dead && !w.hidden && w.isWorker && w.order.type !== 'build' && dhypot(w.pos.x - cx, w.pos.z - cz) < 30);
    if (!hand) return;
    this.caltropsT = g.time + 25;
    hand.command({ type: 'cast', spell: 'caltrops', x: cx, z: cz });
  }

  /**
   * A seat about to fall packs up and runs, and a wagon on the road sets up again somewhere safe.
   */
  private camp(hall: Building | undefined, enemy: Pt) {
    const g = this.g,
      p = this.p;
    if (hall && isSeat(hall.key) && hall.built && hall.packAt < 0 && hall.hp < hall.maxHp * 0.3) {
      const foes = this.count2(hall, false, 14 * TILE);
      if (foes >= 6 && foes > this.count2(hall, true, 14 * TILE) * 2) g.apply(p.team, { k: 'pack', b: hall.id });
    }
    for (const w of p.units) {
      if (w.dead || w.order.type !== 'idle') continue;
      const key = g.companies.cargo(w);
      if (!key) continue;
      // away from the foe, toward whatever else we still hold
      const home = p.buildings.find((b) => !b.dead && b.built) ?? null;
      const dx = w.pos.x - enemy.x,
        dz = w.pos.z - enemy.z,
        d = dhypot(dx, dz) || 1;
      const x = home ? (home.cx + w.pos.x) / 2 : w.pos.x + (dx / d) * 20,
        z = home ? (home.cz + w.pos.z) / 2 : w.pos.z + (dz / d) * 20;
      const spot = this.core.findSpot(key, x, z, 2, 14);
      if (spot) g.apply(p.team, { k: 'unpack', u: [w.id], tx: spot[0], tz: spot[1] });
    }
  }

  /** Every standing foe's units (all sides not allied with ours). */
  private foeUnits() {
    return this.g.foes(this.p.team).flatMap((t) => this.core.intel.unitsOf(t).filter((u) => !u.dead));
  }
  /** Soldiers within `r` of a building: ours and our allies', or our foes'. */
  private count2(at: Building, friends: boolean, r: number) {
    const g = this.g;
    return g.spatial.query(at.cx, at.cz, r + at.radius).filter((e) => e instanceof Unit && !e.dead && !e.isWorker && e.team !== NEUTRAL && g.allied(e.team, this.p.team) === friends && at.distTo(e.pos.x, e.pos.z) < r).length;
  }
  private allies(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team === this.p.team && !e.isWorker && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  private foes(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team !== NEUTRAL && !this.g.allied(e.team, this.p.team) && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
  private hurt(at: Pt, r: number) {
    return this.g.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && e.team === this.p.team && e.hp < e.maxHp * 0.7 && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
}
