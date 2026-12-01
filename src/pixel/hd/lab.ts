/**
 * The HD pilot page (?hd): the Halberdier baked from 3D at HD_PPU beside today's pixel sprite, both at the
 * size they'd show on a 1080p screen (the pixel art at the renderer's 2x), on a strip of ground colour,
 * plus the full HD sheet (eight headings by idle, walk, attack, die).
 */
import { bake, HD_PPU } from './bake';
import { halberdier } from './halberdier';
import { marauder } from './marauder';
import type { Pose } from './kit';
import { unitFrames } from '../sprites';

const POSES: Pose[] = [{ act: 'idle' }, ...[0, 1, 2, 3].map((f) => ({ act: 'walk', f }) as Pose), ...[0, 1, 2].map((f) => ({ act: 'attack', f }) as Pose), ...[0, 1, 2].map((f) => ({ act: 'die', f }) as Pose)];

export function hdLab(app: HTMLElement) {
  app.innerHTML = '';
  app.style.cssText = 'background:#5a6a46;padding:16px;font:12px monospace;color:#ddd;overflow:auto;height:100vh;box-sizing:border-box';
  const row = (label: string) => {
    const d = document.createElement('div');
    d.style.cssText = 'display:flex;gap:10px;align-items:flex-end;margin:8px 0';
    const l = document.createElement('div');
    l.textContent = label;
    l.style.width = '120px';
    d.appendChild(l);
    app.appendChild(d);
    return d;
  };
  // side by side at screen size: today's sprite at the renderer's 2x, the HD bake at 1:1 (HD_PPU = 4x the
  // art's PPU, so half again the size of a 2x pixel sprite... both stand at the same world height)
  for (const team of [0, 1]) {
    const cmp = row(`team ${team}: now / HD`);
    const old = unitFrames('crown', 'melee', team).frames;
    for (const dir of [0, 1, 2, 3, 4]) {
      const px = old[dir][0];
      const c = px.toCanvas(team);
      const s = document.createElement('canvas');
      s.width = c.width * 2;
      s.height = c.height * 2;
      const g = s.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(c, 0, 0, s.width, s.height);
      cmp.appendChild(s);
    }
    for (const dir of [0, 1, 2, 3, 4]) {
      const f = bake(halberdier(team, { act: 'idle' }), (dir * Math.PI) / 4, 2.4, 3.2);
      // shown at 1080p's scale: HD_PPU art pixels per world unit drawn at 16 screen px per unit (2x of PPU 8)
      const s = document.createElement('canvas');
      s.width = (f.canvas.width * 16) / HD_PPU;
      s.height = (f.canvas.height * 16) / HD_PPU;
      const g = s.getContext('2d')!;
      g.imageSmoothingEnabled = true;
      g.drawImage(f.canvas, 0, 0, s.width, s.height);
      cmp.appendChild(s);
    }
  }
  // the two peoples side by side at 1080p's scale and zoomed: pixel Halberdier and Marauder, then HD
  for (const zoom of [16, 24, 32]) {
    const z = row(`both @${zoom}`);
    for (const [f, k, mk] of [['crown', 'melee', halberdier], ['horn', 'melee', marauder]] as const) {
      const c = unitFrames(f, k, f === 'crown' ? 0 : 1).frames[1][0].toCanvas(f === 'crown' ? 0 : 1);
      const s2 = document.createElement('canvas');
      s2.width = (c.width * zoom) / 8;
      s2.height = (c.height * zoom) / 8;
      const g = s2.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(c, 0, 0, s2.width, s2.height);
      z.appendChild(s2);
      const hd = bake(mk(f === 'crown' ? 0 : 1, { act: 'idle' }), Math.PI / 4, 2.4, 3.2);
      const s3 = document.createElement('canvas');
      s3.width = (hd.canvas.width * zoom) / HD_PPU;
      s3.height = (hd.canvas.height * zoom) / HD_PPU;
      const g3 = s3.getContext('2d')!;
      g3.imageSmoothingEnabled = true;
      g3.drawImage(hd.canvas, 0, 0, s3.width, s3.height);
      z.appendChild(s3);
    }
  }
  // zoomed in: the same unit at 24 and 32 screen px per world unit (1.5x and 2x today's view), the pixel
  // sprite scaled with nearest neighbour, the HD bake drawn at its own density
  for (const zoom of [24, 32]) {
    const z = row(`zoom ${zoom}px/unit`);
    const old = unitFrames('crown', 'melee', 1).frames;
    for (const dir of [0, 1, 2]) {
      const c = old[dir][0].toCanvas(1);
      const s2 = document.createElement('canvas');
      s2.width = (c.width * zoom) / 8;
      s2.height = (c.height * zoom) / 8;
      const g = s2.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(c, 0, 0, s2.width, s2.height);
      z.appendChild(s2);
    }
    for (const dir of [0, 1, 2]) {
      const f = bake(halberdier(1, { act: 'idle' }), (dir * Math.PI) / 4, 2.4, 3.2);
      const s2 = document.createElement('canvas');
      s2.width = (f.canvas.width * zoom) / HD_PPU;
      s2.height = (f.canvas.height * zoom) / HD_PPU;
      const g = s2.getContext('2d')!;
      g.imageSmoothingEnabled = true;
      g.drawImage(f.canvas, 0, 0, s2.width, s2.height);
      z.appendChild(s2);
    }
  }
  // the full HD sheet at 1:1
  for (let dir = 0; dir < 8; dir++) {
    const r = row(`dir ${dir}`);
    for (const p of POSES) r.appendChild(bake(halberdier(dir % 2, p), (dir * Math.PI) / 4, 2.4, 3.2).canvas);
    for (const p of POSES.slice(0, 5)) r.appendChild(bake(marauder(1 - (dir % 2), p), (dir * Math.PI) / 4, 2.4, 3.2).canvas);
  }
}
