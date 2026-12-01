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
import { HORSE } from './mounts';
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
/** The Spout's nozzle: a bronze barrel with aether at its lip, levelled to fire. */
const nozzle: [Part, Part, Part] = [
  P(1, 6, '.e.', '.v.', 'vvv', '.v.', '.v.', '.d.', '.d.'),
  P(1, 3, '.....e', '...vvv', '..vvv.', '.dv...', 'd.....'),
  P(0, 1, '......vee', 'ddvvvvvve', '......vee'),
];

/** A wrought's head: a dressed block with a slot of aether for a face. */
const wroughtHead = {
  down: P(3, 5, '.hhhh.', 'hvvvvh', 'hhhhhh', 'kooook', 'hhhhhh', '.hhhh.'),
  up: P(3, 5, '.hhhh.', 'hvvvvh', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
  side: P(3, 5, '.hhhh..', 'hvvvvh.', 'hhhhhh.', 'hhhkooo', 'hhhhhh.', '.hhhh..'),
};

/** Tender: an apprentice in a leather apron and a verdigris mason's cap. */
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

/** Pier Guard: a broad stone soldier with bronze bands and a stone maul. */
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
};

/** Spout: a leaner stone body with a bronze tank on its back and a nozzle on its arm. */
export const SPOUT: FigureSpec = {
  mats: { h: STONE, v: BRONZE, e: AETH, o: GLOW, t: R.team, s: STONE, l: STONE, b: VERDI, d: VERDI, g: VERDI },
  head: wroughtHead,
  torso: {
    down: P(5, 0, '.gghhhhgg.', 'hhtttttthh', '.htttttth.', '.htttttth.', '.hhhhhhhh.', '.ssggggss.'),
    up: P(5, 0, '.gvvvvvvg.', 'hvvvvvvvvh', '.vvveevvv.', '.vvvvvvvv.', '.hhhhhhhh.', '.ssggggss.'),
    side: P(3, 0, 'vvhhh..', 'vvtttt.', 'vvtttt.', 'vvtttt.', '.hhhhh.', '.ggggg.'),
  },
  arm: P(1, 4, 'ghh', 'hhh', '.hh', '.hh', '.hh'),
  weapon: nozzle,
};

/** Undrunk: a living Wellwright sage in stone-grey wool, verdigris at the hems, aether in the staff. */
export const UNDRUNK: FigureSpec = {
  mats: { h: ROBE, v: VERDI, t: R.team, s: R.skin, n: R.bone, d: BRONZE, e: AETH, g: BRONZE, b: VERDI },
  head: {
    down: P(4, 4, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.skssks.', '.nssssn.', '.nnnnnn.', '..nnnn..'),
    up: P(4, 4, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.hhhhhh.'),
    side: P(4, 4, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.hhssks.', '.hhnsss.', '..hnnnn.', '...nnn..'),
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

/** Councillor Ashlar: silver hair bound up, a verdigris mantle and circlet, a staff crowned in aether. */
export const ASHLAR: FigureSpec = {
  mats: { h: ROBE, v: VERDI, t: R.team, s: R.skin, n: R.bone, d: BRONZE, e: AETH, g: BRONZE, b: VERDI },
  head: {
    down: P(4, 6, '...nn...', '..nnnn..', '.vveevv.', '.nnnnnn.', '.nssssn.', '.skssks.', '..ssss..'),
    up: P(4, 6, '...nn...', '..nnnn..', '.vvvvvv.', '.nnnnnn.', '.nnnnnn.', '.nnnnnn.', '..nnnn..'),
    side: P(4, 6, '..nn....', '.nnnn...', '.vvvve..', '.nnnnnn.', '.nnnsss.', '.nnnssks', '..nssss.'),
  },
  torso: {
    down: P(5, 0, 'vvvvvvvvvv', 'vvkttttkvv', 'hhkttttkhh', 'hhkttttkhh', 'sskttttkss', '..vhhhhv..'),
    up: P(5, 0, 'vvvvvvvvvv', 'vvvvvvvvvv', 'hvvvvvvvvh', 'hhkttttkhh', 'sskttttkss', '..hhhhhh..'),
    side: P(3, 0, 'vvvv...', 'vvtttt.', '.htttt.', '.vtttvv', '.htttt.', '.hhhht.'),
  },
  robe: P(5, 4, '.hvhhhhvh.', '.hvhhhhvh.', 'hhvhhhhvhh', 'hhvhhhhvhh', 'gggggggggg'),
  arm: P(1, 4, 'vvv', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: staff(['eee', 'eee', 'vev', '.v.']),
};

/** Burst Cistern: a squat wrought hauling a bronze tank of raw ley that bursts against the foe. */
export const BURST_CISTERN: FigureSpec = {
  ...SAPPER,
  mats: { ...SAPPER.mats, h: STONE, n: STONE, s: STONE, b: VERDI, l: STONE, w: VERDI, c: STONE, v: BRONZE, f: AETH, g: VERDI },
};

/** Strider: a wrought rider grown into a long-legged bronze walker. */
export const STRIDER: FigureSpec = {
  mats: { h: STONE, v: VERDI, e: AETH, o: GLOW, t: R.team, s: STONE, l: STONE, b: VERDI, w: STONE, d: BRONZE, g: VERDI, i: VERDI, c: BRONZE, m: VERDI, f: R.dark, n: STONE },
  head: wroughtHead,
  torso: PIER_GUARD.torso,
  arm: P(1, 4, 'vhh', 'hhh', '.hh', '.hh', '.hh'),
  weapon: nozzle,
  mount: HORSE,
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
  }
  return p;
}

/** Recast another people's engine or flier in limestone and verdigris bronze (team colour and ink kept). */
export function stonify(src: Pix, team: number): Pix {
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
    // light surfaces become dressed stone, the rest bronze gone green
    const ramp = lum > 0.42 ? STONE : VERDI;
    const k = Math.max(0, Math.min(3, Math.floor(lum * 5.2) - (ramp === STONE ? 1 : 0)));
    p.px[i] = 0x1000000 | ramp[k];
  }
  return p;
}
