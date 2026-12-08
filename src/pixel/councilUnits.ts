/**
 * The Supreme Council's wrought (docs/factions/ART-BIBLE.md §4): faceless bots of dressed limestone on verdigris
 * bronze joints, a slot of ley light where a face would be, a squared enamel plate in the side's colour on the chest.
 * Square, symmetrical and chunky: the widest silhouettes at every size class. One builder (`bot`) stands every
 * walking wrought on its legs, swings its arms and stacks its layers, so the roster shares a hand; each unit gives
 * its proportions, its poses and what it carries.
 *
 * Drawn on the council kit (councilKit.ts), in three views (down = facing the camera, side = facing right, up = away),
 * and laid out in the shared unit sheet (idle, walk ×4, attack ×4, die ×3; eight facings).
 */
import type { View } from './doll';
import { Pix, hash2 } from './Pix';
import { buckle, flipX, tint } from './mw';
import { turned } from './flyers';
import { laid } from './elms/rig';
import type { FrameSet, MWFrames } from './mwUnits';
import { BRONZE, LEY, LIME, SLOT, TEAM, VERD, band, block, core, cut, grille, grime, joint, layer, pipe, rod, seam, slot } from './councilKit';

/** `fall` is a walker's death drawn from its parts (frame 0 struck, 1 going down): `lies` in DRAW. */
type Act = 'idle' | 'walk' | 'attack' | 'fall';
type XY = [number, number];

/** Where a bot stands in its frame, for the units' own poses and gear. */
export interface Frame {
  view: View;
  act: Act;
  i: number;
  cx: number;
  foot: number;
  /** The body's box this frame (after the bob). */
  bx: number;
  by: number;
  bw: number;
  bh: number;
  /** Shoulders: A is the weapon arm (the viewer's left head-on, the near arm in profile), B the other. */
  sA: XY;
  sB: XY;
  /** How far the ley is turned down this frame (0 lit … 1 out): at rest it ebbs and returns, a machine humming. */
  dim: number;
  /** A diagonal's turn (1 toward the camera, −1 away, 0 square on). */
  turn: number;
}

export interface Pose {
  /** Where each fist is; null hides that arm (in profile the far arm is behind the body). */
  hA: XY | null;
  hB: XY | null;
}

export interface BotSpec {
  W: number;
  /**
   * The cell's height, when it isn't W: a unit stands as tall as its cell in the rules (stature.ts measures the
   * anchor), so a wrought that needs room to the side for its gear keeps its own height.
   */
  H?: number;
  /** Body: front width, height, top face rows, depth in profile. */
  body: { w: number; h: number; top: number; d: number };
  /** A stepped crown block on top (the bible's "brow" so the top isn't a plain box). */
  /** `up`: rows the head stands clear of the lid (none: it sits on the lid's back row). */
  crown?: { w: number; h: number; d: number; up?: number };
  /**
   * The face slot: width, rows down from the body's top, rows deep; `side`, its rows down in profile, where its brow
   * juts past the leading end and so is part of the outline.
   */
  slot: { w: number; y: number; h: number; side?: number };
  /** The team plate on the chest: width, height, rows down from the top. */
  plate: { w: number; h: number; y: number };
  /** Hip to foot, and each leg's width and half the gap between them; `reach`, how far a foot swings in profile (3). */
  legs: { len: number; w: number; gap: number; reach?: number };
  /**
   * Pauldron size (square), and the fist's size; `plate`: the side's square plate on each pauldron, its size and rows
   * down from the pauldron's top, where the chest carries the works (the Golem's cistern, Ashlar's core) and has no
   * room for it under the slot.
   */
  arm: { pauldron: number; fist: number; w: number; plate?: [number, number] };
  /** Rows the body bobs on the walk's passing frames. */
  bob?: number;
  /** The body's material (dressed limestone; the Colossus is bronze). */
  mat?: number[];
  /** Leave the slot and plate to `dress` (a cockpit, a core). */
  bare?: boolean;
  /** Thighs plated in the side's enamel (the big plated wrought; the line's are verdigris). */
  greaves?: boolean;
  /**
   * The strike's weight, frame by frame (wind-up, strike, impact, recovery): rows the body drops, and in profile
   * pixels it leans toward the foe (negative: a gun's recoil).
   */
  atk?: { bob: number[]; lean: number[] };
  pose: (f: Frame) => Pose;
  /** Gear behind the body (a mortar on the back, a ring behind the shoulders). */
  behind?: (l: Pix, f: Frame, p: Pose) => void;
  /** The gear behind spans the shoulders (a throne's back): turned, it shows whole as head-on, not as in profile. */
  wideBack?: boolean;
  /** Its diagonals painted three-quarters (`box3`): the box turned, its broad face and its near flank both showing. */
  quarter?: boolean;
  /** Gear in front (a maul, a lens, a cannon arm). */
  front?: (l: Pix, f: Frame, p: Pose) => void;
  /** Marks on the body itself after it is drawn (vents, bands, a core). */
  dress?: (l: Pix, f: Frame) => void;
  /** Plates hung from the hips to the ground in place of legs (the Parishield's bell). */
  hem?: (l: Pix, f: Frame) => void;
}

const STEP = [0, 1, 0, -1];
/**
 * At rest a wrought hums: its ley ebbs and returns while its frame eases a row onto its knees and back, so the four
 * frames are four states (lit, ebbing, ebbing and settled, settled) and a standing line never freezes.
 */
const IDLE_BOB = [0, 0, 1, 1];
export const IDLE_DIM = [0, 0.5, 0.5, 0];
/** A blow by default: rear back over the hips, come down through the strike, land low, rise. */
const ATK = { bob: [-1, 0, 1, 0], lean: [-1, 1, 2, 0] };
/**
 * The side's enamel as a block ramp: the team ramp's middle steps only. Its dark steps sat within ΔE 18 of verdigris
 * for a teal side (tools/audit/teamcheck.mjs), so a mass shaded down into them read as patina; its light steps made
 * the enamel the lightest thing on a wrought (round 9).
 */
const ENAMEL = [TEAM[2], TEAM[2], TEAM[3], TEAM[3], TEAM[3], TEAM[3]];
/** A knee: verdigris, worn to bronze only where it catches the light (warm bronze in mass is the Gnash's). */
const KNEE = [VERD[0], VERD[1], VERD[2], BRONZE[3], BRONZE[4]];

/**
 * A verdigris band two rows deep across a lid's lip, worn to bronze along its lit edge, broken over the plate from x0
 * to x1 so the plate hangs from stone (in stone, the long lids sat in the Gnash's and the Empire's colours:
 * tools/audit/palette-split.mjs).
 */
function lip(l: Pix, x: number, y: number, w: number, x0: number, x1: number) {
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < w; i++) if (l.has(x + i, y + j) && (x + i < x0 || x + i > x1)) l.set(x + i, y + j, j ? VERD[i === w - 1 ? 1 : 2] : VERD[i === w - 1 ? 2 : 3]);
}

/**
 * A block's foot in verdigris: its two shadowed rows of stone turned to the patina that gathers there (in stone, the
 * dark warm grey sat in the Gnash's and the Empire's colours: tools/audit/palette-split.mjs).
 */
function patina(l: Pix, x: number, y: number, w: number) {
  for (let j = 0; j < 2; j++) for (let i = 0; i < w; i++) { const c = l.col(x + i, y + j); if (l.has(x + i, y + j) && LIME.includes(c)) l.set(x + i, y + j, VERD[LIME.indexOf(c) > 1 ? 1 : 0]); }
}

/**
 * The side's square enamel plate, the wrought's one team colour: no wider than 1.5× its height or half the face it
 * sits on, below the slot with stone above and on both sides, 8–12.5% of the figure (DISTINCTNESS "At night"); the
 * ramp's middle step, shaded a step down its right edge and foot.
 */
function plate(l: Pix, x: number, y: number, w: number, h: number) {
  // cushioned: its top lit a step, its right edge and foot a step down; a stud sunk at its heart where there is room
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) l.set(x + i, y + j, TEAM[(i === w - 1 && w > 3) || (j === h - 1 && h > 3) ? 2 : j === 0 && h > 2 ? 4 : 3]);
  if (w >= 5 && h >= 4) {
    const cx = x + Math.floor((w - 1) / 2),
      cy = y + Math.floor((h - 1) / 2);
    l.set(cx, cy, TEAM[2]);
    l.set(cx + 1, cy + 1, TEAM[4]);
  }
}

/**
 * One frame of a walking wrought. `turn` (1 toward the camera, −1 away) draws a diagonal: the head-on (or back) body
 * three-quarters on, a little narrower, under the profile's arms and gear moved out to its near shoulder (as the
 * profile, SE, E and NE were one drawing).
 */
export function bot(s: BotSpec, view: View, act: Act, i: number, turn = 0): Pix {
  const W = s.W,
    H = s.H ?? W;
  const p = new Pix(W, H);
  const cx = Math.floor(W / 2);
  const foot = H - 3;
  const hipY = foot - s.legs.len;
  const atk = s.atk ?? ATK;
  const bob = act === 'walk' ? (i % 2 === 1 ? (s.bob ?? 1) : 0) : act === 'attack' ? atk.bob[i] : IDLE_BOB[i];
  const q = view === 'side' ? turn : 0;
  // `side`: the arms and gear in profile; `flat`: the body too
  const side = view === 'side';
  const bodyView: View = q > 0 ? 'down' : q < 0 ? 'up' : view;
  const flat = bodyView === 'side';
  const bw = side ? s.body.d : s.body.w;
  const bh = s.body.h;
  const bx = cx - Math.floor(bw / 2) + (side ? -1 + (act === 'attack' ? atk.lean[i] : 0) : 0);
  const by = hipY + 2 - bh + bob;
  const pa = s.arm.pauldron;
  const shY = by + 2;
  const sA: XY = side ? [bx + Math.floor(bw / 2), shY] : view === 'down' ? [bx - 1, shY] : [bx + bw, shY];
  const sB: XY = side ? [bx + Math.floor(bw / 2) - 1, shY] : view === 'down' ? [bx + bw, shY] : [bx - 1, shY];
  const dim = act === 'idle' ? IDLE_DIM[i] : 0;
  const f: Frame = { view, act, i, cx, foot, bx, by, bw, bh, sA, sB, dim, turn: q };
  const pose0 = s.pose(f);
  // (turned, the profile's reach along the facing foreshortened)
  const pose: Pose = q && s.quarter && pose0.hA ? { ...pose0, hA: [sA[0] + Math.round((pose0.hA[0] - sA[0]) * 0.7), pose0.hA[1]] } : pose0;
  const step = act === 'walk' ? STEP[i % 4] : 0;
  // the body's own box: on a diagonal the head-on width less an eighth, leaning with the blow as the profile does
  const tw = q ? Math.max(bw + 1, Math.round(s.body.w * 0.88)) : bw;
  const tx = q ? cx - Math.floor(tw / 2) + Math.round((act === 'attack' ? atk.lean[i] : 0) * 0.5) : bx;
  const fb: Frame = q ? { ...f, view: bodyView, bx: tx, bw: tw } : f;
  // painted three-quarters: the broad face (the front, or from behind the back) and the near flank side by side,
  // the face toward the facing; together about as wide as head-on, the near shoulder out past the flank and the far
  // one past the face's far edge
  const q3 = s.quarter ? q : 0;
  const fw = Math.round(s.body.w * 0.72),
    fd = Math.round(s.body.d * 0.45);
  const x3 = cx - Math.floor((fw + fd) / 2) + Math.round((act === 'attack' ? atk.lean[i] : 0) * 0.6);
  const nearX = q3 > 0 ? x3 + 1 : x3 + fw + fd - 2,
    farX = q3 > 0 ? x3 + fw + fd - 1 : x3;
  // the profile's arms and gear, out to the near shoulder (the viewer's left toward the camera, a pixel further so a
  // weapon held up stands clear of the chest; away, the viewer's right); what rides on the back keeps to the
  // shoulder, or a colossus's coil stood off on its own
  const back = q3 ? 0 : q ? q * -Math.round((tw - bw) / 2 + 1) : 0;
  const reach = q3 ? nearX - sA[0] : q > 0 ? back - 1 : back;
  const gear = (fn: (l: Pix) => void, dx = reach) => {
    if (!dx) return layer(p, fn);
    const g = new Pix(W, H);
    layer(g, fn);
    p.blit(g, dx, 0);
  };

  // the legs: a verdigris thigh, a bronze knee, a verdigris shin and a broad foot (enamelled thighs ran on into the
  // lid of the wrought in front, and a packed line read as one mass of its colour: round 9; stone shins put the pale
  // block's stone in the Gnash's colours below it too: tools/audit/palette-split.mjs)
  const THIGH = s.greaves ? [TEAM[2], TEAM[3], TEAM[3], TEAM[3]] : VERD;
  const leg = (l: Pix, x: number, lift: number, fwd: number, dark: boolean) => {
    const kneeY = hipY + Math.ceil(s.legs.len * 0.42) - lift;
    const lw = s.legs.w;
    if (flat) {
      const kx = x + Math.round(fwd * 0.5) + 1;
      rod(l, x, hipY, kx, kneeY, Math.max(2, lw - 1), dark ? THIGH.slice(0, 3) : THIGH);
      block(l, kx - Math.floor(lw / 2) + Math.round(fwd * 0.5), kneeY + 1, lw, foot - kneeY - 1 - lift, 1, dark ? VERD.slice(0, 3) : VERD);
      l.rect(kx - Math.floor(lw / 2) + fwd - 1, foot - lift, lw + 3, 1, dark ? LIME[0] : VERD[1]);
      joint(l, kx, kneeY, 1.6, dark ? KNEE.slice(0, 3) : KNEE);
    } else {
      pipe(l, x, hipY, kneeY, Math.max(1, lw / 2 - 0.5), THIGH);
      block(l, x - Math.floor(lw / 2), kneeY + 1, lw, foot - kneeY - 1 - lift, 1, VERD);
      l.rect(x - Math.floor(lw / 2) - 1, foot - lift, lw + 2, 1, VERD[1]);
      l.rect(x - Math.floor(lw / 2), foot - lift, lw, 1, VERD[2]);
      joint(l, x - 0.5 + (lw % 2) * 0.5, kneeY, Math.max(1.2, lw / 2 - 0.3), KNEE);
    }
  };
  const arm = (l: Pix, sh: XY, h: XY | null, dark: boolean) => {
    if (!h) return;
    rod(l, sh[0], sh[1] + 1, h[0], h[1], s.arm.w, dark ? VERD.slice(0, 3) : VERD);
    const fs = s.arm.fist;
    block(l, h[0] - Math.floor(fs / 2), h[1] - 1, fs, fs, 1, dark ? LIME.slice(0, 4) : LIME);
  };
  const pauldron = (l: Pix, sh: XY, dark: boolean) => {
    const w = pa;
    const x = side ? sh[0] - Math.floor(w / 2) : sh[0] < cx ? sh[0] - pa + 2 : sh[0] - 1;
    // dressed stone capped pale over a verdigris face (enamelled, the shoulders wrapped the block in the side's
    // colour and a crowd read as a blue machine at night: DISTINCTNESS "At night"; in stone, the pale wrought sat in
    // the Gnash's colours: tools/audit/palette-split.mjs); the bronze Colossus keeps its enamelled ones
    if (s.mat) block(l, x, sh[1] - 2, w, w, 2, dark ? TEAM.slice(0, 4) : TEAM);
    else {
      block(l, x, sh[1] - 2, w, w, 2, dark ? LIME.slice(0, 5) : LIME);
      for (let j = 2; j < w; j++) for (let i = 0; i < w; i++) if (l.has(x + i, sh[1] - 2 + j)) l.set(x + i, sh[1] - 2 + j, VERD[(i === w - 1 || j === w - 1 ? 1 : 2) - (dark ? 1 : 0)]);
    }
    if (s.mat || w > 5) band(l, x, sh[1] + (s.mat ? 1 : 3), w, 3);
  };
  // the side's square plate on a pauldron, to its outer edge, in a layer over the pauldrons
  const shoulderPlate = (l: Pix, sh: XY, dark: boolean) => {
    const [k, dy] = s.arm.plate!,
      y = sh[1] - 2 + dy;
    const x = side ? sh[0] - Math.floor(pa / 2) + ((pa - k) >> 1) : sh[0] < cx ? sh[0] - pa + 2 : sh[0] - 1 + pa - k;
    if (dark) l.rect(x, y, k, k, TEAM[2]);
    else plate(l, x, y, k, k);
  };

  // (turned, what rides on the back leans with the facing, foreshortened: its profile drawing over a narrower box)
  const fr3: Frame = { ...f, bx: x3 + Math.floor((fw + fd) / 2) - Math.round(s.body.d * 0.35), bw: Math.round(s.body.d * 0.7) };
  // (a throne's back spans the turned box whole, as head-on: over the narrow profile box its two posts closed into a cap)
  if (s.behind) q3 ? layer(p, (l) => s.behind!(l, s.wideBack ? { ...fb, bx: x3, bw: fw + fd } : fr3, pose)) : s.wideBack && q ? layer(p, (l) => s.behind!(l, fb, pose)) : gear((l) => s.behind!(l, f, pose), back);
  if (s.hem) {
    if (side) gear((l) => arm(l, sB, pose.hB, true));
    if (q) layer(p, (l) => pauldron(l, [q > 0 ? tx + tw : tx - 1, shY], true));
    layer(p, (l) => s.hem!(l, fb));
  } else if (flat) {
    // far leg, far arm, then the body, then the near leg and arm
    layer(p, (l) => leg(l, cx - 1, step < 0 ? 1 : 0, -step * (s.legs.reach ?? 3), true));
    layer(p, (l) => arm(l, sB, pose.hB, true));
  } else {
    if (side) gear((l) => arm(l, sB, pose.hB, true));
    // turned, the far shoulder's pauldron shows past the body's far edge, in shade
    if (q) {
      const far: XY = [q3 ? farX : q > 0 ? tx + tw : tx - 1, shY];
      layer(p, (l) => pauldron(l, far, true));
      if (s.arm.plate) layer(p, (l) => shoulderPlate(l, far, true));
    }
    // (turned, the stride carries each foot forward or back past the other)
    if (q3) {
      // the far leg in shade under the face, the near one under the flank's corner; the near foot forward on the step
      const mid = x3 + Math.floor((fw + fd) / 2),
        lg = Math.floor(s.legs.gap * 0.72);
      layer(p, (l) => leg(l, mid + q3 * lg - (q3 > 0 ? 1 : 0) - Math.round(step * 1.5), step < 0 ? 1 : 0, 0, true));
      layer(p, (l) => leg(l, mid - q3 * lg - (q3 > 0 ? 0 : 1) + Math.round(step * 1.5), step > 0 ? 1 : 0, 0, false));
    } else {
      const gap = q ? Math.max(2, Math.round(s.legs.gap * 0.8)) : s.legs.gap;
      layer(p, (l) => {
        leg(l, cx - gap + (q ? step : 0), step > 0 ? 1 : 0, 0, false);
        leg(l, cx + gap - 1 + (tw % 2) - (q ? step : 0), step < 0 ? 1 : 0, 0, false);
      });
    }
  }
  // turned away, what the arms hold in front is behind the body: only what reaches past it shows
  if (q < 0 && !q3) {
    gear((l) => arm(l, sA, pose.hA, false));
    if (s.front) gear((l) => s.front!(l, f, pose));
  }
  if (q3)
    layer(p, (l) => {
      box3(l, s, x3, by, fw, fd, q3, dim);
      // a wrought that draws its own face (a cockpit, a hatch) draws it on the broad face, as head-on or from behind
      s.dress?.(l, { ...fb, bx: q3 > 0 ? x3 + fd : x3, bw: fw });
    });
  else layer(p, (l) => {
    const bx = tx,
      bw = tw;
    // the hips: a verdigris girdle the legs hang from
    const M = s.mat ?? LIME;
    l.rect(bx + 1, by + bh - 1, bw - 2, 2, VERD[1]);
    block(l, bx, by, bw, bh, s.body.top, M, 2);
    // (the lid's lip is stone, one face with the lid: enamelled, it wrapped the block in the side's colour)
    if (s.crown) {
      const cw = flat ? s.crown.d : s.crown.w;
      block(l, bx + Math.floor((bw - cw) / 2) - (flat ? 1 : 0) + (q > 0 ? 1 : 0), by - s.crown.h + 1 - (s.crown.up ?? 0), cw, s.crown.h, 1, M);
    }
    band(l, bx, by + bh - 3, bw, 3);
    grime(l, bx, by + bh - 5, bw, 4, bw + bh, M);
    if (!s.mat) patina(l, bx, by + bh - 2, bw);
    const sy = by + s.slot.y;
    if (s.bare) {
      // the unit draws its own face
    } else if (bodyView === 'down') {
      // the brow: a lit ledge over the slot, a row of shadow under it
      // (turned toward the camera, the face looks ahead)
      const sx = bx + Math.floor((bw - s.slot.w) / 2) + (q > 0 ? 1 : 0);
      l.rect(sx - 1, sy - 1, s.slot.w + 2, 1, LIME[5]);
      slot(l, sx, sy, s.slot.w, s.slot.h, dim);
      const pw = Math.min(s.plate.w, bw >> 1);
      plate(l, bx + Math.floor((bw - pw) / 2) + (q > 0 ? 1 : 0), by + s.plate.y, pw, s.plate.h);
    } else if (flat) {
      // the slot along the leading end, five wide so it holds as the beacon in profile; the brow juts a pixel past it
      const ys = by + (s.slot.side ?? s.slot.y);
      l.rect(bx + bw - 5, ys - 1, 6, 1, LIME[5]);
      slot(l, bx + bw - 5, ys, 5, s.slot.h, dim);
      l.set(bx + bw, ys - 1, LIME[4]);
      // the plate turned to the flank toward its back, clear of the arm and the near leg, stone round it
      const pw = Math.min(s.plate.w, bw >> 1);
      plate(l, bx + 1, by + s.plate.y, pw, Math.min(s.plate.h, bh - s.plate.y));
    } else {
      // from behind: the chest's plate repeated on the back, a vent grille over it (under it, the plate hid its light)
      const pw = Math.min(s.plate.w, bw >> 1);
      plate(l, bx + Math.floor((bw - pw) / 2), by + s.plate.y + 1, pw, s.plate.h);
      grille(l, bx + 2, Math.max(by + 2, sy), bw - 4);
    }
    s.dress?.(l, fb);
  });
  if (side) {
    if (flat && !s.hem) layer(p, (l) => leg(l, cx, step > 0 ? 1 : 0, step * (s.legs.reach ?? 3), false));
    // (the pauldron over the arm's root: under it, the arm hid its enamelled face)
    gear((l) => {
      if (q >= 0 || q3) arm(l, sA, pose.hA, false);
      pauldron(l, sA, false);
    });
    if (s.arm.plate) gear((l) => shoulderPlate(l, sA, false));
  } else {
    layer(p, (l) => {
      arm(l, sA, pose.hA, false);
      arm(l, sB, pose.hB, false);
      pauldron(l, sA, false);
      pauldron(l, sB, false);
    });
    if (s.arm.plate)
      layer(p, (l) => {
        shoulderPlate(l, sA, false);
        shoulderPlate(l, sB, false);
      });
  }
  if (s.front && (q >= 0 || q3)) gear((l) => s.front!(l, f, pose));
  return p;
}

/**
 * A wrought's body turned three-quarters (`turn` 1 toward the camera, −1 away), its box `fw` across the broad face and
 * `fd` across the near flank from `x`: toward the camera the front on the viewer's right carries the slot and plate,
 * turned away the back on the left its grille; the flank beside it, lit toward the camera and in shade turned away;
 * the corner between them a lit edge.
 */
function box3(l: Pix, s: BotSpec, x: number, by: number, fw: number, fd: number, turn: number, dim: number) {
  const M = s.mat ?? LIME,
    bh = s.body.h,
    w = fw + fd;
  const faceX = turn > 0 ? x + fd : x,
    flankX = turn > 0 ? x : x + fw;
  l.rect(x + 1, by + bh - 1, w - 2, 2, VERD[1]);
  block(l, flankX, by, fd, bh, s.body.top, turn > 0 ? M : M.slice(0, M.length - 1), 2);
  block(l, faceX, by, fw, bh, s.body.top, turn > 0 ? M.slice(0, M.length - 1) : M, 2);
  if (s.crown) {
    const cf = Math.round(s.crown.w * 0.72),
      cd = Math.max(2, Math.round(s.crown.d * 0.45)),
      cx = x + Math.floor((w - cf - cd) / 2),
      cy = by - s.crown.h + 1 - (s.crown.up ?? 0);
    block(l, turn > 0 ? cx : cx + cf, cy, cd, s.crown.h, 1, turn > 0 ? M : M.slice(0, M.length - 1));
    block(l, turn > 0 ? cx + cd : cx, cy, cf, s.crown.h, 1, turn > 0 ? M.slice(0, M.length - 1) : M);
  }
  band(l, x, by + bh - 3, w, 3);
  grime(l, x, by + bh - 5, w, 4, w + bh, M);
  if (!s.mat) patina(l, x, by + bh - 2, w);
  const pw = Math.min(s.plate.w, fw >> 1);
  if (s.bare) return;
  if (turn > 0) {
    // the slot and plate on the face, the brow's ledge jutting a pixel past its far corner
    const sw = Math.round(s.slot.w * 0.72),
      sx = faceX + Math.floor((fw - sw) / 2) + 1,
      sy = by + s.slot.y;
    l.rect(sx - 1, sy - 1, sw + 2, 1, LIME[5]);
    slot(l, sx, sy, sw, s.slot.h, dim);
    plate(l, faceX + Math.floor((fw - pw) / 2) + 1, by + s.plate.y, pw, s.plate.h);
  } else {
    plate(l, faceX + Math.floor((fw - pw) / 2), by + s.plate.y + 1, pw, s.plate.h);
    grille(l, faceX + 2, Math.max(by + 2, by + s.slot.y), fw - 4);
  }
}

// ---------------------------------------------------------------------------
// Frames in the shared layout

/** The 8 headings (0 = south, clockwise via east) to the three drawn views. */
const VIEW8: View[] = ['down', 'side', 'side', 'side', 'up', 'side', 'side', 'side'];
/** A wreck's line on the ground by heading (elms/rig.ts `laid`: 0 east, 90 at the camera; S and N 30° off it), mirrored for the west. */
const LIE = [60, 45, 0, -45, -60, -45, 0, 45];
const SETS: FrameSet[] = [
  { action: 'idle', n: 4 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];
const LEYS = new Set(LEY);

/** The drawn box: first and last rows and columns with anything in them. */
function bounds(p: Pix) {
  let x0 = p.w,
    x1 = -1,
    y0 = p.h,
    y1 = -1;
  for (let i = 0; i < p.px.length; i++)
    if (p.px[i]) {
      const x = i % p.w,
        y = (i / p.w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  return { x0, x1, y0, y1 };
}

/** A drawing tipped over from its feet: its top moved `dx` pixels, each row by its share of the height. */
function lean(src: Pix, dx: number): Pix {
  const { y0, y1 } = bounds(src);
  const out = new Pix(src.w, src.h);
  if (y1 < 0) return out;
  for (let y = y0; y <= y1; y++) {
    const s = Math.round((dx * (y1 - y)) / Math.max(1, y1 - y0));
    for (let x = 0; x < src.w; x++) {
      const v = src.px[y * src.w + x];
      if (v && x + s >= 0 && x + s < src.w) out.px[y * src.w + x + s] = v;
    }
  }
  return out;
}

/** A wreck: its ley gone out (the slot and core dark), slumped toward its feet, stones fallen beside it. */
function wreck(src: Pix, k: number, rubble: boolean): Pix {
  const out = buckle(src, k);
  for (let i = 0; i < out.px.length; i++) if (out.px[i] && LEYS.has(out.px[i] & 0xffffff)) out.px[i] = 0x1000000 | SLOT;
  if (rubble) {
    const { x0, x1, y1 } = bounds(out);
    for (let n = 0; n < Math.round((x1 - x0) / 3); n++) {
      const x = x0 - 2 + Math.floor(hash2(n, out.w, 7) * (x1 - x0 + 4));
      const y = y1 - Math.floor(hash2(n, out.h, 9) * 2);
      if (out.inside(x, y) && !out.px[y * out.w + x]) {
        out.set(x, y, LIME[2]);
        if (out.inside(x + 1, y)) out.set(x + 1, y, LIME[1]);
        if (out.inside(x, y - 1) && !out.px[(y - 1) * out.w + x]) out.set(x, y - 1, LIME[4]);
      }
    }
  }
  return out;
}

/**
 * Its ley bursting out of it as it's struck: the light leaves every slot and core in a spray of sparks up and away
 * from the blow, and what's left goes dark.
 */
function burst(src: Pix, away: number): Pix {
  const out = src.clone();
  const lit: number[] = [];
  for (let i = 0; i < out.px.length; i++)
    if (out.px[i] && LEYS.has(out.px[i] & 0xffffff)) {
      lit.push(i);
      out.px[i] = 0x1000000 | SLOT;
    }
  for (let n = 0; n < lit.length; n += 3) {
    const x = (lit[n] % out.w) + Math.round((hash2(n, 1, 5) * 3 + 1) * away),
      y = ((lit[n] / out.w) | 0) - 1 - Math.floor(hash2(n, 2, 5) * 4);
    if (out.inside(x, y) && !out.px[y * out.w + x]) out.set(x, y, LEY[n % 2 ? 4 : 3]);
  }
  return out;
}

/**
 * What a wrought lies as: its legs gone from under it, its block come down on them and split down the middle, the
 * far half tipped off and away, its slot dark, bronze plates and chips of stone shed round it. (Squashed and sheared
 * whole, it lay like a body, its side's plate a red smear where a man's blood would be.)
 */
function heap(src: Pix, away: number): Pix {
  const body = wreck(src, 1, false);
  const { x0, x1, y0, y1 } = bounds(body);
  const out = new Pix(body.w, body.h);
  if (y1 < 0) return out;
  const cut = y0 + Math.round((y1 - y0 + 1) * 0.6);
  // the legs folded flat under it
  const legs = new Pix(body.w, body.h);
  for (let y = cut; y <= y1; y++) for (let x = 0; x < body.w; x++) legs.px[y * body.w + x] = body.px[y * body.w + x];
  out.blit(buckle(legs, 0.3), 0, 0);
  // the block set down on them, cracked down a ragged line: the near half sags, the far half drops and tips off
  const near = new Pix(body.w, body.h),
    far = new Pix(body.w, body.h);
  const mid = Math.round((x0 + x1) / 2);
  for (let y = y0; y < cut; y++) {
    const c = mid + (hash2(y >> 1, 3, 11) < 0.5 ? 0 : away);
    for (let x = x0; x <= x1; x++) {
      const v = body.px[y * body.w + x];
      if (v && x !== c) ((x - c) * away > 0 ? far : near).px[y * body.w + x] = v;
    }
  }
  const drop = y1 - cut - 1;
  out.blit(buckle(near, 0.8), 0, drop);
  out.blit(lean(buckle(far, 0.65), away * 3), away * 2, drop + 1);
  // what it shed: two bronze plates and its stone, either side
  const yb = Math.min(out.h - 1, y1);
  for (const [dx, c] of [[-3, BRONZE[3]], [x1 - x0 + 3, BRONZE[2]]] as const) {
    const x = x0 + (away > 0 ? dx : x1 - x0 - dx);
    for (let i = 0; i < 3; i++) if (out.inside(x + i, yb) && !out.px[yb * out.w + x + i]) out.set(x + i, yb, i ? c : BRONZE[4]);
  }
  return wreck(out, 1, true);
}

/**
 * A wrought's fall, at once: struck, it pitches back off its feet with its light bursting out of it; then it drops
 * to its knees, still tipping; then it lies a heap of dressed stone. `away` is the way it falls (back from the foe).
 */
function fall(body: Pix, away: number): Pix[] {
  // (a titan tips as far for its height as a wrought does: by the wrought's pixels it barely leaned)
  const { y0, y1 } = bounds(body);
  const k = Math.max(1, (y1 - y0 + 1) / 46);
  return [
    tint(burst(buckle(lean(body, away * 4 * k), 0.9), away), 0.94, 10),
    tint(wreck(lean(body, away * 6 * k), 0.7, true), 0.9),
    tint(heap(lean(body, away * 2 * k), away), 0.8),
  ];
}

/** A flyer's fall: knocked askew with its light gone, dropping, then down in a broken heap. */
function plunge(body: Pix, away: number): Pix[] {
  const drop = (p: Pix, dy: number) => {
    const q = new Pix(p.w, p.h);
    q.blit(p, 0, dy);
    return q;
  };
  return [tint(burst(lean(body, away * 5), away), 0.94, 10), tint(drop(wreck(lean(body, away * 6), 0.75, false), 4), 0.9), tint(drop(wreck(lean(body, away * 6), 0.45, false), 7), 0.78)];
}

/** A flat thing seen from an angle: narrowed about its middle to `k` of its width (whole columns kept, none smeared). */
function edgeways(src: Pix, k: number): Pix {
  const out = new Pix(src.w, src.h);
  const cx = src.w / 2;
  for (let x = 0; x < src.w; x++) {
    const sx = Math.floor(cx + (x + 0.5 - cx) / k);
    if (sx < 0 || sx >= src.w) continue;
    for (let y = 0; y < src.h; y++) out.px[y * src.w + x] = src.px[y * src.w + sx];
  }
  return out;
}

/**
 * A drawn unit in the shared sheet layout: every facing, its hum at rest, its walk, its blow (wind-up, strike, impact,
 * recovery) and its fall.
 */
export function sheetOf(W: number, draw: Draw, o: { ay?: number; air?: boolean; turns?: boolean; flat?: boolean; h?: number; lies?: boolean } = {}): MWFrames {
  const frames: Pix[][] = [];
  const cache = new Map<string, Pix>();
  // the diagonals (1 toward the camera, −1 away): a wrought that `turns` draws its own three-quarter view; a kite
  // (`flat`, edge-on in profile) shows its face or back foreshortened and banked (a torcher's face and back are one
  // drawing, so the bank is what parts SE from NE); a walker or a crawler has its profile turned
  // whole, as the beasts' are (flyers.ts turned)
  const get = (v: View, a: Act, i: number, t: number): Pix => {
    const key = v + a + i + t;
    let q = cache.get(key);
    if (!q) cache.set(key, (q = o.turns ? draw(v, a, i, t) : !t ? draw(v, a, i) : o.flat ? turned(edgeways(get(t > 0 ? 'down' : 'up', a, i, 0), 0.8), t * 0.5) : turned(get(v, a, i, 0), t)));
    return q;
  };
  const falls = new Map<string, Pix[]>();
  for (let dir = 0; dir < 8; dir++) {
    const view = VIEW8[dir];
    const t = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const fx = (q: Pix) => (dir > 4 ? flipX(q) : q);
    // (a flyer never stands: at rest it hangs on its hover)
    const idle = [0, 1, 2, 3].map((i) => fx(get(view, o.air ? 'walk' : 'idle', i, t)));
    const walk = [0, 1, 2, 3].map((i) => fx(get(view, 'walk', i, t)));
    const atk = [0, 1, 2, 3].map((i) => fx(get(view, 'attack', i, t)));
    // falling back from the foe in profile; head-on and from behind, over to one side
    let die = falls.get(view + t);
    if (!die) falls.set(view + t, (die = (o.air ? plunge : fall)(get(view, 'walk', 0, t), view === 'up' ? 1 : -1)));
    if (o.lies) {
      // a walker dies in its facing: struck and going down drawn from its parts, and the wreck on its side along its
      // heading, stone shed round it and no blood (one heap in profile served SE as E)
      const foot = (o.h ?? W) - 3;
      const wrecked = wreck(laid({ plan: wreck(get('side', 'walk', 0, 0), 1, false) }, LIE[dir], foot, null), 1, true);
      frames.push([...idle, ...walk, ...atk, tint(burst(fx(get(view, 'fall', 0, t)), dir > 4 ? 1 : -1), 0.94, 10), tint(fx(get(view, 'fall', 1, t)), 0.9), tint(dir > 4 ? flipX(wrecked) : wrecked, 0.8)]);
    } else frames.push([...idle, ...walk, ...atk, ...die.map(fx)]);
  }
  const H = o.h ?? W;
  return { frames, w: W, h: H, ax: W / 2, ay: o.ay ?? H - 2, sets: SETS.map((s) => ({ ...s })) };
}

// ---------------------------------------------------------------------------
// Gear

/** Fire, for the Torcher's lamp and the Beadle's fuse (fire may be saturated: ART-DIRECTION). */
const FIRE = [0x6a3c18, 0xb8702c, 0xe0a048, 0xf8d878];
/** Ashlar herself: skin, and the verdigris mitre of the Undrunk council. */
const SKIN = [0x6a4a36, 0x947058, 0xb88e6e, 0xd4ae8a];
const verdAt = (v: number) => VERD[Math.max(0, Math.min(4, Math.floor(v * 5)))];

/**
 * A mason's maul: a verdigris haft and a dressed stone head banded in verdigris, from the fist `h` to the head at `to`.
 * (The head is as broad as the wrought's shoulder and squared: at a hammer's size the Mason read as a bot with a
 * stick, and in flat black the maul must break the block's outline on its own.)
 */
function maul(l: Pix, h: XY, to: XY, head: 'up' | 'side' | 'down') {
  rod(l, h[0], h[1], to[0], to[1], 2, VERD);
  const [x, y] = to;
  if (head === 'side') {
    block(l, x - 3, y - 4, 7, 9, 1);
    l.rect(x - 3, y, 7, 1, VERD[2]);
  } else {
    block(l, x - 6, y - 3, 12, 7, 1);
    l.rect(x - 6, y, 12, 1, VERD[2]);
    l.set(x - 6, y, BRONZE[3]);
    l.set(x + 5, y, BRONZE[3]);
  }
}

/**
 * Stone chips thrown up where a blow lands, at (x, y), flying `dir` (1 right, -1 left): flat flakes of dressed stone,
 * squared like everything the Council cuts (single pixels inked round were specks of grit).
 */
function chips(l: Pix, x: number, y: number, dir: number) {
  for (const [dx, dy, c] of [[-3, -1, LIME[4]], [3 * dir, -4, LIME[3]], [-3 * dir, -6, LIME[5]], [4 * dir, -1, LIME[2]]] as const)
    for (let k = 0; k < 2; k++) if (!l.has(x + dx + k, y + dy)) l.set(x + dx + k, y + dy, c);
}

/** A puff of steam or smoke, `r` across, its lit side up and to the left. */
function puff(l: Pix, x: number, y: number, r: number) {
  l.ellipse(x, y, r, r * 0.8, (X, Y, nx, ny) => LIME[Math.max(2, Math.min(5, Math.floor((0.75 - (nx + ny) * 0.3) * 6)))]);
}

/** A muzzle flash of ley, `r` across, a white-green heart and short rays. */
function flash(l: Pix, x: number, y: number, r: number) {
  for (let k = 0; k < 4; k++) {
    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][k];
    for (let t = r; t <= r + 2; t++) l.set(Math.round(x + dx * t), Math.round(y + dy * t), LEY[t === r ? 3 : 2]);
  }
  core(l, x, y, r, r, 2);
}

/** A verdigris barrel from (x0, y0) to its muzzle at (x1, y1), `w` thick, hooped in worn bronze. */
function barrel(l: Pix, x0: number, y0: number, x1: number, y1: number, w: number, bands = 3) {
  rod(l, x0, y0, x1, y1, w, VERD);
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len,
    ny = (x1 - x0) / len;
  for (let k = 1; k <= bands; k++) {
    const t = k / (bands + 1);
    const x = x0 + (x1 - x0) * t,
      y = y0 + (y1 - y0) * t;
    const r = w / 2 + 0.4;
    l.line(Math.round(x - nx * r), Math.round(y - ny * r), Math.round(x + nx * r), Math.round(y + ny * r), BRONZE[2]);
  }
}

/**
 * A muzzle or lens, `r` across, charged by `k` (0 dim … 2 firing): a bronze rim round dark glass, its light one level
 * line across it (a lit disc is a lamp, and lamps are the Gnash's: DISTINCTNESS "The palette against the Gnash").
 */
function lens(l: Pix, x: number, y: number, r: number, k = 0) {
  l.ellipse(x, y, r + 0.8, r + 0.8, (X, Y, nx, ny) => (nx + ny < -0.6 ? BRONZE[3] : VERD[3]));
  l.ellipse(x, y, r, r, SLOT);
  const w = Math.max(1, Math.round(r * 2) - 1);
  l.rect(Math.round(x - w / 2), Math.round(y - 0.5), w, 1, LEY[Math.max(1, Math.min(3, Math.round(1 + k)))]);
}

// ---------------------------------------------------------------------------
// The Mech Mason: the line. An upright block of dressed stone on short, wide-set legs, a slot for a face under a
// stepped brow, a squared team plate, and a mason's maul held forward of the block: in flat black, a block behind a
// maul (DISTINCTNESS "The outline pass": carried upright at its side, the maul vanished into the block's outline).

const MASON: BotSpec = {
  W: 36,
  H: 30,
  quarter: true,
  body: { w: 14, h: 13, top: 2, d: 12 },
  crown: { w: 8, h: 4, d: 7 },
  // (high under the lid, so the plate below it stands square and reaches an eighth of him in every facing)
  slot: { w: 10, y: 2, h: 2, side: 4 },
  plate: { w: 7, h: 8, y: 5 },
  // (a long stride for his pace: at 3 his feet slid half again the ground they drew)
  legs: { len: 8, w: 5, gap: 5, reach: 4 },
  arm: { pauldron: 5, fist: 3, w: 2.4 },
  pose(f) {
    const { view, act, i, sA, sB } = f;
    const sw = act === 'walk' ? STEP[i % 4] : 0;
    // raised back over the shoulder, brought through, driven down, drawn back up
    if (view === 'side') {
      if (act === 'attack') return { hA: ([[-2, -3], [3, -1], [5, 5], [3, 2]] as XY[]).map(([x, y]) => [sA[0] + x, sA[1] + y] as XY)[i], hB: null };
      return { hA: [sA[0] + 4 + sw, sA[1] + 5], hB: null };
    }
    const out = view === 'down' ? -1 : 1;
    if (act === 'attack') {
      const hA: XY = ([[1, -4], [3, 1], [2, 7], [2, 3]] as XY[]).map(([x, y]) => [sA[0] + out * x, sA[1] + y] as XY)[i];
      return { hA, hB: [sB[0] - out * 1, sB[1] + (i === 2 ? 5 : 7)] };
    }
    // the maul's haft in the near fist out past the hip, the head leaning out over the shoulder
    // (the off arm hanging straight: angled in, it stepped the block's far edge)
    return { hA: [sA[0] + out * 3, sA[1] + 8 - Math.max(0, sw)], hB: [sB[0], sB[1] + 7 - Math.max(0, -sw)] };
  },
  front(l, f, p) {
    const h = p.hA!;
    const { view, act, i } = f;
    if (view === 'side') {
      // carried forward and up before the block, its head out past the brow; raised back over the head; swung
      // down in front on the blow
      // (turned, the head reaches further: over the three-quarter box it fell inside the outline)
      if (act !== 'attack') maul(l, h, [h[0] + (f.turn ? -3 : 3), h[1] - (f.turn ? 12 : 11)], 'up');
      // (the swing kept a row under the cell's top: the broad head was cut flat by it)
      else if (i === 0) maul(l, h, [h[0] - 5, h[1] - 7], 'up');
      else if (i === 1) maul(l, h, [h[0] + 8, h[1] - 3], 'side');
      else if (i === 2) {
        maul(l, h, [h[0] + 7, h[1] + 3], 'down');
        // (turned, the chips flew off the box's corner among its feet, and the three were one ragged lump)
        if (!f.turn) chips(l, h[0] + 7, f.foot, 1);
      } else maul(l, h, [h[0] + 7, h[1] - 7], 'side');
      return;
    }
    const out = view === 'down' ? -1 : 1;
    // (the haft upright: leaning out, it was a stair of single pixels down the outline)
    if (act !== 'attack') maul(l, h, [h[0], h[1] - 14], 'up');
    else if (i === 0) maul(l, h, [h[0] - out * 3, h[1] - 8], 'up');
    else if (i === 1) maul(l, h, [h[0] + out * 7, h[1] - 4], 'side');
    else if (i === 2) {
      maul(l, h, [h[0] + out * 6, h[1] + 2], 'down');
      chips(l, h[0] + out * 6, Math.min(f.foot, h[1] + 5), out);
    } else maul(l, h, [h[0] + out * 5, h[1] - 10], 'up');
  },
};

// ---------------------------------------------------------------------------
// The Lobber: mobile artillery. A squat block wider than tall on short legs, no arms, under a short, fat bronze mortar
// on its back pointing up, its round mouth showing (an arm gun read as ranged; a long tube as the Parcival's).

const LOBBER: BotSpec = {
  W: 30,
  quarter: true,
  body: { w: 22, h: 10, top: 2, d: 20 },
  // (the slot under the lid's lip, so the plate below it can stand square on so shallow a face)
  slot: { w: 10, y: 1, h: 2, side: 3 },
  plate: { w: 9, h: 6, y: 4 },
  // (its short legs kick well out from under the hull: at 3 its feet slid two-thirds again the ground they drew)
  legs: { len: 5, w: 6, gap: 7, reach: 5 },
  // (no arms and no pauldrons: their bumps at the shoulders made the squat block a club in flat black)
  arm: { pauldron: 0, fist: 3, w: 2 },
  // it braces, squatting onto its knees, fires, rocking back on the kick, and rises out of its smoke (fired on the
  // frame its shell leaves, the third, as the Parcival's: on the second its flash came a frame before the hit)
  atk: { bob: [1, 2, 2, 0], lean: [0, 0, -1, -1] },
  pose: () => ({ hA: null, hB: null }),
  behind(l, f) {
    const { view, act, i, bx, by, bw, dim } = f;
    // on the shot the tube kicks back into its cradle and the shell's light leaves the muzzle in a flash; then its
    // smoke climbs off the mouth; at rest a thread of steam leaks from it
    const kick = act === 'attack' ? [0, 0, 2, 1][i] : 0;
    const fired = act === 'attack' && i === 2;
    const smoke = act === 'attack' && i === 3;
    // short and fat, nearly upright: tilted a little toward the foe in profile, its mouth a flared ring
    const mx = view === 'side' ? bx + Math.floor(bw / 2) : bx + Math.floor(bw / 2);
    const lean = view === 'side' ? 4 : 0;
    const top = by - 9 + kick,
      run = by + 2 - top;
    const at = (y: number) => Math.round(((by + 2 - y) / run) * lean);
    // (straight up out of the lid, no cradle or collar wider than the tube: those stepped the block's top into a
    // slope, and in flat black the squat block and its mortar were one lump)
    for (let y = top; y <= by + 2; y++) for (let x = -4; x < 4; x++) l.set(mx + x + at(y), y, verdAt(0.62 - (x + 0.5) * 0.09));
    const tx = mx + lean;
    for (const y of [top + 2, by - 1]) l.rect(mx - 4 + at(y), y, 8, 1, VERD[1]);
    // its lip verdigris, worn to bronze along the front edge
    l.ellipse(tx - 0.5, top, 5.6, 2.2, (x, y, nx, ny) => (ny > 0.45 ? BRONZE[3] : VERD[4]));
    l.ellipse(tx - 0.5, top, 3.6, 1.1, view === 'up' ? BRONZE[1] : fired ? LEY[4] : SLOT);
    if (fired) flash(l, tx, top - 4, 2.4);
    if (smoke) puff(l, tx, top - 4, 3);
    if (act === 'idle' && dim) l.set(tx, top - 3 - (i === 2 ? 1 : 0), LIME[4]);
  },
};

// ---------------------------------------------------------------------------
// Parcival: the armoured assault bot. Low and wide, braced on four short legs, under a ley cannon longer than its body,
// level on the centre of its back and pointing out (it was the tallest wrought, the cannon on one arm, and read as
// the Lobber: DISTINCTNESS "The outline pass").

/** A level verdigris barrel from x0 to x1, its top row at y, `w` thick, square-ended, hooped in worn bronze. */
function levelGun(l: Pix, x0: number, x1: number, y: number, w: number, bands = 3) {
  for (let j = 0; j < w; j++) l.rect(Math.min(x0, x1), y + j, Math.abs(x1 - x0) + 1, 1, verdAt(0.88 - (j / Math.max(1, w - 1)) * 0.6));
  for (let k = 1; k <= bands; k++) l.rect(Math.round(x0 + ((x1 - x0) * k) / (bands + 1)), y, 1, w, BRONZE[2]);
}

function parcival(view: View, act: Act, i: number, turn = 0): Pix {
  // (a long, low cell: in the shared square one it stood in the rules as the tallest wrought)
  const W = 44,
    H = 30;
  const p = new Pix(W, H);
  const cx = W / 2;
  const foot = H - 3;
  const atk = act === 'attack';
  // (struck, thrown back on its haunches as by its own shot, its light gone; going down, its legs give and the barrel drops)
  const fall = act === 'fall' ? i : -1;
  const dim = act === 'idle' ? IDLE_DIM[i] : fall === 1 ? 1 : 0;
  // it settles onto its legs to charge, fires and is thrown back on its haunches, then lowers steaming
  const bob = act === 'walk' ? i % 2 : atk ? [1, 1, 0, 0][i] : fall >= 0 ? [0, 4][fall] : IDLE_BOB[i];
  const kick = atk ? [0, 0, 2, 1][i] : fall === 0 ? 3 : 0;
  const k = atk ? [0.8, 1.6, 2, 0.2][i] : fall >= 0 ? [2, 0][fall] : 0.4 - dim * 0.4;
  const fire = atk && i === 2;
  const step = act === 'walk' ? STEP[i % 4] : 0;
  const hipY = foot - 6 + bob;
  const bh = 10;
  const by = hipY + 2 - bh;
  const THIGH = VERD.slice(1);
  // a braced leg set out from the hull: a verdigris thigh and a stone shin, square and upright, on a broad foot
  const leg = (l: Pix, x: number, out: number, lift: number, dark: boolean) => {
    const kx = x + out * 3,
      ky = hipY + 3 - lift;
    block(l, kx - 2, hipY - lift, 4, ky - hipY + 1, 1, dark ? THIGH.slice(0, 3) : THIGH, 0);
    block(l, kx - 2, ky, 4, foot - ky - lift, 1, dark ? LIME.slice(0, 4) : LIME);
    l.rect(kx - 2 - (out < 0 ? 1 : 0), foot - lift, 5, 1, dark ? LIME[0] : VERD[1]);
    l.rect(kx - 2, ky, 4, 1, dark ? BRONZE[1] : BRONZE[3]);
  };
  // the hull: dressed, plated limestone
  const hull = (l: Pix, bx: number, bw: number, gap: [number, number] = [0, -1]) => {
    l.rect(bx + 1, by + bh - 1, bw - 2, 2, VERD[1]);
    block(l, bx, by, bw, bh, 2, LIME, 2);
    lip(l, bx, by + 2, bw, ...gap);
    for (let x = bx + 1; x < bx + bw - 1; x++) if (LIME.includes(l.col(x, by + bh - 5))) l.set(x, by + bh - 5, LIME[1]);
    band(l, bx, by + bh - 3, bw, 3);
    grime(l, bx, by + bh - 5, bw, 4, bw + bh);
    patina(l, bx, by + bh - 2, bw);
  };
  if (view === 'side') {
    const bx = 4 - (fire ? 1 : 0),
      bw = 26;
    const rear = bx + 5,
      fore = bx + bw - 6;
    // far legs back a step and in shade; the stride takes the legs in diagonal pairs
    layer(p, (l) => {
      leg(l, rear - 2 - step, -1, step < 0 ? 1 : 0, true);
      leg(l, fore - 2 + step, 1, step > 0 ? 1 : 0, true);
    });
    layer(p, (l) => {
      if (!turn) {
        hull(l, bx, bw, [bx + 3, bx + 13]);
        // the slot along the leading end, three rows (on so long a flank two were under a fiftieth of it lit); the
        // plate on the flank
        l.rect(bx + bw - 6, by + 4, 7, 1, LIME[5]);
        slot(l, bx + bw - 6, by + 5, 6, 3, dim);
        plate(l, bx + 4, by + 3, 9, 7);
        return;
      }
      // turned, the flank and the front (or, turned away, the back) side by side, square, not sheared: a long
      // profile sheared into a diagonal was a stair of short runs down every edge
      const fw = 8,
        flank = turn > 0 ? bx : bx + fw,
        face = turn > 0 ? bx + bw - 4 : bx;
      hull(l, flank, bw - 4, [flank + 3, flank + 14]);
      plate(l, flank + 4, by + 3, 10, 7);
      hull(l, face, fw);
      if (turn > 0) {
        l.rect(face + 1, by + 4, fw - 2, 1, LIME[5]);
        slot(l, face + 1, by + 5, fw - 2, 3, dim);
      } else grille(l, face + 1, by + 4, fw - 2);
    });
    layer(p, (l) => {
      leg(l, rear + step, -1, step > 0 ? 1 : 0, false);
      leg(l, fore - step, 1, step < 0 ? 1 : 0, false);
    });
    // the cannon on its cradle, level, longer than the hull; kicked back along its cradle by the shot
    layer(p, (l) => {
      // (on a pedestal, with sky between barrel and hull: laid on the lid, the two inked into one tall box)
      const mid = bx + Math.floor(bw / 2) - 1;
      block(l, mid - 4, by - 5, 8, 6, 1, VERD);
      const gy = by - 10,
        x0 = bx + 2 - kick,
        x1 = bx + bw + 9 - kick;
      block(l, x0 - 2, gy - 1, 5, 7, 1, VERD);
      levelGun(l, x0, x1 - 2, gy, 5);
      l.rect(x1 - 1, gy - 1, 2, 7, BRONZE[3]);
      l.rect(x1 - 1, gy - 1, 2, 1, BRONZE[4]);
      // the muzzle's light: dark at rest (the slot is the one light), charging, the beam out on the shot
      for (let j = 0; j < 3; j++) l.set(x1 + 1, gy + 1 + j, atk ? LEY[Math.max(1, Math.min(4, Math.round(1 + k * 1.5) - (j === 1 ? 0 : 1)))] : LEY[1]);
      if (atk && i === 1) l.rect(x1 + 2, gy + 1, 1, 3, LEY[3]);
      if (fire) for (let x = x1 + 2; x < l.w; x++) for (const dy of [1, 2, 3]) l.set(x, gy + dy, dy === 2 ? LEY[4] : LEY[3]);
      if (atk && i === 3) puff(l, x0 - 1, gy - 3, 1.8);
    });
    return p;
  }
  // head-on and from behind: a wide low hull on four legs braced out to either side, the cannon end-on above
  // the centre of its back
  const bw = 32,
    bx = cx - bw / 2;
  const lift = (s: number) => ((s < 0 ? step > 0 : step < 0) ? 1 : 0);
  layer(p, (l) => {
    for (const s of [-1, 1]) leg(l, cx + s * 12 - (s > 0 ? 1 : 0), s, 1 - lift(s), true);
  });
  layer(p, (l) => {
    for (const s of [-1, 1]) leg(l, cx + s * 11 - (s > 0 ? 1 : 0), s, lift(s), false);
  });
  layer(p, (l) => {
    hull(l, bx, bw, [cx - 5, cx + 5]);
    // one slot, centred under the muzzle up under the lid's lit edge, the square plate below it
    if (view === 'down') slot(l, cx - 4, by + 1, 8, 2, dim);
    else grille(l, cx - 13, by + 1, 26);
    plate(l, cx - 4, by + 4, 9, 6);
  });
  layer(p, (l) => {
    // the barrel end-on, sat square on the hull's centre with no neck: a gun's mouth wider than tall, its muzzle
    // (head-on) or breech (behind) toward the viewer (a squarer knob on a pedestal read as a head on shoulders)
    const gy = by - 5 + kick;
    l.rect(cx - 5, gy, 10, 5, VERD[2]);
    l.rect(cx - 5, gy, 10, 1, BRONZE[3]);
    l.rect(cx - 5, gy + 1, 1, 4, VERD[3]);
    l.rect(cx + 4, gy + 1, 1, 4, VERD[1]);
    if (view === 'down') {
      l.rect(cx - 3, gy + 1, 6, 3, SLOT);
      l.rect(cx - 2, gy + 2, 4, 1, atk ? LEY[Math.max(1, Math.min(4, Math.round(1 + k * 1.5)))] : LEY[1]);
      if (fire) l.rect(cx - 3, gy + 1, 6, 3, LEY[4]);
    } else l.rect(cx - 3, gy + 2, 6, 1, VERD[1]);
    if (atk && i === 3) puff(l, cx + 1, gy - 3, 1.8);
  });
  return p;
}

// ---------------------------------------------------------------------------
// Parishield: the mobile shield. A plated bell: a compact wrought whose legs are hidden by plates of dressed stone hung
// to the ground, stepping out as they fall and carrying the side's plate, under a verdigris ward ring stood up on a
// mast above it. The ring is metal, never lit: lit, it was "a glowing ring on a pedestal machine" at night
// (DISTINCTNESS "At night"); the block's front carries the slot. The tallest wrought on foot (DISTINCTNESS: the ring
// behind its shoulders made it one round blob in flat black).

const PARISHIELD: BotSpec = {
  quarter: true,
  W: 34,
  H: 44,
  // (a short block, so the bell's stone shows under it for the plate)
  body: { w: 12, h: 7, top: 2, d: 10 },
  // (its head clear of the lid, under the ring: on it, the lid's enamel was two rows either side of the head)
  crown: { w: 6, h: 2, d: 5, up: 1 },
  slot: { w: 8, y: 3, h: 2 },
  plate: { w: 4, h: 3, y: 6 },
  legs: { len: 14, w: 4, gap: 3 },
  arm: { pauldron: 5, fist: 3, w: 2 },
  bare: true,
  // it raises its arms to the ring, rises on the cast as the ward flares out, holds, and lowers them
  atk: { bob: [0, -1, 0, 1], lean: [0, 1, 0, 0] },
  pose(f) {
    const { view, act, i, sA, sB } = f;
    const lift = act === 'attack' ? [3, 7, 5, 1][i] : 0;
    if (view === 'side') return { hA: [sA[0] + 2 + (lift ? 2 : 0), sA[1] + 6 - lift], hB: null };
    const out = view === 'down' ? -1 : 1;
    return { hA: [sA[0] + out * (1 + (lift ? 1 : 0)), sA[1] + 6 - lift], hB: [sB[0] - out * (1 + (lift ? 1 : 0)), sB[1] + 6 - lift] };
  },
  hem(l, f) {
    // three plates of dressed stone from under the block to the ground, each a step wider either side, joined in
    // dark stone and rimmed in bronze at the foot; the side's square enamel set in them, stone above and either side
    // (down the hem to the ground, the plate cut the stone in two and outweighed it in profile; in verdigris the
    // lowest plate made the bell a machine at night: DISTINCTNESS "At night")
    const { bx, by, bw, foot, view } = f;
    const top = by + 9,
      n = 3,
      t = Math.ceil((foot + 1 - top) / n);
    for (let k = 0; k < n; k++) {
      const y = top + k * t,
        h = Math.min(t, foot + 1 - y),
        x = bx - 1 - k * 2,
        w = bw + 2 + k * 4;
      block(l, x, y, w, h, 1, LIME, 0);
      l.rect(x, y + h - 1, w, 1, k === n - 1 ? BRONZE[1] : LIME[1]);
    }
    // (held a row clear of the rim, so stone runs under it as the block bobs and the near fist hangs over its top)
    const pw = view === 'side' ? 7 : 8,
      ph = 7;
    plate(l, bx + Math.floor((bw - pw) / 2) - (view === 'side' ? 1 : 0), foot - 1 - ph, pw, ph);
  },
  behind(l, f) {
    const { act, i, bx, by, bw } = f;
    const r = 7.5;
    const cx = bx + bw / 2 - 0.5,
      cy = by - 4 - r;
    const inner = 0.62;
    // the mast: a verdigris column up from the lid to the ring, a verdigris collar where they meet
    rod(l, cx, by, cx, cy + r - 1, 2.4, VERD);
    block(l, Math.round(cx) - 3, by - 5, 6, 5, 1, VERD, 0);
    // the ward thrown out on the cast: a shell of dim ley round the ring, flaring wide then held close (never lit:
    // the slot is the one light)
    if (act === 'attack' && (i === 1 || i === 2)) {
      const g = i === 1 ? 3 : 1.6;
      l.ellipse(cx, cy, r + 1.2 + g, r + 1.2 + g, (x, y, nx, ny) => (nx * nx + ny * ny > 0.8 ? LEY[0] : null));
    }
    // the ring: a thick verdigris hoop rimmed in worn bronze, lit on its upper left; turned to the viewer from every
    // side, so its hole always shows
    l.ellipse(cx, cy, r + 1.2, r + 1.2, (x, y, nx, ny) => {
      const d = Math.sqrt(nx * nx + ny * ny);
      if (d < inner) return null;
      return d > 0.9 && nx + ny < -0.4 ? BRONZE[3] : verdAt(0.62 - (nx + ny) * 0.3);
    });
  },
  dress(l, f) {
    const { view, bx, by, bw, dim } = f;
    // the slot under the brow (a lit heart under it was a second light: DISTINCTNESS "At night")
    if (view === 'down') {
      const sx = bx + Math.floor((bw - 8) / 2);
      l.rect(sx - 1, by + 2, 10, 1, LIME[5]);
      slot(l, sx, by + 3, 8, 3, dim);
    } else if (view === 'side') {
      l.rect(bx + bw - 5, by + 2, 6, 1, LIME[5]);
      slot(l, bx + bw - 5, by + 3, 5, 3, dim);
    } else grille(l, bx + 2, by + 3, bw - 4, 2);
  },
};

// ---------------------------------------------------------------------------
// The Fat Golem: the walking factory. A blocky giant with a cistern for a chest and a hatch in its belly that a unit
// steps out of; two stacks on its back.

const GOLEM: BotSpec = {
  quarter: true,
  W: 46,
  body: { w: 24, h: 19, top: 3, d: 18 },
  crown: { w: 12, h: 3, d: 9 },
  slot: { w: 12, y: 2, h: 2 },
  plate: { w: 6, h: 4, y: 3 },
  legs: { len: 9, w: 8, gap: 7 },
  // (its chest is the cistern and the hatch: the side on its shoulders)
  // (under the cap: on it, the plate filled the cap's chamfered corners)
  arm: { pauldron: 8, fist: 6, w: 4, plate: [7, 1] },
  bare: true,
  atk: { bob: [-1, 1, 2, 0], lean: [-1, 1, 2, 0] },
  pose(f) {
    const { view, act, i, sA, sB } = f;
    const sw = act === 'walk' ? STEP[i % 4] : 0;
    const jab = act === 'attack' ? [-1, 3, 5, 1][i] : 0;
    if (view === 'side') return { hA: [sA[0] + 2 + jab + sw, sA[1] + 12 - jab], hB: null };
    const out = view === 'down' ? -1 : 1;
    return { hA: [sA[0] + out * 2, sA[1] + 12 - jab - Math.max(0, sw)], hB: [sB[0] - out * 2, sB[1] + 12 - Math.max(0, -sw)] };
  },
  behind(l, f) {
    // two stacks over the back, smoke-blackened at the lip
    const { view, bx, by, bw } = f;
    const xs = view === 'side' ? [bx + 2] : [bx + 4, bx + bw - 7];
    for (const x of xs) {
      block(l, x, by - 7, 4, 9, 1, VERD);
      l.rect(x, by - 7, 4, 1, LIME[0]);
      l.rect(x, by - 4, 4, 1, VERD[2]);
    }
  },
  dress(l, f) {
    const { view, act, i, bx, by, bw, bh } = f;
    const mx = bx + Math.floor(bw / 2);
    if (view === 'down') {
      const sx = mx - 6;
      l.rect(sx - 1, by + 1, 14, 1, LIME[5]);
      slot(l, sx, by + 2, 12, 2);
      // the cistern: a verdigris tank hooped in worn bronze, a gauge of ley in its window
      // (in verdigris on the stone, bronze-hooped: in bronze it was a smear on the body)
      l.ellipse(mx - 0.5, by + 9.5, 8.5, 5.5, BRONZE[0]);
      l.ellipse(mx - 0.5, by + 9.5, 8, 5, (x, y, nx, ny) => VERD[Math.max(0, Math.min(4, Math.floor((0.62 - (nx + ny) * 0.34) * 5)))]);
      for (const y of [by + 6, by + 13]) for (let x = mx - 8; x < mx + 8; x++) if (VERD.includes(l.col(x, y))) l.set(x, y, x === mx - 7 || x === mx + 6 ? BRONZE[4] : VERD[1]);
      // the gauge: a window across the tank, ley to the level the factory has drawn
      // (upright: a window across the tank under the slot was a grinning mouth)
      l.rect(mx - 2, by + 6, 3, 8, VERD[3]);
      l.rect(mx - 1, by + 7, 1, 6, SLOT);
      // (dim: the slot is the one light that glows)
      const fill = act === 'attack' ? 6 : 4;
      l.rect(mx - 1, by + 13 - fill, 1, fill, LEY[1]);
      plate(l, mx - 3, by + 14, 6, 3);
      // the hatch: a square door in the belly, dark, a line of light along its sill (a glow at a door is the Gnash's)
      const hy = by + bh - 4;
      l.rect(mx - 4, hy, 8, 6, VERD[1]);
      l.rect(mx - 3, hy + 1, 6, 5, SLOT);
      l.rect(mx - 2, hy + 5, 4, 1, LEY[act === 'attack' && i >= 1 ? 2 : 0]);
    } else if (view === 'side') {
      l.rect(bx + bw - 5, by + 1, 6, 1, LIME[5]);
      slot(l, bx + bw - 5, by + 2, 5, 2);
      // the tank's flank and a team plate on it
      l.ellipse(bx + bw / 2, by + 9.5, 6, 5, (x, y, nx, ny) => verdAt(0.6 - (nx + ny) * 0.3));
      cut(l, bx + bw / 2 - 5, by + 9, 10);
      plate(l, bx + Math.floor(bw / 2) - 3, by + 5, 6, 4);
      l.rect(bx + bw - 1, by + bh - 6, 1, 5, SLOT);
    } else {
      grille(l, bx + 3, by + 3, bw - 6, 2);
      cut(l, bx + 5, by + 8, bw - 10);
      plate(l, mx - 3, by + 9, 6, 4);
    }
  },
};

// ---------------------------------------------------------------------------
// Supreme Councillor Ashlar's armoured command suit: a walking block of stone and bronze a size over the Mason, a ley
// core in the chest, the build lens on one arm and the Sluice Lance on the other, Ashlar in the open cockpit on top
// under the stepped verdigris mitre of the Undrunk council.

const ASHLAR_SUIT: BotSpec = {
  quarter: true,
  W: 46,
  body: { w: 20, h: 15, top: 2, d: 15 },
  slot: { w: 0, y: 0, h: 0 },
  plate: { w: 0, h: 0, y: 0 },
  legs: { len: 11, w: 7, gap: 6 },
  // (her chest carries the core: the side on her shoulders)
  arm: { pauldron: 7, fist: 4, w: 3.4, plate: [6, 0] },
  bare: true,
  // she raises the Lance, levels it, is rocked back by the sluice's discharge, and lowers it
  atk: { bob: [-1, 0, 1, 0], lean: [0, 1, -1, 0] },
  pose(f) {
    const { view, act, i, sA, sB } = f;
    const sw = act === 'walk' ? STEP[i % 4] : 0;
    if (view === 'side') return { hA: act === 'attack' ? ([[3, 2], [5, 5], [4, 4], [3, 8]] as XY[]).map(([x, y]) => [sA[0] + x, sA[1] + y] as XY)[i] : [sA[0] + 1 + sw, sA[1] + 9], hB: null };
    const out = view === 'down' ? -1 : 1;
    const raise = act === 'attack' ? [3, 5, 4, 1][i] : 0;
    return { hA: [sA[0] + out * 2, sA[1] + 9 - raise - Math.max(0, sw)], hB: [sB[0] - out * 2, sB[1] + 9 - Math.max(0, -sw)] };
  },
  wideBack: true,
  behind(l, f) {
    // the cockpit's back plate rising behind her, dressed stone like a seat of office (enamelled whole, it wrapped her
    // in the side's colour, and a plate on it hid behind her: DISTINCTNESS "At night"); head-on and from behind a
    // throne's back as wide as the suit's shoulders, a bronze finial up from either corner, so she is a broad seat
    // with two horns over it where the Parcival is one tall block (at 12 wide the two were one shape)
    const { view, bx, by, bw } = f;
    const w = view === 'side' ? 8 : 18;
    const x = bx + Math.floor((bw - w) / 2) - (view === 'side' ? 2 : 0);
    block(l, x, by - 7, w, 9, 2, VERD);
    if (view === 'side') return;
    for (const fx of [x, x + w - 2]) {
      l.rect(fx, by - 12, 2, 5, VERD[2]);
      l.set(fx, by - 12, BRONZE[4]);
      l.set(fx, by - 10, VERD[3]);
    }
  },
  dress(l, f) {
    const { view, act, bx, by, bw } = f;
    const mx = bx + Math.floor(bw / 2);
    if (view === 'side') {
      // Ashlar in profile in the open cockpit, the mitre stepping up over her
      const hx = bx + Math.floor(bw / 2) + 1;
      l.rect(hx - 4, by - 1, 9, 2, SLOT);
      l.rect(hx - 1, by - 3, 3, 3, SKIN[2]);
      l.set(hx + 1, by - 2, SKIN[1]);
      l.rect(hx - 2, by - 5, 4, 2, VERD[3]);
      l.rect(hx - 1, by - 7, 2, 2, VERD[2]);
      l.rect(hx - 4, by - 1, 10, 4, TEAM[3]);
      l.rect(hx - 4, by + 2, 10, 1, TEAM[2]);
      l.rect(bx + bw - 4, by - 1, 4, 1, VERD[3]);
      // the core, her slot, along the chest's leading end
      l.rect(bx + bw - 7, by + 5, 7, 1, VERD[3]);
      slot(l, bx + bw - 7, by + 6, 7, 3, act === 'attack' ? 0 : f.dim);
      band(l, bx, by + 3, bw, 3);
      return;
    }
    if (view === 'down') {
      // the cockpit: an open hatch, its rim in bronze, Ashlar's head and shoulders in it
      l.rect(mx - 5, by - 1, 10, 3, SLOT);
      l.rect(mx - 6, by - 2, 12, 1, BRONZE[3]);
      l.rect(mx - 6, by + 2, 12, 1, VERD[2]);
      // her mantle in the side's colour, her face, the stepped mitre
      // (draped over the hatch's rim: the side's plates are on her shoulders, so the mantle carries the rest)
      l.rect(mx - 5, by, 10, 3, TEAM[3]);
      l.rect(mx - 5, by, 10, 1, TEAM[4]);
      l.rect(mx - 5, by + 2, 10, 1, TEAM[2]);
      l.rect(mx - 1, by - 3, 3, 3, SKIN[2]);
      l.set(mx - 1, by - 2, SKIN[0]);
      l.set(mx + 1, by - 2, SKIN[0]);
      l.rect(mx - 2, by - 5, 5, 2, VERD[3]);
      l.rect(mx - 1, by - 7, 3, 2, VERD[2]);
      // the core in the chest, her slot, larger: a cut across a verdigris housing (a round core was a lamp)
      l.rect(mx - 6, by + 5, 12, 6, VERD[1]);
      l.rect(mx - 6, by + 5, 12, 1, BRONZE[3]);
      slot(l, mx - 5, by + 7, 10, 3, f.dim);
      band(l, bx, by + 3, bw, 3);
    } else {
      // from behind: her back and the hatch's rim; vents either side of the core's housing, the side's square over them
      l.rect(mx - 5, by - 1, 10, 2, VERD[3]);
      l.rect(mx - 3, by - 3, 6, 2, VERD[2]);
      l.rect(mx - 2, by - 5, 4, 2, VERD[3]);
      grille(l, bx + 3, by + 10, bw - 6, 2);
      plate(l, mx - 4, by + 3, 8, 6);
    }
  },
  front(l, f, p) {
    const { view, act, i } = f;
    const k = act === 'attack' ? [0.8, 1.6, 2, 0.2][i] : 0.3;
    const fire = act === 'attack' && i === 2;
    const h = p.hA!;
    if (view === 'side') {
      // the Sluice Lance: a long bronze projector with a sluice-gate ring, levelled on the shot
      const mx = h[0] + 14,
        my = h[1] + (act === 'attack' ? [-5, 0, -1, 3][i] : 5);
      barrel(l, h[0] - 5, h[1] - 1, mx, my, 4, 3);
      l.rect(mx - 3, my - 3, 2, 6, VERD[4]);
      lens(l, mx + 1, my, 1.6, k);
      if (fire) {
        flash(l, mx + 3, my, 2.4);
        for (let x = mx + 6; x < l.w; x++) for (const dy of [-1, 0, 1]) l.set(x, my + dy, dy ? LEY[3] : LEY[4]);
      }
      if (act === 'attack' && i === 3) {
        puff(l, mx - 3, my - 4, 1.8);
        puff(l, mx - 1, my - 7, 1.2);
      }
      return;
    }
    const out = view === 'down' ? -1 : 1;
    // the Lance hangs along arm A; the build lens is a bronze ring on fist B
    if (act === 'attack' && view === 'down' && i < 3) {
      pipe(l, h[0], h[1] - 3, h[1] + 4, 3.5, VERD);
      l.rect(h[0] - 4, h[1] - 1, 7, 1, BRONZE[2]);
      if (fire) flash(l, h[0] - 0.5, h[1] + 4, 3.6);
      else lens(l, h[0] - 0.5, h[1] + 4, i ? 3.2 : 2.4, k);
    } else {
      // (held low and out from the suit, its lens off past the hip: hanging straight down the arm, as the Parcival's
      // cannon does, the two read as one big bot with a gun arm head-on)
      barrel(l, h[0], h[1] - 4, h[0] + out * 5, h[1] + 11, 4, 3);
      lens(l, h[0] + out * 5.5, h[1] + 12, 1.5, k);
      if (fire && view === 'up') flash(l, h[0] + out * 2, f.by - 8, 2.8);
      if (act === 'attack' && i === 3) puff(l, h[0] + out * 2, h[1] - 6, 1.8);
    }
    const b = p.hB!;
    lens(l, b[0] - out * 1.5, b[1] + 3, 2.2, 0);
  },
};

// ---------------------------------------------------------------------------
// The Galvanic Colossus: the experimental, a walking ley engine. Verdigris bronze over a ley core, a domed crown with
// the slot in it, a gallery of shooters on the shoulders, two coil pylons on its back humming with ley, and tractor
// claws that close on what they lift. One design at any size: the unit stands half again a wrought's scale (at the
// scaffold's size it was a cavalryman and a half, and lost in a fight); its site shows it at 1 (hero/well.ts).

/** A three-fingered tractor claw from the wrist at (x, y), opening down; `shut` closes it on its catch. */
function claw(l: Pix, x: number, y: number, shut: boolean, spread = 1, k = 1) {
  const o = (shut ? 0.8 : 2.4 * spread) * k;
  const w = 2 * k,
    t = 1.6 * k;
  rod(l, x - k, y, x - k - o * 1.4, y + 6 * k, w, VERD);
  rod(l, x - k - o * 1.4, y + 6 * k, x - 0.5 * k - o * 0.4, y + 9 * k, t, BRONZE);
  rod(l, x + k, y, x + k + o * 1.4, y + 6 * k, w, VERD);
  rod(l, x + k + o * 1.4, y + 6 * k, x + 0.5 * k + o * 0.4, y + 9 * k, t, BRONZE);
  rod(l, x, y + k, x, y + 7 * k, w, VERD);
  if (!shut) l.rect(Math.round(x - k), Math.round(y + 8 * k), Math.max(1, Math.round(2 * k)), 1, LEY[1]);
}

/**
 * A coil pylon rising from the Colossus's back at x, from `y0` up `h` rows: a bronze mast wound with ley coils that
 * climb it frame by frame, a capped head. The silhouette no other unit has: two horns over the dome. Dim ley only:
 * the slot is the one light that glows (DISTINCTNESS "At night").
 */
function pylon(l: Pix, x: number, y0: number, h: number, k: number, phase: number, dim: number) {
  const top = y0 - h;
  rod(l, x, y0, x, top + 2 * k, 3 * k, VERD);
  const n = 4;
  for (let c = 0; c < n; c++) {
    const y = Math.round(y0 - (h * (c + 0.7)) / (n + 0.8));
    const hot = (c + phase) % n === 0;
    const rx = 3.4 * k - c * 0.35 * k;
    // each coil a straight lit duct across the mast (round, the coils and the bulb were lamps)
    l.rect(Math.round(x - rx), y, Math.round(rx * 2), 1, hot ? LEY[1] : LEY[0]);
    // (its lit end in the dark step: the bake's rim of light lifted LEY[1] into the night glow)
    l.set(Math.round(x - rx), y, LEY[0]);
    l.rect(Math.round(x - rx), y + 1, Math.round(rx * 2), 1, BRONZE[1]);
  }
  // its head a square cap, a slot of light across it
  const cw = Math.round(4 * k);
  block(l, Math.round(x - cw / 2), Math.round(top - k), cw, Math.round(3 * k), 1, VERD);
  l.rect(Math.round(x - cw / 2) + 1, Math.round(top), cw - 2, 1, LEY[phase % 2 ? 0 : 1]);
}

/** The Colossus drawn at `k` times a wrought's scale; on its scaffold its engine isn't fitted yet (`engine` false). */
function colossusSpec(k: number, engine = true): BotSpec {
  const n = (v: number) => Math.round(v * k);
  return {
    quarter: true,
    W: 2 * n(32),
    body: { w: n(28), h: n(20), top: n(3), d: n(20) },
    crown: { w: n(14), h: n(7), d: n(11) },
    slot: { w: n(10), y: -n(4), h: n(2) },
    plate: { w: n(6), h: n(5), y: n(3) },
    legs: { len: n(18), w: n(10), gap: n(8) },
    arm: { pauldron: n(10), fist: n(6), w: n(5) },
    bob: n(1),
    // a titan's blow: a long rear back over its hips, and a heavy landing
    atk: { bob: [-n(1), 0, n(1.5), 0], lean: [-n(1), n(1), n(2), 0] },
    mat: VERD,
    bare: true,
    pose(f) {
      const { view, act, i, sA, sB } = f;
      const sw = act === 'walk' ? STEP[i % 4] * k : 0;
      const reach = act === 'attack' ? [1, 6, 4, -1][i] * k : 0;
      if (view === 'side') return { hA: [sA[0] + n(5) + reach + sw, sA[1] + n(15) - reach], hB: null };
      const out = view === 'down' ? -1 : 1;
      return { hA: [sA[0] + out * n(3), sA[1] + n(16) - reach - Math.max(0, sw)], hB: [sB[0] - out * n(3), sB[1] + n(16) - Math.max(0, -sw)] };
    },
    dress(l, f) {
      const { view, bx, by, bw } = f;
      const mx = bx + Math.floor(bw / 2);
      // riveted seams, and the slot in the domed crown
      for (let x = bx + n(2); x < bx + bw - 1; x += n(4)) l.set(x, by + n(4), BRONZE[3]);
      if (view === 'down') {
        const sy = by - n(4);
        l.rect(mx - n(6), sy - 1, n(12), 1, VERD[4]);
        slot(l, mx - n(5), sy, n(10), n(2));
        // the core behind a grate: dim cuts between verdigris bars (a round core was a lamp; lit, a second beacon)
        l.rect(mx - n(6), by + n(6), n(12), n(9), VERD[1]);
        l.rect(mx - n(6), by + n(6), n(12), 1, BRONZE[3]);
        for (const dy of [2, 5]) cut(l, mx - n(5), by + n(6) + n(dy), n(10), 2);
        plate(l, mx - n(3), by + n(16), n(6), n(3));
      } else if (view === 'side') {
        // (as wide as the crown's corner allows: wider, it stood out past the crown)
        l.rect(bx + bw - n(3), by - n(5), n(3), 1, VERD[4]);
        slot(l, bx + bw - n(3), by - n(4), n(3), n(2));
        plate(l, bx + n(4), by + n(7), n(6), n(5));
      } else {
        grille(l, bx + n(4), by + n(8), bw - n(8), n(3));
        plate(l, mx - n(3), by + n(1), n(6), n(4));
      }
    },
    behind(l, f) {
      const { view, bx, by, bw, act, i } = f;
      // the pylons on its back, behind it head-on and in profile (from behind they are drawn in front)
      const phase = act === 'walk' ? i : act === 'attack' ? i * 2 : i;
      const ph = n(19);
      if (engine && view === 'side') {
        // in profile the engine on its back: a bronze drum hung behind the shoulders with its ley showing through a
        // port, the pylon standing out of it (side on, the Colossus was a tall thin box, a soldier's outline grown)
        const rx = bx - n(8);
        block(l, rx, by + n(1), n(11), n(16), n(2), VERD);
        band(l, rx, by + n(13), n(11), n(3), VERD);
        cut(l, rx + n(2), by + n(7), n(7), 2);
        pylon(l, rx + n(5), by + n(2), ph, k, phase, f.dim);
      } else if (engine && view === 'down') for (const x of [bx + n(6), bx + bw - n(7)]) pylon(l, x, by + n(2), ph, k, phase + (x > bx + bw / 2 ? 2 : 0), f.dim);
      // the gallery: a squat turret on each shoulder, a short barrel each
      const xs = view === 'side' ? [bx + Math.floor(bw / 2) - n(3)] : [bx - n(4), bx + bw - n(3)];
      for (const x of xs) {
        block(l, x, by - n(4), n(7), n(5), n(2), VERD);
        rod(l, x + n(3), by - n(3), x + (view === 'up' ? n(3) : n(7)), by - n(6), n(2), VERD);
      }
    },
    front(l, f, p) {
      const { view, act, i, bx, by, bw } = f;
      if (view === 'up' && engine) {
        const phase = act === 'walk' ? i : act === 'attack' ? i * 2 : i;
        for (const x of [bx + n(6), bx + bw - n(7)]) pylon(l, x, by + n(6), n(23), k, phase + (x > bx + bw / 2 ? 2 : 0), f.dim);
      }
      const shut = act === 'attack' && (i === 1 || i === 2);
      if (p.hA) claw(l, p.hA[0], p.hA[1] + n(3), shut, view === 'side' ? 0.7 : 1, k);
      if (p.hB) claw(l, p.hB[0], p.hB[1] + n(3), false, 1, k);
    },
  };
}

/**
 * The Colossus in the field, and on its scaffold (hero/well.ts: the site is three tiles, a wrought's scale wide), its
 * engine not yet fitted: the pylons' ley beside a teal side's banners read as its colour.
 */
const COLOSSUS = colossusSpec(1.45);
const COLOSSUS_SITE = colossusSpec(1, false);

// ---------------------------------------------------------------------------
// The Mangoose: the fast bot. The block turned lengthwise, long and level, high on two long reverse-jointed legs, a
// crank-fed bolt-thrower laid along its back and out past its front, the slot across the front end (a wedge with a
// hound's muzzle and a bow's limbs swept over it read as a bird, and the limbs as a bow).

function mangoose(view: View, act: Act, i: number, turn = 0): Pix {
  const W = 40,
    H = 34;
  const p = new Pix(W, H);
  const foot = H - 3;
  const bob = act === 'walk' && i % 2 === 1 ? -1 : 0;
  // it crouches to crank the string back, looses (the bolt away, the hull kicked back a pixel), rocks on its knees,
  // and cranks again; at rest it sinks a row onto its knees and back, its crank ticking. Struck, it is knocked back
  // up onto its toes; going down, its knees fold under the hull
  const fall = act === 'fall' ? i : -1;
  const crouch = act === 'attack' ? [2, 0, 1, 1][i] : act === 'idle' ? IDLE_BOB[i] : fall >= 0 ? [-2, 9][fall] : 0;
  const hipY = foot - 17 + bob + crouch;
  const fired = act === 'attack' && i === 1;
  const dim = act === 'idle' ? IDLE_DIM[i] : fall === 1 ? 1 : 0;
  const by = hipY - 6;
  if (view === 'side') {
    const cx = 18;
    const bc = cx + (act === 'attack' ? [0, -1, -1, 0][i] : fall >= 0 ? [-4, 1][fall] : 0);
    const stride = act === 'walk' ? [3, 0, -3, 0][i % 4] : fall >= 0 ? [-3, 4][fall] : 1;
    // a reversed knee in two clean strokes, a verdigris thigh raked back to the knee and a verdigris shin forward to
    // a flat foot: a "<" per leg. The far leg stands back and in shade.
    const leg = (l: Pix, s: number, far: boolean) => {
      const hx = bc + (far ? -2 : 1),
        kx = hx - 5 + s * 0.4,
        ky = hipY + 8,
        ax = hx + 1 + s,
        ay = foot - 1;
      const B = far ? KNEE.slice(0, 3) : KNEE;
      const V = far ? VERD.slice(0, 3) : VERD;
      rod(l, hx, hipY, kx, ky, 4.4, far ? VERD.slice(0, 3) : VERD, far ? -0.1 : 0.05);
      rod(l, kx, ky, ax, ay, 2.6, far ? VERD.slice(0, 3) : VERD);
      l.rect(Math.round(ax) - 2, foot, 6, 1, V[1]);
      l.rect(Math.round(ax) - 1, foot - 1, 4, 1, V[2]);
      joint(l, kx, ky, 2, B);
    };
    layer(p, (l) => leg(l, -stride, true));
    // the body: one long block of dressed stone, level, the square plate on its flank (the lid enamelled along its
    // back wrapped the block in the side's colour: DISTINCTNESS "At night")
    const x0 = bc - 15,
      bw = 30;
    const hull = (l: Pix, bx: number, w: number, gap: [number, number] = [0, -1]) => {
      l.rect(bx + 1, by + 7, w - 2, 2, VERD[1]);
      block(l, bx, by, w, 9, 2);
      lip(l, bx, by + 2, w, ...gap);
      patina(l, bx, by + 7, w);
      band(l, bx, by + 7, w, 3);
    };
    layer(p, (l) => {
      if (!turn) {
        hull(l, x0, bw, [x0, bc + 3]);
        l.rect(x0 + bw - 6, by + 3, 6, 1, LIME[5]);
        slot(l, x0 + bw - 6, by + 4, 6, 2, dim);
        plate(l, bc - 11, by + 3, 9, 6);
        return;
      }
      // turned, the flank and the front end (or, turned away, the back end) side by side, square, as the Parcival's:
      // the long block foreshortened a little, the slot across the front end toward the camera and the plate on the flank
      const fw = 9,
        flank = turn > 0 ? x0 + 1 : x0 + 1 + fw,
        face = turn > 0 ? x0 + bw - 1 - fw : x0 + 1;
      hull(l, flank, bw - 2 - fw, [flank, flank + 12]);
      // (turned away, the plate toward the flank's leading end, clear of the near leg)
      plate(l, flank + (turn > 0 ? 3 : 10), by + 3, 8, 6);
      hull(l, face, fw);
      if (turn > 0) {
        l.rect(face + 1, by + 3, fw - 2, 1, LIME[5]);
        slot(l, face + 1, by + 4, fw - 2, 2, dim);
      } else grille(l, face + 2, by + 3, fw - 4, 1);
    });
    // the bolt-thrower on its back: a verdigris rail ending short of the hull's front (out past it, it read as a
    // second long gun beside the Parcival's), the crank's housing at the breech, short square limbs near its end, all
    // one band high so the top stays a level line (the housing and limbs standing up off it made a saddle)
    layer(p, (l) => {
      const y = by - 2 + (fired ? 1 : 0);
      const tip = x0 + bw - 2;
      for (let j = 0; j < 2; j++) l.rect(x0 + 3, y + j, tip - x0 - 3, 1, VERD[j ? 2 : 4]);
      l.rect(x0 + 2, y - 1, 6, 3, VERD[2]);
      l.rect(x0 + 2, y - 1, 6, 1, VERD[3]);
      l.set(x0 + 4 + [1, 0, -1, 0][i % 4], y + [0, 1, 0, 1][i % 4], BRONZE[4]);
      const lx = tip - 4 + (act === 'attack' && i === 0 ? -1 : 0);
      l.rect(lx, y - 1, 2, 3, BRONZE[3]);
      l.set(lx, y - 1, BRONZE[4]);
      // the bolt laid along the rail, nocked back on the crank; on the loose the rail's end flashes and it is gone
      if (!fired) {
        const bx0 = tip - 9 - (act === 'attack' && i === 0 ? 2 : 0);
        l.rect(bx0, y - 1, 9, 1, VERD[4]);
        l.set(bx0 + 8, y - 1, BRONZE[4]);
      }
      l.set(tip - 1, y, fired ? LEY[4] : BRONZE[4]);
      if (fired) l.set(tip - 1, y - 1, LEY[3]);
    });
    layer(p, (l) => leg(l, stride, false));
    return p;
  }
  // head-on and from behind: the long block end-on, a square with a flat top and square shoulders, each long leg
  // dropped straight from a corner (splayed out from under it, with a muzzle box on top, the whole read as an arch)
  const cx = 20;
  const lift = act === 'walk' ? STEP[i % 4] : 0;
  layer(p, (l) => {
    for (const s of [-1, 1]) {
      const up = (s < 0 ? lift > 0 : lift < 0) ? 1 : 0;
      const x = s < 0 ? cx - 7 : cx + 3,
        ky = hipY + 7 - up;
      block(l, x, hipY, 4, ky - hipY, 1, s < 0 ? VERD.slice(1) : VERD.slice(0, 4), 0);
      l.rect(x, ky, 4, 1, BRONZE[3]);
      block(l, x + (s < 0 ? 1 : 0), ky + 1, 3, foot - ky - 1 - up, 1, VERD, 0);
      l.rect(x - (s < 0 ? 1 : 0), foot - up, 5, 1, VERD[2]);
    }
  });
  layer(p, (l) => {
    l.rect(cx - 6, by + 7, 12, 2, VERD[1]);
    block(l, cx - 7, by, 14, 9, 2);
    lip(l, cx - 7, by + 2, 14, cx - 4, cx + 4);
    patina(l, cx - 7, by + 7, 14);
    // the lid's corners filled square: the block's chamfer rounded its shoulders
    for (const x of [cx - 7, cx + 6]) l.set(x, by, LIME[4]);
    // the bolt rail end-on, flush in the lid: a bolt's point toward the viewer, the crank from behind
    l.rect(cx - 2, by, 4, 1, VERD[4]);
    l.set(cx - 1 + (view === 'down' ? 0 : i % 2), by, view === 'down' ? (fired ? LEY[4] : BRONZE[4]) : BRONZE[3]);
    band(l, cx - 7, by + 7, 14, 3);
    // the slot under the lid's lit edge, the square plate under it (the enamelled lid and flank panels wrapped the
    // block; so shallow a face holds both only with the slot up under the lid)
    if (view === 'down') slot(l, cx - 3, by + 1, 6, 2, dim);
    else grille(l, cx - 3, by + 1, 6, 1);
    plate(l, cx - 3, by + 4, 7, 5);
  });
  return p;
}

function beadle(view: View, act: Act, i: number): Pix {
  const W = 24;
  const p = new Pix(W, W);
  const foot = W - 3;
  const atk = act === 'attack';
  // it squats, rears up on its legs with the fuse alight, slams down as its cistern blazes through every crack,
  // and settles smoking; at rest it sinks onto its legs and its cracks ebb
  const heat = atk ? [1, 2, 3, 2][i] : 0;
  const rise = atk ? [-1, 3, -1, 0][i] : act === 'idle' ? -IDLE_BOB[i] : 0;
  const dim = act === 'idle' ? IDLE_DIM[i] : 0;
  const walk = act === 'walk';
  const side = view === 'side';
  const cx = 12;
  const by = foot - 5 - rise;
  layer(p, (l) => {
    // six legs, thin, in two tripods that take turns: each foot planted three frames, sliding back 3 px a frame (a
    // quarter of its 12 px stride, so it holds the ground) and lifted forward on the fourth; splayed wide under the
    // squat. Side-on the end legs reach past the shell's rim, the far side's a row up and the other tripod's, or the
    // shell hid the stride and it glided.
    const splay = rise < 0 ? 1 : 0;
    const pace = (tri: number) => {
      const t = tri ? (i + 2) % 4 : i;
      return { dx: walk ? [3, 0, -3, 0][t] : 0, up: walk && t === 3 ? 1 : 0 };
    };
    for (let n = 0; n < 3; n++) {
      if (side)
        for (const far of [1, 0]) {
          const { dx, up } = pace((n % 2) ^ far);
          const ax = cx - 6 + n * 5 + far,
            fx = cx - 9 + n * 8 + dx + (n - 1) * splay + far,
            fy = foot - up - far,
            kx = Math.round((ax + fx) / 2);
          l.line(ax, by + 2, kx, by + 3 - up, VERD[far ? 1 : 2]);
          l.line(kx, by + 3 - up, fx, fy, VERD[1]);
        }
      else
        for (const s of [-1, 1]) {
          // head-on a planted foot comes in near and slides away (down the sprite to up it, walking south)
          const { dx, up } = pace((n % 2) ^ (s > 0 ? 1 : 0));
          const y = by + 1 + n;
          const fy = foot - up * 2 + (view === 'up' ? -1 : 1) * Math.sign(dx);
          l.line(cx + s * 5, y, cx + s * (8 + (n % 2) + splay), Math.min(fy - 1, y + 2), VERD[n === 1 ? 2 : 1]);
          l.line(cx + s * (8 + (n % 2) + splay), Math.min(fy - 1, y + 2), cx + s * (9 + n + splay), fy, VERD[1]);
        }
    }
  });
  layer(p, (l) => {
    // the shell: a low dome of patinated bronze over a skirt in its shade, its head at the front with a slot; the
    // side's square plates on the skirt (enamelled round, the skirt was a band wrapped round it: DISTINCTNESS "At
    // night"; enamelled whole, its lit crown was the lightest thing on it)
    const rx = side ? 8 : 6.5;
    l.ellipse(cx - 0.5, by + 1.5, rx, 3.5, (x, y, nx, ny) => (y < by + 1 ? VERD[Math.max(1, Math.min(4, Math.floor((0.7 - (nx + ny) * 0.4) * 5)))] : VERD[nx > 0.6 || y > by + 2 ? 1 : 2]));
    l.rect(cx - Math.floor(rx), by + 4, Math.floor(rx) * 2, 1, VERD[2]);
    if (side) {
      block(l, cx + 6, by, 4, 4, 1, VERD);
      l.rect(cx + 8, by + 1, 2, 1, LEY[heat > 1 ? 4 : dim ? 2 : 3]);
      // (two, as head-on: one square as big as an eighth of it stood out under the skirt)
      plate(l, cx - 7, by + 2, 3, 3);
      plate(l, cx - 1, by + 2, 4, 3);
    } else if (view === 'down') {
      block(l, cx - 3, by + 1, 6, 4, 1, VERD);
      slot(l, cx - 2, by + 2, 4, 1, dim);
      plate(l, cx - 6, by + 2, 3, 3);
      plate(l, cx + 3, by + 2, 3, 3);
    } else plate(l, cx - 3, by + 1, 5, 4);
  });
  layer(p, (l) => {
    // the cistern on its back: dressed stone, banded, cracked through with ley about to burst
    const ox = side ? -1 : 0;
    const cy = by - 3;
    l.ellipse(cx - 0.5 + ox, cy, side ? 5 : 4.5, 4.5, (x, y, nx, ny) => LIME[Math.max(0, Math.min(5, Math.floor((0.66 - (nx + ny) * 0.3) * 6)))]);
    l.rect(cx - 5 + ox, cy + 1, 10, 1, VERD[2]);
    const cr: XY[] = [[0, -3], [1, -2], [0, -1], [-1, 0], [0, 2], [2, 0], [3, -1], [-2, -2], [-3, 1], [1, 3]];
    for (const [dx, dy] of cr.slice(0, 4 + heat * 2)) l.set(cx + dx + ox, cy + dy, LEY[Math.max(1, Math.min(4, 2 + (heat > 0 ? 1 : 0) + (dx === 0 ? 1 : 0) - (dim ? 1 : 0)))]);
    // the stopper, and its fuse alight on the strike
    l.rect(cx - 1 + ox, cy - 5, 2, 1, BRONZE[3]);
    if (heat) l.set(cx + ox, cy - 6 - (heat > 1 ? 1 : 0), FIRE[3]);
    if (heat > 1) l.set(cx + ox + (side ? -1 : 1), cy - 6 - heat, FIRE[2]);
  });
  // the blaze as it slams down: light out of every crack and the fuse's sparks thrown round it (unlined: light)
  if (atk && i === 2)
    layer(p, (l) => {
      const cy = by - 3;
      for (let n = 0; n < 10; n++) {
        const a = (n / 10) * Math.PI * 2 + 0.3;
        const r = 7 + (n % 2);
        l.set(Math.round(cx - 0.5 + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.75), n % 3 ? LEY[4] : FIRE[3]);
      }
    }, null);
  if (atk && i === 3) layer(p, (l) => puff(l, cx + (side ? -1 : 0), by - 10, 1.6));
  return p;
}

// ---------------------------------------------------------------------------
// The flyers: the Torcher (a bronze-ribbed kite with a burning lamp slung under it) and the Humming Kite (small and
// square, one big lens). Both hang on the hover's bob; the Torcher's slot is on its lamp's firebox.

const BOB = [0, 0, -1, -1];

function torcher(view: View, act: Act, i: number): Pix {
  const W = 40;
  const p = new Pix(W, W);
  const bob = BOB[i % 4];
  const side = view === 'side';
  const cx = 20,
    cy = 12 + bob;
  const hw = side ? 7 : 15,
    hh = 9;
  // on the drop the lamp is swung back on its chains, thrown forward as its fire flares and falls, and swings back
  const sway = act === 'walk' ? [0, 1, 0, -1][i % 4] : act === 'attack' ? [-2, 2, 1, -1][i] : 0;
  const flare = act === 'attack' ? [1, 3, 2, 1][i] : 0;
  // the lamp: on two chains under the kite, a bronze cage with a fire in it, dripping fire on the drop
  layer(p, (l) => {
    const lx = cx + sway,
      ly = cy + 15;
    l.line(cx - 3, cy + 4, lx - 1, ly - 3, VERD[1]);
    l.line(cx + 3, cy + 4, lx + 1, ly - 3, VERD[1]);
    // (a shuttered firebox, its fire showing through one slit: an open lamp is the Gnash's); the wrought's slot across
    // its front over the fire, the craft's beacon (DISTINCTNESS "At night"), the fire under it dimmer at rest
    block(l, lx - 3, ly - 3, 6, 6, 1, VERD);
    slot(l, lx - 2, ly - 2, 4, 2, act === 'attack' ? 0 : IDLE_DIM[i]);
    l.rect(lx - 2, ly + 1, 4, 1, FIRE[1 + Math.min(2, flare)]);
    l.set(lx - (flare ? 1 : 0), ly + 1, FIRE[flare ? 3 : 2]);
    if (flare >= 2) for (const [dx, dy] of [[0, 4], [-1, 6], [1, 7]] as const) l.set(lx + dx, ly + dy + (flare - 2), FIRE[dy > 5 ? 2 : 3]);
  });
  // the kite: a broad diamond of stone-grey canvas on verdigris spars, bronze ribs, a team panel at its heart
  layer(p, (l) => {
    const pts: [number, number][] = [[cx, cy - hh], [cx + hw, cy], [cx, cy + hh - 3], [cx - hw, cy]];
    // the canvas enamelled in the side's colour but for its lit upper left, stone-grey: a panel at its heart alone was
    // a twentieth of the flyer at 1×, and the one people's flyer whose side went unseen overhead
    l.poly(pts, (x, y) => {
      const u = x - cx,
        v = y - cy;
      const lit = (u < 0) === (v < 0) ? (u < 0 ? 0.8 : 0.45) : 0.62;
      const t = lit - Math.abs(v / hh) * 0.15;
      if (v > 0 || u > 0) return v >= hh - 4 ? TEAM[2] : u < 0 ? TEAM[4] : TEAM[3];
      return LIME[Math.max(1, Math.min(5, Math.floor(t * 6)))];
    });
    for (let y = cy - 3; y <= cy; y++) for (let x = cx - (side ? 1 : 3); x <= cx + (side ? 1 : 2); x++) if (l.has(x, y)) l.set(x, y, TEAM[y === cy - 3 ? 4 : 3]);
    l.line(cx, cy - hh, cx, cy + hh - 3, VERD[3]);
    l.line(cx - hw, cy, cx + hw, cy, VERD[2]);
    const t = 0.5;
    l.line(Math.round(cx - hw * t), Math.round(cy - hh * (1 - t)), Math.round(cx - hw * t), Math.round(cy + (hh - 3) * (1 - t)), VERD[3]);
    l.line(Math.round(cx + hw * t), Math.round(cy - hh * (1 - t)), Math.round(cx + hw * t), Math.round(cy + (hh - 3) * (1 - t)), VERD[1]);
    l.set(cx, cy - hh, BRONZE[4]);
    l.set(cx, cy, BRONZE[4]);
  });
  // a box of ley at the kite's keel that keeps it up (a seam, not a surface)
  layer(p, (l) => {
    block(l, cx - 3, cy + 1, 6, 3, 1, VERD);
    cut(l, cx - 2, cy + 2, 4);
  });
  return p;
}

function hummingKite(view: View, act: Act, i: number): Pix {
  const W = 28;
  const p = new Pix(W, W);
  const bob = BOB[i % 4];
  const side = view === 'side';
  // it rears back, pitches down at its mark as the lens flares and fires, and rights itself
  const cx = 14,
    cy = 11 + bob + (act === 'attack' ? [-1, 1, 1, 0][i] : 0);
  const k = act === 'attack' ? [1, 2, 2.4, 1.2][i] : 0.8;
  const fire = act === 'attack' && i === 2;
  // the vanes that hum: blurred bronze blades either side, a different stroke each frame
  layer(p, (l) => {
    for (const s of side ? [0] : [-1, 1]) {
      const x = cx + s * (act === 'attack' && i === 1 ? 11 : 10);
      const y = cy - (side ? 9 : 2) + (act === 'attack' && i === 1 ? 1 : 0);
      const a = i % 2;
      l.line(x - 3 + a, y - 1, x + 3 - a, y + 1, VERD[3]);
      l.line(x - 3, y, x + 3, y, VERD[1]);
      l.set(x, y, BRONZE[4]);
    }
  }, null);
  // the box: a square bronze frame on stone-grey canvas, a team plate under the lens
  layer(p, (l) => {
    const hw = side ? 3 : 7;
    // the canvas enamelled in the side's colour inside its bronze frame (stone-grey, it was the one Council unit with
    // no side at all)
    block(l, cx - hw, cy - 7, hw * 2, 14, 2, ENAMEL);
    l.rect(cx - hw, cy - 7, hw * 2, 1, VERD[3]);
    l.rect(cx - hw, cy + 6, hw * 2, 1, VERD[1]);
    for (const x of [cx - hw, cx + hw - 1]) l.rect(x, cy - 7, 1, 14, VERD[x < cx ? 3 : 1]);
    for (const x of [cx - hw, cx + hw - 1]) for (const y of [cy - 7, cy + 6]) l.set(x, y, BRONZE[3]);
    if (!side) {
      plate(l, cx - 2, cy + 3, 4, 3);
      for (const s of [-1, 1]) rod(l, cx + s * hw, cy - 2, cx + s * (hw + 3), cy - 2, 1.4, VERD);
    } else rod(l, cx, cy - 7, cx, cy - 9, 1.4, VERD);
  });
  // the lens: big and round, the one thing it is for; its light one level line across the dark glass (lit whole, it
  // was a lamp)
  layer(p, (l) => {
    if (view === 'up') {
      l.ellipse(cx - 0.5, cy - 1.5, 3, 3, VERD[3]);
      l.ellipse(cx - 0.5, cy - 1.5, 1.6, 1.6, VERD[0]);
      seam(l, cx - 3, cy + 3, 6);
    } else if (side) {
      l.ellipse(cx + 3.5, cy - 1.5, 2, 4, VERD[3]);
      l.rect(cx + 4, cy - 5, 1, 7, SLOT);
      seam(l, cx + 4, cy - 5, 7, true);
    } else {
      l.ellipse(cx - 0.5, cy - 1.5, 5, 5, (x, y, nx, ny) => (nx + ny < -0.5 ? BRONZE[3] : VERD[3]));
      l.ellipse(cx - 0.5, cy - 1.5, 4, 4, SLOT);
      slot(l, cx - 4, cy - 3, 7, 2, Math.max(0, 1 - k));
    }
    if (fire) {
      // the lens's light thrown at the mark: from behind, a flare over the frame's top edge
      if (view === 'up') flash(l, cx - 0.5, cy - 10, 1.6);
      else if (side) flash(l, cx + 7, cy - 1.5, 1.6);
      else flash(l, cx - 0.5, cy - 1.5, 3.8);
    }
  });
  // its tether: a short line with a bronze plumb, swaying
  layer(p, (l) => {
    const sw = act === 'walk' ? [0, 1, 0, -1][i % 4] : 0;
    l.line(cx, cy + 7, cx + sw, cy + 12, VERD[1]);
    l.set(cx + sw, cy + 13, BRONZE[3]);
  }, null);
  return p;
}

// ---------------------------------------------------------------------------

/** A drawing by view, action and frame; a wrought that turns also takes the diagonal's turn. */
type Draw = (v: View, a: Act, i: number, turn?: number) => Pix;
const wrought = (s: BotSpec) => ({ W: s.W, H: s.H, draw: ((v, a, i, t) => bot(s, v, a, i, t)) as Draw, turns: true });

const DRAW: Partial<Record<string, { W: number; H?: number; draw: Draw; air?: boolean; turns?: boolean; flat?: boolean; lies?: boolean }>> = {
  melee: wrought(MASON),
  ranged: wrought(LOBBER),
  siege: { W: 44, H: 30, draw: parcival, turns: true, lies: true },
  caster: wrought(PARISHIELD),
  golem: wrought(GOLEM),
  councillor: wrought(ASHLAR_SUIT),
  colossus: wrought(COLOSSUS),
  cavalry: { W: 40, H: 34, draw: mangoose, turns: true, lies: true },
  sapper: { W: 24, draw: beadle },
  air: { W: 40, draw: torcher, air: true, flat: true },
  scout: { W: 28, draw: hummingKite, air: true, flat: true },
};

/** The Council's drawn units in the shared layout; null for any it doesn't draw (they keep their old art). */
export function councilFrames(k: string): MWFrames | null {
  const d = DRAW[k];
  return d ? sheetOf(d.W, d.draw, { air: d.air, turns: d.turns, flat: d.flat, h: d.H, lies: d.lies }) : null;
}

/**
 * One pose of a Council unit, uninked by the bake (its cell is W×W, feet at W-2): the works show the wrought they
 * raise (hero/well.ts), so a gantry's walker is the Mangoose that walks out of it.
 */
export function councilPose(k: string, view: View, act: 'walk' | 'attack' = 'walk', i = 0): Pix | null {
  if (k === 'colossus') return bot(COLOSSUS_SITE, view, act, i);
  return DRAW[k]?.draw(view, act, i) ?? null;
}
