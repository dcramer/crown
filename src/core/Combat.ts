import { RUNES_LAID } from './Gnash';
import { count } from './usage';
import { Vec3 } from './vec';
import { rollDamage, SPELLS, UPHILL_MISS, COUNTER, type ProjectileKind, type SpellKey, NEUTRAL } from './defs';
import type { Game } from './Game';
import type { Entity } from '../entities/Entity';
import { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import { TILE } from '../world/GameMap';
import { awaken, CAST_SEEN, eatTree, entangle, growThicket } from './Wild';
import { callStorm, siphon, sluice, undertow, ward } from './Well';
import { BREACH, breachTarget, startHymn } from './Lionguard';
import { bloodDrum, kesksLoan } from './Tuskborn';
import { burning } from './fire';
import { rand } from './util';
import { srand } from './rng';
import { datan2, dcos, dhypot, dsin } from './dmath';
import { stuffOf } from './stature';

type PKind = ProjectileKind | 'fireball';

/** A shot in flight. Drawn by src/fx/Shots.ts (one instanced batch), never a mesh of its own. */
export interface Projectile {
  kind: PKind;
  start: Vec3;
  end: Vec3;
  pos: Vec3;
  t: number;
  dur: number;
  arc: number;
  target: Entity | null;
  homing: boolean;
  attacker: Entity;
  team: number;
  /** What it does to whoever it lands on (splash asks again for each foe caught). */
  damage: (e: Entity) => number;
  splash: number;
  onImpact?: (p: Vec3) => void;
  /** Its heading on screen, for the shots drawn pointing along their path (view only: nothing reads it back). */
  rot: number;
}

interface Area {
  /** `charge`: the Lion Knight's powder against one building, bursting once its fuse burns down. */
  kind: 'ice' | 'plague' | 'growth' | 'charge';
  target?: Entity;
  x: number;
  z: number;
  r: number;
  waves: number;
  interval: number;
  t: number;
  dmg: number;
  team: number;
  source: Entity;
}

interface Rune {
  x: number;
  z: number;
  team: number;
  source: Entity;
  life: number;
}

const tmp = new Vec3();
const prev = new Vec3();
/** Where a gout lands (a blow may move `tmp` before the splash reads it). */
const gout = new Vec3();

export class Combat {
  private list: Projectile[] = [];
  private areas: Area[] = [];
  /** Tuskborn runes lying in wait (drawn by render/Props.ts). */
  readonly runes: Rune[] = [];

  constructor(private game: Game) {}

  /** The shots in flight, for the view to draw (src/fx/Shots.ts). */
  get flying(): readonly Projectile[] {
    return this.list;
  }

  /**
   * A weapon's blow: the classic armour roll, scaled by the counter web (docs/COUNTERS.md). Every
   * unit's and tower's weapon comes through here; spells and a sapper's blast don't.
   */
  roll(a: Unit | Building, t: Entity, basic: number, piercing: number, pen = 0) {
    const kind = a instanceof Unit ? a.def.damageKind : (a.def.weapon?.kind ?? 'pierce');
    const cls = t instanceof Unit ? t.def.armourClass : 'fortified';
    return rollDamage(basic, piercing, Math.max(0, this.game.armorOf(t) - pen), COUNTER[kind][cls]);
  }

  /** Fire a weapon at a target entity. */
  launch(attacker: Entity, target: Entity, kind: ProjectileKind, from: Vec3, damage: (e: Entity) => number, splash: number) {
    const g = this.game;
    const vis = g.isVisible(attacker) || g.isVisible(target);
    if (kind === 'fire') {
      target.aimPoint(tmp);
      if (vis) {
        g.fx.breath(from, tmp);
        g.sound.play('fire', attacker.pos);
      }
      gout.copy(tmp);
      burning(() => {
        target.damage(damage(target), attacker);
        // a gout poured on the ground spreads over the knot round its target (the Flame Tankard, the Torcher's bombs);
        // only weapons with a splash do it, and it never reaches a flier
        if (splash > 0 && attacker instanceof Unit) this.splashDamage(gout, splash * TILE, attacker.team, (e) => Math.round(damage(e) * 0.5), attacker, target);
      });
      return;
    }
    const end = target.aimPoint(new Vec3(), srand);
    // shooting up onto higher ground, a share of shots fall short and wide
    const miss = g.uphill(attacker, target) && srand() < UPHILL_MISS;
    if (miss) {
      const a = srand() * Math.PI * 2;
      end.x += dsin(a) * TILE * 0.8;
      end.z += dcos(a) * TILE * 0.8;
    }
    // flight time from where the shooter stands, never from its model (muzzle, height): rules don't read art
    const dist = dhypot(end.x - attacker.pos.x, end.z - attacker.pos.z);
    const speed = kind === 'arrow' ? 26 : kind === 'spear' ? 20 : kind === 'bolt' ? 18 : kind === 'cannon' ? 30 : 13;
    const arc = kind === 'boulder' || kind === 'skull' ? dist * 0.35 + 2 : kind === 'arrow' || kind === 'spear' ? dist * 0.12 : kind === 'cannon' ? dist * 0.08 : 0;
    this.add({ kind, start: from.clone(), end, target: miss ? null : target, homing: !miss && kind !== 'boulder' && kind !== 'skull' && kind !== 'cannon', attacker, damage, splash, dur: Math.max(0.15, dist / speed), arc });
    if (vis) g.sound.play(kind === 'arrow' ? 'bow' : kind === 'spear' ? 'throw' : kind === 'bolt' ? 'zap' : kind === 'cannon' ? 'cannon' : 'catapult', attacker.pos);
    if (vis && kind === 'cannon') g.fx.explosion(from, 0.35);
  }

  /** Siege attack-ground. */
  launchGround(attacker: Unit, x: number, z: number, kind: ProjectileKind, from: Vec3, basic: number, splash: number) {
    const end = new Vec3(x, Math.max(this.game.map.heightAt(x, z), -0.1), z);
    const dist = dhypot(x - attacker.pos.x, z - attacker.pos.z);
    this.add({ kind, start: from.clone(), end, target: null, homing: false, attacker, damage: () => 0, splash, dur: Math.max(0.3, dist / 13), arc: dist * 0.35 + 2, basic });
    this.game.sound.play('catapult', attacker.pos);
  }

  private add(o: Omit<Projectile, 'pos' | 't' | 'team' | 'rot'> & { basic?: number }) {
    const p: Projectile = { ...o, pos: o.start.clone(), t: 0, team: o.attacker.team, rot: 0 };
    if (o.basic !== undefined) {
      const basic = o.basic;
      p.onImpact = (pt) => this.splashDamage(pt, p.splash * TILE, p.team, (e) => this.roll(p.attacker as Unit, e, basic, 0), p.attacker, null);
    }
    this.list.push(p);
  }

  cast(caster: Unit, spell: SpellKey, from: Vec3, target: Entity | null, x: number, z: number) {
    const g = this.game;
    const sp = SPELLS[spell];
    // a spell with nothing to work on gives its aether back (and feeds no one)
    let failed = false;
    g.sound.play(spell === 'blizzard' ? 'ice' : spell === 'plague' ? 'buzz' : spell === 'polymorph' ? 'poly' : 'spell', caster.pos);
    switch (spell) {
      case 'fireball': {
        const end = new Vec3(x, g.map.heightAt(x, z) + 0.3, z);
        const p: Omit<Projectile, 'pos' | 't' | 'team' | 'rot'> = { kind: 'fireball', start: from.clone(), end, target: null, homing: false, attacker: caster, damage: () => 0, splash: sp.radius!, dur: dhypot(end.x - caster.pos.x, end.z - caster.pos.z) / 16, arc: 1.5 };
        this.add(p);
        const last = this.list[this.list.length - 1];
        last.onImpact = (pt) => {
          g.fx.explosion(pt, 1.4, caster.faction);
          g.sound.play('boom', pt);
          burning(() => this.splashDamage(pt, sp.radius! * TILE, caster.team, () => 40, caster, null));
        };
        break;
      }
      case 'blizzard':
      case 'plague':
        this.areas.push({ kind: spell === 'blizzard' ? 'ice' : 'plague', x, z, r: sp.radius! * TILE, waves: spell === 'blizzard' ? 7 : 9, interval: spell === 'blizzard' ? 0.45 : 0.55, t: 0, dmg: spell === 'blizzard' ? 11 : 8, team: caster.team, source: caster });
        break;
      case 'polymorph':
        if (target instanceof Unit) g.polymorph(target);
        break;
      case 'heal':
        // holy light washes over the target and the wounded around it: big armies need more than one mend
        if (target instanceof Unit && !target.dead) {
          const near = g.spatial
            .query(target.pos.x, target.pos.z, 2 * TILE)
            .filter((e): e is Unit => e instanceof Unit && e !== target && !e.dead && g.allied(e.team, caster.team) && e.domain === 'land' && e.hp < e.maxHp)
            .slice(0, 4);
          for (const u of [target, ...near]) {
            const amt = u === target ? 40 : 25;
            u.hp = Math.min(u.maxHp, u.hp + amt);
            u.aimPoint(tmp);
            g.fx.healSwirl(tmp);
            if (u === target) g.fx.floatText(tmp.clone().setY(tmp.y + 1.5), '+40', '#ffe58a');
          }
        }
        break;
      case 'runes':
        // two runes, lighter ones: in the dense armies of the big map five turned every cast into a
        // massacre, and three at 30 still decided Tuskborn matchups (fixed seeds, horn–wild: 16–8 with
        // them, 11–11 without)
        for (let i = 0; i < 2; i++) {
          const a = (i / 2) * Math.PI * 2;
          const rx = x + (i ? dcos(a) * 1.8 : 0),
            rz = z + (i ? dsin(a) * 1.8 : 0);
          // (drawn by render/Props.ts, for its own side only)
          if (caster.team === g.localTeam && !g.opts.spectate) g.fx.runeFlare(tmp.set(rx, Math.max(-0.05, g.map.heightAt(rx, rz)) + 0.08, rz));
          this.runes.push({ x: rx, z: rz, team: caster.team, source: caster, life: 120 });
        }
        count(g, caster.team, RUNES_LAID);
        break;
      case 'entangle':
        entangle(g, caster, x, z, sp.radius! * TILE);
        break;
      case 'thicket':
        if (!growThicket(g, caster, x, z, sp.radius! + 0.4)) {
          failed = true;
          g.notify(caster.team as 0 | 1, 'No open ground there for a thicket', 'warn');
        }
        break;
      case 'wildgrowth':
        this.areas.push({ kind: 'growth', x, z, r: sp.radius! * TILE, waves: 6, interval: 1, t: 0, dmg: 9, team: caster.team, source: caster });
        break;
      case 'awaken':
        if (!awaken(g, caster, x, z, sp.radius!)) {
          failed = true;
          g.notify(caster.team as 0 | 1, 'No trees near enough to wake', 'warn');
        }
        break;
      case 'ward':
        ward(g, caster, x, z, sp.radius! * TILE);
        break;
      case 'siphon':
        siphon(g, caster, x, z, sp.radius! * TILE);
        break;
      case 'undertow':
        undertow(g, caster, x, z, sp.radius! * TILE);
        break;
      case 'callstorm':
        callStorm(g, caster);
        break;
      case 'sluice':
        if (!sluice(g, caster, x, z)) failed = true;
        break;
      case 'stealwarmth':
        if (target instanceof Unit) g.rime.stealWarmth(caster, target);
        break;
      case 'whiteout':
        g.rime.whiteout(x, z, sp.radius! * TILE);
        break;
      case 'opensky':
        g.rime.openSky(caster, x, z, sp.radius! * TILE);
        break;
      case 'longwinter':
        g.rime.longWinter(caster, sp.radius! * TILE);
        break;
      case 'spawnlarvae':
        if (!g.swarm.spawnLarvae(caster, x, z, sp.radius! * TILE)) failed = true;
        break;
      case 'tumour':
        if (!g.swarm.layTumour(caster, x, z)) failed = true;
        break;
      case 'consume':
        g.swarm.devour(caster, target);
        break;
      case 'breach': {
        const b = breachTarget(g, caster, x, z, sp.radius! * TILE);
        if (!b) {
          failed = true;
          g.notify(caster.team as 0 | 1, 'No enemy building there to breach', 'warn');
          break;
        }
        this.areas.push({ kind: 'charge', target: b, x: caster.pos.x, z: caster.pos.z, r: 0, waves: 1, interval: BREACH.fuse, t: BREACH.fuse, dmg: BREACH.damage, team: caster.team, source: caster });
        break;
      }
      case 'starfell':
        if (!g.elms.starfell(caster)) failed = true;
        break;
      case 'detonate':
        g.elms.detonate(caster, sp.radius! * TILE);
        break;
      case 'eattree':
        if (!eatTree(caster, x, z, sp.radius! * TILE)) {
          failed = true;
          g.notify(caster.team as 0 | 1, 'No tree there to eat', 'warn');
        }
        break;
      case 'convert':
        if (target instanceof Unit) startHymn(caster, target);
        break;
      case 'blooddrum':
        bloodDrum(caster, sp.radius! * TILE);
        break;
      case 'kesksloan':
        if (!kesksLoan(caster, x, z, sp.radius! * TILE)) {
          failed = true;
          g.notify(caster.team as 0 | 1, 'No fresh dead there to borrow', 'warn');
        }
        break;
      case 'appraise':
      case 'paywounded':
      case 'writ':
      case 'doublepay':
      case 'charge':
      case 'watch':
      case 'last':
        if (!g.companies.cast(caster, spell, target, x, z)) failed = true;
        break;
      case 'bloodrage':
        if (target instanceof Unit) {
          target.bloodrageUntil = g.time + 30;
          target.aimPoint(tmp);
          g.fx.magicBurst(tmp, [6, 0.6, 0.3]);
        }
        break;
    }
    if (failed) {
      caster.mana += g.manaCost(sp.mana);
      return;
    }
    // its people's cast, impact and ring (fx/spellFx.ts); a Rune Trap shows only to the side that laid it
    if ((g.isVisible(caster) || g.fog.isVisible(x, z)) && (spell !== 'runes' || (caster.team === g.localTeam && !g.opts.spectate)))
      g.fx.spellCast(spell, caster.aimPoint(new Vec3()), target ? target.aimPoint(tmp) : tmp.set(x, g.map.heightAt(x, z) + 1, z));
    // the Rimebound feed on every spell anyone casts
    g.rime.onCast(sp);
    // a Night Elm who casts gives itself away, as a blow does: no Shademeld or woods cover for a moment
    if (caster.faction === 'wild') caster.revealUntil = g.time + CAST_SEEN;
  }

  private splashDamage(pt: Vec3, r: number, team: number, dmg: (e: Entity) => number, attacker: Entity, skip: Entity | null) {
    for (const e of this.game.spatial.query(pt.x, pt.z, r + 4)) {
      if (e === skip || e.dead || this.game.allied(e.team, team)) continue;
      if (e instanceof Unit && e.domain === 'air') continue;
      if (e.distTo(pt.x, pt.z) <= r) e.damage(dmg(e), attacker);
    }
  }

  update(dt: number) {
    const g = this.game;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.t += dt / p.dur;
      if (p.homing && p.target && !p.target.dead) {
        p.target.aimPoint(tmp, srand);
        p.end.lerp(tmp, Math.min(1, dt * 8));
      }
      prev.copy(p.pos);
      const t = Math.min(1, p.t);
      p.pos.lerpVectors(p.start, p.end, t);
      p.pos.y += dsin(t * Math.PI) * p.arc;
      // which way it points along its on-screen path (screen up = height − depth), for Shots.ts to draw
      if (p.pos.distanceToSquared(prev) > 1e-6) p.rot = datan2(p.pos.y - prev.y - (p.pos.z - prev.z), p.pos.x - prev.x);
      const vis = !g.opts.headless && g.fog.isVisible(p.pos.x, p.pos.z);
      if (vis) {
        if (p.kind === 'fireball' || p.kind === 'skull') g.fx.trail(p.pos, p.kind === 'fireball' ? 'fire' : 'skull', p.attacker.faction);
        else if (p.kind === 'cannon' || p.kind === 'boulder') g.fx.shotTrail(p.pos);
        // (an arrow's or a spear's stroke is drawn with it: fx/Shots.ts)
        else if (p.kind === 'bolt') g.fx.trail(p.pos, p.kind, p.attacker.faction);
      }
      if (p.t < 1) continue;
      // it lands exactly where the sim aimed it: the start (a model's muzzle, built with Math.sin) only draws the arc
      p.pos.copy(p.end);
      this.list.splice(i, 1);
      this.impact(p, vis);
    }
    for (let i = this.runes.length - 1; i >= 0; i--) {
      const r = this.runes[i];
      r.life -= dt;
      let boom = false;
      if (r.life > 0)
        for (const e of g.spatial.query(r.x, r.z, 3)) {
          if (g.allied(e.team, r.team) || e.team === NEUTRAL || e.dead || !(e instanceof Unit) || e.domain !== 'land' || e.hidden) continue;
          if (dhypot(e.pos.x - r.x, e.pos.z - r.z) < TILE * 0.8) boom = true;
        }
      if (boom) {
        tmp.set(r.x, g.map.heightAt(r.x, r.z) + 0.3, r.z);
        g.fx.explosion(tmp, 1.2);
        g.sound.play('boom', tmp);
        this.splashDamage(tmp, TILE * 1.2, r.team, () => 22, r.source, null);
      }
      if (boom || r.life <= 0) {
        this.runes.splice(i, 1);
      }
    }
    for (let i = this.areas.length - 1; i >= 0; i--) {
      const a = this.areas[i];
      a.t -= dt;
      if (g.fog.isVisible(a.x, a.z) || a.team === g.localTeam) {
        if (a.kind === 'ice' && Math.random() < dt * 30) g.fx.iceShard(a.x + rand(-a.r, a.r) * 0.8, a.z + rand(-a.r, a.r) * 0.8);
        if (a.kind === 'plague' && Math.random() < dt * 10) g.fx.plague(a.x, a.z, a.r);
        if (a.kind === 'growth' && Math.random() < dt * 12) g.fx.magicMote(tmp.set(a.x + rand(-a.r, a.r) * 0.7, 0.3, a.z + rand(-a.r, a.r) * 0.7), 'wild');
        if (a.kind === 'charge' && Math.random() < dt * 10) g.fx.sparks(tmp.set(a.x, 0.4, a.z), 1);
      }
      if (a.t > 0) continue;
      a.t = a.interval;
      a.waves--;
      tmp.set(a.x, 0, a.z);
      if (a.kind === 'charge') {
        const b = a.target!;
        if (!b.dead) {
          b.damage(a.dmg, a.source);
          tmp.set(a.x, 0.6, a.z);
          if (g.isVisible(b)) {
            g.fx.explosion(tmp, 1.6, 'crown');
            g.sound.play('boom', tmp);
          }
        }
      } else if (a.kind === 'growth') {
        // wild growth mends allies instead of hurting foes
        for (const e of g.spatial.query(a.x, a.z, a.r + 2)) {
          if (!(e instanceof Unit) || e.dead || e.hidden || !g.allied(e.team, a.team) || e.domain !== 'land' || e.hp >= e.maxHp) continue;
          if (dhypot(e.pos.x - a.x, e.pos.z - a.z) <= a.r) e.hp = Math.min(e.maxHp, e.hp + a.dmg);
        }
      } else this.splashDamage(tmp, a.r, a.team, () => a.dmg, a.source, null);
      if (a.waves <= 0) this.areas.splice(i, 1);
    }
  }

  private impact(p: Projectile, vis: boolean) {
    const g = this.game;
    if (p.onImpact) {
      p.onImpact(p.pos);
      if (vis && p.kind !== 'fireball') {
        g.fx.shellHit(p.pos, p.kind, p.attacker.faction);
        g.sound.play('boom', p.pos);
      }
      return;
    }
    const t = p.target;
    const struck = t && !t.dead && (p.homing || t.distTo(p.pos.x, p.pos.z) < 1.6) ? t : null;
    if (struck) struck.damage(p.damage(struck), p.attacker);
    if (p.splash > 0) this.splashDamage(p.pos, p.splash * TILE, p.team, (e) => Math.round(p.damage(e) * 0.5), p.attacker, t);
    if (!vis) return;
    if (p.kind === 'boulder' || p.kind === 'skull' || p.kind === 'cannon') {
      g.fx.shellHit(p.pos, p.kind, p.attacker.faction);
      g.sound.play('boom', p.pos);
    } else if (p.kind === 'bolt') g.fx.boltHit(p.pos, p.attacker.faction);
    else if (p.kind === 'arrow' || p.kind === 'spear') g.fx.arrowHit(p.pos, struck ? stuffOf(struck) : null);
    else g.fx.hit(p.pos, t?.kind === 'building', p.attacker.faction, t ? stuffOf(t) : undefined);
    if (p.kind === 'arrow' || p.kind === 'spear') g.sound.play('thunk', p.pos);
  }
}
