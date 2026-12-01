/**
 * Player commands: every change a player makes to the game goes through here as plain, serialisable
 * data. Input, the HUD and the war table build a `Command` and hand it to `game.issue`; nothing in the
 * UI calls a unit's or building's mutating methods directly.
 *
 * Single player applies a command at once, as the UI used to. A lockstep match (docs/MULTIPLAYER.md)
 * sends it to the host, which stamps it with a frame; both machines apply it at the start of that frame,
 * so both run the same simulation. Entities cross the wire by id.
 */
import type { BuildingKey, ResearchKey, SpellKey, Team, UnitKey } from './defs';
import type { Game } from './Game';
import type { Entity } from '../entities/Entity';
import { Unit, type Order } from '../entities/Unit';
import { Building } from '../entities/Building';
import * as THREE from 'three';
import { tutorialAid, type TutorialAid } from './TutorialAid';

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
  | { type: 'staff'; target: number };

export type Command =
  /** Give each unit an order; `q` shift-queues it. */
  | { k: 'order'; u: number[]; o: WireOrder; q?: 1 }
  /** A group move in formation (Game.issueMove). */
  | { k: 'move'; u: number[]; x: number; z: number; m: 'move' | 'attackMove' | 'patrol' }
  | { k: 'stop'; u: number[] }
  | { k: 'explode'; u: number[] }
  | { k: 'rally'; b: number; x: number; z: number }
  | { k: 'queue'; b: number; kind: 'unit' | 'research' | 'upgrade'; key: UnitKey | ResearchKey | BuildingKey }
  | { k: 'unqueue'; b: number; i: number }
  | { k: 'cancelBuild'; b: number }
  | { k: 'release'; b: number }
  | { k: 'surrender' }
  /** The guided first game helping the player along (src/core/TutorialAid.ts); ignored in any other game. */
  | { k: 'tutorial'; a: TutorialAid; n?: number; b?: number };

/** A command as the lockstep stream carries it: who gave it and the frame it applies on. */
export interface Stamped {
  f: number;
  t: Team;
  c: Command;
}

export function toWire(o: Order): WireOrder {
  switch (o.type) {
    case 'attack':
    case 'repair':
    case 'staff':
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
export function moveCmd(units: Unit[], x: number, z: number, m: 'move' | 'attackMove' | 'patrol'): Command {
  return { k: 'move', u: units.map((u) => u.id), x, z, m };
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
    case 'board': {
      const t = ent(o.transport);
      return t instanceof Unit && !t.dead ? { type: 'board', transport: t } : null;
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
      g.issueMove(units(c.u), c.x, c.z, c.m);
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
    case 'queue':
      return own(c.b, Building)?.enqueue(c.kind, c.key) ?? null;
    case 'unqueue':
      own(c.b, Building)?.cancelQueue(c.i);
      return null;
    case 'cancelBuild':
      own(c.b, Building)?.cancelConstruction();
      return null;
    case 'release':
      own(c.b, Building)?.releaseCrew();
      return null;
    case 'surrender':
      g.surrender(team);
      return null;
    case 'tutorial':
      tutorialAid(g, team, c.a, c.n, c.b);
      return null;
  }
}
