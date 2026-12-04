/**
 * How someone watching moves about (Watch a Battle, a replay, an online observer seat): a finger's drag pans
 * the field (and glides on when let go), two fingers pinch the zoom, a tap or click shows what is under it,
 * and a double tap follows a unit. With a mouse it is SC2's observer: a left drag boxes units of any side to
 * look at, a middle drag pans. The minimap (HUD) jumps and scrubs as in play. A player's controls are Input's
 * and unchanged; this only runs when `game.opts.spectate`. View only: nothing here reaches the sim.
 */
import type { Game } from '../core/Game';
import { PPU } from '../render/Renderer';
import { Unit } from '../entities/Unit';
import type { Entity } from '../entities/Entity';
import type { Input } from './Input';
import { touchOnly } from './touch';
import { Director } from './director';
import { UnitHit } from './hitbox';

/** How far a press may wander and still be a tap, by pointer kind (a fingertip is a blunt instrument; a mouse's is Input's click). */
const SLOP = { touch: 10, mouse: 6 };
const DOUBLE_MS = 400;

export class ObserverControls {
  private pts = new Map<number, { x: number; y: number }>();
  private mode: 'idle' | 'press' | 'pan' | 'pinch' | 'box' = 'idle';
  /** The press drags a box (a mouse's left button) rather than the view. */
  private boxes = false;
  private down = { x: 0, y: 0, t: 0, slop: SLOP.mouse };
  private hit: UnitHit;
  private last = { x: 0, y: 0 };
  /** Recent pointer positions while panning, for the glide's speed. */
  private trail: { x: number; y: number; t: number; f: number }[] = [];
  /** Frames drawn: a flick lets go within a frame or two (or 80 ms) of its last move, a finger come to rest does not. */
  private frameNo = 0;
  /** The glide after a flick, in world units a second. */
  private glide = { x: 0, z: 0 };
  private pinch = { d: 1, scale: 1, wx: 0, wz: 0 };
  private lastTap: { x: number; y: number; t: number; hit: Entity | null } = { x: -99, y: -99, t: 0, hit: null };
  private frameT = performance.now();
  /** The unit the camera follows (a double tap), until the view is moved by hand. */
  following: Unit | null = null;
  /** The camera to the action while the viewer leaves it be (./director.ts). */
  private director: Director;

  constructor(
    private game: Game,
    private input: Input,
  ) {
    this.director = new Director(game);
    this.hit = new UnitHit(game);
    const c = game.renderer.renderer.domElement;
    const life = { signal: game.life.signal };
    if (touchOnly()) game.rig.edgeScroll = false;
    c.addEventListener('pointerdown', (e) => this.onDown(e), life);
    window.addEventListener('pointermove', (e) => this.onMove(e), life);
    window.addEventListener('pointerup', (e) => this.onUp(e), life);
    window.addEventListener('pointercancel', (e) => this.onUp(e, true), life);
  }

  /** The view was moved some other way (the minimap, keys): stop gliding and following. */
  stop() {
    this.glide.x = this.glide.z = 0;
    this.following = null;
  }

  private get px() {
    return this.game.renderer.scale * PPU;
  }

  /** The ground point under screen (x, y), from where the camera is headed (so a pinch anchors steadily). */
  private ground(x: number, y: number, scale = this.game.renderer.scale) {
    const f = this.game.rig.focus;
    return { x: f.x + (x - innerWidth / 2) / (scale * PPU), z: f.z + (y - innerHeight / 2) / (scale * PPU) };
  }

  private onDown(e: PointerEvent) {
    const mouse = e.pointerType === 'mouse';
    if (e.button !== 0 && !(mouse && e.button === 1)) return;
    if (e.button === 1) e.preventDefault();
    // a finger by the screen's edge mustn't scroll it as a resting mouse would
    this.game.rig.edgeScroll = e.pointerType !== 'touch';
    this.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.glide.x = this.glide.z = 0;
    if (this.pts.size === 1) {
      // a middle drag pans at once; a left press waits to be a click, a box or (a finger's) a pan
      this.mode = e.button === 1 ? 'pan' : 'press';
      if (e.button === 1) this.following = null;
      this.boxes = mouse && e.button === 0;
      this.down = { x: e.clientX, y: e.clientY, t: performance.now(), slop: e.pointerType === 'touch' ? SLOP.touch : SLOP.mouse };
      this.last = { x: e.clientX, y: e.clientY };
      this.trail.length = 0;
    } else if (this.pts.size === 2) this.beginPinch();
  }

  private beginPinch() {
    const [a, b] = [...this.pts.values()];
    const mx = (a.x + b.x) / 2,
      my = (a.y + b.y) / 2;
    const w = this.ground(mx, my);
    this.pinch = { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), scale: this.game.renderer.scale, wx: w.x, wz: w.z };
    this.mode = 'pinch';
    this.following = null;
  }

  private onMove(e: PointerEvent) {
    const p = this.pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    const rig = this.game.rig;
    if (this.mode === 'pinch') {
      const [a, b] = [...this.pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const s = Math.max(rig.minZoom, Math.min(rig.maxZoom, Math.round((this.pinch.scale * d) / this.pinch.d)));
      if (s !== this.game.renderer.scale) rig.setZoom(s);
      // the ground that was under the fingers stays under them (both pan and zoom)
      const mx = (a.x + b.x) / 2,
        my = (a.y + b.y) / 2;
      rig.jumpTo(this.pinch.wx - (mx - innerWidth / 2) / this.px, this.pinch.wz - (my - innerHeight / 2) / this.px);
      return;
    }
    if (this.mode === 'press' && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > this.down.slop) {
      this.mode = this.boxes ? 'box' : 'pan';
      if (this.boxes) this.input.dragStart = { x: this.down.x, y: this.down.y };
      else this.following = null;
    }
    // (Input's dragStart and dragCur are the box the HUD draws)
    if (this.mode === 'box') this.input.dragCur = { x: e.clientX, y: e.clientY };
    if (this.mode !== 'pan') return;
    const f = rig.focus;
    rig.jumpTo(f.x - (e.clientX - this.last.x) / this.px, f.z - (e.clientY - this.last.y) / this.px);
    this.last = { x: e.clientX, y: e.clientY };
    const now = performance.now();
    this.trail.push({ x: e.clientX, y: e.clientY, t: now, f: this.frameNo });
    while (this.trail.length > 2 && now - this.trail[0].t > 100) this.trail.shift();
  }

  private onUp(e: PointerEvent, cancelled = false) {
    if (!this.pts.delete(e.pointerId)) return;
    const mode = this.mode;
    if (this.pts.size === 1) {
      // one finger of a pinch lifted: the other pans on from where it is
      const [rest] = [...this.pts.values()];
      this.mode = 'pan';
      this.last = { ...rest };
      this.trail.length = 0;
      return;
    }
    if (this.pts.size) return;
    this.mode = 'idle';
    this.input.dragStart = this.input.dragCur = null;
    // a lifted finger hovers nothing (Input's hover and hit bar follow the last pointer position)
    if (e.pointerType === 'touch') this.input.mouse = { x: -1e4, y: -1e4 };
    if (cancelled) return;
    if (mode === 'pan') {
      const t = this.trail;
      const last = t[t.length - 1];
      if (t.length >= 2 && (this.frameNo - last.f <= 2 || performance.now() - last.t < 80)) {
        const dt = Math.max(16, t[t.length - 1].t - t[0].t) / 1000;
        this.glide.x = -(t[t.length - 1].x - t[0].x) / dt / this.px;
        this.glide.z = -(t[t.length - 1].y - t[0].y) / dt / this.px;
      }
    } else if (mode === 'box') this.box(this.down.x, this.down.y, e.clientX, e.clientY);
    else if (mode === 'press') this.tap(e.clientX, e.clientY);
  }

  /** A box shows every side's units whose drawn figures it touches (SC2's observer), an army over its workers. */
  private box(x0: number, y0: number, x1: number, y1: number) {
    const ax = Math.min(x0, x1),
      bx = Math.max(x0, x1),
      ay = Math.min(y0, y1),
      by = Math.max(y0, y1);
    let picked: Unit[] = [];
    for (const p of this.game.players) if (p) for (const u of p.units) if (this.hit.place(u) && this.hit.overlaps(ax, ay, bx, by)) picked.push(u);
    if (picked.some((u) => !u.isWorker)) picked = picked.filter((u) => !u.isWorker);
    this.input.setSelection(picked);
    if (picked.length) this.game.sound.play('click');
  }

  /** A tap shows what is under it (read-only: the HUD's info panel); a second on the same spot follows a unit. */
  private tap(x: number, y: number) {
    const g = this.game;
    const now = this.down.t;
    const twice = now - this.lastTap.t < DOUBLE_MS && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 30;
    // (a walking unit may have stepped from under the second tap: the first one's still counts)
    const hit = this.input.pick(x, y) ?? (twice ? this.lastTap.hit : null);
    this.lastTap = twice ? { x: -99, y: -99, t: 0, hit: null } : { x, y, t: now, hit };
    if (!hit) return this.input.setSelection([]);
    if (g.selection.length !== 1 || g.selection[0] !== hit) {
      this.input.setSelection([hit]);
      g.sound.play('click');
    }
    if (twice && hit instanceof Unit) {
      this.following = hit;
      g.hud?.message(`Following the ${hit.name}: move the view to stop`, 'info');
    }
  }

  /** Each frame (Input.update): the director, the glide, and the followed unit. */
  update() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.frameT) / 1000);
    this.frameT = now;
    this.frameNo++;
    this.director.update(now);
    const rig = this.game.rig;
    if (rig.keys.size) this.stop();
    const u = this.following;
    if (u) {
      if (u.dead || u.removed || u.hidden) this.following = null;
      else rig.lookAt(u.pos.x, u.pos.z);
    }
    if (this.glide.x || this.glide.z) {
      rig.target.x += this.glide.x * dt;
      rig.target.z += this.glide.z * dt;
      const k = Math.exp(-dt * 4);
      this.glide.x *= k;
      this.glide.z *= k;
      if (Math.hypot(this.glide.x, this.glide.z) < 0.5) this.glide.x = this.glide.z = 0;
    }
  }
}
