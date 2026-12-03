/**
 * The Company's camp wagon (`camp`): a camp building packed onto the tribute wagon's ox cart (wagon.ts), with the home
 * pennant still flying from the front of the bed: a building folded onto wheels (docs/PARODY.md). Its load is what it
 * will set up as (`campLoad`): the HQ's long tent poles over its striped canvas, the Cook Tent's fly folded under its
 * cauldron and meal sacks, or for the rest a hooped bonnet in the owner's colour with the poles bundled out of the back.
 * Drawn over each of the cart's frames, facing by facing.
 */
import { Pix } from './Pix';
import { flipX, teamed, tint } from './mw';
import { TEAM_KEY as TK } from './palette';
import { CANVAS, COIN, OCHRE, SACK } from './companiesPalette';
import type { MWFrames } from './mwUnits';
import type { BuildingKey } from '../core/defs';

/** A camp wagon's load, by the building it carries: each is one more sheet (and draw call), so they stay few. */
export type CampLoad = '' | 'seat' | 'cook';
export const campLoad = (k: BuildingKey | null): CampLoad => (k === 'hall' || k === 'keep' || k === 'castle' ? 'seat' : k === 'farm' ? 'cook' : '');

const INK = 0x171717;
const POLE = [0x46362a, 0x6a5440, 0x8a7258];
const DARK = 0x1e1812;
/** A pole's sawn end, and the brass of a pavilion's finial. */
const CUT = 0x9a8462;
const BRASS = 0xbea060;
const IRON = [0x1c1d20, 0x34363a, 0x54585e, 0x9ca0a4];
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

/** The owner's valance along a bale's foot (the pavilion's scallops): team and ochre in turn, dropping a pixel mid-block. */
function valance(q: Pix, x0: number, x1: number, y: number) {
  for (let x = x0; x <= x1; x++) {
    const band = ((x - x0) >> 1) & 1;
    q.set(x, y, band ? OCHRE[3] : TK[4]);
    if ((x - x0) % 2 === 0) q.set(x, y + 1, band ? OCHRE[2] : TK[2]);
  }
}

/**
 * Canvas heaped from x0..x1, top..bottom, lit along its top and left: the HQ's rolled in the owner's stripes (plain
 * canvas on the cart's brown went to one beige crate under the grade), the rest folded plain.
 */
function bale(q: Pix, x0: number, x1: number, top: number, bottom: number, striped: boolean) {
  for (let y = top; y <= bottom; y++)
    for (let x = x0; x <= x1; x++) {
      // (rounded at the top corners)
      if (y === top && (x === x0 || x === x1)) continue;
      const lit = y === top || x === x0,
        dark = x > x1 - 2;
      if (striped && (x - x0) % 5 >= 3) q.set(x, y, lit ? TK[4] : dark ? TK[1] : TK[3]);
      else q.set(x, y, lit ? CANVAS[4] : !striped && (y - top) % 3 === 2 ? CANVAS[1] : dark ? CANVAS[2] : CANVAS[3]);
    }
}

/** A sawn pole end seen head-on: a pale ring round a dark heart. */
function poleEnd(q: Pix, x: number, y: number) {
  q.rect(x, y, 2, 2, CUT);
  q.set(x + 1, y + 1, POLE[0]);
}

/** A cauldron: an iron belly lit up the left, the pale lip of its rim on top, two lugs. */
function cauldron(q: Pix, cx: number, cy: number, rx: number, ry: number) {
  q.ellipse(cx, cy, rx, ry, (_x, _y, nx, ny) => {
    const lit = -nx * 0.7 - ny * 0.7;
    return lit > 0.6 ? IRON[3] : lit > 0.1 ? IRON[2] : lit > -0.4 ? IRON[1] : IRON[0];
  });
  q.rect(Math.round(cx - rx) + 1, Math.round(cy - ry), Math.round(rx * 2) - 1, 1, IRON[3]);
  q.set(Math.round(cx - rx) - 1, Math.round(cy - ry / 2), IRON[1]);
  q.set(Math.round(cx + rx) + 1, Math.round(cy - ry / 2), IRON[1]);
}

/** A meal sack stood up, its neck tied: pale burlap lit on the left. */
function sack(q: Pix, x: number, foot: number, h: number) {
  q.rect(x, foot - h, 4, h, SACK[3]);
  q.rect(x, foot - h, 1, h, SACK[4]);
  q.rect(x + 3, foot - h + 1, 1, h - 1, SACK[2]);
  q.rect(x + 1, foot - h - 1, 2, 1, SACK[2]);
}

/** The HQ's load side-on: its canvas in a long bale with the valance along its foot, the tent poles bundled on top and overhanging both ends. */
function seatSide(q: Pix) {
  bale(q, 3, 15, 10, 16, true);
  valance(q, 3, 15, 15);
  for (const x of [6, 12]) q.rect(x, 10, 1, 5, POLE[0]);
  // (laid parallel, sloping up to the front: fanned out they read as antlers)
  for (let k = 0; k < 3; k++) q.line(0, 10 - k, 22, 7 - k, POLE[k === 1 ? 2 : 1]);
  q.rect(23, 4, 1, 2, BRASS);
}

/** The Cook Tent's load side-on: the fly folded flat with its hem, two meal sacks stood at the back, the cauldron riding up front. */
function cookSide(q: Pix) {
  bale(q, 3, 15, 13, 16, false);
  valance(q, 3, 15, 16);
  sack(q, 3, 13, 5);
  sack(q, 6, 13, 4);
  cauldron(q, 12, 9.5, 4.5, 3.6);
  // a ladle stood in it
  q.line(13, 6, 15, 2, POLE[2]);
}

/** The HQ's load end-on, its bale's top at `top`: the canvas heaped, the valance across it, the poles' sawn ends toward us. */
function seatEnd(q: Pix, top: number, bottom: number) {
  bale(q, 8, 23, top, bottom, true);
  valance(q, 8, 23, bottom - 1);
  for (const x of [12, 15, 18]) poleEnd(q, x, top - 1);
  for (const x of [13, 16]) poleEnd(q, x, top - 3);
}

/** The Cook Tent's load end-on: the folded fly, a sack each side, the cauldron between. */
function cookEnd(q: Pix, top: number, bottom: number) {
  bale(q, 9, 22, bottom - 3, bottom, false);
  valance(q, 9, 22, bottom);
  sack(q, 9, bottom - 3, 5);
  sack(q, 19, bottom - 3, 5);
  cauldron(q, 15.5, top + 3, 4.5, 3.6);
}

function overlay(view: 'down' | 'side' | 'up', load: CampLoad): Pix {
  const q = new Pix(32, 32);
  if (view === 'side') {
    if (load === 'seat') seatSide(q);
    else if (load === 'cook') cookSide(q);
    else sideOn(q, 3, 15, 16, 9);
    // (streaming back over the load, as it would on the road)
    pennant(q, 16, 15, 14, -1);
  } else if (view === 'down') {
    if (load === 'seat') seatEnd(q, 3, 10);
    else if (load === 'cook') cookEnd(q, 1, 10);
    else endOn(q, 15.5, 9, 8.5, 8, false);
    pennant(q, 24, 10, 10, 1);
  } else {
    if (load === 'seat') seatEnd(q, 10, 17);
    else if (load === 'cook') cookEnd(q, 8, 17);
    else endOn(q, 15.5, 16, 8.5, 9, true);
    pennant(q, 24, 17, 16, 1);
  }
  q.outline(INK);
  return q;
}

/** The camp wagon's frames: the ox cart's (`m`, wagon.ts, already in the owner's colours) with the packed camp on its bed. */
export function campWagonFrames(m: MWFrames, team: number, load: CampLoad = ''): MWFrames {
  const art = (['down', 'side', 'up'] as const).map((v) => {
    const o = teamed(overlay(v, load), team);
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
