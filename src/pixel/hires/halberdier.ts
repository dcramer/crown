/**
 * Bake-off route B: the Lionguard Halberdier as hand-drawn pixel art at 16 px per world unit (twice the
 * live dolls' 8), on the same paper-doll kit (doll.ts: parts as letter grids, shaded by part, inked
 * between parts and round the silhouette). Every part is drawn at this density, not scaled up: a kettle
 * helm with a brim and a team plume, a face, pauldrons, a mail gorget and sleeves, the team tabard with a
 * gold cross and its folds, a belt and buckle, steel greaves, and a halberd with a two-pixel haft, its
 * spear point, a broad axe blade and a back spike (a one-pixel haft and a small blade read as a stick). Gallery only (?gallery=hd); nothing in the game reads it.
 */
import { part as P, type Part } from '../doll';

/** The parts, by view (F front, S side facing right, B back). */
export const HALB = {
  headF: P(7, 14, '......tt......', '.....tttt.....', '......tt......', '....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhhhhhhhh..', 'hhhhhhhhhhhhhh', '.IIIIIIIIIIII.', '..ssssssssss..', '..skksssskks..', '..sssssSssss..', '..ssssssssss..', '...ssSSSSss...', '....ssssss....'),
  headS: P(6, 14, '.....tt.......', '....tttt......', '.....tt.......', '...hhhhhh.....', '..hhhhhhhh....', '.hhhhhhhhhh...', '.hhhhhhhhhh...', 'hhhhhhhhhhhhh.', '.IIIIIIIIIIII.', '..iissssssss..', '..iisssskss...', '..iissssssSs..', '..iissssssss..', '...iissSSss...', '....iissss....'),
  headB: P(7, 14, '......tt......', '.....tttt.....', '......tt......', '....hhhhhh....', '...hhhhhhhh...', '..hhhhhhhhhh..', '..hhhhhhhhhh..', 'hhhhhhhhhhhhhh', '.IIIIIIIIIIII.', '..iiiiiiiiii..', '..iiiiiiiiii..', '..iiiiiiiiii..', '..iiiiiiiiii..', '...iiiiiiii...', '....iiiiii....'),
  torsoF: P(10, 0, '...hhhh......hhhh...', '.hhhhhmmmmmmmmhhhhh.', 'hhhhhhtttttttthhhhhh', 'tttttttttttttttttttt', '..mttttttggttttttm..', '..mtttttggggtttttm..', '..mttttttggttttttm..', '..mttttttttttttttm..', '..mtttTtttttTttttm..', '..bbbbbbbggbbbbbbb..', '...mttTttttttTttm...', '...mttTttttttTttm...'),
  torsoS: P(5, 0, '..hhhhh.....', '.hhhhhhhm...', 'hhhhhhhhtt..', 'ttttttttttt.', '.mmmmttttttt', '.mmmmtttttgt', '.mmmmttttttt', '.mmmmttttttt', '.mmmmttttTtt', '.bbbbbbbbbbb', '..mmmtttttt.', '..mmmttttTt.'),
  // three-quarter on: the tabard turned to the viewer, the far pauldron small (sliced from the front, the
  // tabard was cut away and a diagonal Halberdier carried no team colour)
  torsoQ: P(7, 0, '..hhh.....hhhh..', '.hhhmmmmmmhhhhh.', 'hhhtttttttthhhhh', 'tttttttttttttttt', '.mtttttggtttttm.', '.mttttggggttttm.', '.mtttttggtttttm.', '.mttttttttttttm.', '.mtttTttttTtttm.', '.bbbbbbggbbbbbb.', '..mttTttttTttm..', '..mttTttttTttm..'),
  torsoB: P(10, 0, '...hhhh......hhhh...', '.hhhhhmmmmmmmmhhhhh.', 'hhhhhhtttttttthhhhhh', 'tttttttttttttttttttt', '..mttttttttttttttm..', '..mttttttttttttttm..', '..mtttTtttttTttttm..', '..mttttttttttttttm..', '..mtttTtttttTttttm..', '..bbbbbbbbbbbbbbbb..', '...mttTttttttTttm...', '...mttTttttttTttm...'),
  skirtF: P(6, 0, 'ttttTttttTtt', 'ttttTttttTtt', 'tttTttttTttt', 'tttTtt.tTtt.', 't.tt.tt.tt.t'),
  skirtS: P(1, 0, 'ttt', 'tTt', 'tTt', 'tt.', 't..'),
  arm: P(2, 8, '.mm.', 'mmmm', 'mmmm', 'mmmm', 'mmmm', 'mmmm', 'mmmm', 'hhhh', 'hhhh', 'hhhh', '.hh.'),
  legsF: P(8, 0, '...llllllllll...', '...llllllllll...', '...llll..llll...', '...llll..llll...', '...hhhh..hhhh...', '...hhhh..hhhh...', '...hhhh..hhhh...', '...hhhh..hhhh...', '...bbbb..bbbb...', '..bbbbb..bbbbb..'),
  legsS: [
    P(7, 0, '.....llllll.....', '.....llllll.....', '.....lllll......', '.....lllll......', '......hhhh......', '......hhhh......', '......hhhh......', '......hhhh......', '......bbbbb.....', '......bbbbbbb...'),
    P(7, 0, '.....llllll.....', '....llllllll....', '....llll.llll...', '...llll...llll..', '...hhh.....hhh..', '..hhh.......hhh.', '..hhh.......hhh.', '.hhh.........hhh', '.bbb.........bbb', 'bbbb........bbbb'),
    P(7, 0, '.....llllll.....', '.....llllll.....', '.....lllll......', '.....lllll......', '......hhhh......', '......hhhh......', '......hhhh......', '......hhhh......', '......bbbbb.....', '......bbbbbbb...'),
    P(7, 0, '.....llllll.....', '.....lllllll....', '.....llll.lll...', '.....llll..hhh..', '......hhh..hhh..', '......hhh..bbb..', '......hhh.......', '......hhhh......', '......bbbbb.....', '......bbbbbbb...'),
  ],
  halbRest: P(4, 22, '....ww....', '....ww....', '...wwww...', '...wwww...', '....ww....', 'www.dd....', 'wwwwdd.ii.', 'wwwwddiii.', 'wwwwddii..', 'wwwwdd.ii.', 'wwwwdd....', 'www.dd....', 'ww..dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....', '....dd....'),
  halbUp: P(18, 22, '..ww....................', '.wwwww..................', 'wwwwwww.................', 'wwwwwdd.................', '.wwwdd..................', '..wddiidd...............', '...d.ii.dd..............', '........dd..............', '.........dd.............', '.........dd.............', '..........dd............', '..........dd............', '...........dd...........', '...........dd...........', '............dd..........', '............dd..........', '.............dd.........', '.............dd.........', '..............dd........', '..............dd........', '...............dd.......', '...............dd.......', '................dd......', '................dd......', '.................dd.....', '.................dd.....', '..................dd....', '........................'),
  halbDown: P(0, 2, '..............................', '..............................', 'ddd...........................', '..ddd.........................', '....ddd.......................', '......ddd.....................', '........ddd...................', '..........ddd........iii......', '............ddd.......dd......', '..............ddd..wwwddw.....', '................dddwwwwww.....', '..................dwwwwww.....', '....................wwwww.....', '.....................wwww.....', '......................www.....', '.......................ww.....', '..............................', '..............................', '..............................', '..............................', '..............................', '..............................'),
} satisfies Record<string, Part | Part[]>;
