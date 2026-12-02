/**
 * Items on a unit (shared; docs/factions/README.md). A champion carries up to three; when it falls
 * they drop where it stood and the first unit to walk over one takes it. A champion keeps it; anyone
 * else's side keeps it for its own champion, or sells it to a passing pedlar if it has none that can
 * carry it. Captain Nell is the first to carry items (Companies.ts gives them to her).
 *
 * All of it is sim state: what is held, what lies where and who reaches it first are the same on every
 * machine. Only the little glint on the ground is view.
 */
import * as THREE from 'three';
import { NEUTRAL, type Team } from './defs';
import type { Game } from './Game';
import { Unit } from '../entities/Unit';
import { TILE } from '../world/GameMap';
import { dhypot } from './dmath';
import { itemGlint } from '../pixel/companies';

export type ItemKey = 'purse' | 'colours' | 'stone' | 'collar';

export const ITEMS: Record<ItemKey, { name: string; desc: string }> = {
  purse: { name: 'Hoard Purse', desc: 'A purse sewn from drake hide. Kills near its bearer pay half again in bounty.' },
  colours: { name: 'Old Colours', desc: "A company's colours from a war nobody remembers. Allies within five tiles strike 15% harder." },
  stone: { name: 'Mending Stone', desc: 'Warm to the touch. Its bearer mends 4 health a second.' },
  collar: { name: "Troll's Collar", desc: 'An iron collar and a hill troll who answers to it.' },
};

/** How many a champion carries; what a side gets for an item it sells. */
export const CARRY = 3;
const SELL = 300;

interface Ground {
  key: ItemKey;
  x: number;
  z: number;
  mesh: THREE.Object3D | null;
}

export class Items {
  /** What each carrier holds. */
  private held = new Map<Unit, ItemKey[]>();
  /** Items a side keeps for a champion who is down (a strongroom). */
  private kept = new Map<Team, ItemKey[]>();
  private ground: Ground[] = [];
  /** The troll each collar keeps at heel. */
  private trolls = new Map<Unit, Unit>();
  /** When each collar troll fell: it comes back a minute after. */
  private fell = new Map<Unit, number>();
  private tickT = 0;

  constructor(private g: Game) {}

  of(u: Unit): readonly ItemKey[] {
    return this.held.get(u) ?? [];
  }

  has(u: Unit, k: ItemKey) {
    return !!this.held.size && (this.held.get(u)?.includes(k) ?? false);
  }

  /** Give a carrier an item; false if its hands are full. */
  give(u: Unit, k: ItemKey) {
    const list = this.held.get(u) ?? [];
    if (list.length >= CARRY) return false;
    list.push(k);
    this.held.set(u, list);
    if (u.team !== NEUTRAL) this.g.notify(u.team as Team, `${u.name} takes the ${ITEMS[k].name}`, 'good');
    return true;
  }

  /** Keep an item for a side's champion until it can carry it. */
  keep(team: Team, k: ItemKey) {
    const list = this.kept.get(team) ?? [];
    list.push(k);
    this.kept.set(team, list);
  }

  /** Hand a returning champion whatever its side kept for it. */
  collect(u: Unit) {
    const list = this.kept.get(u.team as Team);
    while (list?.length && this.of(u).length < CARRY) this.give(u, list.shift()!);
  }

  /** A carrier fell: its items lie where it stood. */
  drop(u: Unit) {
    const list = this.held.get(u);
    this.held.delete(u);
    const troll = this.trolls.get(u);
    this.trolls.delete(u);
    if (troll && !troll.dead) troll.command({ type: 'idle' });
    if (!list) return;
    list.forEach((k, i) => this.place(k, u.pos.x + (i - 1) * 0.9, u.pos.z + 0.6));
  }

  private place(key: ItemKey, x: number, z: number) {
    const it: Ground = { key, x, z, mesh: null };
    if (!this.g.opts.headless) {
      const m = itemGlint();
      m.position.set(x, this.g.map.heightAt(x, z) + 0.05, z);
      this.g.scene.add(m);
      it.mesh = m;
    }
    this.ground.push(it);
  }

  /** Damage from a carrier's Old Colours on an ally nearby. */
  damageMul(u: Unit) {
    if (!this.held.size) return 1;
    for (const [c, list] of this.held) if (list.includes('colours') && c.team === u.team && !c.dead && dhypot(c.pos.x - u.pos.x, c.pos.z - u.pos.z) <= 5 * TILE) return 1.15;
    return 1;
  }

  /** Bounty from a kill near a carrier of the Hoard Purse. */
  bountyMul(team: Team, x: number, z: number) {
    if (!this.held.size) return 1;
    for (const [c, list] of this.held) if (list.includes('purse') && c.team === team && !c.dead && dhypot(c.pos.x - x, c.pos.z - z) <= 6 * TILE) return 1.5;
    return 1;
  }

  tick(dt: number) {
    const g = this.g;
    for (const [u, list] of this.held) {
      if (u.dead) continue;
      // the Mending Stone
      if (list.includes('stone') && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + 4 * dt);
    }
    this.tickT += dt;
    if (this.tickT < 0.5) return;
    this.tickT = 0;
    // the collar's troll keeps at heel (and comes back a while after it falls)
    for (const [u, list] of this.held) {
      if (u.dead || u.hidden || !list.includes('collar')) continue;
      let t = this.trolls.get(u);
      if (t?.dead && !this.fell.has(t)) this.fell.set(t, g.time);
      if (!t || (t.dead && g.time - this.fell.get(t)! > 60)) {
        t = g.spawnUnit('troll', u.team, g.players[u.team as Team].faction, u.pos.x + 1.5, u.pos.z + 1);
        this.trolls.set(u, t);
      }
      if (!t.dead && t.order.type === 'idle' && dhypot(t.pos.x - u.pos.x, t.pos.z - u.pos.z) > 4 * TILE) t.command({ type: 'move', x: u.pos.x + 1.5, z: u.pos.z + 1 });
    }
    // the first unit to reach an item on the ground takes it
    for (let i = this.ground.length - 1; i >= 0; i--) {
      const it = this.ground[i];
      let by: Unit | null = null;
      for (const e of g.spatial.query(it.x, it.z, 1.5 * TILE))
        if (e instanceof Unit && !e.dead && !e.hidden && e.team !== NEUTRAL && e.domain === 'land' && dhypot(e.pos.x - it.x, e.pos.z - it.z) < 1.2 * TILE && (!by || e.id < by.id)) by = e;
      if (it.mesh) it.mesh.visible = g.fog.isExplored(it.x, it.z);
      if (!by) continue;
      this.ground.splice(i, 1);
      if (it.mesh) g.scene.remove(it.mesh);
      this.claim(by, it.key);
    }
  }

  /** A unit reached an item: a champion carries it, anyone else's side keeps or sells it. */
  private claim(u: Unit, k: ItemKey) {
    const g = this.g;
    const team = u.team as Team;
    if (u.def.hero && this.give(u, k)) return;
    const p = g.players[team];
    // a side whose champion can carry items keeps it for them
    if (p.faction === 'coin') {
      const nell = p.units.find((x) => !x.dead && x.key === 'captain');
      if (nell && this.give(nell, k)) return;
      this.keep(team, k);
      g.notify(team, `The ${ITEMS[k].name} is in the strongroom`, 'good');
      return;
    }
    p.gold += SELL;
    p.stats.gold += SELL;
    g.notify(team, `The ${ITEMS[k].name}, sold to a pedlar: ${SELL} gold`, 'good');
  }
}
