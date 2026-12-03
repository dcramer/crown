/**
 * Procedural pixel art for the in-game HUD chrome: one frame language per faction (a 9-slice plate
 * for boards and a thin slot for buttons and cells), stat glyphs and the faction crest. Everything is
 * drawn at 1:1 and shown at 2× through CSS border-image / background with pixelated rendering.
 *
 * docs/ART-DIRECTION.md: the chrome is blackened iron, leather and tarnished brass, not bright gold.
 * The Lionguard bind theirs with brass fleurons, the Tuskborn with rusted bands and tusks, the
 * Thornwild with bark, moss and thorns.
 */
import { scale2x } from './fine';
import { Pix } from '../pixel/Pix';
import { TEAM_RAMPS } from '../pixel/palette';
import type { Faction } from '../core/defs';

interface Metal {
  ink: number;
  hi: number;
  mid: number;
  lo: number;
  deep: number;
  /** Trim: rivets, fleurons, pins. */
  trimHi: number;
  trim: number;
  trimLo: number;
  /** Ornament accent (bone, moss). */
  acc: number;
  accLo: number;
}

const METAL: Record<Faction, Metal> = {
  // dressed grey stone, old gold
  crown: { ink: 0x0c0a08, hi: 0x8a857a, mid: 0x5e5a52, lo: 0x403d37, deep: 0x26241f, trimHi: 0xe0c47a, trim: 0xa8843a, trimLo: 0x5a4218, acc: 0x7a6230, accLo: 0x3a2a14 },
  // rusted iron bands, old bone
  horn: { ink: 0x0c0806, hi: 0x6a5a50, mid: 0x443a34, lo: 0x2c2420, deep: 0x1a1410, trimHi: 0xb87a4a, trim: 0x84522e, trimLo: 0x4a2a16, acc: 0xd8ccac, accLo: 0x8a7c62 },
  // bark, moss, bone thorns
  wild: { ink: 0x0a0806, hi: 0x6a5440, mid: 0x463628, lo: 0x2e241a, deep: 0x1c1610, trimHi: 0x9aa860, trim: 0x667438, trimLo: 0x36401e, acc: 0xd4c8a4, accLo: 0x86785a },
  // the three peoples still to come borrow a kin's ornaments in their own metals until they get their own
  // verdigris bronze
  well: { ink: 0x0a0c0c, hi: 0x6a7a72, mid: 0x46524c, lo: 0x2c3632, deep: 0x1a2220, trimHi: 0x8ad0b8, trim: 0x4a9a88, trimLo: 0x24504a, acc: 0xd8d0b8, accLo: 0x8a8270 },
  // frosted iron
  rime: { ink: 0x0a0a0e, hi: 0x7a7a8a, mid: 0x50505e, lo: 0x34343e, deep: 0x1e1e26, trimHi: 0xe6f0f5, trim: 0x9a9ac0, trimLo: 0x4a4a6a, acc: 0xd8e4ea, accLo: 0x8a96a0 },
  // oiled leather and brass
  coin: { ink: 0x0c0806, hi: 0x7a6248, mid: 0x54402e, lo: 0x382a1e, deep: 0x221812, trimHi: 0xe8b860, trim: 0xb07a2e, trimLo: 0x5a3a14, acc: 0xc8a878, accLo: 0x7a6040 },
};

const cache = new Map<string, string>();
const memo = (k: string, f: () => string) => cache.get(k) ?? (cache.set(k, f()), cache.get(k)!);

/** Mirror a top-left corner drawing into all four corners. */
function corners(p: Pix, C: number, draw: (set: (x: number, y: number, c: number) => void) => void) {
  const S = p.w;
  for (const [fx, fy] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ])
    draw((x, y, c) => {
      if (x < 0 || y < 0 || x >= C || y >= C) return;
      p.set(fx ? S - 1 - x : x, fy ? S - 1 - y : y, c);
    });
}

/**
 * The plate: a 32×32 9-slice (slice 10) — a bevelled band in the outer six pixels, rivets on each
 * edge tile, an ornament in each corner. Inside the band it is transparent.
 */
export function plateFrame(f: Faction): string {
  return memo('plate' + f, () => {
    const m = METAL[f];
    const S = 32,
      C = 10;
    const p = new Pix(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const d = Math.min(x, y, S - 1 - x, S - 1 - y);
        if (d > 5) continue;
        // the lit sides are top and left
        const lit = Math.min(x, y) <= Math.min(S - 1 - x, S - 1 - y);
        const col = [m.ink, m.deep, lit ? m.hi : m.mid, m.mid, lit ? m.lo : m.deep, m.ink][d];
        p.set(x, y, col);
      }
    // the Lionguard's band is laid stone: mortar joints across it, two to an edge tile
    if (f === 'crown')
      for (let i = C; i < S - C; i += 6)
        for (let d = 1; d <= 4; d++) {
          p.set(i, d, m.deep);
          p.set(i, S - 1 - d, m.deep);
          p.set(d, i, m.deep);
          p.set(S - 1 - d, i, m.deep);
        }
    // grain / wear on the band
    for (let i = 0; i < S; i++) {
      const h = (Math.sin(i * 91.3) * 43758.5) % 1;
      if (Math.abs(h) < 0.25) {
        p.set(i, 3, m.lo);
        p.set(3, i, m.lo);
      }
    }
    // a rivet (or knot, or nail) on each edge tile: the edges repeat, so they march along the frame
    const mid = S >> 1;
    for (const [x, y] of [
      [mid - 1, 2],
      [mid - 1, S - 4],
      [2, mid - 1],
      [S - 4, mid - 1],
    ]) {
      p.set(x, y, m.trimHi);
      p.set(x + 1, y, m.trim);
      p.set(x, y + 1, m.trim);
      p.set(x + 1, y + 1, m.trimLo);
    }
    if (f === 'wild')
      // thorns pricking inward from the band
      for (const [x, y, dx, dy] of [
        [mid + 2, 6, 0, 1],
        [mid + 2, S - 7, 0, -1],
        [6, mid + 2, 1, 0],
        [S - 7, mid + 2, -1, 0],
      ]) {
        p.set(x, y, m.acc);
        p.set(x + dx, y + dy, m.accLo);
      }
    corners(p, C, (set) => {
      if (f === 'crown') {
        // a brass fleuron: a lozenge boss with three petals, ink-outlined
        const boss = [
          '..oooo....',
          '.oHHTTo...',
          'oHHTTTTo..',
          'oHTTTLTo..',
          'oTTTLLTo..',
          'oTTLLLo.o.',
          '.oTTLo.oTo',
          '..ooo.oTLo',
          '......oLo.',
          '.......o..',
        ];
        boss.forEach((row, y) =>
          [...row].forEach((ch, x) => {
            const c = { o: m.ink, H: m.trimHi, T: m.trim, L: m.trimLo }[ch];
            if (c !== undefined) set(x, y, c);
          }),
        );
        set(3, 3, m.ink); // the boss's dark centre stone
        set(4, 3, 0x2a3a5a);
      } else if (f === 'horn') {
        // an iron corner plate bolted on, and a tusk curling out along the band
        const tusk = [
          'oooooooo..',
          'oMMMMMMo..',
          'oMBbMMMo..',
          'oMbbMMMo..',
          'oMMMMMMooo',
          'oMMMMMoAAo',
          'oMMMMoAAao',
          'ooooAAAao.',
          '..oAAaao..',
          '..ooo.o...',
        ];
        tusk.forEach((row, y) =>
          [...row].forEach((ch, x) => {
            const c = { o: m.ink, M: m.mid, B: m.trimHi, b: m.trimLo, A: m.acc, a: m.accLo }[ch];
            if (c !== undefined) set(x, y, c);
          }),
        );
      } else {
        // a gnarled knot with two bone thorns
        const knot = [
          '.ooooo....',
          'oKkkkKo...',
          'oKMMMkoAo.',
          'okMDMko.Ao',
          'okMMMko...',
          'oKkkkKo...',
          '.ooooo....',
          '..oA......',
          '.oA.......',
          '..........',
        ];
        knot.forEach((row, y) =>
          [...row].forEach((ch, x) => {
            const c = { o: m.ink, K: m.hi, k: m.mid, M: m.trim, D: m.trimLo, A: m.acc }[ch];
            if (c !== undefined) set(x, y, c);
          }),
        );
      }
    });
    return scale2x(p.toCanvas()).toDataURL();
  });
}

/** The slot: an 8×8 9-slice (slice 3) — ink, a bevelled metal line, ink; a trim pin in each corner. */
export function slotFrame(f: Faction, hot = false): string {
  return memo('slot' + f + hot, () => {
    const m = METAL[f];
    const S = 8;
    const p = new Pix(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const d = Math.min(x, y, S - 1 - x, S - 1 - y);
        if (d > 2) continue;
        const lit = Math.min(x, y) <= Math.min(S - 1 - x, S - 1 - y);
        p.set(x, y, d === 1 ? (hot ? (lit ? m.trimHi : m.trim) : lit ? m.hi : m.lo) : m.ink);
      }
    corners(p, 3, (set) => {
      set(1, 1, hot ? 0xf0dca0 : m.trimHi);
      set(2, 1, m.trim);
      set(1, 2, m.trim);
    });
    return scale2x(p.toCanvas()).toDataURL();
  });
}

// ---------------------------------------------------------------------------
// Stat glyphs: bold 9×9 fills with an ink rim (11×11), shown at 2×

const GLYPHS: Record<string, string[]> = {
  damage: ['.......WW', '......WSs', '.....WSs.', '....WSs..', '.G.WSs...', '.GGSs....', '..GG.....', '.LLGG....', 'LL...G...'],
  armour: ['SSSSWLLLL', 'SWWSWLLLL', 'SWSSWLLLL', 'SSSSWLLLL', 'SSSSWLLLL', '.SSSWLLL.', '.SSSWLLL.', '..SSWLL..', '...SWL...'],
  range: ['.LL......', 'L..W.....', 'L...W....', 'L....W..A', 'LTTTTTTAA', 'L....W..A', 'L...W....', 'L..W.....', '.LL......'],
  sight: ['.........', '..WWWWW..', '.WW...WW.', 'WW.BBB.WW', 'W.BBkBB.W', 'WW.BBB.WW', '.WW...WW.', '..WWWWW..', '.........'],
  speed: ['..LLL....', '..LHL....', '..LHL....', '..LLL....', '..LLLLL..', '..LLLLLL.', 'LLLLLLLLL', 'DDDDDDDDD', '.........'],
  size: ['....R....', '...RRR...', '..RRRRR..', '.RRRRRRR.', 'RRRRRRRRR', '.WWWWWWW.', '.WkWWWkW.', '.WkWDWkW.', '.WWWDWWW.'],
  supply: ['...GGG...', '..GHHGG..', '.GHGGGGG.', 'GGGGGGGGG', 'GGGGGGGGG', 'LLLLLLLLL', '.LLLLLLL.', '..LLLLL..', '.........'],
};
const GLYPH_COL: Record<string, number> = {
  S: 0xb8b4aa,
  s: 0x6e6c68,
  W: 0xe0d8c4,
  L: 0x9a6a3a,
  H: 0xc89a60,
  D: 0x5a3c22,
  G: 0xc8a050,
  T: 0xb89a70,
  A: 0xd0d0c8,
  B: 0x4a78b0,
  k: 0x0c0a08,
  R: 0x6a6a74,
};

/** A stat glyph (damage, armour, range, sight, speed, size, supply) as a data URL, 11×11. */
export function statGlyph(name: string): string {
  return memo('glyph' + name, () => {
    const rows = GLYPHS[name] ?? GLYPHS.size;
    const p = new Pix(11, 11);
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        const c = GLYPH_COL[ch];
        if (c !== undefined) p.set(x + 1, y + 1, c);
      }),
    );
    p.outline(0x0c0a08);
    return scale2x(p.toCanvas()).toDataURL();
  });
}

// ---------------------------------------------------------------------------
// The faction crest: a 32×36 heater shield, shown at 2×

/** `team`: the field in that side's colour (the observer board, where the people's own colour misled). */
export function crest(f: Faction, team?: number): string {
  return memo(`crest${f}${team ?? ''}`, () => {
    const W = 32,
      H = 36;
    const p = new Pix(W, H);
    const tr = team === undefined ? null : TEAM_RAMPS[team];
    const field = tr ? [tr[3], tr[2], tr[1]] : f === 'crown' ? [0x34527a, 0x243a5a, 0x16243a] : f === 'horn' ? [0x8a2a24, 0x641c18, 0x3e100e] : [0x4a3c2c, 0x3a2e22, 0x241c14];
    const rim = METAL[f];
    // shield outline: straight top, flanks that curve to a point
    const inside = (x: number, y: number) => {
      if (y < 2 || y > H - 2) return false;
      const t = y < 18 ? 0 : (y - 18) / (H - 20);
      const half = (W / 2 - 2) * Math.sqrt(Math.max(0, 1 - t * t));
      return Math.abs(x + 0.5 - W / 2) <= half;
    };
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 2, y) || !inside(x + 2, y) || !inside(x, y - 2) || !inside(x, y + 2);
        const lit = x < W / 2;
        p.set(x, y, edge ? (lit ? rim.trimHi : rim.trim) : y < 14 && lit ? field[0] : field[1]);
      }
    // charge
    const charge: Record<'crown' | 'horn' | 'wild', string[]> = {
      crown: [
        '..H....H....H..',
        '..H...HTH...H..',
        '.HTH..HTH..HTH.',
        '.HTTH.HTH.HTTH.',
        '.HTTTHTTTHTTTH.',
        '.HTTTTTTTTTTTH.',
        '.TTLLTTLTTLLTT.',
        '.TTTTTTTTTTTTT.',
        '.LLLLLLLLLLLLL.',
      ],
      horn: [
        'A.............A',
        'Aa...........aA',
        '.Aa.........aA.',
        '.AAa.......aAA.',
        '..AAaWWWWWaAA..',
        '....WWWWWWW....',
        '....WoWWWoW....',
        '....WWWWWWW....',
        '.....WoWoW.....',
        '......WWW......',
      ],
      wild: [
        '.....MMMMM.....',
        '...MMMHMMMMM...',
        '..MMHMMMMMHMM..',
        '..MMMMMMMMMMM..',
        '...MMMMLMMMM...',
        '.....MLLLM.....',
        '.......L.......',
        '.......L.......',
        '......LLL......',
        '....LL.L.LL....',
      ],
    };
    const ck: Record<string, number> = { H: rim.trimHi, T: rim.trim, L: rim.trimLo, A: 0xd8ccac, a: 0x8a7c62, W: 0xd8ccac, o: 0x2a0c0a, M: 0x7a9040 };
    const rows = charge[f === 'well' ? 'crown' : f === 'coin' ? 'horn' : f === 'rime' ? 'wild' : f];
    const ox = Math.round((W - rows[0].length) / 2),
      oy = f === 'crown' ? 10 : 9;
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        const c = ck[ch];
        if (c !== undefined) p.set(ox + x, oy + y, f === 'wild' && ch === 'M' && (x + y) % 3 === 0 ? 0x5a6e30 : c);
      }),
    );
    p.outline(0x0c0a08);
    return scale2x(p.toCanvas()).toDataURL();
  });
}
