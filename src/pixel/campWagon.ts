/**
 * The Company's camp wagon (`camp`): a camp building packed onto the tribute wagon's ox cart (wagon.ts). A hooped
 * bonnet in the owner's colour over the load, the packed tent's poles bundled out of the back, folded canvas in its
 * mouth, and the home pennant still flying from the front of the bed: a building folded onto wheels (docs/PARODY.md).
 * Drawn over each of the cart's frames, facing by facing.
 */
import { Pix } from './Pix';
import { flipX, teamed, tint } from './mw';
import { TEAM_KEY as TK } from './palette';
import { CANVAS, COIN, OCHRE } from './companiesPalette';
import type { MWFrames } from './mwUnits';

const INK = 0x171717;
const POLE = [0x46362a, 0x6a5440, 0x8a7258];
const DARK = 0x1e1812;
/** wagon.ts's facings: front, three to the right, back, three to the left (mirrored). */
const VIEW: ('down' | 'side' | 'up')[] = ['down', 'side', 'side', 'side', 'up', 'side', 'side', 'side'];
/** wagon.ts's die frames, and the tint each is dimmed by. */
const DIM: Record<number, number> = { 9: 0.85, 10: 0.6, 11: 0.4 };

/** The owner's pennant with its coin, on a pole from (x, foot) up `h`; `d` the way it flies. */
function pennant(q: Pix, x: number, foot: number, h: number, d: 1 | -1) {
  q.rect(x, foot - h, 1, h, POLE[1]);
  const top = foot - h;
  for (let i = 1; i <= 6; i++) {
    const tail = i >= 5;
    for (let j = 0; j < 4; j++) {
      if (tail && (j === 1 || j === 2)) continue;
      q.set(x + d * i, top + j + (i > 3 ? 1 : 0), j === 0 ? TK[4] : TK[2]);
    }
  }
  q.set(x + d * 2, top + 1, COIN[3]);
  q.set(x + d * 2, top + 2, COIN[2]);
}

/** A hooped bonnet seen end-on: an arch of canvas in the owner's colour round a dark mouth, the load showing in it. */
function endOn(q: Pix, cx: number, bottom: number, rx: number, ry: number, rear: boolean) {
  q.ellipse(cx, bottom, rx, ry, (x, y, nx, ny) => {
    if (y > bottom) return null;
    const d = nx * nx + ny * ny;
    // the hem and the hoop at the mouth a shade darker, lit up the left
    if (d > 0.55) return nx < -0.3 || ny < -0.75 ? TK[4] : nx > 0.4 ? TK[1] : TK[3];
    if (d > 0.42) return TK[1];
    return DARK;
  });
  // in the mouth: folded canvas and the ends of the tent poles (from behind), or the driver's dark (in front)
  if (rear) {
    q.rect(cx - rx + 4, bottom - 3, rx * 2 - 7, 3, CANVAS[3]);
    q.rect(cx - rx + 4, bottom - 3, rx * 2 - 7, 1, CANVAS[4]);
    q.rect(cx - 2, bottom - 6, 2, 3, CANVAS[2]);
    for (const dx of [-3, 0, 3]) q.set(cx + dx, bottom - 4, POLE[2]);
  }
  q.rect(cx - rx + 1, bottom, rx * 2 - 1, 1, OCHRE[2]);
}

/** The bonnet seen side-on over a bed running x0..x1: hoops under team canvas, a patch, the puckered back. */
function sideOn(q: Pix, x0: number, x1: number, bottom: number, hgt: number) {
  const w = x1 - x0 + 1;
  for (let i = 0; i < w; i++) {
    const h = Math.round(Math.sqrt(Math.sin(((i + 0.5) / w) * Math.PI)) * hgt);
    for (let y = bottom - h; y <= bottom; y++) q.set(x0 + i, y, y - (bottom - h) < 2 ? TK[4] : i > w * 0.7 ? TK[1] : TK[3]);
  }
  for (let i = 3; i < w - 2; i += 4) for (let y = bottom - hgt; y <= bottom; y++) if (q.has(x0 + i, y)) q.set(x0 + i, y, TK[1]);
  q.rect(x0 + 5, bottom - hgt + 3, 3, 2, CANVAS[3]);
  q.set(x0 + 5, bottom - hgt + 3, CANVAS[4]);
  // the puckered back, the hem of ochre
  q.rect(x0, bottom - hgt + 3, 1, hgt - 3, DARK);
  for (let i = 0; i < w; i++) q.set(x0 + i, bottom, OCHRE[2]);
  // the packed tent's poles bundled out over the tail
  // (laid parallel: fanned out they read as antlers)
  for (let k = 0; k < 3; k++) q.line(x0 + 3, bottom - 2 - k, x0 - 4, bottom - 5 - k, POLE[k === 1 ? 2 : 1]);
}

function overlay(view: 'down' | 'side' | 'up'): Pix {
  const q = new Pix(32, 32);
  if (view === 'side') {
    sideOn(q, 3, 15, 16, 9);
    // (streaming back over the bonnet, as it would on the road)
    pennant(q, 16, 15, 14, -1);
  } else if (view === 'down') {
    endOn(q, 15.5, 9, 8.5, 8, false);
    pennant(q, 24, 10, 10, 1);
  } else {
    endOn(q, 15.5, 16, 8.5, 9, true);
    pennant(q, 24, 17, 16, 1);
  }
  q.outline(INK);
  return q;
}

/** The camp wagon's frames: the ox cart's (`m`, wagon.ts, already in the owner's colours) with the packed camp on its bed. */
export function campWagonFrames(m: MWFrames, team: number): MWFrames {
  const art = (['down', 'side', 'up'] as const).map((v) => {
    const o = teamed(overlay(v), team);
    return { right: o, left: flipX(o) };
  });
  const frames = m.frames.map((row, dir) => {
    const v = VIEW[dir];
    const o = art[v === 'down' ? 0 : v === 'side' ? 1 : 2][dir > 4 ? 'left' : 'right'];
    return row.map((p, i) => {
      const q = p.clone();
      q.blit(DIM[i] ? tint(o, DIM[i]) : o, 0, 0);
      return q;
    });
  });
  return { ...m, frames };
}
