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
import { bow, carry, staff, type FigureSpec } from './dollUnits';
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

/** The Frostbitten's greataxe: a crescent of ice on a long black bone haft, carried up over the shoulder. */
const iceAxe: [Part, Part, Part] = [
  P(5, 11, '..www..', '.wwwww.', 'wwww.d.', 'www..d.', '.ww..d.', '.....d.', '.....d.', '.....d.', '.....d.', '.....d.', '.....d.', '.....g.'),
  P(1, 6, '.....www', '....wwww', '...dwww.', '...d.ww.', '..d.....', '.d......', 'g.......'),
  P(0, 2, '........ww.', '........www', 'gddddddd.ww', '.........w.'),
];
/** The Pale Hand's ice-cutter's pick, taller than they are, its head a long blade of ice. */
const cutterPick: [Part, Part, Part] = [
  P(3, 11, 'www....', '.wwwwww', '...h..w', '...h...', '...h...', '...h...', '...h...', '...h...', '...h...', '...h...', '...h...', '...h...'),
  P(1, 5, '...www', '..hw.w', '..h..w', '.h....', '.h....', 'h.....'),
  P(0, 1, '.......w', 'hhhhhhhw', '.......w', '.......w'),
];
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
  // (a labourer's leather over the wool, not the soldiers' frost-violet: in it the worker, the Frostbitten and
  // the Whitesinger were one palette)
  mats: { h: BONEW, c: R.leather, t: R.team, b: HOLLOW, l: R.leather, s: DEAD, w: ICE, d: R.wood, g: R.gold, q: HOLLOW, e: GLOW },
  head: {
    // a broad-brimmed frost hat over the hood: the labourer's own outline (under the same pale hood as the
    // archer, singer and soldier, the five were one figure in a blind test)
    // (the brim two pixels past the hood each side and in pale ice: narrow and in frost-violet, it was lost)
    // a dead grey face under the brim, not the soldiers' black hollow: the labourer was the one thing the
    // Mouth left a face
    down: P(5, 4, '...wwww...', 'wwwwwwwwww', '..hssssh..', '..hksskh..', '...hssh...'),
    up: P(5, 4, '...wwww...', 'wwwwwwwwww', '..hhhhhh..', '..hhhhhh..', '...hhhh...'),
    side: P(5, 4, '...wwww...', 'wwwwwwwwww', '..hhhhss..', '..hhhhsk..', '...hhss...'),
  },
  torso: {
    down: P(5, 0, '..hhhhhh..', '.hhtttthh.', 'chkttttkhc', 'chkttttkhc', 'chkttttkhc', 'sskcccckss'),
    up: P(5, 0, '..hhhhhh..', '.hhtttthh.', 'chkttttkhc', 'chkttttkhc', 'chkttttkhc', 'sskcccckss'),
    side: P(3, 0, '.hhhh..', 'hhtttc.', 'hhtttt.', '.ctttt.', '.ttttt.', '.ccccc.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: cutterPick,
  carry,
};

/** Melee: a spiked frost-violet helm with a hollow visor, spiked pauldrons, rime on the rags, an ice blade. */
export const FROSTBITTEN: FigureSpec = {
  // (stout under broad ice pauldrons: at a hooded worker's build only the helm told him apart)
  build: 'stout',
  // (a lighter violet than the shared frost: violet on the dark ground, his pauldrons and helm were lost)
  mats: { h: [0x463c62, 0x625684, 0x8478aa, 0xa69ccc], i: ICE, t: R.team, p: BONEW, b: HOLLOW, l: FROST, s: DEAD, w: ICE, g: FROST, d: HOLLOW, q: HOLLOW, e: [0x5aa8c0, 0x7cc8dc, 0xa8e4f0, 0xd8f6fc] },
  head: {
    // a tall crest of ice spikes down the helm (a row of studs left him the hooded archer's twin)
    down: P(4, 8, '...ii...', '...ii...', '..iiii..', '.iiiiii.', '.ihhhhi.', 'hhhhhhhh', 'hqqqqqqh', 'hqeqqeqh', '.hqqqqh.'),
    up: P(4, 8, '...ii...', '...ii...', '..iiii..', '.iiiiii.', '.ihhhhi.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(3, 8, '.ii.....', '.ii.....', '.iiii...', '.iiiiii.', '.ihhhhi.', 'hhhhhhhh', 'hhhhqqqh', 'hhhhqeqh', '.hhhqqq.'),
  },
  torso: {
    down: P(7, 0, 'iii.hhhhhh.iii', 'iiihhtttthhiii', '.iiipttttpiii.', '...ppttttpp...', '...ipttttpi...', '...sspbbpss...'),
    up: P(7, 0, 'iii.hhhhhh.iii', 'iiihhtttthhiii', '.iiipttttpiii.', '...ppttttpp...', '...ipttttpi...', '...sspbbpss...'),
    side: P(3, 0, '.ihhi..', 'ihtttt.', 'hhtttt.', '.ptttt.', '.ptttb.', '.ppppp.'),
  },
  arm: P(1, 4, 'ihh', 'hhh', '.pp', '.pp', '.ss'),
  weapon: iceAxe,
};

/** Ranged: a lean, hooded archer in bone wool over frost-violet, a pale bow. */
export const RIME_ARCHER: FigureSpec = {
  build: 'lean',
  mats: { h: BONEW, t: R.team, b: FROST, l: FROST, s: DEAD, w: ICE, d: HOLLOW, c: BONEW, n: ICE, v: PALE, y: ICE, q: HOLLOW, e: GLOW },
  head: {
    // a tall hood peaked to a point (a round hood was the worker's and the singer's)
    down: P(3, 6, '...h..', '..hh..', '.hhhh.', 'hhhhhh', 'hqqqqh', 'heqqeh', '.hqqh.'),
    up: P(3, 6, '..h...', '..hh..', '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 6, 'h......', 'hh.....', 'hhhhh..', 'hhhhhh.', 'hhhhqqq', 'hhhhqeq', '.hhhqq.'),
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
  halo: COLD,
  mats: { h: BONEW, t: R.team, g: FROST, s: DEAD, d: HOLLOW, e: COLD, n: ICE, q: HOLLOW },
  head: {
    // an ice crescent swept up from the brow, horns wide (a small peak was lost among the other hoods)
    // (a ring of cold light over the head, a halo, in her own bright glow: in ice-white it vanished, and the
    // crescent's horns read as bunny ears)
    // (the halo is the spec's `halo`, painted unoutlined: drawn in the head, its hole filled with ink)
    down: P(4, 4, '..hhhh..', '.hhhhhh.', 'hhqqqqhh', 'hheqqehh', '.hhqqhh.'),
    up: P(4, 4, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', '.hhhhhh.'),
    side: P(4, 4, '..hhhh..', '.hhhhhh.', 'hhhhhqqq', 'hhhhhqeq', '.hhhhqq.'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhkttttkhh', 'hhkttttkhh', 'hhkttttkhh', 'sskttttkss', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhkttttkhh', 'hhkttttkhh', 'hhkttttkhh', 'sskttttkss', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'hhtttt.', '.htttt.', '.gtttgg', '.htttt.', '.hhhht.'),
  },
  robe: P(5, 4, '.hghhhhgh.', '.hghhhhgh.', 'hhghhhhghh', 'hhghhhhghh', 'gggggggggg'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.ss'),
  // (no staff: she sings, and with a staff under her crescent she was Hild's double in a blind test)
  weapon: undefined,
};

/** Hild Who Gave the Sun: tall, a crown of ice spikes over a hollow, a violet mantle, cold light in ice. */
export const HILD: FigureSpec = {
  // (the staff in her other hand: with it on the same side as the Green Warden's and Ashlar's, the three robed
  // champions stacked into one tall box with a staff)
  handX: 5,
  // her mantle a step lighter than the soldiers' frost-violet (in it, mantle, arm and staff merged into one
  // dark board beside her)
  mats: { h: [0x463c62, 0x625684, 0x8478aa, 0xa69ccc], c: BONEW, t: R.team, g: ICE, i: ICE, s: DEAD, d: HOLLOW, e: COLD, q: HOLLOW },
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
  // (the hem parted over the feet: a full-width hem stood her on a plinth)
  robe: P(5, 4, '.hcccccch.', 'hhcccccchh', 'hhcccccchh', 'hhhhh.hhhh', '.gggg.ggg.'),
  arm: P(1, 4, 'hhh', 'hhh', 'hh.', '.hh', '.ss'),
  weapon: hildStaff,
};

/** Sapper: a squat hooded thing hugging a frozen seed that bursts on the foe. */
export const COLD_SEED: FigureSpec = {
  build: 'stout',
  squat: true,
  // (a frost-violet hood, the orb the one pale thing on it: in pale bone wool its wide hood read as the Pale
  // Hand's brim)
  mats: { h: FROST, n: ICE, s: DEAD, t: R.team, b: FROST, l: FROST, d: HOLLOW, w: ICE, g: GLOW, c: BONEW, q: HOLLOW, e: GLOW },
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
function houndFrom(src: Pix, view: View): Pix {
  const p = houndPelt(src);
  if (view === 'side') return p;
  // head-on and from behind the pale body read as a blob: give it a face, legs, a spine and a tail
  let x0 = p.w,
    x1 = -1,
    y0 = p.h,
    y1 = -1;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++)
      if (p.has(x, y)) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  const cx = Math.floor((x0 + x1) / 2);
  const dark = (x: number, y: number, c: number) => p.has(x, y) && p.set(x, y, c);
  if (view === 'down') {
    // eye sockets: a dark ring under each violet eye
    let ey = -1;
    for (let y = y0; y < y1 && ey < 0; y++) for (let x = x0; x <= x1; x++) if (p.has(x, y) && GLOW.includes(p.get(x, y) & 0xffffff)) ey = y;
    if (ey < 0) ey = y0 + Math.round((y1 - y0) * 0.3);
    for (const sx of [-3, 2]) for (const [dx, dy] of [[0, 1], [1, 1], [-1, 0], [2, 0]]) dark(cx + sx + dx, ey + dy, HOLLOW[1]);
    // the muzzle: a dark snout and nose below the eyes
    for (let y = ey + 3; y <= ey + 5; y++) for (let x = cx - 1; x <= cx + 1; x++) dark(x, y, y === ey + 5 ? HOLLOW[0] : HOLLOW[2]);
    // two forelegs: a gap between them at the foot of the body
    for (let y = y1 - 5; y <= y1; y++) {
      for (const x of [cx, cx + 1]) p.clear(x, y);
      dark(cx - 1, y, BONEW[0]);
      dark(cx + 2, y, BONEW[0]);
    }
  } else {
    // a dark ridge of spine down the back, and a lean tail hanging between the hind legs
    for (let y = y0 + 3; y <= y1 - 6; y++) {
      dark(cx, y, BONEW[0]);
      dark(cx + 1, y, BONEW[1]);
    }
    for (let y = y1 - 6; y <= y1 - 1; y++) {
      const x = cx + (y > y1 - 3 ? 1 : 0);
      p.set(x, y, FROST[1]);
      p.set(x + 1, y, FROST[0]);
    }
  }
  return p;
}
function houndPelt(src: Pix): Pix {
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
function wearerFrom(src: Pix, loll = 0): Pix {
  // the head lolls as it walks, as if nobody inside is holding it up (the troll's head sits in rows 0–6, columns 10–21)
  if (loll) {
    // on a copy: the troll's frames are shared with the lair trolls
    const head = src;
    src = src.clone();
    for (let y = 0; y <= 6; y++) for (let x = 10; x <= 21; x++) src.px[y * src.w + x] = 0;
    for (let y = 0; y <= 6; y++)
      for (let x = 10; x <= 21; x++) {
        const v = head.px[y * head.w + x];
        if (v) src.set(x + loll, y + (loll > 1 && y < 4 ? 1 : 0), v & 0xffffff);
      }
  }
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
      // (thin, and off the head: a 45% crust over head and shoulders turned the troll's face into a white lump,
      // and in blind tests the Wearer was a pale blob with a club)
      if (y >= top + 5 && y < top + 9 && (x < 10 || x > 21) && hash2(x, y, 41) < 0.25) q.px[i] = 0x1000000 | ICE[Math.min(3, k + 1)];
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
    if (y0 < 3 || y0 > top + 6 || (x >= 10 && x <= 21 && y0 < top + 6) || hash2(x, 3, 43) > 0.28) continue;
    const h = 2 + Math.floor(hash2(x, 5, 47) * 3);
    for (let j = 1; j <= h; j++) p.set(x, y0 - j, j === h ? 0x171717 : ICE[j === 1 ? 2 : 3]);
  }
  // the hide split down the chest, and in the split the wearer: a black hollow with two violet eyes (a pale
  // troll alone read as a brute with a club, and nothing said it was worn)
  for (let y = top + 8; y < top + 13; y++)
    for (let x = 14; x < 18; x++) if (p.px[y * p.w + x]) p.set(x, y, x === 14 || x === 17 ? CORPSE[0] : HOLLOW[1]);
  for (const x of [15, 16]) if (p.px[(top + 9) * p.w + x]) p.set(x, top + 9, GLOW[3]);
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
  // (the maw held open even at rest: a slit of a mouth left a grey slab on legs, a beast or a table)
  const gape = swing < 0 ? 2 : swing === 0 ? 3 : swing === 1 ? 5 : 4;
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
    // a short tail at the back end, so the open maw can only be the front (with nothing behind, a blind test
    // took the maw for a tail)
    g.line(4 + lunge, by + 1, 1 + lunge, by + 3, 'f', 2, 1);
    // the body: a hump of pale flesh, low and long, the mouth end swollen
    g.ellipse(12 + lunge, by, 9, 5, 'f', 0.8, 3);
    g.ellipse(21 + lunge, by + 1, 6, 5.5, 'f', 0.6, 5);
    // bone plates along the spine, fewer toward the mouth
    // (a low ridge of plates, not tall spikes: spikes above and legs below read as a caterpillar)
    for (let x = 5; x <= 15; x += 4) g.line(x + lunge, by - 4, x - 1 + lunge, by - 5 - (x % 2), x === 9 ? 'i' : 'n', 2, 1);
    // the team strap round the body
    g.rect(12 + lunge, by - 4, 2, 9, 't');
    // the mouth: the whole front end splits open, a dark gullet between rows of ice teeth
    const mx = 19 + lunge,
      my = by + 1;
    // (bone lips round the gape and fangs pointing into it: ice teeth on the silhouette's own edge read as a
    // dark smear, and the Maw as a boar or a badger)
    for (let x = mx; x <= 28 + lunge; x++) {
      const open = Math.min(2 + gape, Math.round(((x - mx) / 8) * (3 + gape)));
      for (let y = my - open; y <= my + open; y++) g.set(x, y, 'q');
      if (open < 1) continue;
      g.set(x, my - open - 1, 'n');
      g.set(x, my + open + 1, 'n');
      if ((x - mx) % 2 === 1 && open >= 2) {
        g.set(x, my - open, 'i');
        g.set(x, my + open, 'i');
        if (open >= 4) {
          g.set(x, my - open + 1, 'i');
          g.set(x, my + open - 1, 'i');
        }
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
    for (let x = 7; x <= 23; x += 3) g.line(x, by - 5, x + (x < 15 ? -1 : 1), by - 6 - (x % 2), x % 6 === 1 ? 'i' : 'n', 2, 1);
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
const HAND_MATS: Mats = { f: BONEW, b: DEAD, n: ICE, q: HOLLOW, e: GLOW, t: R.team };
export const HAND_CELL = 40;

/**
 * The Mouth's Hand: a great pale hand risen upright on its torn wrist, open, the fingers spread, dragging itself
 * over the rime. To take something it rears and closes into a fist. (It walked on its fingers, palm down, for
 * twenty-odd blind tests and was named a table, a spider, a llama or a camel in every one: five fingers up is
 * the one silhouette that says hand at any size.)
 */
function handFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = HAND_CELL;
  const d = new Doll(W, W);
  const g = new Grid(W, W);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const rear = swing === 0 ? 1 : swing === 1 ? 2 : 0;
  const fist = swing === 2;
  const bob = act === 'walk' && frame % 2 ? 1 : 0;
  // leaning into its drag on the walk, side on
  const side = view === 'side';
  const lean = side ? 1 : act === 'walk' ? [0, 1, 0, -1][frame % 4] * 0.5 : 0;
  const foot = 38,
    top = 22 - rear * 2 + bob; // the palm's top edge, where the fingers root
  const cx = 20;
  // the wrist: a thick stump torn off at the ground in a ragged frozen edge, the Mouth's band round it
  g.line(cx, foot, cx + lean, top + 10, 'f', side ? 7 : 8, side ? 7 : 9);
  for (let x = cx - 4; x <= cx + 4; x++) if (hash2(x, 7, 23) < 0.6) g.set(x, foot - (hash2(x, 2, 5) < 0.4 ? 1 : 0), 'q');
  g.rect(cx - 4 + Math.round(lean), top + 12, 9, 2, 't');
  // the palm, square, a shade darker down its far edge and mottled with the grey of dead skin
  const pw = side ? 6 : 8;
  g.ellipse(cx + lean, top + 6, pw, 6.5, 'f');
  g.rect(Math.round(cx + lean - pw), top, pw * 2 + 1, 8, 'f');
  for (let y = top + 1; y <= top + 11; y++) g.set(Math.round(cx + lean + pw) - (y > top + 8 ? 1 : 0), y, 'b');
  for (let y = top + 2; y <= top + 10; y++) for (let x = cx - pw; x <= cx + pw; x++) if (hash2(x, y, 31) < 0.07) g.set(Math.round(x + lean), y, 'b');
  // four fingers of unequal length, gaps between them widening to the tips; closed, four knuckles in a row
  const len = [10, 13, 12, 8];
  for (let i = 0; i < 4; i++) {
    const bx = cx + lean + (side ? (i - 1.5) * 2.2 : (i - 1.5) * 4.4);
    const fan = side ? 2 : (i - 1.5) * 1.8;
    if (fist) {
      g.line(bx, top + 2, bx + (side ? 1 : 0), top - 3, i % 2 ? 'b' : 'f', 3.6, 3.6);
      g.set(Math.round(bx), top - 3, 'n');
      continue;
    }
    const l = len[i] + rear * 2;
    const tx = bx + fan,
      ty = top - l;
    g.line(bx, top + 1, tx, ty, side && i % 2 ? 'b' : 'f', 3.4, 2.6);
    // a crease at each joint; nails on the back of the hand
    for (const t of [0.35, 0.68]) g.set(Math.round(bx + fan * t), Math.round(top - l * t), 'b');
    if (view === 'up') {
      g.set(Math.round(tx), Math.round(ty) + 1, 'n');
      g.set(Math.round(tx), Math.round(ty) + 2, 'n');
    }
  }
  // the thumb splayed out from the palm's side (ahead of it, side on), folded across when it grips
  const thumbSide = view === 'up' ? 1 : -1;
  if (side) g.line(cx + lean + 4, top + 7, cx + lean + (fist ? 6 : 11), top + (fist ? 3 : 0), 'f', 3.4, 2.8);
  else if (fist) g.line(cx + lean + thumbSide * 8, top + 6, cx + lean - thumbSide * 2, top + 2, 'b', 3.4, 3);
  else g.line(cx + lean + thumbSide * 8, top + 8, cx + lean + thumbSide * 14, top, 'f', 3.6, 2.8);
  // the palm's lines meet on a violet eye: the Mouth looking out of its hand
  if (view === 'down' && !fist) {
    g.line(cx - 5, top + 3, cx + 3, top + 7, 'b', 1, 1);
    g.line(cx - 4, top + 9, cx + 1, top + 6, 'b', 1, 1);
    g.rect(cx, top + 5, 2, 2, 'e');
  }
  // knuckles across the back of the hand
  if (view === 'up') for (let i = 0; i < 4; i++) g.set(Math.round(cx + (i - 1.5) * 4.4), top + 1, 'n');
  d.put(g.part(), 0, 0, HAND_MATS, 1);
  return d.render({ volume: true });
}

/**
 * The Barrow Hounds as a pack: a second hound a step behind and darker, out of step with the first (one wolf
 * for a unit called Hounds read as a single beast in every blind test).
 */
function pack(lead: Pix, second: Pix, v: View): Pix {
  const out = new Pix(lead.w, lead.h);
  // (a body back and a gap between them: closer, the two fused into one two-headed beast)
  const dx = v === 'side' ? -9 : 7,
    dy = -4;
  const back = tint(second, 0.78);
  out.blit(back, dx, dy);
  out.blit(lead, 0, 0);
  return out;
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
  const draw = k === 'cavalry' ? (v: View, a: 'walk' | 'attack', i: number) => pack(houndFrom(monsterFrame('warg', v, a, i), v), houndFrom(monsterFrame('warg', v, a, (i + 2) % 4), v), v) : k === 'wearer' ? (v: View, a: 'walk' | 'attack', i: number) => wearerFrom(monsterFrame('troll', v, a, i), a === 'walk' ? [0, 1, 2, 1][i % 4] : 0) : k === 'siege' ? mawFrame : k === 'hand' ? handFrame : null;
  if (!draw) return null;
  const sz = k === 'cavalry' ? 32 : k === 'wearer' ? 30 : k === 'hand' ? HAND_CELL : MAW_CELL;
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    // (the Mouth's Hand shows its back on the diagonals, the dome over fanned fingers: in profile a hand on its
    // fingers is four legs and a neck, and a blind test saw an ox)
    const view = k === 'hand' && dir % 4 !== 2 && dir % 4 !== 0 ? (dir === 1 || dir === 7 ? 'down' : 'up') : VIEW8[dir];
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
// cold white, its far wing in shadow (drawn in the scouts' warm canvas tans, the White Crow was tan)
// head-on, wings spread wide with dark grey primaries at the tips, a grey beak and a fanned tail (a black
// beak under the white head read as the Rime Wraith's hollow hood) (a
// white blob with no wing shape read as a fish or a cloud in a blind test)
// (a dark beak under a widened head (ink eyes there ran into it as a hollow, the Wraith's hood), the primaries and tail a dark grey: a white arrowhead with no head
// read as a paper plane or a manta)
export const CROW = [
  ['................', '................', '.......kk.......', '......kWWk......', '.....kWWWWk.....', '......kggk......', 'kk....kggk....kk', 'kgk..kWWWWk..kgk', 'kggkkWWWWWWkkggk', '.kVWWWWWWWWWWVk.', '..kVVWWTTWWVVk..', '....kkVWWVkk....', '......kVVk......', '.....kgkkgk.....', '......k..k......', '................'],
  ['................', '................', 'k......kk......k', 'kgk...kWWk...kgk', '.kgk..kWWk..kgk.', '..kVk.kggk.kVk..', '...kVkkWWkkVk...', '....kWWWWWWk....', '....kWWWWWWk....', '.....kWTTWk.....', '.....kVWWVk.....', '......kVVk......', '.....kgkkgk.....', '......k..k......', '................', '................'],
];
// the White Crow in profile (facing right): a pointed black beak, a wedge tail, the wing raised, down,
// then level (one head-on cross for all eight facings read as a plane)
export const CROW_SIDE = [
  ['................', '................', '.kk.............', 'kWWkk...........', 'kVWWWkk...kkk...', '.kVWWWWk.kWkWk..', '..kVWTTWkWWWWkkk', '...kVWWWWWWWWk..', 'kk..kWWWWWWVk...', 'kWkkWWWWWVVk....', '.kWWWWVVVk......', '..kkkkkkk.......', '................', '................', '................', '................'],
  ['................', '................', '................', '................', '..........kkk...', '.........kWkWk..', '...kkkkkkWWWWkkk', '..kWWWWWWWWWWk..', 'kk.kWWTTWWWVk...', 'kWkkVWWWWVVk....', '.kWWkVWWVk......', '..kkkVVVk.......', '....kVVk........', '.....kk.........', '................', '................'],
  ['................', '................', '................', '................', '..........kkk...', '.........kWkWk..', 'kkkkkk..kWWWWkkk', 'kVVWWWkkWWWWWk..', 'kk.kWWTTWWWVk...', 'kWkkWWWWWVVk....', '.kWWWWVVVk......', '..kkkkkkk.......', '................', '................', '................', '................'],
];

