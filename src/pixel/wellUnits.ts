/**
 * The Wellwrought's figures (first pass), on the paper-doll kit (doll.ts, dollUnits.ts): wrought of
 * pale limestone bound in verdigris bronze, with a glowing slot of aether for a face; Tenders in
 * leather aprons; the Undrunk and Councillor Ashlar in stone-grey robes. The Cistern Golem is the
 * hill troll's frame recut in dressed stone; the Ley Lance and the Sounding Kite are drawn here too.
 *
 * Aether here is a sea-green cyan (hue under 0.47) and the verdigris greener still (hue 0.38–0.40, which the
 * screen grade turns a clear verdigris rather than its teal-to-blue shift): the team swap
 * treats hue 0.47–0.62 as side 0's colour, and would repaint anything bluer in another side's hue.
 */
import { Doll, R, part, type Mats, type Part, type View } from './doll';
import { flipX, teamed, tint } from './mw';
import { turned } from './flyers';
import type { FrameSet, MWFrames } from './mwUnits';
import { pick, carry, staff, SAPPER, type FigureSpec } from './dollUnits';
import { onCanvas } from './mounts';
import { Pix, hash2 } from './Pix';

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
  mats: { h: VERDI, c: R.cloth, a: R.leather, t: R.team, b: R.leather, l: R.leather, s: R.skin, w: R.steel, d: R.wood, g: R.gold, q: STONE },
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
  // a dressed stone block strapped to his back (a pick alone left him the other peoples' worker)
  pack: { down: P(-2, 4, 'qqqqqq', 'qqqqqq', 'qQqqqq', 'qqqqqq', 'qqqqqQ'), side: P(10, 4, 'qqqqqq', 'qqqqqq', 'qQqqqq', 'qqqqqq', 'qqqqqQ'), up: P(3, 4, 'qqqqqq', 'qqqqqq', 'qQqqqq', 'qqqqqq', 'qqqqqQ') },
};

/** Pier Guard: a broad stone soldier behind a slab shield rimmed in bronze, a stone maul in the other hand. */
export const PIER_GUARD: FigureSpec = {
  build: 'stout',
  // (the slab in pale dressed limestone: in the body's own stone it vanished into him)
  mats: { h: STONE, v: VERDI, o: GLOW, t: R.team, s: STONE, l: STONE, b: VERDI, w: STONE, p: [0x8a8676, 0xa8a492, 0xc4bfaa, 0xd8d3be], d: BRONZE },
  head: wroughtHead,
  torso: {
    down: P(5, 0, 'vvhhhhhhvv', 'hhtttttthh', 'hhtttttthh', 'vhtttttthv', 'hhhhhhhhhh', '.vvvvvvvv.'),
    up: P(5, 0, 'vvhhhhhhvv', 'hhhttttHhh', 'hhhttttHhh', 'vhhhhhhhhv', 'hhhhhhhhhh', '.vvvvvvvv.'),
    side: P(3, 0, '.vhhhv.', 'hhtttth', 'hhtttth', 'vhttthv', 'hhhhhhh', '.vvvvv.'),
  },
  arm: P(1, 4, 'vhh', 'hhh', 'hhh', '.hh', '.hh'),
  weapon: maul,
  // a slab of dressed stone taller than its torso: the line that doesn't move
  shieldFore: true,
  shield: {
    // (the slab in its own pale limestone and a column wider: in the maul's stone the pale maul head was
    // the thing a blind test saw, a mace, and the slab was lost)
    // (full height, shoulder to shin: shorter, beside the arm it read as a hammer head)
    front: P(4, 2, 'DDDDDDDDD', 'DpppppppD', 'DppptpppD', 'DpptttppD', 'DppptpppD', 'DpppppppD', 'DpppppppD', 'DpppppppD', 'DpppppppD', 'DpppppppD', 'DpppppppD', 'DpppppppD', '.DDDDDDD.'),
    // (rimmed in dark bronze, so the pale slab parts from his pale stone body)
    // (side on, turned a little to the camera so its face and cross show: edge-on, a 3px pale strip read as
    // a pack on his front)
    side: P(2, 2, 'DDDDDD', 'DppppD', 'DpptpD', 'DptttD', 'DpptpD', 'DppppD', 'DppppD', 'DppppD', 'DppppD', 'DppppD', 'DppppD', 'DppppD', '.DDDD.'),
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
  // (the hem parted over the feet: a full-width hem stood her on a plinth)
  robe: P(5, 4, '.hvhhhhvh.', '.hvhhhhvh.', 'hhvhhhhvhh', 'hhvhh.hvhh', '.gggg.ggg.'),
  arm: P(1, 4, 'vvv', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: staff(['lll', 'lel', 'lll', '.v.']),
};

/** Burst Cistern: a squat wrought hauling a big pale stone jar of raw ley, aether at the stopper. */
/** Fired clay, dark and warm: the Burst Cistern's jar (in pale stone it was the Pier Guard's slab at a glance). */
const CLAY = [0x4a3424, 0x6a4a32, 0x8a6444, 0xa47e5a];
// (bigger, and cracked through with aether about to burst: a plain jar with a glowing band was a Spout's or a
// Drawer's variant in blind tests at both zooms)
const CISTERN_JAR = ['...fff...', '...vvv...', '..vvvvv..', '.vvvfvvv.', 'vvvvvfvvv', 'vvfvvfvvv', 'vvvfvvvfv', 'vvvvfvvfv', '.vvvvvfv.', '..vvvvv..', '...vvv...'];
export const BURST_CISTERN: FigureSpec = {
  ...SAPPER,
  // (a plain stone jar, its hoops in the jar's own stone: banded, it was the Lionguard's powder keg)
  mats: { ...SAPPER.mats, h: STONE, n: STONE, s: STONE, b: VERDI, l: STONE, w: VERDI, c: STONE, v: CLAY, u: CLAY, f: AETH, g: VERDI, o: GLOW },
  // a round stone dome with its aether core glowing through (under the wrought's cap it was the Pier Guard's
  // and the Drawer's double at a glance)
  head: {
    down: P(3, 5, '..hh..', '.hhhh.', 'hhoohh', 'hhoohh', '.hhhh.', '..hh..'),
    up: P(3, 5, '..hh..', '.hhhh.', 'hhhhhh', 'hhhhhh', '.hhhh.', '..hh..'),
    side: P(3, 5, '..hh..', '.hhhh.', 'hhhhoo', 'hhhhoo', '.hhhh.', '..hh..'),
  },
  // (empty-handed: the sapper's banded keg in its hands read as the Lionguard's powder keg)
  weapon: undefined,
  // its own stone jar on the back, a seam of raw aether glowing round it (it carried the sapper's banded keg:
  // a blind test read it as the Pier Guard and the Drawer)
  pack: { down: P(-1, 12, ...CISTERN_JAR), side: P(9, 12, ...CISTERN_JAR), up: P(8, 12, ...CISTERN_JAR) },
};

/**
 * Drawer: a stout wrought under a brass helm, a tall glass tank of aether on its back rising over one shoulder
 * (centred over the helm, the tank read as a television for a head)
 * (with only the hip tank, under the Spout's helm, the two were one figure in a blind test).
 */
const DRAWER_TANK = ['..gggggg..', '.gggggggg.', '.gffffffg.', '.gfooffgg.', '.gffffffg.', '.gfffoffg.', '.gffffffg.', '.gggggggg.', '.gffffffg.', '.gffffffg.', '..gggggg..'];
export const DRAWER: FigureSpec = {
  ...BURST_CISTERN,
  mats: { ...BURST_CISTERN.mats, g: BRONZE, v: BRONZE, w: VERDI, f: AETH },
  // (the wrought's cap, not the Spout's diving helm: under the same helm the two were twins)
  head: wroughtHead,
  pack: {
    down: P(1, 12, ...DRAWER_TANK),
    side: P(8, 12, ...DRAWER_TANK.map((r) => r.slice(2, 9))),
    up: P(9, 12, ...DRAWER_TANK),
  },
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
/**
 * A water-strider's legs: each from the hip up to a knee raised above the tank, then down and out to a
 * splayed foot (legs that only hung down from the tank made a table on stilts). `legs` is hip, knee and
 * foot per leg; far legs in the forced-dark coat. Drawn into the 32-row canvas over the body rows.
 */
function walkerFrame(body: string[], legs: { hip: [number, number]; knee: [number, number]; foot: [number, number]; far: boolean }[]): Part {
  const g = Array.from({ length: 32 }, (_, y) => (y >= 13 && y < 13 + body.length ? body[y - 13] : '.'.repeat(32)).split(''));
  const line = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n),
        y = Math.round(y0 + ((y1 - y0) * i) / n);
      // over the tank only where it's empty: the legs pass behind the body; a pixel wide, a water-strider's
      // (two wide, for the old shrink to three-quarters, the four legs were bars and the walker a gate)
      if (x >= 0 && y >= 0 && x < 32 && y < 32 && g[y][x] === '.') g[y][x] = ch;
    }
  };
  // far legs first, so the near ones cross over them
  for (const l of [...legs].sort((p, q) => Number(q.far) - Number(p.far))) {
    const ch = l.far ? 'C' : 'c';
    line(l.hip[0], l.hip[1], l.knee[0], l.knee[1], ch);
    line(l.knee[0], l.knee[1], l.foot[0], l.foot[1], ch);
    g[l.knee[1]][l.knee[0]] = 'g'; // a verdigris knee joint
    g[l.foot[1]][l.foot[0]] = l.far ? 'F' : 'f';
  }
  return onCanvas(0, ...g.map((r) => r.join('')));
}
const STEP = [0, 1, 0, -1];
// profile: hind pair kneeing up behind, fore pair up in front, the feet stepping in turn
const walkerSide = STEP.map((st) =>
  walkerFrame(WALKER_SIDE_BODY, [
    { hip: [10, 16], knee: [5, 9], foot: [2 + st, 30], far: false },
    { hip: [12, 16], knee: [8, 10], foot: [6 - st, 30], far: true },
    { hip: [22, 16], knee: [27, 9], foot: [30 - st, 30], far: false },
    { hip: [20, 16], knee: [24, 10], foot: [26 + st, 30], far: true },
  ]),
);
// head-on and from behind: legs splayed wide either side, knees high
const walkerLegs = (st: number) => [
  { hip: [11, 16] as [number, number], knee: [4, 9] as [number, number], foot: [1, 30 - Math.max(0, st)] as [number, number], far: false },
  { hip: [21, 16] as [number, number], knee: [28, 9] as [number, number], foot: [31, 30 - Math.max(0, -st)] as [number, number], far: false },
  { hip: [12, 17] as [number, number], knee: [7, 11] as [number, number], foot: [5, 30] as [number, number], far: true },
  { hip: [20, 17] as [number, number], knee: [25, 11] as [number, number], foot: [27, 30] as [number, number], far: true },
];
const walkerFront = STEP.map((st) => walkerFrame(WALKER_FRONT_BODY, walkerLegs(st * 2)));
const walkerBack = STEP.map((st) => walkerFrame(WALKER_BACK_BODY, walkerLegs(st * 2)));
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


// ---------------------------------------------------------------------------
// The Ley Lance: a long bronze projector banded in verdigris on a timber carriage, a limestone breech
// glowing with aether behind it and a lens at the muzzle. Drawn like the other engines (siege.ts): 32×32,
// three views, wheels turning on the walk, the lens brightening into a beam on the strike.

const TIMBER = [0x4e3e2c, 0x6e5a42, 0x8e7858, 0xa8926e];
/** One step darker, for the far wheel (forced-dark letters went to near black and read as a hole). */
const far = (r: number[]) => [r[0], r[0], r[1], r[2]];
const LANCE_MATS: Mats = { d: TIMBER, s: STONE, v: VERDI, b: BRONZE, i: BRONZE, e: AETH, o: GLOW, t: R.team, j: far(BRONZE), m: far(TIMBER) };
const LANCE_SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];

/** A 32×32 char grid for one layer of the engine. */
class Grid {
  g: string[][] = Array.from({ length: 32 }, () => Array<string>(32).fill('.'));
  dot(x: number, y: number, ch: string) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < 32 && y < 32) this.g[y][x] = ch;
  }
  fill(x: number, y: number, w: number, h: number, ch: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, ch);
  }
  /** A straight run, `thick` rows deep. */
  line(x0: number, y0: number, x1: number, y1: number, ch: string, thick = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= n; s++) for (let t = 0; t < thick; t++) this.dot(x0 + ((x1 - x0) * s) / n, y0 + ((y1 - y0) * s) / n + t, ch);
  }
  disc(cx: number, cy: number, r: number, ch: string) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 0.5) this.dot(cx + x, cy + y, ch);
  }
  part(): Part {
    return part(0, 0, ...this.g.map((r) => r.join('')));
  }
}

/** A spoked wheel in profile: bronze rim, timber spokes turned 45° between walk frames. */
function wheel(f: Grid, cx: number, cy: number, turn: number, far: boolean) {
  const rim = far ? 'j' : 'i',
    spoke = far ? 'm' : 'd';
  for (let y = -4; y <= 4; y++)
    for (let x = -4; x <= 4; x++) {
      const d = Math.sqrt(x * x + y * y); // determinism: view (sprite art)
      if (d > 3 && d < 4.6) f.dot(cx + x, cy + y, rim);
    }
  const spokes = turn ? [[1, 1], [1, -1]] : [[1, 0], [0, 1]];
  for (const [dx, dy] of spokes) f.line(cx - dx * 3, cy - dy * 3, cx + dx * 3, cy + dy * 3, spoke);
  f.dot(cx, cy, far ? 'j' : 'b');
}

/** One frame: `arm` 0 rest, 1 charging, 2 firing, 3 wrecked. */
function lanceFrame(view: View, turn: number, arm: number): Pix {
  const back = new Grid(),
    body = new Grid(),
    front = new Grid();
  if (view === 'side') {
    wheel(back, 21, 25, turn, true);
    // the carriage bed, struts up to the tube and a team cloth hung from the bed
    body.fill(4, 20, 21, 3, 'd');
    body.fill(9, 23, 9, 2, 't');
    body.line(12, 19, 10, 20, 'd');
    body.line(19, 17, 21, 20, 'd');
    // the limestone breech, banded, its aether core showing
    body.fill(5, 12, 8, 8, 's');
    body.fill(5, 12, 8, 1, 'v');
    body.fill(7, 15, 3, 2, arm === 3 ? 's' : 'o');
    // the tube, rising toward the muzzle (drooping when wrecked), banded in verdigris
    const tip: [number, number] = arm === 3 ? [26, 18] : [27, 12];
    body.line(13, 15, tip[0], tip[1], 'b', 2);
    for (const t of [0.3, 0.65]) body.fill(13 + (tip[0] - 13) * t, 15 + (tip[1] - 15) * t - 1, 1, 4, 'v');
    // the lens at the muzzle
    body.fill(tip[0], tip[1] - 1, 3, 4, 'e');
    if (arm !== 3) body.fill(tip[0] + 1, tip[1], 1, 2, 'o');
    if (arm >= 1 && arm <= 2) body.fill(tip[0] + 3, tip[1], arm === 2 ? 3 : 1, 2, 'o');
    wheel(front, 8, 25, turn, false);
  } else {
    // head-on (down) the lens faces the camera; from behind (up) the glowing breech does
    for (const x of [5, 26]) {
      const g = x < 16 ? front : back;
      g.fill(x, 20, 2, 9, 'i');
      g.fill(x, 21 + turn * 3, 2, 2, 'd');
    }
    body.fill(7, 19, 19, 3, 'd');
    body.fill(11, 22, 10, 2, 't');
    body.fill(14, 17, 4, 2, 'd');
    if (view === 'down') {
      body.disc(16, 12, 5, 'b');
      body.fill(11, 12, 11, 1, 'v');
      body.disc(16, 12, 3, 'e');
      body.disc(16, 12, arm >= 1 && arm <= 2 ? 2 : 1, 'o');
    } else {
      body.fill(10, 9, 12, 10, 's');
      body.fill(10, 9, 12, 1, 'v');
      body.fill(14, 5, 4, 4, 'b');
      body.fill(13, 12, 6, 4, 'o');
    }
  }
  const d = new Doll(32, 32);
  d.put(back.part(), 0, 0, LANCE_MATS, 0);
  d.put(body.part(), 0, 0, LANCE_MATS, 1);
  d.put(front.part(), 0, 0, LANCE_MATS, 2);
  return d.render();
}

/** The Ley Lance's frames in the shared engine layout (eight facings; diagonals turned toward or away). */
export function lanceFrames(team: number): MWFrames {
  const DIR8: ('down' | 'up' | 'right' | 'left')[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view: View = D === 'left' || D === 'right' ? 'side' : D;
    const tilt = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const fx = (p: Pix) => {
      const q = tilt ? turned(p, tilt) : p;
      return teamed(D === 'left' ? flipX(q) : q, team);
    };
    const row: Pix[] = [];
    for (const s of LANCE_SETS)
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'idle') row.push(fx(lanceFrame(view, 0, 0)));
        else if (s.action === 'walk') row.push(fx(lanceFrame(view, i % 2, 0)));
        else if (s.action === 'attack') row.push(fx(lanceFrame(view, 0, [0, 1, 2, 2][i])));
        else {
          const wreck = fx(i === 0 ? lanceFrame(view, 0, 0) : lanceFrame('side', 0, 3));
          row.push(i === 0 ? tint(wreck, 0.92, 14) : tint(wreck, i === 1 ? 0.95 : 0.8));
        }
      }
    frames.push(row);
  }
  return { frames, w: 32, h: 32, ax: 16, ay: 29, sets: LANCE_SETS.map((s) => ({ ...s })) };
}

/**
 * The Sounding Kite: a diamond kite on crossed spars, team-dyed above and pale canvas below, flown on a
 * sounding line knotted with ribbons and a brass plumb at its end (a box kite of two stacked cells read
 * as a red map pin) (letters as the hand-drawn scouts' key in mwUnits.ts). The line sways on the walk, its
 * kinks joined edge to edge (corner to corner, it broke into dots drawn twice the size).
 */
// a box kite, two cells on struts (a diamond like the Kite Engine's, the two kites were told apart only by name)
export const SOUNDING_KITE = [
  ['................', '...kkkkkkkkkk...', '...kTTTbbTTTk...', '...kTTTbbTTTk...', '...kkkkkkkkkk...', '....b......b....', '....b......b....', '...kkkkkkkkkk...', '...kcccbbccck...', '...kcccbbccck...', '...kkkkkkkkkk...', '.......k........', '......rkr.......', '.......kk.......', '.......k........', '......kyk.......'],
  ['................', '...kkkkkkkkkk...', '...kTTTbbTTTk...', '...kTTTbbTTTk...', '...kkkkkkkkkk...', '....b......b....', '....b......b....', '...kkkkkkkkkk...', '...kcccbbccck...', '...kcccbbccck...', '...kkkkkkkkkk...', '........k.......', '.......rkr......', '.......kk.......', '........k.......', '.......kyk......'],
];
