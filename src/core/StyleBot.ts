/**
 * Scripted opponents for the AI's scenario sims (docs/AI.md, "Measuring it"; src/scenarios.ts). Each plays one
 * side through commands, as a person at the keyboard does, in one of a few styles a competent AI must handle
 * without standing idle:
 *
 * - `turtle`: towers and two barracks, an army kept home, never attacks;
 * - `wall`: a turtle that also rings its base (home vein included) in walls, the front first;
 * - `rush`: two barracks first and every soldier at the foe's hall from minute two and a half, again and again;
 * - `expand`: a works on every free vein it can reach, a big crew, a token army at home.
 *
 * The turtle and the wall began as the Thornwild session's idle check (TurtleBot). A bot draws no randomness,
 * so a scenario is a pure function of its seed like any game. `script` is the determinism check's ScriptBot.
 */
import type { Game } from './Game';
import { gnashBotBuild } from './Gnash';
import { veinToMine } from './Carry';
import { isSeat, buildingDef, type BuildingKey, type Team, NEUTRAL } from './defs';
import type { Command } from './Commands';
import { moveCmd, orderCmd } from './Commands';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import { TILE, tc } from '../world/GameMap';
import { dcos, dsin, datan2 } from './dmath';
import { ScriptBot } from './ScriptBot';
import { ExploitBot, EXPLOITS, type ExploitKind } from './ExploitBot';

export type BotKind = 'turtle' | 'wall' | 'rush' | 'expand' | 'script' | ExploitKind;
export interface Bot {
  readonly team: Team;
  update(g: Game, send: (c: Command) => void): void;
}

export function makeBot(kind: BotKind, team: Team, seed: number): Bot {
  if ((EXPLOITS as string[]).includes(kind)) return new ExploitBot(team, kind as ExploitKind);
  return kind === 'script' ? new ScriptBot(team, seed) : new StyleBot(team, kind as StyleKind);
}
type StyleKind = 'turtle' | 'wall' | 'rush' | 'expand';

export class StyleBot implements Bot {
  private next = 0;
  private ring: [number, number][] | null = null;

  constructor(
    readonly team: Team,
    readonly style: StyleKind,
  ) {}

  update(g: Game, send: (c: Command) => void) {
    if (g.frameNo < this.next) return;
    this.next = g.frameNo + 60;
    const p = g.players[this.team];
    if (p.defeated) return;
    const units = p.units.filter((u) => !u.dead && !u.hidden);
    const blds = p.buildings.filter((b) => !b.dead);
    const hall = blds.find((b) => isSeat(b.key));
    if (!hall) return;
    const workers = units.filter((u) => u.isWorker);
    const soldiers = units.filter((u) => !u.isWorker && u.def.basic + u.def.piercing > 0 && u.domain === 'land');
    const count = (k: BuildingKey) => blds.filter((b) => b.key === k).length + workers.filter((w) => w.order.type === 'build' && w.order.key === k).length;
    const def = (k: BuildingKey) => buildingDef(p.faction, k);
    const queue = (b: Building, key: string) => {
      if (b.built && b.queue.length < 2 && !b.queueError('unit', key as never)) send({ k: 'queue', b: b.id, kind: 'unit', key: key as never });
    };
    const expand = this.style === 'expand',
      rush = this.style === 'rush';

    if (workers.length < (expand ? 24 : rush ? 8 : 12) && p.foodUsed < p.foodCap) queue(hall, 'worker');
    const idle = workers.filter((w) => w.order.type === 'idle');
    for (const works of blds.filter((b) => b.built && b.def.crewYield && b.def.crew && b.inside < b.def.crew!)) {
      const crew = idle.splice(0, works.def.crew! - works.inside);
      if (crew.length) send(orderCmd(crew, { type: 'staff', target: works }));
    }
    // (a carrying people's hands mine the vein by their camp: Carry.ts)
    const mine = idle.length > 1 ? veinToMine(g, this.team, hall.pos) : null;
    if (mine) send(orderCmd(idle.splice(1, mine.room), { type: 'mine', target: mine.vein }));

    // what to raise next: supply, a vein, production, towers, then the wall
    const builder = idle[0] ?? workers.find((w) => w.order.type !== 'build');
    const building = workers.filter((w) => w.order.type === 'build').length;
    const can = (k: BuildingKey) => p.meets(def(k).requires) && !p.lacking(def(k).cost);
    if (builder && building < (expand ? 4 : 3)) {
      const reach = expand ? 70 * TILE : 45;
      const vein = g.entities.find(
        (e): e is Building => e instanceof Building && e.key === 'goldmine' && !e.dead && e.gold > 0 && e.team === NEUTRAL && e.distTo(hall.cx, hall.cz) < reach && !monsters(g, e) && g.canPlace(this.team, 'mineworks', e.tx, e.tz, builder),
      );
      const farmUp = blds.some((b) => b.key === 'farm' && !b.built);
      const want: BuildingKey | null =
        p.foodCap - p.foodUsed < 4 && p.foodCap < 200 && !farmUp ? 'farm'
        : rush && count('barracks') < 2 ? 'barracks'
        : vein && (expand || count('mineworks') < 1) ? 'mineworks'
        : count('barracks') < 1 ? 'barracks'
        : !rush && count('mill') < 1 ? 'mill'
        : !rush && count('tower') < (expand ? 2 : 6) ? 'tower'
        : !rush && count('barracks') < 2 ? 'barracks'
        : !rush && count('smith') < 1 ? 'smith'
        : null;
      if (want === 'mineworks' && vein && can('mineworks')) send(orderCmd([builder], { type: 'build', key: 'mineworks', tx: vein.tx, tz: vein.tz }));
      // (the Gnash raise the rest at the Yurt's sidebar)
      else if (p.faction === 'horn') gnashBotBuild(g, this.team, want, send);
      else if (want && can(want)) {
        const spot = this.spot(g, want, hall, builder, want === 'tower' ? 9 : 5, want === 'tower' ? 15 : 18);
        if (spot) send(orderCmd([builder], { type: 'build', key: want, tx: spot[0], tz: spot[1] }));
      } else if (!want && this.style === 'wall' && can('wall') && p.gold > 400) this.wall(g, hall, workers, send);
    }

    // soldiers: the rush sends everything at the foe's hall every minute from 2:30; the rest keep them home
    const cap = expand ? 12 : 40;
    if (soldiers.length < cap) for (const b of blds.filter((x) => x.key === 'barracks')) queue(b, !rush && p.has('mill') && soldiers.length % 2 ? 'ranged' : 'melee');
    if (rush && g.time >= 150 && soldiers.length >= 3 && g.frameNo % 3600 < 60) {
      const foe = g.foes(this.team)[0];
      const seat = foe === undefined ? null : g.players[foe].buildings.find((b) => !b.dead && isSeat(b.key));
      const s = foe === undefined ? null : g.map.starts[foe];
      if (seat) send(moveCmd(soldiers, seat.cx, seat.cz, 'attackMove'));
      else if (s) send(moveCmd(soldiers, tc(s.tx + 2), tc(s.tz + 2), 'attackMove'));
      return;
    }
    if (rush) return;
    const hit = blds.find((b) => b.lastAttacker && !b.lastAttacker.dead && g.time - b.lastHitTime < 3);
    if (hit) send(moveCmd(soldiers.filter((u) => u.order.type !== 'attack'), hit.cx, hit.cz, 'attackMove'));
    else {
      const strays = soldiers.filter((u) => u.order.type === 'idle' && hall.distTo(u.pos.x, u.pos.z) > 20);
      if (strays.length) send(moveCmd(strays, hall.cx, hall.cz + 8, 'move'));
    }
  }

  /** Lay the next wall tile on the ring, the stretch facing the nearest foe first. */
  private wall(g: Game, hall: Building, workers: Unit[], send: (c: Command) => void) {
    if (!this.ring) {
      const vein = g.entities
        .filter((e): e is Building => e instanceof Building && e.key === 'goldmine' && !e.dead && e.distTo(hall.cx, hall.cz) < 45)
        .sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz))[0];
      const r = Math.min(26, Math.max(15, vein ? vein.distTo(hall.cx, hall.cz) / TILE + 6 : 15));
      const foe = g.foes(this.team).map((t) => g.map.starts[t])[0] ?? g.map.starts[this.team];
      const face = datan2(tc(foe.tz) - hall.cz, tc(foe.tx) - hall.cx);
      const seen = new Set<string>();
      const ring: [number, number, number][] = [];
      for (let i = 0; i < 400; i++) {
        const a = (i / 400) * Math.PI * 2;
        const tx = Math.round(hall.cx / TILE + dcos(a) * r),
          tz = Math.round(hall.cz / TILE + dsin(a) * r);
        if (seen.has(`${tx},${tz}`)) continue;
        seen.add(`${tx},${tz}`);
        let off = Math.abs(a - face) % (Math.PI * 2);
        if (off > Math.PI) off = Math.PI * 2 - off;
        ring.push([tx, tz, off]);
      }
      this.ring = ring.sort((a, b) => a[2] - b[2]).map(([x, z]) => [x, z]);
    }
    const free = workers.filter((w) => w.order.type === 'idle' || w.order.type === 'move').slice(0, 2);
    for (const w of free) {
      while (this.ring.length) {
        const [tx, tz] = this.ring.shift()!;
        if (g.canPlace(this.team, 'wall', tx, tz, w)) {
          send(orderCmd([w], { type: 'build', key: 'wall', tx, tz }));
          break;
        }
      }
    }
  }

  private spot(g: Game, key: BuildingKey, hall: Building, builder: Unit, r0: number, r1: number): [number, number] | null {
    for (let r = r0; r < r1; r += 2)
      for (let i = 0; i < 16; i++) {
        const a = ((i + g.frameNo / 60) / 16) * Math.PI * 2;
        const tx = Math.round(hall.tx + 2 + dcos(a) * r),
          tz = Math.round(hall.tz + 2 + dsin(a) * r);
        if (g.canPlace(this.team, key, tx, tz, builder)) return [tx, tz];
      }
    return null;
  }
}

/** A monster pack on a vein (the expander takes only free ones). */
function monsters(g: Game, b: Building) {
  for (const e of g.spatial.near(b.cx, b.cz, 18)) if (e instanceof Unit && !e.dead && e.def.monster) return true;
  return false;
}
