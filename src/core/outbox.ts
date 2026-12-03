/**
 * What the rules tell the view: every `g.fx.*`, `g.sound.*` and terrain-painting call a step makes is
 * recorded here, and the view replays the lot before it draws (render/GameView.ts). The sim never runs
 * view code mid-step, never holds an effect or a speaker, and a headless game records nothing. Positions
 * (anything with x, y and z) are copied when the call is made, so a unit that moves on before the frame
 * draws doesn't drag its effect along, and a reused scratch vector stays what it was.
 */
import { Vec3, type XYZ } from './vec';

/** The methods of a view object, as the sim may call them: fire and forget, nothing read back. */
export type Presenter<T> = {
  [K in keyof T as T[K] extends (...a: never[]) => unknown ? K : never]: T[K] extends (...a: infer A) => unknown ? (...a: A) => void : never;
};

const isXYZ = (v: unknown): v is XYZ => typeof v === 'object' && v !== null && typeof (v as XYZ).x === 'number' && typeof (v as XYZ).y === 'number' && typeof (v as XYZ).z === 'number';

/** Steps' worth of calls a view that stopped drawing may owe before the oldest are dropped. */
const CAP = 8192;

export class Outbox {
  /** Off when nobody draws (headless), and while a replay catches up. */
  on: boolean;
  /** A view object still recorded while off: a replay's catch-up keeps the terrain (felled trees, yards, paths). */
  keep = -1;
  private to: number[] = [];
  private names: string[] = [];
  private args: unknown[][] = [];

  constructor(on: boolean) {
    this.on = on;
  }

  /** A stand-in for view object number `to` (its index in `drain`'s targets). */
  presenter<T>(to: number): Presenter<T> {
    const made = new Map<string, (...a: unknown[]) => void>();
    return new Proxy({} as Presenter<T>, {
      get: (_, name: string | symbol) => {
        // only method calls are recorded: a symbol, or a serializer's or a promise check's probe, reads nothing,
        // or the next drain would call a method the view doesn't have
        if (typeof name !== 'string' || name === 'then' || name === 'toJSON') return undefined;
        let f = made.get(name);
        if (!f)
          made.set(
            name,
            (f = (...a: unknown[]) => {
              if ((!this.on && to !== this.keep) || this.to.length >= CAP) return;
              for (let i = 0; i < a.length; i++) {
                const v = a[i];
                if (isXYZ(v)) a[i] = new Vec3(v.x, v.y, v.z);
              }
              this.to.push(to);
              this.names.push(name);
              this.args.push(a);
            }),
          );
        return f;
      },
      set: () => false,
    });
  }

  /** Replay every call recorded since the last drain onto the real view objects, in order. */
  drain(targets: readonly object[]) {
    try {
      const n = this.to.length;
      for (let i = 0; i < n; i++) (targets[this.to[i]] as Record<string, (...a: unknown[]) => void>)[this.names[i]](...this.args[i]);
    } finally {
      this.to.length = 0;
      this.names.length = 0;
      this.args.length = 0;
    }
  }
}
