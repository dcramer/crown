/**
 * Style frame: the Company of Zeroes (ART-BIBLE.md §6). Sellswords in squads: patched ochre and whatever they took off
 * the last man, kettle hats and sallets, a camp that could be on the road by sunset. Everything comes in fours and is
 * a little different each time. Team colour is a sash on every man and the pennant on every stake.
 */
import { Pix, hash2 } from '../Pix';
import { TEAM, ball, bar, column, layer, slab, speckle, tone, type StyleFrame } from './kit';

/** Ochre wool and padded cloth, faded. */
const OCHRE = [0x2e2212, 0x4a3818, 0x664c22, 0x84652e, 0x9c7c3c];
/** The patches: a dull field-green and a dull madder, never bright. */
const DRAB = [0x262a1e, 0x3a4030, 0x505840, 0x667050];
const MADDER = [0x2e1a16, 0x48281e, 0x5a3e2e, 0x745240];
const LEATHER = [0x20140c, 0x342214, 0x4c321e, 0x624630, 0x7a5a3a];
/** Dull steel: hats, barrels. */
const STEEL = [0x1c2024, 0x2e3438, 0x464e54, 0x646c72, 0x8a9296];
const SKIN = [0x4a3022, 0x6c4c3a, 0x92664c, 0xb08262];
/** Tent canvas, patched and stained. */
const CANVAS = [0x34302a, 0x4c4538, 0x655c48, 0x7e735a, 0x968a6c];
/** Earth in sacks. */
const SACK = [0x2a2218, 0x3e3324, 0x564832, 0x6e5e42, 0x857252];
const WOOD = [0x1e150e, 0x302216, 0x463220, 0x5e462c];
const COIN = [0x6e4c10, 0x9a7020, 0xc49a38, 0xe0c060];
const DARK = 0x0e0a08;

type Hat = 'kettle' | 'sallet' | 'cap' | 'hood';

/**
 * One sellsword at (x, by), 11 px tall: a hat of his own, a padded coat with a patch, a team sash, his handgun at the
 * port. `coat` is his cloth; `face` turns him a little.
 */
function man(p: Pix, x: number, by: number, hat: Hat, coat: number[], face: 1 | -1) {
  // legs and boots
  layer(p, (l) => {
    l.rect(x + 1, by - 3, 2, 3, LEATHER[1]);
    l.rect(x + 4, by - 3, 2, 3, coat === OCHRE ? DRAB[1] : LEATHER[2]);
    l.rect(x + 1, by - 1, 2, 1, LEATHER[0]);
    l.rect(x + 4, by - 1, 2, 1, LEATHER[0]);
  });
  // the coat: padded, a patch on it, a team sash across
  layer(p, (l) => {
    slab(l, [[x, by - 8], [x + 7, by - 8], [x + 7, by - 3], [x, by - 3]], coat, 0.62, 0.35);
    l.set(x + (face > 0 ? 1 : 5), by - 5, coat === OCHRE ? MADDER[2] : OCHRE[2]);
    l.set(x + (face > 0 ? 2 : 6), by - 5, coat === OCHRE ? MADDER[1] : OCHRE[1]);
    l.line(x, by - 8, x + 6, by - 4, TEAM[4]);
    l.line(x + 1, by - 8, x + 7, by - 4, TEAM[2]);
    l.rect(x, by - 4, 8, 1, LEATHER[2]);
  });
  // the head under its hat
  layer(p, (l) => {
    l.rect(x + 2, by - 11, 4, 3, SKIN[2]);
    l.set(x + (face > 0 ? 5 : 2), by - 10, SKIN[0]);
    l.rect(x + 2, by - 9, 4, 1, SKIN[1]);
    if (hat === 'kettle') {
      // a broad brim over a shallow dome
      l.rect(x, by - 11, 8, 1, STEEL[2]);
      l.rect(x + 2, by - 13, 4, 2, STEEL[3]);
      l.set(x + 2, by - 13, STEEL[4]);
    } else if (hat === 'sallet') {
      // a deep bowl flaring to a tail behind
      l.rect(x + 1, by - 13, 6, 2, STEEL[3]);
      l.set(x + 2, by - 13, STEEL[4]);
      l.rect(x + (face > 0 ? 0 : 6), by - 11, 2, 1, STEEL[2]);
      l.rect(x + 1, by - 11, 6, 1, STEEL[1]);
    } else if (hat === 'cap') {
      l.rect(x + 2, by - 13, 4, 2, MADDER[2]);
      l.rect(x + (face > 0 ? 5 : 1), by - 12, 2, 1, MADDER[1]);
    } else {
      l.rect(x + 1, by - 13, 6, 3, DRAB[2]);
      l.rect(x + 2, by - 13, 3, 1, DRAB[3]);
      l.rect(x + 2, by - 11, 4, 2, SKIN[2]);
    }
  });
  // the handgun at the port: stock low, iron barrel up across the chest
  layer(p, (l) => {
    const sx = face > 0 ? x + 1 : x + 6,
      ex = face > 0 ? x + 8 : x - 1;
    l.line(sx, by - 4, ex, by - 11, WOOD[3]);
    l.line(sx + face, by - 5, ex, by - 12, STEEL[3]);
    l.set(ex, by - 12, STEEL[4]);
    l.set(x + 3, by - 6, SKIN[2]);
  });
}

/**
 * Triflemen: the line squad, four sellswords standing loose, each his own man (a kettle hat, a sallet, a felt cap,
 * a hood; ochre, drab, madder), team sashes on all four. Chevrons are the HUD's mark over the squad, not
 * painted on. 30×24.
 */
function triflemen(): Pix {
  const p = new Pix(30, 24);
  man(p, 13, 14, 'sallet', DRAB, 1);
  man(p, 22, 15, 'cap', MADDER, -1);
  man(p, 1, 20, 'kettle', OCHRE, 1);
  man(p, 15, 23, 'hood', OCHRE, -1);
  return p;
}

/** A sack of earth: a rounded slab, its tie at one end. */
function sack(l: Pix, x: number, y: number, w: number, seed: number) {
  ball(l, x + w / 2, y + 1.5, w / 2, 2, SACK, 0.1 + hash2(x, y, seed) * 0.15);
  l.set(x + (seed & 1 ? 0 : w - 1), y + 1, SACK[0]);
}

/** A wagon wheel at (cx, cy): rim, spokes, hub. */
function wheel(l: Pix, cx: number, cy: number, r: number) {
  l.ellipse(cx, cy, r, r, (x, y, nx, ny) => {
    const d = Math.sqrt(nx * nx + ny * ny);
    if (d > 0.72) return tone(WOOD, 0.5 - ny * 0.25, x, y);
    const a = Math.atan2(ny, nx);
    return Math.abs(Math.sin(a * 3)) < 0.28 ? WOOD[2] : null;
  });
  l.set(cx, cy, STEEL[3]);
}

/**
 * The HQ Camp: the seat, 4×4. A patched command tent with a team-striped door, the company's covered wagon pulled up
 * beside it (the camp packs into it), a curved line of earth sacks across the front, crates and a map table, and the
 * home stake: a tall pole with the team pennant and the coin sigil, in a ring of stones. 64×64.
 */
function hqCamp(): Pix {
  const p = new Pix(64, 64);
  // trodden ground
  layer(
    p,
    (l) => {
      l.ellipse(32, 50, 31, 12, (x, y, nx, ny) => (nx * nx + ny * ny > 0.7 && hash2(x, y, 2) < 0.5 ? null : tone([0x2e261c, 0x3a3024, 0x463a2c], 0.6 - ny * 0.3, x, y)));
    },
    null,
  );
  // the stake behind: a tall pole, the pennant, the coin sigil
  layer(p, (l) => {
    column(l, 52, 4, 40, 0.6, WOOD, 0.1);
    l.ellipse(52, 41, 4, 1.6, (x, y) => tone(STEEL, 0.5, x, y));
  });
  layer(p, (l) => {
    slab(l, [[53, 4], [63, 6], [60, 9], [63, 12], [53, 13]], TEAM, 0.75, 0.4);
    l.rect(55, 7, 3, 3, COIN[2]);
    l.set(55, 7, COIN[3]);
    l.set(57, 9, COIN[0]);
  });
  // the command tent: a ridge tent, patched
  layer(p, (l) => {
    // the far slope, in shade
    slab(l, [[14, 22], [44, 22], [48, 42], [10, 42]], CANVAS, 0.42, 0.25);
    // the near gable end, facing us
    slab(l, [[18, 22], [10, 44], [30, 44]], CANVAS, 0.7, 0.3);
    // patches: a madder square, a drab one
    slab(l, [[34, 28], [39, 28], [40, 33], [35, 33]], MADDER, 0.5, 0.2);
    slab(l, [[22, 32], [26, 32], [26, 36], [22, 36]], DRAB, 0.55, 0.2);
    // seams down the slope
    for (const x0 of [24, 32, 40]) l.line(x0 - 6, 22, x0, 42, CANVAS[1]);
    // the ridge pole
    l.line(14, 21, 44, 21, WOOD[3]);
    speckle(l, 10, 34, 40, 10, CANVAS[0], 0.12, 4);
  });
  // the door: team stripes on the flaps, dark inside, lamplight
  layer(p, (l) => {
    slab(l, [[18, 30], [14, 43], [22, 43]], [DARK, 0x1e1812, 0x2a2018], 0.4, 0);
    l.set(18, 39, 0xe8c560);
    l.line(18, 27, 13, 43, TEAM[4]);
    l.line(18, 28, 14, 43, TEAM[2]);
    l.line(19, 28, 24, 43, TEAM[3]);
  });
  // the covered wagon pulled up at the left
  layer(p, (l) => {
    slab(l, [[1, 40], [16, 40], [16, 47], [1, 47]], WOOD, 0.55, 0.3);
    for (let x = 1; x < 16; x += 3) l.set(x, 42, WOOD[0]);
  });
  layer(p, (l) => {
    // the bonnet: hoops under canvas
    for (let x = 1; x <= 16; x++) {
      const h = Math.round(Math.sin(((x - 0.5) / 16) * Math.PI) * 9);
      for (let y = 40 - h; y < 40; y++) l.set(x, y, tone(CANVAS, 0.85 - (y - 40 + h) / 14 - (x > 12 ? 0.2 : 0), x, y));
    }
    for (const x of [4, 9, 14]) for (let y = 30; y < 40; y++) if (l.has(x, y)) l.set(x, y, CANVAS[1]);
  });
  layer(p, (l) => {
    wheel(l, 4, 48, 3.5);
    wheel(l, 14, 48, 3.5);
  });
  // crates and the map table by the door
  layer(p, (l) => {
    slab(l, [[40, 44], [47, 44], [47, 50], [40, 50]], WOOD, 0.6, 0.3);
    l.line(40, 44, 47, 50, WOOD[1]);
    slab(l, [[44, 39], [49, 39], [49, 44], [44, 44]], WOOD, 0.7, 0.3);
    slab(l, [[27, 45], [36, 45], [36, 47], [27, 47]], WOOD, 0.7, 0.2);
    l.rect(28, 47, 1, 3, WOOD[1]);
    l.rect(35, 47, 1, 3, WOOD[1]);
    l.rect(29, 45, 5, 1, CANVAS[4]);
    l.set(31, 45, MADDER[3]);
  });
  // the line of earth sacks curving across the front
  layer(p, (l) => {
    for (let k = 0; k < 9; k++) {
      const x = 6 + k * 6,
        y = 55 + Math.round(Math.abs(k - 4) * -0.9 + 3);
      sack(l, x, y, 6, k);
    }
    for (let k = 0; k < 7; k++) {
      const x = 9 + k * 6,
        y = 52 + Math.round(Math.abs(k - 3) * -0.9 + 3);
      sack(l, x, y, 6, k + 9);
    }
  });
  void bar;
  return p;
}

export const ZEROES: StyleFrame = {
  id: 'coin',
  people: 'The Company of Zeroes',
  unit: { name: 'Triflemen (a squad of four)', paint: triflemen },
  building: { name: 'HQ Camp', tiles: 4, paint: hqCamp },
};
