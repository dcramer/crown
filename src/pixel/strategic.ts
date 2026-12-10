/**
 * Strategic icons, a shape per class (the Supreme Council's SupCom nod, ART-BIBLE §4): the frame says where a unit
 * fights (a square on the ground, a delta in the air, a diamond for a champion or a walking engine), the mark
 * inside what it does (a cross builds, a bar closes in, a dot shoots, a ring throws from afar, nothing for a scout).
 * The war table draws them on its parchment (ui/WarTable.ts); the battle draws them as blips at the far zooms
 * (pixel/unitBatch.ts), from the atlas here.
 */
import * as THREE from 'three';
import type { Domain, UnitDef } from '../core/defs';

export type IconFrame = 'ground' | 'air' | 'big';
export type IconMark = 'cross' | 'ring' | 'dot' | 'bar' | 'none';

const FRAMES: IconFrame[] = ['ground', 'air', 'big'];
const MARKS: IconMark[] = ['cross', 'ring', 'dot', 'bar', 'none'];

export function strategicIcon(u: { key: string; domain: Domain; def: UnitDef }): { frame: IconFrame; mark: IconMark } {
  const d = u.def;
  const frame: IconFrame = u.domain === 'air' ? 'air' : d.hero || u.key === 'colossus' || u.key === 'golem' ? 'big' : 'ground';
  const mark: IconMark = d.worker ? 'cross' : d.range >= 6 ? 'ring' : d.range >= 2 ? 'dot' : d.basic + d.piercing > 0 ? 'bar' : 'none';
  return { frame, mark };
}

/** The icon's cell in the blip atlas. */
export function iconCell(u: { key: string; domain: Domain; def: UnitDef }) {
  const { frame, mark } = strategicIcon(u);
  return FRAMES.indexOf(frame) * MARKS.length + MARKS.indexOf(mark);
}

/** A blip's side, in screen pixels (odd, so the mark has a middle pixel). */
export const BLIP = 13;
export const BLIP_CELLS = FRAMES.length * MARKS.length;

/**
 * The blips as masks, a cell per frame and mark: red where the side's colour fills it, green its outline, blue the
 * mark. The blip shader colours them per side, so one atlas serves every seat.
 */
export function blipAtlas(): THREE.Texture {
  const W = BLIP * BLIP_CELLS,
    c = document.createElement('canvas');
  c.width = W;
  c.height = BLIP;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, BLIP);
  const h = (BLIP - 1) / 2;
  FRAMES.forEach((frame, fi) => {
    const inside = (x: number, y: number) => {
      const dx = x - h,
        dy = y - h;
      if (frame === 'ground') return Math.abs(dx) <= h - 1 && Math.abs(dy) <= h - 1;
      if (frame === 'big') return Math.abs(dx) + Math.abs(dy) <= h;
      // a delta: apex up, its base two rows above the cell's foot
      return y >= 1 && y <= BLIP - 3 && Math.abs(dx) <= ((y - 1) * (h + 0.5)) / (BLIP - 4);
    };
    MARKS.forEach((mark, mi) => {
      const ox = (fi * MARKS.length + mi) * BLIP;
      // the mark sits in the frame's middle (a delta's, a row lower)
      const my = frame === 'air' ? h + 1 : h;
      for (let y = 0; y < BLIP; y++)
        for (let x = 0; x < BLIP; x++) {
          if (!inside(x, y)) continue;
          const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
          const dx = x - h,
            dy = y - my,
            d2 = dx * dx + dy * dy;
          const on =
            mark === 'cross'
              ? (Math.abs(dx) <= 2 && dy === 0) || (Math.abs(dy) <= 2 && dx === 0)
              : mark === 'ring'
                ? d2 >= 3 && d2 <= 5
                : mark === 'dot'
                  ? d2 <= 2
                  : mark === 'bar'
                    ? Math.abs(dx) <= 2 && dy === 0
                    : false;
          const o = (y * W + ox + x) * 4;
          img.data[o] = !edge && !on ? 255 : 0;
          img.data[o + 1] = edge ? 255 : 0;
          img.data[o + 2] = !edge && on ? 255 : 0;
          img.data[o + 3] = 255;
        }
    });
  });
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
