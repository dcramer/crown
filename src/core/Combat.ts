import * as THREE from 'three';
import type { WeaponDef } from './defs';
import type { Game } from './Game';
import type { Entity } from '../entities/Entity';
import { rand } from './util';

interface Projectile {
  kind: 'shell' | 'rocket';
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  target: Entity;
  aim: THREE.Vector3;
  weapon: WeaponDef;
  attacker: Entity;
  life: number;
  delay: number;
  trail: number;
  mesh: THREE.Mesh;
}

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

export class Combat {
  private projectiles: Projectile[] = [];
  private rocketGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.6, 6).rotateX(Math.PI / 2);
  private shellGeo = new THREE.SphereGeometry(0.1, 6, 4);
  private rocketMat = new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.6, roughness: 0.4 });
  private shellMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 5, 2) });

  constructor(private game: Game) {}

  fire(attacker: Entity, w: WeaponDef, muzzle: THREE.Vector3, target: Entity, delay: number) {
    const g = this.game;
    const visible = g.isVisibleToPlayer(attacker) || g.isVisibleToPlayer(target);
    const dir = tmp.copy(target.pos).sub(muzzle).setY(0).normalize();

    if (w.projectile === 'bullet') {
      if (visible) {
        g.fx.muzzleFlash(muzzle, dir, w.sound === 'rifle' ? 0.5 : 0.65, [5, 3.4, 1.4]);
        target.aimPoint(tmp2);
        tmp2.x += rand(-0.4, 0.4);
        tmp2.z += rand(-0.4, 0.4);
        g.fx.tracer(muzzle, tmp2);
        if (Math.random() < 0.6) g.fx.impactSpark(tmp2, 2);
        g.sound.play(w.sound, attacker.pos);
      }
      this.applyDamage(target, w, attacker);
      return;
    }
    if (w.projectile === 'laser') {
      target.aimPoint(tmp2);
      if (visible) {
        g.fx.laser(muzzle, tmp2);
        g.fx.explosion(tmp2, 0.8, { scorch: true });
        g.sound.play('laser', attacker.pos);
      }
      this.applyDamage(target, w, attacker);
      this.splash(tmp2, w, attacker, target);
      return;
    }

    const aim = target.aimPoint(new THREE.Vector3());
    // lead moving targets slightly
    if (target.kind === 'unit') {
      const u = target as unknown as { speed: number; heading: number };
      const t = muzzle.distanceTo(aim) / w.speed;
      aim.x += Math.sin(u.heading) * u.speed * t * 0.8;
      aim.z += Math.cos(u.heading) * u.speed * t * 0.8;
    }
    const vel = aim.clone().sub(muzzle);
    const dist = vel.length();
    vel.normalize().multiplyScalar(w.speed);
    if (w.projectile === 'rocket') {
      vel.y += 6;
      vel.multiplyScalar(0.6);
    }
    const mesh = new THREE.Mesh(w.projectile === 'rocket' ? this.rocketGeo : this.shellGeo, w.projectile === 'rocket' ? this.rocketMat : this.shellMat);
    mesh.position.copy(muzzle);
    mesh.visible = false;
    g.scene.add(mesh);
    this.projectiles.push({
      kind: w.projectile,
      pos: muzzle.clone(),
      vel,
      target,
      aim,
      weapon: w,
      attacker,
      life: (dist / w.speed) * (w.projectile === 'rocket' ? 3 : 1.2) + 0.5,
      delay,
      trail: 0,
      mesh,
    });
    if (delay <= 0) this.launchFx(this.projectiles[this.projectiles.length - 1], visible);
  }

  private launchFx(p: Projectile, visible: boolean) {
    const g = this.game;
    if (!visible) return;
    tmp.copy(p.vel).normalize();
    g.fx.muzzleFlash(p.pos, tmp, p.kind === 'shell' ? (p.weapon.damage > 60 ? 1.9 : 1.5) : 0.8);
    g.sound.play(p.weapon.sound, p.attacker.pos);
  }

  applyDamage(target: Entity, w: WeaponDef, attacker: Entity | null, scale = 1) {
    if (target.dead) return;
    const dmg = w.damage * w.mult[target.armor] * scale * rand(0.9, 1.1);
    target.damage(dmg, attacker);
  }

  private splash(at: THREE.Vector3, w: WeaponDef, attacker: Entity, primary: Entity | null) {
    if (w.splash <= 0) return;
    for (const e of this.game.spatial.query(at.x, at.z, w.splash + 4)) {
      if (e === primary || e.dead || e.team === attacker.team) continue;
      const d = e.distTo(at.x, at.z);
      if (d < w.splash) this.applyDamage(e, w, attacker, 0.5 * (1 - d / w.splash));
    }
  }

  update(dt: number) {
    const g = this.game;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.delay > 0) {
        p.delay -= dt;
        if (p.delay <= 0) this.launchFx(p, g.isVisibleToPlayer(p.attacker) || g.isVisibleToPlayer(p.target));
        continue;
      }
      p.life -= dt;
      if (!p.target.dead) p.target.aimPoint(tmp2);
      else tmp2.copy(p.aim);
      if (p.kind === 'rocket') {
        // homing
        const desired = tmp.copy(p.target.dead ? p.aim : tmp2).sub(p.pos).normalize().multiplyScalar(p.weapon.speed);
        p.vel.lerp(desired, Math.min(1, dt * 4));
        p.vel.y -= 2 * dt;
      }
      const step = p.vel.length() * dt;
      p.pos.addScaledVector(p.vel, dt);
      const visible = g.fog.isVisible(p.pos.x, p.pos.z);
      p.mesh.visible = visible;
      p.mesh.position.copy(p.pos);
      p.mesh.lookAt(tmp.copy(p.pos).add(p.vel));
      if (visible) {
        p.trail -= dt;
        if (p.kind === 'rocket') g.fx.rocketTrail(p.pos);
        else g.fx.shellTrail(p.pos);
      }
      // hit test
      const goal = p.kind === 'shell' ? p.aim : p.target.dead ? p.aim : tmp2;
      const distToGoal = p.pos.distanceTo(goal);
      const ground = g.terrain.heightAt(p.pos.x, p.pos.z);
      if (distToGoal <= step + 0.3 || p.life <= 0 || p.pos.y < ground) {
        this.impact(p, visible);
        g.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private impact(p: Projectile, visible: boolean) {
    const g = this.game;
    const t = p.target;
    if (!t.dead && t.distTo(p.pos.x, p.pos.z) < 1.4 && Math.abs(p.pos.y - (t.pos.y + t.model.height * 0.4)) < t.model.height + 1) {
      this.applyDamage(t, p.weapon, p.attacker);
    }
    this.splash(p.pos, p.weapon, p.attacker, t);
    if (visible) {
      const big = p.weapon.damage > 60;
      g.fx.explosion(p.pos, p.kind === 'rocket' ? 0.75 : big ? 1.05 : 0.8, { scorch: true });
      g.sound.play('impact', p.pos);
    }
  }
}
