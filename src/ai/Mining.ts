/**
 * The AI's mining for a people that carries its gold (src/core/Carry.ts): spare hands go to the nearest vein one of
 * our drops serves with room left, a vein's miners count as crew places, and a vein is ours once a drop stands by it.
 * Economy calls it for any people with a CARRY rule; it allocates nothing per think.
 */
import { buildingDef, type BuildingKey, type Team } from '../core/defs';
import { dhypot } from '../core/dmath';
import type { Game } from '../core/Game';
import type { Building } from '../entities/Building';
import type { Unit } from '../entities/Unit';
import { CARRY, campSpot, fullDraw, served, type CarryRule } from '../core/Carry';

export class Mining {
  /** Miners sent to each vein, by order (those sent this think count too); refilled by count(). */
  private sent = new Map<Building, number>();
  /** The veins no drop of ours serves yet, refilled by unserved(). */
  private open: Building[] = [];

  /** What claims a vein: a camp, or for a people without camps its first drop (a Maw). */
  readonly claims: BuildingKey;

  private constructor(
    private g: Game,
    private team: Team,
    private rule: CarryRule,
  ) {
    this.claims = rule.drops.includes('mineworks') ? 'mineworks' : rule.drops[0];
  }

  static for(g: Game, team: Team): Mining | null {
    const rule = CARRY[g.players[team].faction];
    return rule ? new Mining(g, team, rule) : null;
  }

  /**
   * Places taken at a vein: ours sent, and any other side's at work there. A vein turns away a miner past its full
   * crew whoever's they are (Carry.mine), so an ally's full vein looked open and sent our hands back idle, over and
   * over (the Tithefields' shared back veins, the 2v2s).
   */
  private taken(v: Building) {
    let n = this.sent.get(v) ?? 0;
    for (const u of this.g.carry.minersAt(v)) if (u.team !== this.team) n++;
    return n;
  }

  /** Seconds of gold left in a vein at a full crew's draw. */
  private left(v: Building) {
    return v.gold / fullDraw(this.rule);
  }

  private serves(v: Building) {
    return v.gold > 0 && served(this.g, this.team, v, this.rule);
  }

  /** Recount the miners sent to each vein. Call once a think before room(), place() or crewSlots(). */
  count() {
    this.sent.clear();
    for (const u of this.g.players[this.team].units) if (!u.dead && u.order.type === 'mine') this.sent.set(u.order.target, (this.sent.get(u.order.target) ?? 0) + 1);
  }

  /** Miner places at our veins with two and a half minutes of gold or more (a vein about to run dry needs no new hands). */
  crewSlots(veins: readonly Building[]) {
    let n = 0;
    for (const v of veins) if (this.left(v) >= 150 && this.serves(v)) n += Math.max(0, this.rule.miners - this.taken(v) + (this.sent.get(v) ?? 0));
    return n;
  }

  /** Is one of our veins short of miners, with half a minute of gold left? */
  room(veins: readonly Building[]) {
    for (const v of veins) if (this.taken(v) < this.rule.miners && this.left(v) > 30 && this.serves(v)) return true;
    return false;
  }

  /** Is one of our veins short of miners with more than two and a half minutes of gold in it? Counts afresh. */
  short(veins: readonly Building[]) {
    this.count();
    for (const v of veins) if (this.taken(v) < this.rule.miners && this.left(v) >= 150 && this.serves(v)) return true;
    return false;
  }

  /** Send a hand to mine the nearest of our veins with room. */
  place(w: Unit, veins: readonly Building[]) {
    let best: Building | null = null,
      bd = Infinity;
    for (const v of veins) {
      if (this.taken(v) >= this.rule.miners || !this.serves(v)) continue;
      const d = v.distTo(w.pos.x, w.pos.z);
      if (d < bd) {
        bd = d;
        best = v;
      }
    }
    if (!best) return false;
    w.command({ type: 'mine', target: best });
    this.sent.set(best, (this.sent.get(best) ?? 0) + 1);
    return true;
  }

  /** The miner nearest a spot: the hand a builder is taken from when nobody else is free. */
  nearestMiner(x: number, z: number) {
    let best: Unit | null = null,
      bd = Infinity;
    for (const u of this.g.players[this.team].units) {
      if (u.dead || u.order.type !== 'mine') continue;
      const d = dhypot(u.pos.x - x, u.pos.z - z);
      if (d < bd) {
        bd = d;
        best = u;
      }
    }
    return best;
  }

  /** One of our veins will be spent within about two and a half minutes: time to take the next. */
  runningDry(veins: readonly Building[]) {
    for (const v of veins) if (this.left(v) < 150 && this.serves(v)) return true;
    return false;
  }

  /** The veins still to claim: those no drop of ours serves. The array is reused: read it before the next call. */
  unserved(veins: readonly Building[]) {
    this.open.length = 0;
    for (const v of veins) if (!served(this.g, this.team, v, this.rule)) this.open.push(v);
    return this.open;
  }

  /** Where a camp goes to claim a vein: beside it, on the hall's side. Null for a people whose drops aren't camps. */
  campAt(vein: Building, hall: Building) {
    if (!this.rule.drops.includes('mineworks') || buildingDef(this.g.players[this.team].faction, 'mineworks').placement !== 'land') return null;
    return campSpot(this.g, this.team, vein, hall.pos);
  }
}
