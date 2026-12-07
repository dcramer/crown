/**
 * The Night Elms' Whisp (docs/factions/thornwild.md): their worker is a soft mote of moonlight, not a
 * person. A glowing orb floating at chest height with a faint trail of motes behind it along its heading,
 * flickering at its crown, its body glowing in its side's colour round a moonlit heart, and two sparks of that colour
 * circling it. (Moonlight through and through, with only the sparks in team colour, it carried no side at 1×.)
 * Drawn per frame on the infantry cell, no ink line: it is a light, and a dark outline made it a ball.
 */
import { Pix } from './Pix';
import { R } from './doll';
import { teamed } from './mw';
import type { MWFrames } from './mwUnits';
import { MOON, MOON_HEART } from './elms/kit';

/** The light, rim → heart: moonlight (elms/kit.ts MOON), silver to its lavender heart, as the Moonwell's pool. */
const L = [MOON[1], MOON[2], MOON[3], MOON[4], MOON_HEART];
const C = 24;
const CX = 12,
  CY = 12;

type Pose = 'idle' | 'walk' | 'attack' | 'die';

/** The orb's body and rim in the side's colour (doll ramp, swapped by `teamed`), dark → lit; its heart stays moonlight. */
const GLOW = [R.team[1], R.team[2], R.team[3]];
/** The heart in its glow: the moon's lavender heart, the one lavender on it. */
const HEART = MOON_HEART;
/**
 * Its trail and the licks off its crown, in the glow's colour too (dark → lit, indexed as L): in the moon's lavender
 * they were the light's own colour, and every step of a steel-blue side sat a ΔE of 12–18 from it (teamcheck).
 */
const TRAIL = [GLOW[0], GLOW[0], GLOW[1], GLOW[2], GLOW[2]];

/**
 * A soft disc: heart, body, rim, and a dithered halo a pixel out (only where nothing brighter is). `side` paints the
 * body and rim in team colour, the heart a small moonlit core.
 */
function orb(p: Pix, cx: number, cy: number, r: number, k = 0, pale = false, side = false) {
  for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++)
    for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
      // lit from the upper left: the heart sits half a pixel up and left of the centre
      const d = Math.hypot(x + 0.5 - cx + 0.4, y + 0.5 - cy + 0.4);
      let i = d <= r * 0.38 ? 4 : d <= r * 0.66 ? 3 : d <= r * 0.9 ? 2 : d <= r + 0.2 ? 1 : d <= r + 1.2 && ((x + y + k) & 1) === 0 ? 0 : -1;
      if (i < 0) continue;
      if (pale) i = Math.min(4, i + 1);
      if (p.has(x, y) && L.indexOf(p.col(x, y)) >= i) continue;
      // (the side's colour runs to a pixel of the heart: round a moonlit core the size of the old one it was a ring
      // too thin to hold the side at 1×)
      if (side && i >= 1 && d > 1.05) p.set(x, y, GLOW[Math.min(2, i - 1)]);
      else p.set(x, y, side && i === 4 ? HEART : L[i]);
    }
}

/**
 * One mote of the trail (or a spark of the death): a pixel, drawn out along (`dx`, `dy`) into a short
 * streak for the bigger ones (a lit cross under a still Whisp read as a sword's hilt).
 */
function mote(p: Pix, x: number, y: number, size: number, i: number, dx = 0, dy = 1, r = L) {
  const put = (k: number, c: number) => {
    // a pixel clear of the cell's edge, where the sprite sealing would ink it
    const px = Math.round(x + dx * k),
      py = Math.round(y + dy * k);
    if (px > 0 && py > 0 && px < C - 1 && py < C - 1 && !p.has(px, py)) p.set(px, py, c);
  };
  put(0, r[i]);
  if (size >= 2) put(-1, r[Math.max(0, i - 1)]);
  if (size >= 3) put(1, r[Math.max(0, i - 2)]);
}

/** A spark in the side's colour: a 2×2 of team cloth, lit at its top. */
function spark(p: Pix, x: number, y: number) {
  x = Math.round(x);
  y = Math.round(y);
  p.set(x, y, R.team[3]);
  p.set(x + 1, y, R.team[2]);
  p.set(x, y + 1, R.team[2]);
  p.set(x + 1, y + 1, R.team[1]);
}

/**
 * One frame. `dir` is the heading (0 south, clockwise through east, as every unit row); the trail runs
 * the other way, squashed for the camera's tilt. `f` steps the walk's bob, the flicker and the sparks' orbit.
 * `laden`, hauling gold home: it rides three pixels higher, its net of ore hung under it near the ground (pixel/haul.ts),
 * and its walk sinks and holds rather than lifts (a laden drift).
 */
function frame(dir: number, pose: Pose, f: number, laden = false): Pix {
  const p = new Pix(C, C);
  const a = (dir * Math.PI) / 4;
  // screen heading: south is down the screen, east is right
  const hx = Math.sin(a),
    hy = Math.cos(a) * 0.7;
  if (pose === 'die') {
    // the light gutters: a pale flare, then it comes apart into motes, then a few dim ones on the ground
    if (f === 0) orb(p, CX, CY + 1, 4.6, 0, true);
    else {
      const n = f === 1 ? 8 : 5;
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2 + 0.4;
        const rr = f === 1 ? 5 + (i % 3) : 3 + (i % 4) * 1.5;
        const x = CX + Math.cos(t) * rr,
          y = f === 1 ? CY + 2 + Math.sin(t) * rr * 0.7 : 20 + Math.sin(t) * 1.2;
        mote(p, x, y, f === 1 && i % 2 === 0 ? 2 : 1, f === 1 ? 2 + (i % 2) : 1 + (i % 2));
      }
    }
    return p;
  }
  // the walk bobs a pixel; the strike draws in, swells, then flares toward the foe
  const bob = pose === 'walk' ? (laden ? [0, 0, 1, 1] : [0, -1, -1, 0])[f] : 0;
  const cy = CY + bob + (laden ? -3 : 0);
  const r = pose === 'attack' ? [3.2, 4.4, 4.8][f] : 3.8;
  // the sparks orbit a quarter turn a frame; the far one goes on first, under the light
  const th = (f * Math.PI) / 2 + 0.6;
  const sp: [number, number, boolean][] = [0, Math.PI].map((o) => [CX + Math.cos(th + o) * (r + 2.6) - 0.5, cy + Math.sin(th + o) * (r + 1) * 0.55 - 0.5, Math.sin(th + o) < 0]);
  for (const [x, y, far] of sp) if (far) spark(p, x, y);
  // the trail: three motes fading behind it, weaving a little (a still Whisp lets fall two, straight down, and so does
  // a laden one: its walk is then paced by its height, not its trail's swing, and the bob slows to a drift)
  const still = pose !== 'walk' || laden;
  const tx = still ? 0 : -hx,
    ty = still ? 1 : -hy;
  const px = -ty,
    py = tx;
  const n = still ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const t = r + 2 + i * (still ? 2 : 2.4);
    const w = still ? 0 : Math.sin(i * 1.7 + f * (Math.PI / 2)) * 0.9;
    mote(p, CX + tx * t + px * w, cy + ty * t + py * w, still ? 1 : n - i, Math.max(0, (still ? 2 : 3) - i), tx, ty, TRAIL);
  }
  orb(p, CX, cy, r, f, false, true);
  // its edge breaks: motes shed off the rim, turning with the frame (a clean round edge read as a lamp, or a ball)
  for (const a0 of [2.3, 3.9, 5.5]) {
    const ang = a0 + f * 0.5;
    const x = Math.round(CX + Math.cos(ang) * (r + 1.8) - 0.5),
      y = Math.round(cy + Math.sin(ang) * (r + 1.6) - 0.5);
    if (!p.has(x, y)) p.set(x, y, TRAIL[2]);
  }
  // the crown flickers: two licks of light off the top, swaying with the frame
  const lick = [-1, 1, 0, -1][f & 3];
  for (const [dx, len] of [[-1 + lick, 2], [1 + lick, 1 + (f & 1)]] as const)
    for (let k = 1; k <= len; k++) if (!p.has(CX + dx, cy - Math.ceil(r) - k + 1)) p.set(CX + dx + (k > 1 ? lick : 0), cy - Math.ceil(r) - k + 1, TRAIL[k === 1 ? 2 : 1]);
  if (pose === 'attack' && f === 2) {
    // the flare: rays of light thrown toward the foe
    for (const s of [-0.5, 0, 0.5]) {
      const ca = Math.cos(s),
        sa = Math.sin(s);
      const rx = hx * ca - hy * sa,
        ry = hx * sa + hy * ca;
      const len = s === 0 ? 4 : 2.5;
      for (let k = 0; k <= len; k++) p.set(Math.round(CX + rx * (r + 1 + k)), Math.round(cy + ry * (r + 1 + k)), L[k < 2 ? 4 : 3]);
    }
  }
  for (const [x, y, far] of sp) if (!far) spark(p, x, y);
  return p;
}

/** The Whisp's frames: idle, walk ×4, attack ×4, die ×3 (8 facings); `laden` for the haul sheet (pixel/haul.ts). */
export function whispFrames(team: number, laden = false): MWFrames {
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const row: Pix[] = [frame(dir, 'idle', 0, laden)];
    for (let i = 0; i < 4; i++) row.push(frame(dir, 'walk', i, laden));
    // drawn in, swelling, the flare as the blow lands, drawn in again (swelling again after the flare, it read as a
    // second blow)
    for (const i of [0, 1, 2, 0]) row.push(frame(dir, 'attack', i, laden));
    for (let i = 0; i < 3; i++) row.push(frame(dir, 'die', i));
    frames.push(row.map((p) => teamed(p, team)));
  }
  return {
    frames,
    w: C,
    h: C,
    ax: C / 2,
    ay: C - 2,
    sets: [
      { action: 'idle', n: 1 },
      { action: 'walk', n: 4 },
      { action: 'attack', n: 4 },
      { action: 'die', n: 3 },
    ],
  };
}
