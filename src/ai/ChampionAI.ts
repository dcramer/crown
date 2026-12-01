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
import { breachTarget, colossusAllowed } from '../core/Lionguard';
import type { Building } from '../entities/Building';
import { buildingDef, type BuildingKey, type Team } from '../core/defs';

export class ChampionPlan {
  private fell = -1e9;
  readonly key: UnitKey;

  constructor(
    private game: Game,
    private player: Player,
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
    if (p.faction === 'horn' && p.has('castle') && p.gold >= 3000 && p.oil >= 450 && !p.units.some((u) => !u.dead && u.key === 'tusker'))
      p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('tusker') && b.queue.length === 0)?.enqueue('unit', 'tusker');
    if (!this.due() || p.gold < 900 || p.oil < 100) return;
    p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes(this.key) && b.queue.length === 0)?.enqueue('unit', this.key);
  }

  /** The Lion Knight breaches the nearest enemy building she reaches; the Old Tusk drums when her warband is in a fight. */
  use() {
    const u = this.alive();
    if (!u || u.order.type === 'cast') return;
    const g = this.game;
    if (u.key === 'lionknight') {
      if (u.mana < g.manaCost(SPELLS.breach.mana)) return;
      const b = breachTarget(g, u, u.pos.x, u.pos.z, 5 * TILE);
      if (b) u.command({ type: 'cast', spell: 'breach', x: b.cx, z: b.cz });
      return;
    }
    if (u.mana < g.manaCost(SPELLS.blooddrum.mana)) return;
    let allies = 0,
      foes = 0;
    for (const e of g.spatial.query(u.pos.x, u.pos.z, 6 * TILE)) {
      if (!(e instanceof Unit) || e.dead || e.isWorker) continue;
      if (g.allied(e.team, u.team)) allies += e.distTo(u.pos.x, u.pos.z) <= 4 * TILE ? 1 : 0;
      else if (e.team !== 8) foes++;
    }
    if (allies >= 5 && foes >= 3) u.command({ type: 'cast', spell: 'blooddrum', x: u.pos.x, z: u.pos.z });
  }

  /** The Lionguard lay the Colossus near home once they can, and put four Serfs on it together. */
  colossus(hall: Building | null, findSpot: (k: BuildingKey, x: number, z: number, minR: number, maxR: number) => [number, number] | null) {
    const p = this.player,
      g = this.game;
    if (p.faction !== 'crown' || !hall || !p.has('castle') || !p.has('chapel')) return;
    const cost = buildingDef('crown', 'colossus').cost;
    const site = p.buildings.find((b) => !b.dead && b.key === 'colossus' && !b.built);
    if (!site && (!colossusAllowed(g, p.team as Team) || p.gold < cost.gold + 600 || p.oil < cost.oil + 100)) return;
    const at = site ? [site.tx, site.tz] : findSpot('colossus', hall.cx, hall.cz, 6, 18);
    if (!at) return;
    const crew = p.units.filter((u) => !u.dead && u.isWorker && u.order.type === 'build' && u.order.key === 'colossus').length;
    for (const u of p.units.filter((u) => !u.dead && u.isWorker && !u.hidden && u.order.type !== 'build' && u.order.type !== 'staff').slice(0, Math.max(0, 4 - crew)))
      u.command({ type: 'build', key: 'colossus', tx: at[0], tz: at[1] });
  }
}
