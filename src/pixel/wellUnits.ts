/**
 * The Supreme Council's Ingeneer, on the paper-doll kit (doll.ts, dollUnits.ts): the one Council unit that is a figure,
 * not a wrought. The rest are drawn whole in councilUnits.ts.
 */
import { R, part, type Part } from './doll';
import { carry, figure, type FigureSpec } from './dollUnits';
import { STRIKE } from './mw';
import { Pix } from './Pix';

const P = part;

/** Ramps, dark → light. */
const STONE = [0x4c4940, 0x6e6a5c, 0x948e7c, 0xb8b09a];
/** The lens's rod in verdigris (councilKit's VERD, its darkest four): warm bronze in mass is the Gnash's. */
const VERD = [0x1e2c28, 0x2e443c, 0x445e54, 0x5e7a6c];
const AETH = [0x166a52, 0x2aa880, 0x5adcb0, 0xa8f4d8];
/**
 * His mason's cap in the side's colour: a verdigris cap left him a 2% bib with no patch to see at 1× (round 6,
 * tools/audit/teamcheck.mjs); the cap is the one mass every facing shows. His tunic was dyed too until round 9, and
 * a gang of Ingeneers was one block of the side's colour; it is grey cloth now. On the ramp's darker steps: lit, a
 * teal side sat beside his goggles' and lens's ley green at night.
 */
const CAP = [R.team[0], R.team[1], R.team[1], R.team[2]];
/** Lens glass: lit through, so the form shading never dulls it. */
const GLOW = [0x2aa880, 0x5adcb0, 0x5adcb0, 0x8ae8c4];

/** The lens's and goggles' rims in verdigris (councilKit's VERD, its lightest four). */
const LENS_RIM = [0x2e443c, 0x445e54, 0x5e7a6c, 0x7c9888];
/**
 * The Ingeneer's beam lens: a bronze rod crowned with a ring of ley glass, raised, levelled and thrust at the work
 * (the build beam leaves its glass: fx/Beams.ts).
 */
const beamLens: [Part, Part, Part] = [
  P(2, 10, '.bbb.', 'beeeb', 'beoeb', 'beeeb', '.bbb.', '..b..', '..d..', '..d..', '..d..', '..d..', '..d..', '..d..'),
  P(1, 4, '..bbb', '.beob', '.bbbb', '.d...', 'd....'),
  P(0, 1, '.....bbb', 'dddddbob', '.....bbb'),
];
/**
 * His tool block: a dressed stone on his back, a seam of ley across it (centred behind him: off to one side it read as
 * a box he carried). Wider than his shoulders and over his cap, so in flat black he is bent under a block (at his
 * back's size it was a hump, and he was any people's worker).
 */
// (a squared enamel plate in his cap's colour across its top: the stone alone left the side under a tenth of him)
const TOOL_BLOCK = ['qqqqqqqqqqqq', 'qhhhhhhhhhhq', 'qhhhhhhhhhhq', 'qqqqqqqqqqqq', 'qeeeeeeeeeeq', 'qqqqqqqqqqqq', 'qqqqqqqqqqqQ'];
const SIDE_BLOCK = TOOL_BLOCK.map((r) => r.slice(3));

/**
 * The Ingeneer: an apprentice in grey cloth and a leather apron, a mason's cap in the side's colour with ley goggles, a beam lens in hand and
 * a dressed stone tool block on his back (a pick alone left him the other peoples' worker).
 */
export const TENDER: FigureSpec = {
  squat: true,
  // (from behind, the lens alone rose two pixels over his tool block: his blow never showed)
  overhead: true,
  mats: { h: CAP, c: R.cloth, a: R.leather, t: R.cloth, l: R.leather, s: R.skin, w: R.steel, d: VERD, g: R.gold, q: STONE, b: LENS_RIM, e: AETH, o: GLOW },
  head: {
    // (a cap a row taller than a plain one, and in profile a flap down the back of the head: its top row takes the
    // light, and the two left under it were a stripe that never made a patch at 1×)
    down: P(4, 4, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', '.bobbob.', '.ssssss.', '..ssss..'),
    up: P(4, 4, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', '.bbbbbb.', '.ssssss.', '..ssss..'),
    side: P(2, 4, '..hhhh..', '.hhhhhh.', 'hhhhhhhh', 'hhhhhhhh', 'hhhhbbob', '..ssssss', '...ssss.'),
  },
  torso: {
    down: P(5, 0, '..cccccc..', '.cttttttc.', 'ccattttacc', 'ccaaaaaacc', 'ccaaaaaacc', 'ssaaaaaass'),
    up: P(5, 0, '..cccccc..', '.cttttttc.', 'cckttttkcc', 'ccatttacc.', 'cccccccccc', 'sscccccccs'),
    side: P(3, 0, '.cccc..', 'cctttc.', 'cctttaa', '.ctaaa.', '.caaaa.', '.ccccc.'),
  },
  arm: P(1, 4, 'cc', 'cc', 'cc', 'cc', 'ss'),
  weapon: beamLens,
  carry,
  // (his head sunk two rows and, in profile, thrust forward under the block's front edge: bent under it)
  pack: { down: P(6, 9, ...TOOL_BLOCK), side: P(8, 9, ...SIDE_BLOCK), up: P(6, 9, ...TOOL_BLOCK) },
  // the rigs' blow (mw.ts STRIKE: the windup held, the strike as it lands, the follow-through) in the doll's poses: the
  // lens levelled, thrust at the work, back at rest (as [0, 1, 2, 1], the levelled lens showed again after the thrust,
  // a second blow to the eye)
  // (he sinks a row under the block as he thrusts: under a stone that size, an arm's thrust alone barely moved him)
  strike: (view, i, turn) => {
    const pose = [1, 2, 0][STRIKE[i]],
      p = figure(TENDER, view, 'attack', pose, undefined, { turn });
    if (pose !== 2) return p;
    const q = new Pix(p.w, p.h);
    q.blit(p, 0, 1);
    return q;
  },
};
