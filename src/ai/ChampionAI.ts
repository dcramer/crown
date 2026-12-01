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
import { breachTarget } from '../core/Lionguard';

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
}
