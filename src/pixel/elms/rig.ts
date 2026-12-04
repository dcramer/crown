/**
 * The Night Elms' figures are painted, not stamped (the style frames' way: lit forms in banded ramps, each part on its
 * own inked layer), so this is their rig: a pose (where the feet, hips, shoulders, hands and head are) for each view
 * and frame, and the shared frame layout every unit sheet uses (idle, walk ×4, attack ×4, die ×3; 8 facings).
 *
 * Views are the dolls': `down` (head-on), `up` (from behind), `side` (facing right). The diagonals (`turn` 1 toward
 * the camera, −1 away) are the head-on or from-behind figure turned three-quarters (`quarterX`): the near shoulder
 * whole, the far one foreshortened, the weapon arm drawn as in profile; a mount's whole frame is turned as the
 * flyers' are.
 */
import { Pix } from '../Pix';
import { STRIKE, buckle, fallen, flipX, teamed, tint, topple } from '../mw';
import { downed, turned } from '../flyers';
import type { FrameSet, MWFrames } from '../mwUnits';
import { UNIT_INK } from './kit';

export type View = 'down' | 'up' | 'side';
export type Act = 'walk' | 'attack' | 'idle';
/** How a frame is asked for: the view, the action and its frame, and for the diagonals the turn (1 toward, −1 away). */
export interface Ask {
  view: View;
  act: Act;
  i: number;
  turn: number;
}

export interface Painter {
  w: number;
  h: number;
  /** The row the feet stand on. */
  foot: number;
  /** A beast or a rider: the diagonals turn the whole frame and the dead lie squashed on their side. */
  beast?: boolean;
  paint: (a: Ask) => Pix;
  /** Attack frames by step (painted 0 windup, 1 strike, 2 follow-through, 3 recover): defaults to the windup held, then
   * the strike on the frame the blow lands (the third of four: entities/Unit.ts lands it at half the swing), then the
   * follow-through. */
  strike?: number[];
  /** Frames of its own idle (a giant breathing), painted as act `idle`; one held pose if unset. */
  idle?: number;
  /** Extra frame sets after the standard ones. */
  extra?: { set: FrameSet; paint: (a: Ask) => Pix }[];
}

const DIR8: ('down' | 'right' | 'up' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];
export const FRAME_SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];

/** Every frame of a painted unit in the shared layout. */
export function rigFrames(p: Painter, team: number): MWFrames {
  const frames: Pix[][] = [];
  const sets = [...FRAME_SETS.map((s) => (s.action === 'idle' && p.idle ? { ...s, n: p.idle } : s)), ...(p.extra ?? []).map((e) => e.set)];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view: View = D === 'left' || D === 'right' ? 'side' : D;
    const flip = D === 'left';
    const turn = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const fx = (q: Pix) => {
      const r = p.beast && turn ? turned(q, turn) : q;
      return teamed(flip ? flipX(r) : r, team);
    };
    const ask = (act: Act, i: number, paint = p.paint) => fx(paint({ view, act, i, turn }));
    const walk = [0, 1, 2, 3].map((i) => ask('walk', i));
    // (as [0, 1, 2, 1] the strike, a rocket's flash or a staff's slam, showed a frame before the blow landed and again
    // after it: two flashes a shot)
    const steps = p.strike ?? STRIKE;
    const atk = steps.map((i) => ask('attack', i));
    const body = walk[0];
    // struck: a beast buckles and goes down on its side; a figure drops to its knees and falls
    const side = p.beast && view !== 'side' ? fx(p.paint({ view: 'side', act: 'walk', i: 0, turn: 0 })) : body;
    const die = p.beast
      ? [tint(buckle(body, 0.78), 0.92, 14), downed(side, false, false, p.foot), tint(downed(side, true, false, p.foot), 0.92)]
      : [tint(reel(buckle(body, 0.86), p.foot, flip ? -1 : 1), 0.92, 14), tint(topple(buckle(body, 0.8), p.foot, flip ? -45 : 45), 0.95), lie(tint(fallen(slump(body, p.foot), p.foot, true), 0.88), flip)];
    const idle = p.idle ? Array.from({ length: p.idle }, (_, i) => ask('idle', i)) : [body];
    const row = [...idle, ...walk, ...atk, ...die];
    for (const e of p.extra ?? []) for (let i = 0; i < e.set.n; i++) row.push(ask(e.set.action === 'sit' ? 'walk' : 'attack', i, e.paint));
    frames.push(row);
  }
  return { frames, w: p.w, h: p.h, ax: p.w / 2, ay: p.foot, sets };
}

/**
 * Struck and going over: the buckled figure toppling the way it will lie, each row slid by its height over the feet
 * (only buckled, the first frame of a death was the man still standing).
 */
function reel(q: Pix, foot: number, dir: number): Pix {
  const r = new Pix(q.w, q.h);
  for (let y = 0; y < q.h; y++) {
    const dx = Math.round(Math.max(0, foot - y) * 0.45 * dir);
    for (let x = 0; x < q.w; x++) {
      const v = q.px[y * q.w + x];
      if (v && x + dx >= 0 && x + dx < q.w) r.px[y * q.w + x + dx] = v;
    }
  }
  return r;
}

/**
 * How a figure lies: crumpled at the knees and hips, not stretched out (laid down straight from the walk, every
 * corpse was a man mid-stride on his side, weapon still in hand): the legs folded up under the body by half.
 */
function slump(q: Pix, foot: number): Pix {
  let y0 = q.h;
  for (let i = 0; i < q.px.length && y0 === q.h; i++) if (q.px[i]) y0 = Math.floor(i / q.w);
  const hip = Math.round(y0 + (foot - y0) * 0.55),
    drop = foot - hip - Math.round((foot - hip) * 0.5);
  const r = new Pix(q.w, q.h);
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      const v = q.px[y * q.w + x];
      if (!v) continue;
      // the legs below the hip folded to half their length and the body sunk onto them, the knees forward
      const ny = y <= hip ? y + drop : hip + drop + Math.round((y - hip) * 0.5),
        nx = y <= hip ? x : x + Math.round((y - hip) * 0.4);
      if (ny < q.h && nx < q.w) r.px[ny * q.w + nx] = v;
    }
  return r;
}

/** A figure facing left falls to the left (every corpse lay head-east with its pool on the right). */
const lie = (q: Pix, flip: boolean) => (flip ? flipX(q) : q);

/** Draw on a fresh layer of `p`'s size, ink it with the units' ink, and stack it on. */
export function part(p: Pix, f: (l: Pix) => void, ink: number | null = UNIT_INK) {
  const l = new Pix(p.w, p.h);
  f(l);
  if (ink !== null) l.outline(ink);
  p.blit(l, 0, 0);
}

/**
 * A diagonal's x for a painter's head-on (or from-behind) coordinates: the body turned three-quarters, its near half
 * kept nearly whole and its far half foreshortened, shifted `dx`. Toward the camera (`turn` 1, seen from the front)
 * the near side is the viewer's left, the figure's right; turned away (−1, seen from behind), the viewer's right.
 */
export const quarterX =
  (ox: number, turn: number, dx = 0, near = 0.86, far = 0.5) =>
  (x: number) =>
    ox + dx + x * (x < 0 === turn > 0 ? near : far);

/** A walk's stride (−1 … 1, the near foot forward) and bob (rows down) by frame: pass, step, pass, step. */
export const STRIDE = [0, 1, 0, -1];
export const BOB = [0, 1, 0, 1];
