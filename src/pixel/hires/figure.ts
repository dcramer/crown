/**
 * Bake-off route B: the 16 px-per-world-unit paper doll's layout (the live figure() in dollUnits.ts, at
 * twice the density). A 4×4-world-unit cell, the feet 0.75 above its bottom; the eight headings as the
 * live dolls do them (front, back, profile, and the diagonals as the profile's legs under a three-quarter
 * body); idle, a four-step walk, a windup and a strike, a kneel and a fall.
 */
import { Doll, part, type Mats, type Part } from '../doll';
import { Pix } from '../Pix';
import { flipX, teamed, tint } from '../mw';

export const HI_PPU = 16;
export const HI_CELL = { w: 4, h: 4, foot: 0.75 };
const W = HI_CELL.w * HI_PPU,
  H = HI_CELL.h * HI_PPU,
  F = H - HI_CELL.foot * HI_PPU,
  CX = W / 2;

export interface HiSpec {
  mats: Mats;
  headF: Part;
  headS: Part;
  headB: Part;
  torsoF: Part;
  torsoS: Part;
  torsoB: Part;
  /** Three-quarter front, drawn (else the front sliced). */
  torsoQ?: Part;
  skirtF?: Part;
  skirtS?: Part;
  arm: Part;
  legsF: Part;
  legsS: Part[];
  /** Rest, windup, strike; each anchored at the grip. */
  weapon: [Part, Part, Part];
  /** Columns between the hands and the body's centre, front view. */
  reach?: number;
}

type View = 'down' | 'up' | 'side';

/** The front legs with one leg's shin and boot raised two rows (a step). */
function lifted(p: Part, left: boolean): Part {
  const mid = Math.floor(p.rows[0].length / 2);
  const rows = p.rows.map((r, j) => {
    if (j < 4) return r;
    const src = p.rows[j + 2] ?? '.'.repeat(r.length);
    return left ? src.slice(0, mid) + r.slice(mid) : r.slice(0, mid) + src.slice(mid);
  });
  return part(p.ax, p.ay, ...rows);
}
/** A front or back body seen three-quarter on: its far four columns cut away. */
function threeQuarter(p: Part): Part {
  return part(p.ax - 4, p.ay, ...p.rows.map((r) => r.slice(4)));
}

export function hiFigure(s: HiSpec, view: View, act: 'idle' | 'walk' | 'attack', frame: number, turn?: 'down' | 'up'): Pix {
  const d = new Doll(W, H);
  const m = s.mats;
  const walk = act === 'walk' ? frame % 4 : 0;
  const bob = act === 'walk' && walk % 2 === 1 ? 1 : 0;
  const prof = view === 'side';
  const legs = prof ? s.legsS[walk] : walk === 1 ? lifted(s.legsF, true) : walk === 3 ? lifted(s.legsF, false) : s.legsF;
  const legY = F - (legs.rows.length - 1);
  const torsoY = legY - s.torsoF.rows.length + bob;
  const handY = torsoY + 10;
  const r = s.reach ?? 10;
  const swing = act === 'attack' ? Math.min(2, frame) : 0;
  const weapon = s.weapon[swing];
  const torso = prof ? (turn ? (turn === 'down' && s.torsoQ ? s.torsoQ : threeQuarter(turn === 'down' ? s.torsoF : s.torsoB)) : s.torsoS) : view === 'down' ? s.torsoF : s.torsoB;
  // three-quarter on at rest, the weapon is carried on the far side, behind the body (in front, it covered
  // the tabard and a diagonal unit carried no team colour)
  const behind = !!turn && swing === 0;
  if (prof && behind) d.put(weapon, CX - 5, handY, m, 0.5, false);
  const head = prof ? (turn === 'down' ? s.headF : turn === 'up' ? s.headB : s.headS) : view === 'down' ? s.headF : s.headB;

  // behind the body: from the back, the weapon; in profile, the far arm
  // (the windup is heaved in toward the head, front and back: from the far hand, a big axe ran off the cell)
  const lift = swing === 1 ? 6 : 0;
  if (view === 'up') d.put(weapon, CX + r - lift, handY, m, 0, true);
  d.put(legs, CX, legY, m, 1);
  const skirt = prof ? s.skirtS : s.skirtF;
  if (skirt) d.put(skirt, CX + (prof ? 2 : 0), legY, m, 2);
  if (prof) d.put(s.arm, CX - 3, handY, m, 2.5);
  else {
    // the arms hang beside the body, their tops under the pauldrons
    d.put(s.arm, CX - r, handY, m, 3);
    d.put(s.arm, CX + r, handY, m, 3.5);
  }
  d.put(torso, CX + (prof && turn ? -1 : 0), torsoY, m, 4);
  d.put(head, CX + (prof ? 1 : 0), torsoY + 1, m, 5);
  if (prof) {
    // the weapon arm in front, the weapon in its hand: at rest blade forward, the windup back over the
    // shoulder, the strike chopped forward and down
    d.put(s.arm, CX + 3, handY, m, 6);
    if (!behind) d.put(weapon, CX + 4, handY, m, 7, swing === 0);
  } else if (view === 'down') d.put(weapon, CX - r + lift, handY, m, 7);
  return d.render({ volume: true });
}

/** Struck: down on his knees (the body sinks over folded legs). */
function kneel(p: Pix): Pix {
  const out = new Pix(p.w, p.h);
  const knee = F - 3;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const v = p.px[y * p.w + x];
      if (!v) continue;
      if (y >= knee) out.px[y * p.w + x] = v;
      else if (y + 6 < knee) out.px[(y + 6) * p.w + x] = v;
    }
  return out;
}
/** Fallen on his side: the figure laid flat along the ground (turned a quarter, foreshortened), blood under him. */
function fall(p: Pix, pool: boolean): Pix {
  const out = new Pix(p.w, p.h);
  if (pool)
    for (let y = F - 3; y <= F + 1; y++)
      for (let x = CX - 12; x <= CX + 14; x++) {
        const dd = ((x - CX - 1) / 13) ** 2 + ((y - F + 1) / 2.2) ** 2;
        if (dd <= 1 && (x * 7 + y * 3) % 6) out.set(x, y, dd < 0.5 ? 0x5a1410 : 0x3e1a12);
      }
  // a pixel (x, y) of the standing figure lands at: along the ground by its height, up by its offset from centre
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const v = p.px[y * p.w + x];
      if (!v) continue;
      const nx = Math.round(CX - 14 + (F - y)),
        ny = Math.round(F - 1 - (x - CX + 6) * 0.75);
      if (nx >= 0 && ny >= 0 && nx < p.w && ny < p.h) out.px[ny * p.w + nx] = v;
    }
  return out;
}

const DIR8: View[] = ['down', 'side', 'side', 'side', 'up', 'side', 'side', 'side'];
/** Columns of a row of the atlas: idle, walk ×4, windup, strike, strike held, kneel, fallen. */
export const HI_COLS = { idle: 0, walk: 1, raise: 5, strike: 6, die: 8 };

/** Eight rows (the headings as dirOf has them), ten frames each, in the side's colours. */
export function hiFrames(s: HiSpec, team: number): Pix[][] {
  const rows: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const view = DIR8[dir];
    const turn = dir === 1 || dir === 7 ? 'down' : dir === 3 || dir === 5 ? 'up' : undefined;
    const flip = dir > 4;
    const fx = (p: Pix) => teamed(flip ? flipX(p) : p, team);
    const idle = hiFigure(s, view, 'idle', 0, turn);
    const row = [idle, ...[0, 1, 2, 3].map((i) => hiFigure(s, view, 'walk', i, turn)), ...[1, 2, 2].map((i) => hiFigure(s, view, 'attack', i, turn)), tint(kneel(idle), 0.92), tint(fall(idle, true), 0.88)];
    rows.push(row.map(fx));
  }
  return rows;
}
