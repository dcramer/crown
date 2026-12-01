/**
 * The Thornwild (docs/lore/THORNWILD.md): wildfolk with bark on their forearms and antlers in
 * their hair, druids, fey and the wood itself. Drawn with the same paper-doll kit as the Lionguard
 * and the Tuskborn, so they share the scale and shading, but in their own materials: grey-brown
 * bark armour, moss and leaf cloaks, pale weathered skin, bone antlers, sap-green magic. Team
 * colour is a cloth sash or band.
 */
import { R, type Mats } from './doll';
import { part as P, type Part } from './doll';
import { bow, carry, pick, spear, staff, type FigureSpec } from './dollUnits';
import { HART } from './mounts';

/** Grey-brown bark: armour plates, clubs, bracers. */
const BARK = [0x3a3026, 0x584938, 0x76624c, 0x947e64];
/** Moss and lichen. */
const MOSS = [0x283220, 0x3a4a2c, 0x50623a, 0x687a4a];
/** A dark leaf cloak. */
const LEAF = [0x2a3622, 0x3e4e30, 0x546640, 0x6e8052];
/** Wildfolk skin: pale, weathered, a little grey. */
const WSKIN = [0x5e564a, 0x7e7464, 0x9c927e, 0xb8ae96];
/** Sap-green druid light. */
const SAP = [0x3e6a26, 0x6a9a36, 0xa6d05a, 0xdcf49a];
/** Fungus cap (rotbloom): a dull bruised red-brown. */
// (kept under the team swap's red test, so a blue player's rotblooms don't go cyan)
const CAP = [0x4e342c, 0x6e4e40, 0x8e6a54, 0xac8a6c];
/** Fungus stem and gills: pale, sickly. */
const STEM = [0x6e6858, 0x8e8672, 0xaea48c, 0xc8bea4];
/** Spore puffs: a sour yellow-green. */
const SPORE = [0x5a5a2a, 0x7e7c38, 0xa6a24a, 0xcac46a];

const BASE: Mats = { t: R.team, n: R.bone, d: BARK, l: R.hide, b: R.leather, s: WSKIN, w: R.steel };

// ---------------------------------------------------------------------------

/** A thorned club: knotted wood studded with bone-pale thorns. Raised, mid-swing, struck. */
const club: [Part, Part, Part] = [
  P(1, 9, 'n.n', 'rrn', 'rrr', 'nrr', 'rrr', '.r.', '.d.', '.d.', '.d.', '.d.'),
  P(0, 4, '....nrn', '...rrrn', '..rrn..', '.d.....', 'd......'),
  P(0, 1, '......n.n', 'ddddrrrrr', '......n.n'),
];

/** Tender (worker): a small wildfolk in a moss hood, a digging pick, the seed pouch on the hip. */
export const TENDER: FigureSpec = {
  squat: true,
  mats: { ...BASE, h: MOSS, c: MOSS, w: R.iron, g: R.gold },
  head: {
    down: P(3, 5, '.hhhh.', 'hhhhhh', 'hhsshh', 'hksskh', 'hssssh', '.ssss.'),
    up: P(3, 5, '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 5, '.hhhh..', 'hhhhhh.', 'hhhhsss', 'hhhsksk', 'hhhssss', '.hhsss.'),
  },
  torso: {
    down: P(5, 0, '..cccccc..', '.cccttccc.', 'cckcttckcc', 'cckcccckcc', 'cckbbbbkcc', 'sskcccckss'),
    up: P(5, 0, '..cccccc..', '.cccccccc.', 'cckcccckcc', 'cckcccckcc', 'cckbbbbkcc', 'sskcccckss'),
    side: P(3, 0, '.cccc..', 'cccccc.', 'ccccct.', '.cccct.', '.bbbbb.', '.ccccc.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: pick,
  carry,
};

/** Briarkin (melee): bark-plated, antler tines on the helm, a moss mantle, a thorned club. */
export const BRIARKIN: FigureSpec = {
  mats: { ...BASE, h: BARK, r: BARK, m: MOSS },
  head: {
    down: P(3, 6, 'n....n', '.n..n.', '.hhhh.', 'hhhhhh', 'hksskh', 'hssssh', '.ssss.'),
    up: P(3, 6, 'n....n', '.n..n.', '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 6, '.n.n...', '..n....', '.hhhhh.', 'hhhhhhh', 'hhhhsks', 'hhhssss', '.hhsss.'),
  },
  torso: {
    down: P(5, 0, '.mmrrrrmm.', 'mmrrttrrmm', '.rrrttrrr.', '.rrkttkrr.', '.rrbbbbrr.', '.ssrrrrss.'),
    up: P(5, 0, '.mmmmmmmm.', 'mmmmmmmmmm', '.rrrttrrr.', '.rrkrrkrr.', '.rrbbbbrr.', '.ssrrrrss.'),
    side: P(3, 0, '.mmm...', 'mmmrrr.', 'mrrrtt.', '.rrrtt.', '.bbbbb.', '.rrrrr.'),
  },
  arm: P(1, 4, 'mmm', 'rrr', '.rr', '.rr', '.ss'),
  weapon: club,
};

/** Thorn Archer (ranged): a leaf-hooded stalker with antler tines, a living yew bow. */
export const THORN_ARCHER: FigureSpec = {
  build: 'lean',
  mats: { ...BASE, h: LEAF, c: LEAF, d: BARK },
  head: {
    down: P(3, 5, 'n.hh.n', '.hhhh.', 'hhsshh', 'hksskh', 'hssssh', '.hhhh.'),
    up: P(3, 5, 'n.hh.n', '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 5, 'nhn....', 'hhhhh..', 'hhhhhh.', 'hhhssss', 'hhhssks', '.hhhss.'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'bhhhhhhhhb', 'bbkttttkbb', 'bbkbbbbkbb', 'sskttttkss', '..hhhhhh..'),
    up: P(5, 0, '.hhhhhnnh.', 'hhhhhhbbhh', 'bbkttbbkbb', 'bbkbbbbkbb', 'sskttttkss', '..hhhhhh..'),
    side: P(3, 0, 'nhhh...', 'bhhhhh.', 'bbtttt.', '.btttt.', '.bbbbb.', '.hhhh..'),
  },
  arm: P(0, 4, 'dd', 'dd', 'bb', 'bb', 'ss'),
  weapon: bow,
};

/** Druid (caster): a moss robe, a crown of antlers, a grey-green beard, a staff budding sap-light. */
export const DRUID: FigureSpec = {
  mats: { ...BASE, h: MOSS, m: R.cloth, g: BARK, e: SAP },
  head: {
    down: P(4, 6, 'n......n', '.n....n.', '..hhhh..', '.tttttt.', 'hhhhhhhh', '.skssks.', '.mssssm.', '.mmmmmm.', '..mmmm..', '...mm...'),
    up: P(4, 6, 'n......n', '.n....n.', '..hhhh..', '.tttttt.', 'hhhhhhhh', '.hhhhhh.', '.hhhhhh.'),
    side: P(4, 6, 'n.......', '.n..n...', '..hhh...', '.tttttt.', 'hhhhhhhh', '.hhssks.', '.hhmsss.', '..hmmmm.', '...mmm..', '...mm...'),
  },
  torso: {
    down: P(5, 0, '.hhhhhhhh.', 'hhkthhtkhh', 'hhkthhtkhh', 'hhkggggkhh', 'sskthhtkss', '..thhhht..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhkhhhhkhh', 'hhkhhhhkhh', 'hhkggggkhh', 'sskhhhhkss', '..hhhhhh..'),
    side: P(3, 0, '.hhhh..', 'hhhhht.', '.hhhht.', '.gggggg', '.hhhht.', '.hhhht.'),
  },
  robe: P(5, 4, '.hthhhhth.', '.hthhhhth.', 'hhthhhhthh', 'hhthhhhthh', 'gggggggggg'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: staff(['ege', 'eee', 'geg', '.g.']),
};

/** Green Warden (hero): a tall druid in a leaf cloak with great antlers and a team mantle. */
export const WARDEN: FigureSpec = {
  ...DRUID,
  mats: { ...DRUID.mats, h: LEAF, m: MOSS },
  head: {
    down: P(4, 7, 'n.n..n.n', '.n....n.', '.nn..nn.', '..hhhh..', '.tttttt.', 'hhhhhhhh', '.skssks.', '.mssssm.', '.mmmmmm.', '..mmmm..'),
    up: P(4, 7, 'n.n..n.n', '.n....n.', '.nn..nn.', '..hhhh..', '.tttttt.', 'hhhhhhhh', '.hhhhhh.', '.hhhhhh.'),
    side: P(4, 7, 'n.n.n...', '.n.n....', '.nnn....', '..hhh...', '.tttttt.', 'hhhhhhhh', '.hhssks.', '.hhmsss.', '..hmmmm.', '...mmm..'),
  },
  torso: {
    down: P(5, 0, 'tthhhhhhtt', 'thkthhtkht', 'thkthhtkht', 'hhkggggkhh', 'sskthhtkss', '..thhhht..'),
    up: P(5, 0, 'tttttttttt', 'tttttttttt', 'tthhhhhhtt', 'hhkggggkhh', 'sskhhhhkss', '..hhhhhh..'),
    side: P(3, 0, 'tthhh..', 'thhhht.', 'thhhht.', '.gggggg', '.hhhht.', '.hhhht.'),
  },
  weapon: staff(['eee', 'eee', 'geg', 'ggg']),
};

/** Rotbloom (sapper): a walking fungus under a spotted cap, a sour spore puff held ready. */
export const ROTBLOOM: FigureSpec = {
  build: 'stout',
  squat: true,
  handX: -5,
  mats: { ...BASE, c: CAP, s: STEM, g: STEM, e: SAP, p: SPORE, l: STEM, b: BARK },
  head: {
    down: P(5, 4, '...cccc...', '.ccnccncc.', 'cccccccccc', 'cnccccccnc', '.CCCCCCCC.', '..sesses..'),
    up: P(5, 4, '...cccc...', '.ccnccncc.', 'cccccccccc', 'cnccccccnc', '.CCCCCCCC.', '..ssssss..'),
    side: P(4, 4, '..cccc....', '.ccnccc...', 'cccccccc..', 'ccccnccc..', '.CCCCCCC..', '...ssse...'),
  },
  torso: {
    down: P(5, 0, '..ssssss..', 'sskttttkss', 'ssksssskss', 'ssksgsskss', '..ssssss..'),
    up: P(5, 0, '..ssssss..', 'ssksssskss', 'ssksssskss', 'ssksgsskss', '..ssssss..'),
    side: P(4, 0, '..ssss..', '.stttts.', '.ssssss.', '.ssgsss.', '.ssssss.'),
  },
  arm: P(1, 4, 'sss', '.ss', '.ss', '.ss', '.ss'),
  weapon: [
    P(2, 7, '..e..', '.ppp.', 'ppppp', 'pnppp', 'ppppp', '.ppp.', '..s..', '.....'),
    P(2, 7, '.e...', '.ppp.', 'ppppp', 'pnppp', 'ppppp', '.ppp.', '..s..', '.....'),
    P(0, 2, '.ppp...', 'ppppp..', 'pnpppee', 'ppppp..', '.ppp...'),
  ],
};

/** Hart Rider (cavalry): an antlered wildfolk in bark on a great hart, a long spear couched. */
export const HART_RIDER: FigureSpec = {
  mats: { ...BASE, h: BARK, r: BARK, m: MOSS, c: [0x4e3e2e, 0x6e5a44, 0x8e785c, 0xac9676], f: R.dark },
  head: {
    down: P(3, 6, 'n....n', '.n..n.', '.hhhh.', 'hhhhhh', 'hksskh', 'hssssh', '.ssss.'),
    up: P(3, 6, 'n....n', '.n..n.', '.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 6, '.n.n...', '..n....', '.hhhhh.', 'hhhhhhh', 'hhhhsks', 'hhhssss', '.hhsss.'),
  },
  torso: BRIARKIN.torso,
  arm: P(1, 4, 'mmm', 'rrr', '.rr', '.rr', '.ss'),
  weapon: spear,
  mount: HART,
};

/**
 * The Thornwild's two fliers, hand-pixelled at 16px like the other scouts (mwUnits.ts handFrames,
 * keyed by its SCOUT_KEY): the Gloam Moth (air) and the Watcher Owl (scout).
 */
export const GLOAM_MOTH = [
  [
    '................',
    '.....k....k.....',
    'MMM...k..k...MMM',
    'MmmM...kk...MmmM',
    'MmomM.kbbk.MommM',
    'MmmmmMkbbkMmmmmM',
    '.MmmmmkbbkmmmmM.',
    '..MmmmkTTkmmmM..',
    '...MMmkbbkmMM...',
    '..MmmMkbbkMmmM..',
    '..MmoMkbbkMomM..',
    '...MMM.kk.MMM...',
    '................',
    '................',
    '................',
    '................',
  ],
  [
    '................',
    '................',
    '.....k....k.....',
    '......k..k......',
    '....MMkbbkMM....',
    '...MmmkbbkmmM...',
    '..MmomkTTkmomM..',
    '..MmmmkbbkmmmM..',
    '...MMmkbbkmMM...',
    '....MMkbbkMM....',
    '.......kk.......',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
];

export const WATCHER_OWL = [
  [
    '................',
    '....kk....kk....',
    '....kbbbbbbk....',
    '...kbyybbyybk...',
    '...kbyobboybk...',
    '...kbbbnnbbbk...',
    'kkkkbbbbbbbbkkkk',
    'kBBBbwwbbwwbBBBk',
    '.kBBbwwbbwwbBBk.',
    '..kkbbTTTTbbkk..',
    '....kbbbbbbk....',
    '.....kgkkgk.....',
    '................',
    '................',
    '................',
    '................',
  ],
];
