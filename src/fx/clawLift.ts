/**
 * The Galvanic Colossus's tractor claws, drawn (ART-BIBLE §4). The rules kill the foe in the step it is grabbed
 * (Well.ts `colossusTick`) and only say so (`Effects.clawLift`); the view plays the lift over the corpse's linger:
 * the body hauled up off its feet into the claws on two ley beams, held kicking before the Colossus, crushed in a
 * flash, then flung down where it stood. Looks hangs the body from `place`; the beams are instances of the build beams' batch
 * (Beams.ts), so the lift costs no draw call of its own.
 */
import type { Game } from '../core/Game';
import type { XYZ } from '../core/vec';
import { Unit } from '../entities/Unit';

/** Seconds of each phase: hauled up, held, then the fall (the crush ends the hold). */
export const LIFT = { rise: 0.45, hold: 0.75, fall: 0.4 };
const END = LIFT.rise + LIFT.hold + LIFT.fall;

interface Lift {
  claw: number;
  age: number;
  /** Where it stood. */
  x: number;
  y: number;
  z: number;
  /** The point before the Colossus it is held at, at the claws' height, and the claws' half-spread (kept if it falls mid-lift). */
  hx: number;
  hy: number;
  hz: number;
  spread: number;
  /** The body's own height: it hangs from the claws by its shoulders. */
  tall: number;
  crushed: boolean;
}

export interface LiftHooks {
  crush(at: XYZ): void;
  land(at: XYZ): void;
}

const ease = (t: number) => t * t * (3 - 2 * t);

export class ClawLifts {
  private by = new Map<number, Lift>();
  private at = { x: 0, y: 0, z: 0 };

  constructor(private hooks: LiftHooks) {}

  add(foe: number, claw: number, at: XYZ) {
    this.by.set(foe, { claw, age: 0, x: at.x, y: at.y, z: at.z, hx: at.x, hy: at.y + 2.5, hz: at.z, spread: 1, tall: 2.9, crushed: false });
  }

  get active() {
    return this.by.size > 0;
  }

  update(dt: number) {
    for (const [id, l] of this.by) {
      l.age += dt;
      if (!l.crushed && l.age >= LIFT.rise + LIFT.hold) {
        l.crushed = true;
        const p = this.held(l);
        // (at the body's middle, a little towards the camera: particles behind the Colossus's sprite were lost)
        p.y += l.tall * 0.35;
        p.z += 0.6;
        this.hooks.crush(p);
      }
      if (l.age >= END) {
        this.by.delete(id);
        this.at.x = l.x;
        this.at.y = l.y;
        this.at.z = l.z;
        this.hooks.land(this.at);
      }
    }
  }

  /**
   * Follow the Colossus while it stands: the claws close at its waist, on the camera's side of it whichever way it
   * faces (held behind it, the body was lost behind its sprite).
   */
  private track(g: Game, l: Lift) {
    const c = g.entityById(l.claw);
    if (!(c instanceof Unit) || c.dead) return;
    l.hx = c.pos.x;
    l.hz = c.pos.z + c.radius * 0.8;
    l.hy = c.pos.y + c.height * 0.4;
    l.spread = c.radius * 0.75;
  }

  /** Where the body's feet hang this frame (into `this.at`). */
  private held(l: Lift): XYZ {
    const a = l.age,
      grip = LIFT.rise + LIFT.hold;
    const up = a < LIFT.rise ? ease(a / LIFT.rise) : 1;
    // the fall, gathering speed
    const down = a > grip ? Math.min(1, (a - grip) / LIFT.fall) : 0;
    // held, it kicks and sways in the beams, less as it goes still
    const sway = a > LIFT.rise * 0.5 && a < grip ? Math.sin(a * 14) * 0.1 * (1 - a / grip) : 0;
    // (held up by the shoulders: in this view a step towards the camera also reads as a step down, so it is held high)
    const top = l.hy - l.tall * 0.15;
    // (flung back down where it stood: the corpse lies there once the view stops holding it)
    const k = up * (1 - down);
    this.at.x = l.x + (l.hx - l.x) * k + sway;
    this.at.y = l.y + (top - l.y) * up * (1 - down * down);
    this.at.z = l.z + (l.hz - l.z) * k;
    return this.at;
  }

  /** Move a lifted body's drawn position; false when it isn't in the claws. */
  place(g: Game, u: Unit, out: { x: number; y: number; z: number }): boolean {
    const l = this.by.get(u.id);
    if (!l) return false;
    l.tall = u.height;
    this.track(g, l);
    const p = this.held(l);
    out.x = p.x;
    out.y = Math.max(out.y, p.y);
    out.z = p.z;
    return true;
  }

  /** The tractor beams while it is held: from each claw to the body's middle, written by `put` (from, to, flicker). */
  beams(g: Game, t: number, put: (fx: number, fy: number, fz: number, tx: number, ty: number, tz: number, k: number) => void) {
    for (const [id, l] of this.by) {
      if (l.crushed) continue;
      this.track(g, l);
      const p = this.held(l);
      const py = p.y + l.tall * 0.75,
        k = Math.sin(t * 31 + id) * 0.5 + 0.5;
      for (let s = -1; s <= 1; s += 2) put(l.hx + s * l.spread, l.hy, l.hz, p.x + s * 0.25, py, p.z, k);
    }
  }
}
