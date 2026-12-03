/**
 * The Company of Zeroes' HUD busts (src/pixel/busts.ts): each unit's man, head and shoulders at 32×32, drawn
 * natively on the Company's ramps (ART-BIBLE §6). A squad shows its lead, the first of its men in
 * companiesUnits.ts: his own hat, a patched coat, the team sash corner to corner, and the weapon that names him.
 * Every mass is its own inked layer (frames/kit.ts), so a barrel across a coat or a brim over a face keeps its
 * contour; the face is lit from the upper left and sits in its hat's shadow.
 */
import type { UnitKey } from '../core/defs';
import { Pix } from './Pix';
import { TEAM_KEY } from './palette';
import { R } from './doll';
import { FIRE } from './dollUnits';
import { layer } from './frames/kit';
import { CANVAS, COIN, DRAB, LEATHER, MADDER, OCHRE, SACK, STEEL } from './companiesPalette';

type Ramp = readonly number[];
type Paint = (l: Pix) => void;

const T = TEAM_KEY;
const S = R.skin;
const HOLLOW = R.dark[0];
const EYE = R.bone[0];

/** A ramp's step for a light 0..1, banded: Scale3x rounds the steps, a dither would read as grit. */
const at = (r: Ramp, v: number) => r[Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1))))];

/** A rod `w` wide, its left column lit: a shaft, a barrel, a blade. */
function rod(l: Pix, x0: number, y0: number, x1: number, y1: number, r: Ramp, w = 2) {
  for (let i = 0; i < w; i++) l.line(x0 + i, y0, x1 + i, y1, at(r, w < 2 ? 0.6 : 0.9 - (i / (w - 1)) * 0.65));
}

/** A fist round a haft, knuckles lit from the left. */
function fist(l: Pix, x: number, y: number) {
  l.rect(x, y, 4, 3, S[1]);
  l.rect(x, y, 3, 1, S[2]);
  l.set(x, y, S[3]);
  l.rect(x + 1, y + 2, 3, 1, S[0]);
  l.set(x + 3, y + 1, S[0]);
  l.set(x + 1, y + 1, S[2]);
}

// ---------------------------------------------------------------------------
// The man: coat, face, hat

interface Man {
  hat: Paint;
  /** Face rows down to this sit in the hat's shadow. */
  shade: number;
  coat: Ramp;
  patch?: Ramp;
  /** Which breast the patch is on. */
  patchX?: number;
  beard?: 'full' | 'stubble' | 'moustache';
  hair?: Ramp;
  /** No sash (the Tallyman wears a stole, the Captain a tabard). */
  noSash?: boolean;
  /** Over the coat, under the head: a mantle, a breastplate, a stole. */
  dress?: Paint;
  /** Behind everything: a pavise, wings, a staff. Behind the face: long hair. */
  back?: Paint;
  hairBack?: Paint;
  /** In front of everything: the weapon and the hand on it. */
  front?: Paint;
  /** After the features: spectacles, a scar, an earring. */
  marks?: Paint;
  /** The man sits this much lower (the balloon's observer, under his envelope). */
  dy?: number;
}

const EY = 15;
const face = (x: number, y: number) => {
  const nx = (x + 0.5 - 16) / 5,
    ny = (y + 0.5 - 15.9) / 6;
  const k = ny > 0.15 ? 1 - (ny - 0.15) * 0.55 : 1;
  return (nx / k) ** 2 + ny * ny <= 1 ? nx : null;
};

function coat(l: Pix, m: Man) {
  const hw = (y: number) => [6.5, 9.5, 11.5, 12.8, 13.6][y - 21] ?? 14.2;
  for (let y = 21; y < 33; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) > hw(y)) continue;
      let v = 0.62 - (dx / hw(y)) * 0.34 - (y - 21) * 0.02;
      // the shoulder's lit top, the sleeve seams in shadow
      if (y === 21 || Math.abs(dx) > hw(y - 1)) v += 0.22;
      if (Math.abs(Math.abs(dx) - 9.5) < 0.6 && y > 25) v -= 0.3;
      l.set(x, y, at(m.coat, v));
    }
  // the coat's front, buttoned to the throat
  for (let y = 23; y < 32; y++) l.set(16, y, at(m.coat, 0.12));
  for (let y = 24; y < 32; y += 3) l.set(16, y, LEATHER[3]);
  if (m.patch) {
    // a square of another man's coat, stitched on
    const px = m.patchX ?? 20;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) l.set(px + i, 25 + j, (i + j) % 3 === 0 && (i % 3 === 0 || j % 3 === 0) ? at(m.patch, 0.1) : at(m.patch, 0.75 - i * 0.12 - j * 0.05));
  }
  if (!m.noSash) sash(l, 5, 21.5);
  // the throat: shadowed under the jaw, a shirt's edge at the collar
  for (let y = 19; y < 24; y++)
    for (let x = 13; x < 19; x++) l.set(x, y, y < 21 ? S[0] : x < 15 ? S[1] : S[0]);
  l.set(13, 23, CANVAS[3]);
  l.set(18, 23, CANVAS[2]);
  l.set(14, 23, CANVAS[4]);
}

/** The team sash corner to corner, from the left shoulder down: lit along its top edge. */
function sash(l: Pix, x0: number, y0: number, top = 21) {
  for (let y = top; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      if (!l.has(x, y)) continue;
      const d = y + 0.5 - y0 - (x + 0.5 - x0) * 0.5;
      if (d < -1.7 || d > 1.7) continue;
      const k = d < -0.6 ? 4 : d < 0.6 ? 3 : 1;
      l.set(x, y, T[Math.max(0, k - (x > 20 ? 1 : 0) + (x < 9 ? 1 : 0))]);
    }
}

function head(l: Pix, m: Man) {
  const hair = m.hair ?? R.fur;
  // ears, outside the face's oval
  l.set(10, EY, S[2]);
  l.set(10, EY + 1, S[1]);
  l.set(10, EY + 2, S[0]);
  l.set(21, EY, S[1]);
  l.set(21, EY + 1, S[0]);
  l.set(21, EY + 2, S[0]);
  for (let y = 9; y < 23; y++)
    for (let x = 10; x < 22; x++) {
      const nx = face(x, y);
      if (nx === null) continue;
      let v = 0.7 - nx * 0.45 - Math.max(0, (y - 16) / 6) * 0.2;
      if (y <= m.shade) v -= 0.4;
      // a week's growth: the jaw a step darker
      if (m.beard === 'stubble' && y >= EY + 3 && Math.abs(nx) > 0.35 - (y - EY - 3) * 0.2) v -= 0.3;
      l.set(x, y, at(S, v));
    }
  // brows set low and hard, the eyes glancing aside, the nose lit down its left
  const lit = EY > m.shade ? 1 : 0;
  for (const x of [12, 13, 18, 19]) l.set(x, EY - 1, hair[0]);
  l.set(12, EY, HOLLOW);
  l.set(13, EY, lit ? EYE : S[1]);
  l.set(18, EY, HOLLOW);
  l.set(19, EY, lit ? EYE : S[0]);
  l.set(15, EY + 1, S[3]);
  l.set(15, EY + 2, S[2]);
  l.set(16, EY + 2, S[0]);
  l.set(15, EY + 3, S[1]);
  l.set(16, EY + 3, S[0]);
  // the cheekbone under the lit eye, the hollow under the dark one
  l.set(12, EY + 2, S[3]);
  l.set(19, EY + 2, S[0]);
  // a straight mouth
  const my = EY + 4;
  for (let x = 14; x < 18; x++) l.set(x, my, 0x4a2e24);
  l.set(15, my + 1, S[2]);
  if (m.beard === 'full') {
    for (let y = EY + 2; y < 23; y++)
      for (let x = 10; x < 22; x++) {
        const nx = face(x, y);
        if (nx === null && !(y >= 20 && y <= 21 && x > 12 && x < 19)) continue;
        if (y === my && x > 13 && x < 18) continue;
        if (y < EY + 3 && x > 11 && x < 20) continue;
        l.set(x, y, at(hair, 0.7 - (nx ?? 0) * 0.4 - ((x + y) % 3 === 0 ? 0.3 : 0)));
      }
    for (let x = 14; x < 18; x++) l.set(x, my, HOLLOW);
  }
  if (m.beard === 'moustache' || m.beard === 'full') {
    for (let x = 13; x < 19; x++) l.set(x, my - 1, at(hair, x < 16 ? 0.75 : 0.4));
    l.set(13, my, hair[1]);
    l.set(18, my, hair[0]);
  }
}

// ---------------------------------------------------------------------------
// Hats

/** The kettle hat: a shallow steel dome over a broad brim (one of the bible's two helmets). */
function kettle(l: Pix, r: Ramp = STEEL) {
  l.ellipse(16, 10, 6.6, 6.8, (x, y, nx, ny) => (y > 9 ? null : at(r, 0.74 - nx * 0.42 - ny * 0.15)));
  for (let x = 10; x < 22; x++) l.set(x, 9, at(r, 0.25 - (x - 16) * 0.02));
  for (let x = 3; x < 29; x++) {
    const nx = (x + 0.5 - 16) / 13;
    l.set(x, 10, at(r, 0.82 - nx * 0.4));
    l.set(x, 11, at(r, 0.32 - nx * 0.2));
  }
  l.set(2, 11, r[1]);
  l.set(29, 11, r[0]);
  // the hammered dome's glint
  l.set(12, 5, r[4]);
  l.set(11, 6, r[4]);
  l.set(11, 7, r[3]);
}

/** The sallet: a deep bowl to the brows, its tail flared out either side (the face kept clear of its rim). */
function sallet(l: Pix, r: Ramp = STEEL) {
  for (const [y, w] of [[10, 8.6], [11, 9.6], [12, 10.6]] as const)
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) <= w) l.set(x, y, at(r, 0.5 - dx * 0.05 - (y - 10) * 0.12));
    }
  l.ellipse(16, 10.5, 7.2, 8.4, (x, y, nx, ny) => (y > 12 ? null : at(r, 0.78 - nx * 0.42 - ny * 0.18)));
  // the rolled rim over the brows, the ridge down the crown
  for (let x = 9; x < 23; x++) l.set(x, 12, at(r, 0.85 - (x - 16) * 0.06));
  for (let y = 3; y < 9; y++) l.set(15, y, r[4]);
  for (let y = 3; y < 11; y++) l.set(16, y, r[2]);
  l.set(11, 6, r[4]);
}

/** A hood, its cape round the neck, the face looking out of its shadow. */
const hood =
  (r: Ramp): Paint =>
  (l) => {
    for (let y = 3; y < 25; y++)
      for (let x = 4; x < 28; x++) {
        const dx = x + 0.5 - 16;
        const w = y < 13 ? 8.4 * Math.sqrt(Math.max(0, 1 - ((13 - y) / 10.5) ** 2)) : y < 19 ? 8.4 : y < 23 ? 8.4 + (y - 19) * 0.8 : -1;
        if (Math.abs(dx) > w || (y > 11 && face(x, y) !== null)) continue;
        // a fold down each side of the face, the peak lit
        const fold = Math.abs(Math.abs(dx) - 6.5) < 0.6 && y > 12 && y < 21;
        l.set(x, y, at(r, 0.9 - (dx / 9) * 0.4 - (y - 3) * 0.01 - (fold ? 0.35 : 0)));
      }
    l.set(15, 4, r[r.length - 1]);
    l.set(14, 5, r[r.length - 1]);
  };

/** The slouch hat: a wide felt brim drooping to one side, a band, a feather stuck up behind it. */
function slouch(l: Pix) {
  for (let i = 0; i < 9; i++) {
    l.set(21 + i * 0.55, 8 - i, R.bone[i < 3 ? 1 : 2]);
    l.set(22 + i * 0.55, 8 - i, R.bone[i < 6 ? 3 : 2]);
  }
  l.ellipse(15.5, 9, 6.2, 5.6, (x, y, nx, ny) => (y > 9 ? null : at(SACK, 0.8 - nx * 0.42 - ny * 0.15)));
  l.set(15, 4, SACK[1]);
  l.set(16, 4, SACK[1]);
  for (let x = 10; x < 22; x++) l.set(x, 9, R.dark[1]);
  for (let x = 1; x < 31; x++) {
    const nx = (x + 0.5 - 16) / 15,
      droop = x > 22 ? Math.round((x - 22) * 0.4) : 0;
    l.set(x, 10 + droop, at(SACK, 0.88 - nx * 0.4));
    l.set(x, 11 + droop, at(SACK, 0.3 - nx * 0.2));
  }
  l.set(0, 10, SACK[2]);
}

/** A soft felt cap slumped to one side over a dark band. */
const cap =
  (r: Ramp, band: Ramp): Paint =>
  (l) => {
    l.ellipse(15.5, 9, 7, 3.9, (x, y, nx, ny) => at(r, 0.75 - nx * 0.4 - ny * 0.25));
    l.ellipse(21.5, 9.6, 2.8, 2.6, (x, y, nx, ny) => at(r, 0.4 - nx * 0.2 - ny * 0.2));
    for (let x = 9; x < 23; x++) {
      l.set(x, 11, at(band, 0.6 - (x - 16) * 0.06));
      l.set(x, 12, at(band, 0.2));
    }
    l.set(11, 6, r[r.length - 1]);
    l.set(12, 5, r[r.length - 1]);
  };

/** The sapper's morion: a crested iron bowl, its brim turned up fore and aft into points. */
function morion(l: Pix, r: Ramp = STEEL) {
  l.ellipse(16, 11, 6.6, 5.2, (x, y, nx, ny) => (y > 10 ? null : at(r, 0.74 - nx * 0.42 - ny * 0.2)));
  for (let y = 1; y < 8; y++) {
    l.set(15, y, at(r, 0.9));
    l.set(16, y, at(r, 0.45));
  }
  l.set(14, 4, r[2]);
  l.set(17, 3, r[1]);
  for (let x = 3; x < 29; x++) {
    const nx = (x + 0.5 - 16) / 12.5,
      yb = 11 - Math.round(nx * nx * 4);
    l.set(x, yb, at(r, 0.85 - nx * 0.4));
    l.set(x, yb + 1, at(r, 0.3 - nx * 0.2));
  }
}

/** The Tallyman's tall black hat, an ochre band about it. */
function tall(l: Pix) {
  for (let y = 0; y < 9; y++)
    for (let x = 10; x < 22; x++) {
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) > 5.3 - (8 - y) * 0.08) continue;
      l.set(x, y, y > 5 && y < 8 ? at(OCHRE, 0.8 - dx * 0.08) : at(R.dark, (y === 0 ? 0.9 : 0.65) - dx * 0.1));
    }
  for (let x = 6; x < 26; x++) {
    l.set(x, 9, at(R.dark, 0.75 - (x - 16) * 0.04));
    l.set(x, 10, R.dark[0]);
  }
  l.set(12, 1, R.dark[3]);
  l.set(12, 2, R.dark[3]);
}

/** Nell's broad hat: its left brim pinned up by the coin, a pale plume swept back over the crown. */
function captainHat(l: Pix) {
  l.ellipse(16.5, 9, 6.6, 5.6, (x, y, nx, ny) => (y > 9 ? null : at(SACK, 0.78 - nx * 0.42 - ny * 0.15)));
  l.set(16, 4, SACK[1]);
  l.set(17, 4, SACK[1]);
  for (let x = 10; x < 23; x++) {
    l.set(x, 8, R.dark[1]);
    l.set(x, 9, R.dark[2]);
  }
  for (let x = 2; x < 30; x++) {
    const up = x < 9 ? Math.round((9 - x) * 0.75) : 0;
    const nx = (x + 0.5 - 16) / 14;
    for (let y = 10 - up; y <= 10; y++) l.set(x, y, at(SACK, (y === 10 - up ? 0.88 : 0.55) - nx * 0.35));
    l.set(x, 11, at(SACK, 0.25 - nx * 0.2));
  }
  // the coin pinning the brim
  l.set(8, 7, COIN[3]);
  l.set(9, 7, COIN[2]);
  l.set(8, 8, COIN[2]);
  l.set(9, 8, COIN[0]);
  // the plume, from the pin up over the crown, drooping off the right
  // (puffs along a curve, each lit on top and grey beneath: a single stroke read as a horn)
  for (let i = 0; i <= 9; i++) {
    const t = i / 9,
      x = (1 - t) ** 2 * 7 + 2 * (1 - t) * t * 12 + t * t * 27,
      y = (1 - t) ** 2 * 5 + 2 * (1 - t) * t * -4 + t * t * 8;
    const r = 2.6 - t * 1.1;
    l.ellipse(x, y, r, r * 0.9, (px, py, nx, ny) => R.bone[ny < -0.3 ? 3 : ny < 0.3 ? (nx < 0.4 ? 2 : 1) : (px + py) % 2 ? 1 : 0]);
  }
}

/** A hill troll's skull for a helm: sockets over the man's own eyes, teeth over his brow, tusks out. */
function skull(l: Pix) {
  const B = R.bone;
  for (const s of [-1, 1]) {
    rod(l, 16 + s * 8 - (s < 0 ? 1 : 0), 9, 16 + s * 12 - 1, 3, [B[0], B[1], B[2]]);
    l.set(16 + s * 13 - (s < 0 ? 0 : 1), 1, B[1]);
    l.set(16 + s * 12 - (s < 0 ? 0 : 1), 2, B[2]);
  }
  l.ellipse(16, 10, 8.2, 6.8, (x, y, nx, ny) => (y > 12 ? null : at(B, 0.78 - nx * 0.42 - ny * 0.2)));
  for (const x0 of [11, 18]) {
    l.rect(x0, 9, 3, 2, HOLLOW);
    l.rect(x0, 8, 3, 1, B[0]);
  }
  l.set(15, 11, HOLLOW);
  l.set(16, 11, HOLLOW);
  for (let x = 11; x < 21; x++) l.set(x, 12, x % 2 ? B[2] : B[1]);
  for (const x of [11, 13, 18, 20]) l.set(x, 13, B[1]);
  l.set(12, 14, B[0]);
  l.set(19, 14, B[0]);
  l.set(20, 5, B[0]);
  l.set(21, 6, B[0]);
  l.set(21, 7, B[0]);
}

// ---------------------------------------------------------------------------
// Gear

/** The Pikeneer's pike far over his head, his bundle of stakes behind the other shoulder. */
const stakes: Paint = (l) => {
  for (const [x, top] of [[3, 13], [6, 10], [9, 14]]) {
    rod(l, x, top + 2, x, 26, R.wood);
    l.set(x, top + 1, R.wood[3]);
    l.set(x + 1, top + 1, R.wood[1]);
    l.set(x, top, R.wood[2]);
  }
  l.rect(2, 20, 10, 1, LEATHER[3]);
};
const pike: Paint = (l) => {
  rod(l, 25, 6, 25, 31, R.wood);
  for (const [y, a, b] of [[0, 25, 25], [1, 25, 26], [2, 24, 26], [3, 24, 27], [4, 24, 27], [5, 25, 26]] as const)
    for (let x = a; x <= b; x++) l.set(x, y, at(STEEL, x <= 25 ? 0.95 : 0.45));
  l.rect(25, 6, 2, 2, STEEL[1]);
  fist(l, 23, 25);
};

/** The Trifleman's long handgun at the port: stock low, barrel up past his shoulder. */
const handgun: Paint = (l) => {
  rod(l, 12, 31, 18, 24, R.wood, 3);
  rod(l, 18, 24, 27, 8, STEEL, 2);
  l.set(27, 7, HOLLOW);
  l.set(28, 7, STEEL[2]);
  l.rect(17, 25, 2, 2, STEEL[3]);
  l.set(16, 27, LEATHER[3]);
  fist(l, 19, 22);
};
/** A powder flask on the left breast. */
const flask: Paint = (l) => {
  l.rect(7, 26, 3, 4, LEATHER[3]);
  l.rect(7, 26, 1, 4, LEATHER[4]);
  l.set(8, 25, COIN[2]);
  l.set(8, 24, COIN[1]);
};

/** The arbalester: the pavise slung on his back framing him in team stripes, the crossbow on his shoulder. */
const pavise: Paint = (l) => {
  for (let y = 1; y < 26; y++)
    for (let x = 3; x < 29; x++) {
      if ((y === 1 && (x < 5 || x > 26)) || (y === 2 && (x < 4 || x > 27))) continue;
      const edge = x === 3 || x === 28 || y === 1;
      const stripe = (x === 6 || x === 7 || x === 24 || x === 25) && y > 1;
      l.set(x, y, edge ? at(STEEL, x < 16 ? 0.8 : 0.4) : stripe ? T[x < 16 ? (x === 6 ? 4 : 3) : x === 24 ? 2 : 1] : at(SACK, (x % 4 === 0 ? 0.25 : 0.6) - (x - 16) * 0.02 - y * 0.008));
    }
  for (const [x, y] of [[4, 4], [27, 4], [4, 22], [27, 22]]) l.set(x, y, COIN[1]);
};
const crossbow: Paint = (l) => {
  rod(l, 5, 12, 7, 29, R.wood, 2);
  // the steel prod, a bolt laid in it, the string
  for (let x = 0; x < 13; x++) l.set(x, 12 + Math.round(Math.abs(x - 6) * 0.35), at(STEEL, x < 6 ? 0.95 : 0.55));
  for (let x = 1; x < 12; x++) l.set(x, 13 + Math.round(Math.abs(x - 6) * 0.35), STEEL[1]);
  l.line(1, 15, 5, 19, R.bone[0]);
  l.line(11, 15, 7, 19, R.bone[0]);
  rod(l, 5, 7, 5, 12, R.wood, 1);
  l.set(5, 6, STEEL[4]);
  fist(l, 5, 26);
};

/** The Ribald Gun before its crewman: its barrels' mouths end on, two rows in a wooden block. */
const ribald: Paint = (l) => {
  l.rect(17, 21, 15, 11, R.wood[0]);
  l.rect(17, 21, 15, 1, R.wood[2]);
  for (const [x, y] of [[18, 22], [23, 22], [28, 22], [20, 27], [25, 27]])
    l.ellipse(x + 2, y + 2, 2.5, 2.5, (px, py, nx, ny) => (nx * nx + ny * ny < 0.3 ? HOLLOW : at(STEEL, 0.75 - nx * 0.35 - ny * 0.35)));
};

/** The Powder Cart's gunner: his linstock's match smouldering, the gun's bronze mouth at his side. */
const linstock: Paint = (l) => {
  rod(l, 26, 9, 26, 31, R.wood);
  l.rect(26, 8, 2, 1, STEEL[2]);
  for (const x of [24, 29]) {
    l.set(x, 7, STEEL[3]);
    l.set(x, 6, STEEL[2]);
    l.set(x, 5, FIRE[3]);
    l.set(x, 4, FIRE[1]);
  }
  l.line(24, 8, 29, 8, STEEL[1]);
  fist(l, 24, 22);
};
const smoke: Paint = (l) => {
  for (const [x, y, c] of [[23, 2, 1], [22, 1, 2], [29, 2, 1], [30, 0, 2], [24, 0, 0]]) l.set(x, y, R.cloth[c]);
};
const muzzle: Paint = (l) => {
  l.ellipse(4.5, 28, 5.2, 5.2, (x, y, nx, ny) => at(R.gold, 0.72 - nx * 0.4 - ny * 0.3));
  l.ellipse(4.5, 28, 3.6, 3.6, (x, y, nx, ny) => (nx * nx + ny * ny > 0.55 ? at(R.gold, 0.3 - nx * 0.2) : nx + ny < -0.6 ? R.dark[1] : HOLLOW));
};

/** The petard held high: a bronze bell bolted to a plank, its fuse lit. */
const petard: Paint = (l) => {
  // his arm crooked up to hold it: the elbow out, a cuff at the wrist
  rod(l, 21, 26, 26, 21, OCHRE, 3);
  rod(l, 25, 21, 24, 18, OCHRE, 3);
  l.rect(23, 18, 4, 1, LEATHER[2]);
  fist(l, 23, 15);
  l.rect(19, 14, 12, 2, R.wood[2]);
  l.rect(19, 15, 12, 1, R.wood[0]);
  for (let y = 6; y < 14; y++) {
    const w = 1.5 + (y - 6) * 0.55;
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 25;
      if (Math.abs(dx) > w) continue;
      l.set(x, y, y === 9 || y === 12 ? R.gold[0] : at(R.gold, 0.78 - (dx / w) * 0.45));
    }
  }
  l.line(25, 5, 27, 2, LEATHER[3]);
  l.set(28, 1, FIRE[3]);
  l.set(27, 1, FIRE[2]);
  l.set(28, 2, FIRE[1]);
  l.set(29, 0, R.cloth[2]);
};

/** The Outrider: a horseman's petronel carried upright. */
const petronel: Paint = (l) => {
  rod(l, 25, 8, 25, 19, STEEL);
  rod(l, 25, 20, 25, 28, R.wood);
  l.set(25, 7, HOLLOW);
  l.set(26, 7, STEEL[2]);
  l.rect(27, 19, 1, 2, STEEL[3]);
  fist(l, 23, 22);
};
/**
 * His horse's head before him in the lower corner, in profile like a chess knight: a pale dun (the field rider's)
 * against his ochre coat, a dark mane, the eye, the bridle with a team browband and the reins up to his fist.
 */
const DUN = CANVAS;
const horse: Paint = (l) => {
  // (set a pixel left and three down: its ear clear of his cap's brim)
  l.ox = -1;
  l.oy = 3;
  l.poly([[9, 9], [12, 13], [12, 19], [13, 25], [14, 32], [5, 32], [7, 27], [8, 24], [6, 25], [3, 26], [0, 25], [0, 21], [3, 18], [7, 13]], (x, y) => {
    // a dark soft muzzle, the round cheek lit on its upper left
    if (x < 4 && y > 21) return at(R.dark, 0.95 - x * 0.1);
    const cx = x + 0.5 - 8.5,
      cy = y + 0.5 - 21;
    const cheek = cx * cx + cy * cy < 10 ? (cx + cy < -1 ? 0.15 : cx + cy > 2 ? -0.3 : 0) : 0;
    return at(DUN, 1.1 - (y - 9) * 0.015 - x * 0.025 + cheek);
  });
  // the mane down the back of the neck, the forelock over the brow
  for (let y = 12; y < 32; y++) {
    const x = 11 + Math.round((y - 12) * 0.12);
    l.set(x, y, R.dark[(y & 1) + 1]);
    l.set(x + 1, y, R.dark[1]);
  }
  l.set(8, 13, R.dark[2]);
  l.set(7, 14, R.dark[1]);
  // the eye, the nostril, the mouth
  l.set(6, 16, HOLLOW);
  l.set(7, 16, HOLLOW);
  l.set(6, 15, DUN[1]);
  l.set(6, 17, R.bone[1]);
  l.set(1, 22, HOLLOW);
  l.line(1, 25, 3, 25, R.dark[1]);
  // the bridle: team browband behind the ear, the noseband, the bit's ring, the reins
  for (let x = 8; x < 12; x++) l.set(x, 14, T[x < 10 ? 4 : 2]);
  l.line(1, 21, 6, 22, LEATHER[1]);
  l.set(5, 24, COIN[2]);
  l.line(6, 24, 14, 25, LEATHER[3]);
  fist(l, 14, 24);
  l.ox = l.oy = 0;
};

/** The Tallyman's staff: the coin on top, the side's pennant (where the company buys its men back). */
const tallyStaff: Paint = (l) => {
  rod(l, 3, 4, 3, 31, R.wood);
  l.ellipse(4, 2.5, 2.4, 2.4, (x, y, nx, ny) => at(COIN, 0.8 - nx * 0.4 - ny * 0.3));
  for (let x = 5; x < 12; x++) {
    const h = x < 10 ? 5 : x === 10 ? 4 : 3;
    for (let j = 0; j < h; j++) if (!(x > 9 && j === (h >> 1))) l.set(x, 5 + j + (x > 9 ? 1 : 0), T[j === 0 ? 4 : j < 3 ? 3 : 1]);
  }
};
const ledger: Paint = (l) => {
  l.rect(19, 24, 10, 8, LEATHER[2]);
  l.rect(19, 24, 10, 1, R.bone[2]);
  l.rect(19, 25, 10, 1, R.bone[1]);
  l.rect(19, 26, 1, 6, LEATHER[3]);
  l.rect(26, 27, 3, 2, COIN[2]);
  l.set(26, 27, COIN[3]);
};
const stole: Paint = (l) => {
  for (let y = 22; y < 32; y++)
    for (const x of [12, 13, 18, 19]) l.set(x, y, T[x === 12 ? 4 : x === 13 || x === 18 ? 3 : 1]);
  for (let y = 22; y < 32; y++) {
    l.set(11, y, OCHRE[3]);
    l.set(20, y, OCHRE[1]);
  }
};
const spectacles: Paint = (l) => {
  l.set(13, EY, R.bone[3]);
  l.set(19, EY, R.bone[2]);
  l.set(14, EY, R.gold[1]);
  l.set(17, EY, R.gold[1]);
  l.set(11, EY, R.gold[0]);
};

/** Captain Nell: a breastplate under her ochre coat, the team tabard over it, her sabre raised. */
const breastplate: Paint = (l) => {
  for (let y = 22; y < 32; y++)
    for (let x = 10; x < 22; x++) {
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) > 4 + (y - 22) * 0.35) continue;
      l.set(x, y, at(STEEL, 0.85 - dx * 0.1 - (y - 22) * 0.03));
    }
  for (let y = 23; y < 32; y++) l.set(16, y, STEEL[1]);
  sash(l, 5, 21.5);
  for (const y of [24, 27, 30]) {
    l.set(9, y, COIN[2]);
    l.set(22, y, COIN[1]);
  }
  l.rect(12, 21, 8, 1, STEEL[3]);
  l.rect(12, 22, 8, 1, STEEL[1]);
};
const nellHair: Paint = (l) => {
  for (let y = 11; y < 25; y++)
    for (let x = 8; x < 24; x++) {
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) > 6.6 + (y - 11) * 0.1 || (y > 13 && Math.abs(dx) < 5.2)) continue;
      l.set(x, y, at(R.fur, 0.55 - dx * 0.06 - ((x * 3 + y) % 4 === 0 ? 0.25 : 0)));
    }
};
const nellMarks: Paint = (l) => {
  // a coin at her ear, the old cut across her cheek
  l.set(10, 18, COIN[3]);
  l.set(10, 19, COIN[1]);
  l.set(19, 16, 0x5a3a30);
  l.set(18, 17, 0x5a3a30);

  l.set(15, EY + 5, S[2]);
};
const sabre: Paint = (l) => {
  // the blade curving back from the guard to its point, its edge lit
  for (let y = 3; y < 24; y++) {
    const x = Math.round(6 - ((24 - y) / 21) ** 1.6 * 2);
    l.set(x, y, R.steel[y < 5 ? 3 : 2]);
    l.set(x + 1, y, y < 5 ? R.steel[1] : STEEL[2]);
  }
  l.rect(4, 24, 6, 1, COIN[2]);
  l.set(4, 24, COIN[3]);
  l.set(9, 25, COIN[1]);
  fist(l, 4, 25);
};

/** The Lairbreaker: a warg's pelt for a mantle, his cleaver over his shoulder. */
const mantle: Paint = (l) => {
  for (let y = 20; y < 28; y++)
    for (let x = 1; x < 31; x++) {
      const dx = x + 0.5 - 16;
      const hem = 25 + ((x * 7) % 3) - (Math.abs(dx) < 6 ? 3 : 0);
      if (y > hem || Math.abs(dx) > 7 + (y - 20) * 2.2) continue;
      l.set(x, y, at(R.fur, 0.75 - dx * 0.035 - (y - 20) * 0.04 - ((x + y * 2) % 5 === 0 ? 0.3 : 0)));
    }
};
const cleaver: Paint = (l) => {
  rod(l, 18, 31, 24, 14, R.wood, 2);
  l.poly([[22, 3], [30, 5], [30, 16], [23, 14]], (x, y) => at(R.steel, x < 24 ? 0.95 : 0.55 - (y - 3) * 0.015));
  l.line(22, 3, 23, 13, R.steel[3]);
  l.set(29, 9, R.steel[0]);
  l.set(26, 6, R.steel[1]);
  l.set(26, 12, R.steel[1]);
  fist(l, 19, 26);
};
const scar: Paint = (l) => {
  l.set(13, 17, 0x5a3a30);
  l.set(12, 18, 0x5a3a30);
  l.set(14, 16, 0x5a3a30);
};

/** The Hired Drake's rider: the slate drake's wings behind him, its head and reins before. */
const wings: Paint = (l) => {
  for (const s of [-1, 1]) {
    const X = (x: number) => (s < 0 ? x : 31 - x);
    l.poly([[X(9), 22], [X(0), 0], [X(0), 12], [X(2), 9], [X(3), 16], [X(5), 13], [X(7), 19]], (x, y) => at(STEEL, 0.3 - y * 0.006 + (s < 0 ? 0.12 : 0)));
    l.line(X(9), 21, X(0), 0, STEEL[s < 0 ? 4 : 3]);
    l.line(X(9), 21, X(2), 9, STEEL[2]);
    l.line(X(9), 21, X(5), 13, STEEL[2]);
  }
};
const drake: Paint = (l) => {
  // the neck rising from under the saddle, the head in profile looking off left, jaws parted
  for (let y = 19; y < 32; y++) {
    const cx = 8 + (y - 19) * 0.25;
    for (let x = 0; x < 14; x++) {
      const dx = x + 0.5 - cx;
      if (Math.abs(dx) <= 2.6) l.set(x, y, dx > 1.2 ? R.bone[0] : at(STEEL, 0.7 - dx * 0.15));
    }
  }
  l.poly([[0, 16], [6, 14], [11, 15], [12, 19], [8, 21], [0, 19]], (x, y) => at(STEEL, 0.85 - (y - 14) * 0.08 - x * 0.01));
  l.poly([[1, 20], [7, 21], [9, 23], [1, 22]], (x) => at(STEEL, 0.4 - x * 0.02));
  l.line(1, 19, 8, 20, HOLLOW);
  l.line(1, 20, 7, 21, R.dark[1]);
  for (const x of [2, 4, 6]) l.set(x, 19, R.bone[2]);
  l.set(3, 21, R.bone[1]);
  l.set(7, 16, FIRE[3]);
  l.set(8, 16, FIRE[1]);
  l.set(1, 16, HOLLOW);
  l.line(9, 14, 13, 10, R.bone[1]);
  l.line(10, 14, 13, 11, R.bone[0]);
  l.line(10, 19, 19, 25, LEATHER[3]);
  fist(l, 18, 24);
};
const plume: Paint = (l) => {
  for (const [x, y, k] of [[16, 0, 4], [15, 1, 4], [16, 1, 2], [16, 2, 3], [15, 2, 3], [17, 1, 1]]) l.set(x, y, T[k]);
};

/** The balloon's observer: the envelope's belly and team band over him, the basket's rim under, his spyglass up. */
const balloon: Paint = (l) => {
  l.ellipse(16, -3, 15.5, 9.5, (x, y, nx) => {
    const gore = Math.floor((nx + 1) * 4);
    const r = gore === 2 ? OCHRE : gore === 5 ? DRAB : CANVAS;
    const seam = ((nx + 1) * 4) % 1 < 0.15;
    return y >= 3 && y <= 4 ? T[y === 3 ? (nx < 0 ? 4 : 2) : nx < 0 ? 2 : 1] : at(r, 0.65 - nx * 0.35 - (seam ? 0.35 : 0));
  });
  for (const [a, b] of [[5, 4], [11, 8], [21, 23], [26, 27]]) l.line(a, 5, b, 27, LEATHER[1]);
};
const basket: Paint = (l) => {
  // woven wicker: uprights and the weave across them, a lit rim, sandbags off its sides
  for (let y = 28; y < 32; y++) for (let x = 3; x < 29; x++) l.set(x, y, x % 3 === 0 ? R.wood[0] : at(R.wood, ((x + (y >> 1)) % 2 ? 0.6 : 0.4) - x * 0.01));
  l.rect(2, 27, 28, 1, R.wood[3]);
  l.rect(3, 27, 12, 1, CANVAS[4]);
  for (const x of [0, 29]) {
    l.rect(x, 28, 3, 4, SACK[2]);
    l.set(x + 1, 28, SACK[4]);
  }
};
const spyglass: Paint = (l) => {
  const e = EY + 3;
  rod(l, 6, 27, 8, 22, OCHRE, 3);
  l.line(12, e, 2, e - 4, COIN[2]);
  l.line(12, e + 1, 2, e - 3, COIN[1]);
  l.line(11, e + 2, 3, e - 1, COIN[0]);
  l.set(2, e - 4, COIN[3]);
  l.set(1, e - 3, HOLLOW);
  fist(l, 6, e + 1);
};

// ---------------------------------------------------------------------------
// The hirelings: the lair's beasts in the Company's pay, on the shared doll ramps (doll.ts R, as monsters.ts
// shades them), each wearing its hire in team colour

/** The warg's pelt: dark and grizzled. */
const PELT = [R.dark[0], R.dark[1], ...R.fur];
/** The troll's grey hide. */
const HIDE = [R.dark[1], ...R.cloth];

/** A hired warg: a dark wolf's head over a shaggy ruff, amber eyes, a snarl, the team collar with brass studs. */
function warg(p: Pix) {
  layer(p, (l) => {
    l.ellipse(16, 31, 16.5, 13.5, (x, y, nx, ny) => (nx * nx + ny * ny > 0.82 && (x * 7 + y * 3) % 4 === 0 ? null : at(PELT, 0.62 - nx * 0.3 - ny * 0.25 - ((x * 3 + (y >> 1)) % 5 === 0 ? 0.25 : 0))));
    // the collar of its hire, round the neck under the jaw
    for (let x = 5; x < 27; x++) {
      const y = Math.round(24 + ((x + 0.5 - 16) / 11) ** 2 * 3);
      l.set(x, y, T[x < 16 ? 4 : 3]);
      l.set(x, y + 1, T[x < 16 ? 2 : 1]);
      if (x % 4 === 1) l.set(x, y, COIN[2]);
    }
    l.rect(15, 26, 2, 2, STEEL[3]);
    l.set(16, 27, STEEL[1]);
  });
  layer(p, (l) => {
    for (const s of [-1, 1]) {
      const X = (x: number) => (s < 0 ? x : 31 - x);
      l.poly([[X(7), 10], [X(9), 1], [X(14), 7]], (x) => at(PELT, s < 0 ? 0.8 : 0.45 - x * 0));
      l.line(X(9), 4, X(10), 7, R.hide[1]);
      // the cheek ruff, tufted
      for (let y = 12; y < 21; y++) l.set(X(7 + (y % 3 === 0 ? 0 : 1)), y, at(PELT, s < 0 ? 0.55 : 0.3));
    }
    l.ellipse(16, 13, 7.6, 6.6, (x, y, nx, ny) => at(PELT, 0.8 - nx * 0.35 - ny * 0.25));
    for (const x of [10, 11, 12, 13, 18, 19, 20, 21]) l.set(x, 10, PELT[1]);
    l.set(11, 12, FIRE[2]);
    l.set(12, 12, HOLLOW);
    l.set(19, 12, HOLLOW);
    l.set(20, 12, FIRE[1]);
    l.set(11, 11, PELT[1]);
    l.set(20, 11, PELT[1]);
    // the muzzle, grizzled grey, the nose, the snarl
    l.ellipse(16, 17.5, 4.2, 5, (x, y, nx, ny) => at(R.cloth, 0.75 - nx * 0.4 - ny * 0.3));
    l.rect(14, 14, 4, 2, HOLLOW);
    l.set(14, 14, R.dark[3]);
    l.line(12, 19, 19, 19, HOLLOW);
    for (let x = 13; x < 19; x++) l.set(x, 20, x === 13 || x === 18 ? R.bone[3] : R.bone[1]);
    l.set(13, 21, R.bone[2]);
    l.set(18, 21, R.bone[2]);
    l.rect(14, 21, 4, 1, MADDER[3]);
    l.rect(13, 22, 6, 1, PELT[2]);
  });
}

/** A hired hill troll: hunched grey shoulders, a low brow, tusks, a team rag knotted at its throat, its club. */
function troll(p: Pix) {
  layer(p, (l) => {
    // the club over its shoulder: a branch thickening to a knotted head
    rod(l, 22, 31, 26, 8, R.wood, 3);
    l.ellipse(27.5, 5, 3.6, 4.4, (x, y, nx, ny) => at(R.wood, 0.75 - nx * 0.4 - ny * 0.3));
    for (const [x, y] of [[26, 3], [29, 6], [27, 7], [24, 17]]) l.set(x, y, R.wood[0]);
  });
  layer(p, (l) => {
    l.ellipse(16, 31, 16.5, 14, (x, y, nx, ny) => at(HIDE, 0.72 - nx * 0.35 - ny * 0.35));
    // the hunch's folds of hide
    for (const [x0, y0] of [[6, 22], [24, 23], [9, 27]]) l.line(x0, y0, x0 + 3, y0 + 1, HIDE[1]);
    // a strap across the chest, its ring
    rod(l, 4, 31, 25, 19, LEATHER, 2);
    l.rect(14, 24, 2, 2, STEEL[3]);
    // the team rag knotted at the throat, its ends hanging in tatters
    for (let x = 9; x < 24; x++) {
      l.set(x, 20, T[x < 16 ? 4 : 3]);
      l.set(x, 21, T[x < 16 ? 2 : 1]);
    }
    for (const [x, n] of [[18, 5], [19, 3], [20, 6], [21, 4]]) for (let j = 0; j < n; j++) l.set(x, 22 + j, T[j < 2 ? 3 : 1]);
  });
  layer(p, (l) => {
    for (const s of [-1, 1]) {
      const X = (x: number) => (s < 0 ? x : 31 - x);
      l.poly([[X(6), 9], [X(9), 10], [X(9), 13]], HIDE[s < 0 ? 3 : 1]);
    }
    l.ellipse(16, 13.5, 7, 7, (x, y, nx, ny) => at(HIDE, 0.8 - nx * 0.35 - ny * 0.2));
    // the heavy brow, deep-set amber eyes under it
    for (let x = 9; x < 23; x++) {
      l.set(x, 9, at(HIDE, 0.95 - (x - 16) * 0.04));
      l.set(x, 10, at(HIDE, 0.45 - (x - 16) * 0.04));
    }
    for (const [x, e] of [[12, 2], [19, 1]]) {
      l.set(x - 1, 11, HOLLOW);
      l.set(x, 11, FIRE[e]);
      l.set(x + 1, 11, HOLLOW);
    }
    // a broad flat nose, a jutting underbite, tusks up from the lower jaw
    l.rect(14, 12, 4, 3, HIDE[3]);
    l.set(14, 12, HIDE[4]);
    l.set(14, 14, HOLLOW);
    l.set(17, 14, HOLLOW);
    l.ellipse(16, 18.5, 6, 2.6, (x, y, nx) => at(HIDE, 0.6 - nx * 0.35));
    l.line(11, 17, 20, 17, HOLLOW);
    for (const x of [11, 20]) {
      l.set(x, 15, R.bone[2]);
      l.set(x, 16, R.bone[3]);
    }
    l.set(14, 17, R.bone[1]);
    l.set(17, 17, R.bone[1]);
    // lank hair over the crown
    for (const x of [12, 14, 16, 18, 20]) l.line(x, 6, x - 1 + (x & 2) / 2, 8, R.hide[0]);
    l.set(20, 13, HIDE[1]);
  });
}

const BEASTS: Partial<Record<UnitKey, (p: Pix) => void>> = { warg, troll };

// ---------------------------------------------------------------------------
// The roster: each key's man (its squad's lead)

const MEN: Partial<Record<UnitKey, Man>> = {
  // (each key's man is one of its field figures, chosen so no two units share a hat: companiesUnits.ts)
  // a Pikeneer in his felt cap and madder coat, his pike far over him and stakes on his back
  worker: { hat: cap(SACK, R.dark), shade: 13, coat: MADDER, patch: OCHRE, beard: 'stubble', back: stakes, front: pike },
  // the Trifleman in the slouch hat with its feather, a drab coat, his handgun at the port
  melee: { hat: slouch, shade: 13, coat: DRAB, patch: MADDER, patchX: 8, beard: 'full', front: (l) => (flask(l), handgun(l)) },
  // the arbalester in his sallet, framed by the pavise on his back, the crossbow shouldered
  ranged: { hat: (l) => sallet(l), shade: 12, coat: OCHRE, patch: MADDER, beard: 'moustache', back: pavise, front: crossbow },
  // the Ribald Gun's hooded crewman behind its barrels' mouths
  ribald: { hat: hood(DRAB), shade: 14,
 coat: OCHRE, patch: DRAB, patchX: 8, beard: 'stubble', front: ribald },
  // the Powder Cart's gunner, his linstock smouldering, the gun's mouth beside him
  siege: { hat: (l) => kettle(l), shade: 13, coat: MADDER, patch: DRAB, beard: 'moustache', hair: R.cloth, back: smoke, front: (l) => (linstock(l), muzzle(l)) },
  // the Petardier in his crested morion, his charge held high, its fuse lit
  sapper: { hat: (l) => morion(l), shade: 13, coat: OCHRE, patch: MADDER, patchX: 8, beard: 'full', front: petard },
  // the Outrider in a madder cap, petronel upright, his dun's head before him
  cavalry: { hat: cap(MADDER, R.dark), shade: 13, coat: OCHRE, patch: DRAB, beard: 'moustache', front: (l) => (petronel(l), horse(l)) },

  // the Tallyman: tall hat, spectacles, a grey beard, the side's stole, his ledger and his pennant
  caster: { hat: tall, shade: 12, coat: R.dark, beard: 'full', hair: R.cloth, noSash: true, dress: stole, back: tallyStaff, front: ledger, marks: spectacles },
  // Captain Nell Fourteen-Shares: plumed hat pinned with a coin, long dark hair, breastplate and tabard, sabre up
  captain: { hat: captainHat, shade: 13, coat: OCHRE, noSash: true, dress: breastplate, hairBack: nellHair, front: sabre, marks: nellMarks },
  // the Lairbreaker under a troll's skull, a warg's pelt on his shoulders, his cleaver up
  lairbreaker: { hat: skull, shade: 14, coat: LEATHER, beard: 'stubble', dress: (l) => (mantle(l), sash(l, 5, 23.5, 24)), front: cleaver, marks: scar },
  // the Hired Drake's rider, a team plume on his kettle hat, the drake's wings and head about him
  air: { hat: (l) => (kettle(l), plume(l)), shade: 13, coat: DRAB, patch: MADDER, back: wings, front: drake },
  // the Spyglass Balloon's observer in his basket under the envelope, his glass to his eye
  scout: { hat: (l) => kettle(l), shade: 13, coat: OCHRE, patch: DRAB, beard: 'moustache', dy: 3, back: balloon, front: (l) => (basket(l), spyglass(l)) },
};

function paint(m: Man): Pix {
  const p = new Pix(32, 32);
  // (the man's own layers sit `dy` lower; his gear is placed in the frame's coordinates)
  const man = (f: Paint) => layer(p, (l) => ((l.oy = m.dy ?? 0), f(l)));
  if (m.back) layer(p, m.back);
  man((l) => {
    coat(l, m);
    m.dress?.(l);
  });
  if (m.hairBack) man(m.hairBack);
  man((l) => {
    head(l, m);
    m.marks?.(l);
  });
  man(m.hat);

  if (m.front) layer(p, m.front);
  return p;
}

/** The breath: the man a pixel up, the coat's hem carried down to the frame's edge. */
function breathe(p: Pix): Pix {
  const q = new Pix(p.w, p.h);
  q.px.set(p.px.subarray(p.w));
  q.px.set(p.px.subarray((p.h - 1) * p.w), (p.h - 1) * p.w);
  return q;
}

const cache = new Map<UnitKey, Pix[] | null>();

/** Rest and a breath for a unit, or null where it has no bust of its own. */

export function companyBust(key: UnitKey): Pix[] | null {
  let out = cache.get(key);
  if (out === undefined) {
    const m = MEN[key],
      b = BEASTS[key];
    let rest = m ? paint(m) : null;
    if (b) b((rest = new Pix(32, 32)));
    out = rest ? [rest, breathe(rest)] : null;
    cache.set(key, out);
  }
  return out;
}
