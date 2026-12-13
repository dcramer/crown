/**
 * How a good player plays the Rimebound (docs/AI.md, docs/factions/rimebound.md): the creeping winter.
 * It builds only on its own rime and creeps it toward the foe with Shrunken Colonies and Tumours, gathers and
 * falls back on the rime's edge, keeps home through ley storms, raises Hild, calls the Mouth's Hand onto
 * the front spire, and has its Whitesingers drain, blind and split the sky over the foe.
 */
import { RIME } from '../core/Rime';
import { SWARM } from '../core/Swarm';
import { CARRY } from '../core/Carry';
import { isSeat, MORPHS, NEUTRAL, SPELLS, buildingDef, unitDef, type BuildingKey, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { TILE, toTile } from '../world/GameMap';
import { dcos, dhypot, dsin } from '../core/dmath';
import { Plan, free, type Pt } from './People';
import { monstersNear } from './Economy';
import { AETHER } from './Aether';

/** The angles off the line to the foe Hild tries a tumour at, straight ahead first. */
const TUMOUR_FAN = [0, 0.5, -0.5, 1, -1];

export class RimePlan extends Plan {
  // a second Maw early: one Maw's larvae can't keep Drains, Overlorns and soldiers coming at once
  override opening: [BuildingKey, number][] = [['barracks', 1], ['hall', 2], ['mill', 1], ['tower', 1]];
  // (more Maws come with income: Plan.factory; towers stay last, think() grows them with the gold). The Lurcher Den before
  // the Maw Pit: behind it the den stood at minute 14 of a Hivemaw start, and two side-games in three never dug a Lurcher in
  override tech: [BuildingKey, number][] = [['smith', 1], ['stables', 1], ['workshop', 1], ['tower', 2], ['arcane', 1], ['tower', 3]];
  override share = 0.7;
  override raiders = 3;
  // more larvae means more Maws, not more Spawning Floes
  override factory: BuildingKey = 'hall';
  private hildFell = -1e9;
  private wasStorm = false;

  /** Foe soldiers this side has seen lately (every standing foe, never an ally). */
  private seenFoes(memory?: number) {
    return this.g.foes(this.p.team).flatMap((t) => this.core.intel.armyOf(t, memory));
  }

  /** Our standing buildings, nearest the hall first (far mine works don't anchor the base). */
  private anchors(hall: Building) {
    return this.p.buildings.filter((b) => !b.dead && b.key !== 'wall' && b.distTo(hall.cx, hall.cz) < 45).sort((a, b) => a.distTo(hall.cx, hall.cz) - b.distTo(hall.cx, hall.cz));
  }

  /**
   * They build only on their rime: around the hall first, then around each building in turn. Spires go on
   * the edge nearest the foe, so the rime creeps toward them; with no room left, a Spire spreads more.
   */
  override spot(key: BuildingKey): [number, number] | null {
    const hall = this.core.hall();
    if (!hall) return null;
    if (key === 'tower') {
      // (none free toward the foe, the Maw by its vein: one by the base, or the opening waits on it)
      const t = this.towerSpot(hall);
      if (t) return t;
    }
    // Drains carry to the nearest Maw, so a new Maw goes by a vein none of ours serves yet
    if (key === 'hall') {
      const v = this.freeVein(hall);
      // (6.4 tiles is as close as a Maw may stand to a vein; 8 keeps it near enough to serve it)
      const s = v && this.core.findSpot('hall', v.cx, v.cz, 6, 8);
      if (s) return s;
    }
    for (const b of this.anchors(hall)) {
      const s = this.core.findSpot(key, b.cx, b.cz, 2, 11);
      if (s) return s;
    }
    const spire = buildingDef(this.p.faction, 'tower');
    const t = this.core.canSpend(spire.cost) ? this.towerSpot(hall) : null;
    if (t) this.core.assignBuilder('tower', t);
    return null;
  }

  /** The economy claims a vein: a Drain puts a Maw down in its ring (Drains carry to the nearest Maw: Carry.ts). */
  override claimVein(vein: Building) {
    const s = this.core.findSpot('hall', vein.cx, vein.cz, 6, 8);
    return !!s && this.core.assignBuilder('hall', s);
  }

  /** The vein with gold a Maw serves, if any. */
  private veinBy(m: Building): Building | null {
    for (const e of this.g.entities) {
      if (e.kind !== 'building' || e.dead) continue;
      const v = e as Building;
      if (v.key === 'goldmine' && v.gold > 2000 && m.distTo(v.cx, v.cz) < CARRY.rime!.reach * TILE) return v;
    }
    return null;
  }

  /**
   * The nearest vein with gold that no Maw (anyone's) stands by, reachable from home, with no pack on it and
   * not under a foe's hall: where the next Maw goes.
   */
  private freeVein(hall: Building): Building | null {
    const g = this.g;
    let best: Building | null = null,
      bd = Infinity;
    for (const e of g.entities) {
      if (e.kind !== 'building' || e.dead) continue;
      const v = e as Building;
      if (v.key !== 'goldmine' || v.gold <= 0) continue;
      const d = v.distTo(hall.cx, hall.cz);
      if (d >= bd || d > 90 * TILE) continue;
      if (g.entities.some((s) => s.kind === 'building' && !s.dead && isSeat((s as Building).key) && (s as Building).distTo(v.cx, v.cz) < 14 * TILE)) continue;
      if (monstersNear(g, v.cx, v.cz, 18) || !g.map.landReachable(toTile(hall.cx), toTile(hall.cz), v.tx, v.tz, v.size)) continue;
      best = v;
      bd = d;
    }
    return best;
  }

  private towerSpot(hall: Building): [number, number] | null {
    // after the first, a Colony guards each vein a Maw serves (a spine at the mineral line): its Drains walk in the open
    if (this.p.buildings.some((b) => !b.dead && b.key === 'tower')) {
      for (const m of this.p.buildings) {
        if (m.dead || !m.built || !isSeat(m.key)) continue;
        const v = this.veinBy(m);
        if (!v || this.p.buildings.some((b) => !b.dead && b.key === 'tower' && b.distTo(v.cx, v.cz) < 9 * TILE)) continue;
        const s = this.core.findSpot('tower', (m.cx + v.cx) / 2, (m.cz + v.cz) / 2, 0, 4);
        if (s) return s;
      }
    }
    const enemy = this.core.enemyBase();
    const front = this.anchors(hall).sort((a, b) => a.distTo(enemy.x, enemy.z) - b.distTo(enemy.x, enemy.z));
    for (const b of front.slice(0, 4)) {
      const dx = enemy.x - b.cx,
        dz = enemy.z - b.cz,
        d = dhypot(dx, dz) || 1;
      const s = this.core.findSpot('tower', b.cx + (dx / d) * 8, b.cz + (dz / d) * 8, 0, 5);
      if (s) return s;
    }
    return null;
  }

  /** The army gathers on the rime's edge toward the foe, where it mends and the foe is slowed, and falls back there. */
  override rally(hall: Building, enemy: Pt): Pt {
    const b = this.anchors(hall).sort((a, c) => a.distTo(enemy.x, enemy.z) - c.distTo(enemy.x, enemy.z))[0];
    if (!b) return super.rally(hall, enemy);
    const dx = enemy.x - b.cx,
      dz = enemy.z - b.cz,
      d = dhypot(dx, dz) || 1;
    // just beyond its walls, still well inside its rime
    const r = (b.size * TILE) / 2 + 3;
    return { x: b.cx + (dx / d) * r, z: b.cz + (dz / d) * r };
  }

  /** A storm melts the rime and burns them off it: no push sets out, and one under way comes home. */
  override pushShare() {
    return this.g.storm === 'calm' ? this.share : Infinity;
  }
  override recall() {
    return this.g.storm === 'raging';
  }
  override holding() {
    return this.g.storm !== 'calm';
  }

  private maws() {
    return this.p.buildings.filter((b) => b.built && !b.dead && isSeat(b.key));
  }

  /** Overlorns carry their supply: one hatches ahead of need (six a Maw, as Hild spawns more larvae), never more than two at once. */
  override supply() {
    const p = this.p;
    if (p.foodCap >= 200) return true;
    const maws = this.maws();
    let hatching = 0;
    for (const b of maws) for (const q of b.queue) if (q.key === 'scout') hatching++;
    const lord = unitDef(p.faction, 'scout');
    if (hatching >= 2 || p.foodCap - p.foodUsed + hatching * (lord.feeds ?? 8) >= 6 + maws.length * 6) return true;
    const maw = maws.find((b) => b.larvae > 0) ?? maws[0];
    if (maw && this.core.canSpend(lord.cost)) maw.enqueue('unit', 'scout');
    return true;
  }

  /**
   * Gold for gold the Rimebound win in the open. Their axes do little against heavy armour (the Wellwrought's
   * Pier Guards), where only arrows pierce: mostly archers then. Against a crowd of bowmen and spear-throwers,
   * the hounds close the distance and chill them where they stand. The Maw Pit raises Cold Maws to eat what the
   * rime reaches and a Glacialisk or two to lead the line.
   */
  override mix(b: Building): [UnitKey, number][] {
    // everything hatches at a Maw
    if (!isSeat(b.key)) return [];
    const p = this.p;
    // (Rimelings are few against a foe that shoots: at equal gold against the Company's squads, all of whom shoot from 4
    // tiles or more, a pack of them fell to the last and kept none of their foes' gold, and mixed in with Hydrolisks
    // they turned an even trade into a lost one)
    const out: [UnitKey, number][] = [['melee', this.shooters() ? 1 : 4]];
    // (Hydrolisks are what Lurchers morph from: while Lurchers are short, mostly those)
    if (p.has('mill')) out.push(['ranged', this.armoured() || (p.has('stables') && this.lurchersShort()) ? 8 : 3]);
    if (p.has('workshop')) {
      if (this.count('wearer') < Math.min(3, 1 + Math.floor(this.core.pushes / 2))) out.push(['wearer', 3]);
      if (this.count('siege') < Math.min(8, 3 + this.core.pushes)) out.push(['siege', 2]);
    }
    if (p.has('arcane') && this.count('caster') < 4) out.push(['caster', 3]);
    // Mutelisks answer the foe's fliers
    const air = this.foeAir();
    if (air && p.has('aviary')) out.push(['air', 2 + air]);
    return out;
  }

  /**
   * Lurchers wanted and not yet had: one and one a push, four if their shooters are many, and one for every two foot
   * seen, up to twelve: buried in their path a Lurcher's spines cut down a line of foot (at equal gold, seven Lurchers
   * kept three quarters of themselves against any Company mix, where the usual Hydrolisks and Rimelings mostly fell;
   * with one or two, the Company won 40 games in 48 on the neutral Vale).
   */
  private lurchersShort() {
    // (what they've fielded these five minutes: a minute and a half's sight counted 6–13 foot of the Company's 50)
    const foes = this.seenFoes(300);
    const shooters = foes.length >= 6 ? foes.filter((r) => r.u.key === 'ranged').length / foes.length : 0;
    const foot = foes.filter((r) => r.u.domain === 'land' && !r.u.def.hero && r.u.def.radius <= 0.25).length;
    // (a Hydrolisk in its cocoon is one already on the way)
    let n = this.count('cavalry');
    for (const u of this.p.units) if (!u.dead && u.key === 'ranged' && this.g.swarm.morphing(u)) n++;
    // against shooters, half the Hydrolisks morph
    const half = this.shooters() ? Math.ceil((n + this.count('ranged')) / 2) : 0;
    return n < Math.min(20, Math.max((shooters >= 0.45 ? 4 : 1) + this.core.pushes, Math.floor(foot / 2), half));
  }

  /** Most foe soldiers seen these five minutes shoot from 4 tiles or more (ten seen at least). */
  private shooters() {
    const foes = this.seenFoes(300);
    if (foes.length < 10) return false;
    let n = 0;
    for (const r of foes) if (r.u.stats.range >= 4) n++;
    return n * 2 > foes.length;
  }

  /** Foe fliers seen (not their scouts): the Mute Spire goes up for them, and Mutelisks hatch. */
  private foeAir() {
    let n = 0;
    for (const { u } of this.seenFoes()) if (u.domain === 'air' && !u.def.detector && !u.def.feeds) n++;
    return n;
  }

  /** Against heavy armour only spines pierce: mostly Hydrolisks then. */
  private armoured() {
    const foes = this.seenFoes();
    return foes.length >= 6 && foes.reduce((s, r) => s + r.u.armor, 0) / foes.length >= 4.5;
  }

  /**
   * Hydrolisks at home morph into Lurchers against a crowd of shooters (and a few anyway); Rimelings into
   * Brinelings, more against massed foot; one Overlorn becomes an Oversneer to find what hides.
   */
  private morphs() {
    const g = this.g,
      p = this.p;
    if (p.has('stables') && this.lurchersShort()) {
      // (against half what's held back, as one producer keeps training while we save: held whole for the Hivemaw,
      // the morphs waited from minute 10 to 20 and one Lurcher stood against the Company's 60 men)
      const h = p.units.find((u) => !u.dead && !u.hidden && u.key === 'ranged' && !this.core.committed(u) && !g.swarm.morphing(u));
      if (h && this.core.canSpend(MORPHS.ranged!.cost, true)) g.swarm.morph(h);
    }
    if (p.has('barracks') && this.count('melee') > 6) {
      const foot = this.seenFoes().filter(({ u }) => u.domain === 'land' && !u.def.hero && u.def.radius <= 0.25).length;
      if (this.count('sapper') < Math.min(8, 1 + Math.floor(foot / 6) + this.core.pushes)) {
        const r = p.units.find((u) => !u.dead && !u.hidden && u.key === 'melee' && !this.core.committed(u) && !g.swarm.morphing(u));
        if (r && this.core.canSpend(MORPHS.melee!.cost)) g.swarm.morph(r);
      }
    }
    if (p.has('keep') && !p.units.some((u) => !u.dead && u.seer)) {
      const lord = p.units.find((u) => !u.dead && u.key === 'scout' && !g.swarm.morphing(u));
      if (lord && this.core.canSpend(MORPHS.scout!.cost)) g.swarm.morph(lord);
    }
  }

  /** The Speaker hurries the swarm into a fight: a Rimeling or Brineling closing on its foe is slapped, if it can spare the blood. */
  private slaps() {
    const g = this.g;
    for (const u of this.p.units) {
      if (u.dead || (u.key !== 'melee' && u.key !== 'sapper') || u.order.type !== 'attack' || u.hp < u.maxHp * 0.6 || !g.rime.slapReady(u)) continue;
      const d = u.order.target.distTo(u.pos.x, u.pos.z);
      if (d > 2 * TILE && d < 8 * TILE) g.rime.slap(u);
    }
  }

  override onDeath(e: Entity) {
    if (e instanceof Unit && e.key === 'hild' && e.team === this.p.team) this.hildFell = this.g.time;
  }
  private hildDue() {
    return this.p.has('keep') && !this.count('hild') && this.g.time - this.hildFell > 240;
  }
  /** Gold to hold back for Hild once the Deep Barrow stands. */
  override reserve() {
    return this.hildDue() ? this.held('hild') : 0;
  }
  /**
   * A Mutelisk spends a bank only from gold to spare: it takes 1,800 gold for its 250 aether, and bought past
   * the build's reserve (as the spender does once the bank stands high) a Spire hatched 20 of them, 36,000 gold
   * the ground army went without, and Normal games went long and were lost. (Never saved for, either: once the
   * spender holds gold for it, that gold is reserved, so it drops out until the spare gold is there again.)
   */
  override aetherSinks() {
    const sinks = super.aetherSinks();
    // (but a bank past twice the spender's line takes up to four on whatever gold there is: held for tiers, the
    // Hivemaw's 5,000-7,000 kept every Mutelisk out and 4,500 aether stood at minute 29 of a long game)
    const deep = this.p.oil > 2 * AETHER.over && this.count('air') < 4;
    return deep || this.core.canSpend(unitDef('rime', 'air').cost) ? sinks : sinks.filter((s) => s.key !== 'air');
  }

  override think(spells: boolean) {
    const p = this.p;
    // more Spires as gold piles up: they carry the rime forward
    this.tech[this.tech.length - 1][1] = 3 + Math.min(3, Math.floor(p.gold / 3000));
    // a Mute Spire once the foe takes to the air
    if (!this.tech.some((t) => t[0] === 'aviary') && this.foeAir()) this.tech.splice(1, 0, ['aviary', 1]);
    // and first, once aether banks with nothing to spend it on: the rime pays it by the tile, and with no Spire its
    // sinks (a Mutelisk, a Defroster) had nowhere to hatch, so 2,000-5,000 stood unspent; a Mutelisk takes 250 a time
    if (!this.tech.some((t) => t[0] === 'aviary') && this.core.aetherStuck()) this.tech.unshift(['aviary', 1]);
    // the Hivemaw standing: the Defroster Mound next, as their spells are what thin the sky for the Hand; and as soon
    // as aether banks with nothing to spend it on, its research (400) and Defrosters are the sinks a Lairmaw can raise
    const mound = this.tech.findIndex((t) => t[0] === 'arcane');
    if (mound > 0 && (p.has('castle') || this.core.aetherStuck())) this.tech.unshift(...this.tech.splice(mound, 1));
    if (this.hildDue() && p.gold >= 900 && p.oil >= 60) {
      const seat = p.buildings.find((b) => b.built && !b.dead && isSeat(b.key) && free(b));
      seat?.enqueue('unit', 'hild');
    }
    this.morphs();
    this.slaps();
    // the first Rimelings jump the queue of Drains: a swarm with nothing to show for itself is raided
    if (p.has('barracks') && !this.count('melee')) {
      const maw = this.maws()[0];
      if (maw && this.core.canSpend(unitDef(p.faction, 'melee').cost) && maw.enqueue('unit', 'melee') === null) {
        // ahead of any Drain still waiting for a larva
        const it = maw.queue.pop()!;
        const i = maw.queue.findIndex((q) => !q.started);
        maw.queue.splice(i < 0 ? maw.queue.length : i, 0, it);
      }
    }
    this.storm(this.core.hall());
    this.hand(this.core.enemyBase());
    this.crawl();
    if (spells) this.spells();
  }

  /** Where the Colony on its claws is bound, if one is. */
  private crawlTo: Pt | null = null;

  /**
   * A Maw under attack with no Shrunken Colony beside it calls the nearest quiet one over: it uproots, crawls,
   * and roots again beside the Maw; else one left far behind the rime's front crawls up to it. One at a time.
   */
  private crawl() {
    const g = this.g,
      p = this.p;
    const w = p.units.find((u) => !u.dead && g.companies.cargo(u) === 'tower');
    if (w) {
      const hall = this.core.hall();
      const at = this.crawlTo ?? (hall ? { x: hall.cx, z: hall.cz } : w.pos);
      const s = w.moving ? null : this.core.findSpot('tower', at.x, at.z, 1, 8);
      if (s) g.apply(p.team, { k: 'unpack', u: [w.id], tx: s[0], tz: s[1] });
      return;
    }
    // (still pulling itself up, or rooting again)
    if (p.buildings.some((b) => !b.dead && b.key === 'tower' && (b.packAt >= 0 || g.companies.settingUp(b)))) return;
    this.crawlTo = null;
    const colonies = p.buildings.filter((b) => b.built && !b.dead && b.key === 'tower');
    for (const m of this.maws()) {
      const at = { x: m.cx, z: m.cz };
      if (this.foes(at, 14 * TILE, p.team) < 3 || colonies.some((c) => c.distTo(at.x, at.z) < 12 * TILE)) continue;
      const c = colonies
        .filter((c) => c.distTo(at.x, at.z) < 50 * TILE && !g.companies.packError(c) && this.foes({ x: c.cx, z: c.cz }, 12 * TILE, p.team) === 0)
        .sort((a, b) => a.distTo(at.x, at.z) - b.distTo(at.x, at.z))[0];
      if (!c) continue;
      g.apply(p.team, { k: 'pack', b: c.id });
      this.crawlTo = at;
      return;
    }
    // else, now and then, a quiet Colony left far behind the rime's front crawls up to it
    if (g.time < this.crawlLook) return;
    this.crawlLook = g.time + 20;
    const hall = this.core.hall();
    const front = hall && this.towerSpot(hall);
    if (!front) return;
    const enemy = this.core.enemyBase();
    const to = { x: (front[0] + 1) * TILE, z: (front[1] + 1) * TILE };
    // (a dozen tiles behind is far enough: the front moves on as the rime spreads, and Colonies are built at it)
    const ahead = dhypot(to.x - enemy.x, to.z - enemy.z) + 12 * TILE;
    const c = colonies
      .filter((c) => c.distTo(enemy.x, enemy.z) > ahead && !g.companies.packError(c) && this.foes({ x: c.cx, z: c.cz }, 12 * TILE, p.team) === 0)
      .sort((a, b) => b.distTo(enemy.x, enemy.z) - a.distTo(enemy.x, enemy.z))[0];
    if (!c) return;
    g.apply(p.team, { k: 'pack', b: c.id });
    this.crawlTo = to;
  }
  private crawlLook = 0;

  /**
   * At full favour, call the Hand onto the spire nearest the foe's army (or their base); then keep it
   * grasping at whatever comes near, never far from the rime it needs.
   */
  private hand(enemy: Pt) {
    const g = this.g,
      p = this.p;
    if (g.rime.favour[p.team] >= RIME.hand.favour) {
      const foes = this.seenFoes();
      const at = foes.length ? { x: foes.reduce((a, r) => a + r.x, 0) / foes.length, z: foes.reduce((a, r) => a + r.z, 0) / foes.length } : enemy;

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
    const raging = this.g.storm === 'raging';
    if (raging && !this.wasStorm && hall) {
      const g = this.g,
        mine = this.p.team + 1;
      const homes = this.anchors(hall);
      for (const u of this.p.units) {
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
  private spells() {
    const g = this.g,
      p = this.p;
    const cost = (k: 'stealwarmth' | 'whiteout' | 'opensky' | 'longwinter' | 'spawnlarvae' | 'tumour') => g.manaCost(SPELLS[k].mana);
    for (const u of p.units) {
      if (u.dead || u.hidden || u.order.type === 'cast') continue;
      if (u.key === 'hild') {
        // more larvae at a Maw that's run out, and tumours: with no foe about she keeps back only Spawn Larvae's mana,
        // not Long Winter's
        const calm = !u.target && this.foes(u.pos, 10 * TILE, u.team) === 0;
        const maw = calm && u.mana >= cost('spawnlarvae') ? this.maws().find((b) => b.larvae <= 0 && b.distTo(u.pos.x, u.pos.z) < 20 * TILE) : undefined;
        const tumour = u.mana >= (calm ? cost('spawnlarvae') : cost('longwinter')) + cost('tumour') ? this.tumourAt(u) : null;
        if (u.mana >= cost('longwinter') && this.foes(u.pos, RIME.longWinter * TILE, u.team) >= 3) u.command({ type: 'cast', spell: 'longwinter', x: u.pos.x, z: u.pos.z });
        // (a Maw run dry first, larvae being the whole swarm, unless she has laid no tumour for a while)
        else if (tumour && (!maw || g.time - this.lastTumour > 45)) {
          u.command({ type: 'cast', spell: 'tumour', x: tumour.x, z: tumour.z });
          this.lastTumour = g.time;
        } else if (maw) u.command({ type: 'cast', spell: 'spawnlarvae', x: maw.cx, z: maw.cz });
        continue;
      }
      if (u.key !== 'caster') continue;
      const foe = g.findTarget(u, 8 * TILE, true, true);
      // out of the fight, short of what Open the Sky costs, and a pair of Rimelings to spare (they hatch two to a larva, so late on a pair is what there is): one
      // near it goes back into the swarm, so it walks into the next fight with its spells ready
      if (!foe && u.mana < cost('opensky') && u.mana <= u.maxMana - SWARM.consume && this.count('melee') >= 2) {
        const ling = p.units.find((x) => x.key === 'melee' && !x.dead && !x.hidden && x.distTo(u.pos.x, u.pos.z) < 12 * TILE);
        if (ling) u.command({ type: 'cast', spell: 'consume', target: ling });
        continue;
      }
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

  /** When Hild last laid a tumour. */
  private lastTumour = -1e9;

  /**
   * Where Hild should lay a tumour: the furthest open tile of her own rime toward the foe, a little to either side,
   * with no tumour already near: up to five tiles from her, else out at the rime's edge from the nearest Maw. (One spot
   * straight ahead of her was nearly always off her rime or built on, so she laid none.)
   */
  private tumourAt(h: Unit): Pt | null {
    const maw = this.maws().sort((a, b) => a.distTo(h.pos.x, h.pos.z) - b.distTo(h.pos.x, h.pos.z))[0];
    return this.rimeEdge(h.pos.x, h.pos.z, 5, 2) ?? (maw && maw.distTo(h.pos.x, h.pos.z) < 30 * TILE ? this.rimeEdge(maw.cx, maw.cz, 11, 4) : null);
  }

  private rimeEdge(ox: number, oz: number, far: number, near: number): Pt | null {
    const g = this.g,
      enemy = this.core.enemyBase();
    const dx = enemy.x - ox,
      dz = enemy.z - oz,
      d = dhypot(dx, dz) || 1;
    const ux = dx / d,
      uz = dz / d;
    for (let r = far; r >= near; r--)
      for (const a of TUMOUR_FAN) {
        const c = dcos(a),
          s = dsin(a);
        const x = ox + (ux * c - uz * s) * r * TILE,
          z = oz + (ux * s + uz * c) * r * TILE;
        if (this.p.buildings.some((b) => b.key === 'tumour' && !b.dead && b.distTo(x, z) < (RIME.reach.tumour ?? 5) * TILE)) continue;
        const tx = toTile(x),
          tz = toTile(z);
        if (g.canPlace(this.p.team, 'tumour', tx, tz) && this.openRound(tx, tz)) return { x, z };
      }
    return null;
  }

  /** Open ground on all eight sides, as a tumour buds (Swarm.budding): one against a wood or a wall narrows a way through. */
  private openRound(tx: number, tz: number) {
    const m = this.g.map;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && !m.landFree(tx + dx, tz + dz)) return false;
    return true;
  }

  private foes(at: Pt, r: number, team: number) {
    let n = 0;
    for (const e of this.g.spatial.near(at.x, at.z, r + 1)) if (e instanceof Unit && !e.dead && e.team !== team && e.team !== NEUTRAL && dhypot(e.pos.x - at.x, e.pos.z - at.z) < r) n++;
    return n;
  }
}
