/**
 * The Night Elms' figures are painted, not stamped (the style frames' way: lit forms in banded ramps, each part on its
 * own inked layer), so this is their rig: a pose (where the feet, hips, shoulders, hands and head are) for each view
 * and frame, and the shared frame layout every unit sheet uses (idle, walk ×4, attack ×4, die ×3; 8 facings).
 *
 * Views are the dolls': `down` (head-on), `up` (from behind), `side` (facing right). The diagonals are the profile
 * turned a little toward the camera or away (`turn` 1 or −1): a figure shows its near shoulder and its face, or hides
 * it; a mount's whole frame is turned as the flyers' are.
 */
import { Pix } from '../Pix';
import { buckle, fallen, flipX, teamed, tint } from '../mw';
import { downed, turned } from '../flyers';
import type { FrameSet, MWFrames } from '../mwUnits';
import { UNIT_INK } from './kit';

export type View = 'down' | 'up' | 'side';
export type Act = 'walk' | 'attack';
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
  /** Attack frames by step: defaults to windup, strike, follow-through, recover. */
  strike?: number[];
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
  const sets = [...FRAME_SETS, ...(p.extra ?? []).map((e) => e.set)];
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
    const steps = p.strike ?? [0, 1, 2, 1];
    const atk = steps.map((i) => ask('attack', i));
    const body = walk[0];
    // struck: a beast buckles and goes down on its side; a figure drops to its knees and falls
    const side = p.beast && view !== 'side' ? fx(p.paint({ view: 'side', act: 'walk', i: 0, turn: 0 })) : body;
    const die = p.beast
      ? [tint(buckle(body, 0.78), 0.92, 14), downed(side, false, false, p.foot), tint(downed(side, true, false, p.foot), 0.92)]
      : [tint(buckle(body, 0.86), 0.92, 14), lie(tint(fallen(body, p.foot), 0.95), flip), lie(tint(fallen(body, p.foot, true), 0.88), flip)];
    const row = [body, ...walk, ...atk, ...die];
    for (const e of p.extra ?? []) for (let i = 0; i < e.set.n; i++) row.push(ask(e.set.action === 'sit' ? 'walk' : 'attack', i, e.paint));
    frames.push(row);
  }
  return { frames, w: p.w, h: p.h, ax: p.w / 2, ay: p.foot, sets };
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

/** A walk's stride (−1 … 1, the near foot forward) and bob (rows down) by frame: pass, step, pass, step. */
export const STRIDE = [0, 1, 0, -1];
export const BOB = [0, 1, 0, 1];
