/**
 * The Supreme Council's HUD busts (src/pixel/busts.ts): head and shoulders at 32×32, drawn natively on the council kit
 * (councilKit.ts), lit from the upper left, each mass on its own inked layer. The wrought have no heads: the bust is
 * the top of the stone block, its brow and its slot of ley light, the pauldrons and the team's enamel plate, and what
 * each carries (a maul's head, a mortar's mouth, a ward ring, a cistern). The Ingeneer and Ashlar are people: a face
 * under a verdigris cap, and a face lit green from below in her suit's open cockpit.
 *
 * Two frames: at rest, and a breath, where the ley swells (slots, cores, lenses brighten) and the shoulders lift a pixel.
 */
import type { UnitKey } from '../core/defs';
import { Pix } from './Pix';
import { P } from './palette';
import { R } from './doll';
import { BRONZE, LEY, LIME, SLOT, TEAM, VERD, band, block, core, courses, grime, layer, plate, rod, seam } from './councilKit';

const S = 32;
/** Paint one frame; `k` is the breath (0 at rest, 1 drawn in). */
type Paint = (p: Pix, k: number) => void;

const at = (r: number[], v: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length)))];

/**
 * The brow and slot of a wrought's face: a lit ledge, a dark cut, two rows of ley in it (brightest at the heart, more so
 * on the breath), and the stone under the cut catching its light. At this size the slot is the face, so it is the
 * brightest thing on the bust.
 */
function face(l: Pix, x: number, y: number, w: number, k: number, brow = LIME[5]) {
  l.rect(x - 1, y - 1, w + 2, 1, brow);
  l.rect(x, y, w, 4, SLOT);
  for (let i = 1; i < w - 1; i++) {
    const m = Math.abs(i + 0.5 - w / 2) / (w / 2);
    l.set(x + i, y + 1, LEY[m < 0.3 ? 3 + k : m < 0.75 ? 3 : 2]);
    l.set(x + i, y + 2, LEY[m < 0.5 ? 2 : 1]);
  }
  for (let i = 2; i < w - 2; i++) if (l.has(x + i, y + 4)) l.set(x + i, y + 4, LEY[0]);
}

/** A lit ellipsoid in flat bands (the kit's ball dithers: at bust size its checkers read as speckle). */
function orb(l: Pix, cx: number, cy: number, rx: number, ry: number, r: number[], cut?: (x: number, y: number) => boolean) {
  l.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => {
    if (cut?.(x, y)) return null;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    return at(r, 0.2 + 0.8 * Math.max(0, -0.55 * nx - 0.62 * ny + 0.56 * nz));
  });
}

/** Stamp rows of ramp indices ('0'–'9') or keyed colours; '.' is left alone. */
function stamp(l: Pix, x: number, y: number, rows: string[], r: number[], key: Record<string, number> = {}) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = row[i];
      if (c === '.') continue;
      const v = key[c] ?? (c >= '0' && c <= '9' ? r[+c] : undefined);
      if (v !== undefined) l.set(x + i, y + j, v);
    }
  });
}

/** A pauldron: a dressed block, a riveted bronze band across its foot (in verdigris it read as a second slot). */
function pauldron(l: Pix, x: number, y: number, w: number, h: number, r = LIME) {
  block(l, x, y, w, h, 2, r);
  band(l, x, y + h - 3, w, 3, BRONZE);
}

/** The Mech Mason: a block of dressed stone with a stepped brow over its slot, the maul's head over its shoulder. */
const mason: Paint = (p, k) => {
  layer(p, (l) => {
    block(l, 10, 5, 12, 6, 2);
    block(l, 4, 9, 24, 23, 2, LIME, 0);
    courses(l, 4, 11, 24, 21, 5, 8);
    // the brow: a ledge jutting over the slot, lit on top, its underside throwing the slot into shadow
    l.rect(6, 12, 20, 1, LIME[5]);
    l.rect(6, 13, 20, 1, LIME[3]);
    l.set(6, 13, LIME[4]);
    face(l, 7, 15, 18, k, LIME[0]);
    plate(l, 12, 22, 8, 6);
    band(l, 4, 29, 24, 4);
    grime(l, 4, 29, 24, 3, 5);
  });
  layer(p, (l) => {
    pauldron(l, 0, 12 - k, 7, 9);
    pauldron(l, 25, 12 - k, 7, 9);
  });
  // the maul, carried upright before it: a bronze haft, a banded stone head
  layer(p, (l) => {
    rod(l, 4, 31, 4, 7, 2.2, BRONZE);
    block(l, 0, 1, 9, 7, 2);
    l.rect(0, 5, 9, 1, VERD[2]);
    l.set(0, 5, BRONZE[3]);
    l.set(8, 5, BRONZE[3]);
  });
};

/** The Lobber: squat and wide, the mortar's mouth over its back, open to the sky. */
const lobber: Paint = (p, k) => {
  layer(p, (l) => {
    // the mortar: a short fat tube on trunnions between two cheeks, its mouth tipped up and a little toward us
    // (a straight tube read as a pot: it swells to a bulbous breech under a thick reinforced lip)
    for (let y = 4; y < 17; y++) {
      const t = (y - 4) / 12;
      const hw = 6.5 + Math.sin(t * Math.PI) * 1.6;
      for (let x = Math.round(16 - hw); x < Math.round(16 + hw); x++) {
        const nx = (x + 0.5 - 16) / hw;
        l.set(x, y, at(BRONZE, 0.62 - nx * 0.42 + (nx < -0.6 ? 0.1 : 0)));
      }
    }
    for (const y of [7, 12]) for (let x = 7; x < 25; x++) if (l.has(x, y)) l.set(x, y, x < 11 ? VERD[4] : VERD[3]);
    l.rect(8, 5, 16, 2, BRONZE[3]);
    l.ellipse(16, 4, 8.4, 3.4, BRONZE[4]);
    l.ellipse(16, 4.3, 6.6, 2.4, BRONZE[2]);
    l.ellipse(16, 4.6, 5.2, 1.8, SLOT);
    // a shell's nose glinting down the bore
    l.rect(15, 4, 2, 1, LEY[1 + k]);
  });
  layer(p, (l) => {
    for (const x of [4, 24]) {
      block(l, x, 8, 4, 8, 1, BRONZE);
      l.rect(x + 1, 10, 2, 2, BRONZE[4]);
    }
  });
  layer(p, (l) => {
    block(l, 1, 14, 30, 18, 2, LIME, 0);
    courses(l, 1, 16, 30, 16, 5, 7);
    face(l, 9, 19, 14, k);
    plate(l, 12, 25, 8, 5);
    band(l, 1, 30, 30, 4);
  });
  layer(p, (l) => {
    pauldron(l, 0, 15 - k, 5, 8);
    pauldron(l, 27, 15 - k, 5, 8);
  });
};

/** Parcival: the tallest wrought, its slot high in a plated crown, the cannon down its arm. */
const parcival: Paint = (p, k) => {
  layer(p, (l) => {
    block(l, 3, 14, 26, 18, 2, LIME, 0);
    for (const y of [17, 28]) for (let x = 4; x < 28; x++) l.set(x, y, LIME[1]);
    for (let y = 18; y < 28; y++) l.set(5, y, LIME[3]);
    plate(l, 12, 20, 8, 6);
  });
  layer(p, (l) => {
    block(l, 9, 0, 14, 16, 2);
    for (let x = 10; x < 22; x++) l.set(x, 12, LIME[1]);
    l.rect(10, 3, 1, 9, LIME[4]);
    face(l, 11, 5, 10, k);
  });
  layer(p, (l) => {
    pauldron(l, 0, 12 - k, 9, 9);
    pauldron(l, 23, 12 - k, 9, 9);
  });
  // the ley cannon hangs along the weapon arm: a verdigris clamp, a bronze barrel cut with glowing vents, a heavy
  // muzzle shroud (a plain banded rod read as a log)
  layer(p, (l) => {
    for (let y = 20; y < 28; y++)
      for (let x = 2; x < 8; x++) l.set(x, y, at(BRONZE, 0.66 - ((x + 0.5 - 5) / 3) * 0.4));
    l.rect(1, 20, 8, 2, VERD[3]);
    l.rect(1, 21, 8, 1, VERD[2]);
    for (const y of [23, 25]) {
      l.rect(3, y, 3, 1, SLOT);
      l.set(4, y, LEY[2 + k]);
    }
    block(l, 0, 27, 10, 5, 1, BRONZE);
    l.rect(2, 29, 6, 2, SLOT);
    l.rect(4, 30, 2, 1, LEY[3 + k]);
  });
};

/** Parishield: a compact wrought under its bronze ward ring, nodes of ley at the ring's quarters, a light at its heart. */
const parishield: Paint = (p, k) => {
  layer(p, (l) => {
    l.ellipse(15.5, 15, 15.4, 14, (x, y, nx, ny) => (nx * nx + ny * ny < 0.68 ? null : at(BRONZE, 0.58 - (nx + ny) * 0.34)));
    for (const [x, y] of [[14, 0], [0, 13], [29, 13]]) l.rect(x, y, 3, 3, LEY[2 + k]);
    for (const [x, y] of [[15, 1], [1, 14], [30, 14]]) l.set(x, y, LEY[4]);
  });
  layer(p, (l) => {
    // the ring's mounts: a strut to each shoulder, a team plate on each
    rod(l, 4, 22, 9, 25, 2, VERD);
    rod(l, 27, 22, 22, 25, 2, VERD);
    plate(l, 1, 18, 6, 6);
    plate(l, 25, 18, 6, 6);
  });
  layer(p, (l) => {
    block(l, 11, 7, 10, 5, 1);
    block(l, 8, 11, 16, 21, 2, LIME, 0);
    courses(l, 8, 13, 16, 19, 5, 6);
    face(l, 10, 15, 12, k);
    l.ellipse(15.5, 25.5, 4.6, 4, BRONZE[1]);
    l.ellipse(15.5, 25.5, 4, 3.4, BRONZE[3]);
    core(l, 15.5, 25.5, 3.2, 2.7, 0.8 + k * 0.5);
  });
  layer(p, (l) => {
    pauldron(l, 4, 14 - k, 6, 7);
    pauldron(l, 22, 14 - k, 6, 7);
  });
};

/** The Fat Golem: a stone giant, two sooted stacks over its back, a cistern for a chest with a gauge of ley. */
const golem: Paint = (p, k) => {
  layer(p, (l) => {
    for (const x of [3, 24]) {
      block(l, x, 0, 5, 12, 1, BRONZE);
      l.rect(x, 0, 5, 1, LIME[0]);
      l.rect(x, 4, 5, 1, VERD[2]);
    }
  });
  layer(p, (l) => {
    block(l, 9, 4, 14, 5, 1);
    block(l, 0, 8, 32, 24, 3, LIME, 0);
    courses(l, 0, 11, 32, 6, 5, 8);
    face(l, 8, 12, 16, k);
  });
  // team plates high on the flanks, clear of the tank (on the tank's face a plate read as a mouth)
  layer(p, (l) => {
    plate(l, 1, 18, 5, 5);
    plate(l, 26, 18, 5, 5);
  });
  // the cistern: an upright verdigris barrel set low in the chest, its lid's rim showing, riveted bronze hoops, the
  // level gauge off to one side and a valve on the other (centred, a round tank and its gauge read as an eye)
  layer(p, (l) => {
    for (let y = 21; y < 32; y++)
      for (let x = 7; x < 25; x++) {
        const nx = (x + 0.5 - 16) / 9;
        l.set(x, y, at(VERD, 0.64 - nx * 0.42 + (nx < -0.7 ? 0.1 : 0) - (y - 21) * 0.012));
      }
    l.ellipse(15.5, 21, 9, 2.2, (x, y, nx) => (y < 21 ? at(VERD, 0.85 - nx * 0.3) : null));
    l.rect(8, 20, 16, 1, VERD[4]);
    for (const y of [22, 26, 30])
      for (let x = 7; x < 25; x++) l.set(x, y, (x - 7) % 4 === 1 ? BRONZE[4] : x < 12 ? BRONZE[3] : BRONZE[2]);
    // the gauge, a narrow window on the lit side, ley to the level drawn
    l.rect(9, 23, 3, 7, BRONZE[3]);
    l.rect(10, 24, 1, 5, SLOT);
    const fill = 2 + k;
    l.rect(10, 29 - fill, 1, fill, LEY[3]);
    l.set(10, 29 - fill, LEY[4]);
    // the tap: a bronze spout off the shaded side, a valve wheel on it
    l.rect(24, 27, 4, 2, BRONZE[2]);
    l.rect(24, 27, 4, 1, BRONZE[3]);
    l.ellipse(28, 25.5, 2.2, 2.2, BRONZE[3]);
    l.ellipse(28, 25.5, 1, 1, BRONZE[0]);
    l.set(28, 25, BRONZE[4]);
  });
};

/** The Galvanic Colossus: verdigris bronze, the slot in a domed crown, shooters on its shoulders, a core in its chest. */
const colossus: Paint = (p, k) => {
  layer(p, (l) => {
    for (const [x, d] of [[0, -1], [23, 1]] as const) {
      block(l, x, 6 - k, 9, 7, 2, BRONZE);
      rod(l, x + 4, 7 - k, x + 4 + d * 3, 1 - k, 2, VERD);
    }
  });
  layer(p, (l) => {
    orb(l, 15.5, 10, 8.5, 7.5, VERD);
    face(l, 10, 7, 11, k, VERD[4]);
  });
  layer(p, (l) => {
    block(l, 2, 13, 28, 19, 3, VERD, 0);
    for (let x = 4; x < 29; x += 4) l.set(x, 17, BRONZE[3]);
    l.ellipse(15.5, 23, 7, 5.6, BRONZE[1]);
    l.ellipse(15.5, 23, 6, 4.8, BRONZE[3]);
    core(l, 15.5, 23, 5, 4, 1 + k * 0.4);
    for (const x of [12, 19]) for (let y = 18; y < 29; y++) if (l.has(x, y)) l.set(x, y, BRONZE[2]);
    plate(l, 12, 29, 8, 3);
    for (const x of [6, 25]) for (let y = 19; y < 30; y += 3) l.set(x, y, BRONZE[3]);
  });
  // the tractor claws raised before it, open: three bronze fingers each, a mote of ley between them (shut on the breath)
  layer(p, (l) => {
    for (const cx of [4, 27]) {
      const o = k ? 1 : 2;
      block(l, cx - 3, 27, 7, 5, 1, BRONZE);
      rod(l, cx - 2, 27, cx - 2 - o, 21, 2, BRONZE);
      rod(l, cx - 2 - o, 21, cx - 1, 17, 1.6, BRONZE);
      rod(l, cx + 2, 27, cx + 2 + o, 21, 2, BRONZE);
      rod(l, cx + 2 + o, 21, cx + 1, 17, 1.6, BRONZE);
      rod(l, cx, 27, cx, 19, 1.6, BRONZE);
      l.set(cx, 18, LEY[3 + k]);
    }
  });
};

/** The Mangoose: a narrow hull, its small slotted head-block like a hound's muzzle, the bow's limbs across its back. */
const mangoose: Paint = (p, k) => {
  layer(p, (l) => {
    for (const s of [-1, 1]) {
      l.line(16 + s * 15, 15, 16 + s * 3, 10, BRONZE[3]);
      l.line(16 + s * 15, 16, 16 + s * 3, 11, BRONZE[2]);
      l.line(16 + s * 15, 17, 16 + s * 4, 12, BRONZE[1]);
    }
    l.line(1, 16, 30, 16, BRONZE[1]);
  });
  layer(p, (l) => {
    block(l, 8, 15, 16, 17, 2, LIME, 0);
    courses(l, 8, 17, 16, 15, 5, 6);
    plate(l, 12, 21, 8, 5);
    band(l, 8, 28, 16, 3);
  });
  layer(p, (l) => {
    block(l, 10, 4, 12, 11, 2);
    face(l, 12, 7, 8, k);
  });
  // a bolt laid in the stock, its head toward the viewer
  layer(p, (l) => {
    l.rect(15, 1, 2, 3, BRONZE[2]);
    l.set(15, 1, k ? LEY[4] : LEY[3]);
  });
};

/** The Fire Beadle: a low bronze beetle, the stone cistern on its back cracked through with ley about to burst. */
const beadle: Paint = (p, k) => {
  layer(p, (l) => {
    for (const s of [-1, 1]) {
      l.line(16 + s * 13, 26, 16 + s * 16, 30, BRONZE[1]);
      l.line(16 + s * 14, 24, 16 + s * 17, 27, BRONZE[2]);
    }
  });
  layer(p, (l) => {
    l.ellipse(15.5, 26, 15, 6.5, (x, y, nx, ny) => at(BRONZE, 0.62 - (nx + ny) * 0.32));
    for (let x = 1; x < 31; x++) if (l.has(x, 28)) l.set(x, 28, VERD[2]);
    plate(l, 3, 25, 5, 4);
    plate(l, 24, 25, 5, 4);
  });
  layer(p, (l) => {
    orb(l, 15.5, 12, 9, 9, LIME);
    for (let x = 6; x < 26; x++) if (l.has(x, 14)) l.set(x, 14, x === 7 ? VERD[4] : VERD[2]);
    // cracks of ley branching out of the stopper, wider on the breath: it is about to burst
    const cracks: [number, number, number, number][] = [[15, 4, 14, 8], [14, 8, 16, 11], [16, 11, 13, 13], [14, 8, 10, 9], [10, 9, 9, 12], [16, 11, 21, 9], [21, 9, 22, 6], [13, 15, 12, 19], [19, 15, 20, 19]];
    for (const [x0, y0, x1, y1] of cracks.slice(0, 7 + k * 2)) l.line(x0, y0, x1, y1, LEY[3]);
    for (const [x, y] of [[14, 8], [16, 11], [15, 6]]) l.set(x, y, LEY[4]);
    if (k) for (const [x, y] of [[13, 8], [15, 9], [16, 10]]) l.set(x, y, LEY[4]);
    l.rect(14, 1, 4, 2, BRONZE[3]);
    l.set(15, 0, P.fire[k ? 5 : 4]);
  });
  layer(p, (l) => {
    block(l, 10, 22, 12, 9, 1, BRONZE);
    face(l, 12, 25, 8, k, BRONZE[4]);
  });
};

/** The Torcher: a stone-grey kite on verdigris spars, the team panel at its heart, the lamp burning under it. */
const torcher: Paint = (p, k) => {
  layer(p, (l) => {
    l.line(13, 18, 14, 23, BRONZE[1]);
    l.line(18, 18, 17, 23, BRONZE[1]);
    block(l, 11, 23, 10, 9, 1, BRONZE);
    l.rect(12, 25, 8, 5, P.fire[2 + k]);
    l.rect(13, 26, 6, 3, P.fire[4 + k]);
    l.rect(15, 27, 2, 1, P.fire[6]);
    for (const x of [14, 17]) l.rect(x, 24, 1, 7, BRONZE[1]);
  });
  layer(p, (l) => {
    l.poly(
      [
        [16, 0],
        [32, 11],
        [16, 21],
        [0, 11],
      ],
      (x, y) => {
        const u = x - 15.5,
          v = y - 11;
        const lit = (u < 0) === (v < 0) ? (u < 0 ? 0.8 : 0.45) : 0.62;
        return at(LIME.slice(1), lit - Math.abs(v / 11) * 0.15);
      },
    );
    // the team panel: a smaller diamond at the kite's heart
    for (let y = 4; y <= 17; y++) for (let x = 9; x <= 22; x++) if (Math.abs(x + 0.5 - 16) / 6 + Math.abs(y + 0.5 - 11) / 6.5 <= 1) l.set(x, y, TEAM[y < 8 ? 4 : y > 13 ? 2 : 3]);
    l.line(16, 0, 16, 20, VERD[3]);
    l.line(0, 11, 31, 11, VERD[2]);
    for (const [x, c] of [[8, BRONZE[2]], [23, BRONZE[1]]] as const) l.line(x, 6, x, 16, c);
    l.set(16, 11, BRONZE[4]);
  });
  // the box of ley at the keel that keeps it up
  layer(p, (l) => {
    block(l, 12, 15, 8, 4, 1, BRONZE);
    seam(l, 13, 17, 6);
    if (k) l.rect(15, 17, 2, 1, LEY[4]);
  });
};

/** The Humming Kite: a square bronze-framed box with one big lens, vanes humming either side. */
const kite: Paint = (p, k) => {
  layer(
    p,
    (l) => {
      for (const s of [-1, 1]) {
        const x = 16 + s * 12;
        l.line(x - 4 + k, 8, x + 4 - k, 11, BRONZE[3]);
        l.line(x - 4, 10 - k, x + 4, 9 + k, BRONZE[1]);
        l.set(x, 9, BRONZE[4]);
      }
    },
    null,
  );
  layer(p, (l) => {
    rod(l, 6, 12, 11, 12, 1.6, VERD);
    rod(l, 21, 12, 26, 12, 1.6, VERD);
    block(l, 7, 3, 18, 23, 2);
    l.rect(7, 3, 18, 1, BRONZE[3]);
    l.rect(7, 25, 18, 1, BRONZE[1]);
    l.rect(7, 3, 1, 23, BRONZE[3]);
    l.rect(24, 3, 1, 23, BRONZE[1]);
    plate(l, 13, 21, 6, 4);
  });
  layer(p, (l) => {
    l.ellipse(15.5, 12.5, 7.4, 7.4, BRONZE[2]);
    l.ellipse(15.5, 12.5, 6.4, 6.4, BRONZE[1]);
    core(l, 15.5, 12.5, 5.2, 5.2, 0.8 + k * 0.5);
    l.set(13, 10, LEY[4]);
    l.set(12, 11, LEY[4]);
  });
  layer(
    p,
    (l) => {
      l.line(16, 27, 16, 30, BRONZE[1]);
      l.rect(15, 30, 2, 2, BRONZE[3]);
    },
    null,
  );
};

/**
 * The Ingeneer: a robed apprentice in a verdigris mason's cap, ley goggles over his eyes, the stone tool block on his
 * back showing over his shoulders, the beam lens raised.
 */
const ingeneer: Paint = (p, k) => {
  layer(p, (l) => {
    block(l, 4, 16, 24, 9, 2);
    seam(l, 6, 20, 20);
  });
  layer(p, (l) => {
    // the robe over the shoulders, the team's plate on the chest, the apron's bib under it
    l.ellipse(15.5, 32, 15, 10, (x, y, nx, ny) => at(R.cloth, 0.62 - nx * 0.3 - ny * 0.12));
    l.rect(10, 27, 12, 5, R.leather[1]);
    l.rect(10, 27, 1, 5, R.leather[2]);
    l.line(9, 24, 11, 27, R.leather[2]);
    l.line(22, 24, 20, 27, R.leather[0]);
    plate(l, 12, 24 - k, 8, 4);
  });
  layer(p, (l) => {
    // his face under the brim's shadow: young, set, the nose and cheek lit from the left
    stamp(
      l,
      10,
      11,
      [
        '.00000000000.',
        '.11111111110.',
        '022222222210.',
        '123322221110.',
        '123322221110.',
        '.2332322111..',
        '.2222202110..',
        '..2200001...',
        '..1222211...',
        '...111110...',
        '...11110....',
        '...11100....',
      ],
      R.skin,
    );
  });
  layer(p, (l) => {
    // the cap: a verdigris dome and a stiff brim
    orb(l, 15.5, 9, 8, 6.5, VERD, (x, y) => y > 10);
    l.rect(7, 10, 18, 2, VERD[2]);
    l.rect(7, 10, 18, 1, VERD[3]);
    l.set(16, 3, BRONZE[3]);
  });
  layer(p, (l) => {
    // the goggles: a strap, bronze rims, ley glass lit through
    l.rect(9, 13, 14, 1, BRONZE[1]);
    for (const x of [12.5, 18.5]) {
      l.ellipse(x, 13.5, 2.7, 2.4, BRONZE[3]);
      l.ellipse(x, 13.5, 1.7, 1.4, LEY[2 + k]);
      l.set(Math.floor(x) - 1, 13, LEY[4]);
    }
  });
  // the beam lens, raised: a bronze rod and a ring of ley glass
  layer(p, (l) => {
    rod(l, 3, 31, 3, 7, 2, BRONZE);
    l.ellipse(3.5, 4.5, 3.4, 3.4, BRONZE[3]);
    core(l, 3.5, 4.5, 2.2, 2.2, 0.9 + k * 0.4);
  });
};

/**
 * Supreme Councillor Ashlar in her suit's open cockpit: the stone back plate rising behind her, the stepped verdigris
 * mitre of the Undrunk council, her face lit green from below by the core, her mantle in the side's colour, the hatch's
 * bronze rim across her, and the suit's plated pauldrons either side.
 */
const ashlar: Paint = (p, k) => {
  layer(p, (l) => {
    block(l, 4, 3, 24, 22, 2);
    courses(l, 4, 5, 24, 20, 5, 7);
    l.rect(6, 8, 20, 15, SLOT);
    for (const x of [6, 25]) seam(l, x, 10, 10, true);
  });
  layer(p, (l) => {
    // the mitre's lappets, hanging behind her head to the shoulders, fringed in bronze
    for (const x of [9, 21]) {
      l.rect(x, 9, 2, 13, VERD[x < 16 ? 2 : 1]);
      l.rect(x, 9, 1, 13, VERD[x < 16 ? 3 : 2]);
      l.rect(x, 14, 2, 1, BRONZE[2]);
      l.rect(x, 21, 2, 1, BRONZE[3]);
    }
  });
  layer(p, (l) => {
    // her mantle, squared at the shoulders, a bronze clasp
    l.poly(
      [
        [8, 21],
        [24, 21],
        [26, 26],
        [6, 26],
      ],
      (x, y) => TEAM[y === 21 ? 4 : x < 12 ? 3 : x > 20 ? 1 : 2],
    );
    l.rect(15, 21, 2, 2, BRONZE[4]);
  });
  layer(p, (l) => {
    // her face: long and set, lit from the upper left, and green from below where the core's light catches it
    // (her grey hair drawn back tight under the mitre, showing at the temples only: falling loose it read as a veil)
    stamp(
      l,
      11,
      10,
      [
        'hh3322hhHH',
        'h33022011H',
        '.2ee32ee1.',
        '.22232211.',
        '.22231211.',
        '..222021..',
        '..21102...',
        '...2221...',
        '....gG....',
        '....11....',
        '....11....',
      ],
      R.skin,
      { h: R.steel[2], H: R.steel[1], e: 0x1a1410, g: LEY[k ? 2 : 1], G: LEY[k ? 3 : 2] },
    );
  });
  layer(p, (l) => {
    // the mitre: tall, its two horns parted by a cleft, a bronze band round the brow and another up the front, a ley
    // stone set where they cross
    l.poly(
      [
        [10, 10],
        [10, 3],
        [12, 0],
        [16, 5],
        [20, 0],
        [22, 3],
        [22, 10],
      ],
      (x, y) => at(VERD, (x < 16 ? 0.86 : 0.5) - y * 0.02 + (x === 10 ? 0.1 : 0)),
    );
    // the bands: one up the front from the cleft, one round the brow, the ley stone set in the brow band
    l.rect(15, 5, 2, 3, BRONZE[3]);
    l.set(16, 5, BRONZE[2]);
    l.rect(10, 8, 12, 2, BRONZE[2]);
    l.rect(10, 8, 12, 1, BRONZE[3]);
    l.rect(15, 7, 2, 3, BRONZE[1]);
    l.rect(15, 8, 2, 1, LEY[3 + k]);
    l.set(15, 8, LEY[4]);
  });
  layer(p, (l) => {
    // the hatch's rim, and the suit's chest under it, the core's light rising out of its collar
    block(l, 2, 25, 28, 7, 1, LIME, 0);
    l.rect(4, 24, 24, 2, BRONZE[3]);
    l.rect(4, 25, 24, 1, BRONZE[2]);
    l.ellipse(15.5, 32, 6, 4, BRONZE[1]);
    l.ellipse(15.5, 32, 5, 3.2, BRONZE[3]);
    core(l, 15.5, 32, 4, 2.6, 1 + k * 0.4);
  });
  layer(p, (l) => {
    pauldron(l, 0, 16 - k, 7, 11);
    pauldron(l, 25, 16 - k, 7, 11);
    plate(l, 1, 19 - k, 5, 4);
    plate(l, 26, 19 - k, 5, 4);
  });
};

const PAINT: Partial<Record<UnitKey, Paint>> = {
  worker: ingeneer,
  councillor: ashlar,
  melee: mason,
  ranged: lobber,
  siege: parcival,
  caster: parishield,
  golem,
  colossus,
  cavalry: mangoose,
  sapper: beadle,
  air: torcher,
  scout: kite,
};

/** Rest and a breath for a unit, or null where it has no bust of its own. (busts.ts caches the result.) */
export function councilBust(key: UnitKey): Pix[] | null {
  const paint = PAINT[key];
  if (!paint) return null;
  return [0, 1].map((k) => {
    const p = new Pix(S, S);
    paint(p, k);
    return p;
  });
}
