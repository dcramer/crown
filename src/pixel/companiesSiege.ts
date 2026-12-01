/**
 * The Free Companies' Powder Cart: a light bronze cannon on a two-wheeled field carriage, a powder
 * keg lashed to the trail and a team-coloured band on the cheeks. 32×32 frames in the layout units
 * use (idle 1, walk 4, attack 4, die 3; 8 facings). The attack is a recoil and a muzzle flash.
 */
import { R } from './doll';
import { Pix } from './Pix';
import { flipX, teamed, tint } from './mw';
import type { FrameSet, MWFrames } from './mwUnits';

const INK = 0x171717;
const WOOD = [0x3a2c1e, 0x5a4532, 0x75604a, 0x8e7a60];
/** Bronze gone dark with handling, lit along the top of the barrel. */
const BRONZE = [0x3e3020, 0x6a5232, 0x8e7044, 0xb09060];
const IRON = [0x26272a, 0x44474c, 0x62666c, 0x8a8e94];
const TEAM = R.team;
const FLASH = [0xd06a20, 0xf0a040, 0xffe0a0];
const SMOKE = [0x5a5650, 0x7a766e];

const SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
const DIR8: ('down' | 'up' | 'right' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

/**
 * A spoked wheel seen side-on, drawn over what is behind it; `turn` shifts the spokes a half step, `sx`
 * narrows it to an ellipse for the three-quarter views.
 */
function wheel(p: Pix, cx: number, cy: number, r: number, turn: number, sx = 1) {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = Math.floor(cx - r * sx); x <= Math.ceil(cx + r * sx); x++) {
      const d = Math.hypot((x - cx) / sx, y - cy);
      if (d > r + 0.3) continue;
      if (d > r - 1.2) p.set(x, y, x + y < cx + cy ? WOOD[3] : WOOD[1]);
      else if (d < 1.5) p.set(x, y, IRON[3]);
      else {
        const a = Math.atan2(y - cy, (x - cx) / sx) + (turn ? Math.PI / 6 : 0);
        const k = ((a / (Math.PI / 3)) % 1 + 1) % 1;
        // spokes over the dark of the carriage behind
        p.set(x, y, k < 0.18 || k > 0.82 ? WOOD[2] : 0x1e1812);
      }
    }
}

function keg(p: Pix, x: number, y: number) {
  p.rect(x, y, 4, 4, 0x2e2a26);
  p.rect(x, y, 1, 4, 0x46403a);
  p.rect(x, y + 1, 4, 1, IRON[1]);
}

/**
 * Facing right: trail to the left on the ground, barrel over the axle pointing right. Three-quarter on
 * (`tq`), the near wheel narrows to an ellipse and the far one shows behind the carriage (one wheel seen
 * flat under a profile barrel read as a wheel facing the camera).
 */
function side(turn: number, recoil: number, fire: number, tq = false): Pix {
  const p = new Pix(32, 32);
  const ax = 13 - recoil,
    ay = 21;
  if (tq) wheel(p, ax + 4, ay, 6, turn, 0.5);
  // trail and keg
  p.line(ax - 2, ay - 1, 2, 28, WOOD[1]);
  p.line(ax - 2, ay, 3, 28, WOOD[2]);
  p.line(ax - 2, ay + 1, 3, 29, WOOD[1]);
  keg(p, 3, 23);
  // cheek with a team band
  p.rect(ax - 6, ay - 6, 13, 5, WOOD[2]);
  p.rect(ax - 6, ay - 6, 13, 1, WOOD[3]);
  p.rect(ax - 6, ay - 3, 13, 2, TEAM[2]);
  // the barrel: thick bronze tapering to the muzzle, a ring at each end, a knob at the breech
  for (let i = 0; i < 19; i++) {
    const x = ax - 6 + i;
    const t = i < 5 ? 5 : i < 12 ? 4 : 3;
    const y0 = ay - 11 - (i > 9 ? 1 : 0);
    for (let j = 0; j < t; j++) p.set(x, y0 + j, j === 0 ? BRONZE[3] : j === t - 1 ? BRONZE[0] : j === 1 ? BRONZE[2] : BRONZE[1]);
  }
  p.rect(ax - 8, ay - 10, 2, 3, BRONZE[1]);
  p.rect(ax + 12, ay - 13, 1, 5, BRONZE[3]);
  p.rect(ax + 4, ay - 12, 1, 5, BRONZE[3]);
  wheel(p, ax, ay + 2, 7, turn, tq ? 0.55 : 1);
  p.outline(INK);
  if (fire === 1) {
    p.rect(ax + 14, ay - 13, 4, 4, FLASH[1]);
    p.rect(ax + 15, ay - 12, 2, 2, FLASH[2]);
    p.set(ax + 18, ay - 12, FLASH[0]);
    p.set(ax + 15, ay - 14, FLASH[0]);
    p.set(ax + 15, ay - 9, FLASH[0]);
  } else if (fire === 2) {
    p.ellipse(ax + 16, ay - 13, 4, 3, SMOKE[1]);
    p.ellipse(ax + 15, ay - 14, 2, 1, SMOKE[0]);
  }
  return p;
}

/** Facing the viewer: two wheels, the muzzle a dark ring between the cheeks. */
function front(turn: number, recoil: number, fire: number): Pix {
  const p = new Pix(32, 32);
  const cx = 16,
    ay = 21 + recoil;
  for (const wx of [6, 24]) {
    p.rect(wx, ay - 6, 3, 14, WOOD[1]);
    p.rect(wx, ay - 6, 1, 14, WOOD[3]);
    p.set(wx, ay + (turn ? 1 : -1), WOOD[3]);
  }
  p.rect(9, ay - 1, 15, 2, WOOD[1]);
  p.rect(10, ay - 5, 13, 4, WOOD[2]);
  p.rect(10, ay - 3, 13, 2, TEAM[2]);
  p.ellipse(cx, ay - 8, 4, 4, BRONZE[1]);
  p.ellipse(cx - 1, ay - 9, 3, 3, BRONZE[3]);
  p.ellipse(cx, ay - 8, 2, 2, INK);
  p.outline(INK);
  if (fire === 1) p.ellipse(cx, ay - 7, 2, 2, FLASH[2]);
  else if (fire === 2) p.ellipse(cx, ay - 11, 3, 2, SMOKE[1]);
  return p;
}

/** Facing away: the trail toward the viewer, the breech knob over the axle. */
function back(turn: number, recoil: number, fire: number): Pix {
  const p = new Pix(32, 32);
  const ay = 19 - recoil;
  for (const wx of [6, 24]) {
    p.rect(wx, ay - 6, 3, 14, WOOD[1]);
    p.rect(wx + 2, ay - 6, 1, 14, WOOD[3]);
    p.set(wx, ay + (turn ? 1 : -1), WOOD[3]);
  }
  p.rect(10, ay - 1, 13, 2, WOOD[1]);
  p.rect(14, ay, 4, 10, WOOD[2]);
  p.rect(14, ay, 1, 10, WOOD[3]);
  p.rect(10, ay - 5, 13, 4, WOOD[2]);
  p.rect(10, ay - 3, 13, 2, TEAM[2]);
  p.ellipse(16, ay - 7, 4, 3, BRONZE[2]);
  p.set(16, ay - 9, BRONZE[3]);
  keg(p, 18, ay + 6);
  p.outline(INK);
  if (fire === 2) p.ellipse(16, ay - 13, 3, 2, SMOKE[1]);
  return p;
}

function draw(view: 'side' | 'down' | 'up', turn: number, recoil: number, fire: number, tq = false): Pix {
  return view === 'side' ? side(turn, recoil, fire, tq) : (view === 'down' ? front : back)(turn, recoil, fire);
}

/** All frames for the Powder Cart. */
export function powderCartFrames(team: number): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view = D === 'left' || D === 'right' ? 'side' : D;
    const fx = (p: Pix) => teamed(D === 'left' ? flipX(p) : p, team);
    const tq = dir % 2 === 1;
    const row: Pix[] = [];
    for (const s of SETS)
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'idle') row.push(fx(draw(view, 0, 0, 0, tq)));
        else if (s.action === 'walk') row.push(fx(draw(view, i % 2, 0, 0, tq)));
        else if (s.action === 'attack') row.push(fx(draw(view, 0, [0, 1, 1, 0][i], [0, 1, 2, 0][i], tq)));
        else {
          const body = fx(draw(view, 0, 0, 0, tq));
          row.push(i === 0 ? tint(body, 0.92, 14) : tint(body, i === 1 ? 0.85 : 0.6));
        }
      }
    frames.push(row);
  }
  return { frames, w: 32, h: 32, ax: 16, ay: 29, sets: SETS.map((s) => ({ ...s })) };
}

/** The tribute wagon's sacks and coin, and what a camp wagon carries instead: a folded tent and ochre. */
const CAMP_SWAP = new Map<number, number>([
  [0x8a6a3c, 0x4c463a],
  [0xb08850, 0x645c4c],
  [0xd0ac70, 0x7c7260],
  [0xe8c560, 0xb08848],
]);

/** Folded tent canvas and the pennant left standing on a packed camp. */
const ROOF = [0x4c463a, 0x645c4c, 0x7c7260, 0x928874];
const BRASS = [0x7e6030, 0xa08040];

/**
 * A camp wagon: the ox cart with a packed building on it instead of tribute gold. The building's roof
 * still shows, folded flat on top of the load, and its pennant still flies (docs/PARODY.md: a building
 * folded onto wheels).
 */
export function campWagonFrames(m: MWFrames): MWFrames {
  const swap = (p: Pix) => {
    const q = p.clone();
    let x0 = 99,
      x1 = -1,
      y0 = 99;
    for (let i = 0; i < q.px.length; i++) {
      const v = q.px[i];
      const to = v ? CAMP_SWAP.get(v & 0xffffff) : undefined;
      if (to === undefined) continue;
      q.px[i] = (v & ~0xffffff) | to;
      const x = i % q.w,
        y = Math.floor(i / q.w);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
    }
    // nothing of the load shows from here (a facing where the ox hides it): leave the cart as it is
    if (x1 < 0 || y0 < 4) return q;
    // the folded roof: a flat slab of canvas over the load, lit along its top, its ridge seam showing
    const l = Math.max(1, x0 - 1),
      r = Math.min(q.w - 2, x1 + 1);
    // above whatever already stands over the load (the team cloth must still show)
    let sy = y0;
    for (let y = 0; y < y0 && sy === y0; y++) for (let x = l; x <= r; x++) if (q.has(x, y)) sy = Math.min(sy, y);
    const top = Math.max(9, sy - 3);
    for (let x = l; x <= r; x++) {
      q.set(x, top, ROOF[3]);
      q.set(x, top + 1, (x - l) % 4 === 1 ? ROOF[0] : ROOF[2]);
      q.set(x, top + 2, ROOF[1]);
    }
    for (let x = l - 1; x <= r + 1; x++) {
      q.set(x, top - 1, INK);
      if (!q.has(x, top + 3)) q.set(x, top + 3, INK);
    }
    for (let y = top; y <= top + 2; y++) {
      q.set(l - 1, y, INK);
      q.set(r + 1, y, INK);
    }
    // and its pennant, still flying
    // (a shorter pole where the frame's top would clip the flag)
    const px = l + 1,
      fy = Math.max(1, top - 7);
    for (let y = fy; y < top - 1; y++) q.set(px, y, WOOD[1]);
    q.set(px, fy - 1, BRASS[1]);
    for (let i = 1; i <= 3; i++) q.set(px + i, fy, BRASS[1]);
    for (let i = 1; i <= 2; i++) q.set(px + i, fy + 1, BRASS[0]);
    return q;
  };
  return { ...m, frames: m.frames.map((r) => r.map(swap)) };
}
