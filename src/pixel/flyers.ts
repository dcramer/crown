/**
 * The air units, drawn procedurally: a winged mount with a rider, wings spread and beating through
 * the walk frames (the art pack's dragons read as lumps with folded wings at this size). One body
 * plan for every faction, told apart by colour and head: the Lionguard's grey hawk with a hooked
 * beak, the Tuskborn's ember-bellied drake, the Thornwild's moss drake, the Rimebound's frost drake.
 *
 * Drawn on a 32px cell like the other mounts, ink-outlined, then shrunk to three-quarters with the
 * rest (mwUnits.ts). Team colour is the saddle cloth and the rider's plume, in the doll team ramp.
 */
import type { Faction } from '../core/defs';
import { Pix } from './Pix';
import { R } from './doll';
import { flipX, teamed, tint } from './mw';
import { FRAMES, type MWFrames } from './mwUnits';

const C = 32;
const INK = 0x171717;
type Kind = { body: number[]; wing: number[]; head: number[]; beak: number[]; belly: number[]; style?: 'feather' | 'leather' | 'moth' };
// warm ramps stay under the red→team swap's test (r ≤ 1.45 g), so no feather turns team colour
const KIND: Partial<Record<Faction, Kind>> = {
  crown: { body: [0x3a3428, 0x5a5040, 0x7e7258, 0xa09474], wing: [0x2e2a22, 0x4e4838, 0x6e6650, 0x8e866c], head: R.bone, beak: [0x6a5424, 0x9a7c34], belly: [0x6e6650, 0x8e866c], style: 'feather' },
  horn: { body: [0x3a2a1c, 0x54402c, 0x6e563c, 0x8a6e4e], wing: [0x2a2018, 0x443426, 0x5e4a36, 0x786048], head: [0x3a2a1c, 0x54402c, 0x6e563c, 0x8a6e4e], beak: R.bone, belly: [0xc8902c, 0xe8b040], style: 'leather' },
  // bark-brown wings and a dark mossy body: in olive it sat on the olive grass and vanished
  wild: { style: 'moth', body: [0x1e2618, 0x2c3622, 0x3a4630, 0x4c5a3c], wing: [0x2e2418, 0x463626, 0x5e4a34, 0x786048], head: [0x2c3622, 0x3a4630, 0x4c5a3c, 0x627048], beak: R.bone, belly: [0x8a9070, 0xa6aa88] },
  // the Rimebound's frost drake: bone-grey hide, frost-violet wings (low saturation, past the team hues)
  rime: { body: [0x44444e, 0x62626e, 0x84848e, 0xa6a6ae], wing: [0x34304a, 0x4a4466, 0x645c82, 0x80789e], head: R.bone, beak: R.bone, belly: [0x84848e, 0xa6a6ae] },
};

/** Wing tip height (relative to the back) for a beat phase 0..3: raised, level, swept down, level. */
const BEAT = [-12, -5, 7, -4];

/** A broad wing: shoulder (front root), tip, trailing root; lit leading edge, a dark rib, a pale fringe. */
function wingPoly(p: Pix, root: [number, number], tip: [number, number], back: [number, number], k: Kind, dark = false) {
  const w = dark ? k.wing.map((c) => c) : k.wing;
  // the moth: two pairs of rounded wings, fore and hind, not a pointed blade
  if (k.style === 'moth') {
    const fx = Math.round((root[0] + tip[0]) / 2),
      fy = Math.round((root[1] + tip[1]) / 2);
    const rx = Math.max(3, Math.abs(tip[0] - root[0]) / 2 + 1),
      ry = Math.max(2.5, Math.abs(tip[1] - root[1]) / 2 + 1.5);
    p.ellipse(fx, fy, rx, ry, dark ? w[0] : w[2]);
    p.ellipse(Math.round((root[0] + back[0]) / 2), Math.round((root[1] + back[1]) / 2) + 2, rx * 0.6, ry * 0.7, dark ? w[0] : w[1]);
    if (!dark) {
      p.set(fx, fy, R.bone[2]);
      p.set(fx + 1, fy, R.team[2]);
    }
    return;
  }
  // the drake: a bat's wing, membrane stretched between three finger spokes to a scalloped edge
  if (k.style === 'leather') {
    const f2: [number, number] = [Math.round(tip[0] * 0.6 + back[0] * 0.4), Math.round(tip[1] * 0.6 + back[1] * 0.4) + 3];
    const f3: [number, number] = [Math.round(tip[0] * 0.25 + back[0] * 0.75), Math.round(tip[1] * 0.25 + back[1] * 0.75) + 3];
    p.poly([root, tip, f2], dark ? w[0] : w[1]);
    p.poly([root, f2, f3], dark ? w[0] : w[2]);
    p.poly([root, f3, back], dark ? w[0] : w[1]);
    for (const f of [tip, f2, f3]) p.line(root[0], root[1], f[0], f[1], dark ? w[1] : R.bone[0]);
    p.line(root[0], root[1] + 1, tip[0], tip[1] + 1, dark ? w[0] : w[2]);
    if (!dark) {
      const bx = Math.round(root[0] + (tip[0] - root[0]) * 0.3),
        by = Math.round(root[1] + (tip[1] - root[1]) * 0.3);
      p.rect(bx - 1, by + 1, 2, 2, R.team[2]);
    }
    return;
  }
  const mid: [number, number] = [Math.round((tip[0] + back[0]) / 2), Math.round((tip[1] + back[1]) / 2) + (tip[1] < root[1] ? 3 : -3)];
  p.poly([root, tip, mid, back], dark ? w[0] : w[1]);
  // a doubled leading edge, so a wing seen level is still 2px thick (at 1px it flickered to nothing)
  p.line(root[0], root[1], tip[0], tip[1], dark ? w[1] : w[3]);
  p.line(root[0], root[1] + 1, tip[0], tip[1] + 1, dark ? w[0] : w[2]);
  p.line(root[0], root[1], mid[0], mid[1], w[0]);
  p.line(tip[0], tip[1], mid[0], mid[1], dark ? w[1] : w[2]);
  // each faction's wing by its edge: notched primaries (hawk), finger bones and a scalloped trailing
  // edge (drake), a pale eye-spot (moth); the same plan for all three read as one creature
  if (k.style === 'feather') {
    const dx = Math.sign(tip[0] - root[0]) || -1;
    for (let f = 1; f <= 3; f++) p.line(tip[0], tip[1] + f, tip[0] - dx * (2 + f), tip[1] + f + 1, w[2]);
  } else if (k.style === 'leather') {
    p.line(root[0], root[1], Math.round((tip[0] * 2 + back[0]) / 3), Math.round((tip[1] * 2 + back[1]) / 3) + 2, R.bone[0]);
    for (let t = 0.3; t < 0.9; t += 0.3) p.clear(Math.round(mid[0] + (back[0] - mid[0]) * t), Math.round(mid[1] + (back[1] - mid[1]) * t));
  } else if (k.style === 'moth' && !dark) {
    const ex = Math.round((tip[0] + mid[0] + back[0]) / 3),
      ey = Math.round((tip[1] + mid[1] + back[1]) / 3);
    p.set(ex, ey, R.bone[2]);
    p.set(ex + 1, ey, R.bone[1]);
  }
  // a team band across the inner wing: the side reads from above, not just from the rider's plume
  if (!dark) {
    const bx = Math.round(root[0] + (tip[0] - root[0]) * 0.35),
      by = Math.round(root[1] + (tip[1] - root[1]) * 0.35);
    p.line(bx, by, bx + Math.sign(back[0] - root[0]) * 2, by + 2, R.team[2]);
    p.line(bx + 1, by, bx + 1 + Math.sign(back[0] - root[0]) * 2, by + 2, R.team[1]);
  }
}

/** Profile, facing right. */
function side(k: Kind, f: Faction, beat: number, lunge: number): Pix {
  const p = new Pix(C, C);
  const cy = 18;
  // far wing first, a shade darker
  const t = BEAT[beat];
  wingPoly(p, [17, cy - 2], [10, cy - 2 + Math.round(t * 0.8)], [13, cy], k, true);
  // tail
  p.line(9, cy, 2, cy + 2, k.body[1]);
  p.line(9, cy + 1, 3, cy + 3, k.body[0]);
  if (f === 'crown') for (let i = 0; i < 3; i++) p.line(4, cy + 2, 1, cy + i, k.wing[2]);
  // body: lit back, pale belly
  p.ellipse(15, cy, 7, 4, k.body[2]);
  p.ellipse(15, cy - 2, 6, 1.6, k.body[3]);
  p.ellipse(15, cy + 2.5, 5, 1.3, k.belly[0]);
  // tucked legs
  p.rect(13, cy + 3, 1, 2, k.body[0]);
  p.rect(17, cy + 3, 1, 2, k.body[0]);
  // neck and head, lunging forward on the strike
  const hx = 27 + lunge,
    hy = cy - 5 + Math.round(lunge / 2);
  p.line(20, cy - 1, hx - 1, hy + 1, k.body[2]);
  p.line(20, cy, hx - 1, hy + 2, k.body[1]);
  p.ellipse(hx, hy, 2.5, 2, k.head[2]);
  p.set(hx - 1, hy - 1, k.head[3]);
  p.set(hx + 1, hy - 1, INK); // eye
  // beak (hawk) or snout with a bone tooth (drakes)
  if (f === 'crown') {
    p.rect(hx + 2, hy, 2, 1, k.beak[1]);
    p.set(hx + 3, hy + 1, k.beak[0]);
  } else {
    p.rect(hx + 2, hy, 2, 2, k.head[1]);
    p.set(hx + 3, hy + 1, k.beak[1]);
    // horns back from the brow
    p.line(hx - 1, hy - 2, hx - 3, hy - 4, R.bone[1]);
  }
  // the rider: a team saddle cloth over the back and a helmed head with a team plume
  p.rect(13, cy - 4, 5, 2, R.team[2]);
  p.rect(13, cy - 4, 5, 1, R.team[3]);
  p.rect(14, cy - 8, 3, 4, R.steel[2]);
  p.set(14, cy - 8, R.steel[3]);
  p.rect(15, cy - 10, 1, 2, R.team[1]);
  // near wing over the body
  wingPoly(p, [18, cy - 2], [5, cy - 2 + t], [12, cy], k);
  p.outline(INK);
  return p;
}

/** Head-on (down) or from behind (up): wings spread either side, beating. */
function front(k: Kind, f: Faction, beat: number, back: boolean): Pix {
  const p = new Pix(C, C);
  const cy = 18,
    cx = 16;
  const t = BEAT[beat];
  // tips raised (a dihedral) and the span short of the cell, so a flight in line leaves gaps between wings
  for (const s of [-1, 1]) wingPoly(p, [cx + s * 3, cy - 1], [cx + s * 13, cy - 3 + Math.round(t * 0.7)], [cx + s * 5, cy + 3], k);
  p.ellipse(cx, cy + 1, 4, 4.5, k.body[2]);
  p.ellipse(cx - 1, cy - 1, 2.5, 2.5, k.body[3]);
  // heads and tails by kind, so the three read apart head-on and from behind, not only in profile
  if (back) {
    if (k.style === 'feather') p.poly([[cx - 4, cy + 9], [cx + 4, cy + 9], [cx, cy + 4]], k.wing[2]); // a fanned tail
    else if (k.style === 'leather') {
      p.line(cx, cy + 5, cx, cy + 11, k.body[1]); // a long tail with a barb
      p.rect(cx - 1, cy + 11, 3, 1, R.bone[1]);
      p.set(cx, cy + 12, R.bone[1]);
    } else p.ellipse(cx, cy + 6, 1.5, 2.5, k.body[1]); // the moth's short abdomen
  } else {
    p.ellipse(cx, cy - 3, k.style === 'moth' ? 3 : 2.5, 2, k.head[2]);
    p.set(cx - 1, cy - 3, INK);
    p.set(cx + 1, cy - 3, INK);
    if (k.style === 'feather') {
      // a hooked amber beak
      p.rect(cx - 1, cy - 1, 2, 1, k.beak[1]);
      p.set(cx, cy, k.beak[0]);
    } else if (k.style === 'leather') {
      // a bony snout and horns swept up from the brow
      p.rect(cx - 1, cy - 1, 2, 2, k.head[1]);
      p.line(cx - 2, cy - 4, cx - 4, cy - 7, R.bone[1]);
      p.line(cx + 2, cy - 4, cx + 4, cy - 7, R.bone[1]);
    } else {
      // two curled antennae, no beak
      p.line(cx - 1, cy - 5, cx - 3, cy - 8, k.wing[3]);
      p.line(cx + 1, cy - 5, cx + 3, cy - 8, k.wing[3]);
      p.set(cx - 4, cy - 8, k.wing[3]);
      p.set(cx + 4, cy - 8, k.wing[3]);
    }
  }
  // rider: a helm over a team chest block (a bare spike read as the mount's beak)
  p.rect(cx - 2, cy + (back ? -2 : 0), 4, 2, R.team[2]);
  p.rect(cx - 1, cy - (back ? 5 : 6), 3, 2, R.team[2]);
  p.rect(cx - 1, cy - (back ? 8 : 9), 3, 3, R.steel[2]);
  p.set(cx - 1, cy - (back ? 8 : 9), R.steel[3]);
  p.rect(cx, cy - (back ? 10 : 11), 1, 2, R.team[1]);
  p.outline(INK);
  return p;
}

const DIR8: ('down' | 'right' | 'up' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

/** Brought down: squashed flat onto the ground line, not turned on end (a turned flyer stood up like a bush). */
function downed(src: Pix, pool: boolean): Pix {
  const out = new Pix(src.w, src.h);
  const foot = src.h - 4;
  if (pool) out.ellipse(src.w / 2, foot, 9, 1.6, 0x40201a);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const v = src.px[y * src.w + x];
      if (!v) continue;
      const ny = foot - Math.round((src.h - 1 - y) * 0.35);
      out.set(x, ny, v & 0xffffff);
    }
  return tint(out, pool ? 0.76 : 0.85);
}

export function flyerFrames(f: Faction, team: number): MWFrames {
  // (factions without their own flyer art take the hawk)
  const k = KIND[f] ?? KIND.crown!;
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const draw = (beat: number, lunge = 0) => {
      const p = D === 'down' || D === 'up' ? front(k, f, beat, D === 'up') : side(k, f, beat, lunge);
      return teamed(D === 'left' ? flipX(p) : p, team);
    };
    const hover = draw(1);
    const row: Pix[] = [];
    for (const s of FRAMES)
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'idle') row.push(hover);
        else if (s.action === 'walk') row.push(draw(i % 4));
        else if (s.action === 'attack') row.push(draw([1, 0, 2, 2][i], [0, 0, 2, 1][i]));
        else row.push(i === 0 ? tint(hover, 0.92, 14) : downed(hover, i === 2));
      }
    frames.push(row);
  }
  return { frames, w: C, h: C, ax: C / 2, ay: C - 4, sets: [...FRAMES] };
}
