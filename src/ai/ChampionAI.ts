/**
 * The Lionguard's and the Tuskborn's champions in the computer's hands (docs/factions): raise the Lion Knight
 * or the Old Tusk once the keep stands (a fallen one waits four minutes), and use their gifts in a fight;
 * the Tuskborn raise a Great Tusker once the Citadel stands.
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { SPELLS, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import { TILE } from '../world/GameMap';
import { colossusAllowed, hearsHymn } from '../core/Lionguard';
import type { Intel } from './Intel';
import type { Building } from '../entities/Building';
import { buildingDef, unitDef, type BuildingKey, type Team } from '../core/defs';

export class ChampionPlan {
  private fell = -1e9;
  readonly key: UnitKey;

  constructor(
    private game: Game,
    private player: Player,
    private intel: Intel,
  ) {
    this.key = player.faction === 'crown' ? 'lionknight' : 'oldtusk';
  }

  onDeath(e: Entity) {
    if (e instanceof Unit && e.key === this.key && e.team === this.player.team) this.fell = this.game.time;
  }

  private alive() {
    return this.player.units.find((u) => !u.dead && u.key === this.key) ?? null;
  }

  private due() {
    const p = this.player;
    return p.has('keep') && !this.alive() && this.game.time - this.fell > 240 && !p.buildings.some((b) => b.queue.some((q) => q.key === this.key));
  }

  /** Gold held back while the champion is due. */
  reserve() {
    return this.due() ? 900 : 0;
  }

  raise() {
    const p = this.player;
    // the Great Tusker once the Citadel stands and the stores can carry it
    if (p.faction === 'horn' && p.has('castle') && p.gold >= 2600 && p.oil >= 420 && !p.units.some((u) => !u.dead && u.key === 'tusker'))
      p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('tusker') && b.queue.length === 0)?.enqueue('unit', 'tusker');
    if (!this.due() || p.gold < 900 || p.oil < 100) return;
    p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes(this.key) && b.queue.length === 0)?.enqueue('unit', this.key);
  }

  /** The Lion Knight breaches the nearest enemy building she reaches; the Old Tusk drums when her warband is in a fight. */
  use() {
    const u = this.alive();
    if (!u || u.order.type === 'cast') return;
    const g = this.game;
    // only what this side has seen: the buildings and soldiers its intel holds
    const foeTeams = g.foes(u.team);
    if (u.key === 'lionknight') {
      if (u.mana < g.manaCost(SPELLS.breach.mana)) return;
      let best: Building | null = null,
        bd = 5 * TILE;
      for (const t of foeTeams)
        for (const b of this.intel.buildingsOf(t)) {
          const d = b.dead ? 1e9 : b.distTo(u.pos.x, u.pos.z);
          if (d < bd) {
            bd = d;
            best = b;
          }
        }
      if (best) u.command({ type: 'cast', spell: 'breach', x: best.cx, z: best.cz });
      return;
    }
    if (u.mana < g.manaCost(SPELLS.blooddrum.mana)) return;
    let allies = 0,
      foes = 0;
    for (const e of g.spatial.query(u.pos.x, u.pos.z, 4 * TILE)) if (e instanceof Unit && !e.dead && !e.isWorker && e.team === u.team && e.distTo(u.pos.x, u.pos.z) <= 4 * TILE) allies++;
    for (const t of foeTeams) for (const e of this.intel.armyOf(t)) if (!e.dead && e.distTo(u.pos.x, u.pos.z) <= 6 * TILE) foes++;
    if (allies >= 5 && foes >= 3) u.command({ type: 'cast', spell: 'blooddrum', x: u.pos.x, z: u.pos.z });
  }

  /** The Lionguard keep a Herald on the road once the Keep stands: it walks into the nearest seat (or tower) they know of. */
  herald() {
    const p = this.player,
      g = this.game;
    if (p.faction !== 'crown' || !p.has('keep')) return;
    const h = p.units.find((u) => !u.dead && u.key === 'herald');
    if (!h) {
      if (p.gold >= 1500 && !p.buildings.some((b) => b.queue.some((q) => q.key === 'herald')))
        p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('herald') && b.queue.length === 0)?.enqueue('unit', 'herald');
      return;
    }
    if (h.order.type === 'attack') return;
    let best: Building | null = null,
      bd = 1e9;
    for (const t of g.foes(h.team))
      for (const b of this.intel.buildingsOf(t)) {
        if (b.dead || !(b.def.seat || b.def.weapon)) continue;
        const d = b.distTo(h.pos.x, h.pos.z) + (b.def.seat ? 0 : 40);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
    if (best) h.command({ type: 'attack', target: best });
  }

  /** The Lionguard keep two Chapel Friars once the Chapel stands; each sings at the dearest foe it has seen in reach. */
  friars() {
    const p = this.player,
      g = this.game;
    if (p.faction !== 'crown' || !p.has('chapel')) return;
    const fs = p.units.filter((u) => !u.dead && u.key === 'friar');
    if (fs.length < 2 && p.gold >= 1400 && p.oil >= 200 && !p.buildings.some((b) => b.queue.some((q) => q.key === 'friar')))
      p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('friar') && b.queue.length === 0)?.enqueue('unit', 'friar');
    for (const f of fs) {
      if (f.hymnOn || f.order.type === 'cast' || f.mana < g.manaCost(SPELLS.convert.mana)) continue;
      let best: Unit | null = null,
        worth = 0;
      for (const t of g.foes(f.team))
        for (const e of this.intel.armyOf(t)) {
          if (!hearsHymn(e) || e.distTo(f.pos.x, f.pos.z) > 5 * TILE) continue;
          const w = unitDef(e.faction, e.key).cost.gold;
          if (w > worth) {
            worth = w;
            best = e;
          }
        }
      if (best) f.command({ type: 'cast', spell: 'convert', target: best });
    }
  }

  /** The Lionguard lay the Colossus near home once they can, and put four Serfs on it together. */
  colossus(hall: Building | null, findSpot: (k: BuildingKey, x: number, z: number, minR: number, maxR: number) => [number, number] | null) {
    const p = this.player,
      g = this.game;
    if (p.faction !== 'crown' || !hall || !p.has('castle') || !p.has('chapel')) return;
    const cost = buildingDef('crown', 'colossus').cost;
    const site = p.buildings.find((b) => !b.dead && b.key === 'colossus' && !b.built);
    if (!site && (!colossusAllowed(g, p.team as Team) || p.gold < cost.gold + 200 || p.oil < cost.oil + 20)) return;
    const at = site ? [site.tx, site.tz] : findSpot('colossus', hall.cx, hall.cz, 6, 18);
    if (!at) return;
    const crew = p.units.filter((u) => !u.dead && u.isWorker && u.order.type === 'build' && u.order.key === 'colossus').length;
    for (const u of p.units.filter((u) => !u.dead && u.isWorker && !u.hidden && u.order.type !== 'build' && u.order.type !== 'staff').slice(0, Math.max(0, 4 - crew)))
      u.command({ type: 'build', key: 'colossus', tx: at[0], tz: at[1] });
  }
}

/** The Thornwild's Old Rowan in the computer's hands: called at the Mother Tree, gathering his people to a fight; hurt Stoneroots feed. */
export class RowanPlan {
  constructor(
    private game: Game,
    private player: Player,
    private intel: Intel,
  ) {}

  /** `busy`: units out on a wave (AI.ts's attackers), which a recall must never pull home. */
  act(busy: (u: Unit) => boolean = () => false) {
    const p = this.player,
      g = this.game;
    const rowan = p.units.find((u) => !u.dead && u.key === 'rowan');
    if (!rowan) {
      if (p.has('castle') && p.gold >= 2300 && p.oil >= 550 && !p.buildings.some((b) => b.queue.some((q) => q.key === 'rowan')))
        p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('rowan') && b.queue.length === 0)?.enqueue('unit', 'rowan');
    } else if (rowan.mana >= g.manaCost(SPELLS.recall.mana) && rowan.order.type !== 'cast') {
      // facing foes it has seen, Rowan gathers a band that is far off
      // (a real threat only, and never a band out on a wave: recalling the attack home mid-strike stalled games)
      const foes = g.foes(rowan.team).reduce((n: number, t) => n + this.intel.armyOf(t).filter((e) => !e.dead && e.distTo(rowan.pos.x, rowan.pos.z) <= 10 * TILE).length, 0) >= 6;
      const far = p.units.filter((u) => !u.dead && u.woods && !u.isWorker && !busy(u) && u.distTo(rowan.pos.x, rowan.pos.z) > 20 * TILE);
      if (foes && far.length >= 6) {
        const x = far.reduce((s, u) => s + u.pos.x, 0) / far.length,
          z = far.reduce((s, u) => s + u.pos.z, 0) / far.length;
        rowan.command({ type: 'cast', spell: 'recall', x, z });
      }
    }
    // a Stoneroot below half its health eats the tree beside it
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
