import * as THREE from 'three';
import { rollDamage, SPELLS, type ProjectileKind, type SpellKey } from './defs';
import type { Game } from './Game';
import type { Entity } from '../entities/Entity';
import { Unit } from '../entities/Unit';
import { TILE } from '../world/GameMap';
import { rand } from './util';

type PKind = ProjectileKind | 'fireball' | 'hex';

interface Projectile {
  kind: PKind;
  mesh: THREE.Object3D | null;
  start: THREE.Vector3;
  end: THREE.Vector3;
  pos: THREE.Vector3;
  t: number;
  dur: number;
  arc: number;
  target: Entity | null;
  homing: boolean;
  attacker: Entity;
  team: number;
  damage: () => number;
  splash: number;
  onImpact?: (p: THREE.Vector3) => void;
}

interface Area {
  kind: 'ice' | 'plague';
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
  mesh: THREE.Mesh;
}

const tmp = new THREE.Vector3();
const prev = new THREE.Vector3();
const runeGeo = new THREE.RingGeometry(0.35, 0.55, 6).rotateX(-Math.PI / 2);

export class Combat {
  private list: Projectile[] = [];
  private areas: Area[] = [];
  private runes: Rune[] = [];
  private geos: Partial<Record<PKind, () => THREE.Object3D>>;

  constructor(private game: Game) {
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.8 });
    const white = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.8 });
    const stone = new THREE.MeshStandardMaterial({ color: 0x6a645c, roughness: 0.9, flatShading: true });
    const bone = new THREE.MeshStandardMaterial({ color: 0xe9dfc4, roughness: 0.6 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4, metalness: 0.8 });
    const shaft = new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4).rotateX(Math.PI / 2);
    const fletch = new THREE.BoxGeometry(0.12, 0.01, 0.18);
    this.geos = {
      arrow: () => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(shaft, wood));
        const f = new THREE.Mesh(fletch, white);
        f.position.z = -0.4;
        g.add(f);
        return g;
      },
      spear: () => {
        const g = new THREE.Group();
        const s = new THREE.Mesh(shaft, wood);
        s.scale.set(1.5, 1.5, 1.6);
        g.add(s);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 5).rotateX(Math.PI / 2), bone);
        tip.position.z = 0.8;
        g.add(tip);
        return g;
      },
      boulder: () => new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), stone),
      skull: () => new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), bone),
      cannon: () => new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), iron),
    };
  }

  /** Fire a weapon at a target entity. */
  launch(attacker: Entity, target: Entity, kind: ProjectileKind, from: THREE.Vector3, damage: () => number, splash: number) {
    const g = this.game;
    const vis = g.isVisible(attacker) || g.isVisible(target);
    if (kind === 'fire') {
      target.aimPoint(tmp);
      if (vis) {
        g.fx.breath(from, tmp);
        g.sound.play('fire', attacker.pos);
      }
      target.damage(damage(), attacker);
      return;
    }
    const end = target.aimPoint(new THREE.Vector3());
    const dist = from.distanceTo(end);
    const speed = kind === 'arrow' ? 26 : kind === 'spear' ? 20 : kind === 'bolt' ? 18 : kind === 'cannon' ? 30 : 13;
    const arc = kind === 'boulder' || kind === 'skull' ? dist * 0.35 + 2 : kind === 'arrow' || kind === 'spear' ? dist * 0.12 : kind === 'cannon' ? dist * 0.08 : 0;
    this.add({ kind, start: from.clone(), end, target, homing: kind !== 'boulder' && kind !== 'skull' && kind !== 'cannon', attacker, damage, splash, dur: Math.max(0.15, dist / speed), arc });
    if (vis) g.sound.play(kind === 'arrow' ? 'bow' : kind === 'spear' ? 'throw' : kind === 'bolt' ? 'zap' : kind === 'cannon' ? 'cannon' : 'catapult', attacker.pos);
    if (vis && kind === 'cannon') g.fx.explosion(from, 0.35);
  }

  /** Siege attack-ground. */
  launchGround(attacker: Entity, x: number, z: number, kind: ProjectileKind, from: THREE.Vector3, basic: number, splash: number) {
    const end = new THREE.Vector3(x, Math.max(this.game.map.heightAt(x, z), -0.1), z);
    const dist = from.distanceTo(end);
    this.add({ kind, start: from.clone(), end, target: null, homing: false, attacker, damage: () => 0, splash, dur: Math.max(0.3, dist / 13), arc: dist * 0.35 + 2, basic });
    this.game.sound.play('catapult', attacker.pos);
  }

  private add(o: Omit<Projectile, 'pos' | 't' | 'mesh' | 'team'> & { basic?: number }) {
    const make = this.geos[o.kind];
    const mesh = make ? make() : null;
    if (mesh) {
      mesh.traverse((c) => ((c as THREE.Mesh).castShadow = true));
      this.game.scene.add(mesh);
    }
    const p: Projectile = { ...o, pos: o.start.clone(), t: 0, mesh, team: o.attacker.team };
    if (o.basic !== undefined) {
      const basic = o.basic;
      p.onImpact = (pt) => this.splashDamage(pt, p.splash * TILE, p.team, (e) => rollDamage(basic, 0, this.game.armorOf(e)), p.attacker, null);
    }
    this.list.push(p);
  }

  cast(caster: Unit, spell: SpellKey, from: THREE.Vector3, target: Entity | null, x: number, z: number) {
    const g = this.game;
    const sp = SPELLS[spell];
    g.sound.play(spell === 'blizzard' ? 'ice' : spell === 'plague' ? 'buzz' : spell === 'polymorph' ? 'poly' : 'spell', caster.pos);
    switch (spell) {
      case 'fireball': {
        const end = new THREE.Vector3(x, g.map.heightAt(x, z) + 0.3, z);
        const p: Omit<Projectile, 'pos' | 't' | 'mesh' | 'team'> = { kind: 'fireball', start: from.clone(), end, target: null, homing: false, attacker: caster, damage: () => 0, splash: sp.radius!, dur: from.distanceTo(end) / 16, arc: 1.5 };
        this.add(p);
        const last = this.list[this.list.length - 1];
        last.onImpact = (pt) => {
          g.fx.explosion(pt, 1.4);
          g.sound.play('boom', pt);
          this.splashDamage(pt, sp.radius! * TILE, caster.team, () => 40, caster, null);
        };
        break;
      }
      case 'hexbolt': {
        if (!target) return;
        const end = target.aimPoint(new THREE.Vector3());
        this.add({ kind: 'hex', start: from.clone(), end, target, homing: true, attacker: caster, damage: () => 50, splash: 0, dur: from.distanceTo(end) / 15, arc: 0.5 });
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
        if (target instanceof Unit && !target.dead) {
          target.hp = Math.min(target.maxHp, target.hp + 40);
          target.aimPoint(tmp);
          g.fx.healSwirl(tmp);
          g.fx.floatText(tmp.clone().setY(tmp.y + 1.5), '+40', '#ffe58a');
        }
        break;
      case 'runes':
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const rx = x + (i ? Math.cos(a) * 1.8 : 0),
            rz = z + (i ? Math.sin(a) * 1.8 : 0);
          const mesh = new THREE.Mesh(runeGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.5, 0.3), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
          mesh.position.set(rx, Math.max(-0.05, g.map.heightAt(rx, rz)) + 0.08, rz);
          mesh.visible = caster.team === g.localTeam && !g.opts.spectate;
          g.scene.add(mesh);
          if (mesh.visible) g.fx.runeFlare(mesh.position);
          this.runes.push({ x: rx, z: rz, team: caster.team, source: caster, life: 120, mesh });
        }
        break;
      case 'bloodrage':
        if (target instanceof Unit) {
          target.bloodrageUntil = g.time + 30;
          target.aimPoint(tmp);
          g.fx.magicBurst(tmp, [6, 0.6, 0.3]);
        }
        break;
    }
  }

  private splashDamage(pt: THREE.Vector3, r: number, team: number, dmg: (e: Entity) => number, attacker: Entity, skip: Entity | null) {
    for (const e of this.game.spatial.query(pt.x, pt.z, r + 4)) {
      if (e === skip || e.dead || e.team === team) continue;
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
        p.target.aimPoint(tmp);
        p.end.lerp(tmp, Math.min(1, dt * 8));
      }
      prev.copy(p.pos);
      const t = Math.min(1, p.t);
      p.pos.lerpVectors(p.start, p.end, t);
      p.pos.y += Math.sin(t * Math.PI) * p.arc;
      const vis = g.fog.isVisible(p.pos.x, p.pos.z);
      if (p.mesh) {
        p.mesh.visible = vis;
        p.mesh.position.copy(p.pos);
        if (p.pos.distanceToSquared(prev) > 1e-6) p.mesh.lookAt(tmp.copy(p.pos).multiplyScalar(2).sub(prev));
        if (p.kind === 'boulder' || p.kind === 'skull') p.mesh.rotation.x += dt * 8;
      }
      if (vis) {
        if (p.kind === 'fireball' || p.kind === 'skull') g.fx.trail(p.pos, p.kind === 'fireball' ? 'fire' : 'skull');
        else if (p.kind === 'bolt') g.fx.trail(p.pos, 'bolt');
        else if (p.kind === 'hex') g.fx.trail(p.pos, 'hex');
      }
      if (p.t < 1) continue;
      this.list.splice(i, 1);
      if (p.mesh) g.scene.remove(p.mesh);
      this.impact(p, vis);
    }
    for (let i = this.runes.length - 1; i >= 0; i--) {
      const r = this.runes[i];
      r.life -= dt;
      r.mesh.rotation.y += dt;
      let boom = r.life <= 0 ? false : false;
      if (r.life > 0)
        for (const e of g.spatial.query(r.x, r.z, 3)) {
          if (e.team === r.team || e.team === 2 || e.dead || !(e instanceof Unit) || e.domain !== 'land' || e.hidden) continue;
          if (Math.hypot(e.pos.x - r.x, e.pos.z - r.z) < TILE * 0.8) boom = true;
        }
      if (boom) {
        tmp.set(r.x, g.map.heightAt(r.x, r.z) + 0.3, r.z);
        g.fx.explosion(tmp, 1.2);
        g.sound.play('boom', tmp);
        this.splashDamage(tmp, TILE * 1.5, r.team, () => 50, r.source, null);
      }
      if (boom || r.life <= 0) {
        g.scene.remove(r.mesh);
        this.runes.splice(i, 1);
      }
    }
    for (let i = this.areas.length - 1; i >= 0; i--) {
      const a = this.areas[i];
      a.t -= dt;
      if (g.fog.isVisible(a.x, a.z) || a.team === g.localTeam) {
        if (a.kind === 'ice' && Math.random() < dt * 30) g.fx.iceShard(a.x + rand(-a.r, a.r) * 0.8, a.z + rand(-a.r, a.r) * 0.8);
        if (a.kind === 'plague' && Math.random() < dt * 10) g.fx.plague(a.x, a.z, a.r);
      }
      if (a.t > 0) continue;
      a.t = a.interval;
      a.waves--;
      tmp.set(a.x, 0, a.z);
      this.splashDamage(tmp, a.r, a.team, () => a.dmg, a.source, null);
      if (a.waves <= 0) this.areas.splice(i, 1);
    }
  }

  private impact(p: Projectile, vis: boolean) {
    const g = this.game;
    if (p.onImpact) {
      p.onImpact(p.pos);
      if (vis && p.kind !== 'fireball') {
        g.fx.explosion(p.pos, p.kind === 'cannon' ? 0.8 : 1.0);
        g.sound.play('boom', p.pos);
      }
      return;
    }
    const t = p.target;
    if (t && !t.dead && (p.homing || t.distTo(p.pos.x, p.pos.z) < 1.6)) t.damage(p.damage(), p.attacker);
    if (p.splash > 0) this.splashDamage(p.pos, p.splash * TILE, p.team, (e) => Math.round(p.damage() * 0.5), p.attacker, t);
    if (!vis) return;
    if (p.kind === 'boulder' || p.kind === 'skull' || p.kind === 'cannon') {
      g.fx.explosion(p.pos, p.kind === 'cannon' ? 0.7 : 1.0);
      g.sound.play('boom', p.pos);
    } else if (p.kind === 'bolt') g.fx.magicBurst(p.pos, [1.5, 3, 7], 8);
    else if (p.kind === 'hex') g.fx.magicBurst(p.pos, [2, 6, 1], 12);
    else g.fx.hit(p.pos, t?.kind === 'building');
    if (p.kind === 'arrow' || p.kind === 'spear') g.sound.play('thunk', p.pos);
  }
}
