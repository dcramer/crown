/**
 * The Night Elms' HUD busts (src/pixel/busts.ts): each unit's head and shoulders at 32×32, painted natively in the
 * ramps and gear of its drawn figure (foot.ts, riders.ts, folk.ts, beasts.ts; where a word and a figure differ, the
 * figure wins). Elves are slim, hooded, their faces in the hood's shadow with moonlit eyes; the people's crescent on
 * the brow where the figure wears it; the side's colour where the figure carries it (a hood band, a cloak, a collar,
 * the cloth at a wrist), never across a chest. The Druid of the Clause's hood is the Bear of the Clause's head, drawn
 * by one hand, so the druid and what he becomes read as kin. Each mass on its own inked layer, lit from the upper left.
 */
import type { UnitKey } from '../../core/defs';
import { Pix } from '../Pix';
import { layer } from '../frames/kit';
import { ASH, LEATHER, LIMB, MOON, MOON_BAND, MOON_HEART, MOSS, SKIN, SPRIG, TEAM, UNIT_INK, crescent } from './kit';
import { BEARSKIN, BONE, COWL, FELT, GLOAM as SLEEVE, OWL as OWLMANTLE, PALEWOOD, SILVER } from './foot';
import { GLOAM as MOSSHOOD, SILVER as MOONSILVER } from './riders';
import { BEAK, BOULDER, DISC, FUR, HIDE, OWL, PLUME, SNOUT } from './beasts';
import { HOOD as WARDHOOD, LEAF } from './folk';

type Ramp = readonly number[];
type Paint = (l: Pix) => void;

const S = SKIN;
const T = TEAM;
const HOLLOW = 0x16121a;

/** A ramp's step for a light 0..1, banded: Scale2x/3x round the steps, a dither reads as grit. */
const at = (r: Ramp, v: number) => r[Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1))))];

/** A lit ellipsoid, banded. */
function orb(l: Pix, cx: number, cy: number, rx: number, ry: number, r: Ramp, bias = 0, cut?: (x: number, y: number) => boolean) {
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => (cut?.(x, y) ? null : at(r, 0.72 + bias - nx * 0.4 - ny * 0.3)));
}

/** A rod `w` wide, its left column lit. */
function rod(l: Pix, x0: number, y0: number, x1: number, y1: number, r: Ramp, w = 2) {
  for (let i = 0; i < w; i++) l.line(x0 + i, y0, x1 + i, y1, at(r, w < 2 ? 0.6 : 0.9 - (i / (w - 1)) * 0.65));
}

/** A slim hand round a haft. */
function hand(l: Pix, x: number, y: number) {
  l.rect(x, y, 3, 3, S[1]);
  l.rect(x, y, 2, 1, S[2]);
  l.set(x, y, S[3]);
  l.set(x + 2, y + 2, S[0]);
}

// ---------------------------------------------------------------------------
// The elf: a narrow face in a hood's mouth, slim shoulders

/** The face's oval, narrow to a pointed chin: its normal across (−1 lit … 1), or null outside. */
const oval = (x: number, y: number) => {
  const nx = (x + 0.5 - 16) / 4.4,
    ny = (y + 0.5 - 15.8) / 5.6;
  const k = ny > 0.1 ? 1 - (ny - 0.1) * 0.75 : 1;
  return (nx / k) ** 2 + ny * ny <= 1 ? nx : null;
};

/** The face: rows down to `shade` in the hood's shadow, moonlit eyes under it, a long nose, a thin mouth. */
function face(l: Pix, shade = 13) {
  for (let y = 10; y < 22; y++)
    for (let x = 11; x < 21; x++) {
      const nx = oval(x, y);
      if (nx === null) continue;
      let v = 0.75 - nx * 0.5 - Math.max(0, (y - 16) / 6) * 0.2;
      if (y <= shade) v -= 0.5;
      l.set(x, y, at(S, v));
    }
  // a dark brow over the eyes, the eyes moonlit, slanting up at their outer corners
  for (const x of [12, 13, 14, 17, 18, 19]) l.set(x, 14, HOLLOW);
  l.set(13, 15, MOON[4]);
  l.set(14, 15, MOON[3]);
  l.set(17, 15, MOON[3]);
  l.set(18, 15, MOON[2]);
  l.set(12, 14, MOON[2]);
  l.set(19, 14, MOON[1]);
  l.set(15, 16, S[3]);
  l.set(15, 17, S[2]);
  l.set(16, 17, S[0]);
  l.set(13, 17, S[3]);
  l.set(18, 17, S[0]);
  l.set(15, 19, 0x4a3438);
  l.set(16, 19, 0x3a2a2e);
}

const hw = (y: number) => [5.2, 7.6, 9.2, 10.4, 11.2][y - 21] ?? 11.8;
/** Slim shoulders and a body in one stuff (no team on the chest: DISTINCTNESS rule 3). */
function body(l: Pix, r: Ramp, wide = 1) {
  for (let y = 21; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) > hw(y) * wide) continue;
      let v = 0.6 - (dx / (hw(y) * wide)) * 0.34 - (y - 21) * 0.02;
      if (y === 21 || Math.abs(dx) > hw(y - 1) * wide) v += 0.2;
      if (Math.abs(Math.abs(dx) - 5.5) < 0.6 && y > 24) v -= 0.3;
      l.set(x, y, at(r, v));
    }
  for (let y = 19; y < 22; y++) for (let x = 14; x < 18; x++) l.set(x, y, S[0]);
}

/** A hood round the face and down onto the shoulders, `peak` rows higher at the crown. */
function hood(l: Pix, r: Ramp, o: { rx?: number; top?: number; open?: number } = {}) {
  const rx = o.rx ?? 7.4,
    top = o.top ?? 5,
    open = o.open ?? 10;
  for (let y = top; y < 25; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16;
      const w = y < 14 ? rx * Math.sqrt(Math.max(0, 1 - ((14 - y) / (14 - top + 0.5)) ** 2)) : y < 20 ? rx : rx + (y - 20) * 1.1;
      if (Math.abs(dx) > w || (y > open && oval(x, y) !== null)) continue;
      const fold = Math.abs(Math.abs(dx) - 5.6) < 0.6 && y > 12 && y < 21;
      l.set(x, y, at(r, 0.92 - (dx / rx) * 0.42 - (y - top) * 0.012 - (fold ? 0.3 : 0)));
    }
}

/**
 * The side's colour lining the hood's mouth, the one place every hooded Elm carries it on its bust (DISTINCTNESS 3: a
 * hood band, ragged and lopsided, never across the chest): leaf-cut down the near cheek, only to the eyes on the far.
 */
function lining(l: Pix) {
  for (let y = 11; y < 23; y++)
    for (let x = 6; x < 26; x++) {
      if (!l.has(x, y) || oval(x, y) !== null) continue;
      const near = x < 16;
      if (!near && y > 16) continue;
      const touch = oval(x + 1, y) !== null || oval(x - 1, y) !== null || oval(x, y - 1) !== null || (near && (oval(x + 2, y) !== null || oval(x + 3, y) !== null || oval(x + 1, y - 2) !== null));
      if (!touch || (near && y > 13 && oval(x + 3, y) !== null && oval(x + 2, y) === null && (y & 1))) continue;
      l.set(x, y, T[near ? (y < 18 ? 4 : 3) : 2]);
    }
}

// ---------------------------------------------------------------------------
// The bear's head: the Clause's hood and the Bear's own

/**
 * A bear's head at (cx, cy): round, its ears up, the muzzle low and pale ash with a dark nose, a cap of leaves over the
 * brow (the druid's, kept in bear shape). `mask` leaves the face under the muzzle open (the hood worn).
 */
function bearHead(l: Pix, cx: number, cy: number, fur: Ramp, mask: boolean) {
  for (const sd of [-1, 1]) {
    orb(l, cx + sd * 6, cy - 5.5, 2.4, 2.4, fur, sd < 0 ? 0.1 : -0.1);
    l.set(Math.round(cx + sd * 6 - 0.5), Math.round(cy - 5), fur[0]);
  }
  orb(l, cx, cy, 8, 7, fur, 0.05, mask ? (x, y) => y > cy + 2 && oval(x, y) !== null : undefined);
  // the fur's stripes
  for (let y = Math.round(cy - 6); y < cy + 6; y += 3)
    for (let x = Math.round(cx - 8); x < cx + 8; x++) if (l.has(x, y) && (x + y) % 4 === 0) l.set(x, y, fur[1]);
  // the leaf cap over the brow, its tufts standing up
  for (let x = Math.round(cx - 6); x <= cx + 5; x++) {
    const dx = x + 0.5 - cx;
    const y = Math.round(cy - 4.5 + (dx * dx) / 22);
    l.set(x, y, SPRIG[x < cx ? 3 : 2]);
    l.set(x, y + 1, SPRIG[x < cx ? 2 : 1]);
    if ((x & 1) === 0) l.set(x, y - 1, SPRIG[x < cx ? 4 : 3]);
  }
  // the muzzle, pale ash, the nose dark at its tip
  const my = mask ? cy + 0.5 : cy + 2.5;
  orb(l, cx, my, 3.6, 2.6, mask ? ASH : SNOUT, 0.15);
  l.rect(Math.round(cx - 1.5), Math.round(my - 1.6), 3, 2, 0x161212);
  l.set(Math.round(cx - 1.5), Math.round(my - 1.6), 0x4a4040);
  if (!mask) {
    // its own eyes, small and moonlit
    for (const sd of [-1, 1]) l.set(Math.round(cx + sd * 3.6 - 0.5), Math.round(cy - 1), MOON[4]);
    l.line(Math.round(cx - 1.5), Math.round(my + 1.5), Math.round(cx + 1.5), Math.round(my + 1.5), 0x161212);
  }
}

/** Three hooked bone talons fanned off a gauntlet, the side's cloth at the wrist. */
function claw(l: Pix, x: number, y: number) {
  for (const [dx, k] of [[-3, 0], [0, 1], [3, 2]] as const) {
    l.line(x + dx, y, x + dx, y - 6, BONE[3 - (k === 2 ? 1 : 0)]);
    l.set(x + dx + 1, y - 7, BONE[4]);
    l.set(x + dx + 2, y - 7, BONE[3]);
    l.set(x + dx + 2, y - 6, BONE[2]);
  }
  orb(l, x + 0.5, y + 2, 4, 2.6, BEARSKIN, 0.1);
  l.rect(x - 3, y + 4, 7, 2, T[3]);
  l.rect(x - 3, y + 5, 7, 1, T[2]);
}

// ---------------------------------------------------------------------------
// The roster

type Bust = Paint[];

const clause: Bust = [
  // the bearskin falling from the head over his shoulders, its hem ragged
  (l) => {
    body(l, LIMB, 0.95);
    for (let y = 13; y < 30; y++)
      for (let x = 0; x < 32; x++) {
        const dx = x + 0.5 - 16;
        const hem = 25 + ((x * 7 + 3) % 5 > 2 ? 2 : 0) + (x % 3 === 0 ? 1 : 0);
        if (y > hem || Math.abs(dx) > (y < 19 ? 8.6 : 8.6 + (y - 19) * 1.15) || oval(x, y) !== null) continue;
        l.set(x, y, at(BEARSKIN, 0.62 - dx * 0.03 - (y - 19) * 0.02 - ((x + y * 2) % 5 === 0 ? 0.25 : 0)));
      }
    lining(l);
  },
  (l) => face(l, 13),
  // the bear's head for a hood, its muzzle out over his brow, the crescent on its crown between the ears
  (l) => {
    bearHead(l, 16, 8, BEARSKIN, true);
    lining(l);
    l.rect(13, 1, 7, 3, MOON_BAND);
    crescent(l, 14, 0, 5, false);
  },
  // his raised claw over his shoulder, talons up, under the top of the hood
  (l) => claw(l, 26, 20),
];

const bear: Bust = [
  // the great shoulders, the team collar with the crescent clasped at his shoulder
  (l) => {
    for (let y = 18; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const dx = x + 0.5 - 16;
        if (Math.abs(dx) > 10 + (y - 18) * 0.6) continue;
        l.set(x, y, at(FUR, 0.6 - dx * 0.03 - (y - 18) * 0.02 - (y % 3 === 0 ? 0.2 : 0)));
      }
  },
  (l) => {
    for (let x = 6; x < 26; x++) {
      const y = 24 + Math.round(Math.abs(x + 0.5 - 16) * 0.2);
      l.set(x, y, T[(x & 1) + 2]);
      l.set(x, y + 1, T[1]);
    }
    crescent(l, 19, 22, 4, false);
  },
  (l) => bearHead(l, 16, 13, FUR, false),
];

const sentinel: Bust = [
  // the quiver's fletchings out over her right shoulder
  (l) => {
    for (const [x, y] of [[22, 8], [25, 9], [28, 11]]) {
      l.line(x - 4, y + 8, x, y + 2, PALEWOOD[2]);
      l.rect(x - 1, y, 2, 3, x === 25 ? MOON[2] : FELT[3]);
    }
  },
  (l) => body(l, SLEEVE, 0.85),
  // the felt capelet, a silver clasp at the throat
  (l) => {
    for (let y = 20; y < 26; y++)
      for (let x = 0; x < 32; x++) {
        const dx = x + 0.5 - 16;
        if (Math.abs(dx) > 9.5 + (y - 20) * 0.5 || (y === 25 && (x & 1))) continue;
        l.set(x, y, at(FELT, 0.78 - dx * 0.035 - (y - 20) * 0.06));
      }
    l.set(15, 21, SILVER[4]);
    l.set(16, 21, SILVER[2]);
  },
  // the leaf hood, its tip cut high: one point rising off the crown and leaning back, a vein down it
  (l) => {
    l.poly([[11, 8], [19, 0], [23, 0], [21, 8]], (x, y) => at(FELT, 0.92 - (x - 11) * 0.05));
    l.line(21, 1, 17, 6, FELT[1]);
    hood(l, FELT, { rx: 7, top: 6 });
    lining(l);
  },
  // her face masked across the eyes in dark leaf-paint, the eyes moonlit in it
  (l) => {
    face(l, 12);
    for (let y = 14; y < 17; y++)
      for (let x = 11; x < 21; x++) if (oval(x, y) !== null && !(y === 15 && [13, 14, 17, 18].includes(x)) && !(y === 16 && (x === 15 || x === 16))) l.set(x, y, y === 16 ? 0x2c3a2e : 0x1e2a22);
    crescent(l, 14, 10, 4, false);
  },
  // her bow held out at arm's length: a deep D, silver toward its tips, the string thin
  (l) => {
    for (let y = 1; y < 31; y++) {
      const t = (y - 16) / 15,
        x = Math.round(5 - (1 - t * t) * 4 + (Math.abs(t) > 0.82 ? (Math.abs(t) - 0.82) * 8 : 0));
      const r = Math.abs(t) > 0.45 ? SILVER : PALEWOOD;
      l.set(x, y, r[3]);
      l.set(x + 1, y, r[1]);
    }
    hand(l, 0, 15);
  },
];
/** Her bowstring, uninked so the ground shows through. */
const sentinelString: Paint = (l) => l.line(6, 2, 6, 30, MOON[1]);

const talion: Bust = [
  // the mantle of owl feathers over her shoulders, barred, ragged at the hem
  (l) => {
    for (let y = 19; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const dx = x + 0.5 - 16;
        if (Math.abs(dx) > 8 + (y - 19) * 1.1) continue;
        if (y > 28 && (x + (y & 1)) % 3 === 0) continue;
        l.set(x, y, at(OWLMANTLE, 0.82 - dx * 0.035 - (y - 19) * 0.015 - (y % 3 === 1 ? 0.22 : 0)));
      }
  },
  // the feathered cowl leaning forward, two owl's tufts standing off its crown
  (l) => {
    for (const sd of [-1, 1]) l.poly([[16 + sd * 2, 7], [16 + sd * 8, 0], [16 + sd * 7, 4], [16 + sd * 6, 8]], (x) => at(COWL, sd < 0 ? 0.85 - (16 - x) * 0.02 : 0.45));
    hood(l, COWL, { rx: 7.2, top: 5 });
    lining(l);
  },
  (l) => {
    face(l, 14);
    // the owl's pale rings painted round her eyes
    for (const [x, y] of [[12, 16], [13, 16], [14, 16], [17, 16], [18, 16], [19, 16], [12, 15], [19, 15]] as const) l.set(x, y, S[3]);
    crescent(l, 14, 10, 4, false);
    // the cowl's beak, a dark point over the face
    l.set(16, 9, COWL[1]);
    l.set(16, 10, COWL[0]);
  },
  // her staff, its crook over her cowl, a moonlight hung in the hook
  (l) => {
    rod(l, 25, 6, 25, 31, PALEWOOD, 2);
    for (const [x, y] of [[25, 5], [25, 4], [26, 3], [27, 2], [28, 2], [29, 3], [30, 4], [30, 5], [29, 6]]) l.set(x, y, PALEWOOD[x < 28 ? 4 : 3]);
    l.set(24, 9, SPRIG[3]);
    l.set(23, 10, SPRIG[2]);
    hand(l, 24, 23);
  },
];
/** The light in the crook: a plus of moonlight, lavender at its heart, uninked. */
const crookLight: Paint = (l) => {
  for (const [dx, dy] of [[0, -2], [-1, -1], [0, -1], [1, -1], [-2, 0], [-1, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]] as const)
    l.set(28 + dx, 6 + dy, Math.abs(dx) + Math.abs(dy) > 1 ? MOON[3] : MOON[4]);
  l.set(28, 6, MOON_HEART);
};

const hauntress: Bust = [
  // the team cloak spread from her shoulders, torn in leaf points at its edge
  (l) => {
    for (const sd of [-1, 1])
      l.poly([[16 + sd * 4, 19], [16 + sd * 12, 22], [16 + sd * 15, 32], [16 + sd * 6, 32]], (x, y) => ((x + y) % 4 === 0 && Math.abs(x - 16) > 13 ? null : T[sd < 0 ? (y < 25 ? 4 : 3) : y < 25 ? 2 : 1]));
  },
  (l) => body(l, LEATHER, 0.75),
  // the side's colour as a leaf-cut mail hood under her helm, round her throat (the hooded Elms' lining)
  (l) => {
    for (let y = 16; y < 23; y++)
      for (let x = 7; x < 25; x++) {
        const dx = x + 0.5 - 16;
        if (Math.abs(dx) > 5.5 + (y - 16) * 0.6 || oval(x, y) !== null || (y === 22 && (x * 3) % 4 === 0)) continue;
        l.set(x, y, T[dx < 0 ? 4 : y < 19 ? 3 : 2]);
      }
  },
  (l) => face(l, 12),
  // the moon helm: a silver bowl, cheek guards down past her jaw leaving her eyes, a horns-up crescent for a crest
  (l) => {
    for (let y = 0; y < 20; y++)
      for (let x = 6; x < 26; x++) {
        const dx = x + 0.5 - 16,
          dy = y + 0.5 - 12;
        const bowl = y < 12 && y > 3 && (dx * dx) / 54 + (dy * dy) / 72 <= 1;
        const cheek = y >= 12 && y < 19 - (Math.abs(dx) > 6 ? 2 : 0) && Math.abs(dx) <= 6.8 && Math.abs(dx) >= 4.2;
        const d = Math.hypot(dx, y + 0.5 + 1),
          crest = y < 6 && d > 5.6 && d < 8.2 && Math.abs(dx) > 1.5;
        if (!bowl && !cheek && !crest) continue;
        const v = crest ? 0.95 - dx * 0.03 : 0.6 - dx * 0.05 - (y - 4) * 0.02;
        l.set(x, y, at(MOONSILVER, v));
      }
    for (let x = 10; x < 23; x++) l.set(x, 11, MOONSILVER[0]);
  },
  // the three-crescent moon glaive across her, her fist on its haft, its blade out at the frame's corner
  (l) => {
    rod(l, 4, 31, 24, 9, LEATHER, 2);
    const cx = 26,
      cy = 6,
      r = 6.5;
    for (let y = 0; y < 15; y++)
      for (let x = 17; x < 32; x++) {
        const dx = x + 0.5 - cx,
          dy = y + 0.5 - cy,
          d = Math.hypot(dx, dy);
        if (d > r + 0.3 || d < 1) continue;
        const a = (Math.atan2(dy, dx) + Math.PI * 4) % ((Math.PI * 2) / 3);
        const reach = 0.35 + (a / ((Math.PI * 2) / 3)) * 0.75;
        if (d / r > reach) continue;
        l.set(x, y, d / r > reach - 0.3 ? MOONSILVER[4] : at(MOONSILVER, 0.6 - dx * 0.04 - dy * 0.04));
      }
    l.rect(cx - 1, cy - 1, 2, 2, LEATHER[3]);
    hand(l, 9, 24);
  },
];

const priestess: Bust = [
  // the team cloak from her shoulders
  (l) => {
    for (const sd of [-1, 1]) l.poly([[16 + sd * 4, 20], [16 + sd * 12, 23], [16 + sd * 14, 32], [16 + sd * 5, 32]], (x, y) => T[sd < 0 ? (y < 26 ? 4 : 3) : y < 26 ? 2 : 1]);
  },
  (l) => body(l, LEATHER, 0.75),
  // the deep moss hood
  (l) => {
    hood(l, MOSSHOOD.map((c, i) => MOSSHOOD[Math.max(0, i - 2)]), { rx: 7, top: 6 });
    lining(l);
  },
  // her face lit by her own moon
  (l) => face(l, 11),
  // the moon crown on her hood: a horns-up crescent of silver with the full moon set in it
  (l) => {
    for (let y = 0; y < 10; y++)
      for (let x = 7; x < 25; x++) {
        const dx = x + 0.5 - 16,
          d = Math.hypot(dx, y + 0.5 - 1);
        if (d > 5.4 && d < 7.8 && y > 0) l.set(x, y, at(MOONSILVER, 0.95 - dx * 0.04 - y * 0.03));
      }
    l.ellipse(16, 3, 2.8, 2.8, (x, y) => (x + y < 18 ? MOON[4] : MOON[3]));
    l.set(16, 4, MOON[2]);
  },
  // her bow held up, drawn, its silver limbs and the string to her cheek
  (l) => {
    for (let y = 3; y < 30; y++) {
      const t = (y - 16.5) / 13.5,
        x = Math.round(5 - (1 - t * t) * 3.6);
      l.set(x, y, MOONSILVER[Math.abs(t) > 0.8 ? 4 : 2]);
      l.set(x + 1, y, MOONSILVER[1]);
    }
    hand(l, 0, 15);
  },
];
const priestessString: Paint = (l) => {
  l.line(5, 3, 9, 17, MOONSILVER[4]);
  l.line(9, 17, 5, 29, MOONSILVER[4]);
};

const warden: Bust = [
  // the cloak behind her, framing her, and the leaf mantle over her shoulders, separate leaves lit at their tips
  (l) => body(l, WARDHOOD, 1),
  (l) => {
    for (let y = 20; y < 29; y++)
      for (let x = 0; x < 32; x++) {
        const dx = x + 0.5 - 16;
        if (Math.abs(dx) > 9 + (y - 20) * 0.5 || (y === 28 && (x & 1))) continue;
        l.set(x, y, at(LEAF, 0.7 - dx * 0.035 - (y - 20) * 0.04 - ((x + 2 * y) % 5 === 0 ? 0.3 : 0)));
      }
    for (let x = 7; x < 25; x += 3) l.set(x, 22 + (x % 2), LEAF[4]);
  },
  // the antlers first, a great rack branching up and out
  (l) => {
    for (const sd of [-1, 1]) {
      const bx = 16 + sd * 3 - (sd > 0 ? 1 : 0);
      for (let k = 0; k < 7; k++) {
        l.set(bx + sd * k, 6 - k, BONE[k > 4 ? 4 : 3]);
        l.set(bx + sd * k, 7 - k, BONE[1]);
      }
      for (const [dx, dy] of [[2, -1], [2, -2], [4, -3], [4, -4], [5, -7], [6, -2], [7, -3]] as const) l.set(bx + sd * dx, 6 + dy - 2, BONE[3]);
    }
  },
  // her long ears swept straight back out of the hood, level
  (l) => {
    for (const sd of [-1, 1]) {
      l.line(16 + sd * 7, 14, 16 + sd * 13, 13, S[sd < 0 ? 2 : 1]);
      l.set(16 + sd * 13, 13, S[3]);
    }
  },
  (l) => {
    hood(l, WARDHOOD, { rx: 7, top: 5 });
    lining(l);
  },
  // her face lost in the cowl's shadow but for her eyes, two lamps of moonlight
  (l) => {
    face(l, 22);
    for (const x of [13, 14, 17, 18]) l.set(x, 15, x === 14 || x === 17 ? MOON_HEART : MOON[4]);
  },
  // her crook, taller than she is, the lantern of moonlight hung from its hook
  (l) => {
    l.line(26, 4, 26, 31, PALEWOOD[2]);
    l.line(27, 4, 27, 31, PALEWOOD[1]);
    for (const [x, y] of [[26, 3], [26, 2], [27, 1], [28, 0], [29, 0], [30, 1], [30, 2]]) l.set(x, y, PALEWOOD[4]);
    l.line(30, 3, 30, 4, PALEWOOD[2]);
    hand(l, 25, 22);
  },
];
const lantern: Paint = (l) => {
  l.rect(29, 5, 2, 4, MOON[3]);
  l.set(29, 5, MOON[4]);
};

const gaunt: Bust = [
  // the boulder in its root-woven cradle over his shoulder, moss on its crown
  (l) => {
    rod(l, 2, 31, 9, 9, PALEWOOD.map((c, i) => [0x30281f, 0x4e3e2c, 0x6a5440, 0x846c52, 0x9c8466][i]), 3);
    orb(l, 7, 6, 6.5, 5.5, BOULDER, 0.05);
    for (const [x, y] of [[5, 7], [9, 4], [7, 9]]) l.set(x, y, BOULDER[0]);
    for (let x = 3; x < 11; x++) l.set(x, 0 + (x & 1), MOSS[(x & 1) + 2]);
    for (let x = 1; x < 13; x++) l.set(x, 11 + Math.round(Math.abs(x - 7) * 0.2), PALEWOOD[x & 1 ? 1 : 3]);
  },
  // the shoulders' mass in two humps of bark rising over a small head set low between them, moss on them
  (l) => {
    // the chest in two slabs of bark
    l.rect(6, 22, 20, 10, (x, y) => at(HIDE, (x < 16 ? 0.6 : 0.35) - (y - 22) * 0.02 - ((x + y) % 4 === 0 ? 0.2 : 0)));
    l.line(16, 23, 16, 31, HIDE[0]);
    for (const sd of [-1, 1])
      l.ellipse(16 + sd * 9.5, 17, 7, 8, (x, y, nx, ny) => {
        if (y > 25) return null;
        const furrow = (x + Math.round(y * 0.4)) % 4 === 0;
        return at(HIDE, 0.78 - nx * 0.35 - ny * 0.3 - (sd > 0 ? 0.15 : 0) - (furrow ? 0.22 : 0));
      });
    // moss on the humps' crowns
    for (const sd of [-1, 1])
      for (let k = -4; k <= 4; k++) {
        const y = 9 + Math.round((k * k) / 5);
        l.set(16 + sd * 9.5 + k, y, MOSS[k < 0 ? 3 : 2]);
        if (Math.abs(k) < 3) l.set(16 + sd * 9.5 + k, y + 1, MOSS[1]);
      }
    // the people's crescent, a silver torc worked into the bark of his lead shoulder (never on the chest)
    for (const [x, y, c] of [[23, 14, 4], [24, 15, 3], [25, 15, 3], [26, 15, 2], [27, 14, 3]] as const) l.set(x, y, SILVER[c]);
  },
  // the team's hide mantle at his shoulders' outer edge
  (l) => {
    for (let y = 16; y < 32; y++) {
      l.set(0, y, T[2]);
      l.set(1, y, T[3]);
      l.set(31, y, T[1]);
      l.set(30, y, T[2]);
    }
  },
  // the small head, a heavy bark brow over two moonlit eyes, a moss beard
  (l) => {
    orb(l, 16, 18, 4.2, 4.4, HIDE, 0.25);
    for (let x = 12; x < 21; x++) l.set(x, 17, HIDE[0]);
    for (let x = 12; x < 21; x++) l.set(x, 16, HIDE[3]);
    l.set(14, 18, MOON[4]);
    l.set(18, 18, MOON[3]);
    for (let x = 13; x < 20; x++) for (let y = 21; y < 25 - (x & 1); y++) l.set(x, y, MOSS[(x + y) % 2 ? 3 : 2]);
  },
];

const owl: Bust = [
  // broad barred wings out either side, dyed to the tips
  (l) => {
    for (const sd of [-1, 1])
      l.poly([[16 + sd * 6, 14], [16 + sd * 16, 4], [16 + sd * 16, 18], [16 + sd * 10, 30]], (x, y) => {
        const out = Math.abs(x + 0.5 - 16);
        if (out > 12) return T[sd < 0 ? 3 : 2];
        return at(OWL, (sd < 0 ? 0.72 : 0.5) - (y % 3 === 0 ? 0.25 : 0));
      });
  },
  // the pale breast streaked down with dark
  (l) =>
    l.ellipse(16, 25, 8, 8, (x, y, nx, ny) => (y > 31 ? null : at(DISC, 0.85 - nx * 0.4 - ny * 0.2 - ((x % 3 === 0 && y % 2 === 0) ? 0.5 : 0)))),
  // the team collar under the head
  (l) => {
    for (let x = 9; x < 23; x++) {
      l.set(x, 20, T[3]);
      l.set(x, 21, T[2]);
    }
  },
  // the head, broad, the tufts up, the facial disc and two lantern eyes
  (l) => {
    orb(l, 16, 12, 9, 8, OWL, 0.1);
    for (const sd of [-1, 1]) {
      l.poly([[16 + sd * 5, 6], [16 + sd * 9, 0], [16 + sd * 8, 7]], (x, y) => OWL[sd < 0 ? 3 : 2]);
      orb(l, 16 + sd * 3.6, 13, 3.8, 4.2, DISC, sd < 0 ? 0.15 : -0.05);
    }
    // a dark brow in a shallow V, the eyes moonlit
    for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) l.set(16 + sd * (1 + k) - (sd > 0 ? 1 : 0), 9 + Math.round(k * 0.4), 0x2a221c);
    for (const sd of [-1, 1]) {
      const ex = 16 + sd * 3.6 - 0.5;
      l.ellipse(ex + 0.5, 13, 2.6, 2.6, (x, y) => (x + y < ex + 13 ? MOON[4] : MOON[3]));
      l.rect(Math.round(ex), 13, 1, 2, 0x101014);
      l.set(Math.round(ex) - 1, 12, MOON_HEART);
    }
    l.set(15, 15, BEAK[1]);
    l.set(16, 15, BEAK[0]);
    l.set(15, 16, BEAK[0]);
  },
];

const hippogriff: Bust = [
  // the great wings, a bar of the side's colour across their roots
  (l) => {
    for (const sd of [-1, 1])
      l.poly([[16 + sd * 5, 18], [16 + sd * 15, 2], [16 + sd * 16, 8], [16 + sd * 12, 26]], (x, y) => {
        const out = Math.abs(x + 0.5 - 16);
        if (out > 7 && out < 10) return T[sd < 0 ? 3 : 2];
        return at(PLUME, (sd < 0 ? 0.8 : 0.55) - (out > 12 && y % 3 === 0 ? 0.35 : 0));
      });
  },
  // the eagle's breast, the team saddle cloth at the shoulders
  (l) => {
    l.ellipse(16, 27, 9, 8, (x, y, nx, ny) => (y > 31 ? null : at(PLUME, 0.85 - nx * 0.4 - ny * 0.2)));
    for (let x = 7; x < 25; x++) if (l.has(x, 28)) l.set(x, 28, T[x < 16 ? 3 : 2]), l.set(x, 29, T[1]);
  },
  // the crested head, the beak hooked down, a moonlit eye each side
  (l) => {
    for (const sd of [-1, 1]) l.poly([[16 + sd * 2, 8], [16 + sd * 9, 1], [16 + sd * 6, 9]], (x, y) => PLUME[sd < 0 ? 4 : 3]);
    orb(l, 16, 12, 6.4, 6.6, PLUME, 0.15);
    // a fierce brow over each moonlit eye
    for (const sd of [-1, 1]) {
      const ex = 16 + sd * 3 - (sd > 0 ? 1 : 0);
      l.set(ex, 11, MOON[4]);
      l.set(ex + sd, 11, 0x101014);
      l.line(ex - sd, 9, ex + sd * 2, 10, PLUME[0]);
    }
  },
  (l) => {
    l.poly([[12.5, 13], [19.5, 13], [19, 17], [16.5, 22], [15.5, 22], [13, 17]], (x, y) => at(BEAK, 0.95 - (x - 13) * 0.09 - (y - 13) * 0.02));
    l.line(14, 16, 18, 16, BEAK[0]);
    l.set(16, 22, BEAK[0]);
  },
];

/** The Whisp: a soft mote of moonlight glowing in its side's colour round a moonlit heart, two sparks circling it. Uninked. */
function whisp(): Pix {
  const p = new Pix(32, 32);
  const L = [MOON[1], MOON[2], MOON[3], MOON[4], MOON_HEART];
  const cx = 15.4,
    cy = 14.4,
    r = 9;
  for (let y = 2; y < 30; y++)
    for (let x = 2; x < 30; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      const i = d <= r * 0.3 ? 4 : d <= r * 0.5 ? 3 : d <= r * 0.75 ? 2 : d <= r * 0.95 ? 1 : d <= r + 1.4 && ((x + y) & 1) === 0 ? 0 : -1;
      if (i < 0) continue;
      p.set(x, y, i === 4 ? L[4] : i === 3 ? L[3] : T[Math.min(5, i + 2)]);
    }
  // a trail of motes below it, the sparks
  for (const [x, y, c] of [[15, 27, T[3]], [16, 29, T[2]], [14, 30, T[2]], [17, 25, T[4]]] as const) p.set(x, y, c);
  for (const [x, y] of [[4, 8], [26, 20]]) {
    p.set(x, y, T[5]);
    p.set(x + 1, y, T[4]);
    p.set(x, y + 1, T[4]);
    p.set(x + 1, y + 1, T[3]);
  }
  // the heart lit from the upper left
  p.set(13, 12, MOON[4]);
  return p;
}

const BUSTS: Partial<Record<UnitKey, { parts: Bust; light?: Paint }>> = {
  melee: { parts: clause },
  bear: { parts: bear },
  ranged: { parts: sentinel, light: sentinelString },
  caster: { parts: talion, light: crookLight },
  cavalry: { parts: hauntress },
  priestess: { parts: priestess, light: priestessString },
  warden: { parts: warden, light: lantern },
  siege: { parts: gaunt },
  scout: { parts: owl },
  air: { parts: hippogriff },
};

function paint(b: { parts: Bust; light?: Paint }): Pix {
  const p = new Pix(32, 32);
  for (const f of b.parts) layer(p, f, UNIT_INK);
  if (b.light) layer(p, b.light, null);
  return p;
}

/** The breath: the figure a pixel up, the bottom row carried down to the frame's edge. */
function breathe(p: Pix): Pix {
  const q = new Pix(p.w, p.h);
  q.px.set(p.px.subarray(p.w));
  q.px.set(p.px.subarray((p.h - 1) * p.w), (p.h - 1) * p.w);
  return q;
}

const cache = new Map<UnitKey, Pix[] | null>();

/** Rest and a breath for a Night Elm unit, or null where it has no bust of its own. */
export function elmsBust(key: UnitKey): Pix[] | null {
  let out = cache.get(key);
  if (out === undefined) {
    const b = BUSTS[key];
    const rest = key === 'worker' ? whisp() : b ? paint(b) : null;
    out = rest ? [rest, breathe(rest)] : null;
    cache.set(key, out);
  }
  return out;
}
