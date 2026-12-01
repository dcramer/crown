/**
 * The Wellwrought's figures (first pass), on the paper-doll kit (doll.ts, dollUnits.ts): wrought of
 * pale limestone bound in verdigris bronze, with a glowing slot of aether for a face; Tenders in
 * leather aprons; the Undrunk and Councillor Ashlar in stone-grey robes. The Cistern Golem is the
 * hill troll's frame recut in dressed stone, and the engines are recast from the shared ones.
 *
 * Aether here is a sea-green cyan (hue under 0.47) and the verdigris greener still (hue 0.38–0.40, which the
 * screen grade turns a clear verdigris rather than its teal-to-blue shift): the team swap
 * treats hue 0.47–0.62 as side 0's colour, and would repaint anything bluer in another side's hue.
 */
import { R, part, type Part } from './doll';
import { pick, carry, staff, SAPPER, type FigureSpec } from './dollUnits';
import { legRows, onCanvas, type Gait, type Leg } from './mounts';
import { Pix, hash2 } from './Pix';
import { isTeam } from './weather';

const P = part;

/** Ramps, dark → light. */
export const STONE = [0x4c4940, 0x6e6a5c, 0x948e7c, 0xb8b09a];
export const VERDI = [0x1e3a2a, 0x2e5a3e, 0x4a7e5a, 0x6a9e78];
export const BRONZE = [0x3e3020, 0x5e4a2e, 0x7e6640, 0x9a8258];
export const AETH = [0x166a52, 0x2aa880, 0x5adcb0, 0xa8f4d8];
/** A wrought's face slot: lit through, so the form shading never dulls it. */
const GLOW = [0x2aa880, 0x5adcb0, 0x5adcb0, 0x8ae8c4];
/** Robes of the Undrunk: undyed, stone-grey wool. */
const ROBE = [0x3e3c38, 0x58554e, 0x747064, 0x8e897a];

/** A stone maul on a bronze haft: raised, mid-swing, struck. */
const maul: [Part, Part, Part] = [
  P(2, 9, '.www.', 'wwwww', 'wwwww', '.vvv.', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..'),
  P(1, 5, '...www.', '..wwwww', '..wwwww', '..dvv..', '..d....', '.d.....', 'd......'),
  P(0, 1, '.......www', 'ddddddvwww', '.......www'),
];
/**
 * The Spout's nozzle: a brass barrel two pixels thick with a bead of aether at the mouth, held forward,
 * so it still reads after the three-quarter shrink.
 */
const nozzle: [Part, Part, Part] = [
  P(1, 8, '.oo', '.oo', 'vvv', 'vvv', '.vv', '.vv', '.vv', '.d.', '.d.'),
  P(1, 4, '.....oo', '...vvvo', '..vvvv.', '.dvv...', 'd......'),
  P(0, 1, '........oo', 'ddvvvvvvvo', 'ddvvvvvvvo', '........oo'),
];

/** A wrought's head: a bronze cap over a pale dressed face with a slot of aether across it (one value step apart). */
const wroughtHead = {
  down: P(3, 5, '.vvvv.', 'vvvvvv', 'hhhhhh', 'kooook', 'hhhhhh', '.hhhh.'),
  up: P(3, 5, '.vvvv.', 'vvvvvv', 'vhhhhv', 'hhhhhh', 'hhhhhh', '.hhhh.'),
  side: P(3, 5, '.vvvv..', 'vvvvvv.', 'vhhhhh.', 'hhhkooo', 'hhhhhh.', '.hhhh..'),
};
/** The Spout's head: a round brass diving helm with a lit porthole, nothing like the Pier Guard's block. */
const spoutHead = {
  down: P(3, 5, '.gggg.', 'gggggg', 'gkookg', 'gkookg', 'gggggg', '.gggg.'),
  up: P(3, 5, '.gggg.', 'gggggg', 'gggggg', 'gggggg', 'gggggg', '.gggg.'),
  side: P(3, 5, '.gggg..', 'gggggg.', 'gggggko', 'ggggkoo', 'gggggg.', '.gggg..'),
};

/** Tender: an apprentice in a leather apron and a verdigris mason's cap, a pick in hand and nothing on the back. */
export const TENDER: FigureSpec = {
  squat: true,
  mats: { h: VERDI, c: R.cloth, a: R.leather, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, g: R.gold },
  head: {
    down: P(4, 5, '...hh...', '.hhhhhh.', 'hhhhhhhh', '.skssks.', '.ssssss.', '..ssss..'),
    up: P(4, 5, '...hh...', '.hhhhhh.', 'hhhhhhhh', '.ssssss.', '.ssssss.', '..ssss..'),
    side: P(4, 5, '...hh...', '.hhhhhh.', 'hhhhhhhh', '..ssssss', '..ssssks', '...ssss.'),
  },
  torso: {
    down: P(5, 0, '..cccccc..', '.cttttttc.', 'ccattttacc', 'ccaaaaaacc', 'ccaaaaaacc', 'ssaaaaaass'),
    up: P(5, 0, '..cccccc..', '.cttttttc.', 'cckttttkcc', 'ccatttacc.', 'cccccccccc', 'sscccccccs'),
    side: P(3, 0, '.cccc..', 'cctttc.', 'cctttaa', '.ctaaa.', '.caaaa.', '.ccccc.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: pick,
  carry,
};

/** Pier Guard: a broad stone soldier behind a slab shield rimmed in bronze, a stone maul in the other hand. */
export const PIER_GUARD: FigureSpec = {
  build: 'stout',
  mats: { h: STONE, v: VERDI, o: GLOW, t: R.team, s: STONE, l: STONE, b: VERDI, w: STONE, d: BRONZE },
  head: wroughtHead,
  torso: {
    down: P(5, 0, 'vvhhhhhhvv', 'hhtttttthh', 'hhtttttthh', 'vhtttttthv', 'hhhhhhhhhh', '.vvvvvvvv.'),
    up: P(5, 0, 'vvhhhhhhvv', 'hhhttttHhh', 'hhhttttHhh', 'vhhhhhhhhv', 'hhhhhhhhhh', '.vvvvvvvv.'),
    side: P(3, 0, '.vhhhv.', 'hhtttth', 'hhtttth', 'vhttthv', 'hhhhhhh', '.vvvvv.'),
  },
  arm: P(1, 4, 'vhh', 'hhh', 'hhh', '.hh', '.hh'),
  weapon: maul,
  // a slab of dressed stone taller than its torso: the line that doesn't move
  shield: {
    front: P(3, 1, 'vvvvvvv', 'vwwwwwv', 'vwwtwwv', 'vwtttwv', 'vwwtwwv', 'vwwwwwv', 'vwwwwwv', 'vwwwwwv', '.vvvvv.'),
    side: P(1, 1, 'vv', 'wv', 'wv', 'tv', 'wv', 'wv', 'wv', 'wv', '.v'),
  },
};

/** Spout: a lean stone body under a brass diving helm, a tank on its back and a thick nozzle held forward. */
export const SPOUT: FigureSpec = {
  mats: { h: STONE, v: BRONZE, g: BRONZE, e: AETH, o: GLOW, t: R.team, s: STONE, l: STONE, b: VERDI, d: VERDI },
  head: spoutHead,
  torso: {
    down: P(5, 0, '.bbhhhhbb.', 'hhtttttthh', '.htttttth.', '.htttttth.', '.hhhhhhhh.', '.ssbbbbss.'),
    up: P(5, 0, '.gvvvvvvg.', 'hvvvvvvvvh', '.vvveevvv.', '.vvvvvvvv.', '.hhhhhhhh.', '.ssbbbbss.'),
    side: P(3, 0, 'vvhhh..', 'vvtttt.', 'vvtttt.', 'vvtttt.', '.hhhhh.', '.bbbbb.'),
  },
  arm: P(1, 4, 'bhh', 'hhh', '.hh', '.hh', '.hh'),
  weapon: nozzle,
};

/** Hoods of the Undrunk a step darker than their faces. */
const HOOD = [0x2c2a26, 0x403d38, 0x56534c, 0x6c685e];

/** Undrunk: a living Wellwright sage in a dark hood over stone-grey wool, aether in the staff. */
export const UNDRUNK: FigureSpec = {
  mats: { h: ROBE, c: HOOD, v: VERDI, t: R.team, s: R.skin, n: R.bone, d: BRONZE, e: AETH, g: BRONZE, b: VERDI },
  head: {
    down: P(4, 4, '..cccc..', '.cccccc.', 'cccccccc', 'cskssksc', '.nssssn.', '.nnnnnn.', '..nnnn..'),
    up: P(4, 4, '..cccc..', '.cccccc.', 'cccccccc', '.cccccc.', '.cccccc.'),
    side: P(4, 4, '..cccc..', '.cccccc.', 'cccccccc', '.ccssks.', '.ccnsss.', '..cnnnn.', '...nnn..'),
  },
  torso: {
    down: P(5, 0, '.hvhhhhvh.', 'hhkttttkhh', 'hhkttttkhh', 'hhkttttkhh', 'sskttttkss', '..vhhhhv..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhkttttkhh', 'hhkttttkhh', 'hhkttttkhh', 'sskttttkss', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'hhtttt.', '.htttt.', '.vtttvv', '.htttt.', '.hhhht.'),
  },
  robe: P(5, 4, '.hvhhhhvh.', '.hvhhhhvh.', 'hhvhhhhvhh', 'hhvhhhhvhh', 'vvvvvvvvvv'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: staff(['vev', 'eee', 'vev', '.v.']),
};

/**
 * Councillor Ashlar: a tall stepped mitre of verdigris, a mantle a column wider than her shoulders each
 * side with a bronze chain of office across it, and a staff crowned with a dressed block of limestone
 * seamed in aether: a hero apart from the Undrunk at a glance.
 */
export const ASHLAR: FigureSpec = {
  mats: { h: ROBE, v: VERDI, t: R.team, s: R.skin, n: R.bone, d: BRONZE, e: AETH, g: BRONZE, b: VERDI, l: STONE },
  head: {
    down: P(4, 8, '...vv...', '...vv...', '..vvvv..', '..vevv..', '.vvvvvv.', '.vvvvvv.', '.nssssn.', '.skssks.', '..ssss..'),
    up: P(4, 8, '...vv...', '...vv...', '..vvvv..', '..vvvv..', '.vvvvvv.', '.vvvvvv.', '.nnnnnn.', '.nnnnnn.', '..nnnn..'),
    side: P(4, 8, '...vv...', '...vv...', '..vvvv..', '..vvve..', '.vvvvvv.', '.vvvvvv.', '.nnnsss.', '.nnnssks', '..nssss.'),
  },
  torso: {
    down: P(6, 0, 'vvvvvvvvvvvv', 'vvgkttttkgvv', 'v.hgttttgh.v', '..hkggggkh..', '..sktttts..', '...vhhhhv...'),
    up: P(6, 0, 'vvvvvvvvvvvv', 'vvvvvvvvvvvv', 'v.vvvvvvvv.v', '..hktttkhh..', '..sktttkss..', '...hhhhhh...'),
    side: P(3, 0, 'vvvvv..', 'vvtttt.', 'vgtttt.', '.vgggvv', '.htttt.', '.hhhht.'),
  },
  robe: P(5, 4, '.hvhhhhvh.', '.hvhhhhvh.', 'hhvhhhhvhh', 'hhvhhhhvhh', 'gggggggggg'),
  arm: P(1, 4, 'vvv', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: staff(['lll', 'lel', 'lll', '.v.']),
};

/** Burst Cistern: a squat wrought hauling a big pale stone jar of raw ley, aether at the stopper. */
export const BURST_CISTERN: FigureSpec = {
  ...SAPPER,
  mats: { ...SAPPER.mats, h: STONE, n: STONE, s: STONE, b: VERDI, l: STONE, w: VERDI, c: STONE, v: [0x6e6a5c, 0x948e7c, 0xb8b09a, 0xccc4ae], f: AETH, g: VERDI, o: GLOW },
  head: wroughtHead,
};

/** Drawer: a stout wrought under a brass helm, a bronze tank of aether on its hip, its gauge glowing. */
export const DRAWER: FigureSpec = {
  ...BURST_CISTERN,
  mats: { ...BURST_CISTERN.mats, g: BRONZE, v: BRONZE, w: VERDI, f: AETH },
  head: spoutHead,
};

// ---------------------------------------------------------------------------
// The Strider's walker: a bronze cistern-body carried high on four thin jointed legs, an aether lamp
// at its front, no head; a wrought rides in the seat on top.

/** Profile, facing right: the tank, the team band, the lamp; legs knee back behind and forward in front. */
const WALKER_SIDE_BODY = [
  '...........gggggggggg...........', // 13 seat rim
  '.........cccccccccccccc.........', // 14 tank
  '........cccctttttttttcccoo......', // 15 team band, lamp
  '........cccccccccccccccoo.......', // 16
  '.........gggggggggggggg.........', // 17 trim
  '...........cccccccccc...........', // 18 belly
];
// hind legs kick back to a knee then drop; fore legs reach forward then drop (thin stilts, one pixel)
const WALKER_GAIT: Gait[] = [
  { hn: [11, 10, 9, 8, 8, 8, 8, 8, 8, 8, 8], hf: [13, 12, 11, 10, 10, 10, 10, 10, 10, 10, 10], fn: [20, 21, 22, 23, 23, 23, 23, 23, 23, 23, 23], ff: [18, 19, 20, 21, 21, 21, 21, 21, 21, 21, 21] },
  { hn: [11, 10, 9, 8, 7, 6, 6, 5, 5, 4, 4], hf: [13, 12, 11, 11, 11, 12, 12, 13, 13, 14, 14], fn: [20, 21, 22, 23, 24, 25, 25, 26, 26, 27, 27], ff: [18, 19, 20, 20, 20, 19, 19, 18, 18, 17, 17] },
  { hn: [11, 10, 9, 8, 8, 8, 8, 8, 8, 8, 8], hf: [13, 12, 11, 11, 11, 11, 10, 10], fn: [20, 21, 22, 23, 23, 23, 23, 23, 23, 23, 23], ff: [18, 19, 20, 21, 21, 21, 20, 20] },
  { hn: [11, 10, 10, 10, 11, 11, 12, 12, 13, 13, 13], hf: [13, 12, 11, 10, 9, 8, 8, 7, 7, 6, 6], fn: [20, 21, 21, 21, 20, 20, 19, 19, 18, 18, 18], ff: [18, 19, 20, 21, 22, 23, 23, 24, 24, 25, 25] },
];
const walkerSide = WALKER_GAIT.map((g) => onCanvas(13, ...WALKER_SIDE_BODY, ...legRows(11, g, 'c', 'f', 1, false)));
/** Head-on and from behind: the round tank, legs splayed wide like a water-strider's. */
const WALKER_FRONT_BODY = [
  '...........gggggggggg...........', // 13
  '..........cccccccccccc..........', // 14
  '.........cccttttttttccc.........', // 15
  '.........cccccooccccccc.........', // 16 lamp
  '..........gggggggggggg..........', // 17
  '...........cccccccccc...........', // 18
];
const WALKER_BACK_BODY = WALKER_FRONT_BODY.map((r, j) => (j === 3 ? '.........ccccccccccccccc.........'.slice(0, 32) : r));
const splay = (lift: number, side: -1 | 1): Leg => {
  // out from the hip and down, lifted legs shorter
  const xs = [0, 1, 2, 3, 4, 4, 4, 4, 4, 4, 4].map((d) => 16 + side * (5 + d) - (side < 0 ? 1 : 0));
  return xs.slice(0, xs.length - lift);
};
const WALKER_FRONT_GAIT: Gait[] = [0, 1, 0, 2].map((k) => ({
  fn: splay(k === 1 ? 2 : 0, -1),
  ff: splay(k === 2 ? 2 : 0, 1),
  hn: splay(0, -1).map((x) => x + 2),
  hf: splay(0, 1).map((x) => x - 2),
}));
const walkerFront = WALKER_FRONT_GAIT.map((g) => onCanvas(13, ...WALKER_FRONT_BODY, ...legRows(11, g, 'c', 'f', 1, false)));
const walkerBack = WALKER_FRONT_GAIT.map((g) => onCanvas(13, ...WALKER_BACK_BODY, ...legRows(11, g, 'c', 'f', 1, false)));
const WALKER = { down: walkerFront, up: walkerBack, side: walkerSide, seat: 19 };

/** Strider: a wrought rider in the seat of a long-legged bronze walker. */
export const STRIDER: FigureSpec = {
  mats: { h: STONE, v: VERDI, e: AETH, o: GLOW, t: R.team, s: STONE, l: STONE, b: VERDI, w: STONE, d: BRONZE, g: VERDI, i: VERDI, c: BRONZE, f: R.dark, n: STONE },
  head: wroughtHead,
  torso: PIER_GUARD.torso,
  arm: P(1, 4, 'vhh', 'hhh', '.hh', '.hh', '.hh'),
  weapon: nozzle,
  mount: WALKER,
};

// ---------------------------------------------------------------------------
// Recasting shared frames in stone and bronze

const INK = 0x171717;
/** The hill troll's hide and hair (monsters.ts), as in wildUnits.ts. */
const TROLL_SKIN = [0x2e2f28, 0x47483c, 0x646654, 0x84866e];
const TROLL_HAIR = [0x1c1c18, 0x2c2c26, 0x3e3e34, 0x52524a];

/** The Cistern Golem: the troll's frame in dressed stone with mortar courses, verdigris where its hair was, aether at the brow. */
export function golemFrom(src: Pix): Pix {
  const p = src.clone();
  let top = p.h;
  for (let i = 0; i < p.px.length; i++) if (p.px[i] && TROLL_SKIN.includes(p.px[i] & 0xffffff)) top = Math.min(top, Math.floor(i / p.w));
  for (let i = 0; i < p.px.length; i++) {
    const v = p.px[i];
    if (!v) continue;
    const c = v & 0xffffff;
    const x = i % p.w,
      y = Math.floor(i / p.w);
    let k = TROLL_SKIN.indexOf(c);
    if (k >= 0) {
      // courses of dressed stone, a bronze band at the chest, and the cistern's glow under the brow
      const course = (y - top) % 4 === 3 || (((y - top) >> 2) % 2 ? x + 2 : x) % 6 === 0;
      const ramp = y === top + 9 || y === top + 10 ? VERDI : y > top + 2 && y < top + 5 && hash2(x, y, 5) < 0.45 ? AETH : STONE;
      p.px[i] = 0x1000000 | ramp[course && ramp === STONE ? Math.max(0, k - 1) : k];
      continue;
    }
    k = TROLL_HAIR.indexOf(c);
    if (k >= 0) p.px[i] = 0x1000000 | VERDI[k];
    // the troll's log club becomes a cudgel of bronze gone green
    k = R.wood.indexOf(c);
    if (k >= 0) p.px[i] = 0x1000000 | VERDI[Math.min(3, k + 1)];
  }
  return p;
}

/**
 * Recast another people's engine or flier in limestone and verdigris bronze (team colour and ink kept).
 * `timber` keeps an engine's wooden frame and turns only its grey stone and iron: limestone for the
 * light, verdigris for the fittings (a frame all in verdigris read as a dark green block).
 */
export function stonify(src: Pix, team: number, timber = false): Pix {
  const p = src.clone();
  for (let i = 0; i < p.px.length; i++) {
    const v = p.px[i];
    if (!v) continue;
    const c = v & 0xffffff;
    if (c === INK || isTeam(c, team === 0 ? 0 : 1)) continue;
    const r = (c >> 16) & 255,
      g = (c >> 8) & 255,
      b = c & 255;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (timber && Math.max(r, g, b) - Math.min(r, g, b) > 0.18 * Math.max(r, g, b, 1)) continue;
    // light surfaces become dressed stone, the rest bronze gone green
    const ramp = lum > 0.42 ? STONE : VERDI;
    const k = Math.max(0, Math.min(3, Math.floor(lum * 5.2) - (ramp === STONE ? 1 : 0)));
    p.px[i] = 0x1000000 | ramp[k];
  }
  return p;
}
