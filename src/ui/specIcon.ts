/**
 * A command icon for anything in generated art (docs/factions/IDENTITY.md §6): the field art itself, never a
 * separate design. A people not yet redrawn from its spec shows its current generated art the same way, so an icon
 * always matches what is on the field. A unit is shown whole (its idle, three-quarter from the front), a building framed on its tell
 * (`tell` in its gen meta); either cropped tight, lifted a step with a one-texel light rim on its sky side, on a
 * mid-value plate tinted by its people, so a dark people reads as clearly as a light one.
 */
import { FACTIONS, type BuildingKey, type Faction, type Side, type UnitKey } from '../core/defs';
import { genBuilding, genTell, genUnit } from '../pixel/genArt';
import type { Pix } from '../pixel/Pix';
import { upscale } from './fine';

// the look an icon shows: a gun before its crew, a squad's first man, an Age's first look (the Empire's Archer is
// variant 1), and an Uprooted Ancient as the Ancient of Woes it walked out of
const FACE = ['', 'gun', 'gun0', 'm0', '1', '2', 'barracks'];

/** The look's art for its icon (2× texels), or null where it has no generated art. */
function art(kind: 'unit' | 'building', key: string, f: Faction, look: number): { p: Pix; box: [number, number, number, number] | null } | null {
  if (kind === 'unit') {
    // (the look it's trained in first: an Empire soldier's helm steps up with the Ages, its look being its variant)
    for (const v of look ? [String(look), ...FACE] : FACE) {
      const g = genUnit(f, key as UnitKey, v);
      if (g) return { p: g.frames[1][0], box: null };
    }
    return null;
  }
  // (the first Age that has it: most of the Empire's buildings stand only from the Feudal Age on)
  const g = [0, 16, 32, 48].map((links) => genBuilding(f, key as BuildingKey, links)).find((p) => p) ?? null;
  // (one redrawn from its spec is framed on its tell; older generated art shows the whole building, cropped tight)
  return g ? { p: g, box: genTell(f, key as BuildingKey) } : null;
}

export function specIcon(kind: 'unit' | 'building', key: string, f: Faction, team: Side, w: number, h: number, look = 0): HTMLCanvasElement | null {
  const a = art(kind, key, f, look);
  if (!a) return null;
  const src = a.p.toCanvas(team);
  // tight to the figure, or to the tell's share of the building's own box
  const d = src.getContext('2d')!.getImageData(0, 0, src.width, src.height).data;
  let x0 = src.width,
    y0 = src.height,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++)
      if (d[(y * src.width + x) * 4 + 3]) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
  if (x1 < 0) return null;
  if (a.box) {
    const bw = x1 - x0 + 1,
      bh = y1 - y0 + 1;
    [x0, y0, x1, y1] = [x0 + Math.round(a.box[0] * bw), y0 + Math.round(a.box[1] * bh), x0 + Math.round(a.box[2] * bw) - 1, y0 + Math.round(a.box[3] * bh) - 1];
  }
  const bw = x1 - x0 + 1,
    bh = y1 - y0 + 1;
  // lit for the panel: a step lighter, and a light rim on each texel whose upper-left neighbour is sky
  const lit = document.createElement('canvas');
  lit.width = bw;
  lit.height = bh;
  const lc = lit.getContext('2d')!;
  lc.drawImage(src, x0, y0, bw, bh, 0, 0, bw, bh);
  const id = lc.getImageData(0, 0, bw, bh);
  const o = id.data;
  const sky = (x: number, y: number) => x < 0 || y < 0 || !o[(y * bw + x) * 4 + 3];
  const rim = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (o[(y * bw + x) * 4 + 3] && (sky(x, y - 1) || sky(x - 1, y))) rim[y * bw + x] = 1;
  for (let i = 0; i < bw * bh; i++) {
    if (!o[i * 4 + 3]) continue;
    for (let c = 0; c < 3; c++) o[i * 4 + c] = Math.min(255, o[i * 4 + c] * 1.12 + 10 + (rim[i] ? 44 : 0));
  }
  lc.putImageData(id, 0, 0);
  // the plate: the people's colour, greyed to mid value, a shade darker at the foot
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const c = out.getContext('2d')!;
  const col = FACTIONS[f].color;
  // (a quarter of the people's colour: enough to say whose, not so much that a brown people sinks into a brown plate)
  const mix = (v: number, k: number) => Math.round((v * 0.25 + 0x7c * 0.75) * k);
  const tint = (k: number) => `rgb(${mix(col >> 16, k)},${mix((col >> 8) & 255, k)},${mix(col & 255, k)})`;
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, tint(1.05));
  grad.addColorStop(1, tint(0.62));
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  // as large as fits with a texel of margin, at a whole scale through Scale2x/3x like the rest of the HUD (fine.ts):
  // a smooth resample to an odd size blurred every texel. A unit may lose a little of its feet, a tell a little of
  // its edge, rather than drop a scale (a man to the shins reads better than a small whole one); one too big for the
  // box even at 1× still shrinks smooth
  const m = 3,
    rw = (w - 2 * m) * 1.15,
    rh = (h - 2 * m) * (kind === 'unit' ? 1.35 : 1.15);
  let k = 1;
  while (k < 3 && bw * (k + 1) <= rw && bh * (k + 1) <= rh) k++;
  if (bw > rw || bh > rh) k = Math.min((w - 2 * m) / bw, (h - 2 * m) / bh);
  const whole = Number.isInteger(k);
  const big = whole ? upscale(lit, k) : k > 1 ? upscale(lit, 2) : lit;
  const dw = Math.round(bw * k),
    dh = Math.round(bh * k);
  c.imageSmoothingEnabled = !whole;
  c.imageSmoothingQuality = 'high';
  // a unit stands on the plate's foot, or shows its head where it is taller than the plate; a tell is centred
  const dy = kind === 'unit' ? (dh <= h - 2 * m ? h - m - dh : m) : Math.round((h - dh) / 2);
  c.drawImage(big, Math.round((w - dw) / 2), dy, dw, dh);
  return out;
}
