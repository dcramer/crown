/**
 * Player commands: every change a player makes to the game goes through here as plain, serialisable
 * data. Input, the HUD and the war table build a `Command` and hand it to `game.issue`; nothing in the
 * UI calls a unit's or building's mutating methods directly.
 *
 * Single player applies a command at once, as the UI used to. A lockstep match (docs/MULTIPLAYER.md)
 * sends it to the host, which stamps it with a frame; both machines apply it at the start of that frame,
 * so both run the same simulation. Entities cross the wire by id.
 */
import { BUILDINGS, RESEARCH, SPELLS, UNITS, WARES, type WareKey, type BuildingKey, type ResearchKey, type SpellKey, type Team, type UnitKey } from './defs';
import type { Game } from './Game';
import type { Entity } from '../entities/Entity';
import { Unit, type Order } from '../entities/Unit';
import { Building } from '../entities/Building';
import { setRefining } from './Well';
import * as THREE from 'three';
import { SKILLS, type Skill } from './Nell';
import { pester } from './Sheep';

/** An `Order` with its entity references replaced by ids. */
export type WireOrder =
  | { type: 'idle' }
  | { type: 'move'; x: number; z: number }
  | { type: 'attackMove'; x: number; z: number }
  | { type: 'patrol'; ax: number; az: number; bx: number; bz: number; leg: 0 | 1 }
  | { type: 'standGround' }
  | { type: 'attack'; target: number }
  | { type: 'attackGround'; x: number; z: number }
  | { type: 'gather'; res: 'gold' | 'lumber' | 'oil'; source?: number; tile?: number }
  | { type: 'return' }
  | { type: 'build'; key: BuildingKey; tx: number; tz: number }
  | { type: 'repair'; target: number }
  | { type: 'cast'; spell: SpellKey; target?: number; x?: number; z?: number }
  | { type: 'board'; transport: number }
  | { type: 'unload'; x: number; z: number }
  | { type: 'staff'; target: number }
  | { type: 'mend'; target: number }
  | { type: 'draw' }
  | { type: 'follow'; target: number };

export type Command =
  /** Give each unit an order; `q` shift-queues it. */
  | { k: 'order'; u: number[]; o: WireOrder; q?: 1 }
  /** A group move in formation (Game.issueMove); `q` shift-queues it. */
  | { k: 'move'; u: number[]; x: number; z: number; m: 'move' | 'attackMove' | 'patrol'; q?: 1 }
  | { k: 'stop'; u: number[] }
  | { k: 'explode'; u: number[] }
  | { k: 'rally'; b: number; x: number; z: number }
  /** Train or research at `b`, or at whichever of `b` and `alt` has the shortest queue (several selected barracks). */
  | { k: 'queue'; b: number; kind: 'unit' | 'research' | 'upgrade'; key: UnitKey | ResearchKey | BuildingKey; alt?: number[] }
  /** Turn a spell's autocast on or off for these casters. */
  | { k: 'autocast'; u: number[]; s: SpellKey; on: 0 | 1 }
  | { k: 'unqueue'; b: number; i: number }
  | { k: 'cancelBuild'; b: number }
  | { k: 'release'; b: number }
  /** A Wellwrought Cistern refines gold into aether (src/core/Well.ts), or stops. */
  | { k: 'refine'; b: number; on: 0 | 1 }
  /** Free Companies: pack a building into a camp wagon, or set a wagon up at (tx,tz) (Companies.ts). */
  | { k: 'pack'; b: number }
  /** Free Companies: Captain Nell learns a skill on offer; the Second Bridge Company is called in toward (x,z). */
  | { k: 'skill'; s: Skill }
  | { k: 'callin'; x: number; z: number }
  | { k: 'unpack'; u: number[]; tx: number; tz: number }
  /** Rimebound: call the Mouth's Hand down over a Rime Spire; the Speaker slaps their own units (Rime.ts). */
  | { k: 'callHand'; b: number }
  | { k: 'slap'; u: number[] }
  /** Rimeswarm: spin these units into their morphs; burrow them, or bring them up (Swarm.ts). */
  | { k: 'morph'; u: number[] }
  | { k: 'burrow'; u: number[]; on: 0 | 1 }
  | { k: 'surrender' }
  /** Buy a ware from the Pedlar's Wagon `p`; `x`,`z` is where a ground ware is read. */
  | { k: 'buy'; p: number; w: WareKey; x?: number; z?: number }
  /** Click a sheep once too often (src/core/Sheep.ts). */
  | { k: 'pester'; s: number }
  /** Mark (x,z) for one's allies. Presentation only: it changes nothing in the sim (src/ui/Pings.ts). */
  | { k: 'ping'; x: number; z: number };

/** A command as the lockstep stream carries it: who gave it and the frame it applies on. */
export interface Stamped {
  f: number;
  t: Team;
  c: Command;
}

/** What a peer may send. */
const KINDS = new Set(['order', 'move', 'stop', 'explode', 'rally', 'queue', 'unqueue', 'cancelBuild', 'release', 'refine', 'pack', 'unpack', 'skill', 'callin', 'surrender', 'buy', 'pester', 'callHand', 'slap', 'morph', 'burrow', 'autocast', 'ping']);
const ORDERS = new Set(['idle', 'move', 'attackMove', 'patrol', 'standGround', 'attack', 'attackGround', 'gather', 'return', 'build', 'repair', 'cast', 'board', 'unload', 'staff', 'follow', 'mend', 'draw']);

/**
 * The trust boundary for commands off the wire: the shape `applyCommand` relies on, or false. What a
 * command may do is `applyCommand`'s business (it only moves the sender's own side); this only makes
 * sure nothing a peer sends can throw.
 */
export function validCommand(v: unknown): v is Command {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  if (!KINDS.has(c.k as string)) return false;
  const ints = (a: unknown) => Array.isArray(a) && a.length <= 1000 && a.every((x) => Number.isSafeInteger(x));
  const nums = (...xs: unknown[]) => xs.every((x) => typeof x === 'number' && Number.isFinite(x));
  if ('u' in c && !ints(c.u)) return false;
  if ('b' in c && !Number.isSafeInteger(c.b)) return false;
  if ('alt' in c && !ints(c.alt)) return false;
  if (c.k === 'autocast' && (typeof c.s !== 'string' || !Object.hasOwn(SPELLS, c.s) || (c.on !== 0 && c.on !== 1))) return false;
  if ((c.k === 'move' || c.k === 'rally') && !nums(c.x, c.z)) return false;
  if (c.k === 'unqueue' && !Number.isSafeInteger(c.i)) return false;
  if ((c.k === 'refine' || c.k === 'burrow') && c.on !== 0 && c.on !== 1) return false;
  if (c.k === 'pester' && !Number.isSafeInteger(c.s)) return false;
  if (c.k === 'buy' && (!Number.isSafeInteger(c.p) || typeof c.w !== 'string' || !Object.hasOwn(WARES, c.w) || (('x' in c || 'z' in c) && !nums(c.x, c.z)))) return false;
  if (c.k === 'unpack' && !(Number.isSafeInteger(c.tx) && Number.isSafeInteger(c.tz))) return false;
  if (c.k === 'skill' && !(typeof c.s === 'string' && Object.hasOwn(SKILLS, c.s))) return false;
  if ((c.k === 'callin' || c.k === 'ping') && !nums(c.x, c.z)) return false;
  if (c.k === 'queue') {
    const table = c.kind === 'unit' ? UNITS : c.kind === 'research' ? RESEARCH : c.kind === 'upgrade' ? BUILDINGS : null;
    if (!table || typeof c.key !== 'string' || !Object.hasOwn(table, c.key)) return false;
  }
  if (c.k === 'order') {
    const o = c.o as Record<string, unknown> | null;
    if (typeof o !== 'object' || o === null || !ORDERS.has(o.type as string)) return false;
    if (o.type === 'build' && (typeof o.key !== 'string' || !Object.hasOwn(BUILDINGS, o.key))) return false;
    if (o.type === 'cast' && (typeof o.spell !== 'string' || !Object.hasOwn(SPELLS, o.spell))) return false;
    if (o.type === 'gather' && !['gold', 'lumber', 'oil'].includes(o.res as string)) return false;
    for (const f of ['x', 'z', 'ax', 'az', 'bx', 'bz', 'tx', 'tz', 'target', 'source', 'tile', 'transport']) if (f in o && o[f] !== undefined && !nums(o[f])) return false;
  }
  return true;
}

export function toWire(o: Order): WireOrder {
  switch (o.type) {
    case 'attack':
    case 'repair':
    case 'staff':
    case 'mend':
    case 'follow':
      return { ...o, target: o.target.id };
    case 'gather':
      return { type: 'gather', res: o.res, source: o.source?.id, tile: o.tile };
    case 'cast':
      return { type: 'cast', spell: o.spell, target: o.target?.id, x: o.x, z: o.z };
    case 'board':
      return { type: 'board', transport: o.transport.id };
    default:
      return o;
  }
}

/** Build an order command for these units. */
export function orderCmd(units: Unit[], o: Order, queue = false): Command {
  const c: Command = { k: 'order', u: units.map((u) => u.id), o: toWire(o) };
  if (queue) c.q = 1;
  return c;
}

/** A formation move for these units. */
export function moveCmd(units: Unit[], x: number, z: number, m: 'move' | 'attackMove' | 'patrol', queue = false): Command {
  const c: Command = { k: 'move', u: units.map((u) => u.id), x, z, m };
  if (queue) c.q = 1;
  return c;
}

function fromWire(g: Game, o: WireOrder): Order | null {
  const ent = (id: number | undefined) => (id === undefined ? undefined : g.entityById(id));
  switch (o.type) {
    case 'attack': {
      const t = ent(o.target);
      return t && !t.dead ? { type: 'attack', target: t } : null;
    }
    case 'repair':
    case 'staff': {
      const t = ent(o.target);
      return t instanceof Building && !t.dead ? { type: o.type, target: t } : null;
    }
    case 'gather': {
      const s = ent(o.source);
      return { type: 'gather', res: o.res, source: s instanceof Building ? s : undefined, tile: o.tile };
    }
    case 'cast': {
      const t = ent(o.target);
      if (o.target !== undefined && (!t || t.dead)) return null;
      return { type: 'cast', spell: o.spell, target: t, x: o.x, z: o.z };
    }
    case 'mend': {
      const t = ent(o.target);
      return t instanceof Unit && !t.dead ? { type: 'mend', target: t } : null;
    }
    case 'board': {
      const t = ent(o.transport);
      return t instanceof Unit && !t.dead ? { type: 'board', transport: t } : null;
    }
    case 'follow': {
      const t = ent(o.target);
      return t instanceof Unit && !t.dead ? { type: 'follow', target: t } : null;
    }
    default:
      return o;
  }
}

/**
 * Apply one command for `team`. Anything naming an entity that team doesn't own (or that has died
 * since the command was given) is skipped, so a late or forged command can't touch the other side.
 * Returns an error to show the player, or null.
 */
export function applyCommand(g: Game, team: Team, c: Command): string | null {
  const own = <T extends Entity>(id: number, cls: abstract new (...a: never[]) => T): T | null => {
    const e = g.entityById(id);
    return e instanceof cls && e.team === team && !e.dead ? e : null;
  };
  const units = (ids: number[]) => ids.map((id) => own(id, Unit)).filter((u): u is Unit => !!u);
  switch (c.k) {
    case 'order': {
      const o = fromWire(g, c.o);
      if (!o) return null;
      // each unit gets its own copy: a unit edits its order as it works (a patrol's leg, a gather's source)
      for (const u of units(c.u)) {
        if (c.q) u.enqueueOrder({ ...o });
        else u.command({ ...o });
      }
      return null;
    }
    case 'move':
      g.issueMove(units(c.u), c.x, c.z, c.m, !!c.q);
      return null;
    case 'stop':
      for (const u of units(c.u)) u.stop();
      return null;
    case 'explode':
      for (const u of units(c.u)) if (u.def.explodes) u.explode();
      return null;
    case 'rally': {
      const b = own(c.b, Building);
      if (b) b.rally = new THREE.Vector3(c.x, g.map.heightAt(c.x, c.z), c.z);
      return null;
    }
    case 'queue': {
      const bs = [c.b, ...(c.alt ?? [])].map((id) => own(id, Building)).filter((b): b is Building => !!b);
      // the shortest queue that will take it; ties go to the first named
      const free = bs.filter((b) => !b.queueError(c.kind, c.key));
      const b = free.length ? free.reduce((a, x) => (x.queue.length < a.queue.length ? x : a)) : bs[0];
      return b?.enqueue(c.kind, c.key) ?? null;
    }
    case 'autocast':
      for (const u of units(c.u)) {
        if (!SPELLS[c.s].auto || !u.spellList().includes(c.s)) continue;
        if (c.on) u.autocast.add(c.s);
        else u.autocast.delete(c.s);
      }
      return null;
    case 'unqueue':
      own(c.b, Building)?.cancelQueue(c.i);
      return null;
    case 'cancelBuild':
      own(c.b, Building)?.cancelConstruction();
      return null;
    case 'release':
      own(c.b, Building)?.releaseCrew();
      return null;
    case 'refine': {
      const b = own(c.b, Building);
      return b ? setRefining(b, !!c.on) : null;
    }
    case 'skill':
      return g.companies.nell.learn(team, c.s);
    case 'callin':
      return g.companies.callin(team, c.x, c.z);
    case 'pack': {
      const b = own(c.b, Building);
      return b ? g.companies.pack(b) : null;
    }
    case 'unpack': {
      const w = units(c.u).find((u) => u.key === 'camp');
      return w ? g.companies.unpack(w, c.tx, c.tz) : null;
    }
    case 'callHand': {
      const b = own(c.b, Building);
      return b ? g.rime.callHand(team, b) : null;
    }
    case 'slap':
      for (const u of units(c.u)) g.rime.slap(u);
      return null;
    case 'morph': {
      let err: string | null = null;
      for (const u of units(c.u)) err = g.swarm.morph(u) ?? err;
      return err;
    }
    case 'burrow':
      for (const u of units(c.u)) {
        if (c.on) g.swarm.burrow(u);
        else g.swarm.unburrow(u);
      }
      return null;
    case 'surrender':
      g.surrender(team);
      return null;
    case 'pester':
      pester(g, team, c.s);
      return null;
    case 'buy':
      return g.sites.pedlar.buy(team, c.p, c.w, c.x, c.z);
    case 'ping':
      g.hud?.ping?.(team, c.x, c.z);
      return null;
  }
}
