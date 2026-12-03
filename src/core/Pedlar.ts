/**
 * The Pedlar's Wagon: a neutral trader that rolls round the Vale's villages on a fixed round and sells
 * to any side with a soldier alongside. Wares are one-shot scrolls (defs `WARES`); each side has its own
 * stock of each, which comes back over time, and it hires out lairbreakers (in their own make, so a
 * hired one earns no Free Company shares: Companies.isCompany). Buying is the `buy` command.
 */
import { NEUTRAL, PEDLAR_REACH, UNITS, WARES, WARE_NAMES, type Team, type WareKey } from './defs';
import type { Game } from './Game';
import { Unit } from '../entities/Unit';
import { N, TILE, tc, toTile } from '../world/GameMap';
import { srand } from './rng';
import { count, defineUsage } from './usage';
import { datan2, dhypot } from './dmath';

const PEDLAR_BOUGHT = defineUsage({ id: 'pedlar.bought', about: "wares bought from the Pedlar's Wagon", after: 25, min: 0.25 });

/** When the wagon first rolls in, and how long it trades at each stop. */
const ARRIVES = 180;
export const TRADES = 45;

export class Pedlar {
  wagon: Unit | null = null;
  /** When it first rolls in (the determinism check stages it sooner). */
  arrives = ARRIVES;
  /** Its round: a spot beside each village, in order round the map's middle. */
  private stops: { x: number; z: number }[] = [];
  private next = 0;
  /** When trading ends at this stop (-1 while on the road). */
  tradeUntil = -1;
  /** Per side, per ware: what is left, and when one more comes in. */
  private stock: Record<WareKey, { n: number; at: number }>[] = [];

  constructor(private g: Game) {}

  get trading() {
    return !!this.wagon && this.tradeUntil > this.g.time;
  }

  /** Once a second (Sites.tick). */
  tick() {
    const g = this.g;
    if (g.time < this.arrives) return;
    if (!this.wagon) return this.arrive();
    const w = this.wagon;
    if (this.tradeUntil > 0) {
      if (g.time < this.tradeUntil) return;
      // packed up: on to the next village
      this.tradeUntil = -1;
      this.next = (this.next + 1) % this.stops.length;
      const s = this.stops[this.next];
      w.command({ type: 'move', x: s.x, z: s.z });
      return;
    }
    const s = this.stops[this.next];
    if (dhypot(w.pos.x - s.x, w.pos.z - s.z) < 4 * TILE || w.order.type === 'idle') {
      this.tradeUntil = g.time + TRADES;
      w.stop();
    }
  }

  private arrive() {
    const g = this.g;
    const m = g.map;
    if (!m.villages.length) return;
    const mid = (N * TILE) / 2;
    // a spot on each village's inner side, toward the middle of the map
    this.stops = m.villages
      .map((v) => {
        const cx = tc(v.tx + 1),
          cz = tc(v.tz + 1);
        const d = dhypot(mid - cx, mid - cz) || 1;
        return { x: cx + ((mid - cx) / d) * 5 * TILE, z: cz + ((mid - cz) / d) * 5 * TILE, a: datan2(cz - mid, cx - mid) };
      })
      .sort((a, b) => a.a - b.a);
    this.next = Math.floor(srand() * this.stops.length);
    const s = this.stops[this.next];
    this.wagon = g.spawnUnit('pedlar', NEUTRAL, 'neutral', s.x, s.z);
    this.tradeUntil = g.time + TRADES;
    this.stock = g.players.map(() => {
      const o = {} as Record<WareKey, { n: number; at: number }>;
      for (const k of Object.keys(WARES) as WareKey[]) o[k] = { n: WARES[k].stock, at: 0 };
      return o;
    });
    g.fx.poof(this.wagon.pos);
    for (const t of g.teams()) g.notify(t, "A pedlar's wagon rolls into the Vale: scrolls and lairbreakers for hire", 'info');
  }

  /** What a side has left of a ware, and when one more comes in (0 when full). Reads only: the HUD calls it. */
  left(team: Team, k: WareKey): { n: number; at: number } {
    const s = this.stock[team]?.[k];
    if (!s) return { n: 0, at: 0 };
    if (!s.at || this.g.time < s.at) return s;
    const w = WARES[k];
    const gained = 1 + Math.floor((this.g.time - s.at) / w.restock);
    const n = Math.min(w.stock, s.n + gained);
    return { n, at: n < w.stock ? s.at + gained * w.restock : 0 };
  }

  /** Has this side a soldier close enough to trade? */
  canTrade(team: Team): boolean {
    const w = this.wagon;
    if (!w || !this.trading) return false;
    for (const e of this.g.spatial.query(w.pos.x, w.pos.z, PEDLAR_REACH.trade * TILE)) if (e instanceof Unit && e.team === team && !e.dead && e.domain === 'land' && dhypot(e.pos.x - w.pos.x, e.pos.z - w.pos.z) < PEDLAR_REACH.trade * TILE) return true;
    return false;
  }

  /** Why a side can't buy this now, or null; `cost` false leaves the price to the caller. */
  refusal(team: Team, k: WareKey, cost = true): string | null {
    if (!this.trading) return 'The pedlar is on the road';
    if (!this.canTrade(team)) return 'Bring a soldier beside the wagon to trade';
    const s = this.left(team, k);
    if (!s.n) return `Sold out: more in ${Math.ceil(s.at - this.g.time)} seconds`;
    const p = this.g.players[team];
    const hire = WARES[k].hire;
    if (hire && p.foodUsed + UNITS[hire.unit].food > p.foodCap) return 'Not enough supply';
    const lack = cost && p.lacking(WARES[k].cost);
    if (lack) return `Not enough ${lack === 'oil' ? 'aether' : lack}`;
    return null;
  }

  /** A free tile beside the wagon (its own spot if the ground round it is full). */
  private spotBeside(w: Unit) {
    const m = this.g.map;
    const tx = toTile(w.pos.x),
      tz = toTile(w.pos.z);
    for (let r = 1; r <= 4; r++)
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r && m.landFree(tx + dx, tz + dz)) return { x: tc(tx + dx), z: tc(tz + dz) };
    return { x: w.pos.x, z: w.pos.z };
  }

  buy(team: Team, id: number, k: WareKey, x = 0, z = 0): string | null {
    const g = this.g;
    const w = this.wagon;
    if (!w || w.id !== id) return null;
    const no = this.refusal(team, k);
    if (no) return no;
    const p = g.players[team];
    p.spend(WARES[k].cost);
    count(g, team, PEDLAR_BOUGHT);
    const s = this.left(team, k);
    this.stock[team][k] = { n: s.n - 1, at: s.at || g.time + WARES[k].restock };
    const R = PEDLAR_REACH.ware * TILE;
    const near = () => p.units.filter((u) => !u.dead && !u.hidden && !u.isWorker && dhypot(u.pos.x - w.pos.x, u.pos.z - w.pos.z) < R);
    const hire = WARES[k].hire;
    if (hire) {
      const at = this.spotBeside(w);
      const u = g.spawnUnit(hire.unit, team, hire.faction, at.x, at.z);
      g.fx.poof(u.pos);
      g.sound.play('coin', w.pos);
      g.notify(team, 'A lairbreaker signs on at the wagon', 'good');
      return null;
    }
    if (k === 'farsight') {
      g.sites.sights.push({ team, x, z, r: 12, until: g.time + 20 });
      g.fx.magicBurst(w.pos.clone().setY(1.5), [0.6, 0.8, 1.4], 10);
    } else if (k === 'mending') {
      for (const u of near()) {
        u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.5);
        g.fx.magicBurst(u.pos.clone().setY(1), [0.5, 1.4, 0.6], 4);
      }
    } else {
      for (const u of near()) {
        u.strideUntil = g.time + 20;
        g.fx.magicBurst(u.pos.clone().setY(0.6), [1.3, 1.1, 0.5], 3);
      }
    }
    g.sound.play('coin', w.pos);
    g.notify(team, `${WARE_NAMES[k]} bought and read`, 'good');
    return null;
  }
}
