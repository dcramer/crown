/**
 * The uprooted ancients (ART-BIBLE §3: "an uprooted ancient must be the same tree on legs"): each walker is its own
 * building's tree, cut off above the knees and carried on striding roots. The tree is the building's painter run
 * once and shrunk to a walker's size (XL, 28–40 px), so a Tree of Strife walks as the Tree of Strife and a Prosecutor
 * as a Prosecutor.
 */
import type { BuildingKey } from '../../core/defs';
import { Pix } from '../Pix';
import { BARK, MOSS, limb } from './kit';
import { STRIDE, part, type Ask, type Painter } from './rig';
import { TREES, type AncientKind } from './trees';

const KIND: Partial<Record<BuildingKey, AncientKind>> = { hall: 'strife', keep: 'aches', castle: 'grudges', barracks: 'woes', arcane: 'lure', aviary: 'wynd', tower: 'prosecutor' };

const W = 52,
  H = 56,
  FOOT = 53,
  LEGS = 11;

const bodies = new Map<AncientKind, Pix>();

/** The building's tree above its knees, shrunk to fit a walker (nearest-sampled, so its pixels stay crisp). */
function body(kind: AncientKind): Pix {
  let b = bodies.get(kind);
  if (b) return b;
  const t = TREES[kind];
  const S = t.size * 16;
  const full = new Pix(S, S + t.top);
  t.paint(full, t.top, S);
  const cut = t.top + S - 5 - 12;
  let x0 = S,
    x1 = 0,
    y0 = cut;
  for (let y = 0; y < cut; y++)
    for (let x = 0; x < S; x++)
      if (full.has(x, y)) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
      }
  const k = Math.min(1, (W - 6) / (x1 - x0 + 1), (H - LEGS - 6) / (cut - y0));
  b = new Pix(Math.ceil((x1 - x0 + 1) * k), Math.ceil((cut - y0) * k));
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) b.px[y * b.w + x] = full.get(x0 + Math.floor(x / k), y0 + Math.floor(y / k));
  bodies.set(kind, b);
  return b;
}

function paint(kind: AncientKind, a: Ask): Pix {
  const p = new Pix(W, H);
  const b = body(kind);
  const walking = a.act === 'walk';
  const s = walking ? STRIDE[a.i] : 0;
  const side = a.view === 'side';
  // the attack: the tree leans into a stamp, a root lashing out before it
  const lunge = a.act === 'attack' ? [0, 3, 1, 0][a.i] : 0;
  const bob = walking ? [0, 1, 0, 1][a.i] : a.act === 'attack' && a.i === 0 ? -1 : 0;
  const bx = Math.round(W / 2 - b.w / 2 + (side ? lunge : 0)),
    by = FOOT - LEGS - b.h + 2 + bob;
  const base = by + b.h - 1;
  const cx = W / 2 + (side ? lunge : 0);
  // four roots: two far (shaded) behind the body, two near over its foot
  const leg = (l: Pix, dx: number, phase: number, lit: number) => {
    const fwd = side ? phase * s * 4 : 0;
    const lift = walking && Math.sign(phase * s) > 0 ? 2 : 0;
    const fx = cx + dx * (side ? 0.8 : 1.4) + fwd;
    limb(l, cx + dx * 0.5, base - 2, cx + dx * 1.2 + fwd * 0.5, base + 3 - lift, fx, FOOT - lift, 2.6, BARK, 0.55, lit);
    l.line(Math.round(fx) - 2, FOOT - lift, Math.round(fx) + 2, FOOT - lift, BARK[1]);
    l.set(Math.round(fx) + (dx < 0 ? -2 : 2), FOOT - lift - 1, MOSS[2]);
  };
  part(p, (l) => {
    leg(l, side ? -5 : -9, 1, -0.25);
    leg(l, side ? 5 : 9, -1, -0.25);
  });
  p.blit(b, bx, by);
  part(p, (l) => {
    leg(l, side ? -3 : -4, -1, 0.05);
    leg(l, side ? 3 : 4, 1, 0.05);
    // a root lashing forward on the strike
    if (a.act === 'attack' && a.i === 1) limb(l, cx + 3, base - 1, cx + 14, base - 4, cx + 21, FOOT - 1, 2.2, BARK, 0.7, 0.1);
  });
  return p;
}

const painters = new Map<AncientKind, Painter>();

/** The walker for an ancient uprooted from building `from` (the Ancient of Woes when unknown). */
export function walker(from?: string): Painter {
  const kind = KIND[from as BuildingKey] ?? 'woes';
  let w = painters.get(kind);
  if (!w) painters.set(kind, (w = { w: W, h: H, foot: FOOT, paint: (a) => paint(kind, a) }));
  return w;
}
