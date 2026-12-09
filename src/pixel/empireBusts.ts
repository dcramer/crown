/**
 * The Empire of Ages' HUD busts (src/pixel/busts.ts): each unit's head and shoulders at 32×32, painted natively in
 * the kit its doll wears (empireUnits.ts), one bust per look, so the line's helm and the archer's hat step up with
 * the Ages as the field figures do. Cut from the 13 rows of a doll's head, they were 16 pixels wide enlarged four
 * times: a hood, a helm and a sack all read as one blob. The people's mark is on every man: the white surcoat and
 * the side's cross (the dye in its darker steps, under the white). Each mass is its own inked layer, lit from the upper left.
 */
import type { UnitKey } from '../core/defs';
import { Pix } from './Pix';
import { TEAM_KEY } from './palette';
import { R } from './doll';
import { layer } from './frames/kit';
import {
  BAY, BLUED, BLUED_RIM, BURLAP, CAP, CUDGEL, FAWN, GLOW, GREYHAIR, HABIT, HAIR, HOOD, IRON_FACE, JERKIN,
  LAMP, LEVY, MAIL, PLATE, QUILT, ROPE, SLATE, STRAW, SURCOAT, TAR, TOPS, WHITE,
} from './empireUnits';

type Ramp = readonly number[];
type Paint = (l: Pix) => void;

const T = TEAM_KEY;
const S = R.skin;
const HOLLOW = R.dark[0];
const EYE = R.bone[0];
const STEEL = R.steel;
const GOLD = R.gold;
const WOOD = R.wood;

/** A ramp's step for a light 0..1, banded: Scale2x/3x round the steps, a dither reads as grit. */
const at = (r: Ramp, v: number) => r[Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1))))];

/** A rod `w` wide, its left column lit: a haft, a blade, a stave. */
function rod(l: Pix, x0: number, y0: number, x1: number, y1: number, r: Ramp, w = 2) {
  for (let i = 0; i < w; i++) l.line(x0 + i, y0, x1 + i, y1, at(r, w < 2 ? 0.6 : 0.9 - (i / (w - 1)) * 0.65));
}

/** A fist round a haft, knuckles lit from the left. */
function fist(l: Pix, x: number, y: number, r: Ramp = S) {
  l.rect(x, y, 4, 3, r[1]);
  l.rect(x, y, 3, 1, r[2]);
  l.set(x, y, r[3]);
  l.rect(x + 1, y + 2, 3, 1, r[0]);
  l.set(x + 3, y + 1, r[0]);
  l.set(x + 1, y + 1, r[2]);
}

// ---------------------------------------------------------------------------
// The man: shoulders in the people's white, a face, a hat

interface Man {
  /** Sleeves and shoulders. */
  sleeve: Ramp;
  /** The panel down his front: the surcoat's white (with the side's cross) unless `jack`. */
  chest?: Ramp;
  /** One stuff, no surcoat (the Sapper's dyed jack). */
  jack?: boolean;
  /** Over the shoulders, under the head: pauldrons, a hood's collar, a cape. */
  dress?: Paint;
  /** A coif framing the face, down onto the shoulders. */
  coif?: Ramp;
  /** A helm closed over the face: no face drawn. */
  closed?: boolean;
  /** Face rows down to this sit in the hat's shadow. */
  shade: number;
  beard?: 'full' | 'stubble';
  hair?: Ramp;
  /** A gentler face: no hard brow, the lips a step lighter. */
  soft?: boolean;
  hat: Paint;
  /** Behind everything: a sack, a stave, a plume's tail. */
  back?: Paint;
  /** In front of everything: the weapon and the hand on it, a shield, a horse's head. */
  front?: Paint;
  /** After the features: grey temples, a tonsure's fringe. */
  marks?: Paint;
}

const EY = 15;
/** The face's oval: its normal across (−1 lit … 1), or null outside. */
const face = (x: number, y: number) => {
  const nx = (x + 0.5 - 16) / 5,
    ny = (y + 0.5 - 15.9) / 6;
  const k = ny > 0.15 ? 1 - (ny - 0.15) * 0.55 : 1;
  return (nx / k) ** 2 + ny * ny <= 1 ? nx : null;
};
const hw = (y: number) => [6.5, 9.5, 11.5, 12.8, 13.6][y - 21] ?? 14.2;

function shoulders(l: Pix, m: Man) {
  const chest = m.jack ? m.sleeve : (m.chest ?? SURCOAT);
  for (let y = 21; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) > hw(y)) continue;
      const panel = Math.abs(dx) < 6.2 && y > 21;
      let v = 0.62 - (dx / hw(y)) * 0.34 - (y - 21) * 0.02;
      if (y === 21 || Math.abs(dx) > hw(y - 1)) v += 0.22;
      // the sleeves' seam in shadow
      if (Math.abs(Math.abs(dx) - 6.6) < 0.6 && y > 23) v -= 0.35;
      l.set(x, y, at(panel ? chest : m.sleeve, v + (panel && !m.jack ? 0.12 : 0)));
    }
  if (m.jack) {
    // a quilted jack: its seams forced dark
    for (let y = 24; y < 32; y += 3) for (let x = 3; x < 29; x++) if (l.has(x, y)) l.set(x, y, at(m.sleeve, 0.1));
    return;
  }
  // the side's cross: the strip down his middle, the bar across his chest, the dye under the white
  for (let y = 22; y < 32; y++)
    for (let x = 14; x < 18; x++) l.set(x, y, T[x === 14 ? 3 : x === 17 ? 1 : 2]);
  for (let y = 24; y < 26; y++)
    for (let x = 10; x < 22; x++) if (x < 14 || x > 17) l.set(x, y, T[y === 24 ? (x < 16 ? 3 : 2) : 1]);
}

/** The throat: shadowed under the jaw. */
function neck(l: Pix) {
  for (let y = 19; y < 23; y++) for (let x = 13; x < 19; x++) l.set(x, y, y < 21 ? S[0] : x < 15 ? S[1] : S[0]);
}

/** A close coif round the face and down over the shoulders' top: linen, mail or dark wool. */
function coif(l: Pix, r: Ramp, mail = false) {
  l.ellipse(16, 15, 7.6, 8.6, (x, y, nx, ny) => {
    if (face(x, y) !== null && y > 10) return null;
    let v = 0.78 - nx * 0.4 - ny * 0.15;
    if (mail && (x + (y >> 1) * 2) % 3 === 0 && y & 1) v -= 0.4;
    return at(r, v);
  });
  // its cape on the shoulders
  for (let y = 21; y < 25; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) > 8.5 + (y - 21) * 0.9) continue;
      let v = 0.7 - dx * 0.035 - (y - 21) * 0.08;
      if (mail && (x + (y >> 1) * 2) % 3 === 0 && y & 1) v -= 0.4;
      l.set(x, y, at(r, v));
    }
}

function head(l: Pix, m: Man) {
  const hair = m.hair ?? HAIR;
  for (const [x, a, b, c] of [[10, 2, 1, 0], [21, 1, 0, 0]])
    if (!m.coif) {
      l.set(x, EY, S[a]);
      l.set(x, EY + 1, S[b]);
      l.set(x, EY + 2, S[c]);
    }
  for (let y = 9; y < 23; y++)
    for (let x = 10; x < 22; x++) {
      const nx = face(x, y);
      if (nx === null) continue;
      let v = 0.7 - nx * 0.45 - Math.max(0, (y - 16) / 6) * 0.2;
      if (y <= m.shade) v -= 0.4;
      if (m.beard === 'stubble' && y >= EY + 3 && Math.abs(nx) > 0.35 - (y - EY - 3) * 0.2) v -= 0.3;
      l.set(x, y, at(S, v));
    }
  const lit = EY > m.shade;
  if (!m.soft) for (const x of [12, 13, 18, 19]) l.set(x, EY - 1, hair[0]);
  else {
    l.set(12, EY - 1, hair[1]);
    l.set(19, EY - 1, hair[0]);
  }
  l.set(12, EY, HOLLOW);
  l.set(13, EY, lit ? EYE : S[1]);
  l.set(18, EY, HOLLOW);
  l.set(19, EY, lit ? EYE : S[0]);
  l.set(15, EY + 1, S[3]);
  l.set(15, EY + 2, S[2]);
  l.set(16, EY + 2, S[0]);
  l.set(15, EY + 3, S[1]);
  l.set(16, EY + 3, S[0]);
  l.set(12, EY + 2, S[3]);
  l.set(19, EY + 2, S[0]);
  const my = EY + 4;
  for (let x = 14; x < 18; x++) l.set(x, my, m.soft ? 0x7a4a3c : 0x4a2e24);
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
    for (let x = 13; x < 19; x++) l.set(x, my - 1, at(hair, x < 16 ? 0.75 : 0.4));
  }
}

// ---------------------------------------------------------------------------
// Hats and helms

/** The Villein's straw hat: the widest thing about him, its brim drooping at the ends, the side's band on its crown. */
const straw: Paint = (l) => {
  l.ellipse(16, 8.5, 6, 4.2, (x, y, nx, ny) => (y > 9 ? null : at(STRAW, 0.85 - nx * 0.4 - ny * 0.2)));
  for (let x = 10; x < 22; x++) {
    l.set(x, 8, T[x < 14 ? 3 : x < 19 ? 2 : 1]);
    l.set(x, 9, T[x < 14 ? 2 : 1]);
  }
  for (let x = 0; x < 32; x++) {
    const dx = x + 0.5 - 16,
      droop = Math.max(0, Math.round((Math.abs(dx) - 9) * 0.3));
    l.set(x, 10 + droop, at(STRAW, 0.95 - (dx / 16) * 0.45 - (x % 3 === 0 ? 0.15 : 0)));
    l.set(x, 11 + droop, at(STRAW, 0.35 - (dx / 16) * 0.2));
  }
  // the woven crown's glint
  l.set(12, 6, STRAW[3]);
  l.set(13, 5, STRAW[3]);
};

/** The Militia's peaked leather cap, its point the line's. */
const peaked: Paint = (l) => {
  l.poly([[16, 1], [24, 12], [8, 12]], (x, y) => at(CAP, 0.85 - (x + 0.5 - 16) * 0.06 - (y - 1) * 0.025));
  for (let x = 8; x < 24; x++) l.set(x, 11, at(CAP, 0.35 - (x - 16) * 0.03));
  for (let y = 3; y < 11; y++) l.set(16, y, CAP[0]);
  l.set(14, 5, CAP[3]);
  l.set(13, 7, CAP[3]);
};

/** The kettle helm: a ridged steel crown over a broad brim angled down. */
const kettle =
  (r: Ramp = STEEL): Paint =>
  (l) => {
    l.ellipse(16, 10, 6.4, 7.4, (x, y, nx, ny) => (y > 9 ? null : at(r, 0.78 - nx * 0.42 - ny * 0.15)));
    for (let y = 3; y < 10; y++) {
      l.set(16, y, r[3]);
      l.set(17, y, r[1]);
    }
    for (let x = 2; x < 30; x++) {
      const dx = x + 0.5 - 16,
        down = Math.abs(dx) > 10 ? 1 : 0;
      l.set(x, 10 + down, at(r, 0.85 - (dx / 14) * 0.4));
      l.set(x, 11 + down, at(r, 0.3 - (dx / 14) * 0.2));
    }
    l.set(12, 5, r[3]);
    l.set(11, 6, r[3]);
  };

/** The great helm: a flat-topped steel pot closed over the face, its slit dark, a gilt cross below it, a crest. */
const greatHelm =
  (crest: Paint | null): Paint =>
  (l) => {
    for (let y = 5; y < 22; y++)
      for (let x = 9; x < 23; x++) {
        const dx = x + 0.5 - 16;
        if (y > 18 && Math.abs(dx) > 6 - (y - 18)) continue;
        let v = 0.85 - (dx / 7) * 0.45 - (y - 5) * 0.01;
        if (y === 5) v += 0.1;
        // the riveted band round the brow
        if (y === 8) v -= 0.25;
        l.set(x, y, at(STEEL, v));
      }
    // the eye slit, a breath of the eyes in it
    for (let x = 10; x < 22; x++) {
      l.set(x, 12, HOLLOW);
      l.set(x, 13, x < 16 ? R.dark[1] : HOLLOW);
    }
    l.set(15, 13, R.dark[0]);
    // the gilt cross down the face
    for (let y = 14; y < 20; y++) l.set(15, y, GOLD[y < 16 ? 3 : 2]), l.set(16, y, GOLD[1]);
    for (let x = 13; x < 19; x++) l.set(x, 15, GOLD[x < 16 ? 3 : 1]);
    // breaths, punched in the right cheek
    for (const [x, y] of [[19, 16], [20, 17], [19, 18]]) l.set(x, y, HOLLOW);
    crest?.(l);
  };
const gilt: Paint = (l) => {
  l.rect(15, 1, 2, 4, GOLD[2]);
  l.rect(15, 1, 1, 4, GOLD[3]);
  l.rect(13, 3, 6, 2, GOLD[1]);
  l.set(13, 3, GOLD[3]);
};

/** The armet: a rounded helm, its visor drawn to a point, a plume in a gilt socket. */
const armet =
  (top: Paint): Paint =>
  (l) => {
    top(l);
    l.ellipse(16, 12.5, 6.8, 8.2, (x, y, nx, ny) => (y > 20 ? null : at(PLATE, 0.82 - nx * 0.42 - ny * 0.15)));
    // the visor's beak and its sights
    for (let y = 13; y < 21; y++) {
      const w = Math.max(0, 6 - Math.abs(y - 15) * 0.9);
      for (let x = Math.round(16 - w); x < Math.round(16 + w); x++) l.set(x, y, at(PLATE, x < 16 ? 0.7 : 0.35));
    }
    for (let x = 11; x < 21; x++) l.set(x, 12, x === 16 ? PLATE[1] : HOLLOW);
    l.set(16, 13, PLATE[3]);
    for (let y = 14; y < 20; y++) l.set(16, y, PLATE[3]);
    // the gilt socket
    l.rect(15, 3, 2, 2, GOLD[2]);
    l.set(15, 3, GOLD[3]);
    l.set(12, 7, PLATE[3]);
    l.set(11, 8, PLATE[3]);
  };
/** A tall white plume curling back. */
const plume: Paint = (l) => {
  for (let i = 0; i < 10; i++) {
    const y = 4 - Math.round(Math.sin((i / 9) * 2.6) * 3.5) + Math.round(i * 0.35),
      x = 16 + i;
    l.rect(x, y - 1, 2, 3, at(WHITE, 0.95 - i * 0.07));
    l.set(x, y + 2, WHITE[0]);
  }
  l.rect(14, 1, 3, 3, WHITE[3]);
};
/** The Paladin's sun: a gilt disc and its rays. */
const sun: Paint = (l) => {
  l.ellipse(16, 3, 2.6, 2.6, (x, y, nx, ny) => at(GLOW, 0.85 - nx * 0.3 - ny * 0.3));
  for (const [x, y] of [[16, 0], [11, 3], [21, 3], [12, 0], [20, 0], [12, 6], [20, 6]]) l.set(x, y, GOLD[3]);
  l.set(13, 1, GOLD[2]);
  l.set(19, 1, GOLD[2]);
};

/** The archer's dark hood, its tip up and back. */
const archerHood: Paint = (l) => {
  // the liripipe, out behind the crown
  l.poly([[18, 3], [27, 1], [28, 3], [22, 8]], (x, y) => at(HOOD, 0.55 - (x - 18) * 0.04));
  for (let y = 3; y < 25; y++)
    for (let x = 4; x < 28; x++) {
      const dx = x + 0.5 - 16;
      const w = y < 13 ? 8.4 * Math.sqrt(Math.max(0, 1 - ((13 - y) / 10.5) ** 2)) : y < 19 ? 8.4 : y < 23 ? 8.4 + (y - 19) * 0.9 : -1;
      if (Math.abs(dx) > w || (y > 10 && face(x, y) !== null)) continue;
      const fold = Math.abs(Math.abs(dx) - 6.5) < 0.6 && y > 12 && y < 21;
      l.set(x, y, at(HOOD, 0.95 - (dx / 9) * 0.45 - (y - 3) * 0.012 - (fold ? 0.35 : 0)));
    }
  l.set(14, 4, HOOD[3]);
  l.set(13, 5, HOOD[3]);
};
/** The Castle archer's iron skullcap. */
const skullcap: Paint = (l) => {
  l.ellipse(16, 11, 7.4, 6.6, (x, y, nx, ny) => (y > 10 ? null : at(R.iron, 0.85 - nx * 0.45 - ny * 0.15)));
  for (let x = 9; x < 24; x++) l.set(x, 10, at(R.iron, 0.4 - (x - 16) * 0.04));
  for (let y = 5; y < 10; y++) l.set(16, y, R.iron[0]);
  l.set(12, 6, R.iron[3]);
  l.set(12, 7, R.iron[3]);
};
/** The Imperious archer's brimmed sallet, a gilt finial on its crown. */
const sallet: Paint = (l) => {
  l.ellipse(16, 10, 6.6, 7.2, (x, y, nx, ny) => (y > 10 ? null : at(STEEL, 0.8 - nx * 0.42 - ny * 0.15)));
  for (let x = 5; x < 28; x++) {
    const dx = x + 0.5 - 16;
    // the brim, its tail longer behind (right)
    l.set(x, 10 + (dx > 7 ? 1 : 0), at(STEEL, 0.85 - (dx / 12) * 0.4));
    l.set(x, 11 + (dx > 7 ? 1 : 0), at(STEEL, 0.3 - (dx / 12) * 0.2));
  }
  l.rect(15, 1, 2, 2, GOLD[2]);
  l.set(15, 1, GOLD[3]);
  l.set(12, 5, STEEL[3]);
  l.set(11, 6, STEEL[3]);
};
/** The Longbowman's tall-crowned, narrow-brimmed felt hat. */
const tallHat: Paint = (l) => {
  for (let y = 1; y < 10; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16,
        w = 4.4 + y * 0.28;
      if (Math.abs(dx) <= w) l.set(x, y, at(CAP, 0.8 - (dx / w) * 0.42 - y * 0.015));
    }
  for (let x = 6; x < 27; x++) {
    const dx = x + 0.5 - 16;
    l.set(x, 10, at(CAP, 0.85 - (dx / 10) * 0.4));
    l.set(x, 11, at(CAP, 0.3 - (dx / 10) * 0.2));
  }
  for (let x = 11; x < 22; x++) l.set(x, 9, HOOD[1]);
  l.set(13, 3, CAP[3]);
  l.set(13, 4, CAP[3]);
};
/** The Scout's open nasal helm: a steel cone, its nose guard down the face. */
const nasal: Paint = (l) => {
  l.poly([[16, 1], [23.5, 11], [8.5, 11]], (x, y) => at(STEEL, 0.88 - (x + 0.5 - 16) * 0.07 - (y - 1) * 0.02));
  for (let x = 9; x < 23; x++) l.set(x, 10, at(STEEL, 0.4 - (x - 16) * 0.04));
  for (let y = 11; y < 18; y++) {
    l.set(15, y, STEEL[3]);
    l.set(16, y, STEEL[1]);
  }
  l.set(13, 5, STEEL[3]);
};
/** Dame Isolde's open bascinet, the great white plume streaming back from it. */
const isoldeHelm: Paint = (l) => {
  l.ellipse(16, 11.5, 6.8, 7.6, (x, y, nx, ny) => (y > 11 || (y > 9 && face(x, y) !== null) ? null : at(STEEL, 0.75 - nx * 0.45 - ny * 0.2)));
  for (let x = 9; x < 23; x++) l.set(x, 10, at(STEEL, 0.3 - (x - 16) * 0.03)), l.set(x, 11, R.iron[0]);
  for (let y = 5; y < 10; y++) l.set(16, y, STEEL[1]);
  l.rect(15, 3, 2, 2, GOLD[2]);
  l.set(15, 3, GOLD[3]);
  l.set(12, 6, STEEL[3]);
  l.set(12, 7, STEEL[3]);
};
/** Isolde's great white plume, behind her helm: up from the crest and streaming back over her left shoulder (her sword is in her right), its feathers notched. */
const isoldePlume: Paint = (l) => {
  for (let i = 0; i < 16; i++) {
    const x = 15 - i,
      y = Math.round(2 - Math.sin((i / 15) * 2.4) * 2 + Math.pow(i / 15, 2) * 14),
      th = Math.max(2, Math.round(4 - i * 0.15));
    for (let k = 0; k < th; k++) l.set(x, y + k, at(WHITE, (k === 0 ? 1 : k === th - 1 ? 0.2 : 0.6) - i * 0.02 - (i % 3 === 2 && k === th - 1 ? 0.3 : 0)));
  }
};
/** The Sapper's leather cap. */
const leatherCap: Paint = (l) => {
  l.ellipse(16, 10, 7.2, 5.6, (x, y, nx, ny) => (y > 10 ? null : at(CAP, 0.82 - nx * 0.42 - ny * 0.15)));
  for (let x = 9; x < 24; x++) l.set(x, 10, at(CAP, 0.35 - (x - 16) * 0.03));
  l.set(16, 5, CAP[0]);
  l.set(16, 6, CAP[0]);
  l.set(12, 6, CAP[3]);
};
/** The Monk's tonsure: the crown bare, a ring of hair round it. */
const tonsure: Paint = (l) => {
  l.ellipse(16, 11, 6, 4.5, (x, y, nx, ny) => (y > 11 ? null : at(S, 0.85 - nx * 0.42 - ny * 0.15)));
  for (let x = 9; x < 23; x++) {
    const dx = x + 0.5 - 16;
    l.set(x, 11, at(HAIR, 0.7 - dx * 0.05));
    if (Math.abs(dx) > 5) l.set(x, 12, at(HAIR, 0.5 - dx * 0.05)), l.set(x, 13, at(HAIR, 0.4 - dx * 0.05));
  }
  l.set(13, 8, S[3]);
};

// ---------------------------------------------------------------------------
// Dress: what lies over the shoulders

/** Plate pauldrons over each shoulder. */
const pauldrons =
  (r: Ramp): Paint =>
  (l) => {
    for (const s of [-1, 1]) {
      const cx = 16 + s * 10.5;
      l.ellipse(cx, 24, 5.2, 3.8, (x, y, nx, ny) => (y > 26 ? null : at(r, 0.62 - nx * 0.35 - ny * 0.3 - (s > 0 ? 0.25 : 0))));
      for (let x = Math.round(cx - 5); x < Math.round(cx + 5); x++) l.set(x, 26, at(r, 0.15)), l.set(x, 27, at(r, 0.45 - (s > 0 ? 0.25 : 0)));
      l.set(Math.round(cx - 2), 22, r[3]);
    }
  };
/** A gilt gorget at the throat. */
const gorget: Paint = (l) => {
  for (let x = 11; x < 21; x++) {
    l.set(x, 20, at(GOLD, 0.85 - (x - 16) * 0.06));
    l.set(x, 21, at(GOLD, 0.45 - (x - 16) * 0.05));
  }
};
/** The archer's dark hood: its cape over his shoulders. */
const hoodCape: Paint = (l) => {
  for (let y = 21; y < 25; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - 16;
      if (Math.abs(dx) <= 8.4 + (y - 19) * 0.9) l.set(x, y, at(HOOD, 0.75 - dx * 0.035 - (y - 21) * 0.08));
    }
};
/** The Monk's hood, fallen back on his shoulders round his neck. */
const fallenHood: Paint = (l) => {
  l.ellipse(16, 21.5, 9.5, 3.6, (x, y, nx, ny) => at(HABIT, 0.8 - nx * 0.35 - ny * 0.35));
  for (let x = 12; x < 21; x++) l.set(x, 21, HABIT[0]);
};
/** Isolde's white cape, edged in gold, over her plate. */
const cape: Paint = (l) => {
  for (const s of [-1, 1])
    for (let y = 22; y < 32; y++)
      for (let k = 0; k < 4; k++) {
        const x = s < 0 ? 2 + k - Math.round((y - 22) * 0.2) : 29 - k + Math.round((y - 22) * 0.2);
        l.set(x, y, k === 3 ? GOLD[s < 0 ? 3 : 1] : k === 2 ? SLATE[s < 0 ? 2 : 0] : at(WHITE, (s < 0 ? 0.8 : 0.4) - (y - 22) * 0.02));
      }
  // the dark lining where it turns at the shoulder
  for (let x = 5; x < 9; x++) l.set(x, 22, SLATE[2]);
  for (let x = 23; x < 27; x++) l.set(x, 22, SLATE[0]);
};

// ---------------------------------------------------------------------------
// Gear

/** A kite shield's upper half in the lower left: its face and rim, a boss. */
const kite =
  (face: Ramp, rim: Ramp, pale = false): Paint =>
  (l) => {
    l.poly([[0, 22], [11, 22], [11, 28], [7, 32], [0, 32]], (x, y) => {
      const edge = y === 22 || x === 10 || (y > 27 && x + (y - 28) === 10);
      if (edge) return at(rim, x < 5 ? 0.9 : 0.5);
      if (pale && x > 3 && x < 7) return T[x === 4 ? 3 : 2];
      return at(face, 0.75 - x * 0.03 - (y - 22) * 0.04 - (x % 4 === 0 && !pale ? 0.25 : 0));
    });
    l.set(5, 26, rim[3]);
  };
/** The Militia's pale knotted cudgel, up past his right shoulder. */
const club: Paint = (l) => {
  rod(l, 22, 31, 26, 11, CUDGEL, 3);
  l.ellipse(27, 8, 3, 3.8, (x, y, nx, ny) => at(CUDGEL, 0.85 - nx * 0.4 - ny * 0.25));
  for (const [x, y] of [[26, 6], [28, 9], [24, 18]]) l.set(x, y, CUDGEL[0]);
  fist(l, 22, 24);
};
/** A sword held up, point high: arming sword, long sword or the Imperious Age's absurd blade. */
const sword =
  (top: number, w = 2): Paint =>
  (l) => {
    rod(l, 25, top + 2, 25, 26, STEEL, w);
    l.set(25, top + 1, STEEL[3]);
    if (w > 2) l.set(26, top + 1, STEEL[2]);
    l.set(25 + (w > 2 ? 1 : 0), top, STEEL[3]);
    // the fuller, the cross-guard, the grip
    for (let y = top + 4; y < 23; y++) l.set(26, y, STEEL[1]);
    for (let x = 21; x < 31; x++) l.set(x, 26, at(GOLD, x < 25 ? 0.95 : 0.45));
    fist(l, 24, 27);
  };
/** A recurve bow held clear of him on the left, the arrow nocked. */
const recurve: Paint = (l) => {
  for (let y = 2; y < 32; y++) {
    const t = (y - 17) / 15,
      x = Math.round(6 - (1 - t * t) * 3 + (Math.abs(t) > 0.85 ? (Math.abs(t) - 0.85) * 12 : 0));
    l.set(x, y, WOOD[2]);
    l.set(x + 1, y, WOOD[0]);
  }
  l.line(7, 3, 7, 31, R.bone[0]);
  fist(l, 1, 16);
};
/** The Longbowman's dark yew stave, taller than he is. */
const stave: Paint = (l) => {
  rod(l, 4, 0, 4, 31, [0x3a2a1c, 0x5a4028, 0x7a5a38], 2);
  l.line(6, 1, 6, 31, R.bone[0]);
  fist(l, 2, 17);
};
/** The crossbow up at his shoulder, its steel prod across. */
const crossbow: Paint = (l) => {
  rod(l, 24, 8, 25, 31, WOOD, 3);
  for (let x = 17; x < 32; x++) {
    const y = 9 + Math.round(((x - 24.5) / 7) ** 2 * 4);
    l.set(x, y, at(STEEL, x < 25 ? 0.95 : 0.55));
    l.set(x, y + 1, STEEL[0]);
  }
  l.line(18, 14, 24, 17, R.bone[1]);
  l.line(31, 14, 26, 17, R.bone[1]);
  l.rect(24, 6, 2, 2, STEEL[3]);
  fist(l, 23, 25);
};
/** The Monk's crook, its hook over his head, the dim lamp hung from it. */
const crook: Paint = (l) => {
  rod(l, 25, 6, 25, 31, WOOD, 2);
  for (const [x, y] of [[25, 5], [25, 4], [26, 3], [27, 2], [28, 2], [29, 3], [30, 4], [30, 5], [29, 6]]) {
    l.set(x, y, WOOD[2]);
    l.set(x, y + 1, l.has(x, y + 1) ? WOOD[2] : WOOD[0]);
  }
  l.rect(28, 8, 3, 4, LAMP[2]);
  l.set(28, 8, LAMP[3]);
  l.set(29, 10, GLOW[3]);
  fist(l, 24, 24);
};
/** The relic on his back, its casket's grille lit. */
const relic: Paint = (l) => {
  // slung low behind his near shoulder on a dark strap, so it reads as carried, not floating
  l.line(6, 14, 13, 19, 0x2a1f18);
  l.line(6, 15, 13, 20, 0x2a1f18);
  l.rect(1, 15, 8, 7, GOLD[2]);
  l.rect(1, 15, 8, 1, GOLD[3]);
  l.rect(2, 17, 6, 3, GLOW[3]);
  for (let x = 2; x < 8; x += 2) l.rect(x, 17, 1, 3, GOLD[1]);
  l.rect(4, 13, 2, 2, GOLD[3]);
};
/** The Hymn's ring of light over his tonsure. */
const halo: Paint = (l) => {
  l.ellipse(16, 4.5, 7, 2.2, (x, y, nx, ny) => (nx * nx + ny * ny < 0.4 ? null : at(GLOW, 0.9 - nx * 0.3 - ny * 0.3)));
};

/** The Villein's sack over his shoulder, turnip tops out of its mouth and the mattock's haft lashed to it. */
const sack: Paint = (l) => {
  // the mattock's head out over the sack
  rod(l, 9, 4, 3, 20, WOOD, 2);
  l.rect(6, 2, 7, 2, STEEL[1]);
  l.rect(6, 2, 7, 1, STEEL[2]);
  l.set(12, 4, STEEL[1]);
  l.ellipse(5.5, 17, 6, 7.5, (x, y, nx, ny) => at(BURLAP, 0.82 - nx * 0.38 - ny * 0.3 - ((x * 3 + y) % 5 === 0 ? 0.2 : 0)));
  // its neck tied off with rope, the tops spilling over
  l.rect(3, 9, 5, 2, ROPE[3]);
  l.rect(3, 10, 5, 1, ROPE[1]);
  for (const [x, y] of [[3, 6], [5, 5], [7, 6], [4, 7], [6, 7]]) l.set(x, y, TOPS[3]), l.set(x, y + 1, TOPS[1]);
};

/** A horse's head before the rider, in profile, its housing in the people's white (or bare for the scout). */
const horse =
  (coat: Ramp, housing: Ramp | null): Paint =>
  (l) => {
    l.oy = 3;
    l.ox = 0;
    l.poly([[9, 9], [12, 13], [12, 19], [13, 25], [14, 32], [5, 32], [7, 27], [8, 24], [6, 25], [3, 26], [0, 25], [0, 21], [3, 18], [7, 13]], (x, y) => {
      if (x < 4 && y > 21) return at(R.dark, 0.95 - x * 0.1);
      const cx = x + 0.5 - 8.5,
        cy = y + 0.5 - 21;
      const cheek = cx * cx + cy * cy < 10 ? (cx + cy < -1 ? 0.15 : cx + cy > 2 ? -0.3 : 0) : 0;
      // the housing over the neck, behind the cheek
      if (housing && y + x * 0.4 > 26) return at(housing, 0.85 - (y - 20) * 0.03 - x * 0.02);
      return at(coat, 1.2 - (y - 9) * 0.015 - x * 0.025 + cheek);
    });
    // the mane, the eye, the browband in the side's dye
    for (let y = 12; y < (housing ? 22 : 32); y++) {
      const x = 11 + Math.round((y - 12) * 0.12);
      l.set(x, y, R.dark[(y & 1) + 1]);
      l.set(x + 1, y, R.dark[1]);
    }
    l.set(6, 16, HOLLOW);
    l.set(7, 16, HOLLOW);
    l.set(6, 17, R.bone[1]);
    for (let x = 8; x < 12; x++) l.set(x, 14, T[x < 10 ? 4 : 2]);
    // the housing's hem, dyed
    if (housing) for (let x = 0; x < 15; x++) for (let y = 0; y < 32; y++) if (Math.abs(y + x * 0.4 - 26.5) < 0.6 && l.has(x, y)) l.set(x, y, T[x < 7 ? 3 : 2]);
    l.set(1, 22, HOLLOW);
    l.line(1, 21, 6, 22, R.leather[1]);
    l.set(5, 24, GOLD[2]);
    l.line(6, 24, 14, 25, R.leather[3]);
    l.ox = l.oy = 0;
  };
/** A lance (or the scout's light spear, pennoned) upright behind his right shoulder. */
const lance =
  (pennon: boolean): Paint =>
  (l) => {
    rod(l, 25, 3, 25, 31, WOOD, 2);
    l.set(25, 2, STEEL[3]);
    l.set(25, 1, STEEL[2]);
    l.set(26, 2, STEEL[1]);
    if (pennon) l.poly([[27, 4], [32, 6], [27, 9]], (x, y) => T[y < 6 ? 3 : 2]);
    else
      for (let y = 11; y < 17; y++) {
        const w = 1 + (y - 11) * 0.6;
        for (let x = Math.round(26 - w); x < Math.round(26 + w); x++) l.set(x, y, at(STEEL, 0.85 - (x - 26 + w) * 0.12));
      }
    fist(l, 24, 24);
  };
/** Isolde's greatsword held upright before her. */
const greatsword: Paint = (l) => {
  rod(l, 24, 1, 24, 25, STEEL, 3);
  for (let y = 3; y < 24; y++) l.set(25, y, STEEL[2]);
  for (let x = 19; x < 31; x++) l.set(x, 25, at(GOLD, x < 24 ? 0.95 : 0.45));
  l.set(19, 24, GOLD[2]);
  l.set(30, 24, GOLD[1]);
  fist(l, 23, 26, PLATE);
};
/** The Powder Sapper's keg in his arms, its fuse lit. */
const keg: Paint = (l) => {
  l.ellipse(23, 26, 7, 6.5, (x, y, nx, ny) => {
    if (Math.abs(ny) > 0.55 && Math.abs(ny) < 0.8) return at(R.iron, 0.7 - nx * 0.35);
    return at(TAR, 0.95 - nx * 0.45 - ny * 0.1 - (x % 3 === 0 ? 0.2 : 0));
  });
  // a ribbon of the side's round it
  for (let x = 16; x < 31; x++) if (l.has(x, 26)) l.set(x, 26, T[x < 22 ? 3 : 2]);
  l.line(24, 19, 27, 15, ROPE[2]);
  l.set(27, 14, 0xf0c060);
  l.set(28, 13, 0xffe0a0);
  l.set(26, 13, 0xd88030);
  fist(l, 15, 24);
};

// ---------------------------------------------------------------------------
// The roster: each key's man in each of its looks (empireUnits.ts EMPIRE_LOOKS)

const LINE_SHIELD = {
  militia: kite(TAR, ROPE),
  arms: kite(IRON_FACE, STEEL),
  long: kite(BLUED, BLUED_RIM, true),
  longer: kite(BLUED, GOLD, true),
};

const MEN: Partial<Record<UnitKey, Man[]>> = {
  // the Villein: his straw hat with the side's band, the levy's linen, fawn sleeves, the sack and mattock on his shoulder
  worker: [{ sleeve: FAWN, chest: LEVY, shade: 13, beard: 'stubble', hat: straw, back: sack }],
  melee: [
    // the Militia: a peaked leather cap over a linen coif, the quilted gambeson, his cudgel, the tarred kite
    { sleeve: LEVY, chest: LEVY, jack: true, coif: LEVY, shade: 12, hat: peaked, front: (l) => (club(l), LINE_SHIELD.militia(l)) },
    // the Man-at-Arms: a kettle helm over a mail coif, the hauberk, his sword, the iron kite
    { sleeve: MAIL, chest: MAIL, jack: true, coif: MAIL, shade: 13, beard: 'stubble', hat: kettle(), front: (l) => (sword(4)(l), LINE_SHIELD.arms(l)) },
    // the Long Swordsman: the great helm and its gilt crest, the white surcoat over mail, the long sword
    { sleeve: MAIL, shade: 0, closed: true, hat: greatHelm(gilt), front: (l) => (sword(1)(l), LINE_SHIELD.long(l)) },
    // the Longer Swordsman: an armet under a white plume, a gilt gorget, plate, the absurd blade
    { sleeve: PLATE, shade: 0, closed: true, dress: (l) => (pauldrons(PLATE)(l), gorget(l)), hat: armet(plume), front: (l) => (sword(-2, 3)(l), LINE_SHIELD.longer(l)) },
  ],
  ranged: [
    // the Archer: the dark hood, tip up and back, the surcoat over the green-brown jerkin, the recurve
    { sleeve: JERKIN, shade: 12, dress: hoodCape, hat: archerHood, front: recurve },
    // the Castle's: an iron skullcap over a dark coif
    { sleeve: CAP, coif: HOOD, shade: 13, hat: skullcap, front: recurve },
    // the Imperious Age's: a brimmed steel sallet with a gilt finial, mail sleeves
    { sleeve: MAIL, coif: HOOD, shade: 13, hat: sallet, front: recurve },
    // the Crossbowman: a kettle hat over a dark coif, a padded jack's sleeves, the crossbow at his shoulder
    { sleeve: QUILT, coif: HOOD, shade: 13, beard: 'stubble', hat: kettle(), front: crossbow },
  ],
  // the Longbowman: the tall felt hat, the hood's dark collar, the yew stave
  longbow: [{ sleeve: JERKIN, shade: 13, beard: 'stubble', dress: hoodCape, hat: tallHat, front: stave }],
  caster: [0, 1, 2, 3].map((look) => ({
    // the Monk: tonsured, his hood fallen back, the habit, the scapular and its cross, his crook; the relic on his back,
    // the Hymn's ring of light over him
    sleeve: HABIT,
    chest: SURCOAT,
    shade: 0,
    hat: (l: Pix) => (tonsure(l), look & 2 ? halo(l) : undefined),
    dress: fallenHood,
    back: look & 1 ? relic : undefined,
    front: crook,
  })),
  cavalry: [
    // the Scout Cavalry: a nasal helm over a dark mail coif, a pennoned light spear, the bay bare-headed
    { sleeve: MAIL, coif: R.dark, shade: 12, beard: 'stubble', hat: nasal, back: lance(true), front: horse(BAY, null) },
    // the Knight: the great helm under its gilt crest, the lance, the bay housed in white
    { sleeve: MAIL, shade: 0, closed: true, hat: greatHelm(gilt), back: lance(false), front: horse(BAY, WHITE) },
    // the Cavalierish: plate under a white plume, the horse barded in white
    { sleeve: PLATE, shade: 0, closed: true, dress: pauldrons(PLATE), hat: armet(plume), back: lance(false), front: horse(BAY, WHITE) },
    // the Paladin: plate under the gilt sun, a gilt gorget
    { sleeve: PLATE, shade: 0, closed: true, dress: (l) => (pauldrons(PLATE)(l), gorget(l)), hat: armet(sun), back: lance(false), front: horse(BAY, WHITE) },
  ],
  // Dame Isolde: an open bascinet under the great white plume, grey at the temples, plate, the white cape, her greatsword
  lionknight: [
    {
      sleeve: PLATE,
      shade: 11,
      soft: true,
      hair: GREYHAIR,
      dress: (l) => (cape(l), pauldrons(PLATE)(l)),
      back: isoldePlume,
      hat: isoldeHelm,
      marks: (l) => {
        for (let y = 12; y < 17; y++) l.set(10, y, GREYHAIR[y & 1 ? 2 : 3]), l.set(21, y, GREYHAIR[y & 1 ? 0 : 1]);
      },
      front: greatsword,
    },
  ],
  // the Powder Sapper: a leather cap, a full beard, the side's dyed jack, his keg with its fuse lit
  sapper: [{ sleeve: [T[0], T[1], T[2], T[3]], jack: true, shade: 12, beard: 'full', hat: leatherCap, front: keg }],
};

function paint(m: Man): Pix {
  const p = new Pix(32, 32);
  if (m.back) layer(p, m.back);
  layer(p, (l) => {
    shoulders(l, m);
    if (!m.coif && !m.closed) neck(l);
  });
  if (m.dress) layer(p, m.dress);
  if (m.coif) layer(p, (l) => coif(l, m.coif!, m.coif === MAIL || m.coif === R.dark));
  if (!m.closed)
    layer(p, (l) => {
      head(l, m);
      m.marks?.(l);
    });
  layer(p, m.hat);
  if (m.front) layer(p, m.front);
  return p;
}

/** The breath: the man a pixel up, the bottom row carried down to the frame's edge. */
function breathe(p: Pix): Pix {
  const q = new Pix(p.w, p.h);
  q.px.set(p.px.subarray(p.w));
  q.px.set(p.px.subarray((p.h - 1) * p.w), (p.h - 1) * p.w);
  return q;
}

// ---------------------------------------------------------------------------
// The Trebuchet, standing: its frame, the arm cocked high, the counterweight, the mantlet with the side's cross

const FRAME = [0x3e3022, 0x5e4a34, 0x7e6648, 0x9a8260];
function trebuchet(): Pix {
  const p = new Pix(32, 32);
  // the arm and its sling, behind the frame
  layer(p, (l) => {
    rod(l, 3, 1, 22, 17, FRAME, 3);
    l.line(3, 2, 1, 9, ROPE[2]);
    l.ellipse(2, 10, 1.6, 1.6, R.bone[1]);
  });
  // the counterweight box on the short end, iron-banded
  layer(p, (l) => {
    const x = 20,
      y = 15;
    l.rect(x, y, 9, 7, (px, py) => at(FRAME, 0.8 - (px - x) * 0.07 - (py - y) * 0.05));
    l.rect(x, y + 2, 9, 1, R.iron[1]);
    l.rect(x, y + 5, 9, 1, R.iron[1]);
    l.rect(x + 3, y, 1, 7, R.iron[2]);
  });
  // the A-frame and the base
  layer(p, (l) => {
    rod(l, 7, 26, 14, 10, FRAME, 3);
    rod(l, 22, 26, 16, 10, FRAME, 3);
    l.ellipse(16, 11, 2.2, 2.2, R.iron[2]);
    l.set(15, 10, R.iron[3]);
    l.rect(2, 25, 28, 3, (x, y) => at(FRAME, 0.9 - (y - 25) * 0.3 - x * 0.01));
  });
  // the mantlet, the people's white and the side's cross
  layer(p, (l) => {
    for (let y = 19; y < 27; y++)
      for (let x = 6; x < 16; x++) {
        const strip = x >= 10 && x < 13,
          bar = y === 21 || y === 22;
        l.set(x, y, strip || bar ? T[x === 10 ? 3 : y === 21 ? 3 : 2] : at(SURCOAT, 0.95 - (x - 6) * 0.04 - (y - 19) * 0.03));
      }
  });
  // the wheels
  for (const cx of [7, 24])
    layer(p, (l) => {
      l.ellipse(cx, 28.5, 3.6, 3.6, (x, y, nx, ny) => (nx * nx + ny * ny < 0.3 ? at(FRAME, 0.7) : at(R.iron, 0.75 - nx * 0.35 - ny * 0.3)));
      l.set(cx, 28, R.iron[3]);
    });
  // the side's pennon on the frame's peak
  layer(p, (l) => {
      l.line(16, 3, 16, 9, WOOD[2]);
      l.poly([[17, 3], [23, 4], [17, 7]], (x, y) => T[y < 5 ? 3 : 2]);
    });
  return p;
}

const cache = new Map<string, Pix[] | null>();

/** Rest and a breath for a unit in a look, or null where the Empire has no bust of its own for it. */
export function empireBust(key: UnitKey, look = 0): Pix[] | null {
  const id = `${key}:${look}`;
  let out = cache.get(id);
  if (out === undefined) {
    if (key === 'siege') {
      // (standing in every look: packed, it read as a cart)
      const t = trebuchet();
      out = [t, t];
    } else {
      const looks = MEN[key];
      // (the cut's look numbers: the Archer's start at 1, the cavalry's Scout is 0 and 1)
      const i = !looks ? -1 : key === 'ranged' ? Math.max(1, look) - 1 : key === 'cavalry' ? Math.max(1, look) - 1 : Math.min(looks.length - 1, look);
      const rest = looks ? paint(looks[Math.min(looks.length - 1, i)]) : null;
      out = rest ? [rest, breathe(rest)] : null;
    }
    cache.set(id, out);
  }
  return out;
}
