/**
 * The Rimeswarm's units (docs/factions/ART-BIBLE.md §1): beasts hatched from a Maw's larvae, drawn at native size
 * (one art pixel a texel) with the swarm's kit (rimeKit.ts). Low, horizontal and spiked: dark frost-violet chitin under
 * bone-white plate bands, ice for every blade and tooth, the Mouth's violet in every hollow, and team colour on the
 * dorsal frill along the ridge of the back. The Defroster is the one robed figure left on the paper-doll kit (doll.ts),
 * so it stands out tall and thin in a swarm. A Maw's larvae and the morphs' cocoons are fx/Brood.ts; the crawling
 * Shrunken Colony is rimeColony.ts.
 *
 * Each beast is drawn in three views (head-on, side on facing right, from behind) and mirrored for the left; every
 * frame set sits before `die` (mwUnits.ts treats every frame from `die` on as fallen).
 */
import { R, part as P, type Mats } from './doll';
import { staff, type FigureSpec } from './dollUnits';
import { Doll } from './doll';
import { Grid } from './monsters';
import { downed, turned } from './flyers';
import { laid } from './elms/rig';
import { flipX, teamed, tint } from './mw';
import { Pix, hash2 } from './Pix';
import type { FrameSet, MWFrames } from './mwUnits';
import { BLOOD, GLOW, HOLLOW, ICE, RIME, SINEW, TEAM, UNIT_INK, ball, eye, layer, membrane, skyEdge, tone } from './rimeKit';

/** The drawn views: head-on, side on facing right, from behind, and (for the beasts that stand up to be looked at) three-quarters toward the camera (`fq`, facing south-east) and away (`bq`, north-east). */
type View = 'down' | 'side' | 'up' | 'fq' | 'bq';
/** `fall` is a beast's death drawn from its parts: frame 0 struck, 1 going down (`Beast.lies`). */
type Act = 'walk' | 'attack' | 'idle' | 'fall';

/** A layer ringed in the units' ink (the bake's outline pass recolours it). */
const L = (p: Pix, f: (l: Pix) => void) => layer(p, f, UNIT_INK);

// ---------------------------------------------------------------------------
// The beasts' ramps and shapes. The kit's frost-violet chitin (rimeKit.ts, still the Maws') sat beside the blue team's
// hue, so a blue swarm hid its colour and a red one's crests read as markings. A beast's hide is graphite with a
// breath of violet (dark: the darkest army on the field, DISTINCTNESS.md rule 3), its bone a step duller, and its side is one dorsal stripe of team paint (r13: a whole team back made a
// swarm a mass of its colour): the most saturated thing on it, but never the lightest (art round 9: a packed swarm whose paint outshone near-black hides read as one mass of its colour). The
// light is the bone band, the frost on its top edges and its hide's lit flank.

/** Hide: bodies, legs, heads (its lit steps a little lifted, so a lit flank reads as a form beside the paint). */
const HIDE = [0x121016, 0x1d1b22, 0x29272f, 0x37353d, 0x47454e];
/**
 * Bone: one band under the team back, tusks, flaps. Its top step stays lighter than the lightest seat's paint (yellow,
 * L* 73): the bone and the lit flank carry a beast's light, never its team back.
 */
const BONE = [0x383640, 0x504e59, 0x696772, 0x83808c, 0xbbb8c5];

/**
 * The Mouth's light as a beast carries it: out of the dark straight to the pale steps. The glow's deep violets sat on the
 * violet side's own paint (ΔE 7–12, tools/audit/teamcheck.mjs), so a violet Maw's back read as its throat.
 */
const THROAT = [HOLLOW, GLOW[3], GLOW[3], GLOW[4]];
/** A Brineling's sac: cold brine round a pale light (its deep violet pool was a fifth of the body, and the violet side's colour). */
const POOL = [ICE[1], ICE[2], GLOW[3], GLOW[4]];

/** A ramp step at light `v`, undithered: hide and bone in flat steps (the kit's dither checkered a crowd at night). */
const flat = (r: number[], v: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))];

const lit = (nx: number, ny: number) => 0.22 + 0.78 * Math.max(0, -0.55 * nx - 0.62 * ny + 0.56 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)));

/**
 * Team paint at light `v`, `k` up its plane (0 its foot … 1 its crest): the ramp's middle steps, a step lighter where
 * the light strikes and deep at the foot. Never its pale steps: on a near-black beast the paint was the lightest thing
 * on it, and a packed swarm read as one mass of its colour (art round 9); the bone band and the frost carry the light.
 * `pale` keeps the lit steps, for the few that stand alone and never in a packed line (the Overlorn, Hild, the Hand).
 */
const teamAt = (v: number, k: number, pale = false) => TEAM[k < 0.14 ? 1 : pale ? (v > 0.8 ? 4 : v > 0.55 ? 3 : 2) : v > 0.6 ? 3 : 2];

/**
 * A carapace: a hide ellipsoid whose upper `team` share is the back, dark chitin parted by `bands` seams that follow the
 * curve, over one band of bone (`plate`), lit a step above the hide. Big, quiet shapes: a back of many pale plates went
 * to noise in a crowd. The side is one dorsal stripe along the spine (DISTINCTNESS.md "The Rimeswarm", r13): in profile
 * the top `ridge` share of the form, head-on and from behind a band `spine` wide (of the half-width) up the middle of
 * the back and over the bone band. A whole team back made a packed swarm a mass of its colour. `rim`: the bottom share of the form in team
 * instead (the Overlorn's mantle); `back`: the back's ramp, when it isn't the hide (Hild's bone). `pale`: as teamAt.
 */
function shell(
  l: Pix,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  o: { team?: number; ridge?: number; spine?: number; rim?: number; back?: number[]; plate?: number; bands?: number; dir?: number; bias?: number; pale?: boolean } = {},
) {
  const pale = o.pale ?? false,
    team = o.team ?? 0.42,
    ridge = o.ridge ?? 0,
    spine = o.spine ?? 0,
    rim = o.rim ?? 0,
    back = o.back ?? HIDE,
    plate = o.plate ?? (pale ? 0.14 : 0.18),
    bands = o.bands ?? 2,
    dir = o.dir ?? 0,
    bias = o.bias ?? 0;
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    const v = lit(nx, ny) + bias;
    const up = (1 - ny) / 2;
    if (up < rim) return TEAM[pale && v > 0.45 ? 4 : 3];
    // (head-on the stripe runs on down over the bone band: kept to the foreshortened back, it was a square, the Council's plate)
    if (spine && Math.abs(nx) < spine && up > 1 - team - plate) return teamAt(v, 0.5, pale);
    if (up > 1 - team) {
      if (up > 1 - ridge) return teamAt(v, 0.5, pale);
      const f = ((nx * (dir || 1) + 1) / 2) * bands;
      if (bands > 1 && f - Math.floor(f) > 0.88 && f < bands - 0.5) return back[0];
      return flat(back, v + (back === HIDE ? 0.1 : 0));
    }
    if (up > 1 - team - plate) return flat(BONE, v + (pale ? 0.08 : 0.2));
    return flat(HIDE, v + 0.04);
  });
}

/** A lit hide limb from (x0, y0) to (x1, y1), tapering from `w0` to `w1` wide. */
function limb(l: Pix, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, ramp = HIDE, bias = 0) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n,
      y = y0 + ((y1 - y0) * i) / n;
    const r = (w0 + ((w1 - w0) * i) / n) / 2;
    for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++)
      for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) {
        const ex = xx + 0.5 - x,
          ey = yy + 0.5 - y;
        if (ex * ex + ey * ey > r * r + 0.25) continue;
        l.set(xx, yy, flat(ramp, lit(ex / Math.max(0.6, r), ey / Math.max(0.6, r)) + bias));
      }
  }
}

/**
 * A curved blade of ice from (x0, y0) bending through (x1, y1) to its tip at (x2, y2), `w` thick at the root: a lit
 * left face, a dark right face, a glint at the tip, the root in bone when `bone` is set. `dim` is for spines and
 * other points that aren't the weapon: a dozen bright tips a beast made a melee sparkle.
 */
function blade(l: Pix, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number, bone = false, dim = false) {
  const [hi, mid, lo, tip] = dim ? [ICE[1], ICE[0], HIDE[3], ICE[2]] : [ICE[2], ICE[1], ICE[0], ICE[3]];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      u = 1 - t;
    const x = u * u * x0 + 2 * u * t * x1 + t * t * x2;
    const y = u * u * y0 + 2 * u * t * y1 + t * t * y2;
    const r = Math.max(0.5, w * (1 - t * 0.85));
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const ex = xx + 0.5 - x,
          ey = yy + 0.5 - y;
        if (ex * ex + ey * ey > r * r) continue;
        const root = bone && t < 0.3;
        const k = ex + ey * 0.4;
        l.set(xx, yy, k < -r * 0.25 ? (root ? BONE[3] : hi) : k < r * 0.35 ? (root ? BONE[2] : mid) : root ? BONE[1] : lo);
      }
  }
  l.set(Math.round(x2), Math.round(y2), tip);
}

/** The team crest along a ridge through `pts`: ragged points rising off the back, deep at the root, each point frosted (`pale`: as teamAt, pale at the tips; `bare`: hide and bone, no team). */
function crest(l: Pix, pts: [number, number][], h = 2, pale = false, bare = false) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i],
      [bx, by] = pts[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
    for (let s = 0; s <= n; s++) {
      const x = Math.round(ax + ((bx - ax) * s) / n),
        y = Math.round(ay + ((by - ay) * s) / n);
      const tall = h + ((x + i) % 3 === 0 ? 1 : 0);
      for (let k = 0; k < tall; k++)
        if (bare) l.set(x, y - k, k === tall - 1 ? ICE[1] : k === 0 ? HIDE[2] : BONE[1]);
        else l.set(x, y - k, pale ? TEAM[k === tall - 1 ? (tall > h ? 5 : 4) : k === 0 ? 2 : 3] : k === tall - 1 && tall > h ? ICE[1] : TEAM[k === 0 ? 2 : 3]);
    }
  }
}

/** Team paint `w` px wide along a ridge through `pts`, on what the layer has drawn there (the Hydrolisk's neck behind its hood). */
function ridgeLine(l: Pix, pts: [number, number][], w: number) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i],
      [bx, by] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
    for (let s = 0; s <= n; s++) {
      const x = ax + ((bx - ax) * s) / n,
        y = Math.round(ay + ((by - ay) * s) / n);
      for (let k = 0; k < w; k++) {
        const px = Math.round(x - w / 2 + k);
        if (l.has(px, y)) l.set(px, y, TEAM[k === w - 1 ? 2 : 3]);
      }
    }
  }
}

/** Frost catching the top edge of a dark body: thin beasts went to a dark smear at 1× without it. */
const RIMLIT = [HIDE[2], HIDE[3], HIDE[4], BONE[3], BONE[4], BONE[4]];
const rimlit = (l: Pix) => skyEdge(l, HIDE, RIMLIT);

/** Earth turned up by a burrow: a cold grey-brown (r stays under the bake's red test). */
const EARTH = [0x221c1c, 0x332a28, 0x463c36, 0x5a504a];

// ---------------------------------------------------------------------------
// The frame sheet

interface Beast {
  cell: number;
  /** The foot row. */
  foot: number;
  draw: (v: View, act: Act, i: number) => Pix;
  /** Dug in: two frames going down, the mound, and the mound striking or breathing. */
  burrow?: (v: View, i: number) => Pix;
  /** The worker sat down after a minute idle (parody). */
  sit?: (v: View) => Pix;
  /** An alternate body for a morph that keeps its key (the Oversneer), drawn over its walk frames. */
  alt?: (v: View, i: number) => Pix;
  /** Walk frames (a flyer's wingbeat may want more). */
  walkN?: number;
  /** A flyer: brought down and crashed rather than slumped. */
  air?: boolean;
  /** Its own idle, four frames (a jaw working, a hulk shifting its weight); without one it breathes (idle.ts). */
  idle?: (v: View, i: number) => Pix;
  /** It never strikes (the Overlorn): no attack frames to draw. */
  unarmed?: boolean;
  /** Painted three-quarter views (`fq`, `bq`) for the diagonals, rather than the profile turned; `'fq'` paints only the
   * view toward the camera and turns the profile away. */
  quarter?: boolean | 'fq';
  /** It dies in its facing (round 13): struck and going down drawn from its parts (`draw` with act `fall`), and dead it
   * lies on its side along its heading (elms/rig.ts `laid`), not one squashed heap that lay E-W from every side; `'over'`
   * an upright thing (the Hand) toppled forward, its height laid along the ground (on its side, it lay a stub). */
  lies?: boolean | 'over';
}

/** The 8 headings (0 = south, clockwise via east) to the three drawn views. */
const VIEW8: View[] = ['down', 'side', 'side', 'side', 'up', 'side', 'side', 'side'];
/** A corpse's line on the ground by heading (elms/rig.ts `laid`: 0 east, 90 at the camera; S and N 30° off it), mirrored for the west. */
const LIE = [60, 45, 0, -45, -60, -45, 0, 45];

function sheetOf(b: Beast, team: number): MWFrames {
  const wn = b.walkN ?? 4;
  const sets: FrameSet[] = [
    { action: 'idle', n: b.idle ? 4 : 1 },
    { action: 'walk', n: wn },
  ];
  if (!b.unarmed) sets.push({ action: 'attack', n: 4 });
  if (b.sit) sets.push({ action: 'sit', n: 1 });
  if (b.alt) sets.push({ action: 'seer', n: wn });
  if (b.burrow) sets.push({ action: 'burrow', n: 4 });
  sets.push({ action: 'die', n: 3 });
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    // the diagonals: painted three-quarters where the beast has them; otherwise the profile turned a quarter toward the
    // camera or away (the swarm drew SE, E and NE as one profile), the round sac half as far. Foreshortened a
    // twentieth, not a tenth: the swarm's team colour is in thin bands, and a dropped column took a fifth of it
    const td = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const q = b.quarter === true || (b.quarter === 'fq' && td > 0);
    const v: View = q && td ? (td > 0 ? 'fq' : 'bq') : VIEW8[dir];
    const t = q ? 0 : td * (b.unarmed ? 0.5 : 1);
    const fx = (p: Pix) => teamed(dir > 4 ? flipX(t ? turned(p, t, 0.95) : p) : t ? turned(p, t, 0.95) : p, team);
    const walk = Array.from({ length: wn }, (_, i) => fx(b.draw(v, 'walk', i)));
    const idle = b.idle ? [0, 1, 2, 3].map((i) => fx(b.idle!(v, i))) : [walk[0]];
    const row = [...idle, ...walk];
    if (!b.unarmed) row.push(...[0, 1, 2, 3].map((i) => fx(b.draw(v, 'attack', i))));
    if (b.sit) row.push(fx(b.sit(v)));
    if (b.alt) for (let i = 0; i < wn; i++) row.push(fx(b.alt(v, i)));
    if (b.burrow) for (let i = 0; i < 4; i++) row.push(fx(b.burrow(v, i)));
    // (thrown back away from its heading: drawn facing east, its back is west, and mirrored for the west)
    const back = (v === 'side' ? 1 : v === 'fq' || v === 'bq' ? 0.7 : 0) * (dir > 4 ? 1 : -1);
    if (b.lies) {
      // (laid from the standing profile, the Cold Maw's open jaw stood up off the ground as a spike: from the slumped one)
      const side = b.draw('side', 'fall', 1);
      const dead = pooled(laid({ plan: b.lies === 'over' ? toppled(side) : side }, LIE[dir], b.foot, null));
      row.push(tint(fx(b.draw(v, 'fall', 0)), 0.92, 18), tint(fx(b.draw(v, 'fall', 1)), 0.95), tint(teamed(dir > 4 ? flipX(dead) : dead, team), 0.84));
    } else row.push(...(b.air ? crash(walk[0], b.foot, back) : death(walk[0], b.foot, back)));
    frames.push(row);
  }
  return { frames, w: b.cell, h: b.cell, ax: b.cell / 2, ay: b.foot, sets };
}

/**
 * A laid corpse over its own dark blood, out round it as the slumped heap's was (`slump`): `laid`'s pool, sized to a
 * soldier and set under the body's middle, was hidden under a beast.
 */
function pooled(body: Pix): Pix {
  const { x0, x1, y0, y1 } = bounds(body);
  const out = new Pix(body.w, body.h);
  if (x1 < 0) return out;
  const w = x1 - x0 + 1,
    h = y1 - y0 + 1;
  out.ellipse((x0 + x1 + 1) / 2, y1 + 0.5 - h * 0.15, w * 0.33 + 0.5, h * 0.12 + 2.2, (x, y, nx, ny) => (nx * nx + ny * ny > 0.6 && hash2(x, y, 3) < 0.4 ? null : BLOOD[ny < -0.2 ? 2 : nx > 0.3 ? 0 : 1]));
  out.blit(body, 0, 0);
  return out;
}

/** A profile turned a quarter forward about its middle: its top ahead, its foot behind, its front down the canvas. */
function toppled(q: Pix): Pix {
  const r = new Pix(q.w, q.h);
  for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) if (q.px[y * q.w + x]) r.set(q.h - 1 - y, x, q.px[y * q.w + x]);
  return r;
}

/** The extent of the drawn pixels. */
function bounds(p: Pix) {
  let x0 = p.w,
    x1 = -1,
    y0 = p.h,
    y1 = -1;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++)
      if (p.px[y * p.w + x]) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return { x0, x1, y0, y1 };
}

/**
 * The body pressed down onto its foot row (`k` of its height) and spread (`spread`), over a pool of dark blood the
 * size of `pool` (0 for none); its legs give and it settles into the ground.
 */
function slump(src: Pix, foot: number, k: number, spread: number, pool: number): Pix {
  const out = new Pix(src.w, src.h);
  const { x0, x1 } = bounds(src);
  const cx = (x0 + x1) / 2;
  if (pool) {
    const rx = ((x1 - x0) / 2) * pool;
    out.ellipse(cx, foot - 0.5, rx, 1.6 + pool, (x, y, nx, ny) => (nx * nx + ny * ny > 0.6 && hash2(x, y, 3) < 0.4 ? null : BLOOD[ny < -0.2 ? 2 : nx > 0.3 ? 0 : 1]));
  }
  for (let y = 0; y <= foot; y++)
    for (let x = 0; x < src.w; x++) {
      const sy = Math.round(foot - (foot - y) / k),
        sx = Math.round(cx + (x - cx) / spread);
      if (sy < 0) continue;
      const v = src.get(sx, sy);
      if (v) out.px[y * out.w + x] = v;
    }
  return out;
}

/** `src` resampled: the pixel drawn at (x, y) is the source's at `at(x, y)` (nearest). */
function warp(src: Pix, at: (x: number, y: number) => [number, number]): Pix {
  const out = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const [sx, sy] = at(x, y);
      const v = src.get(Math.round(sx), Math.round(sy));
      if (v) out.px[y * out.w + x] = v;
    }
  return out;
}

/**
 * Struck: thrown back off its feet and its legs gone under it in the same instant. In profile it rears back (`back` −1
 * west, 1 east, `lean` px a row) as it drops to `k` of its height; head-on or from behind it drops and splays.
 */
function reel(body: Pix, foot: number, back: number, k: number, lean: number): Pix {
  const { x0, x1 } = bounds(body);
  const cx = (x0 + x1) / 2,
    spread = back ? 1 : 1.16;
  return warp(body, (x, y) => {
    const h = (foot - y) / k;
    return [cx + (x - cx - back * lean * h) / spread, foot - h];
  });
}

/** Hit and thrown back, its legs already gone; then down on its side; then broken in its blood with chips of plate and ice. */
function death(body: Pix, foot: number, back = 0): Pix[] {
  const last = tint(slump(body, foot, 0.4, 1.18, 1.1), 0.84);
  const { x0, x1 } = bounds(body);
  for (let i = 0; i < 6; i++) {
    const x = Math.round(x0 - 2 + hash2(i, 1, 9) * (x1 - x0 + 4)),
      y = foot - Math.floor(hash2(i, 2, 9) * 3);
    if (!last.has(x, y)) last.set(x, y, i & 1 ? BONE[2] : ICE[1]);
  }
  const fell = reel(slump(body, foot, 0.55, 1.12, 0.7), foot, back, 1, 0.35);
  return [tint(reel(body, foot, back, back ? 0.78 : 0.66, 0.45), 0.92, 18), fell, last];
}

/** `src` turned `a` radians about (cx, cy). */
function turn(src: Pix, cx: number, cy: number, a: number): Pix {
  const c = Math.cos(a),
    s = Math.sin(a);
  return warp(src, (x, y) => [cx + (x - cx) * c + (y - cy) * s, cy - (x - cx) * s + (y - cy) * c]);
}

/** A flyer struck down: hit and pitched over, nose down, dropping; then falling; then crashed flat on the ground. */
function crash(body: Pix, foot: number, back = 0): Pix[] {
  const { x0, x1, y0, y1 } = bounds(body);
  const hit = turn(body, (x0 + x1) / 2, (y0 + y1) / 2, back ? back * 0.5 : 0.42);
  const drop = new Pix(body.w, body.h);
  drop.blit(hit, 0, 2);
  return [tint(drop, 0.92, 18), downed(body, false, false, foot), tint(downed(body, true, false, foot), 0.84)];
}

/** A mound of turned earth crusted with rime, `w` across and `h` high at (cx, foot), with the team frill along its crest. */
function mound(p: Pix, cx: number, foot: number, w: number, h: number, seed: number, breathe = 0) {
  L(p, (l) => {
    l.ellipse(cx, foot, w / 2, h + breathe, (x, y, nx, ny) => {
      if (ny > 0.15) return null;
      const lit = -nx * 0.45 - ny * 0.7;
      const crust = hash2(x, y, seed) < 0.45 - ny * 0.4;
      return crust ? tone(RIME, 0.45 + lit * 0.5, x, y) : tone(EARTH, 0.4 + lit * 0.6, x, y);
    });
    // (two rows wide: a burrowed unit keeps its side visible to its owner)
    crest(l, [
      [cx - Math.round(w * 0.26), foot - h - breathe + 1],
      [cx + Math.round(w * 0.26), foot - h - breathe + 1],
    ], 2);
    // the Mouth looking out through the dirt
    l.set(cx + Math.round(w * 0.22), foot - Math.round(h * 0.45), GLOW[3]);
  });
}

/** A spray of earth and rime round a unit going down or coming up. */
function spray(p: Pix, cx: number, foot: number, w: number, seed: number) {
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * (0.1 + hash2(i, 0, seed) * 0.8);
    const r = w / 2 + hash2(i, 1, seed) * 3;
    const x = Math.round(cx - Math.cos(a) * r),
      y = Math.round(foot - Math.sin(a) * r * 0.5);
    p.set(x, y, i & 1 ? EARTH[2] : RIME[2]);
  }
}

/** The common burrow: the body sinking into a ring of spray, then the mound (it breathes on the fourth frame). */
function sinking(draw: Beast['draw'], foot: number, w: number, h: number) {
  return (v: View, i: number) => {
    const body = draw(v, 'walk', 0);
    if (i < 2) {
      const p = slump(body, foot + 1, i ? 0.3 : 0.6, 1, 0);
      // only what is above the ground shows
      for (let y = foot + 1; y < p.h; y++) for (let x = 0; x < p.w; x++) p.px[y * p.w + x] = 0;
      if (i) mound(p, Math.round(p.w / 2), foot, w * 0.8, h - 1, 7);
      spray(p, p.w / 2, foot, w, i + 3);
      return p;
    }
    const p = new Pix(body.w, body.h);
    mound(p, Math.round(p.w / 2), foot, w, h, 7, i === 3 ? 1 : 0);
    return p;
  };
}

// ---------------------------------------------------------------------------
// The Rimeling (melee): two to a larva; low, lean and quick, scythes held forward, ice spines swept back

/** The Rimeling's scythe forelimb from the shoulder (sx, sy): 0 at guard, 1 reared, 2 slashing, 3 struck down. */
function lingScythe(l: Pix, sx: number, sy: number, pose: number, s = 1) {
  const c = [
    [sx + 3 * s, sy - 2, sx + 5 * s, sy + 1],
    [sx + 1 * s, sy - 5, sx + 4 * s, sy - 5],
    [sx + 4 * s, sy - 1, sx + 7 * s, sy + 2],
    [sx + 3 * s, sy + 2, sx + 5 * s, sy + 5],
  ][pose];
  blade(l, sx, sy, c[0], c[1], c[2], c[3], 1);
}

/**
 * The Rimeling three-quarters, as wide as head-on: toward the camera its head low at the front of the back with both
 * eyes and the mandibles, the near scythe across the face and the far one past it, the spines swept up behind; away,
 * the team back nearest with the tail curled under it and the scythes reaching on past the far shoulder.
 */
function rimelingQuarter(p: Pix, toward: boolean, pose: number, st: number, bob: number, dx: number, foot: number, by: number) {
  const cx = 9 + dx;
  // fore and hind feet each side, a row further up the ground on the far side
  const legs = (near: boolean) => (l: Pix) => {
    const fy = near ? foot : foot - 1,
      ramp = near ? 0 : -0.2;
    const [fore, hind] = toward === near ? [cx - 1, cx - 5] : [cx + 5, cx + 1];
    const sw = near ? st : -st;
    limb(l, fore + (toward === near ? 2 : -1), by + 2, fore + sw, fy, near ? 1.6 : 1.4, 1.1, HIDE, ramp);
    limb(l, hind + (toward === near ? 2 : -1), by + 2, hind - sw, fy, near ? 1.6 : 1.4, 1.1, HIDE, ramp);
    if (near) {
      l.set(fore + sw, fy, ICE[2]);
      l.set(hind - sw, fy, ICE[2]);
    }
  };
  const scythe = (l: Pix, sx: number, sy: number, k = 0.8) => lingScythe(l, sx, sy, pose, k);
  L(p, (l) => {
    legs(false)(l);
    // the spines swept up and back off both shoulders
    // (laid back low: stood up, they squared the Rimeling into a box)
    blade(l, cx - 1, by, cx - 4, by - 2, cx - 7, by - 2, 1.1, false, true);
    blade(l, cx + 1, by - 1, cx - 1, by - 3, cx - 4, by - 4, 1, false, true);
    if (toward) {
      scythe(l, cx + 5, by + 1);
      limb(l, cx - 3, by + 1, cx - 6, by + 2 - bob, 1.6, 0.8);
    } else {
      scythe(l, cx + 2, by);
      ball(l, cx + 4, by + 0.5, 2, 1.6, HIDE, -0.06);
    }
  });
  L(p, (l) => {
    shell(l, cx, by + 0.5, 4.6, 2.8, { team: toward ? 0.6 : 0.64, ridge: 0.4, bands: 2, dir: -1 });
    // (the head-on crest's length: the profile's whole-back frill turned an eighth was a third more team than either)
    crest(l, [
      [cx - 3, by - 1],
      [cx + 2, by - 2],
    ], 2);
    if (toward) {
      // the head low at the front, turned with the body: both eyes, the near one larger, a hollow that opens to bite
      ball(l, cx + 4, by + 2.5, 2.4, 1.8, HIDE, 0.08);
      l.rect(cx + 3, by + 3, 3, pose >= 2 ? 2 : 1, HOLLOW);
      l.set(cx + 2, by + 4, ICE[2]);
      l.set(cx + 6, by + 4, ICE[2]);
      eye(l, cx + 3, by + 2, true);
      l.set(cx + 5, by + 2, GLOW[3]);
    } else limb(l, cx - 2, by + 2, cx - 3 - bob, by + 5, 1.4, 0.8);
    rimlit(l);
  });
  L(p, (l) => {
    legs(true)(l);
    // (the near scythe at full reach: drawn in, the turned Rimeling was the Brineling's round lump)
    scythe(l, toward ? cx + 3 : cx + 4, by + 3, 1);
  });
  return p;
}

function rimeling(v: View, act: Act, i: number): Pix {
  const p = new Pix(20, 20);
  const walk = act === 'walk',
    idle = act === 'idle';
  const st = walk ? [0, 1, 0, -1][i] : 0;
  // at rest it crouches a breath and flexes its scythes, restless
  const bob = (walk && i % 2) || (idle && i === 3) ? 1 : 0;
  const pose = walk ? 0 : idle ? [0, 0, 1, 0][i] : [1, 2, 3, 3][i];
  const dx = walk || idle ? 0 : [0, 1, 2, 1][i];
  const foot = 17,
    by = 11 + bob + (pose === 3 ? 1 : 0);
  if (v === 'fq' || v === 'bq') return rimelingQuarter(p, v === 'fq', pose, st, bob, dx, foot, by);
  if (v === 'side') {
    L(p, (l) => {
      // far legs and the far scythe
      limb(l, 6 + dx, by + 2, 4 + st + dx, by + 4, 1.4, 1.2, HIDE, -0.2);
      limb(l, 4 + st + dx, by + 4, 5 + st + dx, foot, 1.2, 1, HIDE, -0.2);
      limb(l, 11 + dx, by + 2, 12 - st + dx, foot, 1.4, 1, HIDE, -0.2);
      lingScythe(l, 12 + dx, by + 1, pose);
    });
    L(p, (l) => {
      // a spine swept back off the shoulders, the Rimeling's wing
      blade(l, 9 + dx, by, 7 + dx, by - 2, 3 + dx, by - 3, 1.2, false, true);
    });
    L(p, (l) => {
      limb(l, 5 + dx, by + 1, 2 + dx, by + 3 - bob, 1.6, 0.8);
      shell(l, 8.5 + dx, by + 1, 4.6, 2.6, { team: 0.55, ridge: 0.4, plate: 0.15, bands: 2, dir: -1 });
      // (the frill runs the whole back: at night a stub of team colour left a grey curl like a stone)
      crest(l, [
        [4 + dx, by],
        [7 + dx, by - 1],
        [11 + dx, by - 1],
      ], 2);
      // the head thrust low and forward, mandibles of ice, a violet pin
      ball(l, 14 + dx, by + 2, 2.4, 1.8, HIDE, 0.06);
      l.set(16 + dx, by + 2, pose >= 2 ? HOLLOW : SINEW[2]);
      l.set(16 + dx, by + 3, HOLLOW);
      l.set(17 + dx, by + 1 + (pose >= 2 ? 0 : 1), ICE[3]);
      l.set(17 + dx, by + 4, ICE[2]);
      eye(l, 14 + dx, by + 1, true);
      rimlit(l);
    });
    L(p, (l) => {
      limb(l, 7 + dx, by + 2, 5 - st + dx, by + 4, 1.8, 1.4);
      limb(l, 5 - st + dx, by + 4, 6 - st + dx, foot, 1.4, 1.1);
      limb(l, 11 + dx, by + 2, 12 + st + dx, foot, 1.6, 1.1);
      l.set(6 - st + dx, foot, ICE[2]);
      l.set(12 + st + dx, foot, ICE[2]);
      lingScythe(l, 13 + dx, by + 2, pose);
    });
    return p;
  }
  const cx = 10,
    front = v === 'down';
  L(p, (l) => {
    for (const s of [-1, 1]) {
      const k = s * st > 0 ? 1 : 0;
      limb(l, cx + s * 3, by + 1, cx + s * (6 + k), foot, 1.4, 1, HIDE, -0.1);
      limb(l, cx + s * 2, by + 2, cx + s * (4 - k), foot, 1.4, 1, HIDE, -0.15);
    }
    // the spines swept back and out low off either shoulder: a low wedge head-on, not a box
    for (const s of [-1, 1]) blade(l, cx + s * 2, by, cx + s * 4, by - 2, cx + s * 7, by - 2, 1, false, true);
  });
  L(p, (l) => {
    shell(l, cx, by + 0.5, 4.4, 2.8, { team: front ? 0.62 : 0.66, spine: 0.36, bands: 1 });
    crest(l, [
      [cx - 1, by - 2],
      [cx + 1, by - 2],
    ], 2);
    if (front) {
      ball(l, cx, by + 3, 2.4, 1.8, HIDE, 0.08);
      l.rect(cx - 1, by + 4, 3, pose >= 2 ? 2 : 1, HOLLOW);
      l.set(cx - 2, by + 5, ICE[2]);
      l.set(cx + 2, by + 5, ICE[2]);
      eye(l, cx - 1, by + 2);
      eye(l, cx + 1, by + 2);
    } else limb(l, cx, by + 2, cx + 1 - bob, by + 5, 1.4, 0.8);
  });
  L(p, (l) => {
    // the scythes held either side, hooking in (struck down across the face)
    for (const s of [-1, 1]) {
      const sx = cx + s * 4,
        sy = by + 1;
      if (pose === 1) blade(l, sx, sy, sx + s * 1, sy - 5, sx - s * 1, sy - 6, 1);
      else if (pose >= 2) blade(l, sx, sy, sx - s * 1, sy + 3, sx - s * 3, sy + 4, 1);
      // at guard the claws held out low and forward, hooked in
      else blade(l, sx, sy, sx + s * 3, sy + 1, sx + s * 2, sy + 3, 1);
    }
  });
  return p;
}

// ---------------------------------------------------------------------------
// The Drain (worker): hatched to cut the frost; a plated dome on four legs, two ice sickles raised, no face

/** The Drain's sickle from (sx, sy): raised and hooked forward at rest; 1–3 the cutting stroke; 4 folded (sat). */
function drainSickle(l: Pix, sx: number, sy: number, pose: number, s = 1) {
  const c = [
    [sx + 1 * s, sy - 5, sx + 4 * s, sy - 5],
    [sx - 1 * s, sy - 6, sx + 2 * s, sy - 7],
    [sx + 5 * s, sy - 2, sx + 7 * s, sy + 2],
    [sx + 4 * s, sy + 2, sx + 5 * s, sy + 6],
    [sx - 3 * s, sy - 1, sx - 6 * s, sy + 1],
  ][pose];
  blade(l, sx, sy, c[0], c[1], c[2], c[3], 1.1);
}

/**
 * The frost ore the Drain cuts, carried on its back: a faceted lump of frosted stone, its crest higher than the dome and the head
 * (in flat black it is the Drain's hump, with the sickles the two hooks; a worker carries a load).
 */
function ore(l: Pix, cx: number, base: number, w: number, h: number) {
  const x0 = cx - w / 2,
    x1 = cx + w / 2;
  l.poly([
    [x0, base],
    [x0, base - h * 0.6],
    [x0 + w * 0.3, base - h],
    [x1 - w * 0.25, base - h],
    [x1, base - h * 0.5],
    [x1, base],
  ], (x, y) => {
    // facets: lit up-left, a mid face, the shadowed right, in the bone greys (in ice, a sheet of it sat on the teal
    // side's paint, tools/audit/teamcheck.mjs); a glint of ice on the crest
    const u = (x + 0.5 - x0) / w,
      v = (y + 0.5 - (base - h)) / h;
    return u + v * 0.6 < 0.55 ? BONE[2] : u - v * 0.3 > 0.55 ? HIDE[2] : BONE[1];
  });
  l.set(Math.round(x0 + w * 0.35), Math.round(base - h) + 1, ICE[3]);
}

/**
 * The Drain three-quarters: toward the camera (`toward`, facing south-east) the face and the near sickle under the
 * dome's lip, the abdomen dragging up behind; away (north-east) the abdomen nearest, the sickles up past the dome. Its
 * feet stand on the ground where the head-on and the profile put them, turned an eighth, so the body is as wide as
 * head-on: the near pair planted low, the far pair a row up the ground, swinging along the heading.
 */
function drainQuarter(toward: boolean, pose: number, st: number, bob: number, sit: boolean): Pix {
  const p = new Pix(24, 24);
  const foot = 21,
    cx = 11;
  const by = 14 + bob + (sit ? 2 : 0) + (pose === 3 ? 1 : 0);
  const legY = sit ? foot - 1 : foot;
  // (the near side is the camera's left facing south-east, its right facing north-east)
  const leg = (l: Pix, rx: number, fx: number, near: boolean, swing: number) => {
    const fy = legY - (near ? 0 : 1);
    limb(l, rx, by + 2.5, fx + swing, fy, near ? 1.9 : 1.6, near ? 1.2 : 1.1, HIDE, near ? 0 : -0.2);
    if (near) l.set(fx + swing, fy, ICE[2]);
  };
  const sickle = (l: Pix, sx: number, sy: number) => drainSickle(l, sx, sy, sit ? 4 : pose);
  if (toward) {
    L(p, (l) => {
      leg(l, cx + 3, 18, false, st);
      leg(l, cx, 12, false, -st);
      sickle(l, cx + 4, by - 4);
    });
    L(p, (l) => shell(l, cx - 4.5, by + 0.5, 3.6, 2.8, { team: 0.3, ridge: 0.3, plate: 0.34, bands: 2, dir: -1, bias: -0.06 }));
    if (!sit) L(p, (l) => ore(l, cx - 3.5, by - 2, 6, 8));
  } else
    L(p, (l) => {
      leg(l, cx - 1, 10, false, -st);
      leg(l, cx - 4, 4, false, st);
      sickle(l, cx - 1, by - 4);
      sickle(l, cx + 3, by - 2);
      // the ore past the dome's far rim, its crest over it (laid on the near abdomen, it hid the team back)
      if (!sit) ore(l, cx - 5, by - 2, 6, 7);
      // the head under the dome's far lip, its mandibles out past it
      ball(l, cx + 4.5, by + 1, 2.4, 2, HIDE, -0.06);
      l.set(cx + 7, by + 1, SINEW[3]);
    });
  L(p, (l) => {
    shell(l, cx, by, 5.4, 4.1, { team: toward ? 0.55 : 0.52, ridge: 0.5, bands: 2, dir: -1 });
    crest(l, [
      [cx - 4, by - 3],
      [cx, by - 4],
      [cx + 3, by - 3],
    ], 2);
  });
  if (toward)
    L(p, (l) => {
      // the head low under the dome's lip, turned with it: a hollow of a mouth, sinew mandibles, a pin of violet
      ball(l, cx + 4.5, by + 2.5, 2.5, 2, HIDE, 0.06);
      l.rect(cx + 4, by + 3, 3, 1, HOLLOW);
      l.set(cx + 3, by + 4, SINEW[3]);
      l.set(cx + 7, by + 3, SINEW[3]);
      eye(l, cx + 4, by + 2, true);
      rimlit(l);
    });
  else L(p, (l) => shell(l, cx - 3.5, by + 3, 3.6, 2.6, { team: 0.3, ridge: 0.3, plate: 0.34, bands: 1, bias: -0.08 }));
  L(p, (l) => {
    if (toward) {
      leg(l, cx - 2, 10, true, st);
      leg(l, cx - 4, 4, true, -st);
      sickle(l, cx, by - 2);
    } else {
      leg(l, cx + 3, 18, true, -st);
      leg(l, cx + 1, 12, true, st);
    }
  });
  return p;
}

function drainBody(v: View, pose: number, st: number, bob: number, sit = false): Pix {
  if (v === 'fq' || v === 'bq') return drainQuarter(v === 'fq', pose, st, bob, sit);
  const p = new Pix(24, 24);
  const foot = 21;
  const by = 14 + bob + (sit ? 2 : 0) + (pose === 3 ? 1 : 0);
  const legY = sit ? foot - 1 : foot;
  if (v === 'side') {
    L(p, (l) => {
      limb(l, 9, by + 2, 7 - st, legY, 1.6, 1.1, HIDE, -0.2);
      limb(l, 14, by + 2, 15 + st, legY, 1.6, 1.1, HIDE, -0.2);
      drainSickle(l, 12, by - 3, sit ? 4 : pose);
    });
    // the abdomen dragging behind, segmented, banded in bone (the team keeps to the dome), the ore lump riding on it
    L(p, (l) => shell(l, 6, by + 2, 4, 3, { team: 0.3, ridge: 0.3, plate: 0.34, bands: 2, dir: -1, bias: -0.06 }));
    if (!sit) L(p, (l) => ore(l, 7, by - 1, 6, 8));
    L(p, (l) => {
      // the dome: a high plated carapace, the team frill along its ridge
      shell(l, 11.5, by, 5, 4.2, { team: 0.55, ridge: 0.4, bands: 2, dir: -1 });
      crest(l, [
        [8, by - 3],
        [11, by - 4],
        [14, by - 3],
      ], 2);
    });
    L(p, (l) => {
      // the head low under the dome's lip: a hollow, a pin of violet, sinew mandibles
      ball(l, 16.5, by + 2, 2.4, 2, HIDE, 0.05);
      l.rect(17, by + 3, 2, 1, HOLLOW);
      l.set(18, by + 2, HOLLOW);
      l.set(19, by + 3, SINEW[3]);
      eye(l, 17, by + 1);
      rimlit(l);
    });
    L(p, (l) => {
      limb(l, 10, by + 3, 8 + st, legY, 1.9, 1.2);
      limb(l, 13, by + 3, 12 - st, legY, 1.9, 1.2);
      l.set(8 + st, legY, ICE[2]);
      l.set(12 - st, legY, ICE[2]);
      drainSickle(l, 16, by - 2, sit ? 4 : pose);
    });
    return p;
  }
  const cx = 12,
    front = v === 'down';
  L(p, (l) => {
    for (const s of [-1, 1]) {
      const k = s * st > 0 ? 1 : 0;
      limb(l, cx + s * 4, by + 2, cx + s * (8 + k), legY, 1.8, 1.2, HIDE, -0.1);
      limb(l, cx + s * 2, by + 3, cx + s * (5 - k), legY, 1.8, 1.2, HIDE, -0.15);
    }
  });
  const sickles = (l: Pix) => {
    for (const s of [-1, 1]) {
      const sx = cx + s * 3,
        sy = by - 3;
      if (sit) blade(l, sx, sy, sx + s * 3, sy, sx + s * 5, sy + 2, 1.1);
      else if (pose <= 1) blade(l, sx, sy, sx + s * 2, sy - 4 - pose, sx - s * 0, sy - 6 - pose, 1.1);
      else blade(l, sx, sy, sx - s * 0, sy + 3, sx - s * 2, sy + 5 + (pose === 3 ? 1 : 0), 1.1);
    }
  };
  // (head-on only its crest over the dome, low between the sickles: higher, it filled the sky between the two hooks)
  // (from behind too it sits past the dome, its crest over it: laid on the near abdomen, it hid the team back)
  if (!sit) L(p, (l) => ore(l, cx + 0.5, by - 2, front ? 5 : 6, front ? 3.4 : 7.5));
  if (!front) L(p, sickles);
  L(p, (l) => {
    if (!front) shell(l, cx, by + 3, 3.6, 2.6, { team: 0.4, spine: 0.4, plate: 0.34, bands: 1, bias: -0.08 });
    shell(l, cx, by, 5.4, 4, { team: front ? 0.55 : 0.5, spine: 0.4, bands: 2 });
    crest(l, [
      [cx - 1, by - 3],
      [cx + 1, by - 3],
    ], 2);
  });
  if (front) {
    L(p, (l) => {
      ball(l, cx, by + 3, 2.6, 2, HIDE, 0.08);
      l.rect(cx - 1, by + 4, 3, 1, HOLLOW);
      l.set(cx - 2, by + 5, SINEW[3]);
      l.set(cx + 2, by + 5, SINEW[3]);
      eye(l, cx, by + 2);
    });
    L(p, sickles);
  }
  return p;
}

function drain(v: View, act: Act, i: number): Pix {
  if (act === 'walk') return drainBody(v, 0, [0, 1, 0, -1][i], i % 2);
  const p = drainBody(v, [1, 2, 3, 0][i], 0, 0);
  // the stroke bites the frost: a chip of ice flies off the struck ground
  if (i === 2) {
    const x = v === 'side' ? 21 : v === 'down' || v === 'up' ? 9 : 19;
    p.set(x, 19, ICE[3]);
    p.set(x + 1, 18, ICE[2]);
    p.set(x - 1, 17, RIME[3]);
  }
  return p;
}

// ---------------------------------------------------------------------------
// The Hydrolisk (ranged): an upright serpent with a frost hood

/**
 * The hood: a cowl of bone plate fanned from (x, y) between angles a0 and a1 out to `len`, ribbed in chitin, each rib
 * tipped in ice, and graphite webbing along its outer rim between the ribs. `back` shows its chitin underside.
 */
function cowl(l: Pix, x: number, y: number, a0: number, a1: number, n: number, len: number, back = false, far = 1, farSide = 1) {
  const pts: [number, number][] = [[x, y]];
  const tips: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const a = a0 + ((a1 - a0) * k) / (n - 1);
    const ln = len * (0.86 + 0.14 * Math.sin((k / (n - 1)) * Math.PI));
    // (three-quarters, the half on the `farSide` turned away and drawn `far` as wide)
    const kx = Math.cos(a) * farSide > 0 ? far : 1;
    tips.push([x + Math.cos(a) * ln * kx, y + Math.sin(a) * ln]);
    pts.push([x + Math.cos(a) * (ln - 1.2) * kx, y + Math.sin(a) * (ln - 1.2)]);
  }
  // a band of graphite webbing round a dark chitin throat, lit only up-left (mauve sinew read lilac-grey, a pink mass
  // in a packed line: the Rimeswarm's violet is only in a mouth or an eye). The side is never the webbing: it is a crest
  // up the hood's middle and the dorsal plate down the back (the callers' ridgeLine), where every Rime wears it
  // (DISTINCTNESS.md "The Rimeswarm", r13); a team hood made a packed line of Hydrolisks a field of the side's fans
  const inner = 0.5;
  l.poly(pts, (px, py) => {
    const d = Math.hypot(px + 0.5 - x, py + 0.5 - y) / len;
    const lit = (x - px) * 0.05 + (y - py) * 0.07;
    if (d > inner) return d > 0.82 ? HIDE[1] : HIDE[lit > 0.25 ? 3 : 2];
    return back ? tone(HIDE, 0.45 + lit, px, py) : d < 0.22 ? tone(BONE, 0.5 + lit, px, py) : tone(HIDE, 0.5 + lit, px, py);
  });
  // ribs through the throat; every other one runs on out as a bone strut, parting the team webbing into vanes (a
  // whole disc of team paint was the largest and lightest thing on a Hydrolisk, and a packed line read as one mass of
  // its colour); their tips stand off the rim as dim points
  tips.forEach(([tx, ty], k) => {
    l.line(x, y, x + (tx - x) * inner, y + (ty - y) * inner, back ? HIDE[0] : HIDE[1]);
    if ((n > 7 || k % 2) && k > 0 && k < n - 1) l.line(x + (tx - x) * inner, y + (ty - y) * inner, x + (tx - x) * 0.8, y + (ty - y) * 0.8, back ? HIDE[2] : BONE[2]);
    l.set(Math.round(tx), Math.round(ty), ICE[2]);
  });
}

/**
 * The Hydrolisk three-quarters, standing: the coil spread on the ground with its tail trailing behind, the body rising
 * out of it, and the hood a fan as broad as head-on, its far half turned away. Toward the camera the face looks out
 * of the hood ahead of its middle, the folded scythes either side of the chest; away, the hood's team back is nearest
 * with the snout past its far rim, and the spines run down the back.
 */
function hydroliskQuarter(p: Pix, toward: boolean, sway: number, reach: number, flare: number, spit: boolean, foot: number) {
  const cx = 14 + sway;
  const s = toward ? 1 : -1;
  // the head thrown forward and down to spit (toward the camera), forward and up away from it
  const hx = cx + 1 + reach,
    hy = 10 - flare + (reach > 0 ? s : 0);
  const body = (l: Pix) => {
    // the coil on the ground, its tail trailing back from the heading (up the ground facing south-east, down it facing north-east)
    ball(l, cx - 1, foot - 1.5, 5.5, 2.4, HIDE, -0.05);
    const ty = toward ? foot - 4 : foot;
    limb(l, cx - 5, foot - 2, cx - 8, ty + (sway > 0 ? 1 : 0), 3.2, 1.6, HIDE, -0.08);
    blade(l, cx - 8, ty + (sway > 0 ? 1 : 0), cx - 9, ty - 1, cx - 10, ty - 1 + (toward ? 0 : 1), 0.8, false, true);
    limb(l, cx, foot - 2, cx, 17, 4.8, 4.6);
    limb(l, cx, 17, hx - 1, hy + 3, 4.6, 3.4);
    if (toward) for (let y = hy + 5; y < foot - 3; y++) l.rect(cx, y, 2, 1, y % 4 === 0 ? HIDE[2] : BONE[1]);
    else {
      for (let y = hy + 6; y < foot - 3; y += 5) blade(l, cx - 2, y, cx - 3, y - 1, cx - 4, y - 1, 0.8, false, true);
      // the dorsal ridge down the back, toward the viewer
      ridgeLine(l, [[hx - 1, hy + 3], [cx, 17], [cx, foot - 4]], 3);
    }
    rimlit(l);
  };
  const arm = (l: Pix, x: number, side: number) =>
    spit ? blade(l, x, 15, x + 3, 16, x + 6, 18, 1) : blade(l, x, 15, x + side * 2, 17, x + side * 2, 13, 1);
  if (toward) {
    L(p, (l) => {
      cowl(l, hx - 1, hy + 2, Math.PI * (0.9 + flare * 0.04), Math.PI * (2.1 - flare * 0.04), 9, 9.5 + flare * 0.5, false, 0.75, 1);
      ridgeLine(l, [[hx - 1, hy - 7], [hx - 1, hy]], 3);
      ridgeLine(l, [[hx - 1, hy - 5], [hx - 1, hy - 2]], 5);
    });
    L(p, (l) => arm(l, cx + 3, 1));
    L(p, body);
    L(p, (l) => {
      // the face turned with the hood: the snout ahead of the middle, the near eye larger
      ball(l, hx + 0.5, hy + 2, 2.6, 2.5, HIDE, 0.08);
      limb(l, hx + 1, hy + 2.5, hx + 3, hy + 3, 2, 1.6);
      eye(l, hx - 1, hy + 1, true);
      eye(l, hx + 2, hy + 1);
      l.rect(hx, hy + 3, 3, spit ? 2 : 1, spit ? GLOW[3] : HOLLOW);
      if (spit) l.set(hx + 2, hy + 3, GLOW[4]);
    });
    L(p, (l) => arm(l, cx - 3, -1));
  } else {
    L(p, (l) => {
      arm(l, cx + 2, 1);
      // the head behind the hood, its snout out past the near rim
      ball(l, hx + 1.5, hy + 1.5, 2.4, 2.2, HIDE, -0.04);
      limb(l, hx + 2, hy + 1.5, hx + 5, hy + 1, 2, 1.4);
      if (spit) l.set(hx + 5, hy + 1, GLOW[4]);
    });
    L(p, body);
    L(p, (l) => {
      cowl(l, hx - 1, hy + 2, Math.PI * 0.9, Math.PI * 2.1, 9, 9.5 + flare * 0.5, true, 0.75, -1);
      ridgeLine(l, [[hx - 1, hy - 7], [hx - 1, hy + 2]], 3);
      ridgeLine(l, [[hx - 1, hy - 5], [hx - 1, hy - 2]], 5);
    });
  }
  return p;
}

function hydrolisk(v: View, act: Act, i: number): Pix {
  const p = new Pix(28, 28);
  const foot = 25;
  const sway = act === 'walk' ? [0, 1, 0, -1][i] : act === 'idle' ? [0, 0, 1, 0][i] : 0;
  // to spit: the head drawn back with the hood flared, then thrown forward, the throat lit
  const reach = act !== 'attack' ? 0 : [-1, 2, 1, 0][i];
  // (at rest the hood flares once, tasting the air)
  const flare = (act === 'attack' && i < 2) || (act === 'idle' && i === 2) ? 1 : 0;
  const spit = act === 'attack' && (i === 1 || i === 2);
  if (v === 'fq' || v === 'bq') return hydroliskQuarter(p, v === 'fq', sway, reach, flare, spit, foot);
  if (v === 'side') {
    const nx = 15 + reach,
      ny = 10 - flare;
    // the hood in profile: a broad fan back and up over the neck, the horizontal span the ranged rule asks
    L(p, (l) => cowl(l, nx - 1, ny + 1, Math.PI * (0.96 - flare * 0.06), Math.PI * 1.6, 5, 10 + flare * 0.5));
    L(p, (l) => {
      // the coil on the ground behind, rippling as it slides
      limb(l, 15, foot - 1, 9, foot - 1 - (sway > 0 ? 1 : 0), 5, 4, HIDE, -0.05);
      limb(l, 9, foot - 1 - (sway > 0 ? 1 : 0), 4, foot - 2 + sway, 4, 1.6, HIDE, -0.08);
      // reared up in an S, into the neck
      limb(l, 14, foot - 1, 12 + sway * 0.5, 18, 4.8, 4.4);
      limb(l, 12 + sway * 0.5, 18, nx - 1, ny + 3, 4.4, 3.4);
      // a quiet band of scutes down its front, a seam every fourth row (bright seams striped it like a pillar)
      for (let y = ny + 4; y < foot - 1; y++) {
        let x1 = -1;
        for (let x = l.w - 1; x >= 0 && x1 < 0; x--) if (l.has(x, y)) x1 = x;
        if (x1 < 0) continue;
        for (const k of [1, 2]) l.set(x1 - k + 1, y, y % 4 === 0 ? HIDE[2] : k === 1 ? BONE[1] : HIDE[3]);
      }
      // and the side's dorsal plate down its back, from behind the hood to where it rises off the coil (run on along the
      // coil, the ridge bent into a team Y with the spines in a packed line)
      for (let y = ny + 2; y <= foot - 6; y++) {
        let x0 = -1;
        for (let x = 0; x < l.w && x0 < 0; x++) if (l.has(x, y)) x0 = x;
        if (x0 >= 0) for (const k of [0, 1, 2]) l.set(x0 + k, y, TEAM[k === 2 ? 2 : 3]);
      }
      rimlit(l);
    });
    L(p, (l) => {
      // (two spines, not three: a ladder of pale spines down the back striped it like a frosted pillar at night)
      // (dark hide, not the side's colour: team spines off the ridge were the arms of that Y)
      for (const [x, y] of [[10, 14], [9, 20]] as const) {
        const sp = new Pix(l.w, l.h);
        blade(sp, x + sway * 0.5, y, x - 2 + sway * 0.5, y - 1, x - 4 + sway * 0.5, y, 1, false, true);
        for (let j = 0; j < sp.h; j++) for (let k = 0; k < sp.w; k++) if (sp.has(k, j)) l.set(k, j, HIDE[j < y ? 3 : 2]);
      }
      // the head out in front of the hood, a slit of a mouth that opens to spit
      ball(l, nx + 1.5, ny + 1, 2.7, 2.2, HIDE, 0.05);
      limb(l, nx + 2, ny + 1.5, nx + 5, ny + 2, 2.2, 1.6);
      l.rect(nx + 3, ny + 2, 3, spit ? 2 : 1, spit ? GLOW[3] : HOLLOW);
      if (spit) l.set(nx + 5, ny + 2, GLOW[4]);
      eye(l, nx + 2, ny, true);
    });
    // the scythe arms folded at the chest, thrown forward with the spit
    L(p, (l) => (spit ? blade(l, nx - 1, ny + 6, nx + 3, ny + 5, nx + 6, ny + 7, 1.1) : blade(l, nx - 1, ny + 6, nx + 3, ny + 8, nx + 4, ny + 4, 1.1)));
    return p;
  }
  const cx = 14 + sway,
    front = v === 'down';
  // head-on and from behind the spit is a strike of the whole neck: reared back, then thrown at the foe
  const hy = 10 - flare + reach * (front ? 1 : -1);
  if (front) {
    L(p, (l) => {
      cowl(l, cx, hy + 2, Math.PI * (0.9 + flare * 0.04), Math.PI * (2.1 - flare * 0.04), 9, 9.5 + flare * 0.5);
      // the side up the hood's middle over the crown, as from behind (on the coil either side of the body it read as legs)
      ridgeLine(l, [[cx, hy - 7], [cx, hy]], 3);
      ridgeLine(l, [[cx, hy - 5], [cx, hy - 2]], 5);
    });
  }
  L(p, (l) => {
    // the coil spread wide on the ground, the body rising out of it
    ball(l, 14, foot - 1.5, 5.5, 2.4, HIDE, -0.05);
    limb(l, 14, foot - 2, cx, 17, 4.6, 4.4);
    limb(l, cx, 17, cx, hy + 3, 4.4, 3.4);
    // (the scutes a quiet strip, a seam every fourth row: bright bands every other row striped it like a frosted pillar)
    if (front) for (let y = hy + 5; y < foot - 3; y++) l.rect(cx - 1, y, 2, 1, y % 4 === 0 ? HIDE[2] : BONE[1]);
    else {
      for (let y = hy + 6; y < foot - 3; y += 5) blade(l, cx, y, cx - 1, y - 1, cx - 2, y - 1, 0.8, false, true);
      ridgeLine(l, [[cx, hy + 3], [cx, foot - 4]], 3);
    }
    rimlit(l);
  });
  if (!front)
    L(p, (l) => {
      cowl(l, cx, hy + 2, Math.PI * 0.9, Math.PI * 2.1, 9, 9.5 + flare * 0.5, true);
      ridgeLine(l, [[cx, hy - 7], [cx, hy + 2]], 3);
      ridgeLine(l, [[cx, hy - 5], [cx, hy - 2]], 5);
    });
  if (front) {
    L(p, (l) => {
      ball(l, cx, hy + 2, 2.5, 2.6, HIDE, 0.08);
      eye(l, cx - 2, hy + 1, true);
      eye(l, cx + 1, hy + 1, true);
      l.rect(cx - 1, hy + 3, 3, spit ? 2 : 1, spit ? GLOW[3] : HOLLOW);
      if (spit) l.set(cx, hy + 3, GLOW[4]);
    });
    L(p, (l) => {
      for (const s of [-1, 1]) (spit ? blade(l, cx + s * 2, 15, cx + s * 4, 18, cx + s * 3, 20, 1) : blade(l, cx + s * 2, 16, cx + s * 4, 18, cx + s * 4, 15, 1));
    });
  }
  return p;
}

// ---------------------------------------------------------------------------
// The Brineling (sapper): a round brine-ball, glowing, rolling on stubby legs

function brineling(v: View, act: Act, i: number): Pix {
  const p = new Pix(20, 20);
  const foot = 17;
  // it swells to burst
  const swell = act === 'attack' ? [0, 1, 1, 2][i] : 0;
  const roll = act === 'walk' ? i : 0;
  const bob = act === 'walk' && i % 2 ? 1 : 0;
  // (three-quarters, the ball as it is; its stripe a little wider than head-on and its face turned a third of the way
  // round to the heading)
  const q = v === 'fq' || v === 'bq';
  const cx = v === 'side' ? 9 : 10,
    cy = 11 - swell * 0.5 + bob * 0.5;
  const rx = 5.6 + swell,
    ry = 5.2 + swell;
  L(p, (l) => {
    // stubby legs scrabbling under it
    for (const [x, s] of [[-3, 1], [-1, -1], [2, 1], [4, -1]] as const) limb(l, cx + x, cy + 3, cx + x + (act === 'walk' ? s * [0, 1, 0, -1][i] : 0), foot, 1.4, 1, HIDE, -0.15);
  });
  L(p, (l) => {
    // the sac: cold brine, the Mouth's light pooled deep inside it and brighter as it swells
    l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const litv = 0.22 + 0.78 * Math.max(0, nx * -0.55 + ny * -0.62 + nz * 0.56);
      const core = Math.max(0, 1 - Math.hypot(nx + 0.05, ny - 0.2) * 1.6);
      if (core > 0.2) return tone(POOL, 0.25 + core * 0.7 + swell * 0.1, x, y);
      return tone(ICE, litv * 0.8, x, y);
    });
    l.set(Math.round(cx), Math.round(cy + 1), swell ? GLOW[4] : GLOW[3]);
    // the team a stripe over its crown front to back (the swarm's dorsal mark), one seam turning across it as it rolls
    for (let y = Math.floor(cy - ry); y < cy - ry * 0.45; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (!l.has(x, y)) continue;
        const nx = (x + 0.5 - cx) / rx,
          ny = (y + 0.5 - cy) / ry;
        if (v !== 'side' && Math.abs(nx) > (q ? 0.62 : 0.45)) continue;
        const b = (x + roll * 2 + (y - cy) * 0.6) / 6;
        l.set(x, y, b - Math.floor(b) < 0.14 ? TEAM[1] : teamAt(lit(nx, ny) + 0.1, (cy - 1 - y) / ry));
      }
    crest(l, [
      [cx - 2, Math.round(cy - ry) + 1],
      [cx + 2, Math.round(cy - ry) + 1],
    ], 1);
    l.set(Math.round(cx - rx * 0.5), Math.round(cy - ry * 0.3), ICE[3]);
  });
  if (v !== 'up' && v !== 'bq')
    L(p, (l) => {
      // a small chitin face low at the front, all mouth
      const fx = v === 'side' ? cx + rx - 1.5 : q ? cx + rx * 0.45 : cx,
        fy = cy + ry - 2.5;
      ball(l, fx, fy, 2.2, 1.7, HIDE, 0.05);
      l.set(Math.round(fx) + (v === 'side' ? 1 : 0), Math.round(fy) + 1, HOLLOW);
      eye(l, Math.round(fx) - (v === 'side' ? 0 : 1), Math.round(fy) - 1);
      if (v !== 'side') eye(l, Math.round(fx) + 1, Math.round(fy) - 1);
    });
  return p;
}

/** The Brineling dies by bursting: a splash of brine and violet light, then a stain. */
function brineBurst(body: Pix, foot: number): Pix[] {
  const pop = new Pix(body.w, body.h);
  const cx = body.w / 2;
  // a ragged splash: one body of brine flung out in tongues, the light at its heart
  pop.ellipse(cx, 11, 8, 6, (x, y, nx, ny) => {
    const a = Math.atan2(ny, nx);
    const r = Math.hypot(nx, ny);
    const reach = 0.45 + 0.55 * hash2(Math.round(a * 4), 0, 5);
    if (r > reach) return null;
    return r < 0.25 ? GLOW[3] : r < 0.4 ? GLOW[2] : hash2(x, y, 6) < 0.5 ? ICE[2] : ICE[1];
  });
  pop.set(Math.round(cx), 11, GLOW[4]);
  const stain = new Pix(body.w, body.h);
  stain.ellipse(cx, foot - 0.5, 6, 1.8, (x, y, nx) => (hash2(x, y, 2) < 0.3 ? null : nx < 0 ? ICE[0] : HIDE[2]));
  for (const [x, c] of [[-3, BONE[2]], [2, HIDE[3]], [4, BONE[1]]] as const) stain.set(cx + x, foot - 1, c);
  return [tint(body, 1, 40), pop, stain];
}
// ---------------------------------------------------------------------------
// The Lurcher (cavalry): long, low and spined; it strikes only from under the ground

function lurcherBody(v: View, st: number, bob: number, flare: number): Pix {
  const p = new Pix(34, 34);
  const foot = 30,
    by = 24 + bob;
  // the spines along its back, raked back at rest; flared forward and up to strike
  const spine = (l: Pix, x: number, y: number, k: number, s = 1) => blade(l, x, y, x - s * (2 - flare * 2), y - 6 - flare, x - s * (5 - flare * 4), y - 8 - flare * 2 + k, 1.6, false, !flare);
  if (v === 'side') {
    L(p, (l) => {
      for (const [x, s] of [[10, 1], [16, -1], [22, 1]] as const) {
        const k = s * st;
        limb(l, x, by + 2, x - 2 + k, by + 4, 1.6, 1.4, HIDE, -0.2);
        limb(l, x - 2 + k, by + 4, x - 1 + k, foot, 1.4, 1.1, HIDE, -0.2);
      }
    });
    L(p, (l) => {
      spine(l, 10, by - 2, 1);
      spine(l, 16, by - 3, 0);
      spine(l, 21, by - 2, 2);
    });
    L(p, (l) => {
      limb(l, 6, by + 1, 2, by + 3 - bob, 2.4, 1);
      shell(l, 10, by + 1, 5, 3.1, { team: 0.5, ridge: 0.4, bands: 1, dir: -1, bias: -0.04 });
      shell(l, 15.5, by, 5, 3.5, { team: 0.5, ridge: 0.4, bands: 1, dir: -1 });
      shell(l, 21, by + 1, 4.5, 3.1, { team: 0.5, ridge: 0.4, bands: 1, dir: -1 });
      crest(l, [
        [7, by - 2],
        [12, by - 3],
        [18, by - 3],
        [23, by - 2],
      ], 1);
      // the head low at the front, ice mandibles either side of a dark mouth
      ball(l, 26, by + 2, 2.6, 2, HIDE, 0.06);
      l.set(28, by + 2, HOLLOW);
      eye(l, 26, by + 1);
    });
    L(p, (l) => {
      blade(l, 27, by + 1, 29, by, 30, by + 2, 0.9);
      blade(l, 27, by + 3, 29, by + 4, 30, by + 3, 0.9);
      for (const [x, s] of [[11, -1], [17, 1], [23, -1]] as const) {
        const k = s * st;
        limb(l, x, by + 3, x - 2 + k, by + 5, 1.8, 1.5);
        limb(l, x - 2 + k, by + 5, x - 1 + k, foot, 1.5, 1.2);
        l.set(x - 1 + k, foot, ICE[2]);
      }
    });
    return p;
  }
  if (v === 'fq' || v === 'bq') {
    // three-quarters: the three segments running back along the heading, a little foreshortened and seen more from
    // above; toward the camera the head low at the front with both eyes and its mandibles, turned away the tail
    // segment nearest and the mandibles' tips past the front one. The near legs plant on the foot row, the far ones a
    // row up the ground behind
    const toward = v === 'fq',
      cx = 17,
      dir = toward ? 1 : -1;
    // segment centres, tail to head
    const seg: [number, number, number][] = toward
      ? [[cx - 5, by - 1, 4.6], [cx - 1, by, 5], [cx + 3, by + 1, 4.6]]
      : [[cx - 4, by + 1, 4.8], [cx, by, 5], [cx + 4, by - 1, 4.4]];
    const legs = (near: boolean) => (l: Pix) =>
      seg.forEach(([x, y], j) => {
        const k = (j === 1 ? -1 : 1) * (near ? st : -st);
        // (splayed out from under it as head-on, the near ones toward the camera's side: tucked under, the three
        // pairs were one dark fringe)
        const ox = near ? -dir * (2.6 + j * 0.6) : dir * 2.4,
          fy = near ? foot : foot - 1,
          ramp = near ? 0 : -0.2;
        limb(l, x, y + 2, x + ox + k, y + 4 - (near ? 0 : 2), near ? 1.8 : 1.6, 1.5, HIDE, ramp);
        limb(l, x + ox + k, y + 4 - (near ? 0 : 2), x + ox * 1.25 + k, fy, 1.5, 1.2, HIDE, ramp);
        if (near) l.set(Math.round(x + ox * 1.25 + k), fy, ICE[2]);
      });
    L(p, legs(false));
    L(p, (l) => seg.forEach(([x, y], j) => spine(l, x, y - 3, [1, 0, 2][j])));
    L(p, (l) => {
      if (!toward) {
        // the head and its mandibles past the front segment
        ball(l, cx + 7, by - 1.5, 2.4, 1.8, HIDE, -0.04);
        blade(l, cx + 8, by - 1, cx + 10, by - 2, cx + 11, by - 1, 0.9);
      }
      const [tx, ty] = toward ? [cx - 8, by - 1] : [cx - 7, by + 2];
      limb(l, tx, ty, tx - 3, ty + 2 - bob, 2.4, 1);
      for (const [x, y, rx] of seg) shell(l, x, y, rx, 3.6, { team: 0.5, ridge: 0.34, bands: 1, dir: -1 });
      crest(l, seg.map(([x, y]) => [Math.round(x), Math.round(y) - 3] as [number, number]), 1);
      rimlit(l);
    });
    // (the head on its own inked layer, nearest the camera: drawn in with the segments it sank into the front one)
    L(p, (l) => {
      if (toward) {
        // the head low at the front, turned with the body: both eyes, a dark mouth, the near mandible under it and the
        // far one past it
        ball(l, cx + 8, by + 2.5, 3, 2.3, HIDE, 0.1);
        l.rect(cx + 8, by + 3, 2, 1, HOLLOW);
        eye(l, cx + 7, by + 2);
        eye(l, cx + 9, by + 2);
        blade(l, cx + 10, by + 2, cx + 12, by + 3, cx + 11, by + 5, 0.9);
        blade(l, cx + 7, by + 4, cx + 7, by + 6, cx + 9, by + 6, 0.9);
      }
    });
    L(p, legs(true));
    return p;
  }
  const cx = 17,
    front = v === 'down';
  L(p, (l) => {
    for (const s of [-1, 1])
      for (let k = 0; k < 3; k++) {
        const w = 4 + k * 2,
          d = s * st * (k === 1 ? -1 : 1) > 0 ? 1 : 0;
        limb(l, cx + s * 3, by + 1 - k, cx + s * (w + 2), by + 3 - k, 1.6, 1.4, HIDE, -0.1 - k * 0.05);
        limb(l, cx + s * (w + 2), by + 3 - k, cx + s * (w + 3 + d), foot - k, 1.4, 1.1, HIDE, -0.1 - k * 0.05);
      }
  });
  L(p, (l) => {
    for (const [x, k] of [[-4, 1], [0, 0], [4, 1]] as const) blade(l, cx + x, by - 2, cx + x * 1.6, by - 8 - flare * 2 + k, cx + x * 2.4, by - 10 - flare * 3 + k, 1.6, false, !flare);
  });
  L(p, (l) => {
    if (!front) shell(l, cx, by + 2, 4.5, 3, { team: 0.5, spine: 0.3, bands: 1, bias: -0.06 });
    shell(l, cx, by - 0.5, 6, 3.6, { team: 0.55, spine: 0.3, bands: 2 });
    crest(l, [
      [cx - 1, by - 3],
      [cx + 1, by - 3],
    ], 1);
    if (front) {
      ball(l, cx, by + 2.5, 2.8, 2, HIDE, 0.08);
      l.rect(cx - 1, by + 3, 3, 1, HOLLOW);
      eye(l, cx - 1, by + 2);
      eye(l, cx + 1, by + 2);
      for (const s of [-1, 1]) blade(l, cx + s * 2, by + 3, cx + s * 3, by + 5, cx + s * 1, by + 6, 0.9);
    } else limb(l, cx, by + 3, cx + 1, by + 6 - bob, 2, 1);
  });
  return p;
}

function lurcher(v: View, act: Act, i: number): Pix {
  if (act === 'walk') return lurcherBody(v, [0, 1, 0, -1][i], i % 2, 0);
  // struck, its spines thrown up and its legs kicked out; going down, its belly dropped onto splayed legs, the spines
  // raked flat
  if (act === 'fall') return i ? lurcherBody(v, -1, 3, -0.6) : lurcherBody(v, 1, 1, 1.3);
  // at rest it settles low and its spines rattle up a little and lie back
  if (act === 'idle') return lurcherBody(v, 0, i === 1 || i === 2 ? 1 : 0, i === 2 ? 0.3 : 0);
  return lurcherBody(v, 0, 0, [0, 1, 1, 0][i]);
}

/** The Lurcher dug in: a long mound with its spines raked back out of it and its frill along the crest; it strikes by thrusting them up. */
function lurcherBurrow(v: View, i: number): Pix {
  if (i < 2) return sinking(lurcher, 30, 22, 4)(v, i);
  const p = new Pix(34, 34);
  const foot = 30,
    cx = 17,
    strike = i === 3;
  L(p, (l) => {
    const xs = v === 'side' ? [10, 16, 22] : [12, 17, 22];
    xs.forEach((x, k) => {
      const lean = v === 'side' ? 1 : x < cx ? 1 : x > cx ? -1 : 0;
      if (strike) blade(l, x, foot - 3, x - lean, foot - 10, x - lean * 2, foot - 14 + (k & 1), 1.6);
      else blade(l, x, foot - 3, x - lean * 3, foot - 7, x - lean * 6, foot - 8 + (k & 1), 1.5, false, true);
    });
  });
  mound(p, cx, foot, 24, 5, 11, 0);
  if (strike) {
    p.set(cx - 5, foot - 2, GLOW[4]);
    spray(p, cx, foot, 22, 5);
  }
  return p;
}

// ---------------------------------------------------------------------------
// The Cold Maw (siege): a hatched crawling jaw that eats buildings. In flat black it is all jaw (DISTINCTNESS.md "The
// outline pass"): wider than tall, the upper jaw gaping up and out at the front with sky between it and the lower one,
// the body a low hump dragged behind (a domed brow over a mouth read as the Glacialisk's and the Overlorn's backs)

/** A jaw: a tapered plate from the hinge (x0, y0) to its tip, its top `paint` rows team (the upper jaw's back) or a sinew lip. */
function jawPlate(l: Pix, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, upper: boolean) {
  limb(l, x0, y0, x1, y1, w0, w1, HIDE, upper ? 0.04 : -0.06);
  const top = new Map<number, number>();
  for (let x = 0; x < l.w; x++)
    for (let y = 0; y < l.h; y++)
      if (l.has(x, y)) {
        top.set(x, y);
        break;
      }
  for (const [x, y] of top) {
    if (upper) {
      l.set(x, y, TEAM[3]);
      l.set(x, y + 1, TEAM[x % 5 === 0 ? 1 : 2]);
      if (l.has(x, y + 3)) l.set(x, y + 2, BONE[2]);
    } else l.set(x, y, SINEW[2]);
  }
}

function coldMaw(v: View, act: Act, i: number): Pix {
  const p = new Pix(38, 38);
  const foot = 34;
  const walk = act === 'walk',
    hit = act === 'attack';
  // (struck, it rocks back with its jaw flung wide; going down, it slumps forward onto its legs, the jaw sagging)
  const fall = act === 'fall' ? i : -1;
  const st = walk ? [0, 1, 0, -1][i] : fall >= 0 ? [1, -1][fall] : 0;
  const bob = walk && i % 2 ? 1 : fall >= 0 ? [1, 3][fall] : 0;
  // the jaw hangs open even at rest, working slowly as if tasting the frost; to throw it shuts on the load, then
  // snaps up and out
  const gape = hit ? [6, 2, 12, 9][i] : act === 'idle' ? [7, 8, 9, 8][i] : fall >= 0 ? [13, 4][fall] : 7 + (bob ? 1 : 0);
  // head-on and from behind the throw is a heave: drawn back onto its haunches, then thrown up at the wall
  const lunge = hit ? [0, 1, -2, -1][i] : fall >= 0 ? [-2, 2][fall] : 0;
  /** A crawling leg: up and out to a knee, then down to an ice claw. */
  const leg = (l: Pix, x: number, y: number, k: number, d: number, bias = 0) => {
    limb(l, x, y, x + k, y - 2, 3.2, 2.8, HIDE, bias);
    limb(l, x + k, y - 2, x + d, foot, 2.8, 1.8, HIDE, bias - 0.05);
    l.set(Math.round(x + d), foot, ICE[2]);
  };
  if (v === 'fq') {
    // three-quarters toward the camera: the profile turned toward us, the long jaw low and running forward at us with
    // the hump dragged behind, the gape opened our way so the Mouth's light shows down the gullet
    const dx = hit ? [0, -1, 2, 1][i] : 0;
    const hx = 13 + dx,
      hy = foot - 10 + bob;
    const tx = hx + 18,
      ly = hy + 5;
    const uy = hy - 4 - gape * 0.95;
    L(p, (l) => {
      leg(l, 7, foot - 6 + bob, -2, -3 - st, -0.22);
      leg(l, hx + 3, hy + 4, 3, 7 + st, -0.22);
    });
    L(p, (l) => {
      for (const x of [2, 7]) blade(l, x, foot - 12 + bob, x - 3, foot - 13 + bob, x - 6, foot - 13 + bob, 1.1, false, true);
      shell(l, 7, foot - 7 + bob, 8, 5, { team: 0.4, ridge: 0.4, bands: 2, dir: -1, bias: -0.06 });
    });
    L(p, (l) => {
      // the far lip of the lower jaw, across the floor of the mouth from the near one
      limb(l, hx, hy - 1, tx - 3, ly - 4, 2.2, 1.4, HIDE, -0.1);
    });
    L(p, (l) => {
      // the gullet: the floor of the open mouth, the Mouth's light deep at the hinge
      l.poly([
        [hx - 1, hy - 2],
        [hx + 12, uy + 5],
        [tx - 2, ly - 3],
        [hx + 1, hy + 2],
      ], (x, y) => tone(THROAT, 1 - (x - hx) * 0.05, x, y));
    });
    L(p, (l) => {
      jawPlate(l, hx - 2, hy + 2, tx + 1, ly, 6, 3, false);
      for (let x = hx + 3; x <= tx - 1; x += 3) l.set(x, Math.round(hy + 2 + ((x - hx) / 18) * (ly - hy - 2) - 2), ICE[2]);
    });
    L(p, (l) => {
      jawPlate(l, hx - 2, hy - 3, tx - 2, uy, 7, 3, true);
      for (let k = 0; k < 4; k++) {
        const t = 0.35 + k * 0.18,
          x = Math.round(hx - 2 + (tx - hx) * t),
          y = Math.round(hy - 3 + (uy - hy + 3) * t + (3.4 - 2 * t));
        l.set(x, y, ICE[3]);
        l.set(x, y + 1, ICE[1]);
      }
      eye(l, hx + 2, Math.round(hy - 5 - gape * 0.15));
      eye(l, hx + 5, Math.round(hy - 5 - gape * 0.25));
    });
    L(p, (l) => {
      leg(l, 10, foot - 4 + bob, -3, -1 + st);
      leg(l, hx + 5, hy + 5, 2, 6 - st);
    });
    if (hit && i === 2) for (const [x, y] of [[tx, uy - 4], [tx + 1, uy - 7], [tx - 1, uy - 9]]) p.set(x, Math.round(y), ICE[3]);
    return p;
  }
  if (v === 'side') {
    const dx = hit ? [0, -1, 2, 1][i] : 0;
    // the hinge, low at the back of the jaw
    const hx = 15 + dx,
      hy = foot - 9 + bob;
    const tip = hx + 18;
    L(p, (l) => {
      leg(l, 6, foot - 5 + bob, -2, -3 - st, -0.22);
      leg(l, hx + 1, hy + 4, 2, 6 + st, -0.22);
    });
    L(p, (l) => {
      // the body dragged behind: a low plated hump, spines laid flat along it
      for (const x of [4, 9]) blade(l, x, foot - 11 + bob, x - 3, foot - 12 + bob, x - 6, foot - 12 + bob, 1.1, false, true);
      shell(l, 9, foot - 6 + bob, 8, 5, { team: 0.4, ridge: 0.4, bands: 2, dir: -1, bias: -0.06 });
    });
    L(p, (l) => {
      // deep in the gape, the Mouth's light at the throat
      l.poly([
        [hx - 1, hy],
        [hx + 9, hy - 5 - gape * 0.7],
        [hx + 9, hy + 1],
      ], (x, y) => tone(THROAT, 0.9 - (x - hx) * 0.06, x, y));
    });
    L(p, (l) => {
      // the lower jaw, level and long, out past the upper one, fangs of ice along its lip
      jawPlate(l, hx - 2, hy + 1.5, tip + 1, hy + 0.5, 6, 3, false);
      for (let x = hx + 4; x <= tip; x += 3) l.set(x, Math.round(hy - 2 + ((x - hx) / 19) * -0.5), ICE[2]);
    });
    L(p, (l) => {
      // the upper jaw thrown up and out from the hinge, its team back to the sky, fangs hanging into the gape
      const ty = hy - 4 - gape * 1.15;
      jawPlate(l, hx - 2, hy - 3, tip - 1, ty, 7, 3, true);
      for (let k = 0; k < 4; k++) {
        const t = 0.35 + k * 0.18,
          x = Math.round(hx - 2 + (tip - 1 - hx + 2) * t),
          y = Math.round(hy - 3 + (ty - hy + 3) * t + (3.4 - 2 * t));
        l.set(x, y, ICE[3]);
        l.set(x, y + 1, ICE[1]);
      }
      eye(l, hx + 3, Math.round(hy - 5 - gape * 0.2));
      eye(l, hx + 6, Math.round(hy - 6 - gape * 0.3));
    });
    L(p, (l) => {
      leg(l, 9, foot - 4 + bob, -3, -1 + st);
      leg(l, hx + 4, hy + 4, 2, 7 - st);
    });
    if (hit && i === 2) for (const [x, y] of [[tip + 2, hy - 12], [tip + 3, hy - 15], [tip + 1, hy - 17]]) p.set(x, y, ICE[3]);
    return p;
  }
  const cx = 19,
    front = v === 'down';
  // head-on: a wide flat lower jaw on the ground, the upper jaw lifted off it with sky at either corner of the gape;
  // from behind, the hump with the upper jaw's team back raised over it
  const ly = foot - 5 + bob - lunge,
    uy = ly - 7 - gape * 0.5 - lunge;
  L(p, (l) => {
    for (const s of [-1, 1]) {
      const d = s * st > 0 ? 1 : 0;
      leg(l, cx + s * 11, ly + 1, s * 3, s * (7 + d), -0.15);
      leg(l, cx + s * 6, ly + 2, s * 2, s * (4 - d), -0.05);
    }
  });
  if (front) {
    L(p, (l) => {
      // the gullet: black at the lips, the Mouth's light deep in it
      l.ellipse(cx, (ly + uy) / 2 + 1, 8, (ly - uy) / 2 + 1, (x, y, nx, ny) => (Math.hypot(nx, ny) < 0.5 ? tone(THROAT, 0.95 - Math.hypot(nx, ny), x, y) : HOLLOW));
    });
    L(p, (l) => {
      shell(l, cx, ly, 15, 3.2, { team: 0, plate: 0.3, bias: -0.05 });
      for (let x = cx - 12; x <= cx + 12; x += 3) l.set(x, Math.round(ly - 3), ICE[2]);
    });
  } else L(p, (l) => shell(l, cx, ly - 1, 11, 5, { team: 0.42, spine: 0.22, bands: 2, bias: -0.06 }));
  L(p, (l) => {
    // the upper jaw: a broad flat plate, its rim of fangs hanging into the gape (seen from behind, its back)
    shell(l, cx, uy, 14, 3.5, { team: 0.5, spine: 0.2, bands: 3 });
    for (let x = cx - 12; x <= cx + 12; x += 3) {
      const e = Math.sqrt(Math.max(0, 1 - ((x - cx) / 14) ** 2));
      const y = Math.round(uy + 3.5 * e);
      l.set(x, y, front ? ICE[3] : HIDE[1]);
      if (front) l.set(x, y + 1, ICE[1]);
    }
    crest(l, [
      [cx - 2, Math.round(uy - 3)],
      [cx + 2, Math.round(uy - 3)],
    ], 2);
    if (front) {
      eye(l, cx - 4, Math.round(uy - 1));
      eye(l, cx + 4, Math.round(uy - 1));
    }
  });
  if (hit && i === 2 && front) for (const [x, y] of [[cx - 3, uy - 8], [cx + 2, uy - 9], [cx, uy - 11]]) p.set(x, Math.round(y), ICE[3]);
  return p;
}

// ---------------------------------------------------------------------------
// The Glacialisk (wearer): a hatched hulk under plate, two great tusks of ice and bone

function glacialisk(v: View, act: Act, i: number): Pix {
  const p = new Pix(42, 42);
  const foot = 38;
  const walk = act === 'walk',
    hit = act === 'attack';
  // (struck, the head flung up and the hulk rocked back; going down, it sinks onto buckling legs, the tusks dropped)
  const fall = act === 'fall' ? i : -1;
  const st = walk ? [0, 1, 0, -1][i] : fall >= 0 ? [1, -1][fall] : 0;
  // at rest the hulk heaves: its weight settles onto its legs and lifts again
  const bob = (walk && i % 2) || (act === 'idle' && (i === 1 || i === 2)) ? 1 : fall >= 0 ? [1, 5][fall] : 0;
  // the tusks: carried low and forward; to strike the head goes down, then sweeps up and through
  const sw = hit ? [1, 2, 3, 0][i] : fall >= 0 ? [2, 1][fall] : 0;
  // head-on and from behind the blow is the whole hulk: it rocks back onto its haunches, then heaves forward through it
  const lunge = fall >= 0 && v !== 'side' ? [-2, 1][fall] * (v === 'up' ? -1 : 1) : !hit || v === 'side' ? 0 : [-2, 2, 3, 1][i] * (v === 'up' ? -1 : 1);
  const by = 22 + bob + lunge;
  /** A great tusk from the jaw at (x, y): forward, then hooking up; `s` the side it sweeps to. */
  const tusk = (l: Pix, x: number, y: number, s: number, w = 2.6) => {
    const t = [
      [x + s * 8, y + 3, x + s * 10, y - 6],
      [x + s * 7, y + 5, x + s * 10, y + 4],
      [x + s * 4, y - 5, x + s * 3, y - 13],
      [x + s * 8, y + 2, x + s * 11, y - 4],
    ][sw];
    blade(l, x, y, t[0], t[1], t[2], t[3], w, true);
  };
  /** A pillar of a leg with a knee and a splay of ice claws. */
  const leg = (l: Pix, x: number, y: number, k: number, d: number, bias = 0) => {
    limb(l, x, y, x + k, y + 7, 5.4, 4.6, HIDE, bias);
    limb(l, x + k, y + 7, x + d, foot, 4.6, 3.8, HIDE, bias - 0.05);
    for (const t of [-1, 0, 1]) l.set(Math.round(x + d) + t * 2, foot, ICE[t ? 1 : 2]);
  };
  if (v === 'side') {
    // (drawn three columns back, so the tusks swept up ahead of the head stay in the cell)
    p.ox = -3;
    const hx = 31,
      hy = by + 8 + (sw === 1 ? 1 : 0) - (sw === 2 ? 1 : 0);
    L(p, (l) => {
      leg(l, 10, by + 3, -1, -st, -0.22);
      leg(l, 24, by + 3, 1, 1 + st, -0.22);
      tusk(l, hx + 1, hy, 1, 2);
    });
    L(p, (l) => {
      // spines raked flat back off the hump (stood up, they made it a tall spiky mass), the tail a short club
      for (const [x, y] of [[12, by - 2], [17, by - 4]] as const) blade(l, x, y, x - 4, y - 2, x - 7, y - 2, 1.4, false, true);
      limb(l, 7, by + 3, 4, by + 6 - bob, 4, 2);
      // the hulk: a low back under plate falling to the tail, the shoulders heaved up high over the head
      shell(l, 14.5, by + 2, 9.5, 6, { team: 0.4, ridge: 0.32, bands: 2, dir: -1, bias: -0.04 });
      shell(l, 23, by - 1, 7, 8, { team: 0.42, ridge: 0.32, bands: 1, dir: -1 });
      crest(l, [
        [9, by - 3],
        [15, by - 4],
        [20, by - 7],
        [26, by - 7],
      ], 2);
    });
    L(p, (l) => {
      // the head slung low and forward of the shoulders: dark, eyeless but for one pin, a slit of a mouth
      ball(l, hx, hy, 4.4, 3.6, HIDE, 0.06);
      limb(l, hx + 1, hy - 2.5, hx + 4, hy - 1.5, 2.4, 1.6, BONE, 0.02);
      l.rect(hx + 1, hy + 1, 4, 1, HOLLOW);
      eye(l, hx + 2, hy - 1);
    });
    L(p, (l) => {
      leg(l, 13, by + 4, -1, st);
      leg(l, 26, by + 4, 1, 2 - st);
      tusk(l, hx + 2, hy + 1, 1);
    });
    // the hulk's weight goes into it: rocked back to lower the tusks, then a lurch forward through the blow
    if (!hit) return p;
    const q = new Pix(p.w, p.h);
    q.blit(p, [-1, 1, 2, 1][i], 0);
    return q;
  }
  const cx = 21,
    front = v === 'down';
  L(p, (l) => {
    for (const s of [-1, 1]) {
      const d = s * st > 0 ? 1 : 0;
      leg(l, cx + s * 11, by + 1, s, s * (2 + d), -0.18);
      leg(l, cx + s * 7, by + 3, 0, s * (1 - d), -0.05);
    }
  });
  L(p, (l) => {
    // the hulk: the shoulders heaved up in one broad plated mass, high over the head hung low under its front edge;
    // spines laid back flat on it (stood up, they made a tall spiked block)
    for (const s of [-1, 1]) blade(l, cx + s * 4, by - 5, cx + s * 8, by - 7, cx + s * 12, by - 7, 1.4, false, true);
    shell(l, cx, by, 12.5, 7, { team: 0.42, spine: 0.22, bands: 3, bias: -0.04 });
    crest(l, [
      [cx - 2, by - 6],
      [cx + 2, by - 6],
    ], 2);
    if (!front) limb(l, cx, by + 6, cx + 1, by + 10 - bob, 4, 2);
  });
  // from behind, the tusks show past the shoulders only as it swings them: out wide, then hooking up and in
  if (!front && !walk && sw)
    L(p, (l) => {
      for (const s of [-1, 1]) {
        const t = [
          [cx + s * 13, by - 1, cx + s * 15, by - 8],
          [cx + s * 14, by + 4, cx + s * 17, by + 1],
          [cx + s * 10, by - 8, cx + s * 6, by - 15],
        ][sw - 1];
        blade(l, cx + s * 9, by + 3, t[0], t[1], t[2], t[3], 2.2, true);
      }
    });
  if (front)
    L(p, (l) => {
      const hy = by + 9 + (sw === 1 ? 1 : 0);
      ball(l, cx, hy, 3.8, 3.6, HIDE, 0.08);
      limb(l, cx - 3, hy - 2.5, cx + 3, hy - 2.5, 2.4, 2.4, BONE, 0.04);
      l.rect(cx - 2, hy + 1, 5, 1, HOLLOW);
      eye(l, cx - 2, hy - 1);
      eye(l, cx + 2, hy - 1);
      for (const s of [-1, 1]) {
        // out past the forelegs and hooking up, sky between the tusk and the leg
        const t = [
          [cx + s * 15, hy + 3, cx + s * 17, hy - 9],
          [cx + s * 8, hy + 6, cx + s * 6, hy + 7],
          [cx + s * 14, hy - 4, cx + s * 12, hy - 16],
          [cx + s * 15, hy + 3, cx + s * 18, hy - 5],
        ][sw];
        blade(l, cx + s * 3, hy + 1, t[0], t[1], t[2], t[3], 2.6, true);
      }
    });
  return p;
}

// ---------------------------------------------------------------------------
// The Mutelisk (air): a silent winged eel

function mutelisk(v: View, act: Act, i: number): Pix {
  const p = new Pix(36, 36);
  // the wingbeat: up, level, down, level; it opens its jaws on the glaive's throw
  // to throw: wings up and the head drawn back, then a hard downstroke that flings the head and the glaive forward
  const hit = act === 'attack';
  const beat = hit ? [0, 2, 2, 1][i] : i;
  const spit = hit && (i === 1 || i === 2);
  const lunge = hit ? [-2, 3, 2, 0][i] : 0;
  const lift = [0, 1, 2, 1][beat];
  const wy = [-8, -3, 5, -3][beat];
  /**
   * A short wing of dark hide on chitin struts, its trailing edge frosted: the body is the mass now, the wings only carry
   * it (it read as a pair of wings on a line). Mauve sinew put violet on a membrane; the Rimeswarm's violet is a mouth's.
   */
  const wing = (l: Pix, sx: number, sy: number, s: number, far: boolean, len: number) => {
    const tip: [number, number] = [sx + s * len, sy + wy * (far ? 0.8 : 1)];
    const mid: [number, number] = [sx + s * len * 0.6, sy + wy * 0.6 - 1];
    const back: [number, number] = [sx + s * 2, sy + 4];
    const trail: [number, number][] = [tip, [tip[0] - s * 2, tip[1] + 3], [mid[0] - s, mid[1] + 4], back];
    l.poly([[sx, sy], mid, ...trail], (x, y) => (hash2(x, y, 4) < 0.08 ? null : tone(HIDE, far ? 0.3 : 0.6 - (y - sy) * 0.02, x, y)));
    for (let k = 0; k < trail.length - 1; k++) l.line(trail[k][0], trail[k][1], trail[k + 1][0], trail[k + 1][1], far ? HIDE[3] : ICE[0]);
    limb(l, sx, sy, mid[0], mid[1], 2.2, 1.6, HIDE, far ? -0.2 : 0.08);
    limb(l, mid[0], mid[1], tip[0], tip[1], 1.6, 1, HIDE, far ? -0.2 : 0.08);
    l.set(Math.round(tip[0]), Math.round(tip[1]), ICE[3]);
  };
  /**
   * The eel: a body along `pts` (tail first), `w(t)` wide from tail (0) to neck (1), its back the team's from `frillFrom`
   * to `frillTo`, between the wings and never on them (DISTINCTNESS.md "The Rimeswarm", r13), pale along the spine and deep
   * at the flank, with the crest down its spine (bone rings striped it like a tube).
   * (A flyer keeps the pale steps, as teamAt's `pale`: it never packs into a line.)
   */
  const eel = (l: Pix, pts: [number, number][], w: (t: number) => number, frillFrom: number, frillTo: number) => {
    const n = pts.length - 1;
    for (let k = 0; k < n; k++) limb(l, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], w(k / n), w((k + 1) / n), HIDE, 0.04);
    for (let k = frillFrom; k < frillTo; k++)
      for (let s = 0; s < 4; s++) {
        const t = (k + s / 4) / n,
          x = Math.round(pts[k][0] + ((pts[k + 1][0] - pts[k][0]) * s) / 4),
          y = pts[k][1] + ((pts[k + 1][1] - pts[k][1]) * s) / 4,
          r = w(t) / 2;
        for (let d = Math.ceil(-r); d <= r * 0.1; d++) if (l.has(x, Math.round(y + d))) l.set(x, Math.round(y + d), TEAM[d < -r * 0.6 ? 4 : d < -r * 0.2 ? 3 : 1]);
      }
    const fr: [number, number][] = [];
    for (let k = frillFrom; k <= frillTo; k++) fr.push([pts[k][0], pts[k][1] - w(k / n) / 2]);
    if (fr.length > 1) crest(l, fr, 2, true);
  };
  /** Swelling from a whip of a tail to a deep chest a third back from the head, and a narrower neck. */
  const girth = (big: number) => (t: number) => 1.6 + (big - 1.6) * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) - (t > 0.85 ? (t - 0.85) * 10 : 0);
  /** The head: a plated skull, jaws open on the throw with the Mouth's light in them. */
  const head = (l: Pix, x: number, y: number, s: number) => {
    ball(l, x, y, 3.8, 3.2, HIDE, 0.1);
    l.rect(Math.round(x - 2), Math.round(y - 3), 4, 1, BONE[3]);
    const jx = Math.round(x + s * 2);
    l.rect(s > 0 ? jx : jx - 2, Math.round(y + 1), 3, spit ? 3 : 1, spit ? GLOW[3] : HOLLOW);
    if (spit) l.set(jx, Math.round(y + 2), GLOW[4]);
    l.set(jx + s * 2, Math.round(y + (spit ? 3 : 1)), ICE[3]);
    eye(l, Math.round(x + s), Math.round(y - 1));
  };
  if (v === 'side') {
    const y0 = 16 + lift;
    // an S down the length of it, rippling back from the head as it swims the air
    const pts: [number, number][] = [];
    for (let k = 0; k <= 10; k++) pts.push([1.5 + k * 2.6 + (lunge * k) / 10, y0 + 1 + Math.sin(k * 0.62 - beat * 1.5 + 0.6) * 3.4 * (1 - k / 13)]);
    L(p, (l) => wing(l, 23, pts[8][1] - 2, -1, true, 8));
    L(p, (l) => {
      blade(l, pts[0][0], pts[0][1], pts[0][0] - 2, pts[0][1] - 2, pts[0][0] - 3, pts[0][1] + 2, 1.3, false, true);
      eel(l, pts, girth(5.6), 4, 10);
      head(l, 30.5 + lunge, pts[10][1] - 0.5, 1);
      rimlit(l);
    });
    L(p, (l) => wing(l, 24, pts[8][1] - 1, -1, false, 10));
    return p;
  }
  const cx = 18,
    front = v === 'down',
    y0 = 13 + lift + lunge * (front ? 1 : -1);
  // tail → head: head-on the body coils back up-screen behind the head; from behind it trails down toward the viewer
  const pts: [number, number][] = [];
  for (let k = 0; k <= 7; k++) pts.push([cx + Math.sin(k * 0.95 + beat * 0.8) * 4.2 * (1 - k / 8), front ? y0 - 11 + k * 2.1 : y0 + 17 - k * 2.1]);
  if (front) {
    L(p, (l) => eel(l, pts, girth(6.4), 3, 7));
    L(p, (l) => {
      for (const s of [-1, 1]) wing(l, cx + s * 3, y0 + 3, s, false, 9);
    });
    L(p, (l) => {
      ball(l, cx, y0 + 5, 4.4, 3.8, HIDE, 0.12);
      l.rect(cx - 2, y0 + 2, 5, 1, BONE[3]);
      l.rect(cx - 1, y0 + 6, 3, spit ? 3 : 1, spit ? GLOW[3] : HOLLOW);
      if (spit) l.set(cx, y0 + 7, GLOW[4]);
      l.set(cx - 2, y0 + 7, ICE[3]);
      l.set(cx + 2, y0 + 7, ICE[3]);
      eye(l, cx - 2, y0 + 4);
      eye(l, cx + 2, y0 + 4);
      rimlit(l);
    });
    return p;
  }
  L(p, (l) => {
    for (const s of [-1, 1]) wing(l, cx + s * 3, y0 + 3, s, true, 9);
  });
  L(p, (l) => {
    ball(l, cx, y0 + 4, 4, 3.4, HIDE, 0);
    eel(l, pts, girth(6.4), 3, 7);
    rimlit(l);
  });
  return p;
}

// ---------------------------------------------------------------------------
// The Overlorn (scout) and the Oversneer it morphs into: a floating sac that carries the swarm's supply

function overlorn(v: View, i: number, seer = false): Pix {
  const W = 40;
  const p = new Pix(W, W);
  const by = 15 + [0, 0, 1, 1, 1, 1, 0, 0][i % 8];
  const sw = (k: number) => Math.round(Math.sin(((i + k * 1.7) / 8) * Math.PI * 2) * 1.2);
  const tendril = (l: Pix, x: number, y: number, len: number, drift: number, s: number) => {
    const mx = x + drift / 2 - s,
      my = y + len * 0.55;
    // (thin and apart, sky between each: thick, they inked together into a skirt and the sac stood on it)
    limb(l, x, y, mx, my, 1.8, 1.2, HIDE, -0.1);
    limb(l, mx, my, x + drift + s, y + len, 1.2, 0.6, HIDE, -0.15);
  };
  const sac = (l: Pix, cx: number, cy: number, rx: number, ry: number) =>
    l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const litv = 0.22 + 0.78 * Math.max(0, nx * -0.55 + ny * -0.62 + nz * 0.56);
      // veins showing through the swollen belly, cold hide (mauve sinew put violet off a mouth, eye or pore)
      return Math.abs(Math.sin(nx * 7 + ny * 3)) < 0.14 ? ICE[0] : ny > 0.45 ? tone(HIDE, litv + 0.02, x, y) : tone(HIDE, litv + 0.12, x, y);
    });
  const stalk = (l: Pix, x: number, y: number) => {
    // the Oversneer's eye: a stalk rising off the cap, a great violet eye on it
    limb(l, x, y, x + 1, y - 7, 2, 1.4, HIDE);
    ball(l, x + 1, y - 9, 2.6, 2.4, BONE, 0.05);
    l.ellipse(x + 1.5, y - 9, 1.6, 1.5, GLOW[2]);
    l.set(Math.round(x + 1), y - 10, GLOW[4]);
    l.set(Math.round(x + 2), y - 9, HOLLOW);
  };
  if (v === 'side') {
    L(p, (l) => {
      for (const [x, len] of [[10, 8], [16, 12], [22, 9]] as const) tendril(l, x, by + 8, len, -2, sw(x));
    });
    L(p, (l) => {
      sac(l, 18, by + 3, 11, 8);
      sac(l, 24, by + 6, 6.5, 5.5);
      // the face at the front: a hollow with a violet eye in it
      l.ellipse(28.5, by + 5, 2.4, 2.6, HOLLOW);
      eye(l, 29, by + 4, seer);
    });
    L(p, (l) => {
      // the plated cap over its back, two stubby flaps, the team on the mantle's rim (DISTINCTNESS.md "The Rimeswarm", r13)
      shell(l, 17, by - 1, 10.5, 5, { team: 0.55, rim: 0.42, bands: 2, dir: -1, pale: true });
      limb(l, 12, by - 1, 5, by - 4 - (i % 8 > 3 ? 1 : 0), 4, 1.6, BONE, -0.05);
      crest(l, [
        [10, by - 5],
        [17, by - 6],
        [24, by - 4],
      ], 2, true, true);
      if (seer) stalk(l, 20, by - 5);
    });
    return p;
  }
  if (v === 'fq' || v === 'bq') {
    // three-quarters: the great sac as broad as head-on, its near lobe trailing behind and the front lobe ahead under
    // the face (toward the camera; turned away the face is past it), the cap over it with the mantle's team rim all round
    const toward = v === 'fq',
      cx = 19;
    L(p, (l) => {
      for (const [x, len] of [[-9, 8], [-4, 11], [2, 12], [7, 9]] as const) tendril(l, cx + x, by + 9 + (x > 0 ? 1 : 0), len, -1, sw(x + 9));
    });
    L(p, (l) => {
      sac(l, cx, by + 4, 11.5, 7.8);
      sac(l, cx - 6, by + 7, 6.5, 5);
      sac(l, cx + 6, by + (toward ? 7 : 6), 6.5, 5.2);
      if (toward) {
        l.ellipse(cx + 7.5, by + 6, 3.2, 2.6, HOLLOW);
        eye(l, cx + 6, by + 5, seer);
        eye(l, cx + 9, by + 5, seer);
      }
    });
    L(p, (l) => {
      shell(l, cx, by - 1, 11, 5, { team: 0.58, rim: 0.42, bands: 2, dir: -1, pale: true });
      // the near flap out behind, the far one short past the cap's far edge
      limb(l, cx - 9, by, cx - 15, by - 3 - (i % 8 > 3 ? 1 : 0), 4, 1.6, BONE, -0.05);
      limb(l, cx + 8, by - 2, cx + 12, by - 5 - (i % 8 > 3 ? 1 : 0), 3, 1.4, BONE, -0.12);
      crest(l, [
        [cx - 6, by - 5],
        [cx + 1, by - 6],
        [cx + 6, by - 5],
      ], 2, true, true);
      if (seer) stalk(l, cx, by - 5);
    });
    return p;
  }
  const cx = 20,
    front = v === 'down';
  L(p, (l) => {
    for (const [x, len] of [[-8, 8], [-3, 12], [3, 10], [8, 9]] as const) tendril(l, cx + x, by + 10, len, 0, sw(x + 9));
  });
  L(p, (l) => {
    sac(l, cx, by + 4, 12, 7.5);
    sac(l, cx - 7, by + 7, 6.5, 5);
    sac(l, cx + 7, by + 7, 6.5, 5);
    if (front) {
      l.ellipse(cx, by + 6, 3.8, 2.6, HOLLOW);
      eye(l, cx - 2, by + 5, seer);
      eye(l, cx + 1, by + 5, seer);
    }
  });
  L(p, (l) => {
    shell(l, cx, by - 1, 11, 5, { team: 0.6, rim: 0.42, bands: 2, pale: true });
    for (const s of [-1, 1]) limb(l, cx + s * 9, by, cx + s * 16, by - 3 - (i % 8 > 3 ? 1 : 0), 4, 1.6, BONE, -0.05);
    crest(l, [
      [cx - 5, by - 5],
      [cx + 5, by - 5],
    ], 2, true, true);
    if (seer) stalk(l, cx - 1, by - 5);
  });
  return p;
}

// ---------------------------------------------------------------------------
// Hild, Queen of Shards (`hild`): the champion; carapace and shards of ice, an icicle crown, a prowl

function hild(v: View, act: Act, i: number): Pix {
  // a champion's cell: a head taller and twice the mass of a Hydrolisk (she read as a thin stalk in a swarm at 1×)
  const p = new Pix(40, 40);
  const foot = 37;
  const walk = act === 'walk';
  const st = walk ? [0, 2, 0, -2][i] : 0;
  const bob = walk && i % 2 ? 1 : 0;
  // the blade arm: low at guard; raised, slashing through, struck down
  const sw = walk ? 0 : [1, 2, 3, 0][i];
  const hy = 11 + bob;
  /** The shard-wings off her shoulders: three great ice shards fanned up and out, team membrane slung between (her one team region). */
  const wings = (l: Pix, sx: number, sy: number, s: number, spread: number, len: number) => {
    const tips: [number, number][] = [];
    for (let k = 0; k < 3; k++) {
      // (fanned wide enough that the membrane shows between the shards: at 0.42 rad the ice hid it)
      const a = -Math.PI / 2 - s * (spread + k * 0.56);
      tips.push([sx + Math.cos(a) * (len - k * 2.2), sy + Math.sin(a) * (len - k * 2.2)]);
    }
    for (let k = 0; k < 2; k++) membrane(l, tips[k][0], tips[k][1] + 1, tips[k + 1][0], tips[k + 1][1] + 1, 10, 13 + k);
    membrane(l, sx, sy - 2, tips[0][0], tips[0][1] + 1, 4, 17);
    for (const [tx, ty] of tips) blade(l, sx, sy, (sx + tx) / 2 + s * 0.8, (sy + ty) / 2 - 0.5, tx, ty, 1.7, true);
  };
  /** The icicle crown: her tallest point, every spike apart against the sky, on a bone circlet. */
  const crown = (l: Pix, x: number, y: number, side: boolean | 'quarter') => {
    // (three-quarters, the five spikes of the head-on crown turned with her head: the far ones closer and leaning on)
    const spikes =
      side === 'quarter'
        ? ([[-4, 6, -3], [-1.5, 9, -1.5], [1, 12, 0], [3, 9, 1.5], [4.5, 6, 2.5]] as const)
        : side
          ? ([[-3, 7, -4], [-0.5, 11, -3], [2, 10, -1], [4, 5, 0.5]] as const)
          : ([[-6, 6, -3], [-3, 9, -1.5], [0, 12, 0], [3, 9, 1.5], [6, 6, 3]] as const);
    for (const [dx, h, lean] of spikes) blade(l, x + dx, y, x + dx + lean * 0.5, y - h / 2, x + dx + lean, y - h, 1.1);
    l.rect(x - (side === 'quarter' ? 4 : side ? 3 : 6), y, side === 'quarter' ? 9 : side ? 8 : 13, 1, BONE[3]);
  };
  /** A reversed-knee leg: a heavy thigh, the shin raked back, a splayed ice-clawed foot. */
  const leg = (l: Pix, hx: number, kx: number, ax: number, fx: number, lift: number, bias: number) => {
    const hip = hy + 16,
      knee = hy + 20 - lift,
      ankle = foot - 3 - lift;
    limb(l, hx, hip, kx, knee, 5.2, 4, HIDE, bias + 0.04);
    limb(l, kx, knee, ax, ankle, 3.4, 2.4, HIDE, bias);
    limb(l, ax, ankle, fx, foot - lift, 2.4, 1.6, HIDE, bias);
    l.set(Math.round(fx + Math.sign(fx - ax)), foot - lift, ICE[2]);
    l.set(Math.round(kx), knee - 1, BONE[2]);
  };
  /** A scythe arm swung toward the heading from the shoulder (sx, sy), its reach `k` of the profile's (three-quarters, foreshortened). */
  const swing = (l: Pix, sx: number, sy: number, far: boolean, k = 1) => {
    const e = (
      [
        [3, 5],
        [2, -3],
        [6, 1],
        [4, 7],
      ] as const
    )[sw];
    const ex = sx + e[0] * k,
      ey = sy + e[1];
    limb(l, sx, sy, ex, ey, 3, 2.4, HIDE, far ? -0.22 : 0.02);
    // the scythe: a long hooked blade of ice off the forearm
    const t = [
      [5, -2, 8, 4],
      [2, -6, 6, -9],
      [6, 1, 10, 5],
      [3, 4, 4, 9],
    ][sw];
    blade(l, ex, ey, ex + t[0] * k, ey + t[1], ex + t[2] * k, ey + t[3], 1.6);
  };
  if (v === 'fq' || v === 'bq') {
    // three-quarters, as broad as head-on: toward the camera her face and near shoulder, the far pauldron past the
    // chest, the wings fanned up behind and the tail trailing; away, her back and the wings on it nearest, the tail
    // swung down toward you, the head and crown turned off over the near shoulder. Both scythes swing toward the
    // heading, the near one across her front.
    const toward = v === 'fq',
      cx = toward ? 19 : 20,
      n = toward ? -1 : 1;
    const wingPair = (l: Pix) => {
      // (away, the far wing foreshortened past her back: at 9 the two fanned as wide as from behind, and NE read as N)
      wings(l, cx - n * 3, hy + 7, n, toward ? 1.15 : 1.35, toward ? 10 : 7);
      wings(l, cx + n * 4, hy + 8, -n, 1, toward ? 12 : 13);
    };
    const shoulder = (l: Pix, near: boolean) => {
      const x = cx + (near ? n * 5.5 : -n * 5.5) + 0.5;
      const d = near ? n : -n;
      shell(l, x, hy + (near ? 5.5 : 5), near ? 3.6 : 3, near ? 2.8 : 2.6, { team: 0.78, back: BONE, plate: 0.2, bands: 1, bias: near ? 0.06 : -0.04, pale: true });
      blade(l, x + d, hy + 4, x + d * 3, hy + 3, x + d * 4, hy + 1, 1.1, false, true);
    };
    const head = (l: Pix) => {
      const hx = toward ? cx + 2 : cx + 3;
      ball(l, hx, hy + 2, 3.2, 3.3, HIDE, toward ? 0.04 : -0.02);
      l.rect(hx - 2, hy - 1, 5, 1, BONE[3]);
      if (toward) {
        l.rect(cx + 2, hy + 3, 3, 2, HOLLOW);
        l.set(cx + 2, hy + 5, ICE[2]);
        l.set(cx + 4, hy + 5, ICE[2]);
        eye(l, cx + 1, hy + 1);
        eye(l, cx + 4, hy + 1);
      }
      crown(l, hx, hy - 1, 'quarter');
    };
    const legs = (l: Pix, near: boolean) => {
      // (the reversed knee raked forward as in profile, splayed out as head-on: turned an eighth, the near one tucks
      // under her and the far one stands out past her flank)
      const sd = near ? st : -st,
        hip = cx + (near ? n * 3 : -n * 3);
      if (toward) leg(l, hip, hip + (near ? 1 : 2) + sd, hip + (near ? 0 : 1) + sd, hip + 2 + sd, 0, near ? 0.02 : -0.24);
      else leg(l, hip, hip + (near ? 5 : 1) + sd, hip + (near ? 2 : 0) + sd, hip + (near ? 5 : 2) + sd, 0, near ? 0.02 : -0.24);
    };
    const tail = (l: Pix) => {
      if (toward) {
        limb(l, cx - 2, hy + 15, cx - 7, hy + 18 + bob, 4.4, 3);
        limb(l, cx - 7, hy + 18 + bob, cx - 11, hy + 20, 3, 1.6);
        blade(l, cx - 11, hy + 20, cx - 13, hy + 20, cx - 15, hy + 17, 1.1, false, true);
      } else {
        // (trailing out past the far wing toward the camera's left, as toward it: tucked under the wings it was lost
        // and only the back showed)
        limb(l, cx - 1, hy + 15, cx - 6, hy + 20 + bob, 4.4, 3);
        limb(l, cx - 6, hy + 20 + bob, cx - 11, foot - 1, 3, 1.6);
        blade(l, cx - 11, foot - 1, cx - 13, foot - 1, cx - 15, foot - 4, 1.1, false, true);
      }
    };
    const torso = (l: Pix) => {
      shell(l, cx - 0.5, hy + 15, 4.4, 3.2, { team: 0.5, back: BONE, ridge: toward ? 0 : 0.3, bands: 1, bias: 0.02, pale: true });
      limb(l, cx, hy + 14, cx + 0.5, hy + 8, 6, 9);
      shell(l, cx + 0.5, hy + 8, 6.2, 4.8, { team: toward ? 0.54 : 0.6, back: BONE, ridge: toward ? 0 : 0.3, plate: 0.2, bands: 1, dir: -1, pale: true });
    };
    if (toward) {
      L(p, (l) => {
        wingPair(l);
        swing(l, cx + 6, hy + 7, true, 0.8);
      });
      L(p, (l) => {
        tail(l);
        legs(l, false);
        shoulder(l, false);
        torso(l);
        shoulder(l, true);
        head(l);
        rimlit(l);
      });
      L(p, (l) => {
        legs(l, true);
        swing(l, cx - 4, hy + 7, false, 0.8);
      });
    } else {
      L(p, (l) => {
        swing(l, cx - 4, hy + 7, true, 0.8);
        head(l);
      });
      L(p, (l) => {
        legs(l, false);
        shoulder(l, false);
        torso(l);
        tail(l);
        shoulder(l, true);
        membrane(l, cx - 5, hy + 5, cx + 6, hy + 5, 6, 21);
        rimlit(l);
      });
      L(p, wingPair);
      L(p, (l) => {
        legs(l, true);
        swing(l, cx + 6, hy + 7, false, 0.8);
      });
    }
    if (walk) return p;
    const q = new Pix(p.w, p.h);
    q.blit(p, [-1, 1, 1, 0][i], 0);
    return q;
  }
  if (v === 'side') {
    const arm = (l: Pix, far: boolean) => swing(l, far ? 18 : 21, hy + 7, far);
    L(p, (l) => {
      leg(l, 16, 19 - st, 15 - st, 17 - st, 0, -0.24);
      arm(l, true);
    });
    L(p, (l) => wings(l, 17, hy + 8, 1, 0.95, 13));
    L(p, (l) => {
      // the tail, segmented, ending in an ice barb
      limb(l, 15, hy + 16, 9, hy + 20 + bob, 4.4, 3);
      limb(l, 9, hy + 20 + bob, 5, hy + 23, 3, 1.6);
      blade(l, 5, hy + 23, 3, hy + 24, 1, hy + 21, 1.1, false, true);
      // the body leaning into the prowl: a plated abdomen, a narrow waist, a deep plated chest
      shell(l, 15.5, hy + 15, 4.6, 3.6, { team: 0.5, back: BONE, bands: 2, dir: -1, pale: true });
      limb(l, 16, hy + 14, 20, hy + 8, 6, 8);
      shell(l, 20.5, hy + 8, 5.4, 4.8, { team: 0.48, back: BONE, plate: 0.2, bands: 1, dir: -1, pale: true });
      // the shoulder: a bone pauldron with a shard off it
      shell(l, 19, hy + 5.5, 3.6, 2.6, { team: 0.75, back: BONE, plate: 0.2, bands: 1, bias: 0.06, pale: true });
      // a mantle of team membrane slung off the shoulder down her back (her shard-wings alone read as a few red ticks)
      membrane(l, 13, hy + 5, 21, hy + 4, 9, 21);
      blade(l, 18, hy + 4, 16, hy + 1, 14, hy - 1, 1.2, false, true);
      // the head thrust forward: a plated brow, a hollow jaw, a violet pin
      ball(l, 23.5, hy + 2, 3.2, 3.2, HIDE, 0.04);
      l.rect(22, hy - 1, 4, 1, BONE[3]);
      l.rect(24, hy + 3, 3, 2, HOLLOW);
      l.set(26, hy + 5, ICE[2]);
      eye(l, 25, hy + 1);
      crown(l, 23, hy - 1, true);
      rimlit(l);
    });
    L(p, (l) => {
      leg(l, 17, 21 + st, 18 + st, 22 + st, 0, 0.02);
      arm(l, false);
    });
    // she steps into the cut: back off her guard to raise it, two strides in as it lands
    if (walk) return p;
    const q = new Pix(p.w, p.h);
    q.blit(p, [-1, 2, 2, 0][i], 0);
    return q;
  }
  const cx = 20,
    front = v === 'down';
  const body = (l: Pix) => {
    for (const s of [-1, 1]) {
      const d = s * st > 0 ? 1 : 0;
      leg(l, cx + s * 3, cx + s * 6, cx + s * 4.5, cx + s * 6, d, front ? 0 : -0.06);
    }
    if (!front) {
      // the tail swung down behind her
      limb(l, cx, hy + 15, cx + 2, hy + 21, 4.4, 3);
      limb(l, cx + 2, hy + 21, cx + 4, foot - 2, 3, 1.6);
    }
    // (a third of the chest in team, and none of the abdomen, was 9% of her: a champion's side must read before her crown)
    shell(l, cx, hy + 15, 4.4, 3.2, { team: 0.5, back: BONE, spine: front ? 0 : 0.35, bands: 1, bias: 0.02, pale: true });
    limb(l, cx, hy + 14, cx, hy + 8, 6, 9);
    shell(l, cx, hy + 8, 6.4, 4.8, { team: front ? 0.56 : 0.6, back: BONE, spine: front ? 0 : 0.3, plate: 0.2, bands: 1, pale: true });
    for (const s of [-1, 1]) {
      shell(l, cx + s * 6, hy + 5.5, 3.6, 2.8, { team: 0.78, back: BONE, plate: 0.2, bands: 1, bias: 0.06, pale: true });
      blade(l, cx + s * 7, hy + 4, cx + s * 9, hy + 3, cx + s * 10, hy + 1, 1.1, false, true);
    }
    // the mantle slung down her back; head-on it hung over her chest as a panel (the Empire's), so only from behind
    if (!front) membrane(l, cx - 6, hy + 5, cx + 6, hy + 5, 6, 21);
    ball(l, cx, hy + 2, 3.2, 3.4, HIDE, 0.04);
    l.rect(cx - 2, hy - 1, 5, 1, BONE[3]);
    if (front) {
      l.rect(cx - 1, hy + 3, 3, 2, HOLLOW);
      l.set(cx - 1, hy + 5, ICE[2]);
      l.set(cx + 1, hy + 5, ICE[2]);
      eye(l, cx - 1, hy + 1);
      eye(l, cx + 1, hy + 1);
    }
    crown(l, cx, hy - 1, false);
    rimlit(l);
  };
  const wingsBoth = (l: Pix) => {
    for (const s of [-1, 1]) wings(l, cx + s * 4, hy + 8, -s, 1, 12);
  };
  // from behind, the shard-wings are on her back, toward the viewer
  if (front) L(p, wingsBoth);
  L(p, body);
  if (!front) L(p, wingsBoth);
  L(p, (l) => {
    for (const s of [-1, 1]) {
      const raised = sw === 1 || (sw === 2 && s === 1);
      const ex = cx + s * 8,
        ey = raised ? hy + 3 : hy + 12;
      limb(l, cx + s * 7, hy + 7, ex, ey, 3, 2.4);
      if (raised) blade(l, ex, ey, ex + s * 2, ey - 5, ex - s * 1, ey - 9, 1.6);
      else if (sw === 3 && s === 1) blade(l, ex, ey, ex - 3, ey + 3, ex - 8, ey + 4, 1.6);
      else blade(l, ex, ey, ex + s * 3, ey + 4, ex + s * 2, ey + 9, 1.6);
    }
  });
  return p;
}

// ---------------------------------------------------------------------------
// The Overmaw's Hand (`hand`): the ultimate; a graphite hand on its torn wrist, a cuff of carapace, violet ichor

/**
 * Graphite flesh: a dark graphite mass whose shadows go to the Mouth's violet and whose lit edges carry a cold wet
 * sheen. (Its old lilac-grey mid read as a pale glove, and grey in a crowd: dark mass, violet turn and a bright rim is a
 * value structure no other unit has.)
 */
// (dusky, not saturated: a royal-violet shadow was the violet side's own paint, tools/audit/teamcheck.mjs)
const BONEW_HAND = [0x17111b, 0x251d2b, 0x2d2b35, 0x9a94c0];
const DEAD_HAND = [0x110b16, 0x1b1520, 0x212029, 0x6a6290];
const HAND_MATS: Mats = { f: BONEW_HAND, b: DEAD_HAND, n: ICE, q: [HOLLOW, 0x18161e, 0x24212c, 0x302c3a], e: GLOW.slice(1), t: R.team };
/** Drawn 1.8× its first size: at a lurcher and a half it was lost in a fight; the Hand stands over the swarm now. */
const HAND_S = 1.8;
const HAND_CELL = 80;
const HAND_FOOT = 76;
/** The tallest of the cuff's crest teeth. */
const HAND_TOOTH = 10;

/**
 * Upright on its wrist, open, the fingers spread, dragging itself over the rime; to take something it rears and closes
 * into a fist. (On its fingers, palm down, it was a table, a spider or a camel in every blind test: five fingers up is
 * the one silhouette that says hand.) The wrist ends in a cuff of the swarm's carapace with violet ichor running from it.
 * At rest its fingers flex, and the Mouth's light runs up its veins: it is alive.
 */
function hand(view: View, act: Act, frame: number): Pix {
  const S = HAND_S;
  const s = (v: number) => v * S;
  const W = HAND_CELL;
  const d = new Doll(W, W);
  const g = new Grid(W, W);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  // (struck, the fingers splay and it jolts back; going down, it sinks into its cuff, the fingers curling)
  const fall = act === 'fall' ? frame : -1;
  const rear = swing === 0 ? 1 : swing === 1 ? 2 : fall === 0 ? 2 : 0;
  const fist = swing === 2;
  const bob = act === 'walk' && frame % 2 ? 1 : fall === 1 ? Math.round(s(5)) : 0;
  const flex = act === 'idle' ? [0, 1, 2, 1][frame] : fall === 1 ? 3.5 : 0;
  const side = view === 'side';
  const lean = fall >= 0 ? s(fall ? 3 : -2) : s(side ? 1 : act === 'walk' ? [0, 1, 0, -1][frame % 4] * 0.5 : 0);
  const foot = HAND_FOOT,
    top = Math.round(foot - s(19) - s(rear * 2)) + bob;
  const cx = W / 2;
  g.line(cx, foot - s(6), cx + lean, top + s(10), 'f', s(side ? 7 : 8), s(side ? 7 : 9));
  const pw = Math.round(s(side ? 6 : 8));
  g.ellipse(cx + lean, top + s(6), pw, s(6.5), 'f');
  g.rect(Math.round(cx + lean - pw), top, pw * 2 + 1, Math.round(s(8)), 'f');
  for (let y = top + 1; y <= top + s(11); y++) g.set(Math.round(cx + lean + pw) - (y > top + s(8) ? 1 : 0), y, 'b');
  for (let y = top + 2; y <= top + s(10); y++) for (let x = cx - pw; x <= cx + pw; x++) if (hash2(x, y, 31) < 0.05) g.set(Math.round(x + lean), y, 'b');
  // the back of the hand's plated ridge, from the cuff's rim to the knuckles between the finger roots, in the side's
  // colour: the dorsal rule on a hand (seen from behind and in profile, where the back faces the camera; head-on it
  // shows its palm). Plates two rows deep, a dark seam between; the fingers, drawn over it, are claws and stay bare
  const ridgeX = Math.round(cx + lean),
    rimY = Math.round(foot - s(9.6));
  if (view !== 'down') for (let y = top + 1; y <= rimY - 2; y++) if ((rimY - 2 - y) % 3 !== 2) for (let x = -3; x <= 3; x++) g.set(ridgeX + x, y, 't');
  const len = [8, 11, 10, 6];
  const tips: [number, number, number, number][] = [];
  for (let k = 0; k < 4; k++) {
    const bx = cx + lean + s(side ? (k - 1.5) * 2.2 : (k - 1.5) * 4.4);
    const fan = s(side ? 2 : (k - 1.5) * 1.8);
    if (fist) {
      g.line(bx, top + s(2), bx + (side ? s(1) : 0), top - s(3), k % 2 ? 'b' : 'f', s(3.6), s(3.6));
      g.rect(Math.round(bx), Math.round(top - s(3)), 2, 2, 'n');
      continue;
    }
    // (at rest the long fingers curl in a little and open again, one beat behind the short)
    const l = s(len[k] + rear * 2 - flex * (k % 2 ? 0.8 : 0.4));
    const tx = bx + fan * (1 - flex * 0.08),
      ty = top - l;
    tips.push([bx, top, tx, ty]);
    g.line(bx, top + s(1), tx, ty, side && k % 2 ? 'b' : 'f', s(3.4), s(2.6));
    for (const t of [0.35, 0.68]) g.line(bx + (tx - bx) * t - 1, top - l * t, bx + (tx - bx) * t + 1, top - l * t, 'b', 1, 1);
    // ice nails on every finger
    g.rect(Math.round(tx) - 1, Math.round(ty), 2, view === 'up' ? 3 : 2, 'n');
  }
  const thumbSide = view === 'up' ? 1 : -1;
  if (side) g.line(cx + lean + s(4), top + s(7), cx + lean + s(fist ? 6 : 11), top + s(fist ? 3 : 0 + flex * 0.5), 'f', s(3.4), s(2.8));
  else if (fist) g.line(cx + lean + thumbSide * s(8), top + s(6), cx + lean - thumbSide * s(2), top + s(2), 'b', s(3.4), s(3));
  else g.line(cx + lean + thumbSide * s(8), top + s(8), cx + lean + thumbSide * s(14 - flex), top + s(flex * 0.6), 'f', s(3.6), s(2.8));
  if (view === 'down' && !fist) {
    g.line(cx - s(5), top + s(3), cx + s(3), top + s(7), 'b', 1, 1);
    g.line(cx - s(4), top + s(9), cx + s(1), top + s(6), 'b', 1, 1);
    // the Mouth's eye open in the palm
    g.ellipse(cx + 1, top + s(6), s(1.4), s(1.1), 'e');
  }
  if (view === 'up') for (let k = 0; k < 4; k++) g.rect(Math.round(cx + s((k - 1.5) * 4.4)) - 1, top + 1, 2, 2, 'n');
  d.put(g.part(), 0, 0, HAND_MATS, 1);
  const p = d.render({ volume: true });
  // the Mouth's light in its veins: up the wrist and the back of the hand into each finger, a bead of it climbing
  // frame by frame (it glows through the night grade where the graphite sinks)
  const flesh = new Set([...BONEW_HAND, ...DEAD_HAND]);
  const vein = (x0: number, y0: number, x1: number, y1: number, seed: number) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = Math.round(x0 + (x1 - x0) * t + (hash2(i >> 2, seed, 7) - 0.5) * 1.6),
        y = Math.round(y0 + (y1 - y0) * t);
      if (!flesh.has(p.get(x, y) & 0xffffff)) continue;
      const bead = (((i - frame * 3) % 9) + 9) % 9 < 2;
      p.set(x, y, bead || (i + seed) % 4 === 0 ? GLOW[4] : GLOW[3]);
    }
  };
  const wy = foot - s(9);
  let seed = 1;
  for (const [bx, , tx, ty] of tips.length ? tips : [[cx + lean, top, cx + lean, top - s(3)] as [number, number, number, number]]) {
    const mx = cx + lean * 0.6 + (bx - cx - lean) * 0.35;
    vein(cx + (bx - cx) * 0.15, wy, mx, top + s(5), seed);
    vein(mx, top + s(5), bx + (tx - bx) * 0.45, top - (top - ty) * 0.45, seed + 1);
    seed += 2;
  }
  // the cuff: the swarm's carapace grown round the torn wrist, banded in plate, the team frill on its rim
  L(p, (l) => {
    // (a cuff 3 px deep was 8% of the Hand: its side read as a trim on a pale glove; it climbs the wrist now)
    // the cuff's body chitin; the side a 2 px band on its top rim and a saw-tooth crest of spines off it, in plates
    // parted by dark seams (a cuff whose top half was team read as a blue block from the side, and so did a 5 px band)
    shell(l, cx + lean * 0.3, foot - s(5), s(side ? 7 : 8.5), s(4.6), { team: 0.72, bands: 2, pale: true });
    // the rim: each column's top two rows, and the teeth standing on it across the top (a seam column between each)
    const tops: number[] = [];
    for (let x = 0; x < l.w; x++) {
      let y = 0;
      while (y < l.h && !l.has(x, y)) y++;
      tops.push(y);
    }
    const crown = Math.min(...tops);
    tops.forEach((y, x) => {
      if (y >= l.h) return;
      if (x % 4 === 0) return [0, 1].forEach((k) => l.set(x, y + k, HIDE[0]));
      // (none either side of the ridge, where it climbs out of the rim)
      const h = y > crown + 5 || (view !== 'down' && Math.abs(x - ridgeX) <= 4) ? 0 : [0, HAND_TOOTH - 3, HAND_TOOTH, HAND_TOOTH - 3][x % 4];
      for (let k = -h; k < 2; k++) l.set(x, y + k, TEAM[k === -h && h > 3 ? 5 : k < 0 ? 4 : 3]);
    });
    for (const sd of [-1, 1]) blade(l, cx + sd * s(6), foot - s(8), cx + sd * s(8), foot - s(11), cx + sd * s(10), foot - s(12), s(1.2), false, true);
  });
  // violet ichor welling at the torn edge and running down onto the ground
  for (let x = Math.round(cx - s(6)); x <= cx + s(6); x++) {
    if (hash2(x, 3, 17) < 0.45) continue;
    const run = 1 + Math.floor(hash2(x, 4, 17 + frame) * s(3));
    for (let y = foot - 1; y < foot - 1 + run; y++) p.set(x, y, y === foot - 1 ? GLOW[2] : GLOW[1]);
  }
  p.ellipse(cx, foot + 1, s(7), 1.4, (x, y) => (hash2(x, y, 5) < 0.3 ? null : GLOW[1]));
  return p;
}

// ---------------------------------------------------------------------------
// Assembly

const BEASTS: Partial<Record<string, Beast>> = {
  // (the Drain at rest flexes its sickles and settles a breath)
  worker: { cell: 24, foot: 21, draw: drain, quarter: true, sit: (v) => drainBody(v, 0, 0, 0, true), idle: (v, i) => drainBody(v, i === 2 ? 1 : 0, 0, i === 3 ? 1 : 0) },
  melee: { cell: 20, foot: 17, draw: rimeling, quarter: true, idle: (v, i) => rimeling(v, 'idle', i) },
  ranged: { cell: 28, foot: 25, draw: hydrolisk, quarter: true, idle: (v, i) => hydrolisk(v, 'idle', i) },
  sapper: { cell: 20, foot: 17, draw: brineling, quarter: true },
  cavalry: { cell: 34, foot: 30, draw: lurcher, burrow: lurcherBurrow, quarter: true, lies: true, idle: (v, i) => lurcher(v, 'idle', i) },
  siege: { cell: 38, foot: 34, draw: coldMaw, quarter: 'fq', lies: true, idle: (v, i) => coldMaw(v, 'idle', i) },
  wearer: { cell: 42, foot: 38, draw: glacialisk, lies: true, idle: (v, i) => glacialisk(v, 'idle', i) },
  air: { cell: 36, foot: 30, draw: mutelisk, air: true },
  scout: { cell: 40, foot: 34, draw: (v, act, i) => overlorn(v, act === 'walk' ? i : 0), alt: (v, i) => overlorn(v, i, true), walkN: 8, air: true, unarmed: true, quarter: true },
  hild: { cell: 40, foot: 37, draw: hild, quarter: true },
  hand: { cell: HAND_CELL, foot: HAND_FOOT, draw: hand, lies: 'over', idle: (v, i) => hand(v, 'idle', i) },
};
// everything on the ground that can dig in (not Hild, not the Hand) sinks into a mound its own width
for (const [k, w, h] of [['worker', 14, 4], ['melee', 12, 3], ['ranged', 14, 4], ['sapper', 12, 4], ['siege', 26, 6], ['wearer', 28, 7]] as const) {
  const b = BEASTS[k]!;
  b.burrow = sinking(b.draw, b.foot, w, h);
}

/**
 * Frames for the Rimeswarm's units in the shared layout (idle, walk, attack x4, then any sit, seer and burrow sets,
 * then die x3; 8 facings). Null for the Defroster, which is a doll.
 */
export function rimeBeast(k: string, team: number): MWFrames | null {
  const b = BEASTS[k];
  if (!b) return null;
  const m = sheetOf(b, team);
  if (k === 'sapper') m.frames = m.frames.map((row) => [...row.slice(0, -3), ...brineBurst(row[0], b.foot)]);
  return m;
}

/**
 * The Defroster's cast over the doll's staff-work: cold light gathering round the hood as the staff goes up, and frost
 * cracking out in a ring from its foot as it comes down.
 */
function casting(p: Pix, i: number, foot: number): Pix {
  if (i !== 1 && i !== 2) return p;
  // drawn up onto its toes to call, bowed low over the staff as it strikes
  const q = i === 1 ? warp(p, (x, y) => [x, y + 1]) : warp(p, (x, y) => [x, foot - HOVER - (foot - HOVER - y) / 0.86]);
  const { x0, x1, y0 } = bounds(q);
  const cx = (x0 + x1) / 2;
  if (i === 1)
    for (let a = 0; a < 12; a++) {
      const t = (a / 12) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(t) * 7),
        y = Math.round(y0 + 5 + Math.sin(t) * 4);
      if (!q.has(x, y)) q.set(x, y, a & 1 ? COLD[2] : GLOW[3]);
    }
  else
    q.ellipse(cx, foot, 9, 3, (x, y, nx, ny) => {
      const r = nx * nx + ny * ny;
      if (q.has(x, y) || r < 0.55 || hash2(x, y, 11) < 0.25) return null;
      return r > 0.85 ? COLD[1] : COLD[3];
    });
  return q;
}

/** Clear rows of ground under a living Defroster's hem: it hovers, where the Night Elms' Talion's bell robe touches the ground. */
const HOVER = 4;

/**
 * A doll's frames (the Defroster) afloat, `HOVER` rows off the ground while it lives, and given the swarm's burrow: the
 * figure sinking, then a small mound, before `die`.
 */
export function withBurrow(m: MWFrames): MWFrames {
  const at = m.sets.findIndex((s) => s.action === 'die');
  let col = 0;
  for (let k = 0; k < at; k++) col += m.sets[k].n;
  m = { ...m, frames: m.frames.map((row) => row.map((p, j) => (j < col ? warp(p, (x, y) => [x, y + HOVER]) : p))) };
  let atk = 0;
  for (const s of m.sets) {
    if (s.action === 'attack') break;
    atk += s.n;
  }
  if (m.sets.some((s) => s.action === 'attack')) m = { ...m, frames: m.frames.map((row) => row.map((p, j) => (j >= atk && j < atk + 4 ? casting(p, j - atk, m.ay) : p))) };
  const dig = sinking(() => new Pix(m.w, m.h), m.ay, 12, 4);
  const frames = m.frames.map((row) => {
    const sink = (i: number) => {
      if (i >= 2) return dig('down', i);
      const p = slump(row[0], m.ay + 1, i ? 0.35 : 0.65, 1, 0);
      for (let y = m.ay + 1; y < p.h; y++) for (let x = 0; x < p.w; x++) p.px[y * p.w + x] = 0;
      spray(p, p.w / 2, m.ay, 12, i + 3);
      return p;
    };
    return [...row.slice(0, col), ...[0, 1, 2, 3].map(sink), ...row.slice(col)];
  });
  const sets = [...m.sets.slice(0, at), { action: 'burrow' as const, n: 4 }, ...m.sets.slice(at)];
  return { ...m, frames, sets };
}

// ---------------------------------------------------------------------------
// The Defroster (caster): the robed few, on the paper-doll kit

/** Bone-white wool: cool, never pure white. */
const BONEW = [0x55545c, 0x7c7b86, 0xa6a5b0, 0xcac9d2];
/**
 * Mantles: the beasts' graphite with a breath of frost-violet. A bluer violet hood sat on the steel-blue side's own tabard
 * (ΔE 17, tools/audit/teamcheck.mjs); this one clears every seat by 28 or more.
 */
const FROST = [0x25222c, 0x38343f, 0x4f4b57, 0x6b6572];
/** What is left of their skin: grey, cold. */
const DEAD = [0x4a4c58, 0x6c7080, 0x9298a8, 0xb4bac8];
const HOLLOWS = [0x0e0d12, 0x18161e, 0x24212c, 0x302c3a];
/** The Defroster's halo and eye-pins: frost-white with a breath of violet (a saturated blue-violet sat on the steel-blue side's tabard). */
const COLD = [0x8a8098, 0xb4aac8, 0xdcd6ee, 0xf4f0ff];

/** A tall bone-white robe under a deep frost-violet hood, a hollow face with violet pins, a ring of cold light over it. */
export const DEFROSTER: FigureSpec = {
  halo: COLD,
  // the ring held high over the hood, and the cell tall enough for it and the hover: the tallest of the swarm on the ground
  haloUp: 2,
  cell: 30,
  // (the team's deep steps, a step under the bone robe: its pale top step was the lightest thing in a swarm's colour)
  mats: { h: FROST, r: BONEW, t: [R.team[0], R.team[0], R.team[1], R.team[2]], g: FROST, s: DEAD, d: HOLLOWS, e: COLD, n: ICE, q: HOLLOWS },
  // the side is a dorsal stripe, as on every Rime (DISTINCTNESS.md "The Rimeswarm", r13): the ridge of the hood, its
  // peak seen from in front, run down the back of the mantle (a team tabard down the front was the Empire's panel)
  head: {
    // a deep hood drawn to a point, its mouth a black hollow with two pins of light
    down: P(4, 5, '...tt...', '..tttt..', '.htttth.', 'hhqqqqhh', 'hheqqehh', '.hhqqhh.'),
    up: P(4, 5, '...tt...', '..tttt..', '.htttth.', 'hhtttthh', 'hhtttthh', '.htttth.'),
    side: P(4, 5, '..tt....', '.tthh...', '.tthhhh.', 'tthhhqqq', 'tthhhqeq', '.thhhqq.'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhgggggggh', 'rrggggggrr', 'rrggggggrr', 'ssrggggrss', '..rggggr..'),
    up: P(5, 0, '.hhhtthhh.', 'hhhtttthhh', 'rrgttttgrr', 'rrgttttgrr', 'ssrgttgrss', '..rgttgr..'),
    side: P(3, 0, '.tthh..', 'tthggg.', '.ttggg.', '.ttggrg', '.ttggr.', '.rtggr.'),
  },
  robe: P(5, 4, '.rggggggr.', '.rggggggr.', 'rrggggggrr', 'rrggggggrr', 'gggggggggg'),
  arm: P(1, 4, 'rrr', 'rrr', 'rrr', '.rr', '.ss'),
  // a forked icicle holding a cold light: raised to call, planted to cast (empty-handed, it stood still to cast)
  weapon: staff(['n.n', 'nen', '.e.', '.n.']),
  fall: defrosterFall,
};

// The Defroster's fall (faction-homages' ruling): no man inside to fall, so the robe goes, in on itself. Struck, it drops
// out of its hover and recoils, the hood thrown back, the sleeves flung up, the staff tipping away; going down, the
// robe sags into its hem and the hood droops forward; dead, the robe and mantle are a pooled mound of cloth, flat and
// wide, the hood on top, the staff lying beside it along the facing. The halo dims over the fall and is out by the
// corpse. The cloth greys toward blue as it dies, never violet, and the team stripe stays down the hood's back.
/** Dead cloth: the robe's bone and the mantle's graphite, cooled. */
const NUMB = [0x4f5257, 0x73777e, 0x989ca3, 0xb9bdc3];
const NUMB_MANTLE = [0x1f2024, 0x2e3035, 0x42454b, 0x5a5d64];
/** The halo going out: dimmer each frame. */
const EBB = [
  [0x5c6168, 0x6f747c, 0x80858d],
  [0x464a51, 0x52565e, 0x5c6068],
];
const STAFF_HAFT = [HOLLOWS[1], HOLLOWS[3]];
const DCX = 15,
  DFOOT = 28;
/** Ground foreshortened down the screen for the dead robe: at the ground's own ~0.5 the mound stood as tall as a Rimeling. */
const POOL_K = 0.3;

function defrosterFall(view: 'down' | 'up' | 'side', i: number, turn?: 'down' | 'up'): Pix {
  const S2 = Math.SQRT1_2;
  // the facing on the ground (x east, z toward the camera) and the figure's right hand across it
  const [fx, fz] = view === 'down' ? [0, 1] : view === 'up' ? [0, -1] : turn === 'down' ? [S2, S2] : turn === 'up' ? [S2, -S2] : [1, 0];
  const [rx, rz] = [-fz, fx];
  const p = new Pix(30, 30);
  return i === 2 ? robePool(p, fx, fz, rx, rz) : i === 1 ? robeSag(p, fx, fz, rx, rz) : robeStruck(p, fx, fz, rx, rz);
}

/** A cloth shade: lit from the upper left, `n` the step on `ramp`. */
const shade = (ramp: number[], nx: number, ny: number, bias = 0) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(1.5 + bias - nx * 0.9 - ny * 1.2)))];
/** The standing robe's cloth across it (`t` −1 … 1): graphite down the front, bone at its edges, as it is alive. */
const robeCloth = (t: number, ny: number, fold: boolean) => (Math.abs(t) > 0.62 ? NUMB[t < 0 ? 2 : 1] : fold ? NUMB_MANTLE[0] : shade(NUMB_MANTLE, t * 0.6, ny, 0.9));

/** The hood (graphite, the team stripe on its ridge) as an ellipse at (x, y), its point toward (px, py), the hollow toward (hx, hy) when shown. */
function hood(l: Pix, x: number, y: number, rx: number, ry: number, px: number, py: number, hollow: [number, number, number] | null, stripe: [number, number][]) {
  l.ellipse(x, y, rx, ry, (_, __, nx, ny) => shade(NUMB_MANTLE, nx, ny, 0.6));
  l.line(x, y, px, py, NUMB_MANTLE[2]);
  l.set(px, py, NUMB_MANTLE[3]);
  if (hollow) l.ellipse(hollow[0], hollow[1], hollow[2], Math.max(0.8, hollow[2] * 0.7), HOLLOWS[0]);
  stripe.forEach(([sx, sy], k) => l.set(sx, sy, R.team[k === 0 ? 2 : 1]));
}

/** The staff from (x0, y0) to its fork at (x1, y1), the cold light out of it. */
function fallenStaff(p: Pix, x0: number, y0: number, x1: number, y1: number) {
  L(p, (l) => {
    l.line(x0, y0, x1, y1, STAFF_HAFT[0]);
    const d = Math.hypot(x1 - x0, y1 - y0) || 1,
      ux = (x1 - x0) / d,
      uy = (y1 - y0) / d;
    // the fork: two tines either side of the tip
    l.set(x1, y1, ICE[1]);
    l.set(x1 + Math.round(ux - uy), y1 + Math.round(uy + ux), ICE[2]);
    l.set(x1 + Math.round(ux + uy), y1 + Math.round(uy - ux), ICE[3]);
  });
}

function robePool(p: Pix, fx: number, fz: number, rx: number, rz: number): Pix {
  const cy = DFOOT - 2.5;
  const at = (u: number, v: number, lift = 0): [number, number] => [DCX + fx * u + rx * v, cy + (fz * u + rz * v) * POOL_K - lift];
  // a ground ellipse (centre u0 along the facing, half-lengths a along, b across), lifted `lift` rows, shaded as a dome
  const blob = (l: Pix, u0: number, a: number, b: number, lift: number, ramp: number[], bias: number, ragged: number, seed: number) => {
    for (let y = 0; y < l.h; y++)
      for (let x = 0; x < l.w; x++) {
        const gx = x + 0.5 - DCX,
          gz = (y + 0.5 - cy + lift) / POOL_K;
        const u = gx * fx + gz * fz - u0,
          v = gx * rx + gz * rz;
        const d = (u * u) / (a * a) + (v * v) / (b * b);
        if (d > 1 - ragged * hash2(Math.round(Math.atan2(v, u) * 3), seed, 31)) continue;
        // its slope as seen: toward the viewer's left and up is lit; folds radiate from where the body was
        const sx = (x + 0.5 - (DCX + fx * u0)) / (a + b),
          sy = (y + 0.5 - (cy + fz * u0 * POOL_K - lift)) / ((a + b) * POOL_K);
        const fold = d > 0.2 && Math.cos(Math.atan2(v, u) * 5 + seed) > 0.7 ? -1 : 0;
        l.set(x, y, shade(ramp, sx * 2.2, sy * 1.4, bias + fold));
      }
  };
  // the robe pooled out round where it stood, a little forward; the mantle heaped on it toward the back; the hood
  // fallen forward on top of it, face down, the stripe down its back and the back of the mantle. One cloth, inked
  // round once (each fold inked on its own, the mound was ink lines and little else)
  const cloth = new Pix(p.w, p.h);
  blob(cloth, 0.8, 8, 7.5, 0, NUMB, 0.5, 0.12, 3);
  blob(cloth, -0.6, 5, 4.6, 1, NUMB_MANTLE, 1.1, 0.08, 5);
  const [hx, hy] = at(3.2, 0, 2);
  const [tx, ty] = at(0.6, 0, 2.6);
  const ridge: [number, number][] = [];
  for (let u = 4.2; u >= -3; u -= 0.5) {
    const [sx, sy] = at(u, 0, u > 0.5 ? 2.5 : 1.6);
    const q: [number, number] = [Math.round(sx), Math.round(sy)];
    if (!ridge.some(([a, b]) => a === q[0] && b === q[1])) ridge.push(q);
  }
  const [fx0, fy0] = at(5.4, 0, 1.2);
  hood(cloth, hx, hy, 2.8 + Math.abs(rx) * 0.4, 1.8 + Math.abs(fz) * 0.2, tx, ty, fz >= 0 ? [fx0, fy0, 1.1] : null, ridge);
  cloth.outline(UNIT_INK);
  p.blit(cloth, 0, 0);
  // the staff beside it along the facing, its fork ahead
  const [s0x, s0y] = at(-6, 9),
    [s1x, s1y] = at(9.5, 9);
  fallenStaff(p, s0x, s0y, s1x, s1y);
  return tint(p, 0.92);
}

function robeSag(p: Pix, fx: number, fz: number, rx: number, rz: number): Pix {
  const lean = fx * 2.4;
  const toward = fz > 0.3,
    away = fz < -0.3;
  // the robe sagging into its hem, the hem spread on the ground
  L(p, (l) =>
    l.poly(
      [
        [DCX - 4 + lean * 0.5, DFOOT - 8],
        [DCX + 4 + lean * 0.5, DFOOT - 8],
        [DCX + 7.5 + lean * 0.3, DFOOT + 1],
        [DCX - 7.5 + lean * 0.3, DFOOT + 1],
      ],
      (x, y) => {
        const half = 4 + ((y - DFOOT + 8) / 9) * 3.5;
        return robeCloth((x + 0.5 - DCX - lean * 0.4) / half, (y - DFOOT + 4) / 5, Math.cos((x - DCX) * 1.4) > 0.75 && y > DFOOT - 4);
      },
    ),
  );
  // the mantle hunched forward over it
  L(p, (l) => l.ellipse(DCX + lean, DFOOT - 8.5, 5, 3, (_, __, nx, ny) => shade(NUMB_MANTLE, nx, ny, 0.7)));
  // the hood drooping forward, the stripe down its back
  const hx = DCX + lean * 1.6,
    hy = DFOOT - 10.5 + (toward ? 1 : 0);
  const px = DCX - fx * 1.5,
    py = DFOOT - 13 + (away ? 1 : 0);
  const stripe: [number, number][] = away
    ? [[Math.round(hx), Math.round(hy - 2)], [Math.round(hx), Math.round(hy - 1)], [Math.round(hx), Math.round(hy)], [Math.round(hx), Math.round(hy + 1)]]
    : fx > 0.5
      ? [[Math.round(px + 1), Math.round(py + 1)], [Math.round(px), Math.round(py + 2)], [Math.round(px), Math.round(py + 3)]]
      : [[Math.round(px), Math.round(py + 1)], [Math.round(px + (fx > 0 ? 1 : 0)), Math.round(py + 2)]];
  L(p, (l) => hood(l, hx, hy, 3, 2.6, px, py, away ? null : [hx + fx * 1.6, hy + 1 + (toward ? 0.5 : 0), 1.2], stripe));
  // the staff falling ahead from the right hand
  const sx = DCX + rx * 6,
    sy = DFOOT - 3 + rz * 1;
  fallenStaff(p, sx - fx * 3, sy + 1, sx + fx * 9 + rx * 4, sy - 9 + fz * 2);
  // the halo going: a few of its pixels, faint
  for (const [dx, k] of [[-3, 0], [-1, 1], [2, 0]] as const) p.set(DCX + dx - fx, DFOOT - 17 + (dx & 1), EBB[1][k]);
  return tint(p, 0.95);
}

function robeStruck(p: Pix, fx: number, fz: number, rx: number, rz: number): Pix {
  const back = -fx * 1.8;
  const toward = fz > 0.3,
    away = fz < -0.3;
  // out of its hover: the hem down on the ground, flung forward as the body is thrown back
  L(p, (l) =>
    l.poly(
      [
        [DCX - 3 + back, DFOOT - 10],
        [DCX + 3 + back, DFOOT - 10],
        [DCX + 5 - back * 0.5, DFOOT + 1],
        [DCX - 5 - back * 0.5, DFOOT + 1],
      ],
      (x, y) => {
        const k = (y - DFOOT + 10) / 11,
          mid = DCX + back * (1 - 1.5 * k);
        return robeCloth((x + 0.5 - mid) / (3 + 2 * k), (y - DFOOT + 6) / 6, Math.cos((x - mid) * 1.6) > 0.8 && y > DFOOT - 5);
      },
    ),
  );
  // the sleeves flung up and out, the hands open
  L(p, (l) => {
    for (const side of [-1, 1]) {
      const x0 = DCX + back + side * 3,
        y0 = DFOOT - 12;
      const x1 = x0 + side * 3 + back * 0.4,
        y1 = y0 - 3;
      l.line(x0, y0, x1, y1, NUMB[2]);
      l.line(x0, y0 + 1, x1, y1 + 1, NUMB[1]);
      l.set(x1 + side, y1, DEAD[1]);
    }
  });
  // the mantle over the shoulders, thrown back with them
  L(p, (l) => l.ellipse(DCX + back, DFOOT - 11.5, 4.5, 3, (_, __, nx, ny) => shade(NUMB_MANTLE, nx, ny, 0.6)));
  // the hood snapped back: the hollow turned up, the point behind
  const hx = DCX + back * 1.5,
    hy = DFOOT - 15;
  const px = hx - fx * 3,
    py = hy - (toward ? 3 : 2);
  const stripe: [number, number][] = away
    ? [[Math.round(hx), Math.round(hy - 2)], [Math.round(hx), Math.round(hy - 1)], [Math.round(hx), Math.round(hy)], [Math.round(hx), Math.round(hy + 1)]]
    : [[Math.round(px + fx), Math.round(py + 1)], [Math.round(px + fx * 2), Math.round(py + 1)], [Math.round(px + fx), Math.round(py + 2)]];
  L(p, (l) => hood(l, hx, hy, 2.9, 2.5, px, py, away ? null : [hx + fx * 1.3, hy - (toward ? 0.5 : 0), toward ? 1.4 : 1.1], stripe));
  // the staff tipping away from the right hand
  const sx = DCX + back + rx * 5,
    sy = DFOOT - 3;
  fallenStaff(p, sx, sy, sx - fx * 6 + rx * 3, sy - 15);
  // the halo dimmed, knocked askew behind the head
  const r = fx > 0.9 ? 2 : 3,
    y0 = DFOOT - 21 - (toward ? 1 : 0),
    c = Math.round(hx - fx * 2);
  for (let x = -r; x < r; x++) {
    p.set(c + x, y0 + (x < 0 ? 0 : fx > 0.2 ? 1 : 0), EBB[0][1]);
    p.set(c + x, y0 + 2 + (x < 0 ? 0 : fx > 0.2 ? 1 : 0), EBB[0][0]);
  }
  p.set(c - r - 1, y0 + 1, EBB[0][2]);
  p.set(c + r, y0 + 1 + (fx > 0.2 ? 1 : 0), EBB[0][2]);
  return tint(p, 0.92, 14);
}
