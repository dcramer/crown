/**
 * How the computer plays the Wellwrought, beside the shared AI (AI.ts calls in at a few points):
 * a well on every ley stone it can hold (they are supply, aether and the grid's roots), conduits
 * laid out ahead of the buildings that need them, Tenders mending the wrought between fights, few
 * but heavy waves that go when the ley storm breaks, Ashlar kept home building (and re-woken
 * when she falls), and the Undrunk warding, siphoning and pulling foes into a knot.
 */
import type { Game } from '../core/Game';
import type { Player } from '../core/Player';
import { buildingDef, NEUTRAL, type BuildingKey, type Cost } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import { TILE } from '../world/GameMap';
import { ashlarReady, canMend, chained, liveNodes, needsPower, sluiceLine, stormCallReady, wrought } from '../core/Well';
import { srand } from '../core/rng';
import { dcos, dhypot, dsin } from '../core/dmath';

type Pt = { x: number; z: number };
type FindSpot = (k: BuildingKey, x: number, z: number, minR: number, maxR: number) => [number, number] | null;
type Assign = (k: BuildingKey, spot: [number, number]) => boolean;

export class WellPlan {
  constructor(
    private game: Game,
    private player: Player,
  ) {}

  /** Wells are the Wellwrought's farms: hold every stone the AI can reach safely. */
  wellWant() {
    return 8;
  }

  /** Conduits out ahead of the buildings that need the grid, and Tenders mending the wrought. */
  economy(hall: Building, spend: (c: Cost) => boolean, findSpot: FindSpot, assign: Assign) {
    this.extendGrid(hall, spend, findSpot, assign);
    this.mend(hall);
    // Ashlar stays out of fights: idle and away from home, she walks back
    const ashlar = this.ashlar();
    if (ashlar && ashlar.order.type === 'idle' && hall.distTo(ashlar.pos.x, ashlar.pos.z) > 14) ashlar.command({ type: 'move', x: hall.cx + (srand() - 0.5) * 6, z: hall.cz + hall.size * TILE * 0.5 + 4 });
  }

  private ashlar() {
    return this.player.units.find((u) => !u.dead && u.key === 'councillor');
  }

  private extendGrid(hall: Building, spend: (c: Cost) => boolean, findSpot: FindSpot, assign: Assign) {
    const p = this.player,
      g = this.game;
    if (p.units.some((u) => !u.dead && u.order.type === 'build' && u.order.key === 'conduit')) return;
    const have = p.buildings.filter((b) => !b.dead && b.key === 'conduit').length;
    const need = p.buildings.filter((b) => !b.dead && needsPower(b.key)).length;
    if (have >= Math.min(10, 2 + Math.floor(need / 2)) || !spend(buildingDef(p.faction, 'conduit').cost)) return;
    const near = liveNodes(g, p.team).filter((n) => n.distTo(hall.cx, hall.cz) < 36);
    if (!near.length) return;
    for (let i = 0; i < 6; i++) {
      // step out from a live node into open ground: a conduit just short of its reach widens the grid most
      const n = near[Math.floor(srand() * near.length)];
      const a = srand() * Math.PI * 2;
      const spot = findSpot('conduit', n.cx + dcos(a) * 7 * TILE, n.cz + dsin(a) * 7 * TILE, 0, 2);
      if (!spot || !chained(g, p.team, spot[0], spot[1])) continue;
      // Ashlar lays the grid when she is free: she builds four times as fast
      const ashlar = this.ashlar();
      if (ashlar && ashlar.order.type === 'idle') ashlar.command({ type: 'build', key: 'conduit', tx: spot[0], tz: spot[1] });
      else if (!assign('conduit', spot)) continue;
      return;
    }
  }

  /** Idle Tenders at home mend the hurt wrought around the hall. */
  private mend(hall: Building) {
    const p = this.player;
    const hurt = p.units.filter((u) => !u.dead && !u.hidden && wrought(u) && u.hp < u.maxHp * 0.8 && hall.distTo(u.pos.x, u.pos.z) < 40);
    if (!hurt.length) return;
    const menders = new Map<Unit, number>();
    for (const w of p.units) if (!w.dead && w.order.type === 'mend') menders.set(w.order.target, (menders.get(w.order.target) ?? 0) + 1);
    for (const w of p.units) {
      if (w.dead || w.hidden || !w.isWorker || w.order.type !== 'idle') continue;
      const t = hurt.filter((u) => (menders.get(u) ?? 0) < 2 && canMend(w, u)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (!t) return;
      w.command({ type: 'mend', target: t });
      menders.set(t, (menders.get(t) ?? 0) + 1);
    }
  }

  /** Drawers for the aether, the Cistern Golem from the Golem Pit, and Ashlar re-woken at the Council Seat. */
  train(wave: number) {
    const p = this.player;
    // a Drawer for every two Cisterns, up to three
    const wells = p.buildings.filter((b) => !b.dead && b.built && b.key === 'leywell').length;
    if (p.units.filter((u) => !u.dead && u.key === 'drawer').length + p.buildings.filter((b) => b.queue.some((q) => q.key === 'drawer')).length < Math.min(3, Math.ceil(wells / 2))) {
      const seat = p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('drawer') && b.queue.length === 0);
      if (seat && p.gold >= 900) seat.enqueue('unit', 'drawer');
    }
    const golems = p.units.filter((u) => !u.dead && u.key === 'golem').length;
    if (golems < 1 + Math.floor(wave / 3)) {
      const pit = p.buildings.find((b) => b.built && !b.dead && b.key === 'workshop' && b.queue.length === 0);
      if (pit && p.oil >= 400) pit.enqueue('unit', 'golem');
    }
    const ashlar = p.units.some((u) => !u.dead && u.key === 'councillor') || p.buildings.some((b) => b.queue.some((q) => q.key === 'councillor'));
    if (!ashlar && ashlarReady(this.game, p.team)) {
      const seat = p.buildings.find((b) => b.built && !b.dead && b.def.trains?.includes('councillor') && b.queue.length === 0);
      if (seat) seat.enqueue('unit', 'councillor');
    }
  }

  /** Waves go when the storm comes: Overcharge makes a small army a big one. */
  waveNeed() {
    return this.game.storm === 'calm' ? 0.6 : 0.4;
  }

  /** The share of the foe's numbers a wave must match: the wrought are few, and each is worth two or three. */
  matchShare() {
    return this.game.storm === 'calm' ? 0.45 : 0.35;
  }

  /** The Undrunk and Ashlar use what they know. */
  spells() {
    const g = this.game,
      p = this.player;
    for (const u of p.units) {
      if (u.dead || u.hidden || u.order.type === 'cast') continue;
      if (u.key === 'councillor') {
        // call the storm down on a fight already joined
        if (g.storm === 'calm' && stormCallReady(g, p.team) && this.fighting() >= 6) u.command({ type: 'cast', spell: 'callstorm', x: u.pos.x, z: u.pos.z });
        else if (u.mana >= g.manaCost(60)) this.sluice(u);
        continue;
      }
      if (u.key !== 'caster') continue;
      const foe = g.findTarget(u, 8 * TILE, true, true);
      if (!(foe instanceof Unit)) continue;
      if (p.researched.has('spell3') && u.mana >= g.manaCost(110) && this.count(foe.pos, 2.5 * TILE, false) >= 4) {
        u.command({ type: 'cast', spell: 'undertow', x: foe.pos.x, z: foe.pos.z });
        continue;
      }
      if (p.researched.has('spell2') && u.mana >= g.manaCost(20) && foe.maxMana && foe.mana >= 30) {
        u.command({ type: 'cast', spell: 'siphon', x: foe.pos.x, z: foe.pos.z });
        continue;
      }
      if (u.mana < g.manaCost(60)) continue;
      // ward the knot of our own nearest the foe
      const knot = p.units.find((a) => !a.dead && !a.hidden && wrought(a) && a.ward <= 0 && a.target && dhypot(a.pos.x - u.pos.x, a.pos.z - u.pos.z) < 12 && this.count(a.pos, 1.5 * TILE, true) >= 3);
      if (knot) u.command({ type: 'cast', spell: 'ward', x: knot.pos.x, z: knot.pos.z });
    }
  }

  /** Sluice Lance at a line of foes with none of our own in it. */
  private sluice(u: Unit) {
    const foe = this.game.findTarget(u, 5 * TILE, false, true);
    if (!(foe instanceof Unit)) return;
    const d = dhypot(foe.pos.x - u.pos.x, foe.pos.z - u.pos.z) || 1;
    const hit = sluiceLine(this.game, u, (foe.pos.x - u.pos.x) / d, (foe.pos.z - u.pos.z) / d);
    if (hit.length >= 2 && !hit.some((e) => e.team === u.team)) u.command({ type: 'cast', spell: 'sluice', x: foe.pos.x, z: foe.pos.z });
  }

  /** Our soldiers already in a fight. */
  private fighting() {
    return this.player.units.filter((u) => !u.dead && !u.isWorker && u.target && !u.target.dead).length;
  }

  private count(at: Pt, r: number, own: boolean) {
    const team = this.player.team;
    return this.game.spatial.query(at.x, at.z, r + 1).filter((e) => e instanceof Unit && !e.dead && (own ? e.team === team : e.team !== team && e.team !== NEUTRAL) && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r).length;
  }
}
