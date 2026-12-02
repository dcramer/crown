/**
 * The Thornwild's figures (first pass), on the paper-doll kit (doll.ts, dollUnits.ts): pale fey
 * folk in bark, leaf and moss, with team colour only on a sash or hood-band. Their elk mount, and
 * the woken trees (drawn by recolouring the hill troll's hunched frame into bark and leaf).
 * Grim and muted per docs/ART-DIRECTION.md: no bright greens, no pure white.
 */
import { R, part, type Part } from './doll';
import { ASH, FIRE, carry, shortbow, staff, type FigureSpec } from './dollUnits';
import { frontGait, frontLegs, legRows, onCanvas, type Gait } from './mounts';
import { Pix, hash2 } from './Pix';

const P = part;

/** Ramps, dark → light. Warm ones stay under the team swap's red threshold (r < 1.45 g). */
// (a step lighter than they were: 42-46% of a Thornwild sprite was outline-dark and a dozen round the
// Heart Oak merged into one black mass)
// (bark and living bark a step lighter: a step darker, the Thornwild were brown and olive sinking into the
// grass, the lowest contrast of any people)
const BARK = [0x4a3c2e, 0x665446, 0x847058, 0xa08a70];
const LEAF = [0x2e3a24, 0x44543a, 0x5c6e48, 0x768858];
/** Fey skin: pale and cool as birch bark (grey-green, it sat in the Tuskborn's olive and they read as goblins). */
// (warmed toward cream: cold grey-white with pinhole eyes read as a skull, the Borrowed Dead's)
// (warmer again, toward cream birch: grey-green, beside the Tuskborn's olive hide a melee was one army)
const FEY = [0x645a48, 0x8c806a, 0xb2a688, 0xcec4a4];
/** Sunlit leaf: the leaf crown's highlight, so it reads as a clump above the head, not a fringe. */
const LEAFHI = [0x3a4a28, 0x52663a, 0x6c824c, 0x88a060];
/** Living bark a step lighter than the dead stuff, so a body reads as grained wood, not a black hood. */
const LIVEBARK = [0x5a4632, 0x7a6044, 0x9a7e58, 0xb89c70];
/** Amber eyes: the forest folk's own mark at the face (kept under the team swap's red threshold). */
const AMBER = [0x6a4a18, 0x986a20, 0xc08c30, 0xe0b048];
const MOSSY = [0x384230, 0x4e5a3e, 0x66724e, 0x7e8a5e];
const WISPR = [0x4e6a3a, 0x7a9a50, 0xa8c878, 0xd4ec9a];
// (a step darker than the rider's tan: in one tan, rider and stag ran together)
const ELKC = [0x2e2419, 0x463828, 0x5e4c38, 0x78644c];

/** A knotted club studded with thorns: raised, mid-swing, struck. */
const club: [Part, Part, Part] = [
  // (a head a row wider each side, so it breaks the outline: the Briarkin passed for the Druid)
  // (the head in dark living bark under pale thorns: in pale ash the thorns vanished into it)
  // (its own dark knotted bark, 'o': in the body's living bark the club and the man were one beige shape)
  // (thorns at the sides only: a row of thorns along the top read as fingers, a fan or an open hand)
  P(3, 9, '.ooooo.', 'nooooon', '.ooooo.', 'nooooon', '.ooooo.', '...d...', '...d...', '...d...', '...d...', '...d...'),
  P(1, 5, '...n.n.', '...ooon', '..nooo.', '..don..', '..d....', '.d.....', 'd......'),
  P(0, 1, '......n.n.', 'ddddddoooo', '......n.n.'),
];
/** A short hooked sickle for the Seedtender's work. */
const sickle: [Part, Part, Part] = [
  // a planting spade held up by its long handle, its square blade over his hat (a pick made him the
  // Briarkin with a hat, and a sickle's crescent read as a bow)
  P(2, 9, '.www.', '.www.', '.www.', '..w..', '..d..', '..d..', '..d..', '..d..', '..d..', '.ddd.'),
  P(1, 4, '..www', '.w..w', '.d...', 'd....', 'd....'),
  P(0, 1, '.....ww', 'dddww.w', '......w'),
];
/** The druid's staff: a twisted crook with a cold light caught in its hook. */
// a bud of cold spirit-light on the crook (magic may glow): one pixel of it left the Druid an unarmed hood
// (a full bud of light, not two pixels: the Druid read as a third green-brown figure beside the Briarkin and the Seedtender)
const crook = staff(['.e.', 'eee', 'nee', 'n..']);
/** The Warden's staff: a living branch, still in leaf. */
const branch = staff(['lel', 'lll', '.n.', '.n.']);

/** Plaited straw, weathered (kept under the red→team swap's threshold). */
// (a warm straw yellow: grey-brown, the hat read as the Rotbloom's hood)
const STRAW = [0x5a4a26, 0x7e6a34, 0xa08a48, 0xc0aa60];

export const SEEDTENDER: FigureSpec = {
  squat: true,
  // a broad straw hat: the worker's silhouette (a leaf hood made every Thornwild role the same shape)
  mats: { h: STRAW, c: BARK, t: R.team, b: R.leather, l: R.leather, s: FEY, w: R.steel, d: R.wood, g: R.gold, y: LEAF },
  head: {
    down: P(5, 5, '...hhhh...', '..hhhhhh..', 'hhhhhhhhhh', '..skssks..', '..ssssss..', '...ssss...'),
    up: P(5, 5, '...hhhh...', '..hhhhhh..', 'hhhhhhhhhh', '..ssssss..', '..ssssss..', '...ssss...'),
    side: P(5, 5, '...hhhh...', '..hhhhhh..', 'hhhhhhhhhh', '....sssss.', '....sssks.', '.....sss..'),
  },
  torso: {
    // a team kerchief at the neck over a leaf-green smock and a bark apron (a full team tunic was the
    // Lionguard's livery)
    down: P(5, 0, '..hhhhhh..', '.htttttth.', 'cckyyyykcc', 'cckbbbbkcc', 'cckbbbbkcc', 'sskcccckss'),
    up: P(5, 0, '..hhhhhh..', '.htttttth.', 'cckyyyykcc', 'cckyyyykcc', 'cckbbbbkcc', 'sskcccckss'),
    side: P(3, 0, '.hhh...', 'hhtttc.', 'ccyyyy.', '.cbbbb.', '.cbbbb.', '.ccccc.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: sickle,
  carry,
  // a woven seed basket on the back, sprouts showing over the rim: with the hat alone the Seedtender
  // was the Serf's outline in another colour
  pack: {
    down: P(-3, 5, '.y.y', 'ybyb', 'bbbb', 'bybb', 'bbbb'),
    side: P(7, 5, '.y.y...', 'ybybb..', 'ttttt..', 'bybyb..', 'bbbbb..'),
    // (team-dyed straps across the basket: from behind it hid the sash and the worker carried no colour)
    up: P(3, 3, '.y.y.y', 'ybybyb', 'tttttt', 'bybybb', 'tttttt', '.bbbb.'),
  },
};

export const BRIARKIN: FigureSpec = {
  // (stout: at a lean archer's build he was the fourth small hooded figure)
  build: 'stout',
  // the club head in pale ash, thorned in bone: in bark it vanished into the body, and the Briarkin read as an archer
  // a bark helm crowned in leaf, amber eyes; a body of striated bark with moss on the shoulders; the team
  // colour on a hanging cloth and the shield's boss (a team tabard made him a Lionguard in a mask, and a
  // moss body and an olive face a Tuskborn goblin)
  mats: { h: BARK, b: LIVEBARK, r: LIVEBARK, o: [0x2e2218, 0x46342a, 0x5e4836, 0x7a6048], t: R.team, s: FEY, w: ASH, n: R.bone, d: R.wood, l: LIVEBARK, i: MOSSY, y: LEAF, a: AMBER, e: LEAFHI },
  // leaves rising clear of the helm's outline, a birch-pale face plate with a dark lenticel mark under
  // the amber eyes (a 1px leaf band read as a headband, and a brown brow over a pale chin as a gag)
  head: {
    // a clump of leaves in two greens over the helm, the eyes amber in dark knots, bark marks on the cheek
    // (a team band round the helm under the leaves: a chest dot alone, on olive grass, left red and blue
    // Briarkin one army)
    // (a dark bark face, the leaves a row taller: with a birch-pale face he was the Seedtender's twin in a
    // blind test at 3x)
    down: P(3, 7, 'y.ey.y', '.eeye.', 'yeyyey', 'ytttty', 'hbbbbh', 'kabkab', 'bbkbbb', '.bbbb.'),
    up: P(3, 7, 'y.ey.y', '.eeye.', 'yeyyey', 'ytttty', 'hhhhhh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 7, '.y.ey..', '..eey..', '.yeyye.', '.ytttt.', 'hhbbbb.', 'hhbkab.', 'hhbkbbb', '.hhbbb.'),
  },
  torso: {
    // moss pauldrons thorned in bone across the full shoulder line: the Briarkin's warrior bulk
    // team-dyed wraps on the shoulders, three by two each (a 1px band and a belt cloth were all the team he
    // carried, and in a melee a blue Briarkin and a red Tuskborn were one olive mass)
    down: P(5, 0, 'ntttiitttn', 'tttrRrrttt', '.rRrrRrRr.', '.rrRrrRrr.', '.rRrttrRr.', '.ssrttrss.'),
    up: P(5, 0, 'ntttiitttn', 'tttrRrrttt', '.rRrrRrRr.', '.rrRrrRrr.', '.rRrttrRr.', '.ssrttrss.'),
    side: P(3, 0, '..ttt..', '.ttRrrr', 'rttrRrr', '.rrRrr.', '.rRttr.', '.rrttr.'),
  },
  arm: P(1, 4, 'iii', 'rrr', '.ss', '.ss', '.ss'),
  weapon: club,
  // a woven-bark shield ringed in leaf with a team boss and bone thorns at the rim: club and hood alone
  // left him the archer's and the tender's outline
  shield: {
    front: P(3, 0, 'n.rr.n', 'rryyrr', 'ryttyr', 'ryttyr', 'nryyrn', '.rrrr.'),
    side: P(2, 0, 'nrr', 'rtt', 'rtt', 'ryy', '.rr'),
  },
};

export const THORN_ARCHER: FigureSpec = {
  build: 'lean',
  mats: { h: MOSSY, t: R.team, b: LIVEBARK, l: R.leather, s: FEY, w: R.bone, d: R.wood, c: LEAF, n: R.bone, v: ASH, y: R.bone, m: MOSSY, r: LIVEBARK, a: AMBER },
  head: {
    // a tall peaked hood: the archer's head line, apart from the Briarkin's thorns and the Druid's antlers
    // (pale fletchings over the right shoulder: the quiver, so the archer reads with the bow at rest)
    down: P(3, 6, '..h..n', '..hhnn', '.hhhh.', 'hhtthh', 'hasash', 'hssssh', '.hhhh.'),
    up: P(3, 6, 'n.h...', 'nnhh..', '.hhhh.', 'hhtthh', 'hhhhhh', 'hhhhhh', '.hhhh.'),
    side: P(3, 6, 'h......', 'hh.....', 'hhhhh..', 'hhhtth.', 'hhhssss', 'hhhssas', '.hhhss.'),
  },
  torso: {
    // a leaf cloak over a moss jerkin, the team colour a band at the chest (a team tabard was the
    // Lionguard's cut)
    down: P(5, 0, '.tttcccttt', 'ttmccmcctt', 'bbrRttRrbb', 'bbkRrrRkbb', 'ssbrRRrbs.', '..cccccc..'),
    up: P(5, 0, '.tttcnnttt', 'ttcmcccmtt', 'bbrRttRrbb', 'bbkRrrRkbb', 'ssbrRRrbs.', '..cccccc..'),
    side: P(3, 0, 'nttc...', 'ttcmcc.', 'bbrtt r.'.replace(' ', 'R'), '.bRrrR.', '.brRrb.', '.cccc..'),
  },
  arm: P(0, 4, 'cc', 'cc', 'bb', 'bb', 'ss'),
  // a short thorn bow, not the Lionguard's longbow: with the same bow the two archers were one doll
  weapon: shortbow,
};

export const DRUID: FigureSpec = {
  mats: { h: LEAF, t: R.team, g: R.gold, s: FEY, d: R.wood, e: WISPR, n: R.bone, b: BARK, y: [0x5a7a2e, 0x7a9a3e, 0x9aba52, 0xbada6a] },
  head: {
    // an antlered hood over a pale, bearded face
    // (branched tines, two pixels apart: single-pixel antlers vanished at three-quarters)
    // (a sprig of leaf at the hood's peak, not bone antlers: antlered, the Druid was the Green Warden's double)
    // (leaf tufts sprouting either side of the hood: a three-pixel sprig at its peak was missed in every
    // blind test, and he was a hood with a crook)
    down: P(4, 7, 'y.y..y.y', 'yyy..yyy', '.yyhhyy.', '.hhhhhh.', 'hhhhhhhh', '.skssks.', '.nssssn.', '.nnnnnn.', '..nnnn..'),
    up: P(4, 7, 'y.y..y.y', 'yyy..yyy', '.yyhhyy.', '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.hhhhhh.'),
    side: P(4, 7, '.y.y.y..', '.yyyyy..', '..yhhyy.', '.hhhhhh.', 'hhhhhhhh', '.hhssks.', '.hhnsss.', '..hnnnn.', '...nnn..'),
  },
  torso: {
    // a mantle of leaves jutting past the shoulders, points down: the Druid's own shoulder line
    down: P(6, 0, 'h.hhhhhhhh.h', 'hhhkttttkhhh', '.hhkttttkhh.', '..hkttttkh..', '.sskttttkss.', '...thhhht...'),
    up: P(6, 0, 'h.hhhhhhhh.h', 'hhhhhhhhhhhh', '.hhkttttkhh.', '..hkttttkh..', '.sskttttkss.', '...hhhhhh...'),
    side: P(3, 0, '.hhhh..', 'hhtttt.', '.htttt.', '.btttbb', '.htttt.', '.hhhht.'),
  },
  robe: P(5, 4, '.hthhhhth.', '.hthhhhth.', 'hhthhhhthh', 'hhthhhhthh', 'bbbbbbbbbb'),
  arm: P(1, 4, 'hhh', 'hhh', 'hhh', '.hh', '.ss'),
  weapon: crook,
};

/** The Green Warden: taller, cloaked in leaves, a crown of young antlers, a living branch for a staff. */
export const GREEN_WARDEN: FigureSpec = {
  // (the mantle in a living moss a step lighter than the Druid's: in dark moss the robe was a wardrobe)
  mats: { h: [0x46543a, 0x5e7048, 0x788c5a, 0x92a86e], t: R.team, g: R.gold, s: FEY, d: BARK, e: WISPR, n: R.bone, l: LEAF, c: LEAF, b: BARK },
  head: {
    // bark antlers budding leaf at the tips, the face narrow in its leaf hood over a moss beard (a wide
    // pale face under white antlers read as a cow's skull)
    // (the rack wider than the head: at the Druid's width the champion was the Druid a few pixels taller)
    // (tines branching outward in a V each side: a level row of points read as battlements, a rook)
    // (pale bone forks: in bark beside the face the tines read as a rook's battlements)
    down: P(5, 6, 'n.n....n.n', '.n......n.', '..nn..nn..', '..cccccc..', '.ccsssscc.', '..cksskc..', '..cssssc..', '...hhhh...'),
    up: P(5, 6, 'n.n....n.n', '.n......n.', '..nn..nn..', '..cccccc..', '.cccccccc.', '..cccccc..', '..cccccc..', '...cccc...'),
    side: P(4, 6, '.l.d.l..', '..ddd...', '..ccd...', '.cccccc.', 'ccccsss.', '.ccssks.', '.ccssss.', '..chhh..'),
  },
  torso: {
    down: P(5, 0, 'cccccccccc', 'ccttttttcc', 'ccttttttcc', 'cctttttthc', 'sssttttsss', '.chhhhhhc.'),
    up: P(5, 0, 'cccccccccc', 'ccttttttcc', 'ccttttttcc', 'ccttttttc.', 'sstttttss.', '.cccccccc.'),
    side: P(3, 0, 'cccc...', 'cctttt.', 'cctttt.', 'cgtttgg', 'cctttt.', '.chhht.'),
  },
  // (the hem parted over the feet: a full-width hem stood him on a plinth, a slab in a blind test)
  robe: P(5, 4, '.chhhhhhc.', 'cchhtthhcc', 'cchhtthhcc', 'ccccc.cccc', '.llll.lll.'),
  arm: P(1, 4, 'ccc', 'ccc', 'cc.', '.cc', '.ss'),
  weapon: branch,
};

// (a dull seed-brown husk spotted with the fungus, a spark at its vent like every sapper's charge: in
// saturated mauve it was off the palette, and a green sprout said flower, not bomb)
// (as big as he is, so the pod is the silhouette: smaller, it read as a worker's sack)
const POD = ['.....ff..', '.....q...', '..ppqpp..', '.pppppgp.', 'ppgpppppp', 'pppppppgp', 'pgppgpppp', 'pppppppgp', 'ppgpppppp', '.pppppgp.', '..ppppp..'];
/** Rotbloom: a squat, hooded thing carrying a swollen spore-pod that bursts on the foe. */
export const ROTBLOOM: FigureSpec = {
  build: 'stout',
  squat: true,
  // a fungal mauve hood to match its spore-pod
  mats: { h: [0x3e2e3a, 0x584452, 0x74606e, 0x907c8a], n: R.bone, s: FEY, t: R.team, b: BARK, l: BARK, d: R.wood, w: [0x3a3424, 0x5a4e34, 0x7a6c46, 0x9a8a5e], g: [0x5a3a4a, 0x7a5266, 0x9a6c82, 0xb68aa0], c: LEAF, f: FIRE, p: [0x5a6426, 0x7a8a34, 0x9cae48, 0xbccc62], q: [0x6a7a2a, 0x8aa03a, 0xaccc50, 0xd0ec70] },
  head: {
    down: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '.ssssss.', '.skssks.', '..ssss..'),
    up: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '.hhhhhh.', '.hhhhhh.', '..hhhh..'),
    side: P(4, 4, '.hhhhhh.', 'hhhhhhhh', '..hssss.', '..hssks.', '...sss..'),
  },
  torso: {
    // a team band under the hood over a leaf-and-bark body (a team tabard was the Lionguard's cut)
    down: P(5, 0, '.hhhhhhhh.', 'hhtttttthh', 'bbkcccckbb', 'bbkcccckbb', 'sskbbbbkss', '..cccccc..'),
    up: P(5, 0, '.hhhhhhhh.', 'hhtttttthh', 'bbkcccckbb', 'bbkcccckbb', 'sskbbbbkss', '..cccccc..'),
    side: P(4, 0, '.hhhhh..', 'hhbtttb.', 'bbbcccb.', '.cccccc.', '.bbcccb.', '.cccccc.'),
  },
  arm: P(1, 4, 'hhh', 'hhh', '.bb', '.bb', '.ss'),
  weapon: [
    // at rest a small spore in the hand, so the pod on his back is the one big shape
    P(1, 3, '.p.', 'pwp', '.p.', '.s.'),
    P(2, 6, '..p..', '.pwp.', 'ppppp', 'pwpwp', 'ppppp', '.ppp.', '..s..'),
    P(1, 2, '.ppp...', 'ppwpp..', 'pwpppww', 'ppppp..', '.ppp...'),
  ],
  // the swollen spore-pod carried on his back, spotted, its vent glowing: held low it read as a small shield
  // or an orb, and he was found by elimination
  // (down on the back, below the hood: at head height the big pod ringed his head like a wreath)
  // (risen high over the hood: down at one side, beside the spore in his hand, he carried two green pads)
  pack: { down: P(4, 13, ...POD), side: P(8, 13, ...POD), up: P(4, 13, ...POD) },
};

// ---------------------------------------------------------------------------
// The elk: the warhorse's frame with a deep grey-brown coat, a dark neck mane and a spread of antlers

const ELK_SIDE_BODY = [
  '.................a..a...a.a.....', // 6 antler tips, the spread swept back over the neck
  '..................a..a.a.aa..a..', // 7
  '...................aaaaa.aaaa...', // 8
  '.......................acca.....', // 9 brow, ears
  '.......................mcccc....', // 10 poll
  '......................mmccccc...', // 11
  '......................mcckcccc..', // 12 eye
  '.....................mmcccccccc.', // 13
  '.....................mcccc.ccccc', // 14 cheek, muzzle
  '....................mmccc....cck', // 15 nostril
  '....................mmmcc.......', // 16 throat, dark mane
  '...................mmmcccm......', // 17 neck, the shaggy bell hanging from the throat
  '.......ppcbbbbbbbbccccc........', // 18 a pale rump patch, saddle, withers
  '......pppcctttttttttccccc.......', // 19 a short pale stub of tail (not the horse's long dark one), saddle-cloth
  '.....cccccctttttttttcccccc......', // 20 chest
  '......cccccgtgtgtgtgcccccc......', // 21 trim
  '......ccccccccccccccccccc.......', // 22 barrel
  '.......ccccccccccccccccc........', // 23 belly
];
const ELK_GAIT: Gait[] = [
  { hn: [8, 8, 7, 7, 7, 7, 7], hf: [11, 11, 10, 10, 10, 10, 10], fn: [21, 21, 21, 21, 21, 21, 21], ff: [18, 18, 18, 18, 18, 18, 18] },
  { hn: [8, 7, 6, 5, 5, 4, 4], hf: [11, 11, 11, 12, 12, 13, 13], fn: [21, 21, 22, 23, 23, 24, 24], ff: [18, 18, 17, 17, 16, 16, 15] },
  { hn: [8, 8, 7, 7, 7, 7, 7], hf: [11, 11, 11, 10, 9], fn: [21, 21, 21, 21, 21, 21, 21], ff: [18, 18, 19, 18, 17] },
  { hn: [8, 8, 9, 9, 10, 10, 11], hf: [11, 10, 9, 8, 8, 7, 7], fn: [21, 21, 20, 20, 19, 19, 18], ff: [18, 18, 19, 20, 20, 21, 21] },
];
const elkSide = ELK_GAIT.map((g) => onCanvas(6, ...ELK_SIDE_BODY, ...legRows(7, g, 'c')));
const ELK_FRONT_BODY = [
  // the saddle-cloth: a narrow cloth over the withers flaring into a short fringed skirt (a band as wide
  // as the horse on two long panels read as the rider sat on a table)
  '.........tttttttttttttt.........',
  '........ttcccccccccccctt........',
  '.......tttccccccccccccttt.......',
  '.......g.gccccccccccccg.g.......',
  '...........cccccccccc...........',
  '...........cccccccccc...........',
  '...........cccccccccc...........',
];
const elkFront = frontGait(6, 10, 20).map((g) => onCanvas(18, ...ELK_FRONT_BODY, ...frontLegs(6, g, 'c')));
const elkHeadFront = onCanvas(
  13,
  '.........a..a........a..a.......', // 13 antler tips
  '..........aa.a......a.aa........', // 14
  '...........aaa......aaa.........', // 15
  '............aaa....aaa..........', // 16
  '.............caaaaaac...........', // 17 brow
  '.............cmmmmmc............', // 18
  '.............cccccc.............', // 19
  '............kcccccck............', // 20 eyes
  '.............cccccc.............', // 21
  '..............cccc..............', // 22
  '..............cccc..............', // 23
  '..............cccc..............', // 24
  '..............cCCc..............', // 25 muzzle
  '..............kCCk..............', // 26
);
const ELK_BACK_BODY = [
  // the cloth's skirt either side of the rump, the tail down the middle
  '.........tttttttttttttt.........',
  '........ttcccccccccccctt........',
  '.......tttcccccmmcccccttt.......',
  '.......g.gcccccmmcccccg.g.......',
  '...........ccccmmcccc...........',
  '...........ccccmmcccc...........',
  '...........ccccmmcccc...........',
];
const elkBack = frontGait(6, 10, 20).map((g) => onCanvas(18, ...ELK_BACK_BODY, ...frontLegs(6, g, 'c')));
const ELK = { down: elkFront, up: elkBack, side: elkSide, fore: { down: elkHeadFront }, seat: 14 };

export const ELK_RIDER: FigureSpec = {
  ...BRIARKIN,
  mats: { ...BRIARKIN.mats, c: ELKC, m: [0x1e1812, 0x2e241c, 0x403428, 0x544434], f: R.dark, a: R.bone, g: R.gold, p: [0x7a6e5a, 0x988a72, 0xb2a48a, 0xc8bca2] },
  weapon: [
    // a long thorn-tipped spear, couched
    P(1, 13, '.n.', 'nwn', '.w.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.', '.d.'),
    P(2, 5, '.......nw', '......ww.', '.....d...', '....d....', '...d.....', '..d......', '.d.......', 'd........'),
    P(3, 1, '..........n.', 'dddddddddwwn', '..........n.'),
  ],
  mount: ELK,
};

// ---------------------------------------------------------------------------
// Woken trees: the troll's hunched frame repainted in bark, with leaves on its shoulders

/** The hill troll's hide ramp (monsters.ts TROLL_MATS.s) and its dark hair (m). */
const TROLL_SKIN = [0x2e2f28, 0x47483c, 0x646654, 0x84866e];
const TROLL_HAIR = [0x1c1c18, 0x2c2c26, 0x3e3e34, 0x52524a];

/** Recolour a troll frame into a tree: hide → bark (or stone-grey bark for the Stoneroot), hair → leaves. */
export function treeFrom(src: Pix, stone = false): Pix {
  const p = src.clone();
  const bark = stone ? [0x2e302c, 0x4a4c44, 0x66685c, 0x828476] : BARK;
  // leaves grow from the head and shoulders: the topmost rows of hide (the club is wood, not hide)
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
      // the upper body sprouts leaves; bark furrows run down the rest
      const leafy = y < top + 8 && hash2(x, y, stone ? 9 : 7) < (stone ? 0.35 : 0.6);
      p.px[i] = 0x1000000 | (leafy ? (stone ? MOSSY : LEAF)[k] : (x + (y >> 1)) % 4 === 0 ? bark[Math.max(0, k - 1)] : bark[k]);
      continue;
    }
    k = TROLL_HAIR.indexOf(c);
    if (k >= 0) p.px[i] = 0x1000000 | LEAF[k];
  }
  return p;
}
