/**
 * How a good player plays the Empire of Ages (docs/AI.md, docs/factions/lionguard.md; an Age of Empires homage):
 * the Feudal Age as soon as it can, a halberd line with bows over it, a watchtower by every far works, the bell
 * rung when the hall is overrun, Monks fetching relics and singing conversions, the Lion Knight breaching, and
 * a Wonder raised near home at the Imperious Age.
 */
import { NEUTRAL, RESEARCH, SPELLS, buildingDef, unitDef, type BuildingKey, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';
import { hearsHymn, ringBell } from '../core/Lionguard';
import { WONDER, wonderAllowed } from '../core/Wonder';
import { carriesRelic } from '../core/Relics';
import { Plan, free, holdGold } from './People';

/** Worth Shepherding: a soldier, not a worker, a beast of the wilds or a champion. */
const sheepable = (e: Entity) => e instanceof Unit && !e.isWorker && !e.def.hero && !e.def.monster && e.key !== 'critter';

export class LionPlan extends Plan {
  override opening: [BuildingKey, number][] = [['barracks', 1], ['mill', 1], ['tower', 1]];
  // the Castle Age's two: the Monastery (Monks convert and fetch relics) and the Castle (its Longbowmen), then the Blacksmith
  override tech: [BuildingKey, number][] = [['arcane', 1], ['fortress', 1], ['smith', 1], ['stables', 1], ['barracks', 2], ['workshop', 1], ['chapel', 1], ['barracks', 3], ['tower', 2]];
  override research = ['melee1', 'armor1', 'ranged1', 'ranger', 'melee2', 'armor2', 'ranged2', 'siege1', 'paladin', 'spell3'] as Plan['research'];
  override share = 0.85;
  override raiders = 2;
  private knightFell = -1e9;
  /** The Monk fetching relics, while any lie about. */
  private seeker: Unit | null = null;
  private lastFoe = -1e9;
  private clearAt = -1e9;

  override mix(b: Building): [UnitKey, number][] {
    if (b.key === 'fortress') return [['longbow', 1]];
    const out = super.mix(b);
    // the line holds, the bows shoot over it
    if (b.key === 'barracks') for (const o of out) if (o[0] === 'melee') o[1] = 4;
    return out;
  }

  override owns(u: Unit) {
    return u === this.seeker;
  }

  /** Gold kept back for Isolde, for the Monks, and for a Wonder once the Imperious Age stands. */
  override reserve() {
    return (this.knightDue() ? this.held('lionknight') : 0) + (this.monkDue() ? this.monk().gold : 0) + (this.wonderDue() ? holdGold(this.p, buildingDef(this.p.faction, 'wonder').cost) : 0);
  }
  override reserveAether() {
    return (this.monkDue() ? this.monk().oil : 0) + (this.wonderDue() ? buildingDef(this.p.faction, 'wonder').cost.oil : 0);
  }
  private monk() {
    return unitDef(this.p.faction, 'caster').cost;
  }
  /**
   * Three Monks kept (one fetching relics, two to sing and heal): at 900 gold the army's flow spent every coin before
   * one could be bought, and a Monastery stood idle through most of a 30-minute game. Not while the Imperious Age or
   * the Wonder is saved for: those come first.
   */
  private monkDue() {
    const p = this.p,
      hall = this.core.hall();
    if (this.wonderDue() || (hall?.key === 'keep' && p.meets(buildingDef(p.faction, 'castle').requires))) return false;
    return p.buildings.some((b) => b.built && !b.dead && b.key === 'arcane') && this.count('caster') < 3;
  }
  private wonderDue() {
    return this.p.has('castle') && wonderAllowed(this.g, this.p.team);
  }
  private knightDue() {
    const p = this.p;
    return p.has('keep') && !this.count('lionknight') && this.g.time - this.knightFell > 240;
  }
  override onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'lionknight' && e.team === this.p.team) this.knightFell = this.g.time;
  }

  /** Engineering: a watchtower beside every works away from the hall (only they keep the tower line). */
  override economy() {
    const p = this.p,
      hall = this.core.hall();
    if (!hall || !p.has('barracks') || p.units.some((u) => !u.dead && u.order.type === 'build' && u.order.key === 'tower')) return;
    const cost = buildingDef(p.faction, 'tower').cost;
    if (!this.core.canSpend({ gold: cost.gold + 400, oil: cost.oil })) return;
    for (const w of p.buildings) {
      if (w.dead || !w.built || w.key !== 'mineworks' || w.distTo(hall.cx, hall.cz) < 30 * TILE) continue;
      if (p.buildings.some((t) => !t.dead && (t.key === 'tower' || t.key === 'guardtower' || t.key === 'cannontower') && t.distTo(w.cx, w.cz) < 10 * TILE)) continue;
      const spot = this.core.findSpot('tower', w.cx, w.cz, 3, 7);
      if (spot && this.core.assignBuilder('tower', spot)) return;
    }
  }

  override think(spells: boolean) {
    const p = this.p;
    if (this.knightDue() && p.gold >= 900 && p.oil >= 100) this.train('lionknight');
    if (this.monkDue() && p.canAfford(this.monk())) this.train('caster');
    this.ages();
    this.wonder();
    this.bell();
    this.monks();
    if (spells) {
      this.breach();
      this.castShared();
    }
  }

  /** The Lion Knight breaches the nearest foe building she reaches. */
  private breach() {
    const u = this.p.units.find((x) => !x.dead && x.key === 'lionknight');
    if (!u || u.order.type === 'cast' || u.mana < this.g.manaCost(SPELLS.breach.mana)) return;
    let best: Building | null = null,
      bd = 5 * TILE;
    for (const t of this.g.foes(u.team))
      for (const b of this.core.intel.buildingsOf(t)) {
        const d = b.distTo(u.pos.x, u.pos.z);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
    if (best) u.command({ type: 'cast', spell: 'breach', x: best.cx, z: best.cz });
  }

  /** The Feudal Age as soon as its two buildings stand: the Archery Range, the Blacksmith and the towers wait on it. */
  private ages() {
    const p = this.p,
      hall = this.core.hall();
    // (ahead of any reserve: everything after the Dim Age waits on it)
    if (!hall || p.researched.has('feudal') || !free(hall) || !p.meets(RESEARCH.feudal.requires) || !p.canAfford(RESEARCH.feudal.cost)) return;
    hall.enqueue('research', 'feudal');
  }

  /** A Wonder near home once the Imperious Age stands and the treasury can pay for it, with its full crew of Villeins on it. */
  private wonder() {
    const p = this.p,
      g = this.g;
    const hall = this.core.hall();
    if (!hall || !p.has('castle')) return;
    const cost = buildingDef(p.faction, 'wonder').cost;
    const site = p.buildings.find((b) => !b.dead && b.key === 'wonder' && !b.built);
    if (!site && (!wonderAllowed(g, p.team) || !p.canAfford(cost))) return;
    if (site?.built) return;
    const at = site ? [site.tx, site.tz] : this.core.findSpot('wonder', hall.cx, hall.cz, 6, 20);
    if (!at) return;
    const crew = p.units.filter((u) => !u.dead && u.isWorker && u.order.type === 'build' && u.order.key === 'wonder').length;
    for (const u of p.units.filter((u) => !u.dead && u.isWorker && !u.hidden && u.order.type !== 'build').slice(0, Math.max(0, WONDER.crew - crew))) u.command({ type: 'build', key: 'wonder', tx: at[0], tz: at[1] });
  }

  /** Foes at the Town Sentry and nobody to meet them: ring the bell; the all-clear once they've gone. */
  private bell() {
    const g = this.g,
      hall = this.core.hall();
    if (!hall || hall.faction !== 'crown' || !hall.built) return;
    let foes = 0,
      own = 0;
    for (const e of g.spatial.near(hall.cx, hall.cz, 12 * TILE)) {
      if (!(e instanceof Unit) || e.dead || e.isWorker || e.team === NEUTRAL) continue;
      if (g.allied(e.team, hall.team)) own++;
      else foes++;
    }
    // (the all-clear only after a quiet half-minute, and no second bell soon after it: each one stops the work)
    if (foes) this.lastFoe = g.time;
    if (!hall.inside && foes >= 3 && foes > own && g.time - this.clearAt > 60) ringBell(hall);
    else if (hall.inside && g.time - this.lastFoe > 30) {
      ringBell(hall);
      this.clearAt = g.time;
    }
  }

  /** Monks from the Monastery; each sings at the dearest foe it has seen in reach. */
  /** The relic-seeker's walk is an errand: no spell stops it. */
  override errand(u: Unit) {
    return u === this.seeker;
  }

  private struck = new Set<Entity>();
  private sung: Entity | null = null;
  private notSung = (e: Entity) => e !== this.sung;
  private monks() {
    const p = this.p,
      g = this.g;
    const fs = p.units.filter((u) => !u.dead && u.key === 'caster');
    // relics first: one Monk (the army leaves him be) walks to the nearest lying about and carries it home
    const home = p.buildings.find((b) => b.built && !b.dead && b.key === 'arcane');
    if (this.seeker?.dead) this.seeker = null;
    const seeker = home ? (this.seeker ??= fs.find((f) => !f.hymnOn) ?? null) : null;
    if (seeker) {
      if (carriesRelic(g, seeker)) {
        if (seeker.order.type !== 'move') seeker.command({ type: 'move', x: home!.cx, z: home!.cz + home!.size * TILE * 0.5 + 1 });
      } else {
        let relic: Building | null = null,
          rd = Infinity;
        for (const e of g.entities) {
          if (e.dead || e.kind !== 'building' || (e as Building).key !== 'relic') continue;
          const d = e.distTo(seeker.pos.x, seeker.pos.z);
          if (d < rd) {
            rd = d;
            relic = e as Building;
          }
        }
        // (and a Relic Shrine's, lifted from its plinth: Shrines.tick hands it to a Monk beside it)
        const shrines = g.sites.shrines;
        for (const b of shrines?.shrines ?? []) {
          const d = b.distTo(seeker.pos.x, seeker.pos.z);
          if (shrines!.full(b) && d < rd) {
            rd = d;
            relic = b;
          }
        }
        // none left: he goes back to the army
        if (!relic) this.seeker = null;
        else if (seeker.order.type !== 'move' || dhypot(seeker.order.x - relic.cx, seeker.order.z - relic.cz) > 1) seeker.command({ type: 'move', x: relic.cx, z: relic.cz });
      }
    }
    // what our soldiers are striking: a hymn takes six seconds, and one sung at the foe the line was cutting down ended
    // with it dead (eight hymns begun in an `empire` game against the Gnash, none finished)
    const struck = this.struck;
    struck.clear();
    for (const u of p.units) if (!u.dead && u.target && u.key !== 'caster') struck.add(u.target);
    // and a foe being sung over is left to the song: one striking it turns on the next foe in reach (the line still cut
    // down seven of eleven hymns' foes before the last verse, its old foe dead and this the nearest)
    for (const f of fs) {
      const t = f.hymnOn;
      if (!t || t.dead) continue;
      this.sung = t;
      for (const u of p.units) {
        if (u.dead || u.target !== t || u.key === 'caster') continue;
        const o = g.findTarget(u, u.stats.range * TILE + u.radius + 1, u.def.hitsAir, u.def.hitsGround, this.notSung);
        if (o) u.command({ type: 'attack', target: o });
      }
    }
    for (const f of fs) {
      if (carriesRelic(g, f) || f === this.seeker) continue;
      if (f.hymnOn || f.order.type === 'cast' || f.mana < g.manaCost(SPELLS.convert.mana)) continue;
      let best: Unit | null = null,
        worth = 0;
      for (const t of g.foes(f.team))
        for (const { u: e, x, z, hp } of this.core.intel.inView(t)) {
          // (out to 9 tiles: the cast walks him into its 5, where a Monk waiting for a foe to come to him had healed his mana away first)
          if (e.isWorker || e.domain !== 'land' || !hearsHymn(e) || dhypot(x - f.pos.x, z - f.pos.z) > 9 * TILE) continue;
          // (one whole enough to last the song, that the line isn't on)
          if (struck.has(e) || hp < e.maxHp * 0.6) continue;

          const w = unitDef(e.faction, e.key).cost.gold;
          if (w > worth) {
            worth = w;
            best = e;
          }
        }
      if (best) f.command({ type: 'cast', spell: 'convert', target: best });
      // none to sing over: Shepherding turns the nearest threat into a sheep
      else if (p.researched.has('spell3') && f.mana >= g.manaCost(SPELLS.polymorph.mana)) {
        const t = g.findTarget(f, SPELLS.polymorph.range * TILE, false, true, sheepable);
        if (t) f.command({ type: 'cast', spell: 'polymorph', target: t });
      }
    }
  }

}
