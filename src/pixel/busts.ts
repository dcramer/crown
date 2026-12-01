/**
 * Portrait busts for the HUD: a unit's head and shoulders at 32×32, drawn from its full-size paper
 * doll (the map sprite is the doll shrunk to three-quarters, so the bust carries detail the field
 * sprite loses), front view, lit from the upper left, at two pixels per doll pixel. Two frames: at
 * rest and the walk bob, which reads as a breath. Units without a doll (monsters, critters, siege,
 * ships, flyers, the wagon) have none: the portrait falls back to the map sprite.
 */
import type { Faction, UnitKey } from '../core/defs';
import { NEUTRAL } from '../core/defs';
import { Pix } from './Pix';
import { figure } from './dollUnits';
import { teamed, toTeamHue } from './mw';
import { DOLLS } from './mwUnits';

const S = 32;
const cache = new Map<string, Pix[] | null>();

/** Head and shoulders of one doll frame: the top 13 rows of the figure, centred, at 2×, seated on the bottom edge. */
function bust(src: Pix): Pix {
  let y0 = src.h,
    x0 = src.w,
    x1 = -1;
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++)
      if (src.px[y * src.w + x]) {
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

/** 32×32 bust frames for a unit in its owner's colours, or null where the unit has no doll. */
export function unitBust(f: Faction, key: UnitKey, team: number): Pix[] | null {
  const id = `${f}:${key}:${team}`;
  if (cache.has(id)) return cache.get(id)!;
  const spec = DOLLS[f]?.[key];
  let out: Pix[] | null = null;
  if (spec) {
    const side = team >= 2 && team < NEUTRAL;
    const paint = (p: Pix) => (side ? toTeamHue(teamed(p, 0), team) : teamed(p, team));
    out = [0, 1].map((i) => paint(bust(figure(spec, 'down', 'walk', i))));
  }
  cache.set(id, out);
  return out;
}
