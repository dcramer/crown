/**
 * `?anim=pl`: the Company of Zeroes' walk, attack and death as PixelLab animated our own sprites
 * (docs/art/experiments/pixellab, "the pilot"). A pilot on a branch, not a second art pipeline.
 *
 * The sheets in public/pl/coin/ are side 1's colours, laid out as `unitSheet` lays a unit out (8 facing rows ×
 * idle 1 | walk 4 | attack 4 | die 3), on a cell a little larger than ours so a levelled pike isn't clipped.
 * Every other side is recoloured by the colours our own side-1 sheet turns into on that side's sheet,
 * read pixel for pixel, so team colour, `teamed()` and `toTeamHue` stay the one owner of a side's look.
 */

export interface PLMeta {
  fw: number;
  fh: number;
  ax: number;
  ay: number;
  cols: number;
  rows: number;
}

export const plOn = typeof location !== 'undefined' && new URLSearchParams(location.search).get('anim') === 'pl';

const loaded = new Map<string, { meta: PLMeta; data: ImageData }>();
let ready: Promise<void> | null = null;

/** Loads every sheet once, before the first battle builds its sprites. */
export function preloadPL(): Promise<void> {
  if (!plOn) return Promise.resolve();
  ready ??= (async () => {
    const base = `${import.meta.env.BASE_URL}pl/coin/`;
    const metas: Record<string, PLMeta> = await fetch(base + 'meta.json').then((r) => r.json());
    await Promise.all(
      Object.entries(metas).map(async ([look, meta]) => {
        const img = new Image();
        img.src = `${base}${look}.png`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        loaded.set(look, { meta, data: ctx.getImageData(0, 0, c.width, c.height) });
      }),
    );
  })();
  return ready;
}

/** The look's name in public/pl/coin: a man of a squad (`m0`…), or the one figure a key draws. */
const lookOf = (k: string, variant: string) => `${k}-${variant || 'm0'}`;

/**
 * The PixelLab sheet for a Company look on a side, or null (switch off, not loaded, or a look it doesn't cover:
 * the prone and rising men and the guns stay ours). `ours1` and `oursT` are our own sheets on side 1 and on `team`.
 */
export function plSheet(k: string, variant: string, team: number, ours1: HTMLCanvasElement, oursT: HTMLCanvasElement): (PLMeta & { canvas: HTMLCanvasElement }) | null {
  if (!plOn) return null;
  const e = loaded.get(lookOf(k, variant));
  if (!e) return null;
  const c = document.createElement('canvas');
  c.width = e.data.width;
  c.height = e.data.height;
  const ctx = c.getContext('2d')!;
  const id = new ImageData(new Uint8ClampedArray(e.data.data), e.data.width, e.data.height);
  if (team !== 1) {
    const lut = sideColours(ours1, oursT);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const to = lut.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (to === undefined) continue;
      d[i] = to >> 16;
      d[i + 1] = (to >> 8) & 255;
      d[i + 2] = to & 255;
    }
  }
  ctx.putImageData(id, 0, 0);
  return { ...e.meta, canvas: c };
}

/** Side 1's colour → the side's colour, as our own two sheets of the same look show it (the commonest wins). */
function sideColours(a: HTMLCanvasElement, b: HTMLCanvasElement): Map<number, number> {
  const da = a.getContext('2d')!.getImageData(0, 0, a.width, a.height).data;
  const db = b.getContext('2d')!.getImageData(0, 0, b.width, b.height).data;
  const votes = new Map<number, Map<number, number>>();
  for (let i = 0; i < da.length; i += 4) {
    if (!da[i + 3] || !db[i + 3]) continue;
    const from = (da[i] << 16) | (da[i + 1] << 8) | da[i + 2];
    const to = (db[i] << 16) | (db[i + 1] << 8) | db[i + 2];
    let v = votes.get(from);
    if (!v) votes.set(from, (v = new Map()));
    v.set(to, (v.get(to) ?? 0) + 1);
  }
  const lut = new Map<number, number>();
  for (const [from, v] of votes) lut.set(from, [...v.entries()].sort((x, y) => y[1] - x[1])[0][0]);
  return lut;
}
