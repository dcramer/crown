import * as THREE from 'three';
import { settings } from './settings';
import { clamp, damp, lerp } from './util';
import { WORLD, type GameMap } from '../world/GameMap';
import { PPU, type GameRenderer } from '../render/Renderer';

/** Top-down scrolling camera whose zoom rests on whole pixel scales and glides between them. */
/** Seconds a wheel notch glides from one zoom to the next. */
const GLIDE = 0.13;

export class CameraRig {
  readonly target = new THREE.Vector3(96, 0, 96);
  /** Kept for callers that think in "distance": maps onto pixel scale. */
  zoom = 3;
  readonly minZoom = 1;
  get maxZoom() {
    return this.r.maxScale;
  }
  keys = new Set<string>();
  mouse = { x: -1, y: -1, inside: false };
  edgeScroll = true;
  /** Set while a dialog is up (HUD's pause hook): no keys, no edge scroll, even when the game runs on (online). */
  held = false;
  private cur = new THREE.Vector3(96, 0, 96);
  private shakeAmt = 0;
  private shakeT = 0;
  private wheel = 0;
  /** The view held before the latest run of wheel steps (each step out clamps the spot further from the map's
   *  edges), and when the last step came (performance.now). */
  private rest = { x: 96, z: 96, zoom: 3 };
  private zoomAt = -Infinity;
  /** A wheel zoom under way: from one scale to the next rung over GLIDE seconds, the ground point (wx, wz) held
   *  under screen point (sx, sy), the pointer where the wheel turned. */
  private glide = { on: false, from: 1, to: 1, t: 0, sx: 0, sy: 0, wx: 0, wz: 0 };
  /** The console's drawn height in CSS px (the HUD sets it: it grows with the interface size). */
  private hudPx = 156;

  constructor(
    private r: GameRenderer,
    _map: GameMap,
  ) {
    this.zoom = r.scale;
  }

  /** Where and how close the player last rested (a zoom held a second or more), not a zoom passed through on
   *  the wheel: the war table, opened by wheeling out past 1x, hands it back when it closes. */
  restView() {
    if (performance.now() - this.zoomAt > 1000) this.rest = { x: this.target.x, z: this.target.z, zoom: this.zoom };
    return this.rest;
  }

  /** The HUD's bar as drawn, so the map's south edge can scroll clear of it at any interface size. */
  setHud(px: number) {
    this.hudPx = px;
  }

  /** How many times the view was sent somewhere (jumpTo, lookAt): a watched game's director tells its own moves from others'. */
  moves = 0;

  jumpTo(x: number, z: number) {
    this.moves++;
    this.target.set(x, 0, z);
    this.cur.copy(this.target);
  }
  lookAt(x: number, z: number) {
    this.moves++;
    this.target.set(x, 0, z);
  }
  shake(amount: number) {
    this.shakeAmt = Math.min(1.2, this.shakeAmt + amount);
  }
  /** Called when the wheel rolls back past the widest zoom (opens the war table). */
  onZoomPast?: () => void;

  setZoom(z: number) {
    z = clamp(z, this.minZoom, this.maxZoom);
    this.glide.on = false;
    if (z !== this.r.scale) this.r.setScale(z);
    this.zoom = z;
  }

  zoomBy(delta: number) {
    this.wheel += delta;
    if (Math.abs(this.wheel) < 80) return;
    if (this.wheel > 0 && this.zoom <= this.minZoom && this.onZoomPast) {
      this.wheel = 0;
      this.glide.on = false;
      this.onZoomPast();
      return;
    }
    // the next rung of the wheel's ladder (Renderer.ladder) that way, from the rung a glide is headed to (notches
    // in a quick roll add up) or wherever a pinch left the zoom
    const L = this.r.ladder,
      now = this.zoom;
    const z = this.wheel > 0 ? ([...L].reverse().find((v) => v < now) ?? L[0]) : (L.find((v) => v > now) ?? L[L.length - 1]);
    this.wheel = 0;
    if (z === now) return;
    this.restView();
    this.zoomAt = performance.now();
    // the ground under the pointer stays under it, as in every RTS since SupCom (the screen's middle when the
    // pointer is off the field)
    const m = this.mouse,
      at = m.inside && m.x >= 0,
      sx = at ? m.x : window.innerWidth / 2,
      sy = at ? m.y : window.innerHeight / 2;
    const g = this.glide,
      cam = this.r.camera,
      k = this.r.scale * PPU;
    g.wx = cam.cx - cam.viewW / 2 + sx / k;
    g.wz = cam.cz - cam.viewH / 2 + sy / k;
    g.sx = sx;
    g.sy = sy;
    g.from = this.r.scale;
    g.to = z;
    g.t = 0;
    g.on = true;
    this.zoom = z;
  }

  /** A step of the glide: the scale eased toward its rung (evenly in ratio, so 4→3 takes as long as 12→9), the view
   *  moved so the held ground point stays under the pointer. */
  private glideStep(dt: number) {
    const g = this.glide;
    g.t += dt;
    const f = Math.min(1, g.t / GLIDE),
      e = 1 - (1 - f) * (1 - f) * (1 - f);
    const s = f >= 1 ? g.to : g.from * Math.pow(g.to / g.from, e);
    if (f >= 1) g.on = false;
    this.r.setScale(s);
    const { w, h } = this.r.viewSize,
      k = s * PPU;
    this.target.set(g.wx - g.sx / k + w / 2, 0, g.wz - g.sy / k + h / 2);
    this.cur.copy(this.target);
  }

  get focus() {
    return this.cur;
  }
  /** Rough on-screen extent in world units (used for sound falloff and alerts). */
  get currentZoom() {
    return this.r.viewSize.w * 0.7;
  }

  update(dt: number, inputEnabled: boolean) {
    if (this.glide.on) this.glideStep(dt);
    if (inputEnabled && !this.held) {
      let mx = 0,
        mz = 0;
      const k = this.keys;
      if (k.has('w') || k.has('arrowup')) mz -= 1;
      if (k.has('s') || k.has('arrowdown')) mz += 1;
      if (k.has('a') || k.has('arrowleft')) mx -= 1;
      if (k.has('d') || k.has('arrowright')) mx += 1;
      // x < 0: the pointer hasn't moved over this game yet, so where it is isn't known
      if (this.edgeScroll && settings.edgeScroll && this.mouse.inside && this.mouse.x >= 0) {
        const e = 8;
        if (this.mouse.x <= e) mx -= 1;
        if (this.mouse.x >= window.innerWidth - e) mx += 1;
        if (this.mouse.y <= e) mz -= 1;
        if (this.mouse.y >= window.innerHeight - e) mz += 1;
      }
      if (mx || mz) {
        const speed = this.r.viewSize.w * 1.1 * dt * settings.scrollSpeed;
        this.target.x += mx * speed;
        this.target.z += mz * speed;
      }
    }
    const { w, h } = this.r.viewSize;
    // stop exactly at the map edge (no black void with trees sliced off); the bottom may run
    // under the HUD bar by exactly its on-screen height so the map's south edge stays reachable
    const hudH = this.hudPx / (this.r.scale * 8);
    this.target.x = clamp(this.target.x, Math.min(w / 2, WORLD / 2), Math.max(WORLD - w / 2, WORLD / 2));
    this.target.z = clamp(this.target.z, Math.min(h / 2, WORLD / 2), Math.max(WORLD - h / 2 + hudH, WORLD / 2));
    const a = damp(14, dt);
    this.cur.x = lerp(this.cur.x, this.target.x, a);
    this.cur.z = lerp(this.cur.z, this.target.z, a);
    let x = this.cur.x,
      z = this.cur.z;
    this.shakeT += dt;
    if (this.shakeAmt > 0.01) {
      // whole-pixel jolts, like an old engine
      x += Math.round(Math.sin(this.shakeT * 53) * this.shakeAmt * 2) / 8;
      z += Math.round(Math.sin(this.shakeT * 47 + 2) * this.shakeAmt * 2) / 8;
      this.shakeAmt *= Math.exp(-dt * 7);
    }
    this.r.lookAt(x, z);
  }
}
