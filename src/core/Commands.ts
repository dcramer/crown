/**
 * Player commands: every change a player makes to the game goes through here as plain, serialisable
 * data. Input, the HUD and the war table build a `Command` and hand it to `game.issue`; nothing in the
 * UI calls a unit's or building's mutating methods directly.
 *
 * Single player applies a command at once, as the UI used to. A lockstep match (docs/MULTIPLAYER.md)
 * sends it to the host, which stamps it with a frame; both machines apply it at the start of that frame,
 * so both run the same simulation. Entities cross the wire by id.
 */
import { ringBell } from './Lionguard';
import { Vec3 } from './vec';
import { BUILDINGS, RESEARCH, SPELLS, UNITS, WARES, type WareKey, type BuildingKey, type ResearchKey, type SpellKey, type Team, type UnitKey } from './defs';
import type { Game } from './Game';
import type { Entity } from '../entities/Entity';
import { Unit, type Order } from '../entities/Unit';
import { Building } from '../entities/Building';
import { setRefining } from './Well';
import { foundryCancel, foundryQueue } from './Foundry';
import { SKILLS, type Skill } from './Nell';
import { CONTRACTS, type ContractKey } from './Company';
import { pester } from './Sheep';
import { hire } from './Hirelings';
import { callFavour, FAVOURS, type FavourKind } from './Altars';
import { drudgeRefusal, drudgeRefuses } from './Gnash';

/** An `Order` with its entity references replaced by ids. */
export type WireOrder =
  | { type: 'idle' }
  | { type: 'move'; x: number; z: number }
  | { type: 'attackMove'; x: number; z: number }
  | { type: 'patrol'; ax: number; az: number; bx: number; bz: number; leg: 0 | 1 }
  | { type: 'standGround' }
  | { type: 'attack'; target: number }
  | { type: 'attackGround'; x: number; z: number }
  | { type: 'build'; key: BuildingKey; tx: number; tz: number }
  | { type: 'repair'; target: number }
  | { type: 'cast'; spell: SpellKey; target?: number; x?: number; z?: number }
  | { type: 'staff'; target: number }
  | { type: 'mine'; target: number }
  | { type: 'haul' }
  | { type: 'mend'; target: number }
  | { type: 'follow'; target: number }
  | { type: 'assist'; target: number };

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
  /** Send a works' crew back out: all of it, or the first `n` (the HUD calls one out to build). */
  | { k: 'release'; b: number; n?: number }
  /** A Wellwrought Cistern refines gold into aether (src/core/Well.ts), or stops. */
  | { k: 'refine'; b: number; on: 0 | 1 }
  /** Free Companies: pack a building into a camp wagon, or set a wagon up at (tx,tz); a Night Elm ancient uproots and roots (Companies.ts). */
  | { k: 'pack'; b: number }
  /** Free Companies: Captain Nell learns a skill on offer; the signed Contract's call-in comes in toward (x,z) (Company.ts). */
  | { k: 'skill'; s: Skill }
  | { k: 'callin'; x: number; z: number }
  /** The Company of Zeroes: these squads fall back home (Retreat); a Contract is signed for the game (Company.ts). */
  | { k: 'retreat'; u: number[] }
  | { k: 'contract'; c: ContractKey }
  /** The Company of Zeroes: these Powder Carts lay a barrage on (x,z) (Company.ts). */
  | { k: 'barrage'; u: number[]; x: number; z: number }
  /** The Company of Zeroes: hold the side's reinforcements (1), or buy them again (0) (Company.ts). */
  | { k: 'hold'; on: 0 | 1 }
  | { k: 'unpack'; u: number[]; tx: number; tz: number }
  /** The Gnash: buy a building at the Construction Yurt `b` (no key: cancel it), and put the finished one down (Gnash.ts). */
  | { k: 'yurt'; b: number; key?: BuildingKey }
  | { k: 'place'; tx: number; tz: number; key?: BuildingKey }
  /** Rimebound: call the Mouth's Hand down over a Rime Spire; the Speaker slaps their own units (Rime.ts). */
  | { k: 'callHand'; b: number }
  | { k: 'slap'; u: number[] }
  /** Rimeswarm: spin these units into their morphs (a Night Elm druid: bear shape and back, Elms.ts); burrow them, or bring them up (Swarm.ts). */
  | { k: 'morph'; u: number[] }
  | { k: 'burrow'; u: number[]; on: 0 | 1 }
  /** Supreme Council: the Fat Golem `u` builds a unit as it walks (no key: drop its last order) (Foundry.ts). */
  | { k: 'foundry'; u: number; key?: UnitKey }
  /** Empire of Ages: ring the Town Sentry's bell (Villeins in), or ring it again (out) (Lionguard.ts). */
  | { k: 'bell'; b: number }
  | { k: 'surrender' }
  /** Buy a ware from the Pedlar's Wagon `p`; `x`,`z` is where a ground ware is read. */
  | { k: 'buy'; p: number; w: WareKey; x?: number; z?: number }
  /** Call the Favour a side earned at the Wayside Altars; `x`,`z` is where the Thunder falls (src/core/Altars.ts). */
  | { k: 'favour'; f: FavourKind; x?: number; z?: number }
  /** Hire the brood at Hireling Post `b` (src/core/Hirelings.ts). */
  | { k: 'hire'; b: number }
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

type Fields = Record<string, unknown>;
const ints = (a: unknown) => Array.isArray(a) && a.length <= 1000 && a.every((x) => Number.isSafeInteger(x));
const int = (x: unknown) => Number.isSafeInteger(x);
const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
const opt = (test: (x: unknown) => boolean) => (x: unknown) => x === undefined || test(x);
const flag = (x: unknown) => x === 0 || x === 1;
const key = (table: object) => (x: unknown) => typeof x === 'string' && Object.hasOwn(table, x);
const at = (c: Fields) => num(c.x) && num(c.z);

/**
 * What a peer may send, by kind: every field `applyCommand` reads, checked. A kind missing here is refused.
 * (A command names units in `u` and a building in `b`; `q` shift-queues.)
 */
const KINDS: Record<Command['k'], (c: Fields) => boolean> = {
  order: (c) => ints(c.u) && opt(flag)(c.q) && validOrder(c.o),
  move: (c) => ints(c.u) && at(c) && (c.m === 'move' || c.m === 'attackMove' || c.m === 'patrol') && opt(flag)(c.q),
  stop: (c) => ints(c.u),
  explode: (c) => ints(c.u),
  rally: (c) => int(c.b) && at(c),
  queue: (c) => int(c.b) && opt(ints)(c.alt) && key(c.kind === 'unit' ? UNITS : c.kind === 'research' ? RESEARCH : c.kind === 'upgrade' ? BUILDINGS : {})(c.key),
  autocast: (c) => ints(c.u) && key(SPELLS)(c.s) && flag(c.on),
  unqueue: (c) => int(c.b) && int(c.i),
  cancelBuild: (c) => int(c.b),
  release: (c) => int(c.b) && opt((n) => int(n) && (n as number) > 0)(c.n),
  refine: (c) => int(c.b) && flag(c.on),
  pack: (c) => int(c.b),
  skill: (c) => key(SKILLS)(c.s),
  callin: at,
  retreat: (c) => ints(c.u),
  contract: (c) => key(CONTRACTS)(c.c),
  barrage: (c) => ints(c.u) && at(c),
  hold: (c) => flag(c.on),
  unpack: (c) => ints(c.u) && int(c.tx) && int(c.tz),
  yurt: (c) => int(c.b) && opt(key(BUILDINGS))(c.key),
  place: (c) => int(c.tx) && int(c.tz) && opt(key(BUILDINGS))(c.key),
  callHand: (c) => int(c.b),
  slap: (c) => ints(c.u),
  morph: (c) => ints(c.u),
  burrow: (c) => ints(c.u) && flag(c.on),
  foundry: (c) => int(c.u) && opt(key(UNITS))(c.key),
  bell: (c) => int(c.b),
  surrender: () => true,
  buy: (c) => int(c.p) && key(WARES)(c.w) && (c.x === undefined && c.z === undefined ? true : at(c)),
  pester: (c) => int(c.s),
  hire: (c) => int(c.b),
  favour: (c) => key(FAVOURS)(c.f) && (c.x === undefined && c.z === undefined ? true : at(c)),
  ping: at,
};

/** Each order's own fields (WireOrder), checked the same way. */
const ORDERS: Record<WireOrder['type'], (o: Fields) => boolean> = {
  idle: () => true,
  move: at,
  attackMove: at,
  attackGround: at,
  patrol: (o) => num(o.ax) && num(o.az) && num(o.bx) && num(o.bz) && flag(o.leg),
  standGround: () => true,
  attack: (o) => int(o.target),
  repair: (o) => int(o.target),
  staff: (o) => int(o.target),
  mine: (o) => int(o.target),
  haul: () => true,
  mend: (o) => int(o.target),
  follow: (o) => int(o.target),
  assist: (o) => int(o.target),
  build: (o) => key(BUILDINGS)(o.key) && int(o.tx) && int(o.tz),
  // a spell goes at someone, or at a spot
  cast: (o) => key(SPELLS)(o.spell) && (o.target !== undefined ? int(o.target) : at(o)),
};

function validOrder(v: unknown): boolean {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Fields;
  return typeof o.type === 'string' && Object.hasOwn(ORDERS, o.type) && ORDERS[o.type as WireOrder['type']](o);
}

/**
 * The trust boundary for commands off the wire (a peer's, a replay file's): the shape `applyCommand` relies on,
 * or false. What a command may do is `applyCommand`'s business (it only moves the sender's own side, and the
 * rules refuse what the side may not do); this makes sure nothing a peer sends can throw.
 */
export function validCommand(v: unknown): v is Command {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Fields;
  return typeof c.k === 'string' && Object.hasOwn(KINDS, c.k) && KINDS[c.k as Command['k']](c);
}

export function toWire(o: Order): WireOrder {
  switch (o.type) {
    case 'attack':
    case 'repair':
    case 'staff':
    case 'mine':
    case 'mend':
    case 'follow':
    case 'assist':
      return { ...o, target: o.target.id };
    case 'cast':
      return { type: 'cast', spell: o.spell, target: o.target?.id, x: o.x, z: o.z };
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
    case 'staff':
    case 'mine': {
      const t = ent(o.target);
      return t instanceof Building && !t.dead ? { type: o.type, target: t } : null;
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
    case 'follow': {
      const t = ent(o.target);
      return t instanceof Unit && !t.dead ? { type: 'follow', target: t } : null;
    }
    case 'assist': {
      const t = ent(o.target);
      return (t instanceof Unit || t instanceof Building) && !t.dead ? { type: 'assist', target: t } : null;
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
      const us = units(c.u);
      // a Drudge drops the order (Unit.command): say where the building comes from, rather than nothing
      if (o.type === 'build' && us.some((u) => drudgeRefuses(u, o.key))) g.notify(team, drudgeRefusal(o.key), 'warn');
      // each unit gets its own copy: a unit edits its order as it works (a patrol's leg)
      for (const u of us) {
        // only a caster who knows the spell takes a cast (the HUD offers no other; a forged command could)
        if (o.type === 'cast' && !u.knows(o.spell)) continue;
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
      if (b) b.rally = new Vec3(c.x, g.map.heightAt(c.x, c.z), c.z);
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
      own(c.b, Building)?.releaseCrew(c.n);
      return null;
    case 'refine': {
      const b = own(c.b, Building);
      return b ? setRefining(b, !!c.on) : null;
    }
    case 'skill':
      return g.companies.nell.learn(team, c.s);
    case 'callin':
      return g.companies.company.callIn(team, c.x, c.z);
    case 'retreat':
      return g.companies.company.retreat(team, units(c.u));
    case 'contract':
      return g.companies.company.sign(team, c.c);
    case 'barrage':
      return g.companies.company.barrage(team, units(c.u), c.x, c.z);
    case 'hold':
      return g.companies.company.setHold(team, !!c.on);
    case 'pack': {
      const b = own(c.b, Building);
      return b ? g.companies.pack(b) : null;
    }
    case 'unpack': {
      const w = units(c.u).find((u) => g.companies.cargo(u));
      return w ? g.companies.unpack(w, c.tx, c.tz) : null;
    }
    case 'yurt':
      return own(c.b, Building) ? g.gnash.buy(team, c.key) : null;
    case 'place':
      return g.gnash.place(team, c.tx, c.tz, c.key);
    case 'callHand': {
      const b = own(c.b, Building);
      return b ? g.rime.callHand(team, b) : null;
    }
    case 'slap':
      for (const u of units(c.u)) g.rime.slap(u);
      return null;
    case 'morph': {
      let err: string | null = null;
      // the Rimeswarm's cocoons; a Night Elm Druid of the Clause's bear shape (Elms.ts)
      for (const u of units(c.u)) err = (u.faction === 'wild' ? g.elms.shift(u) : g.swarm.morph(u)) ?? err;
      return err;
    }
    case 'bell': {
      const b = own(c.b, Building);
      return b ? ringBell(b) : null;
    }
    case 'burrow':
      for (const u of units(c.u)) {
        if (c.on) g.swarm.burrow(u);
        else g.swarm.unburrow(u);
      }
      return null;
    case 'foundry': {
      const u = own(c.u, Unit);
      if (!u) return null;
      if (c.key) return foundryQueue(u, c.key);
      foundryCancel(u);
      return null;
    }
    case 'surrender':
      g.surrender(team);
      return null;
    case 'pester':
      pester(g, team, c.s);
      return null;
    case 'buy':
      return g.sites.pedlar.buy(team, c.p, c.w, c.x, c.z);
    case 'hire':
      return hire(g, team, c.b);
    case 'favour':
      return callFavour(g, team, c.f, c.x, c.z);
    case 'ping':
      g.hud?.ping?.(team, c.x, c.z);
      return null;
  }
}
