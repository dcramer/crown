/**
 * The Rimeswarm's figures. The few still folk are on the paper-doll kit (doll.ts, dollUnits.ts): tall,
 * thin, spiked, in bone-white wool and frost-violet plate, with black hollows where faces should be and a
 * pin of violet light for eyes; team colour is a solid block on the chest. The rest are beasts hatched
 * from a Maw's larvae: the Lurcher redrawn from the warg and the Glacialisk from the hill troll
 * (monsters.ts); the Rimeling, the Hydrolisk, the Cold Maw, the Overmaw's Hand and the Overlorn (a
 * floating sac, the scout) drawn here. A Maw's larvae and the morphs' cocoons are fx/Brood.ts. Grim and cold per docs/ART-DIRECTION.md: the violet
 * is magic, the only saturated thing on them besides team colour.
 *
 * Violets sit past hue 250° and the ice stays under 30% saturation: sides 2–7 repaint any
 * cyan-to-blue (165–245°, saturated) pixel as team colour (mw.ts toTeamHue).
 */
import { Doll, R, part, type Part, type Mats, type View } from './doll';
import { carry, staff, type FigureSpec } from './dollUnits';
import { Grid, monsterFrame } from './monsters';
import { downed } from './flyers';
import { fallen, flipX, teamed, tint } from './mw';
import { Pix, hash2 } from './Pix';
import type { FrameSet, MWFrames } from './mwUnits';

const P = part;

/** Ramps, dark → light. */
/** Bone-white wool and hide: cool, never pure white. */
const BONEW = [0x55545c, 0x7c7b86, 0xa6a5b0, 0xcac9d2];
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

/** Rimeling palette: grey-violet hide, a frost-violet carapace, ice blades and claws, violet eyes, the dark maw, team strap. */
const LING_MATS: Mats = { f: CORPSE, c: [0x3a3054, 0x564a7a, 0x786ca2, 0x9a90c4], i: ICE, e: GLOW, q: HOLLOW, t: R.team };
export const LING_CELL = 24;

/**
 * A Rimeling: a small, low, quick beast on four short legs, hunched under a frost-violet carapace with a
 * ridge of spikes, two long ice sickles arched up off its shoulders and a low head that is mostly jaw.
 * It lunges and brings the sickles down to strike.
 */
function rimelingFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = LING_CELL;
  const d = new Doll(W, W);
  const g = new Grid(W, W);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const lunge = swing === 1 ? 1 : swing === 2 ? 2 : 0;
  const crouch = swing === 0 ? 1 : 0;
  const bob = act === 'walk' && frame % 2 === 1 ? 1 : 0;
  const step = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  const foot = 21;
  const by = 15 + crouch + bob;
  // the sickles: raised and swept back at rest, cocked further on the crouch, slashed down and forward on the strike
  const sick = swing === 0 ? -1 : swing === 2 ? 2 : swing === 1 ? 1 : 0;
  if (view === 'side') {
    const dx = lunge - 1;
    // drawn in layers, far to near, so the doll inks a seam between them: far legs and sickle, body, head, near
    // legs and sickle (in one layer the side view was a grey slab with no head)
    const far = new Grid(W, W),
      head = new Grid(W, W),
      near = new Grid(W, W);
    // four thin legs, the hind pair bent back like a hound's, the fore pair straight with ice claws; near and far
    // out of step, a scuttle
    const leg = (q: Grid, hx: number, s: number, hind: boolean) => {
      const kx = hind ? hx - 2 + s : hx + s * 0.5,
        ky = by + 3;
      q.line(hx + dx, by + 1, kx + dx, ky, 'f', 2, 1.4);
      q.line(kx + dx, ky, hx + (hind ? -1 : 1) + s + dx, foot, 'f', 1.4, 1.2);
      q.set(hx + (hind ? 0 : 2) + s + dx, foot, 'i');
    };
    leg(far, 9, -step, true);
    leg(far, 15, step, false);
    leg(near, 7, step, true);
    leg(near, 13, -step, false);
    // the sickles off the shoulders: tall, curved up and hooked forward at the tip
    const sickle = (q: Grid, sx: number, ch: string) => {
      const sy = by - 3;
      // a crescent: swept back off the shoulder, over, and down to a forward point
      const s = Math.max(0, sick);
      const bx = sx - 1 + sick * 2,
        bY = sy - 4 + s;
      const tx = sx + 1 + sick * 3,
        tY = sy - 7 + s * 3;
      q.line(sx + dx, sy, bx + dx, bY, ch, 2, 1.6);
      q.line(bx + dx, bY, tx + dx, tY, ch, 1.6, 1.4);
      q.line(tx + dx, tY, tx + 3 + s + dx, tY + 1 + s * 2, ch, 1.4, 1);
    };
    sickle(far, 11, 'C');
    // a short whip of a tail
    g.line(5 + dx, by, 2 + dx, by + 2 - bob, 'f', 2, 1);
    // the body: low, hunched, the shoulders over the rump
    g.ellipse(9 + dx, by + 0.5, 4.5, 2.5, 'f');
    g.ellipse(13 + dx, by - 0.5, 3.5, 3, 'f');
    // the carapace over the back, a ridge of three swept-back spikes on it
    g.ellipse(11 + dx, by - 2, 5, 1.8, 'c');
    for (const [x, h] of [[8, 2], [11, 3], [14, 2]] as const) g.line(x + dx, by - 3, x - 2 + dx, by - 3 - h, 'c', 2, 1);
    g.rect(12 + dx, by - 1, 1, 3, 't');
    // the head: thrust low and forward off the shoulders, mostly jaw, a violet eye
    const hy = by + 1 + (swing === 2 ? 1 : 0);
    head.ellipse(17.5 + dx, hy - 0.5, 2.6, 2.2, 'f');
    head.rect(18 + dx, hy, 4, 2, 'f');
    head.rect(19 + dx, hy + (swing >= 1 ? 1 : 0), 3, 1, 'q');
    if (swing >= 1) head.rect(19 + dx, hy + 2, 3, 1, 'f');
    head.set(18 + dx, hy - 1, 'e');
    sickle(near, 13, 'i');
    d.put(far.part(), 0, 0, LING_MATS, 0);
    d.put(g.part(), 0, 0, LING_MATS, 1);
    d.put(head.part(), 0, 0, LING_MATS, 2);
    d.put(near.part(), 0, 0, LING_MATS, 3);
    return d.render({ volume: true });
  } else {
    const front = view === 'down';
    const cx = 12;
    // legs splayed out either side, scuttling
    for (const sd of [-1, 1]) {
      g.line(cx + sd * 3, by + 1, cx + sd * 5 + step * sd, foot, 'f', 1.8, 1.2);
      g.line(cx + sd * 5, by, cx + sd * 7 - step * sd, foot - 1, 'f', 1.6, 1.2);
      g.set(cx + sd * 5 + step * sd, foot, front ? 'i' : 'f');
    }
    g.ellipse(cx, by, 5.5, 3.2, 'f');
    // the carapace, its ridge of spikes down the middle
    g.ellipse(cx, by - 2, 4.5, 2, 'c');
    for (const [x, h] of [[-3, 2], [0, 3], [3, 2]] as const) g.line(cx + x, by - 3, cx + x * 1.3, by - 3 - h, 'c', 2, 1);
    // the sickles rising off either shoulder in a V, tips hooked in
    for (const sd of [-1, 1]) {
      const sx = cx + sd * 4,
        sy = by - 2;
      const tx = cx + sd * (7 - sick),
        ty = sy - 6 + Math.max(0, sick) * 3;
      g.line(sx, sy, tx, ty, 'i', 1.6, 1.2);
      g.line(tx, ty, tx - sd * 2, ty + 1 + Math.max(0, sick), 'i', 1.2, 1);
    }
    if (front) {
      // the head low between the shoulders, two violet eyes over a wide dark jaw
      g.ellipse(cx, by + 1.5, 3.2, 2.4, 'f');
      g.rect(cx - 2, by + 2 + (swing >= 1 ? 0 : 1), 4, swing >= 1 ? 2 : 1, 'q');
      g.set(cx - 2, by, 'e');
      g.set(cx + 1, by, 'e');
      g.rect(cx - 5, by - 1, 1, 3, 't');
    } else {
      g.line(cx, by + 2, cx + 1 - bob, by + 5, 'f', 2, 1);
      g.rect(cx + 4, by - 1, 1, 3, 't');
    }
  }
  d.put(g.part(), 0, 0, LING_MATS, 1);
  return d.render({ volume: true });
}

/** Hydrolisk palette: grey-violet hide (pale, it was a white ghost with a tail), bone belly plates (b), the frost hood (h) edged in ice, spines, eyes, team band. */
const HYDRA_MATS: Mats = { f: CORPSE, b: BONEW, h: [0x3a3054, 0x564a7a, 0x786ca2, 0x9a90c4], i: ICE, e: GLOW, q: HOLLOW, t: R.team };
export const HYDRA_CELL = 32;

/**
 * The Hydrolisk: a grey serpent reared up off its coiled tail, a hood of frost-violet plates flared round a
 * small head like a cobra's, spines of ice down its back and two short scythes at its chest. To spit it
 * draws its head back with the hood flared wide, then throws it forward, mouth open.
 */
function hydroliskFrame(view: View, act: 'walk' | 'attack', frame: number): Pix {
  const W = HYDRA_CELL;
  const d = new Doll(W, W);
  const g = new Grid(W, W);
  const swing = act === 'attack' ? Math.min(2, frame) : -1;
  const sway = act === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  const foot = 29;
  // the head drawn back to spit, then thrown forward
  const reach = swing === 0 ? -1 : swing === 1 ? 2 : swing === 2 ? 1 : 0;
  const flare = swing === 0 || swing === 1 ? 1 : 0;
  // drawn in layers so the doll inks the seams: the hood behind, the body, then the head and scythes in front
  const hood = new Grid(W, W),
    head = new Grid(W, W);
  /** The hood: a fan of frost plates radiating from (x, y) between angles a0 and a1, each tipped in ice. */
  const fan = (x: number, y: number, a0: number, a1: number, n: number, len: number, w = 3.2) => {
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / (n - 1);
      const l = len - Math.abs(i - (n - 1) / 2) * 0.6;
      const tx = x + Math.cos(a) * l,
        ty = y + Math.sin(a) * l;
      hood.line(x, y, tx, ty, 'h', w, 1);
      hood.set(tx, ty, 'i');
    }
  };
  if (view === 'side') {
    // the coil on the ground behind, rippling as it slides
    g.line(16, foot - 1, 9, foot - (sway > 0 ? 1 : 0), 'f', 5, 4);
    g.line(9, foot - (sway > 0 ? 1 : 0), 4, foot - 2 + sway, 'f', 4, 2);
    g.line(4, foot - 2 + sway, 3, foot - 5 + sway, 'f', 2, 1);
    // the body reared up in an S: back from the coil, then forward into the neck
    const nx = 17 + reach,
      ny = 10;
    g.line(15, foot - 1, 13 + sway * 0.5, 19, 'f', 6, 5);
    g.line(13 + sway * 0.5, 19, nx - 1, ny + 2, 'f', 5, 3.5);
    // belly plates down its front, spines of ice down its back
    for (let y = 14; y < foot - 1; y += 2) {
      const t = y < 19 ? (19 - y) / (19 - ny - 2) : (y - 19) / (foot - 20);
      const fx = y < 19 ? 13 + sway * 0.5 + (nx - 14 - sway * 0.5) * t + 2 : 13 + sway * 0.5 + 2 * t + 2;
      g.set(fx, y, 'b');
      if (y % 4 === 0) g.line(fx - 4, y, fx - 6, y + 1, 'i', 1.4, 1);
    }
    g.rect(11 + sway * 0.5, 21, 6, 1, 't');
    // the hood in profile: three blades swept back off the head (fanned upward it was a cockscomb, broad a flag,
    // four of them a hand)
    fan(nx, ny, Math.PI * (0.94 - flare * 0.04), Math.PI * 1.2, 3, 10 + flare, 3);
    // the head out in front of the hood, a dark slit of a mouth, opening to spit; the scythes at the chest
    head.ellipse(nx + 2, ny + 0.5, 3, 2.4, 'f');
    head.rect(nx + 3, ny, 3, 2, 'f');
    head.rect(nx + 3, ny + 1, 3, 1 + (swing === 1 ? 1 : 0), 'q');
    head.set(nx + 2, ny - 1, 'e');
    head.line(nx, 16, nx + 3, 18, 'i', 1.4, 1.2);
    head.line(nx + 3, 18, nx + 4, 15, 'i', 1.2, 1);
  } else {
    const front = view === 'down';
    const cx = 16 + sway;
    // the coil spread wide on the ground
    g.ellipse(16, foot - 1, 7, 2.6, 'f');
    g.ellipse(16 - sway, foot - 2, 4, 2, 'b');
    // the body rising out of it, broad at the chest, narrowing into the neck
    g.line(16, foot - 2, cx, 18, 'f', 6, 6);
    g.line(cx, 18, cx, 11, 'f', 6, 3.5);
    if (front) for (let y = 15; y < foot - 3; y += 2) g.rect(cx - 1, y, 2, 1, 'b');
    else for (let y = 14; y < foot - 3; y += 3) g.set(cx, y, 'i');
    g.rect(cx - 3, 20, 6, 1, 't');
    // the hood: a cobra's frill of frost plates fanned out round the head, ice at every tip
    const hy = 9 + (swing === 0 ? -1 : 0);
    fan(cx, hy + 1, Math.PI * (0.92 + flare * 0.04), Math.PI * (2.08 - flare * 0.04), 7, 8 + flare);
    hood.ellipse(cx, hy, 4.5, 4, 'h');
    if (front) {
      // the head in the hood's hollow, two violet eyes, the mouth open to spit; the scythes either side of the chest
      head.ellipse(cx, hy + 1, 2.4, 2.8, 'f');
      head.set(cx - 1, hy, 'e');
      head.set(cx + 1, hy, 'e');
      head.rect(cx - 1, hy + 2, 3, swing === 1 ? 2 : 1, 'q');
      for (const sd of [-1, 1]) {
        head.line(cx + sd * 3, 16, cx + sd * 6, 18, 'i', 1.4, 1.2);
        head.line(cx + sd * 6, 18, cx + sd * 6, 15, 'i', 1.2, 1);
      }
    } else {
      // the back of the hood: a ridge of ice down its middle
      hood.line(cx, hy - 5, cx, hy + 4, 'i', 1, 1);
    }
  }
  // (from behind, the hood is the near thing)
  if (view === 'up') d.put(g.part(), 0, 0, HYDRA_MATS, 0);
  d.put(hood.part(), 0, 0, HYDRA_MATS, view === 'up' ? 1 : 0);
  if (view !== 'up') d.put(g.part(), 0, 0, HYDRA_MATS, 1);
  d.put(head.part(), 0, 0, HYDRA_MATS, 2);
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
 * the Lurcher (cavalry, the old Barrow Hound pack), the Rimeling (melee), the Hydrolisk (ranged), the Cold Maw (siege), the
 * Glacialisk (wearer) and the Overmaw's Hand. Null for anything else.
 */
export function rimeBeast(k: string, team: number): MWFrames | null {
  const draw = k === 'cavalry' ? (v: View, a: 'walk' | 'attack', i: number) => pack(houndFrom(monsterFrame('warg', v, a, i), v), houndFrom(monsterFrame('warg', v, a, (i + 2) % 4), v), v) : k === 'wearer' ? (v: View, a: 'walk' | 'attack', i: number) => wearerFrom(monsterFrame('troll', v, a, i), a === 'walk' ? [0, 1, 2, 1][i % 4] : 0) : k === 'siege' ? mawFrame : k === 'hand' ? handFrame : k === 'melee' ? rimelingFrame : k === 'ranged' ? hydroliskFrame : null;
  if (!draw) return null;
  const sz = k === 'cavalry' ? 32 : k === 'wearer' ? 30 : k === 'hand' ? HAND_CELL : k === 'melee' ? LING_CELL : k === 'ranged' ? HYDRA_CELL : MAW_CELL;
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

/** Overlorn palette: a bone-white sac (f), its dead-grey tendrils (d), frost-violet plates and flaps (c), ice, the hollow, eyes, team. */
const LORN_MATS: Mats = { f: BONEW, d: DEAD, c: [0x3a3054, 0x564a7a, 0x786ca2, 0x9a90c4], i: ICE, e: GLOW, q: HOLLOW, t: R.team };
const LORN_CELL = 40;
/** A slow bob over the eight hover frames (air units turn their walk over six a second), and the tendrils' sway. */
const LORN_BOB = [0, 0, 1, 1, 1, 1, 0, 0];

/**
 * The Overlorn: a great floating sac, wide and bulbous, capped with frost-violet plates and two stubby flaps,
 * a dark hollow low on its face with two violet points of light in it, and tendrils hanging below that sway
 * as it drifts. Head-on, side on, and from behind (no face).
 */
function overlornFrame(view: View, i: number): Pix {
  const W = LORN_CELL;
  const d = new Doll(W, W);
  const back = new Grid(W, W),
    sac = new Grid(W, W),
    cap = new Grid(W, W);
  const by = 14 + LORN_BOB[i % 8];
  const sw = (k: number) => Math.round(Math.sin(((i + k * 1.7) / 8) * Math.PI * 2) * 1.2);
  const eyes: [number, number][] = [];
  // a tendril: down, kinked one way at the middle and back the other at the tip (straight, they were table legs)
  const tendril = (x: number, y: number, l: number, drift: number, s: number) => {
    const mx = x + drift / 2 - s,
      my = y + l * 0.55;
    back.line(x, y, mx, my, 'd', 2.4, 1.6);
    back.line(mx, my, x + drift + s, y + l, 'd', 1.6, 1);
  };
  if (view === 'side') {
    // tendrils trailing back and down
    for (const [x, l] of [[11, 8], [16, 12], [21, 9], [25, 6]] as const) tendril(x, by + 8, l, -2, sw(x));
    // the sac, its lobes swollen low
    sac.ellipse(17, by + 2, 11.5, 8.5, 'f');
    sac.ellipse(23, by + 5, 7, 6.5, 'f');
    sac.ellipse(11, by + 5, 6.5, 6, 'f');
    sac.rect(12, by + 1, 2, 3, 't');
    // the face at the front: a dark hollow with a violet eye in it
    sac.ellipse(28, by + 5, 2.6, 2.8, 'q');
    eyes.push([28, by + 4]);
    // the plates over the back, a stubby flap off the shoulder
    cap.ellipse(17, by - 4, 9.5, 3.4, 'c');
    for (const x of [11, 16, 21]) cap.line(x, by - 7, x - 1, by - 2, 'C', 1, 1);
    cap.line(13, by - 3, 6, by - 6 - LORN_BOB[(i + 2) % 8], 'c', 3.5, 1.6);
  } else {
    const front = view === 'down';
    const cx = 20;
    for (const [x, l] of [[-7, 7], [-3, 12], [2, 9], [6, 11]] as const) tendril(cx + x, by + 9, l, 0, sw(x + 9));
    // the sac: a broad dome over two swollen low lobes
    sac.ellipse(cx, by + 2, 12.5, 8.5, 'f');
    sac.ellipse(cx - 7, by + 6, 7, 6, 'f');
    sac.ellipse(cx + 7, by + 6, 7, 6, 'f');
    sac.rect(cx - 12, by + 3, 2, 3, 't');
    sac.rect(cx + 11, by + 3, 2, 3, 't');
    if (front) {
      // the hollow on its face, two violet points in it
      sac.ellipse(cx, by + 4, 4.5, 3, 'q');
      eyes.push([cx - 2, by + 3], [cx + 1, by + 3]);
    }
    // the plates over the crown, a stubby flap either side
    cap.ellipse(cx, by - 4, front ? 9 : 10, 3.4, 'c');
    for (const x of [-4, 0, 4]) cap.line(cx + x, by - 7, cx + x * 1.4, by - 2, 'C', 1, 1);
    for (const sd of [-1, 1]) cap.line(cx + sd * 10, by - 2, cx + sd * 16, by - 5 - LORN_BOB[(i + 2) % 8], 'c', 3.5, 1.6);
  }
  d.put(back.part(), 0, 0, LORN_MATS, 0);
  d.put(sac.part(), 0, 0, LORN_MATS, 1);
  d.put(cap.part(), 0, 0, LORN_MATS, 2);
  const p = d.render({ volume: true });
  // the eyes at full glow (the doll's shading dims a lone pixel)
  for (const [x, y] of eyes) p.set(x, y, GLOW[2]);
  return p;
}

/** The Overlorn's frames (idle, hover ×8, a still attack, die ×3; 8 facings): a slow drift, and it sags to the ground. */
export function overlornFrames(team: number): MWFrames {
  const sets: FrameSet[] = [
    { action: 'idle', n: 1 },
    { action: 'walk', n: 8 },
    { action: 'attack', n: 1 },
    { action: 'die', n: 3 },
  ];
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const fx = (p: Pix) => teamed(dir > 4 ? flipX(p) : p, team);
    const walk = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => fx(overlornFrame(VIEW8[dir], i)));
    const hover = walk[0];
    frames.push([hover, ...walk, hover, tint(hover, 0.92, 14), downed(hover, false, false, LORN_CELL - 4), tint(downed(hover, false, false, LORN_CELL - 4), 0.85)]);
  }
  return { frames, w: LORN_CELL, h: LORN_CELL, ax: LORN_CELL / 2, ay: LORN_CELL - 6, sets };
}
