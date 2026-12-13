/**
 * What a people's plan says to the shared AI core (docs/AI.md). The core (Economy.ts, Army.ts) plays
 * every competent player's habits; a plan says how a good player plays *this* people: its opening, its
 * tech, its unit mix, when it pushes, where it gathers and falls back, and its mechanic, champion and
 * ultimate. `Plan` holds the defaults; each people's module overrides what makes it different.
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { SPELLS, isSeat, unitDef, type BuildingKey, type Cost, type ResearchKey, type SpellKey, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import type { Intel } from './Intel';
import { TILE } from '../world/GameMap';
import { dhypot } from '../core/dmath';
import { knowsSpell } from '../core/Autocast';
import { AETHER, plainSinks, type AetherSink } from './Aether';

export type Diff = 'easy' | 'normal' | 'hard';
export type Pt = { x: number; z: number };
export type FindSpot = (k: BuildingKey, x: number, z: number, minR: number, maxR: number) => [number, number] | null;

/** How well each level decides (docs/AI.md, Difficulty). Income is set apart (Player.harvestBonus). */
export const LEVELS = {
  easy: { think: 2, react: 20 * TILE, counter: false, retreat: 0, focus: false, wounded: false, workers: 0.6, scoutAt: 240, expandEvery: 480, raids: 0, spells: 0.6, depth: 1 },
  normal: { think: 1, react: 40 * TILE, counter: true, retreat: 0.5, focus: false, wounded: false, workers: 1, scoutAt: 90, expandEvery: 300, raids: 1, spells: 1, depth: 2 },
  hard: { think: 0.5, react: 1e9, counter: true, retreat: 0.67, focus: true, wounded: true, workers: 1, scoutAt: 60, expandEvery: 240, raids: 2, spells: 1, depth: 2 },
};
export type Level = (typeof LEVELS)[Diff];

/**
 * The AI's decision trace: what it decided and why, as numbers and short strings (never an entity). Null unless a
 * tool listens (src/simRecord.ts `hearAI`); written to, never read, and its arguments are not even built while null.
 * Every call carries `t` (game seconds) and `team`.
 */
export type Trace = ((kind: string, data: Record<string, number | string>) => void) | null;

/** The shared core, as a plan sees it. */
export interface Core {
  readonly game: Game;
  readonly player: Player;
  readonly intel: Intel;
  readonly diff: Diff;
  readonly level: Level;
  /** The decision trace (null unless a tool listens): write-only. */
  trace: Trace;
  hall(): Building | undefined;
  enemyBase(): Pt;
  findSpot: FindSpot;
  assignBuilder(k: BuildingKey, spot: [number, number]): boolean;
  canSpend(c: Cost, half?: boolean): boolean;
  /** Fewer production buildings than the income keeps busy? */
  producersShort(): boolean;
  /** The next vein or ley stone the economy wants that a monster pack sits on (the army clears it). */
  guardedSite(): Building | null;
  /** Is this unit out on a push or a raid (a plan must not pull it home)? */
  committed(u: Unit): boolean;
  /** Is this unit the army's scout? */
  scouting(u: Unit): boolean;
  /** Is an aether bank standing with nothing there to spend it on (Aether.ts)? */
  aetherStuck(): boolean;
  /** Has the army pushed this many times? */
  readonly pushes: number;
}

/** Free to take an order now: an empty queue, or for a Rimeswarm Maw, every cocoon already on a larva (Swarm.ts). */
export const free = (b: Building) => (b.faction === 'rime' && isSeat(b.key) ? !b.queue.some((q) => !q.started) : b.queue.length === 0);

/**
 * The gold to keep back for something that also costs aether: the share of its gold that its aether has reached, so
 * the two come in together. Gold held whole for a Mammoth Tusker 300 aether short bought nothing while the army it
 * could have trained lost 2 to 1 (11 of 24 games), and an Empire sat on 3-6k for its castle and then its Wonder for
 * minutes; holding none until the aether was there, its army spent the 4000 and the Wonder came half as often.
 */
export const holdGold = (p: Player, c: Cost) => (p.oil + 100 >= c.oil ? c.gold : Math.floor((c.gold * p.oil) / c.oil));

export class Plan {
  /** Buildings raised first, in order, beside the supply and the veins the core sees to itself. */
  opening: [BuildingKey, number][] = [['barracks', 1], ['mill', 1]];
  /** Buildings after the opening, in order (tiers are the core's). */
  tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['barracks', 2], ['workshop', 1], ['tower', 1], ['arcane', 1], ['barracks', 3]];
  research: ResearchKey[] = ['melee1', 'ranged1', 'armor1', 'ranger', 'melee2', 'ranged2', 'armor2', 'siege1', 'spell2', 'spell3'];
  /** The most quick units sent raiding at once (scaled by the level). */
  raiders = 4;
  /** The share of the foe's strength the army goes with; it waits for more when the hour is wrong. */
  share = 0.75;
  /** A producer's pick waits for its gold, rather than the roll being made among what's affordable now (Army.produce). */
  waitsForPick = false;
  /** The least strength (in gold) the army sets out with, however weak the foe looks. */
  pushFloor = 1800;
  /** What to build more of as income grows: the barracks, or a Rimeswarm Maw. */
  factory: BuildingKey = 'barracks';

  /** True while the next tier should wait for something the plan buys first. */
  tierWaits(): boolean {
    return false;
  }

  /** True when the plan sees to its own supply (the Rimeswarm hatch Overlorns), and the core raises no farms. */
  supply(): boolean {
    return false;
  }

  constructor(protected core: Core) {}
  protected get g() {
    return this.core.game;
  }
  protected get p() {
    return this.core.player;
  }

  /** What a production building trains, weighted. The core weighs it again by counters. */
  mix(b: Building): [UnitKey, number][] {
    if (b.key !== 'barracks') return b.key === 'arcane' ? [['caster', 1]] : [];
    const p = this.p;
    const out: [UnitKey, number][] = [['melee', 4]];
    if (p.has('mill')) out.push(['ranged', 3]);
    if (p.has('stables')) out.push(['cavalry', 2]);
    // siege to break what the line can't: more as the war drags on (a defended gate, a ring of towers)
    if (p.has('smith') && this.count('siege') < 2 + Math.floor(this.g.time / 240)) out.push(['siege', 1 + Math.floor(this.g.time / 900)]);
    // aether piling up: the units that spend it come first (it bought nothing while the mix weighed gold alone)
    if (p.oil > 800) for (const o of out) if (unitDef(p.faction, o[0]).cost.oil > 0) o[1] *= 3;
    return out;
  }

  /**
   * What the core may spend a standing aether bank on (src/ai/Aether.ts): every side-wide aether research and
   * non-champion aether unit our buildings offer. A plan adds its champion, ultimate or own sinks here, or takes some away.
   */
  aetherSinks(): AetherSink[] {
    return plainSinks(this.p);
  }

  /** The share of the foe's strength to push with now (Infinity: not now). */
  pushShare() {
    return this.share;
  }

  /** Where the army gathers and falls back to: just out from the hall toward the foe. */
  rally(hall: Building, enemy: Pt): Pt {
    const dx = enemy.x - hall.cx,
      dz = enemy.z - hall.cz,
      d = dhypot(dx, dz) || 1;
    return { x: hall.cx + (dx / d) * 16, z: hall.cz + (dz / d) * 16 };
  }

  /** Standing at the rally is this people's plan now (the woods, a storm to wait for, the night): a deliberate hold. */
  holding() {
    return false;
  }

  /** Call a push home now (the Lionguard at dusk, the Rimebound when a storm breaks, the Tuskborn at dawn). */
  recall() {
    return false;
  }

  /** Is this a good hour to raid? */
  raidNow() {
    return true;
  }

  /** Workers kept beyond the crews, as builders (the Council's Ingeneers build and assist; nothing crews an Exactor). */
  builders() {
    return 0;
  }

  /**
   * Is more aether wanted? False: no wells claimed or crewed, the hands go to gold. By default, not while more aether
   * than the core's bank line (Aether.ts) stands beyond what's saved: gold is then what's short.
   */
  aetherWanted() {
    return this.p.oil - this.reserveAether() <= AETHER.over;
  }

  /** Gold to keep back for something planned (a champion). */
  reserve() {
    return 0;
  }
  /** Aether to keep back likewise (an Empire saving for its Wonder). */
  reserveAether() {
    return 0;
  }
  /** The gold to keep back for a champion (`holdGold`). */
  protected held(key: UnitKey) {
    return holdGold(this.p, unitDef(this.p.faction, key).cost);
  }

  /** A unit out on one of this plan's errands (a Monk fetching a relic, a Whisp behind the army): no spell interrupts it, and the economy doesn't put it to work. */
  errand(_u: Unit) {
    return false;
  }

  /** Units this plan runs itself; the army leaves them alone. */
  owns(_u: Unit) {
    return false;
  }

  /** Each think: economy habits (groves, conduits, mending). */
  economy() {}
  /** Each think: the mechanic, champion, ultimate and spells (`spells` false: an Easy AI forgot this time). */
  think(_spells: boolean) {}
  /** A building's place, where this people has its own rule (null: the core's). */
  spot(_k: BuildingKey): [number, number] | null {
    return null;
  }
  /** Claim a vein for a carrying people whose drops aren't camps (a Maw by it): false, nobody sent. */
  claimVein(_vein: Building) {
    return false;
  }
  onDeath(_e: Entity) {}

  protected count(k: UnitKey) {
    let n = 0;
    for (const u of this.p.units) if (!u.dead && u.key === k) n++;
    for (const b of this.p.buildings) for (const q of b.queue) if (q.key === k) n++;
    return n;
  }

  /** Raise a unit at the first free building that trains it. */
  protected train(k: UnitKey) {
    const b = this.p.buildings.find((x) => x.built && !x.dead && x.def.trains?.includes(k) && free(x));
    return !!b && b.enqueue('unit', k) === null;
  }

  /** Casters and riders cast as the Lionguard and Tuskborn do (their spells are the shared ones). */
  protected castShared() {
    const g = this.g,
      p = this.p;
    for (const c of p.units) {
      if (c.dead || c.hidden || !c.maxMana || c.order.type === 'cast' || this.errand(c)) continue;
      // only what this unit knows, researched and paid for (a Monk is no hexer, whatever its people's list says)
      const spells = c.spellList();
      const can = (k: SpellKey) => spells.includes(k) && knowsSpell(c, k) && c.mana >= g.manaCost(SPELLS[k].mana);
      if (can('heal')) {
        const hurt = p.units.find((u) => !u.dead && !u.hidden && u !== c && u.domain === 'land' && u.hp < u.maxHp * 0.6 && dhypot(u.pos.x - c.pos.x, u.pos.z - c.pos.z) < 12);
        if (hurt) {
          c.command({ type: 'cast', spell: 'heal', target: hurt });
          continue;
        }
      }
      const foe = g.findTarget(c, 8 * TILE, true, true);
      if (!foe) continue;
      if (can('runes') && foe instanceof Unit && dhypot(foe.pos.x - c.pos.x, foe.pos.z - c.pos.z) < 7 * TILE) c.command({ type: 'cast', spell: 'runes', x: foe.pos.x, z: foe.pos.z });
      // the Gnash's Blackened Hands send the flies, else borrow the dead back where the fighting is
      else if (can('plague')) c.command({ type: 'cast', spell: 'plague', x: foe.pos.x, z: foe.pos.z });
      else if (can('kesksloan')) c.command({ type: 'cast', spell: 'kesksloan', x: foe.pos.x, z: foe.pos.z });
      else if (can('blizzard')) c.command({ type: 'cast', spell: 'blizzard', x: foe.pos.x, z: foe.pos.z });
      else if (can('fireball')) c.command({ type: 'cast', spell: 'fireball', x: foe.pos.x, z: foe.pos.z });
      // a Monk turns a dear foe into a sheep (champions and the summoned don't count)
      else if (can('polymorph') && foe instanceof Unit && !foe.def.hero && unitDef(foe.faction, foe.key).cost.gold >= 500) c.command({ type: 'cast', spell: 'polymorph', target: foe });
    }
  }

}
