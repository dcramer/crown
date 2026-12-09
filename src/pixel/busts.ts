/**
 * Portrait busts for the HUD: a unit's head and shoulders at 32×32, drawn from its full-size paper
 * doll (the map sprite is the doll shrunk to three-quarters, so the bust carries detail the field
 * sprite loses), front view, lit from the upper left, at two pixels per doll pixel. Two frames: at
 * rest and the walk bob, which reads as a breath. Flyers and siege engines get their whole full-size
 * frame instead (head-on, at one pixel per art pixel: finer than the shrunk map sprite). Units with
 * neither (monsters, critters, ships, scouts, the wagon) have none: the portrait falls back to the map sprite.
 */
import type { Faction, UnitKey } from '../core/defs';
import { NEUTRAL } from '../core/defs';
import { Pix } from './Pix';
import { figure } from './dollUnits';
import { flyerFrames } from './flyers';
import { siegeFrames } from './siege';
import { teamed, toTeamHue } from './mw';
import { DOLLS, SIEGE, mwUnitFrames } from './mwUnits';
import { GNASH_FOOT, hasGnashArt } from './gnash/units';
import { gnashBust } from './gnash/busts';
import { rimeBust } from './rimeBusts';
import { councilBust } from './councilBusts';
import { companyBust } from './companyBusts';
import { empireBust } from './empireBusts';
import { elmsBust } from './elms/busts';
import { genUnit } from './genArt';

/**
 * Most peoples paint their own busts, natively at 32×32 (two to three times their map sprite) in their kit's
 * colours, with the team placeholder ramp (TEAM_KEY) on the drape: rest and a breath (the Empire paints only its
 * Trebuchet: its men are cut from their generated looks, genBust). A key a painter doesn't take (null) falls through to
 * the cuts below.
 */
const PAINTED: Partial<Record<Faction, (key: UnitKey, look: number) => Pix[] | null>> = { crown: empireBust, wild: elmsBust, horn: gnashBust, rime: rimeBust, well: councilBust, coin: companyBust };

const S = 32;
const cache = new Map<string, Pix[] | null>();

/**
 * Head and shoulders of one doll frame: the top 13 rows of the figure, centred, at 2×, seated on the bottom edge.
 * `body` (the same frame drawn without its weapon and pack) places the cut: a crook, or a longbow carried on
 * the back, standing over the head left the Monk and the Longbowman nine rows of stave over a hood.
 */
function bust(src: Pix, body = src): Pix {
  let y0 = src.h,
    x0 = src.w,
    x1 = -1;
  for (let y = 0; y < body.h; y++)
    for (let x = 0; x < body.w; x++)
      if (body.px[y * body.w + x]) {
        y0 = Math.min(y0, y);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  const out = new Pix(S, S);
  if (x1 < 0) return out;
  const cx = Math.round((x0 + x1) / 2);
  const ROWS = 13,
    top = S - ROWS * 2;
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < S / 2; x++) {
      const sx = cx - S / 4 + x,
        sy = y0 + y;
      if (sx < 0 || sy >= src.h || sx >= src.w) continue;
      const v = src.px[sy * src.w + sx];
      if (!v) continue;
      const o = (top + 2 * y) * S + 2 * x;
      out.px[o] = out.px[o + 1] = out.px[o + S] = out.px[o + S + 1] = v;
    }
  return out;
}

/**
 * The Empire's bust, cut from its generated look at that art's own 2× (pixel/genArt.ts): the head-on idle and its
 * breath, 26 rows down from the head and 32 across it, seated on the bottom edge. The head is the first of six rows
 * running at least five wide within eight columns of the body's middle, so a crook, a stave or a pennoned lance held
 * beside it isn't taken for it.
 */
function genBust(key: UnitKey, look: number): Pix[] | null {
  // (the Archer's and the cavalry's looks start at 1)
  const v = key === 'ranged' || key === 'cavalry' ? Math.max(1, look) : look;
  const g = genUnit(key, v ? String(v) : '') ?? genUnit(key, '');
  if (!g) return null;
  // the idle comes first, widened to [rest, rest, breath, breath] (idle.ts breathe)
  return [g.frames[0][0], g.frames[0][2] ?? g.frames[0][0]].map((src) => {
    const opaque = (x: number, y: number) => x >= 0 && x < src.w && src.px[y * src.w + x] !== 0;
    const median = (y0: number, y1: number, x0: number, x1: number) => {
      const xs: number[] = [];
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (opaque(x, y)) xs.push(x);
      return xs.sort((a, b) => a - b)[xs.length >> 1] ?? src.w >> 1;
    };
    // the body's middle: the median column of the frame's lower half
    const mid = median(src.h >> 1, src.h, 0, src.w);
    const wide = (y: number) => {
      let n = 0;
      for (let x = mid - 8; x <= mid + 8; x++) if (opaque(x, y)) n++;
      return n >= 5;
    };
    let y0 = 0;
    while (y0 < src.h - 6 && ![0, 1, 2, 3, 4, 5].every((i) => wide(y0 + i))) y0++;
    // (Dame Isolde's great plume stands ten rows over her helm)
    if (key === 'lionknight') y0 += 10;
    // centred on the head: the median column of its first ten rows, near the middle
    const cx = median(y0, Math.min(src.h, y0 + 10), mid - 8, mid + 9);
    const out = new Pix(S, S);
    const ROWS = 26;
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < S; x++) {
        const sx = cx - S / 2 + x,
          sy = y0 + y;
        if (sx >= 0 && sx < src.w && sy < src.h) out.px[(S - ROWS + y) * S + x] = src.px[sy * src.w + sx];
      }
    return out;
  });
}

/** 32×32 bust frames for a unit in its owner's colours, or null where it has neither a doll nor full-size art. */
export function unitBust(f: Faction, key: UnitKey, team: number, look = 0): Pix[] | null {
  const id = `${f}:${key}:${team}:${look}`;
  if (cache.has(id)) return cache.get(id)!;
  const spec = DOLLS[f]?.[key];
  let out: Pix[] | null = null;
  const side = team >= 2 && team < NEUTRAL;
  const engine = key === 'siege' && f !== 'crown' ? SIEGE[f] : undefined;
  const painted = (f === 'crown' ? genBust(key, look) : null) ?? PAINTED[f]?.(key, look);
  if (painted) out = painted;
  else if (f === 'horn' && hasGnashArt(key)) {
    // the Gnash's production art is drawn full size: a bust of the head-on frames (at rest, a step) for those on
    // foot; beasts and flyers show their map sprite
    const row = GNASH_FOOT.has(key) ? mwUnitFrames(f, key, team)?.frames[0] : null;
    out = row ? [bust(row[0]), bust(row[2])] : null;
  } else if (spec) {
    const paint = (p: Pix) => (side ? toTeamHue(teamed(p, 0), team) : teamed(p, team));
    const bare = { ...spec, weapon: undefined, pack: undefined };
    out = [0, 1].map((i) => paint(bust(figure(spec, 'down', 'walk', i), figure(bare, 'down', 'walk', i))));
  } else if ((key === 'air' && f !== 'rime' && f !== 'well') || engine) {
    // (the Council's Torcher is drawn whole in councilUnits.ts: its portrait is the map sprite)
    // the head-on row's first two walk frames (a wingbeat, a wheel turn), already in team colours
    const row = (t: number) => (engine ? siegeFrames(engine, t) : flyerFrames(f, t)).frames[0];
    out = [1, 2].map((i) => (side ? toTeamHue(row(0)[i], team) : row(team)[i]));
  }
  cache.set(id, out);
  return out;
}
