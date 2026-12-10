/**
 * Where a unit is drawn, for pointing at it: its sprite's current cell placed on the screen the way
 * pixel/unitBatch.ts draws it, tested against that cell's opaque pixels (grown by an art pixel, so a
 * spear or a staff still catches) or, looser, the box round them (never smaller than a critter's
 * minimum). A circle at the unit's middle, as before, missed heads, raised weapons, riders and flyers.
 * View only: nothing here is read by the sim.
 */
import { BLIP } from '../pixel/strategic';
import type * as THREE from 'three';
import type { Game } from '../core/Game';
import type { Unit } from '../entities/Unit';
import type { Building } from '../entities/Building';
import type { BatchSheet } from '../pixel/unitBatch';
import { PPU, UPU } from '../render/Renderer';

/** The smallest box a unit is given, in art pixels (a hare, a far wolf). */
const MIN = 10;

interface Cell {
  /** The opaque pixels' box in the cell (art pixels, end exclusive), and that box grown to MIN. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  lx0: number;
  ly0: number;
  lx1: number;
  ly1: number;
  /** Opaque pixels grown by one (row-major, fw × fh). */
  mask: Uint8Array;
  /** The opaque pixels themselves. */
  solid: Uint8Array;
}

/** What a cell is read from: a unit's batch sheet, or a building sprite's texture. */
type CellSheet = Pick<BatchSheet, 'canvas' | 'fw' | 'fh' | 'ax' | 'ay'>;

const cells = new WeakMap<HTMLCanvasElement, Map<number, Cell>>();

export function cellOf(sh: CellSheet, col: number, row: number): Cell {
  let m = cells.get(sh.canvas);
  if (!m) cells.set(sh.canvas, (m = new Map()));
  const key = row * 4096 + col;
  let c = m.get(key);
  if (c) return c;
  const { fw, fh } = sh;
  const a = sh.canvas.getContext('2d')!.getImageData(col * fw, row * fh, fw, fh).data;
  const mask = new Uint8Array(fw * fh),
    solid = new Uint8Array(fw * fh);
  let x0 = fw,
    y0 = fh,
    x1 = 0,
    y1 = 0;
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++) {
      // (the shader discards under half alpha)
      if (a[(y * fw + x) * 4 + 3] < 128) continue;
      solid[y * fw + x] = 1;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x + 1);
      y1 = Math.max(y1, y + 1);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const u = x + dx,
            v = y + dy;
          if (u >= 0 && v >= 0 && u < fw && v < fh) mask[v * fw + u] = 1;
        }
    }
  // an empty cell (a frame between blinks): a minimum box standing on the anchor
  if (x1 <= x0) [x0, x1, y0, y1] = [sh.ax, sh.ax, sh.ay, sh.ay];
  const gx = Math.max(0, MIN - (x1 - x0)) / 2,
    gy = Math.max(0, MIN - (y1 - y0));
  // (grown up from the feet, not round the middle: a short unit's box shouldn't reach below its base)
  c = { x0, y0, x1, y1, lx0: x0 - gx, lx1: x1 + gx, ly0: y0 - gy, ly1: y1, mask, solid };
  m.set(key, c);
  return c;
}

/** One unit placed on the screen at a time (`place`), then asked about; allocates nothing once cells are read. */
export class UnitHit {
  /** The frame's top-left on screen, and screen pixels per art pixel. */
  fx = 0;
  fy = 0;
  k = 1;
  private fw = 1;
  private fh = 1;
  cell: Cell | null = null;
  /** At the far zooms a unit is its blip (pixel/strategic.ts): hit by the icon's square, its middle at (bx, by). */
  blip = false;
  private bx = 0;
  private by = 0;
  constructor(private game: Game) {}

  /** Place `u`'s current frame; false when it isn't drawn. */
  place(u: Unit): boolean {
    const m = this.game.view?.look(u)?.model,
      s = m?.sprite;
    if (!m || !s || u.dead || u.hidden || !m.root.visible || s.opacity <= 0) return false;
    const cam = this.game.camera,
      sh = s.sheet;
    const p = m.root.position;
    const k = this.game.renderer.scale;
    // as drawn (render/Renderer.ts PixelCamera): screen x is world x, screen y is z less height
    this.fx = (p.x + s.dx - sh.ax / UPU - (cam.cx - cam.viewW / 2)) * PPU * k;
    this.fy = (p.z - p.y - s.dy - sh.ay / UPU - (cam.cz - cam.viewH / 2)) * PPU * k;
    // (screen pixels a unit's art pixel: units stand at half the field's scale)
    this.k = (k * PPU) / UPU;
    this.blip = !!this.game.view?.looks.far;
    if (this.blip) {
      this.bx = (p.x + s.dx - (cam.cx - cam.viewW / 2)) * PPU * k;
      this.by = (p.z - p.y - s.oy - (cam.cz - cam.viewH / 2)) * PPU * k;
    }
    this.fw = sh.fw;
    this.fh = sh.fh;
    this.cell = cellOf(sh, s.col, s.row);
    return true;
  }

  /** The pointer on one of its pixels (or beside one). */
  exact(x: number, y: number): boolean {
    if (this.blip) return Math.abs(x - this.bx) <= BLIP / 2 && Math.abs(y - this.by) <= BLIP / 2;
    const px = Math.floor((x - this.fx) / this.k + 1e-6),
      py = Math.floor((y - this.fy) / this.k + 1e-6);
    return px >= 0 && py >= 0 && px < this.fw && py < this.fh && this.cell!.mask[py * this.fw + px] === 1;
  }

  /** The pointer in its box (grown to the minimum): how far from the box's middle, or -1 outside it. */
  loose(x: number, y: number): number {
    // (a blip's minimum box: a few pixels round the icon)
    if (this.blip) return Math.abs(x - this.bx) <= BLIP / 2 + 3 && Math.abs(y - this.by) <= BLIP / 2 + 3 ? Math.hypot(x - this.bx, y - this.by) : -1;
    const c = this.cell!,
      k = this.k;
    const x0 = this.fx + c.lx0 * k,
      x1 = this.fx + c.lx1 * k,
      y0 = this.fy + c.ly0 * k,
      y1 = this.fy + c.ly1 * k;
    if (x < x0 || x >= x1 || y < y0 || y >= y1) return -1;
    return Math.hypot(x - (x0 + x1) / 2, y - (y0 + y1) / 2);
  }

  /** Its opaque box overlaps the screen rectangle. */
  overlaps(ax: number, ay: number, bx: number, by: number): boolean {
    const h = BLIP / 2;
    if (this.blip) return this.bx + h > ax && this.bx - h < bx && this.by + h > ay && this.by - h < by;
    const c = this.cell!,
      k = this.k;
    return this.fx + c.x1 * k > ax && this.fx + c.x0 * k < bx && this.fy + c.y1 * k > ay && this.fy + c.y0 * k < by;
  }

  /**
   * `b`'s art is drawn at screen (x, y): its sprite quad stands on its south edge (pixel/sprites.ts buildingModel),
   * so a unit behind that edge is hidden only where the art is opaque, not across the whole footprint and roof.
   */
  building(b: Building, x: number, y: number): boolean {
    const m = this.game.view?.look(b)?.model;
    const map = ((m?.body as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined)?.map;
    const canvas = map?.image as HTMLCanvasElement | undefined;
    // (no art to read: the footprint stands for it, as before)
    if (!m || !map || !(canvas instanceof HTMLCanvasElement)) return true;
    // the cell the texture shows (sprites.ts setCell; the texture is flipped)
    const cols = Math.round(1 / map.repeat.x),
      rows = Math.round(1 / map.repeat.y);
    const fw = canvas.width / cols,
      fh = canvas.height / rows;
    const col = Math.round(map.offset.x * cols),
      row = rows - 1 - Math.round(map.offset.y * rows);
    const cam = this.game.camera,
      k = this.game.renderer.scale;
    const r = m.root.position,
      p = m.body.position;
    // as a unit's frame is placed (place): the quad's middle, less half a frame
    const fx = (r.x + p.x - (cam.cx - cam.viewW / 2)) * PPU * k - (fw / 2) * k,
      fy = (r.z + p.z - r.y - p.y - (cam.cz - cam.viewH / 2)) * PPU * k - (fh / 2) * k;
    const px = Math.floor((x - fx) / k + 1e-6),
      py = Math.floor((y - fy) / k + 1e-6);
    if (px < 0 || py < 0 || px >= fw || py >= fh) return false;
    return cellOf({ canvas, fw, fh, ax: fw / 2, ay: fh }, col, row).solid[py * fw + px] === 1;
  }

  /** The debug overlay (`?hitboxes`): each unit's box, the minimum box dashed, the hit pixels' outline. */
  draw(ctx: CanvasRenderingContext2D, units: Iterable<Unit>, hovered: unknown) {
    ctx.save();
    ctx.lineWidth = 1;
    for (const u of units) {
      if (!this.place(u)) continue;
      const c = this.cell!,
        k = this.k;
      const x = this.fx,
        y = this.fy;
      if (x + c.lx1 * k < 0 || y + c.ly1 * k < 0 || x + c.lx0 * k > ctx.canvas.width || y + c.ly0 * k > ctx.canvas.height) continue;
      ctx.strokeStyle = u === hovered ? '#ffe14a' : u.domain === 'air' ? '#6ad0ff' : '#ff5ad0';
      ctx.fillStyle = u === hovered ? 'rgba(255,225,74,0.28)' : 'rgba(255,90,208,0.16)';
      for (let py = 0; py < this.fh; py++)
        for (let px = 0; px < this.fw; px++) if (c.mask[py * this.fw + px]) ctx.fillRect(x + px * k, y + py * k, k, k);
      ctx.strokeRect(Math.round(x + c.x0 * k) + 0.5, Math.round(y + c.y0 * k) + 0.5, (c.x1 - c.x0) * k - 1, (c.y1 - c.y0) * k - 1);
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(Math.round(x + c.lx0 * k) + 0.5, Math.round(y + c.ly0 * k) + 0.5, (c.lx1 - c.lx0) * k - 1, (c.ly1 - c.ly0) * k - 1);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}
