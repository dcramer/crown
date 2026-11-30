import * as THREE from 'three';
import { ParticleSystem } from './Particles';
import { makeGlowSprite, makeRingTexture, makeScorchTexture, makeSmokeSprite } from '../render/textures';
import { patchFog } from '../world/FogOfWar';
import type { Terrain } from '../world/Terrain';
import { rand } from '../core/util';

interface Beam {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  max: number;
  width: number;
}
interface Flash {
  light: THREE.PointLight;
  life: number;
  max: number;
  peak: number;
}
interface Debris {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
  burning: boolean;
}
interface Decal {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  max: number;
}
interface Ping {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();

export class Effects {
  readonly glow: ParticleSystem;
  readonly smoke: ParticleSystem;
  private beams: Beam[] = [];
  private flashes: Flash[] = [];
  private debris: Debris[] = [];
  private decals: Decal[] = [];
  private pings: Ping[] = [];
  private beamIdx = 0;
  private flashIdx = 0;
  private debrisIdx = 0;
  private decalIdx = 0;
  private pingIdx = 0;
  onShake: (pos: THREE.Vector3, amount: number) => void = () => {};

  constructor(
    private scene: THREE.Scene,
    private terrain: Terrain,
  ) {
    this.glow = new ParticleSystem(6000, makeGlowSprite(), true);
    this.smoke = new ParticleSystem(5000, makeSmokeSprite(), false);
    scene.add(this.smoke.mesh, this.glow.mesh);

    const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 12;
      scene.add(mesh);
      this.beams.push({ mesh, mat, life: 0, max: 1, width: 0.05 });
    }
    for (let i = 0; i < 6; i++) {
      const light = new THREE.PointLight(0xffaa55, 0, 28, 1.6);
      scene.add(light);
      this.flashes.push({ light, life: 0, max: 1, peak: 0 });
    }
    const debrisMat = patchFog(new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.7, metalness: 0.6 }), undefined, 'plain');
    const debrisGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 60; i++) {
      const mesh = new THREE.Mesh(debrisGeo, debrisMat);
      mesh.castShadow = true;
      mesh.visible = false;
      scene.add(mesh);
      this.debris.push({ mesh, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0, burning: false });
    }
    const scorchTex = makeScorchTexture();
    const decalGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 70; i++) {
      const mat = patchFog(
        new THREE.MeshBasicMaterial({
          map: scorchTex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
          color: 0xffffff,
        }),
        undefined,
        'decal',
      );
      const mesh = new THREE.Mesh(decalGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 1;
      scene.add(mesh);
      this.decals.push({ mesh, mat, life: 0, max: 1 });
    }
    const ringTex = makeRingTexture();
    const pingGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(pingGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 13;
      scene.add(mesh);
      this.pings.push({ mesh, mat, life: 0 });
    }
  }

  private flash(pos: THREE.Vector3, color: number, peak: number, dur: number) {
    const f = this.flashes[this.flashIdx++ % this.flashes.length];
    f.light.color.set(color);
    f.light.position.copy(pos).add(tmpV.set(0, 1.5, 0));
    f.life = dur;
    f.max = dur;
    f.peak = peak;
  }

  beam(from: THREE.Vector3, to: THREE.Vector3, color: THREE.Color, width: number, life: number) {
    const b = this.beams[this.beamIdx++ % this.beams.length];
    const dir = tmpV.subVectors(to, from);
    const len = dir.length();
    if (len < 0.01) return;
    b.mesh.position.copy(from);
    b.mesh.quaternion.setFromUnitVectors(UP, dir.multiplyScalar(1 / len));
    b.mesh.scale.set(width, len, width);
    b.mat.color.copy(color);
    b.mat.opacity = 1;
    b.mesh.visible = true;
    b.life = life;
    b.max = life;
    b.width = width;
  }

  muzzleFlash(pos: THREE.Vector3, dir: THREE.Vector3, scale: number, color = [4, 2.6, 1.2]) {
    const [r, g, b] = color;
    for (let i = 0; i < 4; i++) {
      const s = rand(0.3, 1.0);
      this.glow.spawn({
        x: pos.x + dir.x * s * scale * 0.6,
        y: pos.y + dir.y * s * scale * 0.6,
        z: pos.z + dir.z * s * scale * 0.6,
        vx: dir.x * 3,
        vy: dir.y * 3,
        vz: dir.z * 3,
        life: 0.07,
        size: scale * (1.1 - s * 0.5),
        r,
        g,
        b,
      });
    }
    if (scale > 0.8) {
      for (let i = 0; i < 3; i++)
        this.smoke.spawn({
          x: pos.x,
          y: pos.y,
          z: pos.z,
          vx: dir.x * rand(2, 5) + rand(-0.5, 0.5),
          vy: rand(0.4, 1.2),
          vz: dir.z * rand(2, 5) + rand(-0.5, 0.5),
          life: rand(0.8, 1.4),
          size: scale * 0.8,
          sizeEnd: scale * 2.4,
          r: 0.45,
          g: 0.43,
          b: 0.4,
          a: 0.4,
          drag: 2.5,
        });
      this.flash(pos, 0xffb060, 18 * scale, 0.08);
    }
  }

  tracer(from: THREE.Vector3, to: THREE.Vector3) {
    this.beam(from, to, new THREE.Color(5, 3.2, 1.2), 0.03, 0.05);
  }

  laser(from: THREE.Vector3, to: THREE.Vector3) {
    this.beam(from, to, new THREE.Color(1.2, 6, 5), 0.28, 0.35);
    this.beam(from, to, new THREE.Color(5, 8, 8), 0.08, 0.35);
    this.flash(to, 0x66ffee, 60, 0.3);
    this.flash(from, 0x66ffee, 40, 0.3);
    for (let i = 0; i < 18; i++) {
      this.glow.spawn({
        x: to.x,
        y: to.y,
        z: to.z,
        vx: rand(-6, 6),
        vy: rand(1, 8),
        vz: rand(-6, 6),
        life: rand(0.3, 0.7),
        size: rand(0.2, 0.45),
        r: 1,
        g: 6,
        b: 5,
        gravity: 12,
        drag: 1,
      });
    }
  }

  impactSpark(pos: THREE.Vector3, n = 4) {
    for (let i = 0; i < n; i++)
      this.glow.spawn({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        vx: rand(-5, 5),
        vy: rand(2, 6),
        vz: rand(-5, 5),
        life: rand(0.15, 0.35),
        size: rand(0.12, 0.25),
        r: 5,
        g: 3,
        b: 1,
        gravity: 15,
      });
    this.smoke.spawn({ x: pos.x, y: pos.y, z: pos.z, vy: 0.6, life: 0.6, size: 0.4, sizeEnd: 1.1, r: 0.5, g: 0.46, b: 0.4, a: 0.35 });
  }

  explosion(pos: THREE.Vector3, scale: number, opts: { debris?: number; scorch?: boolean } = {}) {
    // core fireball
    const n = Math.round(8 + scale * 6);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(1, 4.5) * scale;
      this.glow.spawn({
        x: pos.x + rand(-0.4, 0.4) * scale,
        y: pos.y + rand(0, 0.6) * scale,
        z: pos.z + rand(-0.4, 0.4) * scale,
        vx: Math.cos(a) * sp,
        vy: rand(1, 4) * scale,
        vz: Math.sin(a) * sp,
        life: rand(0.35, 0.8),
        size: rand(1.2, 2.2) * scale,
        sizeEnd: rand(2.2, 3.4) * scale,
        r: 2.4,
        g: 0.95,
        b: 0.22,
        a: 0.7,
        r2: 1.2,
        g2: 0.25,
        b2: 0.05,
        drag: 3,
      });
    }
    // bright flash core
    this.glow.spawn({ x: pos.x, y: pos.y + 0.6 * scale, z: pos.z, life: 0.08, size: 3.2 * scale, r: 2.2, g: 1.4, b: 0.7 });
    // sparks
    for (let i = 0; i < 14 * scale; i++)
      this.glow.spawn({
        x: pos.x,
        y: pos.y + 0.3,
        z: pos.z,
        vx: rand(-12, 12) * scale,
        vy: rand(4, 14) * scale,
        vz: rand(-12, 12) * scale,
        life: rand(0.4, 1.1),
        size: rand(0.12, 0.3),
        r: 8,
        g: 4,
        b: 1.2,
        gravity: 22,
        drag: 0.8,
      });
    // smoke column
    for (let i = 0; i < 8 + scale * 6; i++)
      this.smoke.spawn({
        x: pos.x + rand(-0.8, 0.8) * scale,
        y: pos.y + rand(0.2, 1.2) * scale,
        z: pos.z + rand(-0.8, 0.8) * scale,
        vx: rand(-1.4, 1.4) * scale,
        vy: rand(1.2, 3.8) * scale,
        vz: rand(-1.4, 1.4) * scale,
        life: rand(1.6, 3.2),
        size: rand(1.2, 2) * scale,
        sizeEnd: rand(4, 6.5) * scale,
        r: 0.16,
        g: 0.15,
        b: 0.14,
        r2: 0.42,
        g2: 0.4,
        b2: 0.38,
        a: 0.75,
        drag: 1.4,
        rotV: rand(-0.6, 0.6),
      });
    // dust ring
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.smoke.spawn({
        x: pos.x,
        y: pos.y + 0.2,
        z: pos.z,
        vx: Math.cos(a) * 7 * scale,
        vy: 0.3,
        vz: Math.sin(a) * 7 * scale,
        life: rand(0.8, 1.3),
        size: 0.8 * scale,
        sizeEnd: 2.8 * scale,
        r: 0.55,
        g: 0.48,
        b: 0.38,
        a: 0.45,
        drag: 4,
      });
    }
    this.flash(pos, 0xff8a30, 40 * scale, 0.3 + scale * 0.1);
    if (opts.scorch !== false) this.scorch(pos, 2.2 * scale + 1);
    const nd = opts.debris ?? 0;
    for (let i = 0; i < nd; i++) this.spawnDebris(pos, scale);
    this.onShake(pos, 0.25 * scale);
  }

  private spawnDebris(pos: THREE.Vector3, scale: number) {
    const d = this.debris[this.debrisIdx++ % this.debris.length];
    d.mesh.visible = true;
    d.mesh.position.copy(pos).add(tmpV.set(rand(-0.5, 0.5), 0.8, rand(-0.5, 0.5)));
    const s = rand(0.15, 0.45) * Math.sqrt(scale);
    d.mesh.scale.set(s * rand(0.6, 1.6), s * rand(0.4, 1), s * rand(0.6, 1.6));
    d.vel.set(rand(-7, 7), rand(7, 15), rand(-7, 7));
    d.spin.set(rand(-10, 10), rand(-10, 10), rand(-10, 10));
    d.life = rand(2.5, 4);
    d.burning = Math.random() < 0.6;
  }

  scorch(pos: THREE.Vector3, size: number) {
    const d = this.decals[this.decalIdx++ % this.decals.length];
    const h = this.terrain.heightAt(pos.x, pos.z);
    if (h < -0.3) return;
    d.mesh.position.set(pos.x, h + 0.04, pos.z);
    this.terrain.normalAt(pos.x, pos.z, tmpV);
    tmpQ.setFromUnitVectors(UP, tmpV);
    d.mesh.quaternion.copy(tmpQ);
    d.mesh.rotateY(Math.random() * Math.PI * 2);
    d.mesh.scale.set(size, 1, size);
    d.mesh.visible = true;
    d.life = 40;
    d.max = 40;
    d.mat.opacity = 1;
  }

  ping(pos: THREE.Vector3, color: THREE.ColorRepresentation) {
    const p = this.pings[this.pingIdx++ % this.pings.length];
    p.mesh.position.set(pos.x, this.terrain.heightAt(pos.x, pos.z) + 0.15, pos.z);
    p.mat.color.set(color).multiplyScalar(2.5);
    p.life = 0.6;
    p.mesh.visible = true;
  }

  rocketTrail(pos: THREE.Vector3) {
    this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, life: 0.12, size: 0.55, r: 6, g: 3, b: 1 });
    this.smoke.spawn({
      x: pos.x + rand(-0.05, 0.05),
      y: pos.y,
      z: pos.z + rand(-0.05, 0.05),
      vy: 0.4,
      life: rand(0.7, 1.2),
      size: 0.35,
      sizeEnd: 1.3,
      r: 0.75,
      g: 0.73,
      b: 0.7,
      a: 0.5,
      drag: 1,
    });
  }

  shellTrail(pos: THREE.Vector3) {
    this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, life: 0.08, size: 0.42, r: 7, g: 4.5, b: 2 });
  }

  dust(pos: THREE.Vector3, amount = 1) {
    this.smoke.spawn({
      x: pos.x + rand(-0.4, 0.4),
      y: pos.y + 0.2,
      z: pos.z + rand(-0.4, 0.4),
      vx: rand(-0.4, 0.4),
      vy: rand(0.3, 0.9),
      vz: rand(-0.4, 0.4),
      life: rand(0.7, 1.3),
      size: 0.5 * amount,
      sizeEnd: 1.8 * amount,
      r: 0.6,
      g: 0.52,
      b: 0.4,
      a: 0.28,
      drag: 1.5,
    });
  }

  steam(pos: THREE.Vector3) {
    this.smoke.spawn({
      x: pos.x + rand(-0.3, 0.3),
      y: pos.y,
      z: pos.z + rand(-0.3, 0.3),
      vx: rand(0.2, 0.8),
      vy: rand(1.5, 2.5),
      vz: rand(-0.3, 0.3),
      life: rand(2, 3.2),
      size: 0.9,
      sizeEnd: 3.2,
      r: 0.92,
      g: 0.92,
      b: 0.92,
      a: 0.35,
      drag: 0.5,
      rotV: rand(-0.5, 0.5),
    });
  }

  chimney(pos: THREE.Vector3) {
    this.smoke.spawn({
      x: pos.x,
      y: pos.y,
      z: pos.z,
      vx: rand(0.3, 0.8),
      vy: rand(1.2, 2),
      vz: rand(-0.2, 0.2),
      life: rand(2.5, 3.5),
      size: 0.5,
      sizeEnd: 2.6,
      r: 0.3,
      g: 0.3,
      b: 0.3,
      a: 0.4,
      drag: 0.4,
    });
  }

  burn(pos: THREE.Vector3, intensity: number) {
    this.glow.spawn({
      x: pos.x + rand(-0.3, 0.3),
      y: pos.y,
      z: pos.z + rand(-0.3, 0.3),
      vx: rand(-0.3, 0.3),
      vy: rand(1.5, 3),
      vz: rand(-0.3, 0.3),
      life: rand(0.3, 0.6),
      size: rand(0.6, 1.1) * intensity,
      sizeEnd: 0.2,
      r: 6,
      g: 2.6,
      b: 0.6,
      r2: 2,
      g2: 0.4,
      b2: 0.1,
    });
    if (Math.random() < 0.5)
      this.smoke.spawn({
        x: pos.x,
        y: pos.y + 0.8,
        z: pos.z,
        vx: rand(0.2, 0.9),
        vy: rand(1.8, 3),
        vz: rand(-0.3, 0.3),
        life: rand(2, 3),
        size: 0.8 * intensity,
        sizeEnd: 3.5 * intensity,
        r: 0.1,
        g: 0.09,
        b: 0.09,
        a: 0.6,
        drag: 0.6,
      });
  }

  update(dt: number) {
    for (const b of this.beams) {
      if (!b.mesh.visible) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.mesh.visible = false;
        continue;
      }
      const t = b.life / b.max;
      b.mat.opacity = t;
      b.mesh.scale.x = b.mesh.scale.z = b.width * (0.4 + 0.6 * t);
    }
    for (const f of this.flashes) {
      if (f.life <= 0) {
        f.light.intensity = 0;
        continue;
      }
      f.life -= dt;
      const t = Math.max(0, f.life / f.max);
      f.light.intensity = f.peak * t * t;
    }
    for (const d of this.debris) {
      if (!d.mesh.visible) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.mesh.visible = false;
        continue;
      }
      d.vel.y -= 24 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.spin.x * dt;
      d.mesh.rotation.y += d.spin.y * dt;
      d.mesh.rotation.z += d.spin.z * dt;
      const h = this.terrain.heightAt(d.mesh.position.x, d.mesh.position.z);
      if (d.mesh.position.y < h + 0.1) {
        d.mesh.position.y = h + 0.1;
        d.vel.y = Math.abs(d.vel.y) * 0.3;
        d.vel.x *= 0.5;
        d.vel.z *= 0.5;
        d.spin.multiplyScalar(0.5);
      }
      if (d.burning && d.life > 1.2 && Math.random() < 0.7) {
        const p = d.mesh.position;
        this.glow.spawn({ x: p.x, y: p.y, z: p.z, life: 0.25, size: 0.5, sizeEnd: 0.1, r: 6, g: 2.5, b: 0.5 });
        this.smoke.spawn({ x: p.x, y: p.y, z: p.z, vy: 0.5, life: 1.2, size: 0.3, sizeEnd: 1.2, r: 0.15, g: 0.14, b: 0.13, a: 0.5 });
      }
    }
    for (const d of this.decals) {
      if (!d.mesh.visible) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.mesh.visible = false;
        continue;
      }
      d.mat.opacity = Math.min(1, d.life / 8);
    }
    for (const p of this.pings) {
      if (!p.mesh.visible) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const t = 1 - p.life / 0.6;
      const s = 3.2 - t * 2.2;
      p.mesh.scale.set(s, 1, s);
      p.mat.opacity = 1 - t;
    }
    this.glow.update(dt);
    this.smoke.update(dt);
  }
}
