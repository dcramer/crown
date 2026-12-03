/**
 * Style frame: the Supreme Council (ART-BIBLE.md §4). Engineered, not grown or sewn: dressed limestone, bronze gone
 * to verdigris, rivets, and ley light (a pale sea-green, short of the blues the team swap takes) in every slot,
 * seam and core. Square, symmetrical, few and heavy. Team colour is an enamelled plate or a hung cloth, squared off.
 */
import { Pix } from '../Pix';
import { TEAM, ball, column, layer, slab, speckle, tone, type StyleFrame } from './kit';

/** Dressed limestone. */
const LIME = [0x2e2b25, 0x46423a, 0x5e5848, 0x787060, 0x928a72, 0xaca28a];
/** Verdigris over bronze: low saturation, so the grade keeps it stone-quiet. */
const VERD = [0x1e2c28, 0x2e443c, 0x445e54, 0x5e7a6c, 0x7c9888];
/** Bronze where the patina is worn off: edges, rivets, the maul's head. */
const BRONZE = [0x3a2a18, 0x5e4426, 0x86643a, 0xae8a52, 0xcaa86c];
/** Ley light, the Council's aether: a sea-green under hue 160°. */
const LEY = [0x1c4a3a, 0x2e7a5c, 0x52b088, 0x96e0bc, 0xd4f8e6];
const SLOT = 0x0e1210;

/** A dressed block from (x, y), `w` × `h`, its top face `top` px deep: lit top, front in light, a chamfered edge. */
function block(l: Pix, x: number, y: number, w: number, h: number, top: number, r = LIME) {
  slab(l, [[x + 1, y], [x + w - 1, y], [x + w, y + top], [x, y + top]], r, 0.85, 0.1);
  slab(l, [[x, y + top], [x + w, y + top], [x + w, y + h], [x, y + h]], r, 0.55, 0.3);
  for (let j = y + top; j < y + h; j++) l.set(x + w - 1, j, r[1]);
  l.line(x, y + top, x + w - 1, y + top, r[r.length - 1]);
}

/**
 * The Mech Mason: the line infantry, wrought. A dressed stone block for a body with no head, only a slot of ley
 * light; bronze bands and rivets; short square legs with bronze knees; a mason's maul over one shoulder and a team
 * enamel plate on the chest. 18×20.
 */
function mechMason(): Pix {
  const p = new Pix(18, 20);
  // the legs, square, bronze at the knee
  layer(p, (l) => {
    block(l, 4, 13, 4, 6, 1);
    block(l, 10, 13, 4, 6, 1);
    l.rect(4, 15, 4, 1, VERD[3]);
    l.rect(10, 15, 4, 1, VERD[3]);
    l.rect(3, 19, 5, 1, LIME[1]);
    l.rect(10, 19, 5, 1, LIME[1]);
  });
  // the maul's haft behind the shoulder
  layer(p, (l) => {
    l.line(14, 13, 16, 2, 0x3a2a1c);
    l.line(15, 13, 17, 3, 0x5a4430);
  });
  // the body: one dressed block
  layer(p, (l) => {
    block(l, 2, 3, 14, 11, 2);
    // bronze bands, verdigrised, with rivets
    for (const y of [5, 12]) {
      l.rect(2, y, 14, 1, VERD[2]);
      for (let x = 3; x < 16; x += 3) l.set(x, y, BRONZE[3]);
    }
    // the face slot, and its light
    l.rect(5, 3, 8, 2, SLOT);
    l.rect(6, 3, 6, 1, LEY[3]);
    l.set(8, 3, LEY[4]);
    l.set(9, 3, LEY[4]);
    // the team enamel, squared, rimmed in bronze
    l.rect(6, 7, 6, 4, BRONZE[2]);
    slab(l, [[7, 7], [11, 7], [11, 10], [7, 10]], TEAM, 0.72, 0.4);
    // stone grain, and soot from the slot
    speckle(l, 2, 6, 14, 6, LIME[1], 0.1, 3, LIME[2]);
    speckle(l, 2, 3, 14, 3, LIME[1], 0.25, 4, LIME[4]);
  });
  // the arms: square stone fists
  layer(p, (l) => {
    block(l, 0, 6, 3, 6, 1);
    block(l, 15, 6, 3, 5, 1);
    l.rect(0, 8, 3, 1, VERD[3]);
  });
  // the maul's head
  layer(p, (l) => {
    l.rect(14, 0, 4, 3, BRONZE[2]);
    l.rect(14, 0, 4, 1, BRONZE[4]);
    l.rect(17, 0, 1, 3, BRONZE[0]);
  });
  return p;
}

/**
 * The Ward Generator: the shield, 2×2. A stepped limestone plinth, four verdigris arms rising from its corners and
 * bending in to hold a ring of bronze, and in the ring a core of ley light that throws the dome (the dome itself is
 * an effect). Team enamel on the plinth's face. 32×48.
 */
function wardGenerator(): Pix {
  const p = new Pix(32, 48);
  // the back arms
  layer(p, (l) => {
    for (const x of [9, 22]) {
      column(l, x, 18, 33, 1, VERD, -0.1);
      l.line(x, 18, x + (x < 16 ? 3 : -3), 13, VERD[2]);
    }
  });
  // the plinth: two steps of dressed stone
  layer(p, (l) => {
    block(l, 2, 34, 28, 13, 5);
    block(l, 6, 28, 20, 9, 4);
    // ducts along the lower step, ley light low in them
    for (const x of [5, 11, 19, 25]) {
      l.rect(x, 41, 2, 4, SLOT);
      l.set(x, 44, LEY[1]);
      l.set(x + 1, 43, LEY[2]);
    }
    // the team enamel on the upper step, rimmed in bronze
    l.rect(12, 32, 8, 5, BRONZE[2]);
    slab(l, [[13, 33], [19, 33], [19, 36], [13, 36]], TEAM, 0.72, 0.4);
    // grime up the foot, and bronze edging
    speckle(l, 2, 43, 28, 4, LIME[0], 0.3, 5);
    speckle(l, 6, 30, 20, 3, LIME[1], 0.15, 6, LIME[3]);
    l.rect(2, 39, 28, 1, VERD[3]);
    for (let x = 4; x < 30; x += 4) l.set(x, 39, BRONZE[3]);
  });
  // the core: ley light held in a bronze ring
  layer(p, (l) => {
    ball(l, 16, 17, 5, 5, LEY, 0.2);
    l.set(14, 15, LEY[4]);
    l.set(15, 14, LEY[4]);
  });
  layer(p, (l) => {
    l.ellipse(16, 17, 8, 2.6, (x, y, nx, ny) => (nx * nx + ny * ny < 0.45 && ny < 0.3 ? null : tone(BRONZE, 0.7 - ny * 0.4 - nx * 0.2, x, y)));
  });
  // the near arms, bent in under the ring
  layer(p, (l) => {
    for (const x of [5, 26]) {
      column(l, x, 22, 37, 1.3, VERD, 0.05);
      const s = x < 16 ? 1 : -1;
      l.line(x, 22, x + 3 * s, 18, VERD[3]);
      l.line(x + s, 22, x + 4 * s, 18, VERD[2]);
      l.set(x, 26, BRONZE[3]);
      l.set(x, 32, BRONZE[3]);
    }
  });
  // the light thrown up from the core: the dome's first seconds
  for (const [x, y, c] of [[16, 8, 3], [12, 9, 2], [20, 9, 2], [8, 12, 1], [24, 12, 1], [16, 5, 2]] as const) p.set(x, y, LEY[c]);
  return p;
}

export const COUNCIL: StyleFrame = {
  id: 'well',
  people: 'The Supreme Council',
  unit: { name: 'Mech Mason', paint: mechMason },
  building: { name: 'Ward Generator', tiles: 2, paint: wardGenerator },
};
