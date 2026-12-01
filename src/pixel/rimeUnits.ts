/**
 * The Rimebound's figures, on the paper-doll kit (doll.ts, dollUnits.ts): tall, thin, spiked folk
 * in bone-white wool and frost-violet plate, with black hollows where faces should be and a pin of
 * violet light for eyes. Team colour is a solid block on the chest. Their beasts are redrawn from the
 * lair monsters (monsters.ts): the Barrow Hound from the warg, the Wearer from the hill troll; the
 * Cold Maw, a crawling mouth, is drawn here. Grim and cold per docs/ART-DIRECTION.md: the violet
 * is magic, the only saturated thing on them besides team colour.
 *
 * Violets sit past hue 250° and the ice stays under 30% saturation: sides 2–7 repaint any
 * cyan-to-blue (165–245°, saturated) pixel as team colour (mw.ts toTeamHue).
 */
import { Doll, R, part, type Part, type Mats, type View } from './doll';
import { bow, carry, pick, staff, type FigureSpec } from './dollUnits';
import { Grid, monsterFrame } from './monsters';
import { fallen, flipX, teamed, tint } from './mw';
import { Pix, hash2 } from './Pix';
import type { FrameSet, MWFrames } from './mwUnits';

const P = part;

/** Ramps, dark → light. */
/** Bone-white wool and hide: cool, never pure white. */
const BONEW = [0x55545c, 0x7c7b86, 0xa6a5b0, 0xcac9d2];
/** The archer's pale bow: a step lighter, so the arc reads off the body. */
const PALE = [0x7c7b86, 0xa6a5b0, 0xcac9d2, 0xdedde4];
/** Frost-violet plate and mantles. */
const FROST = [0x302842, 0x4a3e66, 0x6a5c8e, 0x8e84b8];
/** Ice: blue-white crust and blades. */
const ICE = [0x56646e, 0x8094a0, 0xaabcc6, 0xdae6ec];
/** What is left of their skin: grey, cold, a little blue. */
const DEAD = [0x4a4c58, 0x6c7080, 0x9298a8, 0xb4bac8];
/** The hollow where a face was. */
const HOLLOW = [0x0e0d12, 0x18161e, 0x24212c, 0x302c3a];
/** Violet light: the Mouth looking out through them. */
const GLOW = [0x4a2a8a, 0x7a4ad0, 0xb080ff, 0xe0c8ff];
/** Cold light in Hild's staff, a paler violet. */
const COLD = [0x6a5ab0, 0x9a8ae0, 0xd0c8f8, 0xf0ecff];

// ---------------------------------------------------------------------------
// Weapons

/** A jagged blade of ice, raised, mid-swing, struck. */
const iceBlade: [Part, Part, Part] = [
  P(5, 6, 'w......', 'ww.....', '.ww....', '..ww...', '...ww..', '....wg.', '....gd.', '......g'),
  P(1, 5, '......w', '.....ww', '....ww.', '.g.ww..', '..g....', '.d.g...', 'g......'),
  P(0, 1, '.g.......', 'dgwwwwwww', '.g.w.w.w.'),
];
/** The Whitesinger's staff: a bone fork holding a violet light. */
const singerStaff = staff(['n.n', 'nen', '.e.', '.n.']);
/** Hild's staff: cold light caught in ice. */
const hildStaff = staff(['geg', 'eee', 'geg', '.g.']);
/** The Cold Seed: a frozen orb with a violet heart, carried at the hip. */
const seedOrb: [Part, Part, Part] = [
  P(2, 6, '..w..', '.www.', 'wwgww', 'wgggw', 'wwgww', '.www.', '..s..'),
  P(2, 6, '..w..', '.wgw.', 'wgggw', 'wwgww', 'wwwww', '.www.', '..s..'),
  P(1, 2, '.www...', 'wwgww..', 'wgggwss', 'wwgww..', '.www...'),
];

// ---------------------------------------------------------------------------
// Figures

/** Worker: hooded in pale wool, a hollow under the hood, frost-violet sleeves, an ice-headed pick. */
export const PALE_HAND: FigureSpec = {
  squat: true,
  mats: { h: BONEW, c: FROST, t: R.team, b: HOLLOW, l: FROST, s: DEAD, w: ICE, d: R.wood, g: R.gold, q: HOLLOW, e: GLOW },
  head: {
    down: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhqqqqhh', 'hqeqqeqh', '.hqqqqh.'),
    up: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(4, 5, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhqqq', 'hhhhhqeq', '.hhhhqq.'),
  },
  torso: {
    down: P(5, 0, '..hhhhhh..', '.hhtttthh.', 'chkttttkhc', 'chkttttkhc', 'chkttttkhc', 'sskcccckss'),
    up: P(5, 0, '..hhhhhh..', '.hhtttthh.', 'chkttttkhc', 'chkttttkhc', 'chkttttkhc', 'sskcccckss'),
    side: P(3, 0, '.hhhh..', 'hhtttc.', 'hhtttt.', '.ctttt.', '.ttttt.', '.ccccc.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: pick,
  carry,
};

/** Melee: a spiked frost-violet helm with a hollow visor, spiked pauldrons, rime on the rags, an ice blade. */
export const FROSTBITTEN: FigureSpec = {
  mats: { h: FROST, i: ICE, t: R.team, p: BONEW, b: HOLLOW, l: FROST, s: DEAD, w: ICE, g: FROST, d: HOLLOW, q: HOLLOW, e: GLOW },
  head: {
    down: P(4, 5, 'i..ii..i', '.ihhhhi.', 'hhhhhhhh', 'hqqqqqqh', 'hqeqqeqh', '.hqqqqh.'),
    up: P(4, 5, 'i..ii..i', '.ihhhhi.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(3, 5, '..i.i...', '.ihhhhi.', 'hhhhhhhh', 'hhhhqqqh', 'hhhhqeqh', '.hhhqqq.'),
  },
  torso: {
    down: P(5, 0, 'i.hhhhhh.i', 'ihhtttthhi', '.ppttttpp.', '.ppttttpp.', '.ipttttpi.', '.sspbbpss.'),
    up: P(5, 0, 'i.hhhhhh.i', 'ihhtttthhi', '.ppttttpp.', '.ppttttpp.', '.ipttttpi.', '.sspbbpss.'),
    side: P(3, 0, '.ihhi..', 'ihtttt.', 'hhtttt.', '.ptttt.', '.ptttb.', '.ppppp.'),
  },
  arm: P(1, 4, 'ihh', 'hhh', '.pp', '.pp', '.ss'),
  weapon: iceBlade,
};

/** Ranged: a lean, hooded archer in bone wool over frost-violet, a pale bow. */
export const RIME_ARCHER: FigureSpec = {
  build: 'lean',
  mats: { h: BONEW, t: R.team, b: FROST, l: FROST, s: DEAD, w: ICE, d: HOLLOW, c: BONEW, n: ICE, v: PALE, y: ICE, q: HOLLOW, e: GLOW },
  head: {
    down: P(3, 5, '..hh..', '.hhhh.', 'hhhhhh', 'hqqqqh', 'heqqeh', '.hqqh.'),
    up: P(3, 5, '..hh..', '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 5, 'hh.....', 'hhhhh..', 'hhhhhh.', 'hhhhqqq', 'hhhhqeq', '.hhhqq.'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'bhhtttthhb', 'bbdttttdbb', 'bbdttttdbb', 'ssdttttdss', '..cccccc..'),
    up: P(5, 0, '.hhhhhnnh.', 'hhhttttbhh', 'bbdttttdbb', 'bbdttttdbb', 'ssdttttdss', '..cccccc..'),
    side: P(3, 0, 'nhhh...', 'bhttth.', 'bbtttt.', '.btttt.', '.btttb.', '.cccc..'),
  },
  arm: P(0, 4, 'bb', 'bb', 'bb', 'bb', 'ss'),
  weapon: bow,
};

/** Caster: a tall bone-white robe and headdress, a hollow face, a bone fork holding violet light. */
export const WHITESINGER: FigureSpec = {
  mats: { h: BONEW, t: R.team, g: FROST, s: DEAD, d: HOLLOW, e: GLOW, n: ICE, q: HOLLOW },
  head: {
    down: P(4, 6, '...nn...', '..nhhn..', '..hhhh..', '.hhhhhh.', 'hhqqqqhh', 'hheqqehh', '.hhqqhh.'),
    up: P(4, 6, '...nn...', '..nhhn..', '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(4, 6, '..nn....', '..nhhn..', '..hhhh..', '.hhhhhh.', 'hhhhhqqq', 'hhhhhqeq', '.hhhhqq.'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhkttttkhh', 'hhkttttkhh', 'hhkttttkhh', 'sskttttkss', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhkttttkhh', 'hhkttttkhh', 'hhkttttkhh', 'sskttttkss', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'hhtttt.', '.htttt.', '.gtttgg', '.htttt.', '.hhhht.'),
  },
  robe: P(5, 4, '.hghhhhgh.', '.hghhhhgh.', 'hhghhhhghh', 'hhghhhhghh', 'gggggggggg'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: singerStaff,
};

/** Hild Who Gave the Sun: tall, a crown of ice spikes over a hollow, a violet mantle, cold light in ice. */
export const HILD: FigureSpec = {
  mats: { h: FROST, c: BONEW, t: R.team, g: ICE, i: ICE, s: DEAD, d: HOLLOW, e: COLD, q: HOLLOW },
  head: {
    down: P(4, 7, 'i..ii..i', 'ii.ii.ii', '.iiiiii.', '.cccccc.', 'cqqqqqqc', 'cqeqqeqc', '.cqqqqc.', '..cqqc..'),
    up: P(4, 7, 'i..ii..i', 'ii.ii.ii', '.iiiiii.', '.cccccc.', 'cccccccc', 'cccccccc', '.cccccc.', '..cccc..'),
    side: P(4, 7, '..i.i...', '.ii.ii..', '.iiiii..', '.cccccc.', 'cccccqqq', 'cccccqeq', '.ccccqq.', '..ccc...'),
  },
  torso: {
    down: P(5, 0, 'hhhhhhhhhh', 'hhcttttchh', 'hhcttttchh', 'hhcttttchh', 'ssgttttgss', '.hcccccch.'),
    up: P(5, 0, 'hhhhhhhhhh', 'hhhtttthhh', 'hhhtttthhh', 'hhhtttthhh', 'sshtttthss', '.hhhhhhhh.'),
    side: P(3, 0, 'hhhh...', 'hhtttt.', 'hhtttt.', 'hgtttgg', '.htttt.', '.hcccc.'),
  },
  robe: P(5, 4, '.hcccccch.', 'hhcccccchh', 'hhcccccchh', 'hhhhhhhhhh', 'gggggggggg'),
  arm: P(1, 4, 'hhh', 'hhh', 'hh.', '.hh', '.ss'),
  weapon: hildStaff,
};

/** Sapper: a squat hooded thing hugging a frozen seed that bursts on the foe. */
export const COLD_SEED: FigureSpec = {
  build: 'stout',
  squat: true,
  mats: { h: BONEW, n: ICE, s: DEAD, t: R.team, b: FROST, l: FROST, d: HOLLOW, w: ICE, g: GLOW, c: BONEW, q: HOLLOW, e: GLOW },
  head: {
    down: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '.hqqqqh.', '.heqqeh.', '..hqqh..'),
    up: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.hhhhhh.', '..hhhh..'),
    side: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '..hhqqq.', '..hhqeq.', '...hqq..'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhtttttthh', 'bbkttttkbb', 'bbkttttkbb', 'sskttttkss', '..cccccc..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhhtttthhh', 'bbkttttkbb', 'bbkttttkbb', 'sskttttkss', '..cccccc..'),
    side: P(4, 0, '.hhhhh..', 'hhbtttb.', 'bbbtttb.', '.cctttc.', '.bbtttb.', '.cccccc.'),
  },
  arm: P(1, 4, 'hhh', 'hhh', '.bb', '.bb', '.ss'),
  weapon: seedOrb,
};

// ---------------------------------------------------------------------------
// Beasts: the Barrow Hound (from the warg), the Wearer (from the troll), the Cold Maw (drawn here)

/** The warg's pelt (monsters.ts WARG_MATS f), ruff (m) and amber eyes (e). */
const WARG_FUR = [0x1e1b18, 0x332e28, 0x4a433a, 0x645a4c];
const WARG_RUFF = [0x121110, 0x201d1a, 0x302b26, 0x423b33];
const AMBER = [0x8a6a1c, 0xb08a2a, 0xd0a83c, 0xe8c658];
/** The troll's hide (TROLL_MATS s), its mossy hair (m) and its club (R.wood). */
const TROLL_SKIN = [0x2e2f28, 0x47483c, 0x646654, 0x84866e];
const TROLL_HAIR = [0x1c1c18, 0x2c2c26, 0x3e3e34, 0x52524a];
/** A dead troll's hide, gone grey-violet under the frost. */
const CORPSE = [0x3a3644, 0x585266, 0x7a7488, 0x9c96a8];

function swap(src: Pix, map: [number[], number[]][], extra?: (p: Pix, i: number, k: number, from: number[]) => void): Pix {
  const p = src.clone();
  for (let i = 0; i < p.px.length; i++) {
    const v = p.px[i];
    if (!v) continue;
    const c = v & 0xffffff;
    for (const [from, to] of map) {
      const k = from.indexOf(c);
      if (k < 0) continue;
      p.px[i] = 0x1000000 | to[k];
      extra?.(p, i, k, from);
      break;
    }
  }
  return p;
}

/** A Barrow Hound: the warg in a bone-white pelt with a rime-crusted ruff, starved ribs and violet eyes. */
function houndFrom(src: Pix): Pix {
  return swap(
    src,
    [
      [WARG_FUR, BONEW],
      [WARG_RUFF, ICE],
      [AMBER, GLOW],
    ],
    (p, i, k, from) => {
      // the ribs show through: dark bars across the flank
      const x = i % p.w,
        y = Math.floor(i / p.w);
      if (from === WARG_FUR && k > 0 && y >= 17 && y <= 22 && x % 3 === 0) p.px[i] = 0x1000000 | BONEW[k - 1];
    },
  );
}

/** The Wearer: the troll's hide gone corpse-grey, its hair a crust of rime, spikes of ice on the shoulders. */
function wearerFrom(src: Pix): Pix {
  let top = src.h;
  for (let i = 0; i < src.px.length; i++) if (src.px[i] && TROLL_SKIN.includes(src.px[i] & 0xffffff)) top = Math.min(top, Math.floor(i / src.w));
  const p = swap(
    src,
    [
      [TROLL_SKIN, CORPSE],
      [TROLL_HAIR, ICE],
      [AMBER, GLOW],
      // the club: a black, frost-dark bone (a pale one outshone the whole beast)
      [R.wood, FROST],
    ],
    (q, i, k, from) => {
      if (from !== TROLL_SKIN) return;
      const x = i % q.w,
        y = Math.floor(i / q.w);
      // rime crusts the shoulders and back
      if (y < top + 7 && hash2(x, y, 41) < 0.45) q.px[i] = 0x1000000 | ICE[Math.min(3, k + 1)];
    },
  );
  // ice spikes rising from the shoulders: pale shards with a dark root
  for (let x = 1; x < p.w - 1; x++) {
    let y0 = -1;
    for (let y = 0; y < p.h; y++)
      if (p.px[y * p.w + x] && CORPSE.concat(ICE).includes(p.px[y * p.w + x] & 0xffffff)) {
        y0 = y;
        break;
      }
    if (y0 < 3 || y0 > top + 4 || hash2(x, 3, 43) > 0.28) continue;
    const h = 2 + Math.floor(hash2(x, 5, 47) * 3);
    for (let j = 1; j <= h; j++) p.set(x, y0 - j, j === h ? 0x171717 : ICE[j === 1 ? 2 : 3]);
  }
  return p;
}

/** Cold Maw palette: pale flesh, bone plates, ice teeth, the dark gullet, violet eyes, team strap. */
const MAW_MATS: Mats = { f: CORPSE, n: BONEW, i: ICE, q: HOLLOW, e: GLOW, t: R.team };
export const MAW_CELL = 30;

/**
 * The Cold Maw: a low, wide crawling thing that is mostly mouth, on six spindly bone legs, plated
 * along the back with bone and ice. Its jaws gape wider to bite.
 */
function mawFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = MAW_CELL;
  const d = new Doll(W, W);
  const g = new Grid(W, W);
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const gape = swing < 0 ? 0 : swing === 0 ? 1 : swing === 1 ? 3 : 2;
  const lunge = swing === 2 ? 2 : 0;
  const step = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  const by = 19 + bob;
  if (view === 'side') {
    // legs: three pairs, splayed, alternating with the walk
    for (let i = 0; i < 3; i++) {
      const x = 7 + i * 6 + lunge,
        s = (i & 1 ? 1 : -1) * step;
      g.line(x, by + 2, x - 2 + s, 27, 'n', 1.6, 1);
      g.line(x + 2, by + 2, x + 3 - s, 28, 'n', 1.6, 1);
    }
    // the body: a hump of pale flesh, low and long, the mouth end swollen
    g.ellipse(12 + lunge, by, 9, 5, 'f', 0.8, 3);
    g.ellipse(21 + lunge, by + 1, 6, 5.5, 'f', 0.6, 5);
    // bone plates along the spine, fewer toward the mouth
    for (let x = 5; x <= 15; x += 4) g.line(x + lunge, by - 4, x - 1 + lunge, by - 7 - (x % 2), x === 9 ? 'i' : 'n', 2, 1);
    // the team strap round the body
    g.rect(12 + lunge, by - 4, 2, 9, 't');
    // the mouth: the whole front end splits open, a dark gullet between rows of ice teeth
    const mx = 19 + lunge,
      my = by + 1;
    for (let x = mx; x <= 28 + lunge; x++) {
      const open = Math.min(1 + gape, Math.round(((x - mx) / 9) * (2 + gape)));
      for (let y = my - open; y <= my + open; y++) g.set(x, y, 'q');
      if (open > 0 && (x - mx) % 2 === 0) {
        g.set(x, my - open, 'i');
        g.set(x, my + open, 'i');
      }
    }
    g.set(mx - 1, my - 4, 'e');
  } else {
    const front = view === 'down';
    // legs splay out either side
    for (const sx of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const s = (i & 1 ? 1 : -1) * step * sx;
        g.line(15 + sx * (5 + i * 2), by + 1, 15 + sx * (9 + i * 3) + s, 27 - (i === 1 ? 0 : 1), 'n', 1.6, 1);
      }
    g.ellipse(15, by, 11, 6, 'f', 0.8, 3);
    for (let x = 7; x <= 23; x += 3) g.line(x, by - 5, x + (x < 15 ? -1 : 1), by - 8 - (x % 2), x % 6 === 1 ? 'i' : 'n', 2, 1);
    if (front) {
      // the mouth faces you: a wide dark gullet, teeth top and bottom, two violet pinpricks above
      g.ellipse(15, by + 1, 6, 2 + gape * 0.8, 'q');
      for (let x = 10; x <= 20; x += 2) {
        g.set(x, by - 1 - Math.round(gape * 0.8), 'i');
        g.set(x + 1, by + 3 + Math.round(gape * 0.8), 'i');
      }
      g.set(12, by - 4, 'e');
      g.set(18, by - 4, 'e');
      g.rect(8, by - 3, 2, 6, 't');
    } else {
      g.rect(14, by - 5, 2, 11, 't');
    }
  }
  d.put(g.part(), 0, 0, MAW_MATS, 1);
  return d.render({ volume: true });
}

/** The Mouth's Hand palette: pale dead skin, ice-blue knuckles and nails, the dark seam of the palm, a violet eye in it. */
const HAND_MATS: Mats = { f: BONEW, n: ICE, q: HOLLOW, e: GLOW, t: R.team };
export const HAND_CELL = 40;

/**
 * The Mouth's Hand: a great pale hand that walks on its fingers, palm down, the wrist ending in a ragged
 * stump of sky. To take something it rears up and the fingers close.
 */
function handFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = HAND_CELL;
  const d = new Doll(W, W);
  const g = new Grid(W, W);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const rear = swing < 0 ? 0 : swing === 0 ? 3 : swing === 1 ? 5 : 1;
  const curl = swing === 2 ? 4 : 0;
  const step = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  const py = 17 - rear + (act === 'walk' && frame % 2 ? 1 : 0);
  if (view === 'side') {
    // four fingers and a thumb as legs: up from the palm to a knuckle, then down to the nail
    for (let i = 0; i < 4; i++) {
      const bx = 14 + i * 4,
        s = (i & 1 ? 1 : -1) * step,
        kx = bx + 5 + s - curl,
        ky = py - 4 + (i % 2);
      g.line(bx, py + 2, kx, ky, 'f', 2.6, 2.2);
      g.line(kx, ky, kx + 2 - curl, 37 - (curl ? 4 : 0), 'f', 2.2, 1.6);
      g.set(kx, ky, 'n');
      g.set(kx + 2 - curl, 37 - (curl ? 4 : 0), 'n');
    }
    g.line(12, py + 3, 9 - step, 36, 'f', 2.6, 1.8);
    // the back of the hand, and the wrist trailing off into a torn stump
    g.ellipse(18, py + 2, 10, 5, 'f', 0.5, 7);
    g.line(9, py + 1, 2, py - 3, 'f', 5, 3);
    for (let y = py - 6; y <= py; y++) if (hash2(1, y, 9) < 0.6) g.set(1, y, 'q');
    // the team strap of the Mouth's chosen, round the wrist
    g.rect(7, py - 2, 2, 5, 't');
    g.set(20, py, 'e');
  } else {
    const front = view === 'down';
    // the domed back of the hand, high over its fingers
    g.ellipse(20, py, 10, 6, 'f', 0.4, 7);
    // four fingers fanned out, each arching up from the knuckle and down to a nail on the ground
    for (let i = 0; i < 4; i++) {
      const spread = (i - 1.5) * 3.2,
        bx = 20 + (i - 1.5) * 4.2,
        s = (i & 1 ? 1 : -1) * step,
        kx = bx + spread * 0.4,
        ky = py - 4 - (i === 1 || i === 2 ? 1 : 0),
        tx = bx + spread + s,
        ty = 37 - (curl ? 5 : 0);
      g.line(bx, py + 2, kx, ky, 'f', 3, 2.6);
      g.line(kx, ky, tx, ty, 'f', 2.6, 1.8);
      g.set(Math.round(kx), ky, 'n');
      if (front) g.set(Math.round(tx), ty, 'n');
    }
    // the thumb, low on one side
    g.line(10, py + 3, 5 - step, 34 - (curl ? 4 : 0), 'f', 2.8, 2);
    if (front) {
      // the seam of the palm opens on a single violet eye
      g.ellipse(20, py + 2, 3.5, 1.4, 'q');
      g.set(20, py + 2, 'e');
    } else {
      // the wrist, torn off into a stump of sky, with the Mouth's team band
      g.ellipse(20, py - 4, 4, 3, 'f');
      g.rect(17, py - 4, 6, 2, 't');
      for (let x = 17; x <= 23; x++) if (hash2(x, 2, 11) < 0.5) g.set(x, py - 7, 'q');
    }
  }
  d.put(g.part(), 0, 0, HAND_MATS, 1);
  return d.render({ volume: true });
}

/** The 8 headings (0 = south, clockwise via east) to the three drawn views. */
const VIEW8: ('down' | 'side' | 'up')[] = ['down', 'side', 'side', 'side', 'up', 'side', 'side', 'side'];
const SETS: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];

/**
 * Frames for the Rimebound beasts in the shared layout (idle, walk ×4, attack ×4, die ×3; 8 facings):
 * the Barrow Hound (cavalry), the Cold Maw (siege), the Wearer and the Mouth's Hand. Null for anything else.
 */
export function rimeBeast(k: string, team: number): MWFrames | null {
  const draw = k === 'cavalry' ? (v: View, a: 'walk' | 'attack', i: number) => houndFrom(monsterFrame('warg', v, a, i)) : k === 'wearer' ? (v: View, a: 'walk' | 'attack', i: number) => wearerFrom(monsterFrame('troll', v, a, i)) : k === 'siege' ? mawFrame : k === 'hand' ? handFrame : null;
  if (!draw) return null;
  const sz = k === 'cavalry' ? 32 : k === 'wearer' ? 30 : k === 'hand' ? HAND_CELL : MAW_CELL;
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const view = VIEW8[dir];
    const flip = dir > 4;
    const fx = (p: Pix) => teamed(flip ? flipX(p) : p, team);
    const walk = [0, 1, 2, 3].map((i) => fx(draw(view, 'walk', i)));
    const atk = [0, 1, 2, 2].map((i) => fx(draw(view, 'attack', i)));
    const body = walk[0];
    frames.push([body, ...walk, ...atk, tint(body, 0.92, 14), tint(fallen(body), 0.85), tint(fallen(body, undefined, true), 0.76)]);
  }
  return { frames, w: sz, h: sz, ax: sz / 2, ay: sz - 2, sets: [...SETS] };
}

/** The White Crow (scout), head-on with its wings beating; drawn in mwUnits' scout key (k ink, w/n pale, c grey, T team). */
export const CROW = [
  ['................', '................', '......kkkk......', '.....knnnnk.....', '.....knkknk.....', '......kcck......', 'kk...kwwwwk...kk', 'kwkkkwwwwwwkkkwk', 'kwwwwwwnnwwwwwwk', '.kwcwwwwwwwwcwk.', '..kkkwTTTTwkkk..', '.....kwwwwk.....', '.....kcwwck.....', '......kcck......', '.......kk.......', '................'],
  ['k..............k', 'kwk...kkkk...kwk', 'kwwk.knnnnk.kwwk', '.kwwkknkknkkwwk.', '..kwwwkcckwwwk..', '...kkwwwwwwkk...', '.....kwwwwk.....', '.....kwnnwk.....', '.....kwwwwk.....', '....kwTTTTwk....', '.....kwwwwk.....', '.....kcwwck.....', '......kcck......', '.......kk.......', '................', '................'],
];

