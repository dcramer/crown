/**
 * Bake-off route B gallery (?gallery=hd): the 16 px-per-unit Halberdier's atlas for both sides, beside
 * today's sprite, both drawn at 24 screen px per world unit (game scale 3). `window.hiAtlases` holds the
 * atlases as data URLs for tools/hires/export.mjs.
 */
import { HALB_SPEC, MAR_SPEC } from './units';
import { hiFrames, HI_COLS, HI_CELL, HI_PPU } from './figure';
import { unitFrames } from '../sprites';
import type { Pix } from '../Pix';

function atlas(frames: Pix[][], team: number): HTMLCanvasElement {
  const cw = frames[0][0].w,
    ch = frames[0][0].h;
  const c = document.createElement('canvas');
  c.width = cw * frames[0].length;
  c.height = ch * frames.length;
  const g = c.getContext('2d')!;
  frames.forEach((row, j) => row.forEach((p, i) => g.drawImage(p.toCanvas(team), i * cw, j * ch)));
  return c;
}

export function hiresLab(app: HTMLElement) {
  app.innerHTML = '';
  app.style.cssText = 'background:#566a44;padding:12px;font:12px monospace;color:#eee';
  const out: Record<string, string> = {};
  for (const [key, spec] of Object.entries({ halb: HALB_SPEC, mar: MAR_SPEC })) {
    for (const team of [0, 1]) {
      const a = atlas(hiFrames(spec, team), team);
      out[`${key}-t${team}`] = a.toDataURL();
      const l = document.createElement('div');
      l.textContent = `${key} team ${team}: atlas at 1:1 (${HI_PPU} px/unit) and at 24 screen px/unit (1.5x), beside today's sprite at 24 px/unit (3x)`;
      app.appendChild(l);
      app.appendChild(a);
      const big = document.createElement('canvas');
      big.width = a.width * 1.5;
      big.height = a.height * 1.5;
      const g = big.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(a, 0, 0, big.width, big.height);
      app.appendChild(document.createElement('br'));
      app.appendChild(big);
      const old = unitFrames(key === 'halb' ? 'crown' : 'horn', 'melee', team).frames;
      const today = document.createElement('canvas');
      const w0 = old[0][0].w,
        h0 = old[0][0].h;
      today.width = w0 * 3 * 8;
      today.height = h0 * 3;
      const t = today.getContext('2d')!;
      t.imageSmoothingEnabled = false;
      for (let dir = 0; dir < 8; dir++) t.drawImage(old[dir][0].toCanvas(team), dir * w0 * 3, 0, w0 * 3, h0 * 3);
      app.appendChild(document.createElement('br'));
      app.appendChild(today);
      app.appendChild(document.createElement('br'));
    }
  }
  (window as unknown as { hiAtlases: unknown }).hiAtlases = { atlases: out, meta: { ppu: HI_PPU, cell: HI_CELL, cols: HI_COLS } };
}
