/**
 * The Rimeswarm's swarm (docs/factions/rimebound.md): larvae at every Maw, Drains that turn into the buildings
 * they raise, cocoon morphs (Rimeling → Brineling, Hydrolisk → Lurcher, Overlorn → Oversneer), burrowing, the
 * Lurcher's line of spines, Hild's Spawn Larvae, and the regeneration every one of them has anywhere. Overlorn
 * supply is `UnitDef.feeds` (Player.food). Rime, chill and the Thinning stay in Rime.ts.
 *
 * All of it is sim state, ticked in sim order: larvae live on the Maw (`Building.larvae`), cocoons in an
 * insertion-ordered map, burrowing on the unit.
 */
import { MORPHS, NEUTRAL, isSeat, unitDef, type Team, type UnitKey } from './defs';
import type { Game } from './Game';
import { Building, type QueueItem } from '../entities/Building';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { N, TILE, toTile } from '../world/GameMap';
import { dhypot } from './dmath';
import { count, defineUsage } from './usage';

export const SWARM = {
  /** A Maw holds `max` larvae and grows one every `every` s, starting with `fresh` (three at once on the first would hatch three Drains before anyone else had two). Spawn Larvae adds `spawn`, up to `cap`. */
  larvae: { max: 3, every: 19, fresh: 1, cap: 6, spawn: 3 },
  /** A Maw's queue holds more than a barracks': its cocoons hatch side by side. */
  queue: 8,
  /** Health a second every one of them mends anywhere, and on their own rime (the Hand mends only there). */
  regen: { anywhere: 0.5, rime: 2 },
  /** Seconds to burrow; the Lurcher's spines reach this far past its target, in tiles, and show it this long. */
  burrow: 1,
  spines: 2,
  revealed: 2,
  /** Aether a Defroster gets for a Rimeling it eats; tiles a Mutelisk's blow leaps, and what's left of it each leap. */
  consume: 50,
  glaive: { reach: 2, keep: 1 / 3 },
  /** A Rime Tumour buds once, this long after it took root, `reach` tiles out on its own rime: the creep walks itself. */
  bud: { after: 25, reach: 5 },
};

/** The eight ways a tumour may bud, in a fixed order. */
const WAYS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];


/** What the AI has to be seen doing with the swarm (docs/BALANCE.md, "The AI has to play the feature"). */
const USE = {
  larvae: defineUsage({ id: 'larvae.spent', about: 'larvae hatched into cocoons', people: 'rime', min: 20, after: 12 }),
  drains: defineUsage({ id: 'drains.spent', about: 'Drains spent on the buildings they laid out', people: 'rime', min: 4, after: 12 }),
  overlorns: defineUsage({ id: 'overlorns.hatched', about: 'Overlorns hatched', people: 'rime', min: 2, after: 12 }),
  morphs: defineUsage({ id: 'morphs.spun', about: 'cocoon morphs begun (Lurcher, Brineling, Oversneer)', people: 'rime', min: 1, after: 20 }),
  burrow: defineUsage({ id: 'burrow.dug', about: 'units dug in (a Lurcher before it strikes)', people: 'rime', min: 1, after: 20 }),
  spawn: defineUsage({ id: 'larvae.spawned', about: 'Spawn Larvae cast by Hild', people: 'rime', min: 1, after: 20 }),
  tumours: defineUsage({ id: 'tumours.laid', about: 'Rime Tumours Hild laid (they bud on their own too)', people: 'rime', min: 0.5, after: 20 }),
  hild: defineUsage({ id: 'hild.hatched', about: 'times Hild, Queen of Shards was hatched', people: 'rime', min: 0.5, after: 20, unit: 'hild' }),
  brine: defineUsage({ id: 'brinelings.burst', about: 'Brinelings that burst among foes', people: 'rime', min: 0.5, after: 25 }),
  // (Defrosters come at the Hivemaw, which the AI often doesn't reach: a low floor until the strategy layer plans for them)
  consumed: defineUsage({ id: 'rimelings.consumed', about: 'Rimelings a Defroster ate for mana', people: 'rime', min: 0.25, after: 12, scenario: 'hivemaw' }),
};

export class Swarm {
  /** Units spinning a cocoon: what they come out as, and when. */
  private cocoons = new Map<Unit, { into: UnitKey; at: number; seer: boolean }>();
  /** Tumours that have yet to bud, and when they will. */
  private buds = new Map<Building, number>();
  readonly active: boolean;
  private regenT = 0;

  constructor(private game: Game) {
    this.active = game.players.some((p) => p.faction === 'rime');
  }

  isMaw(b: Building) {
    return b.faction === 'rime' && b.team !== NEUTRAL && isSeat(b.key);
  }

  // ---------------------------------------------------------------------------
  // Larvae (Building.updateQueue calls in for a Maw)

  /** A Maw's work: larvae grow back; each cocoon takes a larva and hatches beside the others; research and tiers go one at a time. */
  updateQueue(b: Building, dt: number) {
    const g = this.game,
      L = SWARM.larvae;
    if (b.larvae < 0) b.larvae = L.fresh;
    if (b.larvae < L.max && (b.larvaT += dt) >= L.every) {
      b.larvaT = 0;
      b.larvae++;
    }
    const p = g.players[b.team as Team];
    let other = false;
    for (const it of b.queue) {
      if (it.kind === 'unit') {
        if (!it.started) {
          if (b.larvae < 1) continue;
          const d = unitDef(p.faction, it.key as UnitKey);
          if (p.foodUsed + d.food * (d.hatch ?? 1) > p.foodCap) {
            g.warnFood(p.team);
            continue;
          }
          b.larvae--;
          it.started = true;
          p.foodStale = true;
          count(g, p.team, USE.larvae);
          if (it.key === 'scout') count(g, p.team, USE.overlorns);
        }
      } else if (other) continue;
      else {
        other = true;
        it.started = true;
      }
      it.progress += dt / it.time;
    }
    for (let i = 0; i < b.queue.length; ) {
      const it = b.queue[i];
      if (it.progress < 1) i++;
      else {
        b.queue.splice(i, 1);
        b.finishOrder(it);
      }
    }
  }

  /** An Overlorn with nowhere to be floats off behind its Maw, clear of the hatchlings it would hide on screen. */
  /** A Brineling burst (Unit.explode). */
  burst(u: Unit) {
    if (u.faction === 'rime' && u.team !== NEUTRAL) count(this.game, u.team, USE.brine);
  }

  hatched(u: Unit, b: Building) {
    if (u.key === 'hild' && u.faction === 'rime') count(this.game, u.team, USE.hild);
    if (!this.isMaw(b) || u.key !== 'scout' || b.rally) return;
    // behind is away from the middle of the map, where the war is
    const mid = (N * TILE) / 2;
    const dx = b.cx - mid,
      dz = b.cz - mid,
      d = dhypot(dx, dz) || 1;
    const r = (b.size / 2 + 4) * TILE;
    u.command({ type: 'move', x: b.cx + (dx / d) * r + ((u.id % 5) - 2) * TILE, z: b.cz + (dz / d) * r });
  }

  /** A cancelled cocoon gives its larva back. */
  cancelled(b: Building, it: QueueItem) {
    if (this.isMaw(b) && it.kind === 'unit' && it.started) b.larvae = Math.min(SWARM.larvae.cap, b.larvae + 1);
  }

  /** Spawn Larvae: three more at the Maw nearest Hild's mark. False (and the aether back) with none of theirs there. */
  spawnLarvae(caster: Unit, x: number, z: number, r: number) {
    let best: Building | null = null,
      bd = r;
    for (const e of this.game.spatial.query(x, z, r + 3 * TILE)) {
      if (!(e instanceof Building) || e.dead || !e.built || e.team !== caster.team || !this.isMaw(e)) continue;
      const d = e.distTo(x, z);
      if (d <= bd) {
        bd = d;
        best = e;
      }
    }
    if (!best) return false;
    best.larvae = Math.min(SWARM.larvae.cap, Math.max(0, best.larvae) + SWARM.larvae.spawn);
    count(this.game, caster.team, USE.spawn);
    frost(this.game, best.pos.x, best.pos.z, 14);
    return true;
  }

  // ---------------------------------------------------------------------------
  // Drains become buildings (Unit.updateBuild / Building.cancelConstruction call in)

  /** The Drain is spent: the building it laid out grows by itself (Building.update). */
  consume(u: Unit, b: Building) {
    const g = this.game;
    frost(g, b.pos.x, b.pos.z, 12);
    if (u.team === g.localTeam) g.say(u, 'workDone');
    count(g, u.team, USE.drains);
    this.vanish(u);
  }

  /** A site cancelled before it's done gives its Drain back. */
  unmorph(b: Building) {
    if (b.faction !== 'rime' || b.team === NEUTRAL) return;
    this.game.spawnUnit('worker', b.team as Team, 'rime', b.cx, b.cz);
  }

  /** Gone without dying: no corpse, no kill, no Thinning. */
  private vanish(u: Unit) {
    const g = this.game;
    u.hp = 0;
    u.dead = true;
    u.setSelected(false);
    g.deselect(u);
    u.dispose();
  }

  // ---------------------------------------------------------------------------
  // Morphs (the `morph` command)

  morphError(u: Unit): string | null {
    const m = u.faction === 'rime' ? MORPHS[u.key] : undefined;
    if (!m || (m.seer && u.seer)) return 'Cannot morph';
    if (this.cocoons.has(u)) return 'Already morphing';
    const p = this.game.players[u.team as Team];
    if (!p.meets(m.requires)) return 'Requirements not met';
    const lack = p.lacking(m.cost);
    return lack ? `Not enough ${lack === 'oil' ? 'aether' : lack}` : null;
  }

  /** The unit spins an icy cocoon: it can't move or strike, and blows on it are halved (Rime's Frozen) until it hatches. */
  morph(u: Unit): string | null {
    const err = this.morphError(u);
    if (err) return err;
    const m = MORPHS[u.key]!;
    const g = this.game;
    g.players[u.team as Team].spend(m.cost);
    u.idle();
    u.frozenUntil = g.time + m.time;
    this.cocoons.set(u, { into: m.into, at: g.time + m.time, seer: !!m.seer });
    count(g, u.team, USE.morphs);
    return null;
  }

  morphing(u: Unit) {
    return this.cocoons.has(u);
  }

  private hatch(u: Unit, c: { into: UnitKey; seer: boolean }) {
    const g = this.game;
    if (c.seer) {
      u.seer = true;
      return;
    }
    const n = g.spawnUnit(c.into, u.team as Team, u.faction, u.pos.x, u.pos.z, u.heading);
    n.hp = Math.max(1, Math.round(n.maxHp * (u.hp / u.maxHp)));
    if (u.selected && u.team === g.localTeam) {
      g.selection.push(n);
      n.setSelected(true);
    }
    for (const ai of g.ais) if (ai.player.team === u.team) ai.onTrained(n);
    this.vanish(u);
  }

  // ---------------------------------------------------------------------------
  // Burrow (the `burrow` command; Unit.command and Unit.engage call in)

  canBurrow(u: Unit) {
    return u.faction === 'rime' && u.domain === 'land' && !u.def.hero && u.key !== 'hand' && !this.cocoons.has(u) && (u.def.burrowStrike || this.game.players[u.team as Team].researched.has('burrow'));
  }

  /** `keep`: a Lurcher digging in mid-fight keeps its order and its target. */
  burrow(u: Unit, keep = false) {
    if (u.burrowed || !this.canBurrow(u)) return;
    if (!keep) u.stop();
    u.stun(SWARM.burrow);
    u.burrowed = true;
    u.rootedUntil = 1e9;
    count(this.game, u.team, USE.burrow);
    dig(this.game, u);
  }

  unburrow(u: Unit) {
    if (!u.burrowed) return;
    u.burrowed = false;
    u.rootedUntil = this.game.time + SWARM.burrow;
  }

  // ---------------------------------------------------------------------------
  // Hild's tumours and the Defroster's Consume (Combat.cast calls in)

  /** A Rime Tumour where Hild points, if it's her side's rime and open: a small spreader that can be killed. */
  layTumour(caster: Unit, x: number, z: number) {
    const g = this.game,
      team = caster.team as Team;
    const tx = toTile(x),
      tz = toTile(z);
    if (!g.canPlace(team, 'tumour', tx, tz)) return false;
    this.buds.set(g.spawnBuilding('tumour', team, 'rime', tx, tz, true), g.time + SWARM.bud.after);
    count(g, team, USE.tumours);
    frost(g, x, z, 10);
    return true;
  }

  /** Tumours due to bud lay one more each, out on their rime, furthest from their side's Maws; the new one buds in turn. */
  private budding() {
    const g = this.game;
    for (const [b, at] of this.buds) {
      if (b.dead) this.buds.delete(b);
      if (b.dead || g.time < at) continue;
      this.buds.delete(b);
      const team = b.team as Team;
      let best: [number, number] | null = null,
        far = -1;
      for (const [dx, dz] of WAYS) {
        const tx = b.tx + dx * SWARM.bud.reach,
          tz = b.tz + dz * SWARM.bud.reach;
        // (and on open ground all round: one budded into the mouth of a ramp, against the trees, halved the way up)
        if (g.rime.at(tx, tz) !== team + 1 || !g.canPlace(team, 'tumour', tx, tz) || WAYS.some(([ax, az]) => !g.map.landFree(tx + ax, tz + az))) continue;
        let d = 1e9;
        for (const m of g.players[team].buildings) if (!m.dead && isSeat(m.key)) d = Math.min(d, m.distTo(tx * TILE, tz * TILE));
        if (d > far) {
          far = d;
          best = [tx, tz];
        }
      }
      if (best) this.buds.set(g.spawnBuilding('tumour', team, 'rime', best[0], best[1], true), g.time + SWARM.bud.after);
    }
  }

  /** A Defroster eats one of its own Rimelings for aether. */
  devour(caster: Unit, t: Entity | null) {
    if (!(t instanceof Unit) || t.dead || t.team !== caster.team || t.faction !== 'rime' || t.key !== 'melee') return false;
    frost(this.game, t.pos.x, t.pos.z, 8);
    this.vanish(t);
    caster.mana = Math.min(caster.maxMana, caster.mana + SWARM.consume);
    count(this.game, caster.team, USE.consumed);
    return true;
  }

  // ---------------------------------------------------------------------------
  // The Mutelisk's leaping blow (Unit.strike calls in)

  /** The blow lands, then leaps to the nearest foe it hasn't struck within reach, weaker each time. */
  glaive(u: Unit, t: Entity, basic: number, piercing: number) {
    const g = this.game;
    t.damage(g.combat.roll(u, t, basic, piercing), u);
    frost(g, t.pos.x, t.pos.z, 3);
    let at: Entity = t,
      prev: Entity = t,
      k = 1;
    for (let n = 0; n < (u.def.bounces ?? 0); n++) {
      k *= SWARM.glaive.keep;
      let next: Entity | null = null,
        nd = SWARM.glaive.reach * TILE;
      for (const e of g.spatial.query(at.pos.x, at.pos.z, nd + 2)) {
        if (e === at || e === prev || e === t || e.dead || e.team === u.team || g.allied(e.team, u.team) || (e.team === NEUTRAL && !g.isMonster(e)) || !g.canHit(u, e)) continue;
        const d = e.distTo(at.pos.x, at.pos.z);
        if (d < nd) {
          nd = d;
          next = e;
        }
      }
      if (!next) break;
      next.damage(g.combat.roll(u, next, basic * k, piercing * k), u);
      frost(g, next.pos.x, next.pos.z, 2);
      prev = at;
      at = next;
    }
  }

  // ---------------------------------------------------------------------------
  // The Lurcher's spines (Unit.strike calls in)

  /** A line of ice spines from the Lurcher through its target and on past it: everything on the ground in it is struck. */
  spines(u: Unit, t: Entity, basic: number, piercing: number) {
    const g = this.game;
    // a strike gives it away: seen, burrowed or not, for a moment
    u.revealUntil = g.time + SWARM.revealed;
    t.damage(g.combat.roll(u, t, basic, piercing), u);
    const dx = t.pos.x - u.pos.x,
      dz = t.pos.z - u.pos.z;
    const d = dhypot(dx, dz) || 1;
    const ux = dx / d,
      uz = dz / d;
    const b = d + SWARM.spines * TILE;
    for (const e of g.spatial.query(u.pos.x + (ux * b) / 2, u.pos.z + (uz * b) / 2, b / 2 + 3)) {
      if (e === t || e.dead || e.team === u.team || (e.team === NEUTRAL && !g.isMonster(e)) || !g.canHit(u, e)) continue;
      if (e instanceof Unit && e.domain === 'air') continue;
      const rx = e.pos.x - u.pos.x,
        rz = e.pos.z - u.pos.z;
      const along = rx * ux + rz * uz;
      if (along < 0 || along > b || Math.abs(rx * uz - rz * ux) > TILE * 0.5 + e.radius * 0.5) continue;
      e.damage(g.combat.roll(u, e, basic, piercing), u);
    }
    if (g.isVisible(u) || g.isVisible(t)) for (let s = 0.2; s <= 1; s += 0.2) frost(g, u.pos.x + ux * b * s, u.pos.z + uz * b * s, 3);
  }

  // ---------------------------------------------------------------------------

  tick(dt: number) {
    if (!this.active) return;
    const g = this.game;
    if (this.cocoons.size)
      for (const [u, c] of this.cocoons) {
        if (u.dead) this.cocoons.delete(u);
        else if (g.time >= c.at) {
          this.cocoons.delete(u);
          this.hatch(u, c);
        }
      }
    // every one of them mends anywhere, a little, and more on their rime
    if ((this.regenT += dt) < 0.5) return;
    const step = this.regenT;
    this.regenT = 0;
    if (this.buds.size) this.budding();
    for (const p of g.players) {
      if (p.faction !== 'rime') continue;
      for (const u of p.units) {
        if (u.dead || u.hidden || u.hp >= u.maxHp) continue;
        const rate = g.rime.at(toTile(u.pos.x), toTile(u.pos.z)) === p.team + 1 ? SWARM.regen.rime : u.key === 'hand' ? 0 : SWARM.regen.anywhere;
        u.hp = Math.min(u.maxHp, u.hp + rate * step);
      }
    }
  }

  hash() {
    let h = this.cocoons.size;
    for (const p of this.game.players) {
      if (p.faction !== 'rime') continue;
      for (const b of p.buildings) if (!b.dead && isSeat(b.key)) h = Math.imul(h ^ (b.larvae + 7 * Math.floor(b.larvaT * 8)), 0x01000193);
      for (const u of p.units) if (u.burrowed || u.seer) h = Math.imul(h ^ (u.id * 2 + (u.burrowed ? 1 : 0)), 0x01000193);
    }
    return h;
  }
}

// ---------------------------------------------------------------------------
// Presentation: the swarm's only calls into the view (view: these become events when the sim/view split lands)

/** A puff of ice motes at a spot the local player can see (the view owns their colour: Effects.rimeMotes). */
function frost(g: Game, x: number, z: number, n: number) {
  if (!g.fog.isVisible(x, z)) return;
  g.fx.rimeMotes({ x, y: g.map.heightAt(x, z) + 0.4, z }, n);
}

/** Dust where a unit digs in. */
function dig(g: Game, u: Unit) {
  if (g.isVisible(u)) g.fx.dust(u.pos);
}
