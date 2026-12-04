/**
 * The decision trace (docs/AI.md, "How to verify"; tools/verify-ai/trace.mjs): a line for every AI update that gave
 * orders, saying what each group was doing (`ai.describe()`), the orders it gave (by kind, with where they pointed),
 * and the threat as it stood (the nearest foe force to the side's hall: the tracer's own read, from the whole map).
 * Plus every call the AI makes to its own trace hook (`ai.trace`, src/ai: a push starting or ending and why, a retreat
 * and its odds, a strategy drawn or recognised), a line each.
 *
 * Write-only: it reads, wraps `ai.update` to watch it pass, and keeps lines; the game plays the same with it on
 * (src/determinism.ts and tools/verify-ai/same.mjs prove the hash unchanged). It never calls an AI method that
 * acts or remembers anything; see `describe` below.
 */
import { Game, type GameOptions } from './core/Game';
import type { Command } from './core/Commands';
import { isSeat } from './core/defs';
import type { Unit, Order } from './entities/Unit';
import type { Building, QueueItem } from './entities/Building';
import { TILE } from './world/GameMap';
import { watchOrders, hearAI, type OrderWatcher } from './simRecord';
import { soldier } from './simIdle';

/** Every so often an update with no orders still gets a line, so a quiet AI's state shows too (game seconds). */
const QUIET = 10;

class Tracer implements OrderWatcher {
  readonly lines: string[] = [];
  private acting: number | null = null;
  private orders = new Map<string, number>();
  private last: string[] = [];
  private lastAt: number[] = [];
  private unwatch: () => void;
  private unhear: (() => void)[] = [];

  constructor(private g: Game) {
    this.unwatch = watchOrders(this);
    for (const ai of g.ais) {
      const run = ai.update.bind(ai),
        t = ai.player.team;
      this.last[t] = '';
      this.lastAt[t] = -1e9;
      ai.update = (dt: number) => {
        this.acting = t;
        this.orders.clear();
        try {
          run(dt);
        } finally {
          this.acting = null;
        }
        const now = g.time;
        if (!this.orders.size && now - this.lastAt[t] < QUIET) return;
        const what = describe(ai);
        if (!this.orders.size && what === this.last[t]) return;
        this.last[t] = what;
        this.lastAt[t] = now;
        const orders = [...this.orders].map(([k, n]) => `${k}${n > 1 ? `×${n}` : ''}`).join(' ');
        this.lines.push(`${clock(now)} s${t} ${ai.player.faction} ${ai.diff} | ${what} | ${orders || '-'} | ${this.threat(t)}`);
      };
      // the AI's word on itself (its trace hook, when the build has one): a line per call
      this.unhear.push(hearAI(ai, (kind, data) => this.lines.push(`${clock(g.time)} s${t} ${kind} ${JSON.stringify(data)}`)));
    }
  }

  ordered(u: Unit, o: Order) {
    if (this.acting === null || u.team !== this.acting) return;
    const pt = 'target' in o && o.target ? o.target.pos : o.type === 'move' || o.type === 'attackMove' || o.type === 'attackGround' ? o : o.type === 'build' ? { x: o.tx * TILE, z: o.tz * TILE } : null;
    const k = `${o.type}${'target' in o && o.target ? `#${(o.target as Unit | Building).key}` : o.type === 'build' ? `:${o.key}` : ''}${pt ? `@${Math.round(pt.x / TILE)},${Math.round(pt.z / TILE)}` : ''}`;
    // (a group order reaches each unit at its own place in the line: the place, rounded to 8 tiles, is the order)
    const key = k.replace(/@(\d+),(\d+)$/, (_, x, z) => `@${Math.round(x / 8) * 8},${Math.round(z / 8) * 8}`);
    this.orders.set(key, (this.orders.get(key) ?? 0) + 1);
  }

  queued(b: Building, kind: QueueItem['kind'], key: QueueItem['key']) {
    if (this.acting === null || b.team !== this.acting) return;
    const k = `${kind === 'unit' ? 'train' : kind}:${key}`;
    this.orders.set(k, (this.orders.get(k) ?? 0) + 1);
  }

  /** The nearest foe soldiers to the side's seat: how many within 12 tiles of the nearest, and how far. */
  private threat(t: number) {
    const g = this.g;
    const seat = g.players[t].buildings.find((b) => !b.dead && isSeat(b.key));
    if (!seat) return 'no seat';
    let near: Unit | null = null,
      nd = Infinity;
    for (const f of g.foes(t))
      for (const u of g.players[f].units) {
        if (u.dead || u.hidden || !soldier(u)) continue;
        const d = u.distTo(seat.cx, seat.cz);
        if (d < nd) {
          nd = d;
          near = u;
        }
      }
    if (!near) return 'no foe soldier';
    let n = 0;
    for (const f of g.foes(t)) for (const u of g.players[f].units) if (!u.dead && !u.hidden && soldier(u) && u.distTo(near.pos.x, near.pos.z) < 12 * TILE) n++;
    return `foe ${n} at ${Math.round(nd / TILE)} tiles`;
  }

  finish(): string[] {
    this.unwatch();
    for (const f of this.unhear) f();
    return this.lines;
  }
}

/**
 * What the AI holds, read plainly. Not `ai.describe()`: until 4dba093d its economy half asked the plan's `supply()`,
 * and the Rimeswarm's enqueued an Overlorn there, so tracing an older build (a frozen one, a base in SPRT) through it
 * would move the sim.
 */
function describe(ai: Game['ais'][number]) {
  const hall = ai.hall();
  return `${ai.army.describe()} reserve${ai.econ.reserve.gold} aether:${ai.aether.wants}/${ai.aether.held} hallq${hall?.queue.map((q) => q.key).join('+') ?? '-'}`;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Trace a game's AIs: call `finish()` once at the end for the lines. */
export function traceGame(g: Game): { finish(): string[] } {
  return new Tracer(g);
}

/**
 * A recorded game (a replay or save, src/replay/log.ts `Recording`) played again headless from its log with the trace on.
 * The end hash should match the recording's: the replay is the game, and the trace changed nothing.
 */
export function traceRecording(rec: { opts: GameOptions; log: { f: number; t: number; c: Command }[]; frames: number; hash?: number }, host: HTMLElement) {
  const g = new Game(host, { ...rec.opts, headless: true });
  const tr = traceGame(g);
  let i = 0;
  const due = () => {
    while (i < rec.log.length && rec.log[i].f <= g.frameNo) {
      const s = rec.log[i++];
      g.apply(s.t as never, s.c);
    }
  };
  due();
  while (g.frameNo < rec.frames) {
    g.step();
    due();
  }
  const out = { lines: tr.finish(), hash: g.stateHash(), frames: g.frameNo, same: rec.hash === undefined ? null : g.stateHash() === rec.hash };
  g.dispose();
  return out;
}
