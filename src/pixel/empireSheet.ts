/**
 * The Empire of Ages' production sheet (`/?gallery=pixel&ages`): every Empire building in its four Age looks, as
 * the game bakes them, standing on the meadow (`&graded` through the CPU copy of the screen grade, `&theme=winter`
 * on a map theme, `&stages` its site and frame too); and with `&ages=units`, every unit line in each of its looks.
 */
import type { BuildingKey, UnitKey } from '../core/defs';
import type { Theme } from '../world/maps';
import { GROUND, THEMES } from './terrainPalette';
import { grade, rgb } from './palette';
import { paintMW, type Stage } from './mwBuildings';
import { unitFrames } from './sprites';
import { EMPIRE_LOOKS } from './empireUnits';
import type { Pix } from './Pix';

const BUILDINGS: BuildingKey[] = ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'workshop', 'chapel', 'mineworks', 'leywell', 'tower', 'guardtower', 'cannontower', 'wall', 'fortress', 'wonder'];
const AGE_NAMES = ['Dim', 'Feudal', 'Castle', 'Imperious'];

type Item = { pix: Pix; team: number };

/** One strip of sprites on a ground line, graded or themed: a canvas at 1×. */
function strip(items: Item[], theme: Theme | null, graded: boolean, gap = 6) {
  const H = Math.max(...items.map((i) => i.pix.h)) + 8;
  const W = items.reduce((s, i) => s + i.pix.w + gap, gap);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const tone = theme ? THEMES[theme] : null;
  const ground = GROUND.meadow.map((v) => {
    const [r, g, b] = rgb(v);
    return tone ? tone(r, g, b, 0) : [r, g, b];
  });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      const f = h - Math.floor(h);
      const [r, g, b] = ground[f < 0.12 ? 1 : f > 0.94 ? 3 : 2];
      const grid = x % 16 === 0 || (H - 5 - y) % 16 === 0 ? 0.9 : 1;
      const o = (y * W + x) * 4;
      d[o] = r * grid;
      d[o + 1] = g * grid;
      d[o + 2] = b * grid;
      d[o + 3] = 255;
    }
  let x = gap;
  for (const it of items) {
    it.pix.writeRGBA(d, W, x, H - 4 - it.pix.h, it.team);
    x += it.pix.w + gap;
  }
  if (graded)
    for (let o = 0; o < d.length; o += 4) {
      const [r, g, b] = grade(d[o], d[o + 1], d[o + 2]);
      d[o] = r;
      d[o + 1] = g;
      d[o + 2] = b;
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

function scaled(src: HTMLCanvasElement, s: number) {
  const c = document.createElement('canvas');
  c.width = src.width * s;
  c.height = src.height * s;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function empireSheet(row: (label: string) => HTMLDivElement, q: URLSearchParams) {
  const scale = Number(q.get('scale') ?? 3);
  const graded = q.has('graded');
  const theme = (q.get('theme') as Theme | null) ?? null;
  const team = Number(q.get('team') ?? 0);
  if (q.get('ages') === 'units') {
    const only = q.get('u')?.split(',');
    for (const [k, looks] of Object.entries(EMPIRE_LOOKS) as [UnitKey, { look: number; name: string }[]][]) {
      if (only && !only.includes(k)) continue;
      for (const { look, name } of looks) {
        const e = unitFrames('crown', k, team, look ? String(look) : '');
        const dirs = [0, 1, 2, 3, 4];
        const items: Item[] = dirs.map((d) => ({ pix: e.frames[d][0], team }));
        // a walk, a blow and a fall, facing east
        const lay = e.spec.frames ?? [];
        let col = 0;
        for (const s of lay) {
          if (s.action === 'walk' || s.action === 'attack' || s.action === 'die') for (let i = 0; i < s.n; i++) items.push({ pix: e.frames[2][col + i], team });
          col += s.n;
        }
        row(`${k} · ${name}`).appendChild(scaled(strip(items, theme, graded, 3), scale));
      }
    }
    return;
  }
  const only = q.get('b');
  for (const k of only ? (only.split(',') as BuildingKey[]) : BUILDINGS) {
    const items: Item[] = [];
    const v = k === 'wall' ? 10 : k === 'farm' ? 3 : 0;
    for (let a = 0; a < 4; a++) {
      const stages: Stage[] = q.has('stages') ? ['site', 'frame', 'built'] : ['built'];
      for (const st of stages) items.push({ pix: paintMW('crown', k, st, team, (a << 4) | v).pix, team });
    }
    // a wall in every Age: a run, a corner, a crossing, a lone pier, and a north–south run
    if (k === 'wall') for (let a = 0; a < 4; a++) for (const links of [3, 15, 0, 5]) items.push({ pix: paintMW('crown', k, 'built', team, (a << 4) | links).pix, team });
    row(`${k} · ${AGE_NAMES.join(' / ')}`).appendChild(scaled(strip(items, theme, graded), scale));
  }
}
