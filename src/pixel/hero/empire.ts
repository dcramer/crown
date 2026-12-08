/**
 * The Empire of Ages' buildings (docs/factions/ART-BIBLE.md §5), each drawn once from the Age kit (empireKit.ts)
 * and so in four looks: thatch, then timber and rubble, then dressed stone, then pale stone and gold. The view picks
 * the look from the side's Age (render/Looks.ts, `ageSteps`), carried to the bake in the high bits of `links`.
 *
 * Every function draws on a canvas `size × 16` wide and `size × 16 + top` tall; `G` is the ground line under the
 * south face. Doors face south, team banners stand beside them, and the walls are the Age's.
 */
import { Pix, hash2 } from '../Pix';
import type { BuildingKey } from '../../core/defs';
import type { Hero } from '../hero';
import { goldMine } from './neutral';
import { framed, siteSprite } from './construction';
import { tint } from '../mw';
import type { Stage } from '../mwBuildings';
import { AETHER, goldSlot } from './gags';
import {
  type Age,
  DARK,
  DAUB,
  DRESSED,
  GOLD,
  IRON,
  LAMP,
  LAMP_HI,
  LIME,
  PANE,
  PALE,
  RUBBLE,
  SHINGLE,
  SLATE,
  STRAW,
  THATCH,
  TEAM,
  TIMBER,
  apron,
  ashlar,
  ball,
  banner,
  barrel,
  bartizan,
  buttress,
  chimney,
  crate,
  crenels,
  door,
  face,
  fence,
  finial,
  gableRoof,
  hipRoof,
  horseHead,
  layer,
  palisade,
  pennant,
  roofRamp,
  rubble,
  sacks,
  slab,
  standard,
  slit,
  speckle,
  spire,
  stoneRamp,
  stones,
  tone,
  tower,
  weaponRack,
  win,
  woodpile,
} from './empireKit';

type Emit = NonNullable<Hero['emitters']>;
/** Hemp rope, lighter than any timber so a lashing shows. */
const ROPE_LASH = 0x9a8a68;
/** `t` is a working building's motion frame: 0 its built art, 1.. its `work` frames. */
type Draw = (p: Pix, a: Age, G: number, S: number, v: number, t: number) => void;

interface Spec {
  size: number;
  top: number;
  draw: Draw;
  emitters?: Emit;
  /** Stages drawn for themselves (the Wonder's scaffold) rather than the shared site and frame. */
  stages?: Partial<Record<Stage, Draw>>;
  /** A working building in motion: `n` frames drawn as `stages.work1`.. (mwBuildings.ts motionOf). */
  work?: { n: number; always?: boolean };
}

// ---------------------------------------------------------------------------
// the Town Sentry: the seat, and the widest building on any map. Its bell-cote is the landmark in every Age.

/** The bell in its arch, hung from a beam: bronze, the gold kept to its lip. */
function bell(l: Pix, cx: number, y: number, a: Age, t = 0) {
  // rung, it swings its lip a pixel either way and the clapper hangs the other
  const sw = SWING[t % 4];
  l.line(cx - 2, y - 1, cx + 2, y - 1, TIMBER[2]);
  slab(l, [[cx - 1, y], [cx + 1, y], [cx + 2 + sw, y + 4], [cx - 2 + sw, y + 4]], GOLD, a === 3 ? 0.85 : 0.68, 0.4);
  l.rect(cx - 2 + sw, y + 4, 5, 1, GOLD[a === 3 ? 4 : 3]);
  l.set(cx - sw, y + 5, GOLD[1]);
}
/** A swing a pixel either way over a working building's four frames (its built art, then `work1`..`work3`). */
const SWING = [0, 1, 0, -1];

/**
 * A wheel at (cx, cy) with `n` spokes, turned `t` quarters of the way from one spoke to the next (a full step over
 * the four frames of a working building): a smithy's waterwheel with paddles, a crane's treadwheel, a winding wheel.
 */
function wheel(p: Pix, cx: number, cy: number, r: number, n: number, t: number, paddles = false) {
  const turn = (t * Math.PI) / (2 * n);
  layer(p, (l) => {
    const inner = (r - 2) / r;
    l.ellipse(cx, cy, r, r, (x, y, nx, ny) => (nx * nx + ny * ny > inner * inner ? tone(TIMBER, 0.78 - nx * 0.25 - ny * 0.3, x, y) : null));
    for (let k = 0; k < n; k++) {
      const q = turn + (k * 2 * Math.PI) / n,
        c = Math.cos(q),
        s = Math.sin(q);
      l.line(cx, cy, cx + c * (r - 1), cy + s * (r - 1), TIMBER[2]);
      // the paddles stand out past the rim, square to it
      if (paddles) l.line(cx + c * (r - 1), cy + s * (r - 1), cx + c * (r + 2), cy + s * (r + 2), TIMBER[3]);
    }
    l.rect(cx - 1, cy - 1, 2, 2, IRON[2]);
  });
}

/** The bell-cote at the ridge: a timber bell frame (Dim), a stone cote with a spire (Feudal), a crenellated belfry (Castle), a pale belfry under a gilded dome (Imperious). */
function bellCote(p: Pix, cx: number, by: number, a: Age, tall = 0, t = 0) {
  if (a === 0) {
    // two tall posts and a cross-beam, a little thatched hood: the village's bell hung high to carry
    layer(p, (l) => {
      l.rect(cx - 6, by - 22, 2, 22, TIMBER[2]);
      l.rect(cx + 4, by - 22, 2, 22, TIMBER[1]);
      l.line(cx - 4, by - 2, cx + 3, by - 9, TIMBER[1]);
      l.line(cx + 3, by - 10, cx - 4, by - 17, TIMBER[1]);
    });
    layer(p, (l) => {
      l.rect(cx - 6, by - 22, 12, 2, TIMBER[3]);
      bell(l, cx, by - 19, a, t);
    });
    gableRoof(p, cx - 8, cx + 7, by - 23, by - 30, 3, 0, false);
    return by - 30;
  }
  const r = a === 1 ? RUBBLE : stoneRamp(a);
  const w = 12 + (a >= 2 ? 2 : 0);
  const x0 = cx - w / 2;
  const h = 17 + tall + (a >= 2 ? 6 : 0);
  const top = by - h;
  layer(p, (l) => {
    if (a === 1) rubble(l, x0, top, w, h, 0.68, r);
    else ashlar(l, x0, top, w, h, r, 0.66, a === 3);
    for (let y = top; y <= by; y++) for (let x = x0 + w - 3; x < x0 + w; x++) if (l.has(x, y)) l.set(x, y, r[Math.max(0, r.indexOf(l.col(x, y)) - 2)] ?? r[1]);
    // the open arch, the bell inside it
    const ay = top + 4 + (a >= 2 ? 2 : 0);
    l.rect(cx - 3, ay, 6, 8, DARK);
    l.set(cx - 3, ay, r[3]);
    l.set(cx + 2, ay, r[3]);
    bell(l, cx, ay + 1, a, t);
    l.rect(x0, ay + 9, w, 1, r[r.length - 1]);
    if (a >= 2) {
      // a second arch below, half shuttered: a lamp in the ringing chamber
      l.rect(cx - 1, ay + 12, 2, 3, a === 3 ? LAMP : DARK);
    }
  });
  if (a === 1) {
    spire(p, x0, x0 + w - 1, top, 14, a);
    return top - 14;
  }
  if (a === 2) {
    crenels(p, x0, top, w, a);
    spire(p, x0 + 2, x0 + w - 3, top - 3, 11, a);
    return top - 14;
  }
  // the Imperious belfry: a gilded dome on a drum, a lantern and a finial
  layer(p, (l) => {
    l.rect(x0 - 1, top - 2, w + 2, 2, PALE[4]);
    l.rect(x0 - 1, top - 1, w + 2, 1, GOLD[2]);
    ball(l, cx - 0.5, top - 3, w / 2 - 1, 6, [GOLD[0], GOLD[1], GOLD[2], GOLD[3]], -0.05, (x, y) => y > top - 2);
    for (let x = x0 + 1; x < x0 + w - 1; x += 3) for (let y = top - 7; y < top - 2; y++) if (l.has(x, y)) l.set(x, y, GOLD[1]);
  });
  layer(p, (l) => {
    l.rect(cx - 2, top - 12, 3, 4, PALE[4]);
    l.set(cx - 1, top - 11, LAMP);
  });
  finial(p, cx - 1, top - 13);
  return top - 16;
}

/** A round corner tower (the Castle-Age and Imperious Sentries, the Castle), its foot at `by`, capped with a cone. */
function roundTower(p: Pix, cx: number, by: number, r: number, h: number, a: Age, cap = 10) {
  const st = stoneRamp(a);
  const top = by - h;
  layer(p, (l) => {
    for (let y = top; y <= by; y++)
      for (let x = Math.round(cx - r); x <= Math.round(cx + r); x++) {
        const nx = (x + 0.5 - cx) / (r + 0.5);
        const course = (y - top) % 3 === 2 || (x + Math.floor((y - top) / 3) * 3) % 6 === 0;
        const v = 0.78 - (nx + 1) * 0.3 - ((y - top) / h) * 0.1;
        l.set(x, y, course && Math.abs(nx) < 0.85 ? st[Math.max(0, Math.round(v * st.length) - 2)] ?? st[0] : tone(st, v, x, y));
      }
    if (a === 3) for (let x = Math.round(cx - r); x <= Math.round(cx + r); x++) l.set(x, top + 4, (x & 1) ? GOLD[2] : GOLD[3]);
    speckle(l, Math.round(cx - r), by - 3, Math.round(2 * r + 1), 3, st[0], 0.3, cx);
  });
  for (let y = top + 6; y < by - 6; y += 8) slit(p, Math.round(cx), y, 4, a >= 2);
  // the cap overhangs on corbels
  layer(p, (l) => {
    l.rect(Math.round(cx - r) - 1, top - 2, Math.round(2 * r) + 3, 3, st[4]);
    for (let x = Math.round(cx - r) - 1; x <= Math.round(cx + r) + 1; x += 2) l.set(x, top + 1, st[1]);
  });
  if (cap > 0) spire(p, Math.round(cx - r), Math.round(cx + r), top - 2, cap, a === 0 ? 1 : a, true);
  else crenels(p, Math.round(cx - r) - 1, top - 1, Math.round(2 * r) + 3, a);
  return top;
}

/** The Town Sentry. `tier` 0 is the hall (any Age), 1 the Castle-Age Sentry, 2 the Imperious Sentry. */
function townSentry(tier: number): Draw {
  return (p, a, G, S, v, t) => {
    // the lean-tos (the hall) or the corner towers (its upgrades), behind the hall
    if (tier === 0) {
      for (const [x0, x1, v] of [[2, 18, 0.62], [46, 62, 0.46]] as const) {
        layer(p, (l) => face(l, x0, G - 21, x1 - x0, 21, a, v));
        layer(p, (l) => {
          // a shed roof sloping down and out from the hall
          const inner = x0 < 32 ? x1 + 1 : x0 - 1,
            outer = x0 < 32 ? x0 - 1 : x1 + 1;
          slab(l, [[inner, G - 30], [outer, G - 24], [outer, G - 20], [inner, G - 20]], roofRamp(a), x0 < 32 ? 0.66 : 0.42, 0.3);
          if (a === 0) for (let x = Math.min(inner, outer); x <= Math.max(inner, outer); x++) l.set(x, G - 20, THATCH[0]);
          if (a === 3) l.line(inner, G - 30, outer, G - 24, GOLD[2]);
        });
        win(p, x0 + 6, G - 14, a, x0 < 32);
      }
    } else {
      const h = tier === 1 ? 44 : 54;
      for (const cx of [8, 56]) roundTower(p, cx, G - 1, 7, h, a, tier === 1 ? 11 : 15);
      // curtain walls from the towers to the hall
      for (const [x0, x1] of [[14, 13], [50, 50]] as const) layer(p, (l) => face(l, x0, G - 26, x1 - x0 + 2, 26, a, 0.5));
    }
    // the hall: a broad block under a great hipped roof
    const storey = a === 1 ? 12 : 0;
    layer(p, (l) => face(l, 12, G - 33, 41, 34, a, 0.62, storey));
    // arrow slits on the ground floor, windows above
    if (a >= 1) for (const x of [17, 22, 41, 46]) slit(p, x, G - 16, 5, a >= 2);
    for (const x of [19, 41]) win(p, x, G - 29, a, x === 19 || a === 3);
    if (a === 0) for (const x of [16, 45]) win(p, x, G - 16, a, x === 16);
    const eave = G - 33;
    if (a >= 2) {
      // a crenellated parapet before the roof, and the roof set back behind it
      hipRoof(p, 10, 54, eave - 4, eave - 21, 10, a);
      layer(p, (l) => face(l, 12, eave - 3, 41, 5, a, 0.66));
      crenels(p, 12, eave - 3, 41, a);
      // turrets at the corners
      bartizan(p, 13, eave + 2, a);
      bartizan(p, 51, eave + 2, a);
    } else hipRoof(p, 9, 55, eave, eave - 19 - (a === 0 ? 2 : 0), a === 0 ? 11 : 9, a);
    // the hearth's stack (a smoke hole in the thatch)
    if (a >= 1) chimney(p, 44, a >= 2 ? G - 44 : G - 42, 4, 10, a);
    // the bell-cote at the ridge
    bellCote(p, 32, eave - (a >= 2 ? 10 : 6), a, tier * 5, t);
    // the gate: a great arch, the doors open on the dark (the Villeins run in at the bell)
    door(p, 32, G, 12, 17, a, true);
    // the gold slot (PARODY.md: the seat takes its tithe through a letterbox)
    goldSlot(p, 39, G - 6);
    // banners flanking the gate
    banner(p, 23, G - 21, 11, a, 4, 0.78);
    banner(p, 37, G - 21, 11, a, 4, 0.62);
    if (tier === 0) {
      pennant(p, 4, G - 20, 11, 5, a);
      pennant(p, 59, G - 20, 11, 5, a);
    } else {
      // and down the corner towers' faces (the gate's two alone were 2% of a keep this size)
      banner(p, 4, G - 34, 12, a, 4, 0.74);
      banner(p, 56, G - 34, 12, a, 4, 0.56);
    }
    // the Dim Age stands behind a palisade, gaps at the gate
    if (a === 0) {
      palisade(p, 0, 9, G + 1, 8, 1);
      palisade(p, 54, 63, G + 1, 8, 2);
    } else if (a >= 2) {
      barrel(p, 4, G + 1);
      crate(p, 55, G + 1);
    } else {
      woodpile(p, 2, G + 1, 8);
      barrel(p, 56, G + 1);
    }
  };
}

// ---------------------------------------------------------------------------
// the town's houses and works

/**
 * The quintain: a post with an arm on a pivot, a shield to strike at one end and a sandbag at the other to clout the
 * rider who's slow past it. The barracks' mark in silhouette: a T on a post with a weight at each end. At work the
 * arm swings.
 */
function quintain(p: Pix, x: number, by: number, h: number, arm: number, a: Age, t: number) {
  const top = by - h,
    sw = SWING[t];
  layer(p, (l) => {
    l.rect(x, top, 2, h + 1, TIMBER[3]);
    l.rect(x + 1, top, 1, h + 1, TIMBER[1]);
    // the foot braced on two struts
    l.line(x - 3, by, x, by - 4, TIMBER[2]);
    l.line(x + 4, by, x + 1, by - 4, TIMBER[1]);
  });
  layer(p, (l) => {
    // the arm, tilted a pixel as it swings
    l.line(x - arm, top + 2 + sw, x + arm + 1, top + 2 - sw, TIMBER[3]);
    l.line(x - arm, top + 3 + sw, x + arm + 1, top + 3 - sw, TIMBER[1]);
    l.rect(x - 1, top - 1, 4, 2, a >= 2 ? IRON[3] : TIMBER[4]);
  });
  // the shield on the west end: a heater, iron-rimmed, struck pale where the lances land
  const sx = x - arm,
    sy = top + 4 + sw;
  layer(p, (l) => {
    l.poly([[sx - 3, sy], [sx + 3, sy], [sx + 3, sy + 5], [sx, sy + 8], [sx - 3, sy + 5]], (i, j) => tone(a >= 2 ? IRON : TIMBER, 0.75 - (i - sx + 3) * 0.06 - (j - sy) * 0.03, i, j));
    l.rect(sx - 1, sy + 2, 2, 2, LIME[3]);
  });
  // the sandbag on the east end, on a short cord
  const bx = x + arm + 1,
    by2 = top + 3 - sw;
  layer(p, (l) => {
    l.rect(bx, by2 + 1, 1, 2, ROPE_LASH);
    ball(l, bx + 0.5, by2 + 5, 2.2, 2.8, STRAW, 0);
  });
}

/** The House's sign: a post with five notches cut in its board (PARODY.md: it feeds five). */
function feedsFive(p: Pix, x: number, by: number) {
  layer(p, (l) => {
    l.rect(x + 5, by - 3, 1, 4, TIMBER[2]);
    l.rect(x, by - 6, 11, 3, 0x7a6448);
    l.rect(x, by - 6, 11, 1, 0x8e7a58);
    for (const dx of [1, 3, 5, 7, 9]) l.set(x + dx, by - 5, 0x241a12);
  });
}

/** A House: a cottage in the Age's stuff, its yard and roof changing with the plot (`v`). Houses stand in rows. */
const house: Draw = (p, a, G, S, v) => {
  const flip = v % 2 === 1,
    gable = v % 3 !== 0;
  const q = new Pix(p.w, p.h);
  const x0 = 3,
    w = 25,
    h = a === 0 ? 12 : 14;
  apron(q, 1, G - 2, 30, 4, a, v);
  // a lean-to store against the east gable
  layer(q, (l) => face(l, x0 + w - 1, G - 8, 4, 8, a, 0.45));
  layer(q, (l) => slab(l, [[x0 + w - 2, G - 13], [x0 + w + 4, G - 10], [x0 + w + 4, G - 8], [x0 + w - 2, G - 8]], roofRamp(a), 0.42, 0.2));
  layer(q, (l) => face(l, x0, G - h, w, h + 1, a, 0.62, a === 1 ? 7 : 0));
  if (gable) gableRoof(q, x0 - 1, x0 + w, G - h, G - h - 15, 8, a);
  else hipRoof(q, x0 - 2, x0 + w + 1, G - h, G - h - 13 - (a === 0 ? 1 : 0), 7, a);
  if (a >= 1) chimney(q, x0 + w - 7, G - h - (gable ? 7 : 9), 3, gable ? 10 : 9, a);
  door(q, x0 + 7, G, 5, a === 0 ? 8 : 9, a);
  win(q, x0 + 16, G - h + (a === 1 ? 8 : 4), a, v % 4 === 1);
  banner(q, x0 + 12, G - h + 1, 11, a, 3, 0.7);
  // the yard: firewood, a barrel or sacks, a wattle fence in the Dim Age
  if (v % 3 === 0) woodpile(q, 22, G + 2, 6);
  else if (v % 3 === 1) barrel(q, 25, G + 2);
  else sacks(q, 23, G + 2, 2);
  if (a === 0) fence(q, 14, 20, G + 2);
  p.blit(q, 0, 0, flip);
  // the sign (PARODY.md: it feeds five), never mirrored
  feedsFive(p, flip ? 20 : 0, G + 2);
};

/** A war flag on a pole from (x, by) up to `top`, streaming west `w` px, its fly rippling with the frame `t`. */
function warFlag(p: Pix, x: number, by: number, top: number, w: number, a: Age, t: number) {
  layer(p, (l) => {
    l.rect(x, top, 1, by - top + 1, TIMBER[3]);
    l.set(x, top - 1, a === 3 ? GOLD[4] : IRON[3]);
  });
  layer(p, (l) => {
    for (let i = 1; i <= w; i++) {
      // the wave runs out along the fly; the swallowtail's notch in the last three columns
      const dy = Math.round(Math.sin((i + t * 2) * 0.9) * (i / w) * 1.6);
      const y0 = top + 1 + dy,
        n = i > w - 3 ? 2 : 6;
      for (let j = 0; j < 6; j++) if (n === 6 || j < 2 || j > 3) l.set(x - i, y0 + j, tone(TEAM, 0.78 - (i / w) * 0.25 - j * 0.03 + (dy < 0 ? 0.08 : 0), x - i, y0 + j));
    }
    if (a >= 2) l.set(x - 3, top + 3, GOLD[3]);
  });
}

/**
 * The Barracks: a long low hall with its war flag at the east gable, and out front at the west end the drill yard: a
 * quintain and a rack of polearms (DISTINCTNESS.md: the yard's props stand clear of the roof). At work the flag
 * streams and the quintain's arm swings.
 */
const barracks: Draw = (p, a, G, S, v, t) => {
  const h = 15;
  apron(p, 0, G - 6, 48, 8, a, 3);
  layer(p, (l) => face(l, 20, G - h - 2, 27, h, a, 0.62, a === 1 ? 7 : 0));
  hipRoof(p, 18, 47, G - h - 2, G - h - 15, 6, a);
  if (a >= 2) crenels(p, 20, G - h - 2, 6, a);
  door(p, 31, G - 2, 9, 11, a, true);
  for (const x of [23, 40]) win(p, x, G - h + (a === 1 ? 7 : 2), a, x === 23);
  banner(p, 36, G - h, 9, a);
  // the drill yard
  quintain(p, 8, G + 1, 23, 7, a, t);
  weaponRack(p, 12, G + 1, 4);
  if (a === 0) palisade(p, 0, 5, G + 2, 6, 3);
  else crate(p, 0, G + 1, 5);
  warFlag(p, 45, G - 30, G - 52, 10, a, t);
};

/** The range's red: the rings painted on its butts (dark enough that the team swap, which turns bright reds, leaves it). */
const RING_RED = [0x34100a, 0x4e160e, 0x5a1c12];

/**
 * A ringed butt standing on its trestle legs: a straw boss `r` px round, painted white and red rings to a red clout,
 * shafts in it (one more each frame of the work, `t`). The range's mark: two of these clear of the shed.
 */
function ringedButt(p: Pix, cx: number, by: number, r: number, t: number) {
  const cy = by - 7 - r;
  layer(p, (l) => {
    l.line(cx - r + 1, by, cx - 1, cy, TIMBER[2]);
    l.line(cx + r - 1, by, cx + 1, cy, TIMBER[1]);
    l.line(cx + 1, by - 1, cx + 2, cy + r, TIMBER[1]);
  });
  layer(p, (l) => {
    l.ellipse(cx, cy, r + 0.6, r + 0.6, (i, j, nx, ny) => {
      const d = Math.hypot(nx, ny);
      if (d > 0.84) return tone(STRAW, 0.62 - nx * 0.25 - ny * 0.25, i, j);
      const ring = Math.floor(d * 4);
      const lit = -nx - ny > 0.3;
      return ring % 2 === 0 ? RING_RED[lit ? 2 : 1] : LIME[lit ? 3 : 2];
    });
  });
  layer(
    p,
    (l) => {
      for (let k = 0; k <= t; k++) l.line(cx - 1 + k, cy - 1 + (k & 1), cx + 2 + k, cy - 4 + (k & 1), TIMBER[4]);
    },
    null,
  );
}

/** The Archery Range: an open-fronted shooting shed, bows racked inside, and out in the lane two ringed butts. */
const range: Draw = (p, a, G, S, v, t) => {
  // the lane is trodden earth in every Age (paved, it read as a courtyard); a flagged step before the shed from the Castle
  apron(p, 0, G - 6, 20, 8, 0, 5);
  if (a >= 2) apron(p, 19, G - 3, 29, 4, a, 6);
  // the fletcher's end under its own gable
  layer(p, (l) => face(l, 36, G - 22, 11, 22, a, 0.56, a === 1 ? 8 : 0));
  gableRoof(p, 35, 47, G - 22, G - 33, 5, a);
  win(p, 39, G - 17, a, true);
  // the shooting shed: a back wall, posts (stone piers from the Castle Age), a lean-to roof
  layer(p, (l) => face(l, 20, G - 23, 17, 22, a, 0.42));
  layer(p, (l) => {
    l.rect(21, G - 20, 15, 18, DARK);
    // bows racked on the back wall, quivers under them
    for (let x = 22; x < 35; x += 4) {
      l.line(x, G - 18, x + 1, G - 11, 0x8e7a5a);
      l.set(x + 1, G - 18, TIMBER[3]);
      l.rect(x + 2, G - 8, 1, 4, TIMBER[3]);
    }
  });
  const pier = a >= 2 ? stoneRamp(a) : TIMBER;
  layer(p, (l) => {
    for (const x of [20, 35]) for (let y = G - 22; y <= G; y++) for (let i = 0; i < 2; i++) l.set(x + i, y, pier[i ? 1 : Math.min(pier.length - 1, 3)]);
  });
  layer(p, (l) => {
    slab(l, [[19, G - 29], [37, G - 26], [37, G - 21], [19, G - 22]], roofRamp(a), 0.56, 0.25);
    const r = roofRamp(a);
    for (let x = 19; x < 37; x++) l.set(x, G - 22 + Math.round(((x - 19) / 18) * 1), a === 3 ? GOLD[2] : r[0]);
  });
  // the butts down the lane, the nearer one lower
  ringedButt(p, 15, G - 4, 4, t);
  ringedButt(p, 5, G + 1, 4, (t + 2) % 4);
  layer(
    p,
    (l) => {
      for (let x = 1; x < 19; x += 3) l.set(x, G - 7, LIME[2]);
    },
    null,
  );
  banner(p, 26, G - 22, 9, a, 4);
  pennant(p, 46, G - 33, 6, 5, a);
};

/**
 * A great anvil on its stump, horn to the west: the smith's mark, drawn big enough to hold its shape at 1×. At work
 * sparks fly off it on the blow.
 */
function anvil(p: Pix, x: number, by: number, t: number) {
  layer(p, (l) => {
    // the stump, ringed with an iron band
    l.rect(x + 5, by - 8, 6, 9, TIMBER[2]);
    l.rect(x + 5, by - 8, 2, 9, TIMBER[3]);
    l.rect(x + 5, by - 3, 6, 1, IRON[1]);
  });
  layer(p, (l) => {
    // the face, the horn tapering west, the waist and the spread foot
    l.poly([[x + 4, by - 16], [x + 14, by - 16], [x + 14, by - 13], [x + 4, by - 13], [x, by - 12]], (i, j) => (j === by - 16 ? IRON[3] : tone(IRON, 0.6 - (i - x) * 0.02, i, j)));
    l.rect(x + 7, by - 13, 4, 3, IRON[1]);
    l.rect(x + 5, by - 10, 8, 2, IRON[2]);
    l.rect(x + 5, by - 10, 8, 1, IRON[3]);
  });
  // the hammer leant on the stump
  layer(p, (l) => {
    l.line(x + 13, by, x + 15, by - 6, TIMBER[3]);
    l.rect(x + 14, by - 8, 3, 2, IRON[2]);
  });
  if (t === 2)
    layer(
      p,
      (l) => {
        for (const [dx, dy] of [[-2, -5], [1, -6], [4, -4], [-4, -3], [3, -7], [6, -5]] as const) l.set(x + 9 + dx, by - 16 + dy, dy < -5 ? 0xf0c838 : 0xfff0b0);
      },
      null,
    );
}

/**
 * The Blacksmith: the house with a stout stack over the ridge, the forge open to the yard under a lean-to, its hearth
 * glowing, and out front a great anvil. At work the hearth breathes brighter and sparks fly off the anvil.
 */
const smith: Draw = (p, a, G, S, v, t) => {
  apron(p, 0, G - 8, 48, 10, a, 7);
  // the house
  layer(p, (l) => face(l, 17, G - 18, 19, 18, a, 0.62, a === 1 ? 8 : 0));
  hipRoof(p, 15, 37, G - 18, G - 30, 5, a);
  chimney(p, 26, G - 28, 6, 15, a);
  door(p, 22, G - 1, 6, 10, a);
  // the forge: a hood over a hearth of coals, open to the yard; the coals breathe with the bellows
  const heat = [0, 1, 2, 1][t];
  layer(p, (l) => {
    face(l, 35, G - 15, 12, 14, a, 0.48);
    l.rect(37, G - 12, 8, 9, DARK);
    for (let x = 37; x < 45; x++) {
      l.set(x, G - 4, 0x5a2a10);
      l.set(x, G - 5, (x + t) % 3 ? 0xe0a030 : 0xf0c838);
      if ((x + t) % 2) l.set(x, G - 6, heat ? 0xf0c838 : 0xe0a030);
      if (heat === 2 && x % 2) l.set(x, G - 7, 0xe0a030);
    }
    l.set(40 + (t & 1), G - 7 - heat, 0xf0c838);
    l.set(41, G - 8 - heat, heat ? 0xfff0b0 : 0xe0a030);
  });
  layer(p, (l) => slab(l, [[34, G - 21], [47, G - 17], [47, G - 14], [34, G - 15]], roofRamp(a), 0.5, 0.3));
  anvil(p, 0, G + 1, t);
  // the quench tub by the forge
  barrel(p, 29, G + 1);
  banner(p, 31, G - 17, 11, a, 4);
  pennant(p, 46, G - 18, 8, 4, a);
};

/**
 * A horse standing side-on in the paddock, facing west, head up over the rails: legs apart so the shape is a horse's
 * in flat black. Its tail switches and its head dips with the frame `t`.
 */
function paddockHorse(p: Pix, x: number, by: number, coat: number[], t: number) {
  const dip = t === 2 ? 2 : t === 1 || t === 3 ? 1 : 0,
    tail = SWING[t];
  layer(p, (l) => {
    // the legs, the far pair a step darker, hocks and knees a pixel out
    for (const [lx, c] of [[x + 3, 2], [x + 6, 1], [x + 14, 2], [x + 17, 1]] as const) {
      l.rect(lx, by - 8, 2, 9, coat[c]);
      l.set(lx, by, coat[0]);
    }
    l.ellipse(x + 10.5, by - 11, 9, 4.4, (i, j, nx, ny) => tone(coat, 0.68 - nx * 0.2 - ny * 0.3, i, j));
    // the neck rising to the head, the head held out west
    l.poly([[x + 7, by - 15], [x + 3, by - 23 + dip], [x, by - 23 + dip], [x + 1, by - 17], [x + 5, by - 9]], (i, j) => tone(coat, 0.74 - (i - x) * 0.03, i, j));
    l.poly([[x + 3, by - 24 + dip], [x - 1, by - 24 + dip], [x - 5, by - 20 + dip], [x - 5, by - 17 + dip], [x - 2, by - 17 + dip], [x + 2, by - 20 + dip]], (i, j) => tone(coat, 0.66, i, j));
    // the ears pricked
    l.set(x + 2, by - 25 + dip, coat[1]);
    l.set(x + 1, by - 26 + dip, coat[1]);
    l.set(x - 1, by - 21 + dip, 0x0e0a08);
    // the mane and tail in the dark step
    l.line(x + 6, by - 15, x + 3, by - 23 + dip, coat[0]);
    l.line(x + 5, by - 14, x + 2, by - 22 + dip, coat[0]);
    l.line(x + 20, by - 13, x + 21 + tail, by - 4, coat[0]);
    l.line(x + 21, by - 13, x + 22 + tail, by - 5, coat[0]);
  });
}

/**
 * The Stables: a low range of stalls under one roof, horses looking out over the half doors, and at the east end a
 * railed paddock with a horse standing in it, head up over the rails (the stable's mark in flat black). At work the
 * horses in the stalls toss their heads and the one in the paddock dips his and switches his tail.
 */
const stables: Draw = (p, a, G, S, v, t) => {
  apron(p, 0, G - 6, 30, 8, a, 9);
  const h = 11;
  layer(p, (l) => face(l, 2, G - h - 1, 22, h, a, 0.62, a === 1 ? 4 : 0));
  hipRoof(p, 0, 25, G - h - 1, G - h - 11, 6, a);
  // a hay loft door in the roof
  layer(p, (l) => {
    slab(l, [[9, G - h - 10], [15, G - h - 10], [15, G - h - 3], [9, G - h - 3]], a >= 2 ? stoneRamp(a) : TIMBER.slice(1), 0.6, 0.2);
    l.rect(10, G - h - 8, 4, 5, DARK);
    l.rect(10, G - h - 5, 4, 1, STRAW[2]);
  });
  // the stalls: half doors, each with a horse looking out
  const coats = [
    [0x2e2016, 0x48321f, 0x624730, 0x7a5c3e],
    [0x1c1a18, 0x2c2a26, 0x45413a, 0x5c574e],
    [0x3e2e1c, 0x5c4428, 0x7c5c38, 0x9a764a],
  ];
  for (let i = 0; i < 2; i++) {
    const x = 4 + i * 11;
    layer(p, (l) => {
      l.rect(x, G - 9, 7, 8, DARK);
      l.rect(x, G - 5, 7, 4, TIMBER[2]);
      l.rect(x, G - 5, 7, 1, TIMBER[3]);
      l.line(x, G - 2, x + 6, G - 5, TIMBER[1]);
    });
    // (a head tossed on the beat: each stall on its own)
    horseHead(p, x + 2, G - 5 - ((t + i) % 4 === 1 ? 1 : 0), coats[i]);
  }
  // the paddock: a horse behind post and rail
  paddockHorse(p, 31, G - 1, coats[2], t);
  layer(p, (l) => {
    for (const x of [25, 36, 47]) l.rect(x, G - 6, 1, 7, TIMBER[3]);
    for (const y of [G - 5, G - 2]) l.rect(25, y, 23, 1, TIMBER[2]);
  });
  // a long banner between the stalls
  banner(p, 12, G - h, 9, a, 3);
  // the standard at the west gable (a pennant alone was a sliver of the side at 1×)
  standard(p, 1, G, 26, a, 5, 10);
};

/** The housed relics: a gilded reliquary per relic in the shrine before the church door, glowing pale gold. */
function reliquaries(p: Pix, x: number, by: number, n: number) {
  for (let i = 0; i < n; i++)
    layer(p, (l) => {
      const cx = x + i * 5;
      l.rect(cx, by - 4, 4, 4, GOLD[2]);
      l.rect(cx, by - 4, 4, 1, GOLD[4]);
      l.rect(cx + 1, by - 6, 2, 2, GOLD[3]);
      l.set(cx + 1, by - 3, LAMP_HI);
      l.set(cx + 2, by - 2, LAMP);
    });
}

/** The Monastery's bell-cote: a pierced gable wall standing on the nave's apex, one bell in its arch (low: the hall's belfry is the tall one). */
function bellGable(p: Pix, cx: number, by: number, a: Age, t: number) {
  const r = a === 0 ? DAUB : stoneRamp(a);
  layer(p, (l) => {
    l.poly([[cx - 4, by], [cx - 4, by - 9], [cx, by - 13], [cx + 4, by - 9], [cx + 4, by]], (x, y) => tone(r, 0.72 - (x - cx + 4) * 0.05, x, y));
    l.rect(cx - 2, by - 9, 4, 6, DARK);
    l.set(cx - 2, by - 9, r[3]);
    l.set(cx + 1, by - 9, r[3]);
    bell(l, cx, by - 8, a, t);
  });
  if (a === 3) finial(p, cx, by - 14);
  else
    layer(p, (l) => {
      l.rect(cx, by - 16, 1, 3, a === 0 ? TIMBER[3] : IRON[3]);
      l.rect(cx - 1, by - 15, 3, 1, a === 0 ? TIMBER[3] : IRON[3]);
    });
}

/**
 * The Monastery: a low church, its gable to the south under a small bell-cote, one great window lit over the door
 * (the caster's light), and the cloister walk to the east, its arcade open on the garth; before it, a stone shrine
 * holds the relics its Monks brought home (`v`, up to three shown). At work the bell swings.
 */
const monastery: Draw = (p, a, G, S, v, t) => {
  apron(p, 0, G - 6, 48, 8, a, 11);
  // the dorter behind the walk
  layer(p, (l) => face(l, 2, G - 20, 22, 8, a, 0.5));
  hipRoof(p, 0, 25, G - 20, G - 27, 4, a);
  // the cloister walk: a lean-to on columns, open between them
  const st = a === 0 ? TIMBER : stoneRamp(a);
  layer(p, (l) => {
    for (let x = 1; x <= 24; x += 4) for (let y = G - 11; y <= G; y++) l.set(x, y, st[y === G - 11 ? st.length - 1 : 2]);
    // the arch heads
    for (let x = 1; x < 24; x += 4) {
      l.set(x + 1, G - 10, st[2]);
      l.set(x + 3, G - 10, st[2]);
    }
  });
  layer(p, (l) => slab(l, [[0, G - 16], [25, G - 16], [25, G - 11], [0, G - 12]], roofRamp(a), 0.6, 0.3));
  // the church, its gable to the south
  layer(p, (l) => face(l, 26, G - 19, 19, 19, a, 0.6, a === 1 ? 9 : 0));
  gableRoof(p, 24, 46, G - 19, G - 33, 9, a);
  bellGable(p, 35, G - 31, a, t);
  door(p, 35, G, 6, 9, a);
  // the great window over the door, lit
  layer(p, (l) => {
    l.ellipse(35, G - 14, 3.2, 3.2, (x, y, nx, ny) => (Math.hypot(nx, ny) > 0.7 ? st[st.length - 1] : Math.abs(nx) < 0.2 || Math.abs(ny) < 0.2 ? LAMP_HI : LAMP));
  });
  win(p, 28, G - 12, a, false);
  // the shrine and its relics, before the walk
  layer(p, (l) => {
    slab(l, [[4, G - 3], [20, G - 3], [20, G + 1], [4, G + 1]], stoneRamp(a), 0.66, 0.3);
    l.rect(4, G - 3, 17, 1, stoneRamp(a)[5] ?? stoneRamp(a)[4]);
  });
  reliquaries(p, 5, G - 3, Math.min(3, v));
  banner(p, 39, G - 19, 12, a, 4);
  banner(p, 8, G - 19, 8, a, 4, 0.62);
};

/**
 * The Siege Workshop: a great barn, and beside it a Trebuchet half-built on its trestle, the throwing arm raised past
 * the roof with its sling hanging, the counterweight box on the short end and the big winding wheel between the legs.
 * At work the wheel turns and the arm nods on its axle.
 */
const workshop: Draw = (p, a, G, S, v, t) => {
  apron(p, 0, G - 8, 48, 10, a, 13);
  layer(p, (l) => face(l, 3, G - 24, 24, 23, a, 0.6, a === 1 ? 10 : 0));
  gableRoof(p, 1, 28, G - 24, G - 40, 8, a);
  // the great doors open on the dark, a wheel being made inside
  layer(p, (l) => {
    for (let y = G - 17; y <= G - 1; y++) for (let x = 9; x < 21; x++) l.set(x, y, DARK);
    l.ellipse(15, G - 7, 4, 4, (x, y, nx, ny) => (nx * nx + ny * ny > 0.45 ? TIMBER[2] : Math.abs(nx) < 0.2 ? TIMBER[1] : null));
    l.rect(7, G - 17, 2, 17, TIMBER[2]);
    l.rect(21, G - 17, 2, 17, TIMBER[1]);
    l.rect(9, G - 18, 12, 1, a >= 2 ? stoneRamp(a)[4] : TIMBER[3]);
  });
  // the trestle: two A-frames seen end on, a sole beam and a brace
  const ax = 38,
    ay = G - 25;
  layer(p, (l) => {
    l.rect(28, G - 1, 20, 2, TIMBER[2]);
    l.line(30, G - 1, ax - 1, ay, TIMBER[3]);
    l.line(31, G - 1, ax, ay, TIMBER[2]);
    l.line(46, G - 1, ax + 1, ay, TIMBER[1]);
    l.line(33, G - 12, 43, G - 12, TIMBER[2]);
  });
  // the winding wheel between the legs
  wheel(p, ax, G - 7, 6, 6, t);
  // the arm on its axle: the long end up over the barn, the box on the short end (it nods a pixel at work)
  const nod = [0, 1, 2, 1][t];
  const tx = 15,
    ty = G - 58 + nod * 2,
    kx = 45,
    ky = G - 16 - nod;
  layer(p, (l) => {
    l.line(tx, ty, kx, ky, TIMBER[3]);
    l.line(tx + 1, ty, kx, ky - 1, TIMBER[4]);
    l.line(tx, ty + 1, kx - 1, ky, TIMBER[1]);
    // iron bands where it is lashed
    for (const f of [0.25, 0.5]) l.rect(Math.round(tx + (kx - tx) * f), Math.round(ty + (ky - ty) * f), 2, 2, IRON[2]);
    l.rect(ax - 1, ay - 1, 3, 3, IRON[3]);
  });
  layer(p, (l) => {
    slab(l, [[kx - 4, ky - 1], [kx + 2, ky - 1], [kx + 2, ky + 6], [kx - 4, ky + 6]], TIMBER.slice(1), 0.6, 0.3);
    l.rect(kx - 4, ky + 2, 7, 1, IRON[2]);
  });
  // the sling hanging from the tip
  layer(
    p,
    (l) => {
      l.line(tx, ty + 1, tx - 1, ty + 8, ROPE_LASH);
      l.rect(tx - 2, ty + 8, 3, 2, TIMBER[2]);
    },
    null,
  );
  woodpile(p, 0, G + 1, 7);
  banner(p, 4, G - 18, 12, a, 3);
  banner(p, 23, G - 18, 12, a, 3, 0.6);
};

/** The chapel's sun: a gilded disc on the spire's staff, its rays out round it. */
function sunDisc(p: Pix, cx: number, cy: number) {
  layer(p, (l) => {
    l.ellipse(cx, cy, 3.4, 3.4, (x, y, nx, ny) => tone(GOLD, 0.82 - nx * 0.25 - ny * 0.3, x, y));
    for (let k = 0; k < 8; k++) {
      const q = (k * Math.PI) / 4;
      l.set(Math.round(cx + Math.cos(q) * 5), Math.round(cy + Math.sin(q) * 5), GOLD[k < 4 ? 2 : 3]);
    }
  });
}

/**
 * The Chapel: a parish church smaller than the Monastery, one tall spire at its west end with a gilded sun disc on
 * its staff (no bell: the bells are the hall's and the Monastery's), a porch, graves and a yew.
 */
const chapel: Draw = (p, a, G, S, v, t) => {
  apron(p, 0, G - 4, 48, 6, a, 15);
  layer(p, (l) => face(l, 15, G - 15, 25, 15, a, 0.6, a === 1 ? 6 : 0));
  hipRoof(p, 13, 41, G - 15, G - 28, 4, a);
  // the steeple: a slim tower, a lancet high in it, under a tall needle
  layer(p, (l) => {
    face(l, 5, G - 34, 9, 34, a, 0.66, a === 1 ? 16 : 0);
    l.rect(8, G - 30, 3, 7, PANE);
    l.set(9, G - 31, PANE);
  });
  spire(p, 4, 14, G - 34, 18, a);
  layer(p, (l) => l.rect(9, G - 58, 1, 6, a === 0 ? TIMBER[3] : IRON[3]));
  sunDisc(p, 9, G - 59);
  // the porch
  layer(p, (l) => face(l, 22, G - 9, 10, 9, a, 0.7));
  gableRoof(p, 21, 32, G - 9, G - 16, 4, a, false);
  door(p, 27, G, 5, 7, a);
  for (const x of [17, 36]) win(p, x, G - 11, a, x === 17);
  // graves to the east, and a yew
  layer(p, (l) => {
    for (const [x, y] of [[40, G - 2], [44, G - 5], [41, G - 7]] as const) {
      l.rect(x, y - 4, 3, 4, RUBBLE[3]);
      l.set(x + 1, y - 5, RUBBLE[4]);
      l.set(x, y - 4, RUBBLE[5]);
    }
  });
  layer(p, (l) => {
    l.ellipse(45, G - 16, 3.5, 6, (x, y, nx, ny) => tone([0x141c14, 0x1e2a1c, 0x2a3826, 0x384830], 0.62 - nx * 0.3 - ny * 0.3, x, y));
    l.rect(45, G - 10, 1, 3, TIMBER[1]);
  });
  banner(p, 33, G - 13, 6, a, 3);
  // and down the steeple
  banner(p, 7, G - 21, 12, a, 4);
};

/**
 * The Mining Camp: the vein's crag, worked harder each Age. A windlass, a lean-to and a spoil heap in the Dim Age;
 * a timber headframe, a framed shed and an ore cart on its rails in the Feudal; a stone engine house with its stack
 * and an ore bin in the Castle; a pale engine house, a gilded wheel and a stamp battery in the Imperious.
 */
const miningCamp: Draw = (p, a, G, S, v, t) => {
  const F = p.h - S;
  const vein = v === 2 ? 'spent' : v === 1 ? 'thin' : 'rich';
  const base = new Pix(S, S + 18);
  goldMine(base, 18, S, true, vein, a >= 2);
  p.blit(base, 0, F - 18);
  headgear(p, a, G, t);
  // the east side: what the ore comes out to
  if (a === 0) spoil(p, 33, G + 1, vein !== 'spent');
  else if (a === 1) oreCart(p, 30, G + 1, a, vein !== 'spent');
  else if (a === 2) oreBin(p, 33, G + 1, vein !== 'spent');
  else stamps(p, 31, G + 1, vein !== 'spent');
  // the west side: where the miners keep
  if (a <= 1) {
    const h = a === 0 ? 11 : 16;
    layer(p, (l) => face(l, 1, G - h, 13, h, a, 0.6, a === 1 ? 7 : 0));
    if (a === 0)
      layer(p, (l) => {
        slab(l, [[0, G - 18], [15, G - 15], [15, G - 11], [0, G - 13]], THATCH, 0.62, 0.25);
        l.rect(14, G - 15, 1, 15, TIMBER[2]);
      });
    else gableRoof(p, 0, 14, G - h, G - h - 9, 3, a);
    door(p, 6, G - 2, 4, 7, a);
    sacks(p, 12, G + 1, vein === 'spent' ? 1 : 3);
  } else engineHouse(p, a, G);
  pennant(p, a >= 2 ? 15 : 2, G - (a >= 2 ? 16 : 20), 9, 4, a);
  // the seat's claim on the vein: a standard planted on the crag's east shoulder, flown high over its peak
  standard(p, 41, G - 6, 52, a, 5, 14);
};

/**
 * The winding gear over the shaft on the crag's west shoulder, standing clear above it: a gin pole and a windlass,
 * then a headframe in the Age's stuff, its wheel gilded at the last. The wheel turns while the vein is worked (`t`).
 */
function headgear(p: Pix, a: Age, G: number, t: number) {
  const cx = 13,
    foot = G - 40;
  if (a === 0) {
    // a gin pole guyed off the crag, its pulley high over the shaft, the rope down to a windlass at its foot
    layer(p, (l) => {
      l.rect(cx, foot - 26, 2, 30, TIMBER[3]);
      l.line(cx + 1, foot - 24, cx + 9, foot + 2, TIMBER[1]);
      l.line(cx, foot - 24, cx - 7, foot + 4, TIMBER[1]);
      l.rect(cx - 5, foot - 2, 12, 2, TIMBER[3]);
      l.rect(cx - 5, foot - 1, 12, 1, TIMBER[1]);
    });
    wheelGear(p, cx + 1, foot - 27, 3.2, t, TIMBER);
    layer(p, (l) => l.line(cx + 4, foot - 27, cx + 4, foot - 3, ROPE_LASH), null);
    return;
  }
  const wr = a === 1 ? TIMBER : stoneRamp(a);
  layer(p, (l) => {
    l.line(cx - 6, foot + 4, cx - 1, foot - 22, wr[3]);
    l.line(cx + 8, foot + 4, cx + 3, foot - 22, wr[2]);
    if (a >= 2) {
      // stone legs are piers: two wide
      l.line(cx - 5, foot + 4, cx, foot - 22, wr[4]);
      l.line(cx + 7, foot + 4, cx + 2, foot - 22, wr[1]);
    }
    l.rect(cx - 4, foot - 9, 11, 1, wr[2]);
    l.rect(cx - 3, foot - 23, 9, 2, wr[3]);
  });
  wheelGear(p, cx + 1, foot - 27, a === 3 ? 5.6 : 4.6, t, a === 3 ? GOLD : a === 2 ? IRON : TIMBER);
}

/** A winding wheel: a rim lit on its upper left and four spokes, turned an eighth of a turn each frame of the work. */
function wheelGear(p: Pix, cx: number, cy: number, r: number, t: number, rim: number[]) {
  layer(p, (l) => {
    l.ellipse(cx, cy, r, r, (x, y, nx, ny) => (nx * nx + ny * ny > 0.52 ? (-nx - ny > 0.4 ? rim[3] : rim[2]) : null));
    for (let k = 0; k < 4; k++) {
      const q = (t * Math.PI) / 8 + (k * Math.PI) / 2;
      l.line(cx, cy, cx + Math.cos(q) * (r - 1), cy + Math.sin(q) * (r - 1), TIMBER[2]);
    }
    l.set(Math.round(cx), Math.round(cy), rim === GOLD ? GOLD[4] : IRON[3]);
  });
}

/** The Dim Age's spoil: a heap of broken rock, a wicker basket of ore on it. */
function spoil(p: Pix, x: number, by: number, ore: boolean) {
  layer(p, (l) => {
    l.ellipse(x + 7, by - 2, 7.5, 5, (i, j, nx, ny) => (ny > 0.4 ? null : tone(RUBBLE, 0.62 - nx * 0.25 - ny * 0.3 + (hash2(i, j, 5) - 0.5) * 0.3, i, j)));
  });
  layer(p, (l) => {
    l.ellipse(x + 10, by - 6, 2.8, 2.4, (i, j, nx, ny) => (ny < -0.5 ? null : tone(STRAW, 0.6 - nx * 0.3, i, j)));
    if (ore) for (const i of [8, 10, 12]) l.set(x + i, by - 8 + (i === 10 ? -1 : 0), GOLD[i === 10 ? 4 : 3]);
  });
}

/** Two rails out of the adit and a timber cart on them, heaped with ore. */
function oreCart(p: Pix, x: number, by: number, a: Age, ore: boolean) {
  layer(
    p,
    (l) => {
      for (let i = x; i < 48; i += 3) l.rect(i, by - 2, 2, 2, TIMBER[1]);
      l.rect(x - 2, by - 2, 50 - x, 1, IRON[3]);
    },
    null,
  );
  layer(p, (l) => {
    slab(l, [[x + 6, by - 9], [x + 16, by - 9], [x + 15, by - 3], [x + 7, by - 3]], TIMBER.slice(2), 0.7, 0.3);
    l.rect(x + 6, by - 9, 11, 1, TIMBER[4]);
    for (const i of [x + 8, x + 14]) l.rect(i, by - 9, 1, 6, a >= 2 ? IRON[3] : IRON[2]);
    if (ore)
      l.ellipse(x + 11, by - 10, 4.5, 2.2, (i, j, nx, ny) => (ny > 0.3 ? null : tone(GOLD, 0.7 - nx * 0.3 - ny * 0.3 + (hash2(i, j, 9) - 0.5) * 0.4, i, j)));
  });
  layer(p, (l) => {
    for (const cx of [x + 8, x + 14]) {
      l.ellipse(cx, by - 2, 1.6, 1.6, () => IRON[1]);
      l.set(cx, by - 2, IRON[3]);
    }
  });
}

/** The Castle Age's ore bin: a stone pier carrying a timber hopper, a chute down to a waiting cart. */
function oreBin(p: Pix, x: number, by: number, ore: boolean) {
  oreCart(p, x - 4, by, 2, ore);
  layer(p, (l) => {
    // the pier legs, the cart standing between them
    for (const i of [x, x + 11]) ashlar(l, i, by - 22, 3, 22, DRESSED, 0.6);
    // the hopper, wide at the mouth
    l.poly([[x - 1, by - 32], [x + 15, by - 32], [x + 12, by - 22], [x + 2, by - 22]], (i, j) => tone(TIMBER, 0.56 - ((i - x) / 16) * 0.2 + (j % 3 === 0 ? -0.12 : 0), i, j));
    l.rect(x - 1, by - 32, 17, 1, TIMBER[4]);
    for (const i of [x + 3, x + 10]) l.rect(i, by - 31, 1, 9, IRON[2]);
    if (ore) for (let i = x + 1; i < x + 14; i++) l.set(i, by - 33, (i * 5) % 3 ? GOLD[3] : GOLD[2]);
    // the chute
    l.line(x + 6, by - 22, x + 7, by - 14, IRON[2]);
    l.line(x + 7, by - 22, x + 8, by - 14, TIMBER[3]);
  });
}

/** The Imperious stamp battery: a frame of pale piers and timber, iron stamps on a cam shaft, a gilded wheel turning them. */
function stamps(p: Pix, x: number, by: number, ore: boolean) {
  layer(p, (l) => {
    ashlar(l, x, by - 9, 15, 9, PALE, 0.62, true);
    for (const i of [x, x + 13]) l.rect(i, by - 30, 2, 21, TIMBER[i === x ? 4 : 3]);
    l.rect(x, by - 30, 15, 2, TIMBER[4]);
    l.rect(x, by - 21, 15, 1, TIMBER[3]);
    // three stamps, caught at different heights
    [0, 3, 1].forEach((up, n) => {
      const sx = x + 4 + n * 3;
      l.rect(sx, by - 28, 1, 17 - up, IRON[3]);
      l.rect(sx - 1, by - 12 - up, 3, 3, IRON[1]);
    });
    l.rect(x + 1, by - 20, 13, 1, IRON[2]);
  });
  // a slate penthouse over the frame
  layer(p, (l) => {
    slab(l, [[x - 2, by - 31], [x + 17, by - 34], [x + 17, by - 31], [x - 2, by - 28]], SLATE, 0.6, 0.3);
    l.line(x - 2, by - 31, x + 17, by - 34, GOLD[2]);
  });
  layer(p, (l) => {
    l.ellipse(x + 12, by - 14, 4, 4, (i, j, nx, ny) => {
      const d = Math.hypot(nx, ny);
      return d > 0.7 ? (-nx - ny > 0.4 ? GOLD[4] : GOLD[3]) : i === x + 12 || j === by - 14 ? TIMBER[3] : null;
    });
    l.set(x + 12, by - 14, GOLD[4]);
  });
  if (ore)
    layer(p, (l) => {
      l.ellipse(x + 5, by - 1, 4, 2, (i, j, nx, ny) => (ny > 0.3 ? null : tone(GOLD, 0.72 - nx * 0.3 + (hash2(i, j, 3) - 0.5) * 0.4, i, j)));
    });
}

/** The Castle and Imperious engine house: a tall stone house over the shaft's pump, its stack higher than the crag. */
function engineHouse(p: Pix, a: Age, G: number) {
  chimney(p, 1, G - 2, 4, 46, a);
  if (a === 3) layer(p, (l) => l.rect(0, G - 40, 6, 1, GOLD[3]), null);
  layer(p, (l) => face(l, 3, G - 28, 13, 28, a, 0.64));
  gableRoof(p, 2, 16, G - 28, G - 37, 4, a);
  win(p, 8, G - 24, a, true);
  win(p, 8, G - 15, a);
  door(p, 9, G - 2, 4, 6, a);
  if (a === 2) crate(p, 12, G + 1, 4);
  else sacks(p, 11, G + 1, 3);
}

/** The Ley Well: a stone well-head over the ley water, under a hood of the Age (thatch, shingle, slate, a gilded dome). */
const leyWell: Draw = (p, a, G) => {
  apron(p, 0, G - 6, 32, 8, a, 17);
  const r = a === 0 ? RUBBLE : stoneRamp(a);
  // the posts or columns behind the well
  const post = a >= 2 ? r : TIMBER;
  layer(p, (l) => {
    for (const x of [7, 23]) for (let y = G - 26; y <= G - 6; y++) for (let i = 0; i < 2; i++) l.set(x + i, y, post[i ? 1 : Math.min(post.length - 1, 3)]);
  });
  // the well-head: a drum of stone, the water glowing inside
  layer(p, (l) => {
    l.ellipse(16, G - 9, 10, 4, (x, y, nx, ny) => tone(r, 0.72 - nx * 0.25 - ny * 0.2, x, y));
    for (let y = G - 9; y <= G - 1; y++) for (let x = 6; x <= 26; x++) l.set(x, y, tone(r, 0.62 - (x - 6) * 0.02 - (y - (G - 9)) * 0.02, x, y));
    for (let y = G - 7; y < G; y += 3) for (let x = 7; x < 26; x += 4) l.set(x + ((y / 3) & 1) * 2, y, r[1]);
    l.ellipse(16, G - 10, 7.5, 2.4, AETHER);
    l.ellipse(16, G - 10, 4, 1.2, 0xd8f0f8);
  });
  // the windlass and its rope
  layer(p, (l) => {
    l.rect(8, G - 22, 17, 2, TIMBER[3]);
    l.rect(8, G - 21, 17, 1, TIMBER[1]);
    l.line(16, G - 20, 16, G - 12, IRON[3]);
    l.rect(15, G - 14, 3, 2, TIMBER[2]);
  });
  // the hood
  if (a === 3) {
    layer(p, (l) => {
      l.rect(5, G - 28, 23, 2, PALE[4]);
      l.rect(5, G - 27, 23, 1, GOLD[2]);
      ball(l, 16, G - 29, 10, 7, [GOLD[0], GOLD[1], GOLD[2], GOLD[3]], -0.05, (x, y) => y > G - 28);
    });
    finial(p, 16, G - 37);
  } else gableRoof(p, 4, 28, G - 26, G - 36, 4, a, false);
  standard(p, 26, G - 2, 24, a, 4, 10, 0.62);
};

/** The Watch Tower: the Empire's detector, a lookout under a hood with a lantern hung out over the edge. */
function lookout(p: Pix, cx: number, top: number, a: Age) {
  // the lantern on its bracket: what the tower watches by
  layer(p, (l) => {
    l.rect(cx + 7, top + 2, 4, 1, IRON[2]);
    l.rect(cx + 10, top + 3, 1, 2, IRON[2]);
    l.rect(cx + 9, top + 5, 3, 4, IRON[1]);
    l.set(cx + 10, top + 6, LAMP_HI);
    l.set(cx + 10, top + 7, LAMP);
  });
}

const watchTower: Draw = (p, a, G) => {
  apron(p, 0, G - 4, 32, 6, a, 19);
  const top = tower(p, 9, G, 14, a === 0 ? 38 : 40, a, { crown: false });
  // the gallery: a boarded walk round the top (stone and crenellated from the Castle Age)
  if (a >= 2) crenels(p, 8, top + 1, 16, a);
  else
    layer(p, (l) => {
      l.rect(7, top - 1, 18, 4, TIMBER[2]);
      for (let x = 7; x < 25; x += 2) l.rect(x, top - 1, 1, 4, TIMBER[1]);
      l.rect(7, top - 1, 18, 1, TIMBER[4]);
    });
  // the hood over the watch, on four posts
  layer(p, (l) => {
    for (const x of [9, 22]) l.rect(x, top - 9, 1, 8, a >= 2 ? stoneRamp(a)[3] : TIMBER[2]);
    l.rect(10, top - 8, 12, 6, DARK);
    // the watchman's lamp inside
    l.set(16, top - 5, LAMP);
  });
  spire(p, 8, 23, top - 10, a === 0 ? 7 : 10, a);
  lookout(p, 16, top - 8, a);
  banner(p, 13, top + 8, 12, a, 4);
  if (a >= 1) door(p, 16, G, 5, 8, a);
  else barrel(p, 4, G + 1);
};

/** The Guard Tower: a taller, heavier tower, crenellated, with corner turrets and a lantern. */
const guardTower: Draw = (p, a, G) => {
  apron(p, 0, G - 4, 32, 6, a, 21);
  const top = tower(p, 7, G, 18, 44, a, { crown: false });
  // a corbelled crown wider than the shaft
  layer(p, (l) => {
    const r = a === 0 ? TIMBER : stoneRamp(a);
    l.rect(5, top - 4, 22, 5, r[Math.min(r.length - 1, 3)]);
    for (let x = 5; x < 27; x += 2) l.set(x, top, r[1]);
  });
  crenels(p, 5, top - 4, 22, Math.max(2, a) as Age);
  if (a >= 2) {
    bartizan(p, 6, top - 4, a, 6);
    bartizan(p, 25, top - 4, a, 6);
  }
  // a slate cone behind the merlons
  spire(p, 11, 20, top - 8, a === 0 ? 6 : 11, a, true);
  lookout(p, 14, top - 6, a);
  banner(p, 14, top + 6, 8, a, 4);
  door(p, 16, G, 6, 9, a);
};

/** The Bombard Tower: squat and round, a bombard's muzzle through a gun port, powder kegs at its foot. */
const bombardTower: Draw = (p, a, G) => {
  apron(p, 0, G - 4, 32, 6, a, 23);
  const top = roundTower(p, 16, G, 11, 30, a, 0);
  // the gun port and the bombard's muzzle
  layer(p, (l) => {
    l.ellipse(16, top + 10, 4, 3, DARK);
    l.ellipse(16, top + 10, 3, 2, IRON[2]);
    l.ellipse(16, top + 10, 1.6, 1, 0x050404);
    l.set(14, top + 9, IRON[3]);
  });
  // a slate hood over the gun deck
  spire(p, 8, 24, top - 3, a === 0 ? 5 : 8, a, true);
  barrel(p, 1, G + 1);
  barrel(p, 26, G + 1);
  layer(p, (l) => {
    // round shot stacked
    for (const [x, y] of [[6, G], [8, G], [7, G - 2]] as const) {
      l.set(x, y, IRON[2]);
      l.set(x, y - 1, IRON[3]);
    }
  });
  banner(p, 14, top + 15, 6, a, 4);
  door(p, 16, G, 5, 8, a);
};

/**
 * The Castle: a great square keep standing over the east half of a crenellated curtain wall, a tall drum tower at the
 * west corner, the gatehouse's two drums between them, arrow slits everywhere. Lopsided on purpose: the Town
 * Sentry's upgrades are a hall between matched towers, and the Castle must not be another.
 */
const fortress: Draw = (p, a, G) => {
  a = Math.max(2, a) as Age;
  // the keep, behind the wall on the east side, a turret on its corner and the standard over it
  const kt = tower(p, 33, G - 14, 28, 58, a, { crown: true });
  for (const x of [38, 47, 56]) slit(p, x, kt + 9, 5);
  for (const x of [42, 52]) slit(p, x, kt + 24, 5);
  bartizan(p, 58, kt + 3, a, 11);
  layer(p, (l) => l.rect(44, kt - 16, 1, 13, TIMBER[3]));
  banner(p, 45, kt - 16, 11, a, 5, 0.75);
  // the west drum tower, taller than the wall by half again
  roundTower(p, 8, G - 4, 7, 46, a, a === 3 ? 12 : 0);
  // the curtain wall
  layer(p, (l) => face(l, 8, G - 20, 54, 20, a, 0.6));
  crenels(p, 8, G - 20, 54, a);
  for (const x of [34, 46, 56]) slit(p, x, G - 14, 5);
  // the gatehouse: two drums and the gate between them
  for (const cx of [15, 29]) roundTower(p, cx, G, 5, 28, a, a === 3 ? 9 : 0);
  layer(p, (l) => face(l, 19, G - 24, 7, 24, a, 0.66));
  crenels(p, 19, G - 24, 7, a);
  door(p, 22, G, 6, 12, a);
  layer(
    p,
    (l) => {
      // the portcullis, half raised
      for (let x = 20; x < 25; x += 2) l.rect(x, G - 11, 1, 5, IRON[2]);
      l.rect(20, G - 8, 5, 1, IRON[2]);
    },
    null,
  );
  banner(p, 3, G - 34, 11, a, 4, 0.7);
  banner(p, 39, G - 18, 11, a, 4);
  banner(p, 52, G - 18, 11, a, 4, 0.6);
};

// ---------------------------------------------------------------------------
// the Wonder: a cathedral climbing out of its scaffold, in its side's Age (it is rebuilt in the new stuff on an Age-up, as every Empire building is)

/**
 * The finished Wonder in the side's Age, the west front always facing south and always the tallest thing it builds:
 * - Dim: a great timber minster, daub under a deep thatch, one tall belfry of posts over the crossing under a thatch
 *   cone, a carved wheel for a window;
 * - Feudal: a rubble abbey under shingle, two squat west towers with pyramid caps and a low lantern over the crossing;
 * - Castle: a dressed-stone cathedral under slate, flying buttresses, twin spired towers, a rose window and a needle
 *   spire over the crossing;
 * - Imperious: pale stone, the spires gilt-tipped, a gilded dome over the crossing.
 */
function cathedral(p: Pix, G: number, a: Age) {
  const stone = stoneRamp(a);
  // over the crossing, behind: the dome, a needle spire, a lantern, or the minster's belfry
  if (a === 3) {
    layer(p, (l) => {
      ashlar(l, 22, G - 70, 20, 14, PALE, 0.62, true);
      ball(l, 32, G - 70, 10, 10, [GOLD[0], GOLD[1], GOLD[2], GOLD[3], GOLD[4]], -0.05, (x, y) => y > G - 70);
      for (let x = 23; x < 42; x += 3) for (let y = G - 79; y < G - 70; y++) if (l.has(x, y) && y > G - 78) l.set(x, y, GOLD[1]);
    });
    layer(p, (l) => {
      l.rect(30, G - 86, 5, 6, PALE[4]);
      l.set(32, G - 84, LAMP);
    });
    finial(p, 32, G - 87);
  } else if (a === 2) {
    layer(p, (l) => ashlar(l, 26, G - 72, 12, 18, DRESSED, 0.62));
    for (const x of [28, 34]) slit(p, x, G - 68, 6);
    spire(p, 26, 37, G - 73, 22, a);
  } else if (a === 1) {
    layer(p, (l) => rubble(l, 25, G - 66, 14, 12, 0.64));
    for (const x of [28, 35]) win(p, x, G - 63, a);
    spire(p, 25, 38, G - 67, 10, a);
  } else {
    const t = tower(p, 25, G - 20, 14, 54, a, { crown: false });
    spire(p, 25, 38, t - 1, 17, a);
    // the bell hung in the open frame under the cone
    layer(p, (l) => {
      l.rect(30, t + 5, 4, 4, IRON[2]);
      l.rect(30, t + 5, 4, 1, IRON[3]);
      l.set(31, t + 9, IRON[1]);
    });
  }
  // the nave and aisles
  layer(p, (l) => face(l, 6, G - 38, 52, 38, a, 0.6));
  hipRoof(p, 4, 59, G - 38, G - 56, 12, a);
  // flying buttresses down the sides once there is stone to fly them; the minster's corner posts before that
  if (a >= 2) for (const x of [8, 53]) buttress(p, x, G, 30, a);
  else if (a === 0)
    layer(p, (l) => {
      for (const x of [5, 57]) {
        l.rect(x, G - 40, 2, 40, TIMBER[2]);
        l.rect(x, G - 40, 1, 40, TIMBER[3]);
      }
    });
  // the twin towers of the west front: squat and capped in the Feudal Age, tall and spired after; the minster has none
  if (a >= 1)
    for (const x of [8, 44]) {
      const h = a === 1 ? 58 : 66;
      const t = tower(p, x, G, 12, h, a, { crown: false });
      spire(p, x, x + 11, t - 1, a === 1 ? 12 : 18, a);
      layer(p, (l) => {
        l.rect(x + 4, t + 6, 4, a === 1 ? 6 : 9, PANE);
        l.set(x + 5, t + 8, LAMP);
      });
    }
  // the west window: a carved wheel in timber, a small round in rubble, the great rose in stone
  const R = a === 0 ? 5 : a === 1 ? 6 : 8;
  layer(p, (l) => {
    l.ellipse(32, G - 28, R, R, (x, y, nx, ny) => {
      const r = Math.hypot(nx, ny);
      if (a === 0) return r > 0.74 ? TIMBER[3] : Math.abs(nx) < 0.2 || Math.abs(ny) < 0.2 ? TIMBER[2] : r < 0.3 ? LAMP : DARK;
      if (r > 0.82) return stone[stone.length - 1];
      const spokes = Math.abs(nx) < 0.12 || Math.abs(ny) < 0.12 || (a >= 2 && (Math.abs(nx - ny) < 0.12 || Math.abs(nx + ny) < 0.12));
      if (spokes) return stone[stone.length - 2];
      return r < 0.3 ? LAMP : PANE;
    });
  });
  door(p, 32, G, 10, a === 0 ? 13 : 15, a);
  for (const x of [22, 41]) win(p, x, G - 20, a, true);
  banner(p, 21, G - 36, 12, a, 4);
  banner(p, 39, G - 36, 12, a, 4, 0.6);
  // the steps: trodden earth and a timber sill, then stone, pale at the last
  layer(p, (l) => {
    if (a === 0) {
      l.rect(24, G + 1, 17, 2, TIMBER[2]);
      l.rect(24, G + 1, 17, 1, TIMBER[3]);
      return;
    }
    l.rect(24, G + 1, 17, 2, stone[3]);
    l.rect(24, G + 1, 17, 1, stone[stone.length - 1]);
  });
}

/** Scaffold poles and boards over the lower part of a rising building: x0..x1, from `by` up to `top`. */
function scaffold(p: Pix, x0: number, x1: number, by: number, top: number) {
  // (unringed: inked, poles every few pixels closed into a cage over the walls)
  layer(
    p,
    (l) => {
      for (let x = x0; x <= x1; x += 13) {
        l.rect(x, top, 1, by - top + 1, TIMBER[4]);
        l.rect(x + 1, top, 1, by - top + 1, TIMBER[1]);
      }
      for (let y = top + 3; y <= by - 4; y += 14) {
        l.rect(x0 - 1, y, x1 - x0 + 3, 1, TIMBER[4]);
        l.rect(x0 - 1, y + 1, x1 - x0 + 3, 1, TIMBER[1]);
      }
      // a ladder up the west end
      for (let y = top + 4; y <= by; y++) {
        l.set(x0 + 4, y, TIMBER[3]);
        l.set(x0 + 7, y, TIMBER[2]);
        if (y % 3 === 0) l.rect(x0 + 5, y, 2, 1, TIMBER[2]);
      }
    },
    null,
  );
}

/** A treadwheel crane: the great wheel, the jib, the rope and a block on it. */
function crane(p: Pix, x: number, by: number, h: number) {
  layer(p, (l) => {
    l.rect(x, by - h, 2, h, TIMBER[3]);
    l.line(x + 1, by - h, x + 14, by - h - 6, TIMBER[3]);
    l.line(x + 14, by - h - 5, x + 14, by - h + 12, IRON[2]);
    l.rect(x + 12, by - h + 12, 5, 4, PALE[3]);
    l.rect(x + 12, by - h + 12, 5, 1, PALE[5]);
  });
  layer(p, (l) => {
    l.ellipse(x + 1, by - 8, 7, 7, (i, j, nx, ny) => {
      const r = Math.hypot(nx, ny);
      if (r > 0.78) return TIMBER[(i + j) % 2 ? 2 : 3];
      return Math.abs(nx) < 0.15 || Math.abs(ny) < 0.15 ? TIMBER[1] : null;
    });
  });
}

const wonderSite: Draw = (p, a, G) => {
  // foundations: the plan cut into the ground, the first course laid along the front, blocks waiting; the minster's
  // first course is sill beams, the rest are the Age's stone
  const c = a === 0 ? TIMBER : stoneRamp(a);
  apron(p, 6, G - 44, 52, 4, 1, 25);
  apron(p, 6, G - 44, 3, 44, 1, 26);
  apron(p, 55, G - 44, 3, 44, 1, 27);
  apron(p, 6, G - 4, 52, 5, 1, 28);
  layer(p, (l) => {
    for (let x = 6; x < 58; x++) {
      l.set(x, G - 2, c[3]);
      l.set(x, G - 1, c[2]);
      if (x < 40) l.set(x, G - 3, c[4]);
    }
    for (let y = G - 44; y < G; y++) {
      l.set(6, y, c[3]);
      l.set(57, y, c[2]);
    }
    for (let x = 6; x < 58; x++) l.set(x, G - 44, c[3]);
  });
  stones(p, 14, G - 10, a);
  stones(p, 40, G - 20, a);
  stones(p, 26, G - 30, a);
  crane(p, 46, G - 6, 34);
};

const wonderFrame: Draw = (p, a, G) => {
  // the cathedral's lower half risen, the rest still sky; scaffold over all of it
  const full = new Pix(p.w, p.h);
  cathedral(full, G, a);
  const cut = G - 40;
  for (let y = cut; y < p.h; y++) for (let x = 0; x < p.w; x++) if (full.px[y * p.w + x]) p.px[y * p.w + x] = full.px[y * p.w + x];
  // the ragged top course
  for (let x = 0; x < p.w; x++) if (p.has(x, cut) && hash2(x, 3, 1) < 0.45) p.clear(x, cut);
  scaffold(p, 4, 60, G - 2, cut - 6);
  crane(p, 50, G - 4, 52);
};

// ---------------------------------------------------------------------------
// walls: a lashed palisade in the Dim Age; rubble under a timber hoarding in the Feudal; dressed stone with
// crenels and cross-loops in the Castle; pale stone, gilt-capped, the piers hung with banners in the Imperious

const WALL_TOP = 2;

/** One wall tile for its links (N=1 E=2 S=4 W=8): the runs to its neighbours and a post or pier where they meet. */
const wall: Draw = (p, a, G, S, links) => {
  const n = links & 1,
    e = links & 2,
    s = links & 4,
    w = links & 8;
  const runH = (x0: number, x1: number) => (a === 0 ? stakesH(p, x0, x1) : stoneH(p, x0, x1, a));
  const runV = (y0: number, y1: number) => (a === 0 ? stakesV(p, y0, y1) : stoneV(p, y0, y1, a));
  if (n && s && !e && !w) return runV(0, 16 + WALL_TOP);
  if (n) runV(0, 9);
  // (a run through is one stroke: drawn as two halves, each half's ink cut a seam down the middle of the tile)
  if (w && e) runH(0, 16);
  else if (w) runH(0, 8);
  else if (e) runH(8, 16);
  const run = !!(e && w && !n && !s);
  if (a === 0) post(p);
  // (mid-run the Feudal hoarding runs on unbroken: a roofed turret on every tile read as a row of little roofs)
  else if (!(a === 1 && run)) pier(p, a, !n && !e && !s && !w, run);
  if (s) runV(9, 16 + WALL_TOP);
};

/** A row of stakes east–west, sharpened, lashed with withies at two heights. */
function stakesH(p: Pix, x0: number, x1: number) {
  layer(p, (l) => {
    for (let x = x0; x < x1; x++) {
      const hh = 11 - ((x * 5) % 3);
      for (let y = 17 - hh; y <= 16; y++) l.set(x, y, x % 2 ? TIMBER[1] : tone(TIMBER, 0.72 - (y - (17 - hh)) * 0.03, x, y));
      l.set(x, 16 - hh, x % 2 ? TIMBER[2] : TIMBER[4]);
    }
    for (let x = x0; x < x1; x++) {
      l.set(x, 9, x % 2 ? STRAW[0] : STRAW[2]);
      l.set(x, 13, x % 2 ? STRAW[0] : STRAW[1]);
    }
  });
}

/** A line of stakes north–south, seen from above: their sharpened heads one after another. */
function stakesV(p: Pix, y0: number, y1: number) {
  layer(p, (l) => {
    for (let y = y0; y < y1; y++) for (let x = 6; x < 10; x++) l.set(x, y, (y + (x < 8 ? 0 : 1)) % 2 ? TIMBER[3] : TIMBER[1]);
    for (let y = y0; y < y1; y += 2) l.set(6, y, TIMBER[4]);
    for (let y = y0 + 3; y < y1; y += 6) l.rect(6, y, 4, 1, STRAW[1]);
  });
}

/** Where the palisade turns: a stouter log, its point lit, a lashed rail across. */
function post(p: Pix) {
  layer(p, (l) => {
    for (let y = 2; y <= 16; y++) for (let x = 5; x < 11; x++) l.set(x, y, tone(TIMBER, 0.84 - (x - 5) * 0.12, x, y));
    l.rect(6, 1, 4, 1, TIMBER[3]);
    l.set(7, 0, TIMBER[4]);
    l.set(8, 0, TIMBER[3]);
    for (const y of [9, 13]) l.rect(5, y, 6, 1, STRAW[1]);
    l.set(5, 9, STRAW[3]);
  });
}

/** A stone run east–west: its face and coping; the Feudal's hoarding, the Castle's merlons and loops, the Imperious gilt. */
function stoneH(p: Pix, x0: number, x1: number, a: Age) {
  const r = stoneRamp(a);
  const m = (x: number) => ((x % 8) + 8) % 8;
  layer(p, (l) => {
    if (a === 1) rubble(l, x0, 8, x1 - x0, 9, 0.6);
    else ashlar(l, x0, 8, x1 - x0, 9, r, 0.6, a === 3);
    for (let x = x0; x < x1; x++) {
      if (a === 1) {
        // the hoarding: one boarded gallery along the wall head under one shingled pentice, its eave a line of shadow,
        // an upright every 8 px and a shot-hole between them
        l.set(x, 1, SHINGLE[4]);
        l.set(x, 2, SHINGLE[x % 2 ? 3 : 2]);
        l.set(x, 3, SHINGLE[(x >> 1) % 2 ? 2 : 1]);
        l.set(x, 4, TIMBER[0]);
        for (let y = 5; y < 8; y++) l.set(x, y, m(x) === 0 ? TIMBER[1] : tone(TIMBER, 0.66 - (y - 5) * 0.08, x, y));
        if (m(x) === 4) l.rect(x, 6, 1, 1, DARK);
        continue;
      }
      l.set(x, 6, r[3]);
      l.set(x, 7, r[2]);
      if (m(x) >= 6 || m(x) <= 1) {
        l.set(x, 3, a === 3 ? GOLD[m(x) === 6 ? 4 : 3] : r[5] ?? r[4]);
        l.set(x, 4, r[4]);
        l.set(x, 5, r[3]);
      }
      // a cross-loop under each merlon
      if (m(x) === 0) l.rect(x, 10, 1, 4, DARK);
      if (m(x) === 0 && a === 2) l.rect(x - 1, 11, 3, 1, DARK);
    }
  });
}

/** A stone run north–south, from above: the wall walk between its parapets (in the Feudal, under the hoarding's roof). */
function stoneV(p: Pix, y0: number, y1: number, a: Age) {
  const r = stoneRamp(a);
  layer(p, (l) => {
    for (let y = y0; y < y1; y++) {
      const v = (((y - WALL_TOP) % 8) + 8) % 8;
      if (a === 1) {
        for (let x = 4; x < 12; x++) l.set(x, y, x < 8 ? SHINGLE[(y + x) % 3 ? 3 : 2] : SHINGLE[(y + x) % 3 ? 1 : 2]);
        l.set(7, y, SHINGLE[4]);
        continue;
      }
      l.set(4, y, v < 4 ? (a === 3 ? GOLD[3] : r[5] ?? r[4]) : r[3]);
      l.set(5, y, v < 4 ? r[4] : r[2]);
      for (let x = 6; x < 10; x++) l.set(x, y, y % 4 === 3 || x === ((y >> 2) & 1 ? 6 : 9) ? r[1] : r[2]);
      l.set(10, y, r[3]);
      l.set(11, y, r[1]);
    }
  });
}

/** Where the stone turns: a pier, roofed in shingle in the Feudal, crenellated after, a banner on it in the Imperious (`run`: mid-run, none). */
function pier(p: Pix, a: Age, lone: boolean, run: boolean) {
  const r = stoneRamp(a);
  layer(p, (l) => {
    if (a === 1) rubble(l, 3, 6, 10, 11, 0.66);
    else ashlar(l, 3, 6, 10, 11, r, 0.66, a === 3);
    for (let y = 6; y <= 16; y++) l.set(12, y, r[1]);
    if (a === 1) {
      // a little pyramid roof of shingle over the turret
      l.poly([[2, 6], [8, 0], [14, 6]], (x, y) => tone(SHINGLE, x < 8 ? 0.7 : 0.38, x, y));
      l.set(8, 0, TIMBER[4]);
      if (lone) l.rect(7, 9, 1, 4, DARK);
      return;
    }
    l.rect(2, 3, 12, 3, r[4]);
    l.rect(2, 3, 12, 1, r[5] ?? r[4]);
    // machicolations: the dark gaps under the corbelled parapet
    for (let x = 3; x < 13; x += 2) l.set(x, 6, DARK);
    l.rect(3, 0, 3, 3, a === 3 ? GOLD[3] : r[4]);
    l.rect(10, 0, 3, 3, a === 3 ? GOLD[2] : r[3]);
    if (a === 2) {
      l.rect(7, 9, 1, 5, DARK);
      l.rect(6, 11, 3, 1, DARK);
    }
  });
  // (banners on the corners and ends: one on every pier of a run read as a striped band)
  if (a === 3 && !run) banner(p, 6, 7, 8, a, 4);
}

// ---------------------------------------------------------------------------
// registry

const SPECS: Partial<Record<BuildingKey, Spec>> = {
  hall: { size: 4, top: 30, draw: townSentry(0), emitters: [{ x: 46, y: 8, kind: 'smoke' }], work: { n: 3 } },
  keep: { size: 4, top: 30, draw: townSentry(1), emitters: [{ x: 46, y: 8, kind: 'smoke' }], work: { n: 3 } },
  castle: { size: 4, top: 30, draw: townSentry(2), emitters: [{ x: 46, y: 8, kind: 'smoke' }], work: { n: 3 } },
  farm: { size: 2, top: 14, draw: house },
  barracks: { size: 3, top: 22, draw: barracks, work: { n: 3 } },
  mill: { size: 3, top: 14, draw: range, work: { n: 3 } },
  smith: { size: 3, top: 22, draw: smith, emitters: [{ x: 29, y: 2, kind: 'smoke' }], work: { n: 3 } },
  stables: { size: 3, top: 12, draw: stables, work: { n: 3 } },
  arcane: { size: 3, top: 28, draw: monastery, work: { n: 3 } },
  workshop: { size: 3, top: 22, draw: workshop, emitters: [{ x: 8, y: 4, kind: 'smoke' }], work: { n: 3 } },
  chapel: { size: 3, top: 24, draw: chapel, work: { n: 3 } },
  // (the winding wheel turns whenever the vein's worked)
  mineworks: { size: 3, top: 30, draw: miningCamp, work: { n: 3, always: true } },
  leywell: { size: 2, top: 22, draw: leyWell, emitters: [{ x: 16, y: 16, kind: 'magic' }] },
  tower: { size: 2, top: 32, draw: watchTower },
  guardtower: { size: 2, top: 32, draw: guardTower },
  cannontower: { size: 2, top: 22, draw: bombardTower },
  fortress: { size: 4, top: 30, draw: fortress },
  wonder: { size: 4, top: 40, draw: (p, a, G) => cathedral(p, G, a), stages: { site: wonderSite, frame: wonderFrame } },
  wall: { size: 1, top: WALL_TOP, draw: wall },
};

const cache = new Map<string, Hero>();
const ageOf = (age: number) => Math.max(0, Math.min(3, age | 0)) as Age;

/** The Empire's art for a building in an Age (0 Dim … 3 Imperious); `v` is a House's plot, a wall's links or a Monastery's relics. */
export function empireHero(k: BuildingKey, age: number, v = 0): Hero | null {
  const s = SPECS[k];
  if (!s) return null;
  const a = ageOf(age);
  const key = `${k}${a}:${v}`;
  let h = cache.get(key);
  if (!h) {
    h = { top: s.top, emitters: s.emitters, draw: () => paint(s, a, v) };
    cache.set(key, h);
  }
  return h;
}

function paint(s: Spec, a: Age, v: number, stage: Stage = 'built', t = 0) {
  const S = s.size * 16;
  const p = new Pix(S, S + s.top);
  (s.stages?.[stage] ?? s.draw)(p, a, S + s.top - 3, S, v, t);
  return p;
}

/** A building's art at a stage, before the team swap: its own site and frame where it has them, else the shared ones. */
export function empireArt(k: BuildingKey, stage: Stage, age: number, v = 0): Pix | null {
  const s = SPECS[k];
  if (!s) return null;
  const a = ageOf(age);
  if (s.stages?.[stage]) return paint(s, a, v, stage);
  // a working building's motion: its built art at a moment of the work (`work1`..)
  if (stage.startsWith('work')) return paint(s, a, v, 'built', s.work ? Number(stage.slice(4)) : 0);
  // a wall piece going up is the piece, darker
  if (k === 'wall') return stage === 'built' ? paint(s, a, v) : tint(paint(s, a, v), 0.75);
  if (stage === 'site') return siteSprite('crown', s.size, s.top);
  if (stage === 'frame') return framed(paint(s, a, v), s.size, s.top, 'crown');
  // a Mining Camp's vein running thin and worked out
  if (stage === 'thin' || stage === 'spent') return paint(s, a, stage === 'thin' ? 1 : 2);
  return paint(s, a, v);
}

export const empireEmitters = (k: BuildingKey): Emit => SPECS[k]?.emitters ?? [];
export const EMPIRE_TOP = (k: BuildingKey) => SPECS[k]?.top;
export const empireWork = (k: BuildingKey) => SPECS[k]?.work ?? null;
