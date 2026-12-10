/**
 * Unit sprites cut from MiniWorld sheets. Sheets have 4 facings (down, up, right,
 * left); our 8 headings snap to the nearest, preferring side views on diagonals.
 */
import { type Faction, type UnitKey, NEUTRAL } from '../core/defs';
import { wagonFrames } from './wagon';
import { pedlarFrames } from './pedlar';
import { colonyFrames } from './rimeColony';
import { Pix } from './Pix';
import { TEAM_KEY } from './palette';
import { R } from './doll';
import { downed, flyerFrames, turned } from './flyers';
import { buckle, cell, fallen, flipX, sheet, teamed, tint, topple } from './mw';
import { isTeam } from './weather';
import { monsterFrame, rowanMound, woodFrame, BEAR_CELL, COLOSSUS_CELL, ROWAN_CELL, MAMMOTH_CELL, OAK_CELL, STUMP_CELL, TROLL_CELL, WARG_CELL } from './monsters';
import { siegeFrames, type SiegeKind } from './siege';
import { shearmanFrames } from './shearman';
import { COIN_DOLLS, balloonFrames, coinDoll, coverFrames, litHats, powderGunFrames, proneFrames, ribaldFrames, risingFrames } from './companiesUnits';
import { campWagonFrames, type CampLoad } from './campWagon';
import { BRIARKIN, THORN_ARCHER, DRUID, ELK_RIDER, GREEN_WARDEN, PRIESTESS } from './wildUnits';
import { whispFrames } from './whisp';
import { HAUL } from './haul';
import { councilFrames } from './councilUnits';
import { elmsUnitFrames } from './elms/units';
import { MARK, UNLIFTED } from './elms/kit';
import { gnashUnitFrames } from './gnash/units';
import { TENDER } from './wellUnits';
import { DEFROSTER, rimeBeast, withBurrow } from './rimeUnits';
import { ISOLDE_SCALE, empireDoll, empireEngine, relicLight } from './empireUnits';
import { fallenBeast, figure, figureFall, mountFall, MARAUDER, SAPPER, DRUDGE, SPEARHURLER, HEXER, BLASTKIN, TUSK_RIDER, OLD_TUSK, BORROWED, heapFrame, CELL as DOLL_CELL, MOUNT_CELL, type FigureSpec } from './dollUnits';
/** `sit`: an idle worker's seat (parody), workers only. */
export type Action = 'idle' | 'walk' | 'attack' | 'die' | 'sit' | 'burrow' | 'seer';
export interface FrameSet {
  action: Action;
  n: number;
}
/** Frame layout shared by every unit sheet row (one row per facing). */
export const FRAMES: FrameSet[] = [
  { action: 'idle', n: 1 },
  { action: 'walk', n: 4 },
  { action: 'attack', n: 4 },
  { action: 'die', n: 3 },
];

type Dir = 'down' | 'up' | 'right' | 'left';
interface Strip {
  row: number;
  n: number;
  col?: number;
  /** Mirror (for sheets that only draw one side). */
  flip?: boolean;
  /** Use a different sheet for this strip. */
  from?: string;
}
type Strips = Record<Dir, Strip>;

interface Desc {
  /** Sheet name; `$` is replaced by the team colour (red/cyan) when the pack has both. */
  sheet: string;
  /** Only drawn in red: recolour for the cyan team. */
  redOnly?: boolean;
  cell: number;
  walk: Strips;
  attack?: Strips;
  /** Walk while hauling (workers). */
  carry?: Strips;
  /** Pixel row of the feet within a cell (default: cell − 1). */
  foot?: number;
}

const std = (w: number, a: number, walkRow = 0, atkRow = 4): { walk: Strips; attack: Strips } => ({
  walk: { down: { row: walkRow, n: w }, up: { row: walkRow + 1, n: w }, right: { row: walkRow + 2, n: w }, left: { row: walkRow + 3, n: w } },
  attack: { down: { row: atkRow, n: a }, up: { row: atkRow + 1, n: a }, right: { row: atkRow + 2, n: a }, left: { row: atkRow + 3, n: a } },
});

const KNIGHT: Pick<Desc, 'walk' | 'attack'> = {
  walk: { down: { row: 0, n: 4 }, right: { row: 3, n: 4 }, left: { row: 6, n: 4 }, up: { row: 9, n: 4 } },
  attack: { down: { row: 2, n: 4 }, right: { row: 5, n: 4 }, left: { row: 8, n: 4 }, up: { row: 11, n: 4 } },
};
const DRAGON: Pick<Desc, 'walk' | 'attack'> = {
  walk: { down: { row: 0, n: 4 }, up: { row: 1, n: 4 }, left: { row: 2, n: 4 }, right: { row: 3, n: 4 } },
  attack: { down: { row: 4, n: 2 }, up: { row: 5, n: 2 }, left: { row: 6, n: 2 }, right: { row: 7, n: 2 } },
};
const BALLISTA: Pick<Desc, 'walk' | 'attack'> = {
  walk: { up: { row: 0, n: 4, col: 3 }, down: { row: 1, n: 4, col: 3 }, right: { row: 2, n: 4, col: 3 }, left: { row: 3, n: 4, col: 3 } },
  attack: { up: { row: 0, n: 3 }, down: { row: 1, n: 3 }, right: { row: 2, n: 3 }, left: { row: 3, n: 3 } },
};

const CROWN: Partial<Record<UnitKey, Desc>> = {
  worker: { sheet: '$-worker', cell: 16, ...std(5, 3, 0, 8) },
  melee: { sheet: '$-sword', cell: 16, ...std(5, 4) },
  ranged: { sheet: '$-bow', cell: 16, ...std(5, 3) },
  cavalry: { sheet: '$-knight', cell: 32, ...KNIGHT, foot: 27 },
  siege: { sheet: 'ballista', cell: 16, ...BALLISTA },
  caster: { sheet: '$-mage', cell: 16, ...std(4, 6) },
  sapper: { sheet: '$-musket', cell: 16, ...std(5, 4) },
  air: { sheet: 'dragon-yellow', cell: 32, ...DRAGON },
  scout: { sheet: 'dragon-white', cell: 32, ...DRAGON },
};

const HORN: Partial<Record<UnitKey, Desc>> = {
  worker: {
    sheet: 'goblin-worker',
    redOnly: true,
    cell: 16,
    walk: { down: { row: 0, n: 5 }, up: { row: 1, n: 5 }, right: { row: 2, n: 5 }, left: { row: 2, n: 5, flip: true } },
    attack: { down: { row: 3, n: 3 }, up: { row: 4, n: 3 }, right: { row: 5, n: 3 }, left: { row: 6, n: 3 } },
  },
  melee: { sheet: 'orc', redOnly: true, cell: 16, ...std(5, 6) },
  ranged: { sheet: 'goblin-archer', redOnly: true, cell: 16, ...std(5, 3) },
  cavalry: {
    sheet: 'mammoth',
    cell: 16,
    walk: { right: { row: 0, n: 4 }, left: { row: 0, n: 4, flip: true }, down: { row: 2, n: 4 }, up: { row: 3, n: 4 } },
    attack: { right: { row: 4, n: 3 }, left: { row: 4, n: 3, flip: true }, down: { row: 6, n: 3 }, up: { row: 7, n: 3 } },
  },
  siege: { sheet: 'ballista', cell: 16, ...BALLISTA },
  caster: { sheet: 'orc-shaman', redOnly: true, cell: 16, ...std(5, 5) },
  sapper: { sheet: 'goblin-bomber', redOnly: true, cell: 16, ...std(5, 5) },
  air: { sheet: 'dragon-red', cell: 32, ...DRAGON },
  scout: { sheet: 'dragon-black', cell: 32, ...DRAGON },
};

function mwDesc(f: Faction, k: UnitKey): Desc | null {
  return (f === 'crown' ? CROWN[k] : HORN[k]) ?? null;
}

/** 8 headings (0 = south, clockwise via east) → the sheet's 4 facings. */
const DIR8: Dir[] = ['down', 'right', 'right', 'right', 'up', 'left', 'left', 'left'];

export interface MWFrames {
  frames: Pix[][];
  w: number;
  h: number;
  ax: number;
  ay: number;
  sets: FrameSet[];
}

// The pack has no sheep: hand-pixelled to match it (same ink, whites and greys).
// dirty, matted wool (docs/ART-DIRECTION.md: no pure white)
const SHEEP_KEY: Record<string, number> = { k: 0x171717, w: 0xbab2a0, g: 0x8a8274, d: 0x3e3a36, e: 0xd0c8b4 };
const pad = (rows: string[]) => [...Array(16 - rows.length).fill(''), ...rows];
const SHEEP = {
  right: [
    pad(['.....kkkkk......', '....kwwwwwk.....', '...kwwwwwwwkkk..', '..kwwwwwwwwkdddk', '..kwwwwwwwwkdedk', '..kgwwwwwwwkdddk', '..kggwwwwgwkkdk.', '...kggggggk.kk..', '...kdk..kdk.....', '...kdk..kdk.....', '...kk...kk......', '................']),
    pad(['.....kkkkk......', '....kwwwwwk.....', '...kwwwwwwwkkk..', '..kwwwwwwwwkdddk', '..kwwwwwwwwkdedk', '..kgwwwwwwwkdddk', '..kggwwwwgwkkdk.', '...kggggggk.kk..', '....kdk.kdk.....', '...kdk..kdk.....', '...kk....kk.....', '................']),
  ],
  down: [
    pad(['....kkkkkkkk....', '...kwwwwwwwwk...', '..kwwkkkkkkwwk..', '..kwkddddddkwk..', '..kwkdeddedkwk..', '..kwkddddddkwk..', '..kgwkddddkwgk..', '...kggkkkkggk...', '....kdk..kdk....', '....kdk..kdk....', '....kk....kk....', '................']),
    pad(['....kkkkkkkk....', '...kwwwwwwwwk...', '..kwwkkkkkkwwk..', '..kwkddddddkwk..', '..kwkdeddedkwk..', '..kwkddddddkwk..', '..kgwkddddkwgk..', '...kggkkkkggk...', '....kdk..kdk....', '....kk...kdk....', '..........kk....', '................']),
  ],
  up: [
    pad(['....kkkkkkkk....', '...kwwwwwwwwk...', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kgwwwwwwwwgk..', '...kggwwwwggk...', '...kkggggggkk...', '....kdk..kdk....', '....kdk..kdk....', '....kk....kk....', '................']),
    pad(['....kkkkkkkk....', '...kwwwwwwwwk...', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kgwwwwwwwwgk..', '...kggwwwwggk...', '...kkggggggkk...', '....kdk..kdk....', '....kdk..kk.....', '....kk..........', '................']),
  ],
};

const RIBBON = {
  side: [[10, 3, 4], [10, 4, 3], [10, 5, 3], [10, 6, 2]],
  down: [5, 6, 7, 8, 9, 10].map((x) => [x, 7, x === 5 || x === 10 ? 2 : 3]),
  up: [5, 6, 7, 8, 9, 10].map((x) => [x, 2, 3]),
} as Record<'side' | 'down' | 'up', [number, number, number][]>;
/** `herded`: a stray claimed by a side (core/Flocks.ts) wears a ribbon of its colour round the neck. */
function sheepFrames(herded = false): MWFrames {
  const mk = (rows: string[], D: Dir, flip = false) => {
    const p = new Pix(16, 16);
    p.stamp(0, 0, rows, SHEEP_KEY, flip);
    // (rows are padded 4 down; the side view's band runs down the neck, the front's under the chin, the back's
    // across the nape; bright on top, its shade below, in the team placeholder the bake swaps for the side's)
    if (herded)
      for (const [x, y, c] of D === 'down' ? RIBBON.down : D === 'up' ? RIBBON.up : RIBBON.side) p.set(flip ? 15 - x : x, y + 4, TEAM_KEY[c]);
    return p;
  };
  const view = (D: Dir) => (D === 'left' ? SHEEP.right.map((r) => mk(r, D, true)) : SHEEP[D].map((r) => mk(r, D)));
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const v = view(DIR8[dir]);
    const row: Pix[] = [v[0], v[0], v[1], v[0], v[1], v[0], v[0], v[0], v[0], tint(v[0], 0.62, 64), fallen(v[0], 15), tint(fallen(v[0], 15, true), 0.76)];
    frames.push(row);
  }
  return { frames, w: 16, h: 16, ax: 8, ay: 15, sets: [...FRAMES] };
}

// Scouts (also missing from the pack), drawn in its palette; team colour via the red→cyan swap.
// grim: weathered canvas and dark timber, team colour only on trims and stripes; `h`/`H` stitched hide
// (W, V, U: the White Crow's cold whites; in the warm canvas tans it was a tan bird)
const SCOUT_KEY: Record<string, number> = { W: 0xd2d4dc, V: 0xa6a9b6, U: 0x7c7f8e, k: 0x171717, c: 0x8a8272, C: 0x6a6458, T: 0xa43434, b: 0x6a5642, B: 0x4a3c2e, w: 0xb8ae98, g: 0x5a5a5a, r: 0xbc4e4e, R: 0xa43434, h: 0x6e5440, H: 0x3a2a1e, n: 0xc4b89c, o: 0x2a1e10, y: 0xd8b448 };
// A wood-and-canvas flier seen from the same oblique angle as every other unit: wings beating
// over a boat-shaped hull with a glazed cockpit (the old top-down cross read as a "+").
// (weathered canvas wings with a team stripe at the root: all team, the wings were the most saturated
// thing on screen and read as two blue blades; a team band along the hull keeps its side when the wings
// beat level and the stripe goes thin)
// (a pale canvas hull, not dark timber: at 1:1 the dark one was a box)
// (a pilot's capped head between the wing roots: a canvas tub with wings read as a beetle or a box)
// (broad canvas sails with a rib, not thin V-lines: head-on it read as a saucer or a stool)
// (no landing skids in flight: on the diagonals the shear tore them off the hull into a dark stub)
const ORNITHOPTER = [
  ['................', 'kk............kk', 'kcck........kcck', 'kcCck......kcCck', 'kccCck....kcCcck', '.kcccTkkkkTccck.', '...kkTkTTkTkk...', '.....knnnnk.....', '...kkcwwccckk...', '..kccTTTTTTcck..', '.kCccccccccccCk.', '..kCCCCCCCCCCk..', '...kkkkkkkkkk...', '................', '................', '................'],
  ['................', '................', '................', '................', '................', 'kkkkk..kk..kkkkk', 'kccccTkTTkTcccck', 'kcCcTTknnkTTcCck', '.kkkkcwwccckkkk.', '..kccTTTTTTcck..', '.kCccccccccccCk.', '..kCCCCCCCCCCk..', '...kkkkkkkkkk...', '................', '................', '................'],
];
// in profile (facing right): a boat hull with a glazed nose and the pilot's head, a tail fin aft, the
// canvas wing swept up and back on a pale spar, then beaten level; landing skids on a runner, not legs
// (one sprite for all eight facings read as a beetle)
// (its hull canvas like the front view's: in dark wood it was a dark blob on the grass)
const ORNITHOPTER_SIDE = [
  ['.kk.............', '.kwck...........', '.kwccck.........', '..kwcccck.......', '...kwTTTTTk.....', '....kwTTTTk.....', 'kk...kwTTTk.kk..', 'kTk...kwkkkkknk.', 'kTkcccccccckwwck', '.kcTTTTTTcckwwck', '..kCcccccccccck.', '...kCCCCCCCCCk..', '....kkkkkkkkk...', '................', '................', '................'],
  ['................', '................', '................', '................', '................', '................', 'kk.kkkkkkkk.kk..', 'kTkwwwwwwwwkknk.', 'kTkcccTTcckkwwck', '.kckkkkkkkckwwck', '..kCTTTTTTcccck.', '...kCCCCCCCCCk..', '....kkkkkkkkk...', '................', '................', '................'],
];
// The Tuskborn scout: a seamed hide gasbag girdled by a team band with bone tusks lashed at its
// sides, ropes, a wicker basket (it was a candy-red ball with a white face)
// (team-dyed panels between the seams and a bone skull on the front, two sockets over a toothed jaw: a
// brown bag with a thin band carried no side, and a block with one slot read as a robot's face)
// (a teardrop envelope tapering to its mouth, ropes fanning out to a wide basket with sandbags: a
// team-red dome over a narrow stem read as a mushroom)
// (in pale canvas gores stitched with dark hide seams: all dark hide, over the dirt it read as a standing
// figure; all pale canvas, it was the Free Companies' balloon)
// (round: a bag the same width from crown to band read as a barrel, a sausage in the field)
// (lit from the upper left, its far gores in shadow: flat, it was an icon beside the shaded dolls)
// a tusked bone skull painted on its front gore: brow, sockets, a nose cut and a row of teeth (a round
// skull with no tusks read as a smiley; with none at all, the Skull Balloon was a striped vase)
const BALLOON = [
  // a round hide bag with two great tusks lashed along its flanks (jutting off the band, they read as arms) (no skull painted on the
  // front: at play scale its sockets and jaw were a smiley face in the middle of the horde) (curving up, they read as
  // a mascot's raised arms) (the Free Companies' patched envelope
  // shared the old full-width outline, 0.98 alike)
  ['.....kkkkkk.....', '...kkcTccTCkk...', '..kcTnnnnnnTck..', '.kncnkknnkkncnk.', '.kncTnnkknnTcnk.', '..knnknknknnnk..', '...krrrrrrrrk...', '...knchcchCnk...', '....kcThhTCk....', '.....kcTTck.....', '......kcck......', '.....k.kk.k.....', '....k..nn..k....', '....kbbbbbbk....', '....kbnbbnbk....', '.....kkkkkk.....'],
  // the burner's flicker at the mouth and the ropes swaying in, for the walk's second beat
  ['.....kkkkkk.....', '...kkcTccTCkk...', '..kcTnnnnnnTck..', '.kncnkknnkkncnk.', '.kncTnnkknnTcnk.', '..knnknknknnnk..', '...krrrrrrrrk...', '...knchcchCnk...', '....kcThhTCk....', '.....kcTTck.....', '......kcck......', '.....k.yy.k.....', '.....k.nn.k.....', '....kbbbbbbk....', '....kbnbbnbk....', '.....kkkkkk.....'],
];

// The Free Companies' scout, the Spyglass Balloon: an envelope patched from three different cloths, a team
// band round its middle, and a brass spyglass poking out of the basket
// (mostly pale canvas, the darker cloths as patches: all mid grey and brown, it read as a boulder)
// (clean vertical panels of canvas and hide: patched in blotches it read as a spotted mushroom)
const SPYGLASS = [
  ['.....kkkkkk.....', '...kkwhwwhwkk...', '..khwwhwwhwwhk..', '.kwhwwhwwhwwhwk.', 'kwwhwwhwwhwwhwwk', 'kTTTTTTTTTTTTTTk', 'kwwhwwhwwhwwhwwk', '.kwhwwhwwhwwhwk.', '..khwwhwwhwwhk..', '...kkwhwwhwkk...', '.....khwwhwk....', '....k.kkkk.k....', '...k........k...', '...kbbbbbbbbkyyk', '...kbBbbbbBbk...', '....kkkkkkkk....'],
];

// The Thornwild's scout, the Watcher Owl: an owl seen head-on (eyes a pixel and a pupil each: 2×2 lanterns
// made a cartoon face), a team band across its
// breast (a top-down V of wings read as a bat)
const OWL = [
  ['................', '....kk....kk....', '....kbbbbbbk....', '...kbbbbbbbbk...', '...kbyobboybk...', '...kbbbnnbbbk...', 'kkkkbbbbbbbbkkkk', 'kTTBbwwbbwwbBTTk', '.kBBbwwbbwwbBBk.', '..kkbbTTTTbbkk..', '....kbbbbbbk....', '.....kgkkgk.....', '................', '................', '................', '................'],
  // wings raised beside the head, the downbeat's pair (head-on it hung in the air without a beat)
  ['................', '....kk....kk....', 'k...kbbbbbbk...k', 'kTk.kbbbbbbk.kTk', 'kTBkkbyobboykBTk', '.kBBkbbnnbbkBBk.', '..kkbbbbbbbbkk..', '...kbwwbbwwbk...', '...kbwwbbwwbk...', '...kbbTTTTbbk...', '....kbbbbbbk....', '.....kgkkgk.....', '................', '................', '................', '................'],
  // wings swept down below the body: the third pose, so the beat runs level, down, up (two poses flickered)
  ['................', '....kk....kk....', '....kbbbbbbk....', '...kbbbbbbbbk...', '...kbyobboybk...', '...kbbbnnbbbk...', '...kbbbbbbbbk...', 'kk.kbwwbbwwbk.kk', 'kBkkbwwbbwwbkkBk', 'kTTkbbTTTTbbkTTk', '.kBBkbbbbbbkBBk.', '..kk.kgkkgk.kk..', '................', '................', '................', '................'],
];

// the Watcher Owl in profile (facing right), one head-on face for all eight
// facings read as an emoji
// (talons tucked up in flight: legs hanging read as a bird perched in mid-air)
// a big wing beating over the body, a round head with a pale facial disc, an amber eye and a hooked
// beak, talons tucked (with no wing showing in profile it was a squirrel on the diagonals)
// (ear tufts over the round head: without them, side on it was a brown bird, a hawk as likely as an owl)
const OWL_SIDE = [
  ['................', '................', '.kkk......k..k..', 'kBBBkk...kBkkBk.', 'kBbbBBk..kbbbbk.', '.kBbbbBkkbwwybk.', '..kBTTbBkbwwbbkn', '...kBbbbbbbbbk..', '..kbbbbbbbwwbk..', '.kbbbbbbbwwwk...', 'kbbkbTTbbwwk....', '.kk.kbbbbbk.....', '.....kgk.gk.....', '................', '................', '................'],
  ['................', '................', '..........k..k..', '.........kBkkBk.', '.........kbbbbk.', '........kbwwybk.', '........kbwwbbkn', '...kkkkkbbbbbk..', '..kbbbbbbbwwbk..', '.kbbbbbbbwwwk...', 'kbbBBTTBBbwk....', '.kkBbbbbBkk.....', '...kBbbBk.gk....', '....kBBk........', '.....kk.........', '................'],
  // the wing level and swept back: the third pose of the beat
  ['................', '................', '..........k..k..', '.........kBkkBk.', '.........kbbbbk.', '........kbwwybk.', 'kkkk....kbwwbbkn', 'kBBBkkkkbbbbbk..', '..kBTTBbbbwwbk..', '.kbBBBbbbwwwk...', 'kbbkbbbbbwwk....', '.kk.kbbbbbk.....', '.....kgk.gk.....', '................', '................', '................'],
];
// the ornithopter's mid-beat: the raised wings with their top rows clipped, between the V and the flat
// stroke (two poses snapped back and forth and strobed like an insect's)
const midBeat = (g: string[][], rows: number[]) => [...g, g[0].map((r, i) => (rows.includes(i) ? '.'.repeat(16) : r))];
const ORNITHOPTER_3 = midBeat(ORNITHOPTER, [1, 2]);
// the balloon's sway: the envelope a pixel over its basket, between the still and the burner beats
const BALLOON_3 = [...BALLOON, BALLOON[0].map((r, i) => (i <= 10 ? '.' + r.slice(0, 15) : r))];
// in profile a team-dyed rudder fin trails off the basket, so the balloon shows its heading (one sprite in
// all eight facings, it slid sideways)
const FIN: Record<number, string> = { 12: '.kk.', 13: '.kTT', 14: '..kk' };
const BALLOON_SIDE = BALLOON_3.map((g) => g.map((r, i) => (FIN[i] ? FIN[i] + r.slice(4) : r)));
const ORNITHOPTER_SIDE_3 = midBeat(ORNITHOPTER_SIDE, [0, 1, 2]);
// flying away: the owl's back (no face; a tail fan below), the ornithopter's (no glazing; a tail boom
// and fin toward the camera). Head-on art for north had them flying backwards.
// (barred: a plain brown back read as a bell or a sack)
const bar = (r: string, i: number) => r.split('').map((c, x) => (c === 'b' && (x + i) % 3 === 0 ? 'B' : c)).join('');
const OWL_BACK = OWL.map((g) => g.map((r, i) => (i >= 3 && i <= 5 ? bar(r.replace(/[yon]/g, 'b'), i) : i === 7 || i === 8 ? bar(r.replace(/w/g, 'b'), i) : i === 11 ? '.....kBBBBk.....' : i === 12 ? '......kkkk......' : r)));
// (its tail lamp hung under the hull's last row: a row lower, drawn twice the size, it was a loose red dot)
const ORNITHOPTER_BACK = ORNITHOPTER_3.map((g) => g.map((r, i) => (i === 8 ? r.replace(/w/g, 'b') : i === 13 ? '.......kTk......' : i === 14 ? '.......kkk......' : r)));
/** A hand-drawn 16px scout; `side` (facing right) gives it profile frames for the six side facings, `back` its view flying away. */
function handFrames(rows: string[][], team: number, bob: boolean, side?: string[][], back?: string[][], round = false, diagFront = false): MWFrames {
  // (a pixel of margin all round: the grids run edge to edge, and the edge sealing then doubled their ink
  // outline into black tabs beside and over the balloons)
  const mk = (r: string[], dy = 0, flip = false, tilt = 0) => {
    let p = new Pix(18, 18);
    p.stamp(1, 1 + dy, r, SCOUT_KEY);
    if (tilt) p = turned(p, tilt);
    return teamed(flip ? flipX(p) : p, team);
  };
  // (the side diagonals turned toward or away from the camera, like the flyers)
  // two poses, or three with a mid-beat (g[2]) for the passing frames
  const pair = (g: string[][], flip = false, tilt = 0): [Pix, Pix, Pix | null] => [mk(g[0], 0, flip, tilt), g[1] ? mk(g[1], 0, flip, tilt) : mk(g[0], bob ? 1 : 0, flip, tilt), g[2] ? mk(g[2], 0, flip, tilt) : null];
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    // (a balloon looks alike from every side: squashed and sheared on the diagonals, where units stand
    // until they first turn, it was a barrel leaning over; unturned, the ornithopter drew SE, E and NE as one
    // profile, so the round ones turn half as far)
    const tilt = (round ? 0.5 : 1) * (dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0);
    // (the crow shows its spread wings on the diagonals, head-on or from behind: its profile read as a pillow;
    // the ornithopter keeps its profile unsheared, a hull under a canvas sail, since head-on it was a tray)
    const diag = dir % 2 === 1;
    const [a, b, mid] = diagFront && diag ? (dir > 2 && dir < 6 && back ? pair(back) : pair(rows)) : side && dir % 4 ? pair(side, dir > 4, tilt) : dir === 4 && back ? pair(back) : pair(rows);
    const c = mid ?? a;
    // brought down like the flyers, squashed flat onto the ground (darkening alone was no death at all)
    // (the attack beats like the walk: four still frames read as a scout frozen mid-strike)
    // (no blood pool: most are machines, and a bird's is the splat's job)
    // (between, it tips over and goes down: struck, then lying, and a flyer's fall was one frame)
    frames.push([a, a, c, b, c, b, c, b, c, tint(a, 0.92, 14), tint(topple(a, 14, dir > 4 ? -35 : 35), 0.9), tint(downed(a, false), 0.85)]);
  }
  return { frames, w: 18, h: 18, ax: 9, ay: 14, sets: [...FRAMES] };
}

export const DOLLS: Partial<Record<Faction, Partial<Record<UnitKey, FigureSpec>>>> = {
  // (the Empire's own figures are in empireUnits.ts, ahead of this table)
  crown: { sapper: SAPPER },
  horn: { worker: DRUDGE, melee: MARAUDER, ranged: SPEARHURLER, caster: HEXER, sapper: BLASTKIN, cavalry: TUSK_RIDER, oldtusk: OLD_TUSK, borrowed: BORROWED },
  wild: { melee: BRIARKIN, ranged: THORN_ARCHER, caster: DRUID, cavalry: ELK_RIDER, warden: GREEN_WARDEN, priestess: PRIESTESS },
  // (the rest of the Council are drawn whole in councilUnits.ts: their portraits are the map sprite)
  well: { worker: TENDER },
  rime: { caster: DEFROSTER },
  coin: COIN_DOLLS,
};

/** The peoples' champions: drawn a size up (dollFrames `full`). */
const CHAMPIONS = new Set<UnitKey>(['lionknight', 'oldtusk', 'warden', 'councillor', 'hild', 'captain', 'priestess']);

/** Siege engines drawn as objects with the doll kit (see siege.ts). */
export const SIEGE: Partial<Record<Faction, SiegeKind>> = { crown: 'mangonel', horn: 'skullflinger' };

/** Hand-drawn 24px paper-doll units (32px mounted), in the pack's style at a WC2-like scale. */
/**
 * The strike frame's swing smear: a 1px arc of dull steel on the weapon side with a fleck of team
 * colour, drawn only on empty pixels, so a melee reads as blows landing and not one still blob.
 */
function smear(p: Pix, view: 'down' | 'up' | 'side'): Pix {
  const q = p.clone();
  const cx = q.w / 2 + (view === 'side' ? 1 : 0),
    cy = q.h * 0.6,
    r = q.w * 0.36;
  // profile: in front of the face; head-on: round the weapon side (the viewer's left), clear of the legs;
  // from behind: over the head (a blow struck up-screen showed nothing at all)
  // (a short arc, about 70°: at 120° and more it closed round the weapon into a hoop, and a halberd's
  // chop read as a short mace inside a ring)
  const [a0, a1] = view === 'side' ? [-0.5, 0.7] : view === 'up' ? [-2.3, -1.1] : [2.5, 3.7];
  let k = 0;
  // two pixels thick (a 1px arc vanished in a crowd): a bone-white leading third fading back to steel
  for (const rr of [r, r - 1])
    for (let a = a0; a <= a1; a += 0.04) {
      const x = Math.round(cx + Math.cos(a) * rr),
        y = Math.round(cy + Math.sin(a) * rr);
      if (q.has(x, y)) continue;
      const t = (a - a0) / (a1 - a0);
      q.set(x, y, rr === r && k++ === 9 ? R.team[2] : t > 0.66 ? R.bone[2] : t > 0.33 ? R.steel[2] : R.steel[1]);
    }
  return q;
}

/** What an idle worker sits on, in its people's make: [body ramp, band or top ramp]. */
const SEATS: Partial<Record<Faction, [number[], number[]]>> = {
  horn: [R.hide, R.bone], // a hide drum, bone-rimmed
};
const BARREL: [number[], number[]] = [R.wood, R.iron];

/**
 * A worker sat down on a barrel or stump (parody: idle for a minute, he takes a seat): the figure
 * lowered three rows onto the seat, the shins hanging over its front. With no seat, a man dropped to
 * his knees (the first death frame). Drawn on the full doll before the shrink.
 */
function seated(src: Pix, seat: [number[], number[]] | null): Pix {
  const out = new Pix(src.w, src.h);
  const W = src.w,
    cx = W / 2,
    foot = src.h - 2,
    cut = foot - 6;
  // the seat: an ink-bordered drum, its top lit, a band across it
  // (wider than the man and a step light, so it shows either side of him after the shrink)
  if (seat) {
    const [body, band] = seat;
    out.rect(cx - 8, foot - 6, 16, 7, INK_DOLL);
    out.rect(cx - 7, foot - 5, 14, 5, body[2]);
    out.rect(cx - 7, foot - 5, 14, 1, band[3]);
    out.rect(cx - 7, foot - 3, 14, 1, band[2]);
    out.rect(cx - 7, foot - 5, 1, 5, body[3]);
    out.rect(cx + 6, foot - 5, 1, 5, body[1]);
  }
  // the figure from the hips up, lowered onto it
  for (let y = 0; y <= cut; y++)
    for (let x = 0; x < W; x++) {
      const v = src.px[y * W + x];
      if (v && y + 3 < foot - 2) out.set(x, y + 3, v);
    }
  // shins hanging over the seat's front, boots at the foot (no ink border: it blacked out the barrel)
  // (breeches then boots, three rows: two rows of boot on the barrel's front left him legless, waist-deep)
  for (const lx of [cx - 3, cx + 1]) {
    out.rect(lx, foot - 3, 2, 2, R.cloth[1]);
    out.rect(lx, foot - 1, 2, 1, R.leather[2]);
    out.rect(lx, foot, 2, 1, R.leather[0]);
  }
  return out;
}
const INK_DOLL = 0x171717;

/**
 * A rider's beast brought down: the beast squashed onto its side with its legs folded under, the rider
 * thrown clear and lying in front of it (the standing sprite tipped over left the horse's legs out
 * sideways and the rider still in the saddle). The rider is the pixels above the seat near the middle;
 * the beast's head and neck, further forward, stay with the beast. Drawn in profile for every facing.
 */
function mountFallen(src: Pix, seat: number, pool: boolean, riderDx = 0, lying?: { beast: Pix; riderAt: number; riderUp: number; under: boolean }): Pix {
  const W = src.w,
    H = src.h,
    foot = H - 2,
    cx = W / 2 + riderDx,
    waist = H - 1 - seat;
  const beast = new Pix(W, H),
    rider = new Pix(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = src.px[y * W + x];
      if (v) (y < waist && Math.abs(x - cx) <= 6 ? rider : beast).px[y * W + x] = v;
    }
  const out = lying ? lying.beast.clone() : new Pix(W, H);
  // on its side: the body and head squashed onto the ground, the legs (the rows under the belly) laid out
  // sideways from it, stiff (squashed whole, four planted legs stayed under it and it seemed to stand)
  // the belly is the lowest row at least half as wide as the body's widest (a fixed seven rows took a boar's
  // short legs and half its body with them, and it lay as a legless plank)
  const widths = Array.from({ length: H }, (_, y) => {
    let n = 0;
    for (let x = 0; x < W; x++) if (beast.px[y * W + x]) n++;
    return n;
  });
  const widest = Math.max(...widths);
  let belly = foot;
  while (belly > 0 && widths[belly] < widest * 0.5) belly--;
  for (let y = H - 1; y >= 0 && !lying; y--)
    for (let x = 0; x < W; x++) {
      const v = beast.px[y * W + x];
      if (!v) continue;
      if (y > belly) out.set(Math.min(W - 2, x + Math.round((y - belly) * 1.4)), foot - 1 - Math.round((y - belly) * 0.3), v);
      else out.set(x, foot - 2 - Math.round((belly - y) * 0.55), v);
    }
  const r = fallen(rider, foot, pool);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = r.px[y * W + x];
      const at = x + (lying ? lying.riderAt : -7),
        ay = y - (lying?.riderUp ?? 0);
      if (v && at >= 0 && at < W && ay >= 0 && !(lying?.under && out.has(at, ay))) out.set(at, ay, v);
    }
  return out;
}

function dollFrames(spec: FigureSpec, team: number, swing = false, seat: [number[], number[]] = BARREL, full = false, scale = 4 / 3): MWFrames {
  const sets: FrameSet[] = FRAMES.map((s) => (s.action === 'idle' && spec.rest ? { ...s, n: spec.rest.n } : s));
  // (no carrying rows: workers staff works and carry nothing home, so those frames were dead art in every worker sheet)
  if (spec.carry) sets.push({ action: 'sit', n: 1 });
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view = D === 'left' || D === 'right' ? 'side' : D;
    const flip = D === 'left';
    // riders' diagonals also turn the whole frame a quarter toward or away from the camera, like the
    // flyers (a horse or boar is all profile, and SE, E and NE were one outline)
    const tilt = spec.mount ? (dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0) : 0;
    const fx = (p: Pix) => {
      const q = tilt ? turned(p, tilt) : p;
      return teamed(flip ? flipX(q) : q, team);
    };
    // diagonals: the profile with the head turned toward the viewer (next to front) or away (next to back)
    const turn = dir === 1 || dir === 7 ? ('down' as const) : dir === 3 || dir === 5 ? ('up' as const) : undefined;
    const o = { turn };
    const row: Pix[] = [];
    for (const s of sets)
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'idle') row.push(fx(spec.rest ? spec.rest.draw(view, i, turn) : figure(spec, view, 'walk', 0, undefined, o)));
        // (seated head-on whichever way he last faced: a man on a barrel has no heading to keep)
        else if (s.action === 'sit') row.push(teamed(seated(figure(spec, 'down', 'walk', 0), seat), team));
        else if (s.action === 'walk') row.push(fx(spec.walk ? spec.walk(view, i, turn) : figure(spec, view, 'walk', i, undefined, o)));
        else if (s.action === 'attack') {
          // strike, then a recovery back through the windup (the strike held two frames: three poses and a hold)
          const p = spec.strike ? spec.strike(view, i, turn) : figure(spec, view, 'attack', [0, 1, 2, 1][i], undefined, o);
          row.push(fx(swing && i === 2 ? smear(p, view) : p));
        }
        else if (spec.fall) row.push(fx(spec.fall(view, i, turn)));
        else {
          const body = fx(figure(spec, view, 'walk', 0, undefined, o));
          // struck: he drops to his knees (the seated pose, no seat), a mount buckles, then they fall
          const knees = spec.mount ? tint(buckle(body, 0.78), 0.92, 14) : tint(fx(seated(figure(spec.kneel ?? spec, view, 'walk', 0, undefined, o), null)), 0.92, 14);
          if (spec.mount) {
            // (between, the mount pitches onto its forelegs and the rider is thrown over its neck, drawn from the parts,
            // dollUnits mountFall: the buckled frame turned whole was a stiff plank nose-down)
            // the dead lie in their facing: in profile from E and W, on the diagonals that profile turned like the living,
            // the head nearest from S and the rump from N (dollUnits fallenBeast; one side-on heap served every facing)
            // (the corpse laid out from the plain profile and turned after: sheared and then squashed, the head came away)
            // (the rider thrown clear of it: before it from S, beyond it from N, half hidden)
            const lying = D === 'down' || D === 'up' ? { beast: fallenBeast(spec, D === 'down'), riderAt: D === 'down' ? 2 : 0, riderUp: D === 'down' ? 0 : 8, under: D === 'up' } : undefined;
            const dead = () => fx(mountFallen(figure(spec, 'side', 'walk', 0), spec.mount!.seat, true, spec.mount!.riderDx, lying));
            row.push(i === 0 ? knees : i === 1 ? tint(fx(mountFall(spec, view)), 0.93, 8) : tint(dead(), 0.88));
          } else if (spec.heap) row.push(i === 0 ? knees : i === 1 ? tint(topple(knees, body.h - 2, flip ? -45 : 45), 0.95) : tint(fx(heapFrame(spec, true)), 0.88));
          else {
            // (a figure facing left falls to the left: every corpse lay head-east with its pool on the right)
            const lie = (p: Pix) => (flip ? flipX(p) : p);
            // (between, he goes over from his knees, drawn from his parts, dollUnits figureFall: the kneeling pose turned
            // whole about the feet, mw.ts topple, was a plank leaning over)
            row.push(i === 0 ? knees : i === 1 ? tint(fx(figureFall(spec, view, o)), 0.95) : lie(tint(fallen(body, undefined, true), 0.88)));
          }
        }
      }
    frames.push(row);
  }
  const sz = spec.mount ? spec.mount.cell ?? MOUNT_CELL : spec.cell ?? DOLL_CELL;
  const out = { frames, w: sz, h: sz, ax: sz / 2, ay: sz - 2, sets };
  // every figure stands at the full doll's size (about three heads tall; shrunk to three quarters, units were
  // too small beside the buildings); a champion is a size step over the line (at line size the Lion Knight
  // was a knight on a grey horse and the Old Tusk a Marauder)
  // (Dame Isolde's charger is drawn on a canvas of its own, so her `scale` is only what takes her to her size)
  return outlined(full ? grow(out, scale) : out, team);
}

/** Troll and warg frames in the shared layout (idle, walk ×4, attack ×4, die ×3; 8 facings). */
function monsterFrames(kind: 'troll' | 'warg' | 'mammoth' | 'colossus' | 'rowan' | 'bear' | 'boar', team: number, recast: (p: Pix) => Pix = (p) => p): MWFrames {
  const sz = kind === 'troll' ? TROLL_CELL : kind === 'bear' ? BEAR_CELL : kind === 'mammoth' ? MAMMOTH_CELL : kind === 'colossus' ? COLOSSUS_CELL : kind === 'rowan' ? ROWAN_CELL : WARG_CELL;
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const flip = D === 'left';
    // (the diagonals turned a quarter toward or away from the camera: they fight, and one profile served three facings)
    let tilt = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    // a tower seen three-quarter on shows its broad face: the Colossus's diagonals are its front or back (its
    // turned profile was half as wide and lost the bell-tower)
    const tower = kind === 'colossus' && tilt !== 0;
    const view = tower ? (tilt > 0 ? 'down' : 'up') : D === 'left' || D === 'right' ? 'side' : D;
    if (tower) tilt = 0;
    const fx = (p: Pix) => {
      const q = tilt ? turned(p, tilt) : p;
      return neutralRags(teamed(flip ? flipX(q) : q, team), team);
    };
    const walk = [0, 1, 2, 3].map((i) => fx(recast(monsterFrame(kind, view, 'walk', i))));
    const atk = [0, 1, 2, 2].map((i) => fx(recast(monsterFrame(kind, view, 'attack', i))));
    const body = walk[0];
    // a long beast is laid flat on its side, an upright one turned over (turned on end, a warg's corpse stood
    // nose-down like a dark post); the Colossus topples like a felled tower, and stone doesn't bleed
    const lie = (pool: boolean) => (kind === 'troll' || kind === 'colossus' ? fallen(body, undefined, pool && kind === 'troll') : downed(body, pool));
    // Old Rowan sinks into a mound of soil and roots (no body, no blood)
    if (kind === 'rowan') frames.push([body, ...walk, ...atk, tint(buckle(body), 0.92, 14), fx(rowanMound(false)), tint(fx(rowanMound(true)), 0.9)]);
    else frames.push([body, ...walk, ...atk, tint(buckle(body), 0.92, 14), tint(lie(false), 0.95), tint(lie(true), 0.88)]);
  }
  return { frames, w: sz, h: sz, ax: sz / 2, ay: sz - 2, sets: [...FRAMES] };
}

/** Stoneroot and Woken Oak frames in the shared layout. */
function woodFrames(kind: 'mossback' | 'oak', team: number): MWFrames {
  const sz = kind === 'mossback' ? STUMP_CELL : OAK_CELL;
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    const view = D === 'left' || D === 'right' ? 'side' : D;
    const flip = D === 'left';
    // (the diagonals turned a quarter toward or away from the camera, like the flyers and engines)
    const tilt = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const fx = (p: Pix) => {
      const q = tilt ? turned(p, tilt) : p;
      return neutralRags(teamed(flip ? flipX(q) : q, team), team);
    };
    const walk = [0, 1, 2, 3].map((i) => fx(woodFrame(kind, view, 'walk', i, tilt < 0)));
    const atk = [0, 1, 2, 2].map((i) => fx(woodFrame(kind, view, 'attack', i, tilt < 0)));
    const body = walk[0];
    // (no blood pool: wood doesn't bleed)
    frames.push([body, ...walk, ...atk, tint(buckle(body), 0.92, 14), tint(fallen(body), 0.95), tint(fallen(body), 0.85)]);
  }
  return { frames, w: sz, h: sz, ax: sz / 2, ay: sz - 2, sets: [...FRAMES] };
}

/** Unclaimed monsters wear undyed rags: the team placeholder (pack red) becomes dull brown cloth. */
function neutralRags(p: Pix, team: number): Pix {
  if (team !== NEUTRAL) return p;
  const q = p.clone();
  for (let i = 0; i < q.px.length; i++) {
    const v = q.px[i];
    if (!v) continue;
    const c = v & 0xffffff;
    if (!isTeam(c, 1)) continue;
    const lum = (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255;
    const RAG = [0x3a3028, 0x54463a, 0x6e5e4c, 0x887660];
    q.px[i] = 0x1000000 | RAG[Math.min(3, Math.floor(lum * 5))];
  }
  return q;
}

/** Big units at three-quarter size, so they stay in proportion with 12px infantry. */
/**
 * Close the gaps between a flyer's thin spars and feathers: an empty pixel walled in on four or more of its
 * eight sides takes its commonest neighbour's colour, three times over (at five, twice, wings stayed hollow). Drawn as 1px lines, each in its own
 * outline, wings and tails read as scribble at full size (the old three-quarter shrink had merged them).
 */
function massed(m: MWFrames): MWFrames {
  const close = (p: Pix) => {
    const q = p.clone();
    for (let y = 1; y < p.h - 1; y++)
      for (let x = 1; x < p.w - 1; x++) {
        if (p.px[y * p.w + x]) continue;
        const seen = new Map<number, number>();
        let n = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const v = p.px[(y + dy) * p.w + x + dx];
            if (!v || (!dx && !dy)) continue;
            n++;
            if ((v & 0xffffff) !== 0x171717) seen.set(v, (seen.get(v) ?? 0) + 1);
          }
        if (n < 4 || !seen.size) continue;
        let best = 0,
          bn = 0;
        for (const [v, c] of seen) if (c > bn) (best = v), (bn = c);
        q.px[y * p.w + x] = best;
      }
    return q;
  };
  return { ...m, frames: m.frames.map((r) => r.map((p) => close(close(close(p))))) };
}

/**
 * Lit from the open sky: the top edge of a flyer (the first colour under its outline) lifted toward pale, so
 * a dark drake keeps an edge over the dark pines (without it the drakes were brown smears over the woods).
 * The fallen lie on the ground and keep their colour.
 */
function skylit(m: MWFrames, k = 0.55, keep = MARK): MWFrames {
  let at = 0,
    die = 1e9;
  for (const st of m.sets) {
    if (st.action === 'die') die = at;
    at += st.n;
  }
  const ink = (v: number) => (v & 0xffffff) === 0x171717;
  const lit = (p: Pix) => {
    const q = p.clone();
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        const v = p.px[y * p.w + x];
        if (!v || ink(v) || (v & 0xfffff0) === 0xff00f0 || keep.has(v & 0xffffff)) continue;
        const up = y > 0 ? p.px[(y - 1) * p.w + x] : 0;
        const up2 = y > 1 ? p.px[(y - 2) * p.w + x] : 0;
        if (up && !(ink(up) && !up2)) continue;
        const mix = (c: number, l: number) => Math.round(c + (l - c) * k);
        q.px[y * p.w + x] = 0x1000000 | (mix((v >> 16) & 255, 0xd8) << 16) | (mix((v >> 8) & 255, 0xd0) << 8) | mix(v & 255, 0xbc);
      }
    return q;
  };
  return { ...m, frames: m.frames.map((r) => r.map((p, i) => (i >= die ? p : lit(p)))) };
}

/**
 * The scouts' size step: twice over, by EPX (Scale2x: a corner takes its two neighbours' colour where they
 * agree), so diagonals step a pixel at a time and not in 2px stairs; then the doubled outer ink thinned back to
 * the one pixel every other unit wears. (Stretched by 1.8 by nearest neighbour, every few rows doubled and a
 * blind review counted the stutter as pixel errors.)
 */
function epx2(m: MWFrames): MWFrames {
  const INKC = 0x171717;
  const up = (p: Pix) => {
    const q = new Pix(p.w * 2, p.h * 2);
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= p.w || y >= p.h ? 0 : p.px[y * p.w + x]);
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) {
        const P = at(x, y),
          A = at(x, y - 1),
          B = at(x + 1, y),
          C = at(x - 1, y),
          D = at(x, y + 1);
        const o = (y * 2) * q.w + x * 2;
        q.px[o] = C === A && C !== D && A !== B ? A : P;
        q.px[o + 1] = A === B && A !== C && B !== D ? B : P;
        q.px[o + q.w] = D === C && D !== B && C !== A ? C : P;
        q.px[o + q.w + 1] = B === D && B !== A && D !== C ? D : P;
      }
    // the outer ink pixel goes wherever the one inside it is ink with the shape behind (a lone line, the kite's
    // sounding line, keeps both: thinned, it vanished)
    const ink = (x: number, y: number) => x >= 0 && y >= 0 && x < q.w && y < q.h && (q.px[y * q.w + x] & 0xffffff) === INKC && q.px[y * q.w + x] !== 0;
    const empty = (x: number, y: number) => x < 0 || y < 0 || x >= q.w || y >= q.h || !q.px[y * q.w + x];
    const drop: number[] = [];
    for (let y = 0; y < q.h; y++)
      for (let x = 0; x < q.w; x++) {
        if (!ink(x, y)) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          if (empty(x + dx, y + dy) && ink(x - dx, y - dy) && !empty(x - 2 * dx, y - 2 * dy)) {
            drop.push(y * q.w + x);
            break;
          }
      }
    for (const i of drop) q.px[i] = 0;
    return q;
  };
  const frames = m.frames.map((r) => r.map(up));
  return { ...m, frames, w: m.w * 2, h: m.h * 2, ax: m.ax * 2, ay: m.ay * 2 };
}

/** A champion's size step: every frame grown by four thirds (each third row and column doubled). */
function grow(m: MWFrames, k = 4 / 3): MWFrames {
  const up = (p: Pix) => {
    const q = new Pix(Math.ceil(p.w * k - 1e-9), Math.ceil(p.h * k - 1e-9));
    for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) q.px[y * q.w + x] = p.px[Math.floor(y / k + 1e-9) * p.w + Math.floor(x / k + 1e-9)];
    return q;
  };
  const frames = m.frames.map((r) => r.map(up));
  return { ...m, frames, w: frames[0][0].w, h: frames[0][0].h, ax: Math.round(m.ax * k), ay: Math.round(m.ay * k) };
}
// every ground unit's top edge a touch lit (a fifth of the flyers' sky light), so a dark figure keeps an edge
// on dark ground and in the woods; flyers bring their own, stronger
const outlined = (m0: MWFrames, team: number, lit = true, keep = MARK): MWFrames => {
  const m = lit ? skylit(m0, 0.22, keep) : m0;
  // the falling and the fallen keep only a dark team trace: a bright outline made corpses read as living men
  let at = 0,
    die = -1;
  for (const st of m.sets) {
    if (st.action === 'die') die = at;
    at += st.n;
  }
  return { ...m, frames: m.frames.map((r) => r.map((p, i) => teamOutline(p, team, die >= 0 && i >= die, keep))) };
};

export function mwUnitFrames(f: Faction, k: UnitKey, team: number, variant = ''): MWFrames | null {
  // the sheep loses a back row, not a leg row
  if (k === 'critter') return sheepFrames(variant.startsWith('herd'));
  // the Empire of Ages (empireUnits.ts): its lines in each Age's kit, the Monk with or without a relic, the Trebuchet
  if (f === 'crown') {
    const look = Number(variant) || 0;
    const doll = empireDoll(k, look);
    if (doll) {
      const fr = dollFrames(doll, team, k === 'melee' || k === 'cavalry' || k === 'lionknight', BARREL, k === 'lionknight', k === 'lionknight' ? ISOLDE_SCALE : 4 / 3);
      return k === 'caster' && look & 1 ? relicLight(fr) : fr;
    }
    const engine = empireEngine(k, team, look);
    if (engine) return outlined(engine, team);
  }
  if (k === 'longbow') return mwUnitFrames(f, 'ranged', team);
  if (k === 'wagon') return outlined(wagonFrames(team), team);
  // the Night Elms' production art (elms/units.ts)
  const elms = f === 'wild' ? elmsUnitFrames(k, team, variant) : null;
  if (elms) return outlined(elms, team, true, k === 'caster' ? UNLIFTED : MARK);
  // the Gnash's production art (gnash/units.ts)
  // (only the Gnash have a Hogvester: whoever's table asks, it is theirs)
  const gn = f === 'horn' || k === 'hogvester' ? gnashUnitFrames(k, team, variant) : null;
  if (gn) return gn.flyer ? outlined(gn.m, team, false) : outlined(gn.m, team);
  if (k === 'camp' && f === 'rime') return outlined(colonyFrames(team), team);
  if (k === 'camp') return outlined(campWagonFrames(wagonFrames(team), team, variant as CampLoad), team);
  // the Company's walking wall (shearman.ts)
  if (k === 'shearman') return outlined(shearmanFrames(team), team);
  if (k === 'pedlar') return pedlarFrames();
  // the Company of Zeroes (companiesUnits.ts): each man of a squad his own look, pinned men prone, the crewed guns
  if (f === 'coin') {
    const gun = (k === 'ribald' || k === 'siege') && (!variant || variant.startsWith('gun'));
    if (gun) return litHats(outlined(k === 'ribald' ? ribaldFrames(team) : powderGunFrames(team, variant === 'gun1'), team));
    const man = coinDoll(k, variant);
    if (man && variant.endsWith('p')) return litHats(outlined(proneFrames(man, team), team));
    // (the Lairbreaker, an elite monster-hunter, a half step over the line: at line size he stood on the petardiers'
    // and the Tallyman's outlines)
    const up = man && dollFrames(man, team, k === 'captain' || k === 'lairbreaker', SEATS.coin, k === 'captain' || k === 'lairbreaker', k === 'lairbreaker' ? 7 / 6 : 4 / 3);
    if (up) return litHats(variant.endsWith('k') ? risingFrames(up) : variant.endsWith('c') ? coverFrames(up) : up);
  }
  // the Supreme Council's wrought (councilUnits.ts); the Colossus and the Fat Golem are theirs whoever holds them
  const cu = f === 'well' || k === 'colossus' || k === 'golem' ? councilFrames(k) : null;
  if (cu) return k === 'air' || k === 'scout' ? outlined(skylit(cu), team, false) : outlined(cu, team);
  // lair monsters (monsters.ts): the troll is drawn at full size, the warg large and shrunk like a mount
  if (k === 'troll' || k === 'warg' || k === 'boar') {
    const m = monsterFrames(k, team);
    return outlined(m, team);
  }
  // the Thornwild's Stoneroot (siege) is a walking stump that hurls a boulder, and a woken tree is a
  // walking oak with a leafy crown (monsters.ts); a troll's frame in bark read as a troll
  // (the Stoneroot grown a step: at a soldier's size it read as a heavy brute, not an engine)
  if (k === 'siege' && f === 'wild') return outlined(grow(woodFrames('mossback', team)), team);
  if (k === 'treant') return outlined(woodFrames('oak', team), team);
  // the Great Tusker: a war mammoth under a fortified howdah (monsters.ts)
  if (k === 'tusker') return outlined(monsterFrames('mammoth', team), team);
  // the Colossus of Saint Oswy: a walking bell-tower (monsters.ts)
  if (k === 'colossus') return outlined(monsterFrames('colossus', team), team);
  // a Night Elm ancient uprooted to walk: a rowan stump with its glade on its shoulders (monsters.ts)
  if (k === 'ancient') return outlined(monsterFrames('rowan', team), team);
  // the Druid of the Clause in bear shape (monsters.ts), a size step up like the Stoneroot: drawn on the warg's
  // frame it stood no bigger than the druid it came from, a brown blob beside the Hauntress's elk
  if (k === 'bear') return outlined(grow(monsterFrames('bear', team)), team);
  // the Rimeswarm's beasts (rimeUnits.ts): everything but the Defroster; the flyers lit from the open sky
  const rb = f === 'rime' ? rimeBeast(k, team) : null;
  if (rb) return k === 'air' || k === 'scout' ? outlined(skylit(rb), team, false) : outlined(rb, team);
  const engine = k === 'siege' ? SIEGE[f] : undefined;
  if (engine) return outlined(siegeFrames(engine, team), team);
  // flyers are drawn procedurally, wings spread and beating (flyers.ts)
  // (flyers a step larger than the ground's 1:1: at it, a drake's neck and head were two or three pixels and
  // every flyer read as a moth or a blob in blind tests; the user chose this, option B, over today's size)
  if (k === 'air') return outlined(skylit(massed(flyerFrames(f, team, 1.4))), team, false);
  // the Night Elms' Whisp is a mote of light, not a figure (whisp.ts)
  if (k === 'worker' && f === 'wild') return whispFrames(team, variant === HAUL);
  const doll = DOLLS[f]?.[k];
  // (the robed champions a further step: on foot in a robe at the champions' 4/3, the Green Warden was the
  // Druid and Ashlar the Undrunk a few pixels taller; the Priestess shoots, so no swing arc)
  // (the Defroster digs in like the rest of the swarm: rimeUnits.ts withBurrow)
  if (doll && f === 'rime') return withBurrow(dollFrames(doll, team, false, SEATS[f], false, 4 / 3));
  if (doll) return dollFrames(doll, team, k === 'melee' || k === 'cavalry' || (CHAMPIONS.has(k) && k !== 'priestess'), SEATS[f], CHAMPIONS.has(k), k === 'warden' || k === 'councillor' || k === 'oldtusk' ? 1.6 : 4 / 3);
  // the Spyglass Balloon, drawn at full size (companiesUnits.ts)
  if (k === 'scout' && f === 'coin') return outlined(balloonFrames(team), team);
  if (k === 'scout') {
    const grid = f === 'crown' ? ORNITHOPTER : f === 'wild' ? OWL : f === 'coin' ? SPYGLASS : BALLOON;
    // (the balloon fills its cell top to bottom: a bob cut off its basket)
    // grown a step: at their drawn 16px, beside full-size units, the scouts were featureless dark blobs
    // (the owl, like the crow, faces the camera on the diagonals units stand on: its profile was any brown bird,
    // a hawk or a duck, and the face with its two eyes is the owl)
    // (scouts twice their drawn size: at 4/3 their marks were two or three pixels; the user chose larger
    // in an A/B, and twice keeps every pixel even)
    return epx2(handFrames(grid === ORNITHOPTER ? ORNITHOPTER_3 : grid === BALLOON ? BALLOON_3 : grid, team, grid !== BALLOON && grid !== SPYGLASS, f === 'crown' ? ORNITHOPTER_SIDE_3 : f === 'wild' ? OWL_SIDE : grid === BALLOON ? BALLOON_SIDE : undefined, f === 'crown' ? ORNITHOPTER_BACK : f === 'wild' ? OWL_BACK : undefined, grid === BALLOON || grid === SPYGLASS || grid === ORNITHOPTER, grid === OWL));
  }
  const d = mwDesc(f, k);
  if (!d) return null;
  const C = d.cell;
  const name = (s: string) => s.replace('$', team === 0 ? 'cyan' : 'red');
  const src = (s?: string) => {
    const p = sheet(name(s ?? d.sheet));
    return d.redOnly ? teamed(p, team) : p;
  };
  const base = src();
  const cut = (st: Strip, i: number, from = base): Pix => {
    const col = (st.col ?? 0) + (i % st.n);
    const p = crop(from, col * C, st.row * C, C, C);
    return st.flip ? flipX(p) : p;
  };
  const sets: FrameSet[] = [...FRAMES];
  const frames: Pix[][] = [];
  for (let dir = 0; dir < 8; dir++) {
    const D = DIR8[dir];
    // the pack draws four ways: its profile on the diagonals turned a quarter toward the camera or away, as the
    // riders' are (SE, E and NE were one drawing)
    const t = dir === 1 || dir === 7 ? 1 : dir === 3 || dir === 5 ? -1 : 0;
    const strip = (st: Strip, i: number, from = base): Pix => (t ? turned(cut(st, i, from), t) : cut(st, i, from));
    const row: Pix[] = [];
    for (const s of sets) {
      for (let i = 0; i < s.n; i++) {
        if (s.action === 'idle') row.push(strip(d.walk[D], 0));
        else if (s.action === 'walk') {
          const st = d.walk[D];
          row.push(strip(st, Math.floor((i * st.n) / s.n)));
        } else if (s.action === 'attack') {
          const st = d.attack?.[D] ?? d.walk[D];
          row.push(strip(st, Math.min(st.n - 1, Math.floor((i * st.n) / s.n))));
        } else {
          // death: a hit-flash, then the body keeled over, then a little darker (not a dark slab: the
          // tabard's scrap of team colour stays readable on the fallen)
          const body = strip(d.walk[D], 0);
          if (i === 0) row.push(tint(body, 0.92, 14));
          else {
            const foot = d.foot ?? C - 1;
            row.push(i === 1 ? tint(topple(buckle(body, 0.8), foot, D === 'left' ? -45 : 45), 0.95) : tint(fallen(body, foot, true), 0.88));
          }
        }
      }
    }
    frames.push(row);
  }
  const out = { frames, w: C, h: C, ax: C / 2, ay: d.foot ?? C - 1, sets };
  return outlined(out, team);
}

/**
 * The finished unit outline: each silhouette pixel a dark tone of the material it bounds (lighter on
 * the lit side), a rim of light inside it, a step of shadow and a specular catch. Neutral sprites pass
 * through untouched.
 */
function teamOutline(p: Pix, team: number, dead = false, keep = MARK): Pix {
  if (team === NEUTRAL) return p;
  const q = dropIslands(p.clone());
  const src = q.clone();
  const W = q.w;
  const isInk = (v: number) => (v & 0xffffff) === 0x171717;
  const dim = (v: number, k: number) => {
    const c = (sh: number) => Math.round(((v >> sh) & 255) * k);
    return 0x1000000 | (c(16) << 16) | (c(8) << 8) | c(0);
  };
  const rim = new Uint8Array(W * q.h),
    shadeEdge = new Uint8Array(W * q.h);
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < W; x++) {
      const v = src.px[y * W + x];
      if (!v || !isInk(v)) continue;
      // only true silhouette pixels: ones touching transparency
      const lit = !src.has(x - 1, y) || !src.has(x, y - 1);
      const edge = lit || !src.has(x + 1, y) || !src.has(x, y + 1);
      if (!edge) continue;
      if (dead) {
        // the fallen keep no outline at all: a team trace read as a living man lying down, and an ink
        // line round the body framed it as a black slab; without it the body sits in the ground
        q.px[y * W + x] = 0;
        continue;
      }
      if (lit) {
        // selective outline: a dark tone of the material it bounds, lighter on the lit side. No team
        // colour in the line: a team outline welded a clump into one outlined mass; the side reads from
        // its cloth and the ring at its feet
        const inner = src.px[y * W + x + 1] || src.px[(y + 1) * W + x];
        q.px[y * W + x] = inner && !isInk(inner) && (inner & 0xfffff0) !== 0xff00f0 ? dim(inner, 0.42) : 0x1000000 | 0x2a2018;
        rim[y * W + x] = 1;
      } else {
        const inner = src.px[y * W + x - 1] || src.px[(y - 1) * W + x];
        q.px[y * W + x] = inner && !isInk(inner) && (inner & 0xfffff0) !== 0xff00f0 ? dim(inner, 0.3) : 0x1000000 | 0x2a2018;
        shadeEdge[y * W + x] = 1;
      }
    }
  // the inner ink lines in the warm brown-black, never pure black (at night the grade crushed them to
  // 0 and a melee went black)
  for (let i = 0; i < q.px.length; i++) if (q.px[i] && isInk(q.px[i])) q.px[i] = 0x1000000 | 0x2a2018;
  // three tones inside the line: a rim of light along the lit edge, a step of shadow along the
  // shaded one (the living only; the fallen stay dull)
  // the sprite's top row, and the two specular candidates (index, value)
  const spec = [0, q.h];
  for (let i = 0; i < q.px.length && spec[1] === q.h; i++) if (src.px[i]) spec[1] = Math.floor(i / W);
  const specI = [-1, -1],
    specV = [0, 0];
  if (!dead)
    for (let y = 1; y < q.h - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x,
          v = src.px[i];
        // (never the team placeholder, swapped later at bake time, and never past bone: no pure white)
        if (!v || rim[i] || shadeEdge[i] || isInk(v) || (v & 0xfffff0) === 0xff00f0 || keep.has(v & 0xffffff)) continue;
        if (rim[i - 1] || rim[i - W]) {
          // (capped at 0xd0: higher, the grade took spear tips and helms to pure white and a crowd sparkled)
          const up = (c: number) => Math.min(Math.max(c, 0xd0), Math.round(c * 1.36 + 14));
          q.px[i] = 0x1000000 | (up((v >> 16) & 255) << 16) | (up((v >> 8) & 255) << 8) | up(v & 255);
          // metal on the lit edge (grey, already light) is a candidate for the specular catch
          const r = (v >> 16) & 255,
            g = (v >> 8) & 255,
            b = v & 255;
          const mx = Math.max(r, g, b),
            mn = Math.min(r, g, b);
          if (mx > 120 && mx - mn < 34 && y < spec[1] + 3) {
            if (mx > specV[0]) {
              specV[1] = specV[0];
              specI[1] = specI[0];
              specV[0] = mx;
              specI[0] = i;
            } else if (mx > specV[1]) {
              specV[1] = mx;
              specI[1] = i;
            }
          }
        } else if (shadeEdge[i + 1] || shadeEdge[i + W]) q.px[i] = dim(v, 0.7);
      }
  // a near-white catch of light on the brightest metal near the top (helmet crown, lit pauldron): the
  // highlight that makes a figure read as an object under a light, not a flat ramp
  if (!dead) for (const i of specI) if (i >= 0) q.px[i] = 0x1000000 | 0xc6c0b2;
  return q;
}

/**
 * Remove specks cut off from the figure (8-connected blobs under 10px beside a bigger body): the 3/4
 * shrink can drop a tool's handle and leave its head floating, which flickers as a stray dot in motion.
 */
function dropIslands(q: Pix): Pix {
  const W = q.w,
    H = q.h;
  const lab = new Int32Array(W * H).fill(-1);
  const sizes: number[] = [];
  const stack: number[] = [];
  for (let i = 0; i < W * H; i++) {
    if (!q.px[i] || lab[i] >= 0) continue;
    const id = sizes.length;
    let n = 0;
    lab[i] = id;
    stack.push(i);
    while (stack.length) {
      const j = stack.pop()!;
      n++;
      const x = j % W,
        y = (j / W) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx,
            ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const k = ny * W + nx;
          if (q.px[k] && lab[k] < 0) {
            lab[k] = id;
            stack.push(k);
          }
        }
    }
    sizes.push(n);
  }
  if (sizes.length < 2) return q;
  const big = Math.max(...sizes);
  for (let i = 0; i < W * H; i++) if (lab[i] >= 0 && sizes[lab[i]] < 10 && sizes[lab[i]] < big) q.px[i] = 0;
  return q;
}

function crop(src: Pix, x0: number, y0: number, w: number, h: number): Pix {
  const p = new Pix(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = x0 + x,
        sy = y0 + y;
      if (sx < src.w && sy < src.h) p.px[y * w + x] = src.px[sy * src.w + sx];
    }
  return p;
}
void cell;
