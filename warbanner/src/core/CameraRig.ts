import * as THREE from 'three';
import { clamp, damp, lerp } from './util';
import { WORLD, type GameMap } from '../world/GameMap';

export class CameraRig {
  readonly target = new THREE.Vector3(96, 0, 96);
  yaw = 0;
  zoom = 54;
  readonly minZoom = 22;
  readonly maxZoom = 110;
  orbit = false;
  keys = new Set<string>();
  mouse = { x: -1, y: -1, inside: false };
  edgeScroll = true;
  private cur = new THREE.Vector3(96, 0, 96);
  private curZoom = 54;
  private curYaw = 0;
  private shakeAmt = 0;
  private shakeT = 0;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private terrain: GameMap,
  ) {}

  jumpTo(x: number, z: number) {
    this.target.set(x, 0, z);
    this.cur.copy(this.target);
  }

  lookAt(x: number, z: number) {
    this.target.set(x, 0, z);
  }

  shake(amount: number) {
    this.shakeAmt = Math.min(1.2, this.shakeAmt + amount);
  }

  zoomBy(delta: number) {
    this.zoom = clamp(this.zoom * Math.pow(1.0015, delta), this.minZoom, this.maxZoom);
  }

  get focus() {
    return this.cur;
  }
  get currentZoom() {
    return this.curZoom;
  }

  update(dt: number, inputEnabled: boolean) {
    if (this.orbit) {
      this.yaw += dt * 0.05;
    } else if (inputEnabled) {
      let mx = 0,
        mz = 0;
      const k = this.keys;
      if (k.has('w') || k.has('arrowup')) mz -= 1;
      if (k.has('s') || k.has('arrowdown')) mz += 1;
      if (k.has('a') || k.has('arrowleft')) mx -= 1;
      if (k.has('d') || k.has('arrowright')) mx += 1;
      if (this.edgeScroll && this.mouse.inside) {
        const e = 8;
        if (this.mouse.x <= e) mx -= 1;
        if (this.mouse.x >= window.innerWidth - e) mx += 1;
        if (this.mouse.y <= e) mz -= 1;
        if (this.mouse.y >= window.innerHeight - e) mz += 1;
      }
            if (mx || mz) {
        const speed = this.zoom * 1.25 * dt;
        const s = Math.sin(this.yaw),
          c = Math.cos(this.yaw);
        this.target.x += (mx * c + mz * s) * speed;
        this.target.z += (-mx * s + mz * c) * speed;
      }
    }
    this.target.x = clamp(this.target.x, 10, WORLD - 10);
    this.target.z = clamp(this.target.z, 4, WORLD - 2);

    const a = damp(10, dt);
    this.cur.x = lerp(this.cur.x, this.target.x, a);
    this.cur.z = lerp(this.cur.z, this.target.z, a);
    this.cur.y = 0.4;
    this.curZoom = lerp(this.curZoom, this.zoom, damp(8, dt));
    this.curYaw = lerp(this.curYaw, this.yaw, damp(10, dt));

    const t = (this.curZoom - this.minZoom) / (this.maxZoom - this.minZoom);
    const pitch = lerp(0.85, 1.05, t);
    const d = this.curZoom;
    const cp = Math.cos(pitch);
    this.camera.position.set(
      this.cur.x + Math.sin(this.curYaw) * cp * d,
      this.cur.y + Math.sin(pitch) * d,
      this.cur.z + Math.cos(this.curYaw) * cp * d,
    );
    const look = this.cur.clone();
    this.shakeT += dt;
    if (this.shakeAmt > 0.001) {
      const s = this.shakeAmt;
      look.x += Math.sin(this.shakeT * 53) * s * 0.5;
      look.y += Math.sin(this.shakeT * 61 + 1) * s * 0.5;
      look.z += Math.sin(this.shakeT * 47 + 2) * s * 0.5;
      this.shakeAmt *= Math.exp(-dt * 7);
    }
    this.camera.lookAt(look);
    // keep the camera above terrain
  }
}
