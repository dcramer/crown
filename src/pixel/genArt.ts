/**
 * The generated art (docs/art/production/gen-<people>/): a people's units and buildings drawn at twice our pixel
 * density (PixelLab, from our own sprites; tools/gen-art/), checked in under public/gen/<people>/ and never generated
 * at build time. A gen sheet keeps our sheet's geometry (cell, anchor, hit masks, rings, the sim's stature all stay
 * 1×) and only its texture is 2×: `sprites.ts` swaps the texture in, and the renderer draws the field at 2× density
 * (Renderer.density), where our 1× art covers 2×2 texels.
 */
import { Pix, isTeam } from './Pix';
import { breathe } from './idle';
import type { FrameSet } from './mwUnits';
import type { BuildingKey, Faction, UnitKey } from '../core/defs';

/** The peoples drawn in generated art (each has public/gen/<people>/meta.json). */
const GEN: Faction[] = ['crown', 'horn', 'wild', 'well', 'rime'];

interface Meta {
  units: Record<string, { key?: string; variant: string; fw: number; fh: number; cols: number; rows: number; sets: FrameSet[] }>;
  buildings: Record<string, { w: number; h: number }>;
}

const units = new Map<string, { frames: Pix[][]; sets: FrameSet[] }>(); // by people, key and the look play draws
const buildings = new Map<string, Pix>(); // by people and sheet id
let loading: Promise<void> | null = null;

function pixOf(d: Uint8ClampedArray, W: number, x0: number, y0: number, w: number, h: number) {
  const p = new Pix(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = ((y0 + y) * W + x0 + x) * 4;
      if (d[o + 3] > 127) p.px[y * w + x] = 0x1000000 | (d[o] << 16) | (d[o + 1] << 8) | d[o + 2];
    }
  return p;
}

async function image(url: string) {
  const im = new Image();
  im.src = url;
  await im.decode();
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(im, 0, 0);
  return { d: ctx.getImageData(0, 0, c.width, c.height).data, w: c.width };
}

/** Loads the sheets once, before the first game is built (main.ts). */
export function preloadGen(): Promise<void> {
  return (loading ??= Promise.all(
    GEN.map(async (f) => {
      const base = `${import.meta.env.BASE_URL}gen/${f}/`;
      const meta = (await (await fetch(base + 'meta.json')).json()) as Meta;
      await Promise.all([
        ...Object.entries(meta.units).map(async ([k, m]) => {
          const { d, w } = await image(`${base}${k}.png`);
          const frames = Array.from({ length: m.rows }, (_, r) => Array.from({ length: m.cols }, (_, i) => pixOf(d, w, i * m.fw, r * m.fh, m.fw, m.fh)));
          units.set(f + (m.key ?? k) + m.variant, breathe(frames, m.sets));
        }),
        ...Object.entries(meta.buildings).map(async ([id, m]) => {
          const { d, w } = await image(`${base}${id}.png`);
          buildings.set(f + id, pixOf(d, w, 0, 0, m.w, m.h));
        }),
      ]);
    }),
  ).then(() => undefined));
}

/** A look's frames at 2× (our layout, our anchor doubled), or null where it has none (the Empire's Trebuchet). */
export function genUnit(f: Faction, k: UnitKey, variant: string): { frames: Pix[][]; sets: FrameSet[] } | null {
  return units.get(f + k + variant) ?? null;
}

/**
 * A building's finished look at 2×, or null (the Empire's wall). The sheet is `<key>-<n>`: the Empire's Age (`links`'
 * high bits); a Gnash Power Drum's rig (`links` mod 4, hero/gnash.ts), mirrored here on every other run of them as
 * ours is; a Council Mass Exactor's Mark II (`links` 1); 0 for the rest.
 */
export function genBuilding(f: Faction, k: BuildingKey, links: number): Pix | null {
  if (f === 'horn' && k === 'farm' && links % 8 >= 4) {
    const id = `hornfarm-${links % 8}`;
    if (!buildings.has(id)) {
      const p = buildings.get(`hornfarm-${links % 4}`);
      if (!p) return null;
      const q = new Pix(p.w, p.h);
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) q.px[y * p.w + x] = p.px[y * p.w + p.w - 1 - x];
      buildings.set(id, q);
    }
    return buildings.get(id)!;
  }
  const n = f === 'crown' ? links >> 4 : (f === 'horn' && k === 'farm') || (f === 'well' && k === 'mineworks') ? links % 4 : 0;
  return buildings.get(`${f}${k}-${n}`) ?? null;
}

/**
 * A working building's work frame at 2×: the gen look with what our own work frame changes from our built frame
 * (a beater down, a vat's boil, a rocket's glow) laid over it, doubled, so a gen drum keeps its beat.
 */
export function genWork(g: Pix, built: Pix, work: Pix): Pix {
  const q = new Pix(g.w, g.h);
  q.px.set(g.px);
  if (built.w * 2 !== g.w || built.h * 2 !== g.h || work.w !== built.w || work.h !== built.h) return q;
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      const j = (y >> 1) * built.w + (x >> 1);
      if (work.px[j] !== built.px[j]) q.px[y * g.w + x] = work.px[j];
    }
  return q;
}

/** Half a 2× frame back to our grid, for what reads the sheet's pixels (hit masks, spans, shadows): each 2×2 block's commonest colour, ties to the darkest. */
export function halve(p: Pix): Pix {
  const q = new Pix(p.w >> 1, p.h >> 1);
  const c = [0, 0, 0, 0];
  for (let y = 0; y < q.h; y++)
    for (let x = 0; x < q.w; x++) {
      c[0] = p.px[2 * y * p.w + 2 * x];
      c[1] = p.px[2 * y * p.w + 2 * x + 1];
      c[2] = p.px[(2 * y + 1) * p.w + 2 * x];
      c[3] = p.px[(2 * y + 1) * p.w + 2 * x + 1];
      let best = 0,
        bn = 0;
      for (let i = 0; i < 4; i++) {
        let n = 0;
        for (let j = 0; j < 4; j++) if (c[j] === c[i]) n++;
        if (n > bn || (n === bn && luma(c[i]) < luma(best))) (best = c[i]), (bn = n);
      }
      q.px[y * q.w + x] = best;
    }
  return q;
}

const luma = (v: number) => (v ? ((v >> 16) & 255) * 3 + ((v >> 8) & 255) * 6 + (v & 255) : 1e9);

/** Our 1× frame doubled (nearest), for a stage the gen art doesn't draw. */
export function double(p: Pix): Pix {
  const q = new Pix(p.w * 2, p.h * 2);
  for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) q.px[y * q.w + x] = p.px[(y >> 1) * p.w + (x >> 1)];
  return q;
}

/** A gen frame's team paint: its placeholder pixels. */
export const genPaint = (p: Pix) => {
  const m = new Uint8Array(p.px.length);
  for (let j = 0; j < m.length; j++) if (p.px[j] && isTeam(p.px[j] & 0xffffff)) m[j] = 1;
  return m;
};
