/**
 * The style frames' contact sheet (`/?gallery=pixel&frames`): each people's key unit (in two sides' colours) and key
 * building standing on one ground line over the tile grid, at 1×, 2× and 3×, then once through the CPU copy of the
 * screen grade, then on every terrain theme. Concepts for approval (docs/factions/ART-BIBLE.md), not game art.
 */
import { GROUND, THEMES } from '../terrainPalette';
import { grade, rgb } from '../palette';
import type { Theme } from '../../world/maps';
import type { Pix } from '../Pix';
import type { StyleFrame } from './kit';
import { RIMESWARM } from './rimeswarm';
import { GNASH } from './gnash';
import { NIGHT_ELMS } from './nightElms';
import { COUNCIL } from './council';
import { EMPIRE } from './empire';
import { ZEROES } from './zeroes';

export const STYLE_FRAMES: StyleFrame[] = [RIMESWARM, GNASH, NIGHT_ELMS, COUNCIL, EMPIRE, ZEROES];

type Item = { pix: Pix; team: number; shadow: number };
const GROUND_Y = 104;
const GAP = 22;

/** Lay the frames out on one strip: returns the canvas and each people's span (for captions). */
function scene(theme: Theme | null, graded: boolean) {
  const groups: { f: StyleFrame; items: Item[] }[] = STYLE_FRAMES.map((f) => {
    const u = f.unit.paint();
    const b = f.building.paint();
    return {
      f,
      items: [
        { pix: u, team: 0, shadow: u.w * 0.42 },
        { pix: u, team: 1, shadow: u.w * 0.42 },
        // (a building's own skirt and yard are its contact with the ground)
        { pix: b, team: 0, shadow: 0 },
      ],
    };
  });
  let W = 10;
  for (const g of groups) W += g.items.reduce((s, it) => s + it.pix.w + 3, 0) + GAP;
  const H = GROUND_Y + 14;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  // the meadow, through the map's theme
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
      const grid = x % 16 === 0 || (GROUND_Y + 1 - y) % 16 === 0 ? 0.9 : 1;
      const o = (y * W + x) * 4;
      d[o] = r * grid;
      d[o + 1] = g * grid;
      d[o + 2] = b * grid;
      d[o + 3] = 255;
    }
  // contact shadows, then the sprites standing on the ground line
  const spans: { f: StyleFrame; x0: number; x1: number }[] = [];
  let x = 10;
  for (const g of groups) {
    const x0 = x;
    for (const it of g.items) {
      const cx = x + it.pix.w / 2;
      const ry = Math.max(2, it.shadow * 0.32);
      if (it.shadow > 0)
      for (let yy = Math.floor(GROUND_Y - ry); yy <= GROUND_Y + ry; yy++)
        for (let xx = Math.floor(cx - it.shadow); xx <= cx + it.shadow; xx++) {
          const nx = (xx - cx) / it.shadow,
            ny = (yy - GROUND_Y) / ry;
          if (nx * nx + ny * ny > 1 || xx < 0 || xx >= W || yy < 0 || yy >= H) continue;
          const o = (yy * W + xx) * 4;
          for (let k = 0; k < 3; k++) d[o + k] *= 0.62;
        }
      it.pix.writeRGBA(d, W, x, GROUND_Y - it.pix.h + 1, it.team);
      x += it.pix.w + 3;
    }
    spans.push({ f: g.f, x0, x1: x - 3 });
    x += GAP;
  }
  if (graded)
    for (let o = 0; o < d.length; o += 4) {
      const [r, g, b] = grade(d[o], d[o + 1], d[o + 2]);
      d[o] = r;
      d[o + 1] = g;
      d[o + 2] = b;
    }
  ctx.putImageData(img, 0, 0);
  return { canvas: c, spans };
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

export function styleFrames(row: (label: string) => HTMLDivElement) {
  const plain = scene(null, false);
  for (const s of [1, 2, 3]) row(`${s}×`).appendChild(scaled(plain.canvas, s));
  // captions under the 3× strip: the people, then its unit and building
  const graded = scene(null, true);
  const g3 = scaled(graded.canvas, 3);
  const cap = document.createElement('canvas');
  cap.width = g3.width;
  cap.height = g3.height + 34;
  const cx = cap.getContext('2d')!;
  cx.drawImage(g3, 0, 0);
  cx.fillStyle = '#16120e';
  cx.fillRect(0, g3.height, cap.width, 34);
  cx.font = 'bold 13px monospace';
  cx.textAlign = 'center';
  for (const sp of graded.spans) {
    const mid = ((sp.x0 + sp.x1) / 2) * 3;
    cx.fillStyle = '#e8dcc0';
    cx.fillText(sp.f.people, mid, g3.height + 14);
    cx.fillStyle = '#a89c84';
    cx.font = '11px monospace';
    cx.fillText(`${sp.f.unit.name} · ${sp.f.building.name}`, mid, g3.height + 28);
    cx.font = 'bold 13px monospace';
  }
  row('3× graded').appendChild(cap);
  // every theme the maps paint, graded, at 2×
  for (const t of ['forest', 'winter', 'swamp', 'wasteland', 'autumn', 'volcanic'] as Theme[]) row(`${t} 2×`).appendChild(scaled(scene(t, true).canvas, 2));
}
