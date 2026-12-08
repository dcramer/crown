/**
 * A scripted player for tests: it plays one side only through commands (src/core/Commands.ts), the
 * way a person at the keyboard does, never by touching units directly. The determinism check records
 * what it sends and replays the log; the online test runs one in each browser of a networked match.
 *
 * It is no strategist: workers, the mine crew, farms, a barracks and a mill, soldiers, and every so
 * often a march on the enemy's hall, with a few stops, patrols, queued moves, follows, rallies and
 * cancels to cover the other commands.
 */
import type { Game } from './Game';
import { isSeat, BUILDINGS, type BuildingKey, type Team, NEUTRAL } from './defs';
import type { Command } from './Commands';
import { moveCmd, orderCmd } from './Commands';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { tc } from '../world/GameMap';
import { mulberry32 } from './util';
import { dcos, dhypot, dsin } from './dmath';
import { gnashBotBuild } from './Gnash';
import { veinToMine } from './Carry';

export class ScriptBot {
  private next = 0;
  private wave = 0;
  /** The bot's own choices: a stream apart from the sim's, so replaying its log draws nothing extra. */
  private rnd: () => number;

  constructor(
    readonly team: Team,
    seed = 1,
  ) {
    this.rnd = mulberry32(seed * 7919 + team);
  }

  /** Look at the game and send whatever this side should do now. Acts about once a second. */
  update(g: Game, send: (c: Command) => void) {
    if (g.frameNo < this.next) return;
    this.next = g.frameNo + 60;
    const p = g.players[this.team];
    if (p.defeated) return;
    const mine = (e: unknown): e is Unit => e instanceof Unit && e.team === this.team && !e.dead && !e.hidden;
    const units = p.units.filter(mine);
    const blds = p.buildings.filter((b) => !b.dead);
    const hall = blds.find((b) => isSeat(b.key));
    const workers = units.filter((u) => u.isWorker);
    const soldiers = units.filter((u) => !u.isWorker && u.def.basic + u.def.piercing > 0);
    const has = (k: BuildingKey) => blds.some((b) => b.key === k);
    const queue = (b: Building, kind: 'unit' | 'research' | 'upgrade', key: string, alt?: number[]) => {
      if (!b.built || b.queue.length >= 2) return;
      if (b.queueError(kind, key as never)) return;
      send(alt?.length ? { k: 'queue', b: b.id, kind, key: key as never, alt } : { k: 'queue', b: b.id, kind, key: key as never });
    };
    if (!hall) return;

    // workers: enough to crew the mine works and build; the rest of the gold goes on soldiers
    if (workers.length < 7 && p.foodUsed < p.foodCap) queue(hall, 'unit', 'worker');
    const works = blds.find((b) => b.key === 'mineworks' && b.built && b.def.crew && b.inside < b.def.crew);
    const idle = workers.filter((w) => w.order.type === 'idle');
    if (works && idle.length) send(orderCmd(idle.slice(0, works.def.crew! - works.inside), { type: 'staff', target: works }));
    // (a carrying people's hands mine the vein by their camp instead: Carry.ts)
    const dig = idle.length > 2 ? veinToMine(g, this.team, hall.pos) : null;
    if (dig) send(orderCmd(idle.slice(2, 2 + dig.room), { type: 'mine', target: dig.vein }));

    const builder = idle[1] ?? workers.find((w) => w.order.type !== 'build' && !w.hidden);
    const building = workers.some((w) => w.order.type === 'build');
    const want: BuildingKey | null =
      p.foodCap - p.foodUsed < (has('barracks') ? 3 : 1) && p.foodCap < 200 ? 'farm' : !has('barracks') ? 'barracks' : !has('mill') && soldiers.length > 4 ? 'mill' : p.gold > 2500 ? 'farm' : null;
    // (the Gnash build at the Yurt's sidebar)
    if (p.faction === 'horn') gnashBotBuild(g, this.team, want, send);
    else if (want && builder && !building && !p.lacking(BUILDINGS[want].cost)) {
      const spot = this.spotNear(g, want, hall, builder);
      if (spot) send(orderCmd([builder], { type: 'build', key: want, tx: spot[0], tz: spot[1] }));
    }

    // soldiers from every barracks; the odd cancel
    const barracks = blds.filter((b) => b.key === 'barracks' && b.built);
    for (const b of barracks) {
      queue(b, 'unit', p.has('mill') && this.rnd() < 0.4 ? 'ranged' : 'melee', barracks.filter((x) => x !== b).map((x) => x.id));
      if (b.queue.length >= 2 && this.rnd() < 0.05) send({ k: 'unqueue', b: b.id, i: b.queue.length - 1 });
      if (!b.rally) send({ k: 'rally', b: b.id, x: b.cx + 6, z: b.cz + 6 });
    }

    // the army: gather, sometimes patrol or stop, and march once it's big enough
    // the first waves clear the nearest monsters; later ones go for the enemy's hall
    // the nearest foe still standing (allies are left alone)
    const rivals = g.players.filter((q) => !g.allied(q.team, this.team) && !q.defeated).map((q) => g.map.starts[q.team]);
    const enemy = rivals.sort((x, y) => dhypot(x.tx - hall.tx, x.tz - hall.tz) - dhypot(y.tx - hall.tx, y.tz - hall.tz))[0] ?? g.map.starts[this.team];
    let ex = tc(enemy.tx) + 2,
      ez = tc(enemy.tz) + 2;
    if (this.wave < 2) {
      const prey = g.entities
        .filter((e) => e.team === NEUTRAL && !e.dead && g.isMonster(e))
        .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0];
      if (prey) [ex, ez] = [prey.pos.x, prey.pos.z];
    }
    if (soldiers.length >= 4 + this.wave * 2) {
      this.wave++;
      send(moveCmd(soldiers, ex, ez, 'attackMove'));
    } else if (soldiers.length && this.rnd() < 0.08) {
      const s = soldiers[(this.rnd() * soldiers.length) | 0];
      const r = this.rnd();
      if (r < 0.3) send({ k: 'stop', u: [s.id] });
      else if (r < 0.6) send(moveCmd([s], s.pos.x + (this.rnd() - 0.5) * 12, s.pos.z + (this.rnd() - 0.5) * 12, 'patrol'));
      else if (r < 0.8) send(moveCmd([s], s.pos.x + (this.rnd() - 0.5) * 12, s.pos.z + (this.rnd() - 0.5) * 12, 'move', true));
      else if (s !== soldiers[0]) send(orderCmd([s], { type: 'follow', target: soldiers[0] }));
    }
  }

  /** A free spot for a building near the hall, spiralling out. */
  private spotNear(g: Game, key: BuildingKey, hall: Building, builder: Unit): [number, number] | null {
    const off = (this.rnd() * 8) | 0;
    for (let r = 4; r < 22; r += 2)
      for (let i = 0; i < 16; i++) {
        const a = ((i + off) / 16) * Math.PI * 2;
        const tx = Math.round(hall.tx + 2 + dcos(a) * r),
          tz = Math.round(hall.tz + 2 + dsin(a) * r);
        if (g.canPlace(this.team, key, tx, tz, builder)) return [tx, tz];
      }
    return null;
  }
}
