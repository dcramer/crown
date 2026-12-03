/**
 * Captain Nell Fourteen-Shares, the Free Companies' champion (docs/factions/free-companies.md): the
 * only champion who levels. Kills near her earn experience; each level she picks one of two skills;
 * she carries up to three items (items.ts). When she falls her items drop where she stood and she
 * comes back to the camp ninety seconds later, at her level, empty-handed.
 *
 * Her record is kept per side, so it outlives her: a captain hired again picks up where she left off.
 */
import { NEUTRAL, isSeat, unitDef, type SpellKey, type Team } from './defs';
import type { Game } from './Game';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { TILE } from '../world/GameMap';
import { dhypot } from './dmath';

export type Skill = 'doublepay' | 'dirty' | 'ledger' | 'charge' | 'watch' | 'last';

export const SKILLS: Record<Skill, { name: string; desc: string; spell?: SpellKey; max: number }> = {
  doublepay: { name: 'Double Pay', desc: 'Allies near her strike faster and earn double bounty for a while. Longer with each rank.', spell: 'doublepay', max: 3 },
  dirty: { name: 'Dirty Fighting', desc: 'A foe she strikes misses its next blow (its next two, then three, at higher ranks).', max: 3 },
  ledger: { name: 'Ledger Mind', desc: 'Soldiers trained within eight tiles of her start with a chevron (two at the third).', max: 3 },
  charge: { name: 'Mounted Charge', desc: 'She rides down a foe up to six tiles off and stuns it (longer with each rank).', spell: 'charge', max: 3 },
  watch: { name: 'Hire Watch', desc: 'Arbalests answer her whistle and fight for 45 seconds (two, then three, then four).', spell: 'watch', max: 3 },
  last: { name: 'Last Contract', desc: 'For ten seconds nothing that fights beside her can fall below 1 health. Learned at level 10.', spell: 'last', max: 1 },
};

/** The two skills offered at each pick, in order; a maxed one gives way to the next that isn't. */
const OFFER: [Skill, Skill][] = [
  ['doublepay', 'dirty'],
  ['ledger', 'charge'],
  ['watch', 'doublepay'],
  ['dirty', 'ledger'],
  ['charge', 'watch'],
  ['doublepay', 'charge'],
  ['dirty', 'watch'],
  ['ledger', 'doublepay'],
  ['charge', 'dirty'],
  ['last', 'watch'],
];
const ORDER: Skill[] = ['doublepay', 'dirty', 'ledger', 'charge', 'watch'];

export const NELL = { maxLevel: 10, perLevel: 0.03, reach: 6, back: 90, xpKill: 25, watchFor: 45 };
/** Experience to reach `level` from level 1. */
const xpFor = (level: number) => (75 * (level - 1) * level) / 2;

interface Ledger {
  level: number;
  xp: number;
  /** Picks made so far (one per level). */
  picks: number;
  skills: Partial<Record<Skill, number>>;
  unit: Unit | null;
  fellAt: number;
}

export class Nell {
  private rec = new Map<Team, Ledger>();
  /** Foes Dirty Fighting has spoiled, and how many blows they still miss. */
  private spoiled = new Map<Unit, number>();
  /** Arbalests on hire, and when they leave. */
  private hired = new Map<Unit, number>();
  /** Last Contract, per side: until when, and around whom. */
  private contract = new Map<Team, { until: number; nell: Unit }>();

  constructor(private g: Game) {}

  of(team: Team) {
    return this.rec.get(team);
  }

  rank(team: Team, s: Skill) {
    return this.rec.get(team)?.skills[s] ?? 0;
  }

  /** Her strength at her level, on top of her Gold rank. */
  levelMul(u: Unit) {
    return 1 + NELL.perLevel * ((this.rec.get(u.team as Team)?.level ?? 1) - 1);
  }

  /** The two skills she may pick now, or null if she has no pick waiting. */
  offer(team: Team): [Skill, Skill] | null {
    const r = this.rec.get(team);
    if (!r || r.picks >= r.level) return null;
    const free = (s: Skill) => (r.skills[s] ?? 0) < SKILLS[s].max && (s !== 'last' || r.level >= NELL.maxLevel);
    const pair = OFFER[Math.min(r.picks, OFFER.length - 1)].filter(free);
    for (const s of ORDER) if (pair.length < 2 && free(s) && !pair.includes(s)) pair.push(s);
    return pair.length === 2 ? [pair[0], pair[1]] : pair.length === 1 ? [pair[0], pair[0]] : null;
  }

  /** The `skill` command: she learns one of the two on offer. */
  learn(team: Team, s: Skill): string | null {
    const o = this.offer(team);
    if (!o || !o.includes(s)) return 'Not on offer';
    const r = this.rec.get(team)!;
    r.skills[s] = (r.skills[s] ?? 0) + 1;
    r.picks++;
    return null;
  }

  /** The spells her learned skills give her. */
  spells(u: Unit): SpellKey[] {
    const r = this.rec.get(u.team as Team);
    if (!r) return [];
    const out: SpellKey[] = [];
    for (const s of Object.keys(SKILLS) as Skill[]) if (r.skills[s] && SKILLS[s].spell) out.push(SKILLS[s].spell!);
    return out;
  }

  /** A captain stands (hired, or back from the dead): she takes up her side's record. */
  arrive(u: Unit) {
    const team = u.team as Team;
    let r = this.rec.get(team);
    if (!r) {
      r = { level: 1, xp: 0, picks: 0, skills: {}, unit: null, fellAt: -1 };
      this.rec.set(team, r);
    }
    r.unit = u;
    this.grow(u, 1, r.level);
    this.g.items.collect(u);
  }

  /** Grow her from `from` to `to` levels' worth of health (her wounds stay wounds). */
  private grow(u: Unit, from: number, to: number) {
    const max = Math.round((u.maxHp / (1 + NELL.perLevel * (from - 1))) * (1 + NELL.perLevel * (to - 1)));
    u.hp = Math.min(max, u.hp + max - u.maxHp);
    u.maxHp = max;
  }

  /** Something died: experience for her, or she fell. */
  onDeath(e: Entity, killer: Entity | null) {
    this.spoiled.delete(e as Unit);
    this.hired.delete(e as Unit);
    if (!(e instanceof Unit)) return;
    if (e.key === 'captain' && e.team !== NEUTRAL) {
      const r = this.rec.get(e.team as Team);
      if (r && r.unit === e) {
        r.unit = null;
        r.fellAt = this.g.time;
      }
      return;
    }
    if (!killer || killer.team === NEUTRAL || killer.team === e.team || e.def.lifetime) return;
    const r = this.rec.get(killer.team as Team);
    const n = r?.unit;
    if (!r || !n || n.dead || dhypot(n.pos.x - e.pos.x, n.pos.z - e.pos.z) > NELL.reach * TILE || r.level >= NELL.maxLevel) return;
    r.xp += NELL.xpKill * Math.max(1, unitDef(e.faction, e.key).food) * (e.def.monster ? 2 : e.def.hero ? 5 : 1);
    while (r.level < NELL.maxLevel && r.xp >= xpFor(r.level + 1)) {
      r.level++;
      this.grow(n, r.level - 1, r.level);
      this.g.notify(n.team as Team, `${n.name} reaches level ${r.level}: a skill to pick`, 'good');
    }
  }

  // -------------------------------------------------------------------------
  // Skills in a fight

  /** Her blow lands: with Dirty Fighting the foe will miss its next blows. */
  struck(u: Unit, t: Entity | null) {
    if (u.key !== 'captain' || !(t instanceof Unit)) return;
    const n = this.rank(u.team as Team, 'dirty');
    if (n) this.spoiled.set(t, n);
  }

  /** Does this blow miss (spoiled by Dirty Fighting)? */
  misses(u: Unit) {
    if (!this.spoiled.size) return false;
    const n = this.spoiled.get(u);
    if (!n) return false;
    if (n <= 1) this.spoiled.delete(u);
    else this.spoiled.set(u, n - 1);
    return true;
  }

  /** Last Contract: someone fighting beside her can't fall below 1 hp. */
  unbreakable(e: Entity) {
    if (!this.contract.size || e.team === NEUTRAL) return false;
    const c = this.contract.get(e.team as Team);
    return !!c && c.until > this.g.time && !c.nell.dead && dhypot(c.nell.pos.x - e.pos.x, c.nell.pos.z - e.pos.z) <= 5 * TILE;
  }

  /** Her active skills. Returns false to refund the mana. */
  cast(u: Unit, spell: SpellKey, target: Entity | null): boolean {
    const g = this.g;
    const team = u.team as Team;
    if (spell === 'charge') {
      if (!(target instanceof Unit) || target.dead) return false;
      const spot = g.landNear(target.pos.x - (target.pos.x - u.pos.x) * 0.15, target.pos.z - (target.pos.z - u.pos.z) * 0.15, 1);
      if (spot) u.pos.set(spot.x, g.map.heightAt(spot.x, spot.z), spot.z);
      target.stun(1 + 0.5 * this.rank(team, 'charge'), true);
      u.command({ type: 'attack', target });
      if (g.isVisible(u)) g.fx.dust(u.pos, 1.4);
      return true;
    }
    if (spell === 'watch') {
      const n = 1 + this.rank(team, 'watch');
      for (let i = 0; i < n; i++) {
        const s = g.landNear(u.pos.x + (i - n / 2) * 1.4, u.pos.z + 1.5, 2);
        if (!s) continue;
        for (const a of g.gift('ranged', team, s.x, s.z)) this.hired.set(a, g.time + NELL.watchFor);
      }
      return true;
    }
    if (spell === 'last') {
      this.contract.set(team, { until: g.time + 10, nell: u });
      if (g.isVisible(u)) {
        g.fx.floatText(u.pos.clone().setY(u.pos.y + 2), 'Last contract!', '#ffd36a');
        g.fx.captainCalls('last', u.id, u.pos, 10);
      }
      return true;
    }
    return true;
  }

  /** How long Double Pay lasts at her rank. */
  doublePayFor(team: Team) {
    return 10 + 5 * Math.max(1, this.rank(team, 'doublepay'));
  }

  tick() {
    const g = this.g;
    // hired arbalests go home when their time is up
    for (const [a, until] of this.hired) {
      if (a.dead) this.hired.delete(a);
      else if (g.time >= until) {
        this.hired.delete(a);
        a.hp = 0;
        a.dead = true;
        a.setSelected(false);
        // (it leaves its squad as at a death)
        g.companies.onDeath(a, null);
        g.released(a);
        a.dispose();
      }
    }
    // she comes back to the camp
    for (const [team, r] of this.rec) {
      if (r.unit || r.fellAt < 0 || g.time - r.fellAt < NELL.back) continue;
      const p = g.players[team];
      const seat = p.buildings.find((b) => !b.dead && b.built && isSeat(b.key)) ?? p.buildings.find((b) => !b.dead && b.built);
      const spot = seat && g.freeTileNear(seat, 'land', seat.pos);
      if (!spot) continue;
      r.fellAt = -1;
      const u = g.spawnUnit('captain', team, p.faction, spot.x, spot.z);
      g.companies.trained(u, seat);
      g.notify(team, `${u.name} is back, and she wants paying`, 'good');
    }
  }
}
