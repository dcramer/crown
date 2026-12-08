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
import { empireDoll, empireEngineBust } from './empireUnits';
import { gnashBust } from './gnash/busts';
import { rimeBust } from './rimeBusts';
import { councilBust } from './councilBusts';
import { companyBust } from './companyBusts';

/**
 * The peoples drawn whole rather than as paper dolls paint their own busts, natively at 32×32 (two to three
 * times their map sprite) in their kit's colours, with the team placeholder ramp (TEAM_KEY) on the drape:
 * rest and a breath. A key a painter doesn't take (null) falls through to the cuts below.
 */
const PAINTED: Partial<Record<Faction, (key: UnitKey) => Pix[] | null>> = { horn: gnashBust, rime: rimeBust, well: councilBust, coin: companyBust };

const S = 32;
const cache = new Map<string, Pix[] | null>();

/**
 * Head and shoulders of one doll frame: the top 13 rows of the figure, centred, at 2×, seated on the bottom edge.
 * `body` (the same frame drawn without its weapon and pack) places the cut: a crook, or a longbow carried on
 * the back, standing over the head left the Monk and the Longbowman nine rows of stave over a hood.
 */
function bust(src: Pix, body = src, skip = 0): Pix {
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
        sy = y0 + skip + y;
      if (sx < 0 || sy >= src.h || sx >= src.w) continue;
      const v = src.px[sy * src.w + sx];
      if (!v) continue;
      const o = (top + 2 * y) * S + 2 * x;
      out.px[o] = out.px[o + 1] = out.px[o + S] = out.px[o + S + 1] = v;
    }
  return out;
}

/** 32×32 bust frames for a unit in its owner's colours, or null where it has neither a doll nor full-size art. */
export function unitBust(f: Faction, key: UnitKey, team: number, look = 0): Pix[] | null {
  const id = `${f}:${key}:${team}:${look}`;
  if (cache.has(id)) return cache.get(id)!;
  // the Empire's in the kit of its look (render/Looks.ts unitLook), its Trebuchet three-quarter on, packed or standing
  const spec = (f === 'crown' ? empireDoll(key, look) : null) ?? DOLLS[f]?.[key];
  let out: Pix[] | null = null;
  const side = team >= 2 && team < NEUTRAL;
  const engine = key === 'siege' && f !== 'crown' ? SIEGE[f] : undefined;
  const painted = PAINTED[f]?.(key);
  if (painted) out = painted;
  else if (f === 'horn' && hasGnashArt(key)) {
    // the Gnash's production art is drawn full size: a bust of the head-on frames (at rest, a step) for those on
    // foot; beasts and flyers show their map sprite
    const row = GNASH_FOOT.has(key) ? mwUnitFrames(f, key, team)?.frames[0] : null;
    out = row ? [bust(row[0]), bust(row[2])] : null;
  } else if (spec) {
    const paint = (p: Pix) => (side ? toTeamHue(teamed(p, 0), team) : teamed(p, team));
    // (the bust is cut from the top: the Empire cavalry's upright lance stands rows over the helm, so it's left out)
    const sitter = f === 'crown' && key === 'cavalry' ? { ...spec, weapon: undefined } : spec;
    const bare = { ...sitter, weapon: undefined, pack: undefined };
    // (Dame Isolde's great white plume filled her bust over a sliver of face: it starts at the plume's foot)
    const skip = f === 'crown' && key === 'lionknight' ? 5 : 0;
    out = [0, 1].map((i) => paint(bust(figure(sitter, 'down', 'walk', i), figure(bare, 'down', 'walk', i), skip)));
  } else if (f === 'crown' && key === 'siege') {
    out = side ? empireEngineBust(0, look).map((p) => toTeamHue(p, team)) : empireEngineBust(team, look);
  } else if ((key === 'air' && f !== 'rime' && f !== 'well') || engine) {
    // (the Council's Torcher is drawn whole in councilUnits.ts: its portrait is the map sprite)
    // the head-on row's first two walk frames (a wingbeat, a wheel turn), already in team colours
    const row = (t: number) => (engine ? siegeFrames(engine, t) : flyerFrames(f, t)).frames[0];
    out = [1, 2].map((i) => (side ? toTeamHue(row(0)[i], team) : row(team)[i]));
  }
  cache.set(id, out);
  return out;
}
