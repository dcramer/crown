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
import { STRIKE, buckle, fallen, flipX, teamed, tint } from '../mw';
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
  /** A beast or a rider: the diagonals turn the whole frame and the dead lie squashed on their side (along their heading, with a `corpse`). */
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
  /** Where a figure bends as it falls (`crumple`): its hips and neck, in rows over the foot. Measured from the body if unset. */
  joints?: { hip: number; neck: number };
  /** A beast's death painted in each view: struck (0) and going over (1). The diagonals turn them as the living frames. */
  fall?: (a: Ask, i: number) => Pix;
  /**
   * A beast's corpse as seen from above: lying on its side, drawn in profile facing right, its legs toward the canvas's
   * foot and whatever it threw (a rider, a weapon) beyond its back. The rig lays it along the heading (`laid`). `face`
   * is its head painted head-on, alone, and `head` where the head's middle is in the plan: laid toward the camera, the
   * profile's head foreshortened to a smudge, so the face is put there on its side.
   */
  corpse?: () => Corpse;
}

/** A beast's corpse plan (`Painter.corpse`). */
export interface Corpse {
  plan: Pix;
  face?: Pix;
  head?: [number, number];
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
  const corpse = p.corpse?.();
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
    const side = () => (p.beast && view !== 'side' ? fx(p.paint({ view: 'side', act: 'walk', i: 0, turn: 0 })) : body);
    // (a beast with a corpse lies along its heading: S toward the camera, the diagonals 45° off the profile; laid on its
    // side in profile whatever its facing, a beast killed facing S lay E-W, as if it had turned as it fell)
    const heading = view === 'side' ? turn * 45 : view === 'down' ? 90 : -90;
    const die = p.beast
      ? corpse
        ? [
            p.fall ? tint(fx(p.fall({ view, act: 'walk', i: 0, turn }, 0)), 0.92, 14) : tint(buckle(body, 0.78), 0.92, 14),
            p.fall ? tint(fx(p.fall({ view, act: 'walk', i: 1, turn }, 1)), 0.95) : downed(body, false, false, p.foot),
            tint(teamed(lie(laid(corpse, heading, p.foot), flip), team), 0.7),
          ]
        : [tint(buckle(body, 0.78), 0.92, 14), downed(side(), false, false, p.foot), tint(downed(side(), true, false, p.foot), 0.92)]
      : [tint(reel(buckle(body, 0.86), p.foot, flip ? -1 : 1), 0.92, 14), tint(lie(crumple(lie(body, flip), p.foot, view === 'side', p.joints), flip), 0.95), lie(tint(fallen(slump(body, p.foot), p.foot, true), 0.88), flip)];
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
 * Going over, the middle of a figure's death: the painted body bent at its joints, not turned whole (turned about its
 * feet, it was a stiff plank leaning over). The shins lie back along the ground from knees gone forward, the thighs
 * rise from the knees to the sunk hips, the torso pitches over them and the head lolls further than the body; head-on
 * and from behind, the knees buckle under him and he goes over to the viewer's right, the way he will lie. Whatever
 * stands out from the body (arms, a bow, a staff) goes with the torso, so a stave bends at no joint. Drawn facing right.
 */
function crumple(q: Pix, foot: number, side: boolean, joints?: { hip: number; neck: number }): Pix {
  let y0 = q.h;
  for (let i = 0; i < q.px.length && y0 === q.h; i++) if (q.px[i]) y0 = Math.floor(i / q.w);
  const tall = foot - y0;
  const hipH = joints?.hip ?? tall * 0.42,
    neckH = joints?.neck ?? tall * 0.74;
  const hipY = foot - hipH,
    neckY = foot - neckH,
    kneeY = foot - hipH * 0.5;
  // the body's axis: the middle of the opaque run at the hips
  let sx = 0,
    sn = 0;
  for (let x = 0; x < q.w; x++) if (q.px[Math.round(hipY) * q.w + x]) (sx += x), sn++;
  const cx = sn ? sx / sn + 0.5 : q.w / 2;
  // which joint a source pixel hangs from: the legs and head only near the axis, all else with the torso
  const bone = (x: number, y: number) => (y > hipY && Math.abs(x - cx) <= 3.5 ? (y > kneeY ? 0 : 1) : y < neckY && Math.abs(x - cx) <= 4.5 ? 3 : 2);
  // each bone: its joint in the source, where that joint lands, and its turn (clockwise, degrees)
  type B = { sx: number; sy: number; dx: number; dy: number; deg: number };
  const at = (b: B, ux: number, uy: number): [number, number] => {
    const a = (b.deg * Math.PI) / 180;
    return [b.dx + (ux - b.sx) * Math.cos(a) - (uy - b.sy) * Math.sin(a), b.dy + (ux - b.sx) * Math.sin(a) + (uy - b.sy) * Math.cos(a)];
  };
  let bones: B[];
  if (side) {
    const shin: B = { sx: cx, sy: kneeY, dx: cx + 2, dy: foot - 1, deg: 74 };
    const thigh: B = { sx: cx, sy: kneeY, dx: cx + 2, dy: foot - 1, deg: -22 };
    const [hx, hy] = at(thigh, cx, hipY);
    const torso: B = { sx: cx, sy: hipY, dx: hx, dy: hy, deg: 48 };
    const [nx, ny] = at(torso, cx, neckY);
    bones = [shin, thigh, torso, { sx: cx, sy: neckY, dx: nx, dy: ny, deg: 72 }];
  } else {
    // (the legs squashed to the knees' height, a crouch, the far side lower)
    const legs: B = { sx: cx, sy: foot, dx: cx, dy: foot, deg: 0 };
    const hy = foot - hipH * 0.5;
    const torso: B = { sx: cx, sy: hipY, dx: cx + 1, dy: hy, deg: 44 };
    const [nx, ny] = at(torso, cx, neckY);
    bones = [legs, legs, torso, { sx: cx, sy: neckY, dx: nx, dy: ny, deg: 64 }];
  }
  const squash = side ? 1 : 0.5;
  const out = new Pix(q.w, q.h);
  const got = new Map<number, number>();
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      // the head over the torso over the legs: the first bone that has a pixel here wins
      for (let k = 3; k >= 0; k--) {
        const b = bones[k];
        const a = (-b.deg * Math.PI) / 180,
          c = Math.cos(a),
          s = Math.sin(a);
        got.clear();
        let all = 0;
        for (let j = 0; j < 9; j++) {
          const ux = x + 0.5 + ((j % 3) - 1) / 3 - b.dx,
            uy = (y + 0.5 + (((j / 3) | 0) - 1) / 3 - b.dy) / (k < 2 ? squash : 1);
          const fx = Math.floor(b.sx + ux * c - uy * s),
            fy = Math.floor(b.sy + ux * s + uy * c);
          if (fx < 0 || fy < 0 || fx >= q.w || fy >= q.h) continue;
          const v = q.px[fy * q.w + fx];
          if (!v || bone(fx, fy) !== k) continue;
          got.set(v, (got.get(v) ?? 0) + 1);
          all++;
        }
        if (all < 4) continue;
        let best = 0,
          n = 0;
        for (const [v, m] of got) if (m > n) (best = v), (n = m);
        out.px[y * q.w + x] = best;
        break;
      }
    }
  // the old outline off the edge and one drawn round the new shape (turned, it frayed into doubled ink)
  const ink = (v: number) => (v & 0xffffff) === UNIT_INK;
  const edge: number[] = [];
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      const v = out.px[y * q.w + x];
      if (v && ink(v) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !out.has(x + dx, y + dy))) edge.push(y * q.w + x);
    }
  for (const i of edge) out.px[i] = 0;
  out.outline(UNIT_INK);
  return out;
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

/**
 * A beast's corpse (`Painter.corpse`, a profile seen from above) laid on the ground along `deg` (0 facing E, 90 toward
 * the camera, −90 away) and foreshortened down the screen by `c`, the pool under it. From S it lies head nearest, its
 * legs to the viewer's left and what it threw to the right, foreshortened hard: as foreshortened as the diagonals, a
 * corpse laid toward the camera stood taller than wide, and the rider beside it read as a man on his feet. Each pixel takes the colour most of its samples land on, and
 * it is inked round afresh (turned, the old outline frayed into doubled ink). Its lowest row sits on the foot line, or as
 * low as the canvas lets a long one come.
 */
export function laid({ plan, face, head }: Corpse, deg: number, foot: number, c = Math.abs(deg) === 90 ? 0.22 : 0.45): Pix {
  const W = plan.w,
    H = plan.h;
  const out = new Pix(W, H);
  const [x0, y0, x1, y1] = bounds(plan);
  if (x1 < 0) return out;
  const pcx = (x0 + x1 + 1) / 2,
    pcy = (y0 + y1 + 1) / 2;
  const a = (deg * Math.PI) / 180,
    cs = Math.cos(a),
    sn = Math.sin(a);
  const half = ((Math.abs((x1 + 1 - x0) * sn) + Math.abs((y1 + 1 - y0) * cs)) / 2) * c;
  // (in profile it keeps the painter's own offset; turned, it centres on the unit)
  const ox = W / 2 + (pcx - W / 2) * cs,
    oy = Math.min(foot + 1, H) - half;
  const body = new Pix(W, H);
  // (only the rows and columns the turned plan can reach)
  const hx = (Math.abs((x1 + 1 - x0) * cs) + Math.abs((y1 + 1 - y0) * sn)) / 2 + 1;
  const vals = new Array<number>(9),
    hits = new Array<number>(9);
  for (let y = Math.max(0, Math.floor(oy - half - 1)); y < Math.min(H, oy + half + 1); y++)
    for (let x = Math.max(0, Math.floor(ox - hx)); x < Math.min(W, ox + hx); x++) {
      let all = 0,
        kinds = 0;
      for (let j = 0; j < 9; j++) {
        const gx = x + 0.5 + ((j % 3) - 1) / 3 - ox,
          gz = (y + 0.5 + (((j / 3) | 0) - 1) / 3 - oy) / c;
        const v = plan.get(Math.floor(pcx + gx * cs + gz * sn), Math.floor(pcy - gx * sn + gz * cs));
        if (!v) continue;
        all++;
        let m = 0;
        while (m < kinds && vals[m] !== v) m++;
        if (m === kinds) (vals[kinds] = v), (hits[kinds++] = 0);
        hits[m]++;
      }
      // (three of nine: a shaft or a tail one pixel wide survives the squash)
      if (all < 3) continue;
      let best = 0,
        n = 0;
      for (let m = 0; m < kinds; m++) if (hits[m] > n || (hits[m] === n && (best & 0xffffff) === UNIT_INK)) (best = vals[m]), (n = hits[m]);
      body.px[y * W + x] = best;
    }
  // toward the camera, the face on its side where the head lies, its brow toward the back
  if (face && head && deg === 90) {
    const u = head[0] - pcx,
      v = head[1] - pcy;
    const sx = ox + u * cs - v * sn,
      sy = oy + (u * sn + v * cs) * c;
    const [fx0, fy0, fx1, fy1] = bounds(face);
    const fcx = (fx0 + fx1 + 1) / 2,
      fcy = (fy0 + fy1 + 1) / 2;
    // (turned a quarter, its width down the screen, and squashed with the body: whole, it stood up out of the heap)
    const k = 0.6;
    for (let Y = Math.floor(sy - ((fcx - fx0) * k)); Y <= sy + (fx1 + 1 - fcx) * k; Y++)
      for (let X = Math.floor(sx - (fy1 + 1 - fcy)); X <= sx + (fcy - fy0); X++) {
        const f = face.get(Math.floor(fcx + (Y + 0.5 - sy) / k), Math.floor(sx + fcy - X - 0.5));
        if (f) body.set(X, Y, f);
      }
  }
  const ink = (v: number) => (v & 0xffffff) === UNIT_INK;
  const edge: number[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = body.px[y * W + x];
      if (v && ink(v) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !body.has(x + dx, y + dy))) edge.push(y * W + x);
    }
  for (const i of edge) body.px[i] = 0;
  body.outline(UNIT_INK);
  // the pool, the splats' brown-maroon as flyers.ts downed's, out a little past the body's middle
  const [bx0, by0, bx1, by1] = bounds(body);
  // (no wider than downed's: sized to a long body, a fight's dead lay in lakes)
  out.ellipse((bx0 + bx1 + 1) / 2, (by0 + by1 + 1) / 2 + 1, Math.min(9, (bx1 + 1 - bx0) * 0.3 + 0.5), Math.min(3, (by1 + 1 - by0) * 0.3 + 0.5), 0x4a1c14);
  for (let i = 0; i < body.px.length; i++) if (body.px[i]) out.px[i] = body.px[i];
  return out;
}

/** The opaque box of `q`: x0, y0, x1, y1 (x1 −1 when empty). */
function bounds(q: Pix): [number, number, number, number] {
  let x0 = q.w,
    x1 = -1,
    y0 = q.h,
    y1 = -1;
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) if (q.px[y * q.w + x]) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
  return [x0, y0, x1, y1];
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
