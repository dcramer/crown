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

/** The peoples drawn in generated art (each has public/gen/<people>/meta.json); `neutral`, the world's creatures and sites. */
const GEN: (Faction | 'neutral')[] = ['crown', 'horn', 'wild', 'well', 'rime', 'coin', 'neutral'];

interface Meta {
  /** `ax`, `ay`: a look drawn from its spec (IDENTITY.md) brings its own anchor (2× px) and frame layout, not ours. */
  units: Record<string, { key?: string; variant: string; fw: number; fh: number; cols: number; rows: number; sets: FrameSet[]; ax?: number; ay?: number }>;
  /** `ay`: a building drawn from its spec brings its own anchor (its footprint's middle, in its texels), not ours;
   * `d`: its texels per 1× pixel, 4 where it is drawn to match the units texel for texel at density 4 (2 if left out). */
  buildings: Record<string, { w: number; h: number; ay?: number; d?: number; tell?: [number, number, number, number] }>;
}

export type GenLook = { frames: Pix[][]; sets: FrameSet[]; ax?: number; ay?: number };
const units = new Map<string, GenLook>(); // by people, key and the look play draws
const buildings = new Map<string, Pix>(); // by people and sheet id
const anchors = new Map<string, number>(); // a building's own anchor, by people and sheet id
const densities = new Map<string, number>(); // a building's texels per 1× pixel where it isn't 2
const tells = new Map<string, [number, number, number, number]>(); // where its icon is framed, shares of its box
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
          units.set(f + (m.key ?? k) + m.variant, { ...breathe(frames, m.sets), ax: m.ax, ay: m.ay });
        }),
        ...Object.entries(meta.buildings).map(async ([id, m]) => {
          const { d, w } = await image(`${base}${id}.png`);
          buildings.set(f + id, pixOf(d, w, 0, 0, m.w, m.h));
          if (m.ay !== undefined) anchors.set(f + id, m.ay);
          if (m.d && m.d !== 2) densities.set(f + id, m.d);
          if (m.tell) tells.set(f + id, m.tell);
        }),
      ]);
    }),
  ).then(() => undefined));
}

/** A look's frames at 2× (our layout, our anchor doubled), or null where it has none (the Empire's Trebuchet). */
export function genUnit(f: Faction, k: UnitKey, variant: string): GenLook | null {
  // (a creature of the world's is the world's whoever holds it)
  const u = units.get(f + k + variant) ?? units.get('neutral' + k + variant);
  if (u || f !== 'coin' || !/^m\d+[kc]$/.test(variant)) return u ?? null;
  const man = units.get(f + k + variant.slice(0, -1));
  if (!man) return null;
  // a Company man getting up (`k`) or crouched in cover (`c`): his own 2× frames on their knees, as ours are
  // (companiesUnits.ts risingFrames, coverFrames)
  const at: Record<string, [number, number]> = {};
  let c = 0;
  for (const s of man.sets) (at[s.action] = [c, c + s.n]), (c += s.n);
  const [i0, i1] = at.idle ?? [0, 1],
    [d0] = at.die ?? [c],
    [a0, a1] = at.attack ?? [0, 0];
  const rising = variant.endsWith('k');
  const frames = man.frames.map((row) => {
    let foot = row[i0].h - 1;
    while (foot > 0 && !row[i0].px.subarray(foot * row[i0].w, (foot + 1) * row[i0].w).some((v) => v)) foot--;
    const low = (i: number) => (rising ? i < d0 : (i >= i0 && i < i1) || (i >= a0 && i < a1));
    return row.map((p, i) => (low(i) ? kneel(rising ? row[i0] : p, foot) : p));
  });
  const out = { frames, sets: man.sets, ax: man.ax, ay: man.ay };
  units.set(f + k + variant, out);
  return out;
}

/** A 2× man on his knees: everything above the knee (two of our pixels over his soles) let down three of ours. */
function kneel(p: Pix, foot: number): Pix {
  const q = new Pix(p.w, p.h),
    knee = foot - 3;
  for (let y = 0; y < p.h; y++) {
    const from = y >= knee ? y : y - 6;
    if (from >= 0) q.px.set(p.px.subarray(from * p.w, (from + 1) * p.w), y * p.w);
  }
  return q;
}

/**
 * A building's look at 2× (finished, or a world site at another stage), or null (the Empire's wall). The sheet is `<key>-<n>`: the Empire's Age (`links`'
 * high bits); a wall's joint mask (`links` mod 16); a Gnash Power Drum's rig (`links` mod 4, hero/gnash.ts), mirrored here on every other run of them as
 * ours is; a Council Mass Exactor's Mark II (`links` 1); 0 for the rest.
 */
export function genBuilding(f: Faction, k: BuildingKey, links: number, stage = 'built'): Pix | null {
  // a site of the world's: one look per stage (a vein running thin, worked out) and per state where one is drawn, else
  // the plain look with our state laid over it (sprites.ts)
  if (genSite(k)) {
    const st = stage === 'built' ? '' : '-' + stage;
    return buildings.get(`neutral${k}-${siteState(k, links)}${st}`) ?? buildings.get(`neutral${k}-0${st}`) ?? null;
  }
  if (stage !== 'built') return null;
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
  return buildings.get(genId(f, k, links)) ?? null;
}

// (a wall's sheet is its joint mask, N=1 E=2 S=4 W=8; the Empire's walls are drawn in code)
const genId = (f: Faction, k: BuildingKey, links: number) =>
  `${f}${k}-${f === 'crown' ? links >> 4 : k === 'wall' ? links & 15 : (f === 'horn' && k === 'farm') || (f === 'well' && k === 'mineworks') ? links % 4 : 0}`;

/** A building drawn from its spec: its own anchor row at 2× (its footprint's middle), or undefined where it wears ours. */
/** Where a building drawn from its spec is framed for its icon (IDENTITY.md §6: on its tell), as shares of its box. */
export const genTell = (f: Faction, k: BuildingKey) => tells.get(genId(f, k, 0)) ?? null;

export const genAnchor = (f: Faction, k: BuildingKey, links: number) => (genSite(k) ? undefined : anchors.get(genId(f, k, links)));

/** A generated building's texels per 1× pixel: 2, or 4 for one drawn to match the units' texels at density 4. */
export const genDensity = (f: Faction, k: BuildingKey, links: number) =>
  densities.get(genSite(k) ? `neutral${k}-0` : genId(f, k, links)) ?? 2;

/** Whether a building is a site of the world's drawn in generated art. */
export const genSite = (k: BuildingKey) => buildings.has(`neutral${k}-0`);

/**
 * A site's state as its sheet's number: a held stone 1 whoever holds it, a shrine's holder likewise beside its relic (16);
 * a heap's cracks, a Bright Seam, a market, a den's grade, a wreck, a Black Seep as they are.
 */
const siteState = (k: BuildingKey, links: number) =>
  k === 'watchstone' ? +(links > 0) : k === 'shrine' ? (links & 16) | +((links & 15) > 0) : links;

/** Whether a site's state at this stage is drawn as a look of its own, not ours laid over its plain look. */
export const genSiteDrawn = (k: BuildingKey, links: number, stage = 'built') =>
  buildings.has(`neutral${k}-${siteState(k, links)}${stage === 'built' ? '' : '-' + stage}`);

/**
 * A working building's work frame at 2×: the gen look with what our own work frame changes from our built frame
 * (a beater down, a vat's boil, a rocket's glow) laid over it, doubled, so a gen drum keeps its beat. `carve` (a
 * Rockfall's cracks): only what ours darkens hard is taken, cut into the gen stone as its own colour in deep shadow
 * with the texel under it lit as the crack's lower lip (light from the upper left), not our flat line on its grain.
 */
export function genWork(g: Pix, built: Pix, work: Pix, carve = false): Pix {
  const q = new Pix(g.w, g.h);
  q.px.set(g.px);
  // (at the gen look's own density: 2, or 4)
  const s = g.w / built.w;
  if ((s !== 2 && s !== 4) || built.h * s !== g.h || work.w !== built.w || work.h !== built.h) return q;
  const cut = carve ? new Uint8Array(g.px.length) : null;
  for (let y = 0; y < g.h; y++)
    for (let x = 0; x < g.w; x++) {
      const j = ((y / s) | 0) * built.w + ((x / s) | 0),
        k = y * g.w + x;
      if (work.px[j] === built.px[j]) continue;
      const r = cut && g.px[k] && work.px[j] && built.px[j] ? luma(work.px[j]) / luma(built.px[j]) : 1;
      if (r < 0.45) (q.px[k] = tone(g.px[k], 0.4)), (cut![k] = 1);
      // (the rest of what ours changes as it breaks is its grain drawn afresh: the gen stone keeps its own)
      else if (!cut) q.px[k] = work.px[j];
    }
  if (cut)
    for (let k = 0; k < cut.length - g.w; k++) if (cut[k] && !cut[k + g.w] && g.px[k + g.w]) q.px[k + g.w] = tone(g.px[k + g.w], 1.3);
  return q;
}

/** A colour's channels times `f`, clamped. */
const tone = (v: number, f: number) => 0x1000000 | (Math.min(255, ((v >> 16) & 255) * f) << 16) | (Math.min(255, ((v >> 8) & 255) * f) << 8) | Math.min(255, (v & 255) * f);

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
/** `p` at 1× from `d` texels a pixel (2 or 4). */
export const down = (p: Pix, d: number): Pix => (d > 2 ? halve(halve(p)) : halve(p));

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
