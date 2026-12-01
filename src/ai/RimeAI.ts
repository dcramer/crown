/**
 * How the computer plays the Rimebound, beside the shared AI (AI.ts calls in at a few points):
 * it builds only on its own rime and creeps it toward the foe with Rime Spires and Wearers, rallies on
 * the rime's edge, keeps its army home through ley storms, raises Hild, and has its Whitesingers drain,
 * blind and split the sky over the foe.
 */
import type { Game } from '../core/Game';
import type { Intel } from './Intel';
import type { Player } from '../core/Player';
import { RIME } from '../core/Rime';
import { isSeat, NEUTRAL, SPELLS, type BuildingKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import { TILE, toTile } from '../world/GameMap';
import { dhypot } from '../core/dmath';

type Pt = { x: number; z: number };
type FindSpot = (k: BuildingKey, x: number, z: number, minR: number, maxR: number) => [number, number] | null;

export class RimePlan {
  private hildFell = -1e9;
  private wasStorm = false;

  constructor(
    private game: Game,
    private player: Player,
    /** What the side has seen of its foes (AI.ts owns it): no map-hack. */
    private intel: Intel,
  ) {}

  /** Foe soldiers this side has seen lately (every standing foe, never an ally). */
  private seenFoes() {
    return this.game.foes(this.player.team).flatMap((t) => this.intel.armyOf(t).filter((u) => !u.dead));
  }

  /** Our standing buildings, nearest the hall first (far mine works don't anchor the base). */
  private anchors(hall: Building) {
    return this.player.buildings.filter((b) => !b.dead && b.key !== 'wall' && b.distTo(hall.cx, hall.cz) < 45).sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz));
  }

  /** Somewhere on our own rime for a new building: around the hall first, then around each building in turn. */
  spot(key: BuildingKey, hall: Building, findSpot: FindSpot): [number, number] | null {
    for (const b of this.anchors(hall)) {
      const s = findSpot(key, b.cx, b.cz, 2, 11);
      if (s) return s;
    }
    return null;
  }

  /** A Rime Spire on the edge of our rime nearest the foe, so the rime creeps toward them. */
  towerSpot(hall: Building, enemy: Pt, findSpot: FindSpot): [number, number] | null {
    const front = this.anchors(hall).sort((a, b) => a.distTo(enemy.x, enemy.z) - b.distTo(enemy.x, enemy.z));
    for (const b of front.slice(0, 4)) {
      const dx = enemy.x - b.cx,
        dz = enemy.z - b.cz,
        d = dhypot(dx, dz) || 1;
      const s = findSpot('tower', b.cx + (dx / d) * 8, b.cz + (dz / d) * 8, 0, 5);
      if (s) return s;
    }
    return null;
  }

  /** New troops gather on the rime's edge toward the foe, where they mend and the foe is slowed. */
  rally(hall: Building, enemy: Pt): Pt | null {
    const b = this.anchors(hall).sort((a, c) => a.distTo(enemy.x, enemy.z) - c.distTo(enemy.x, enemy.z))[0];
    if (!b) return null;
    const dx = enemy.x - b.cx,
      dz = enemy.z - b.cz,
      d = dhypot(dx, dz) || 1;
    // just beyond its walls, still well inside its rime
    const r = (b.size * TILE) / 2 + 3;
    return { x: b.cx + (dx / d) * r, z: b.cz + (dz / d) * r };
  }

  /** Spires to want: more as gold piles up, since they carry the rime forward. */
  spires(): number {
    return 2 + Math.min(2, Math.floor(this.player.gold / 4000));
  }

  /**
   * The share of the foe's army a wave must match before it goes. Gold for gold the Rimebound win in the
   * open, and they never out-produce a foe, so they go outnumbered.
   */
  matchShare(): number {
    return 0.65;
  }

  /**
   * Extra Long Hall picks, by what the foe fields. Their axes do little against heavy armour (the
   * Wellwrought's Pier Guards), where only arrows pierce: mostly archers then. Against a crowd of
   * bowmen and spear-throwers, the hounds close the distance and chill them where they stand.
   */
  mix(): ('ranged' | 'cavalry')[] {
    const foes = this.seenFoes();
    if (foes.length < 6) return ['ranged'];
    const armor = foes.reduce((s, u) => s + u.armor, 0) / foes.length;
    if (armor >= 4.5) return ['ranged', 'ranged', 'ranged', 'ranged', 'ranged'];
    const shooters = foes.filter((u) => u.key === 'ranged').length / foes.length;
    return shooters >= 0.45 ? ['ranged', 'cavalry', 'cavalry'] : ['ranged'];
  }

  /** The Maw Pit raises Cold Maws for the waves and a Wearer or two to carry the rime. */
  train(b: Building, spare: number, wave: number) {
    const p = this.player;
    const has = (k: string) => p.units.filter((u) => !u.dead && u.key === k).length + p.buildings.reduce((n, x) => n + x.queue.filter((q) => q.key === k).length, 0);
    // Wearers carry the rime under a wave; Maws eat what it reaches
    if (has('wearer') < Math.min(3, 1 + Math.floor(wave / 2)) && spare > 1000) b.enqueue('unit', 'wearer');
    else if (has('siege') < Math.min(8, 3 + wave) && spare > 700) b.enqueue('unit', 'siege');
    else if (has('scout') < 1 && spare > 500) b.enqueue('unit', 'scout');
  }

  onDeath(u: Unit) {
    if (u.key === 'hild') this.hildFell = this.game.time;
  }
  private hildDue() {
    return !this.player.units.some((u) => !u.dead && u.key === 'hild') && this.game.time - this.hildFell > 240;
  }
  /** Gold to hold back for Hild once the Deep Barrow stands. */
  hildReserve() {
    const p = this.player;
    return p.has('keep') && this.hildDue() && !p.buildings.some((b) => b.queue.some((q) => q.key === 'hild')) ? 900 : 0;
  }
  hero() {
    const p = this.player;
    if (!p.has('keep') || !this.hildDue() || p.gold < 900 || p.oil < 60) return;
    if (p.buildings.some((b) => b.queue.some((q) => q.key === 'hild'))) return;
    const seat = p.buildings.find((b) => b.built && !b.dead && isSeat(b.key) && b.queue.length === 0);
    seat?.enqueue('unit', 'hild');
  }

  /** A ley storm melts the rime and burns them off it: no wave sets out through one. */
  holdWave() {
    return this.game.storm !== 'calm';
  }

  /** Each think: storms, and the Mouth's Hand. */
  think(hall: Building | undefined, enemy: Pt) {
    this.storm(hall);
    this.hand(enemy);
  }

  /**
   * At full favour, call the Hand onto the spire nearest the foe's army (or their base); then keep it
   * grasping at whatever comes near, never far from the rime it needs.
   */
  private hand(enemy: Pt) {
    const g = this.game,
      p = this.player;
    if (g.rime.favour[p.team] >= RIME.hand.favour) {
      const foes = this.seenFoes();
      const at = foes.length ? { x: foes.reduce((a, u) => a + u.pos.x, 0) / foes.length, z: foes.reduce((a, u) => a + u.pos.z, 0) / foes.length } : enemy;
      const spire = p.buildings.filter((b) => b.key === 'tower' && b.built && !b.dead).sort((a, b) => a.distTo(at.x, at.z) - b.distTo(at.x, at.z))[0];
      if (spire) g.rime.callHand(p.team, spire);
    }
    const mine = p.team + 1;
    for (const h of p.units) {
      if (h.dead || h.key !== 'hand' || h.order.type === 'attack') continue;
      const foe = g.findTarget(h, 14 * TILE, false, true);
      if (foe instanceof Unit && g.rime.at(toTile(foe.pos.x), toTile(foe.pos.z)) === mine) h.command({ type: 'attack', target: foe });
      else if (foe && h.order.type === 'idle') h.command({ type: 'attack', target: foe });
    }
  }

  /** When a storm breaks, everyone off the rime shelters beside the nearest of our buildings, where the rime holds. */
  private storm(hall: Building | undefined) {
    const raging = this.game.storm === 'raging';
    if (raging && !this.wasStorm && hall) {
      const g = this.game,
        mine = this.player.team + 1;
      const homes = this.anchors(hall);
      for (const u of this.player.units) {
        if (u.dead || u.hidden || u.domain !== 'land' || u.key === 'hand') continue;
        if (g.rime.at(toTile(u.pos.x), toTile(u.pos.z)) === mine) continue;
        const b = homes.sort((a, c) => a.distTo(u.pos.x, u.pos.z) - c.distTo(u.pos.x, u.pos.z))[0] ?? hall;
        if (u.isWorker && u.order.type !== 'idle') continue;
        u.command({ type: 'move', x: b.cx + (u.id % 5) - 2, z: b.cz + (b.size * TILE) / 2 + 1 + (u.id % 3) });
      }
    }
    this.wasStorm = raging;
  }

  /** Whitesingers drain, blind towers and split the sky over crowds; Hild freezes whoever closes on her. */
  spells() {
    const g = this.game,
      p = this.player;
    const cost = (k: 'stealwarmth' | 'whiteout' | 'opensky' | 'longwinter') => g.manaCost(SPELLS[k].mana);
    for (const u of p.units) {
      if (u.dead || u.hidden || u.order.type === 'cast') continue;
      if (u.key === 'hild') {
        if (u.mana >= cost('longwinter') && this.foes(u.pos, RIME.longWinter * TILE, u.team) >= 3) u.command({ type: 'cast', spell: 'longwinter', x: u.pos.x, z: u.pos.z });
        continue;
      }
      if (u.key !== 'caster') continue;
      const foe = g.findTarget(u, 8 * TILE, true, true);
      if (!foe) continue;
      // a tower picking at us: blind it
      if (p.researched.has('spell2') && u.mana >= cost('whiteout')) {
        const tower = g.spatial.query(u.pos.x, u.pos.z, 9 * TILE).find((e): e is Building => e.kind === 'building' && !e.dead && e.team !== p.team && e.team !== NEUTRAL && !!(e as Building).def.weapon) as Building | undefined;
        if (tower) {
          u.command({ type: 'cast', spell: 'whiteout', x: tower.cx, z: tower.cz });
          continue;
        }
      }
      if (p.researched.has('spell3') && u.mana >= cost('opensky') && foe instanceof Unit && this.foes(foe.pos, 2 * TILE, u.team) >= 4) {
        u.command({ type: 'cast', spell: 'opensky', x: foe.pos.x, z: foe.pos.z });
        continue;
      }
      if (u.mana >= cost('stealwarmth') + 20 && foe instanceof Unit) u.command({ type: 'cast', spell: 'stealwarmth', target: foe });
    }
  }

  private foes(at: Pt, r: number, team: number) {
    let n = 0;
    for (const e of this.game.spatial.query(at.x, at.z, r + 1)) if (e instanceof Unit && !e.dead && e.team !== team && e.team !== NEUTRAL && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r) n++;
    return n;
  }
}
