/**
 * The selection portrait, alive: a unit's bust (src/pixel/busts.ts) where it has one, else its own
 * sprite frames, at a whole-number scale on a dim backdrop. It idles and now and then glances aside, walks while it moves, swings while it fights
 * and flashes red when struck. A building stands still with smoke (or, when badly hurt, embers)
 * rising off its roof. Everything is cut and graded once per unit type; a frame redraws only when
 * what it shows changes, and the per-frame path allocates nothing.
 */
import { crop, upscale } from './fine';
import { unitFrames } from '../pixel/sprites';
import { unitBust } from '../pixel/busts';
import { genUnit } from '../pixel/genArt';
import { TEAM_CSS } from '../pixel/palette';
import { tableOf, type Faction, type UnitKey } from '../core/defs';
import { Unit } from '../entities/Unit';
import { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import { cmdIcon, gradeCanvas } from './icons';
import { unitLook, unitVariant } from '../render/Looks';

const W = 112,
  H = 104;

interface Cut {
  /** Cells by facing (0 = south, 1 and 7 its neighbours) then column. */
  cells: Map<number, HTMLCanvasElement>;
  dx: number;
  dy: number;
  idle: number;
  walk: [number, number];
  attack: [number, number];
}

const cuts = new Map<string, Cut | null>();
const LOOK = [0, 1, 7];

/** Cut a unit's south-ish facings (idle, walk, attack) to one shared box at the portrait's scale. */
function cutUnit(f: Faction, k: UnitKey, team: number, variant: string): Cut | null {
  const id = `${f}:${k}:${team}:${variant}`;
  if (cuts.has(id)) return cuts.get(id)!;
  let out: Cut | null = null;
  try {
    // a look in generated art shows its own 2× frames, as the field does, not our 1× doll under it
    const own = genUnit(f, k, variant);
    const ours = own ? null : unitFrames(f, k, team, variant);
    const frames = own ? own.frames : ours!.frames;
    const sets = own ? own.sets : (ours!.spec.frames ?? []);
    let col = 0;
    const at: Record<string, [number, number]> = {};
    for (const s of sets) {
      at[s.action] = [col, s.n];
      col += s.n;
    }
    const idle = at.idle?.[0] ?? 0;
    const walk = at.walk ?? [idle, 1];
    const attack = at.attack ?? [idle, 1];
    const cols = [idle, ...range(walk), ...range(attack)];
    const rows = LOOK.filter((r) => frames[r]);
    // one bounding box over every cell, so the figure never jumps between frames
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1,
      y1 = -1;
    for (const r of rows)
      for (const c of cols) {
        const p = frames[r][c];
        if (!p) continue;
        for (let y = 0; y < p.h; y++)
          for (let x = 0; x < p.w; x++)
            if (p.has(x, y)) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
      }
    if (x1 < 0) throw new Error('empty');
    // centre on the standing figure, not on the reach of its swing
    const p0 = frames[0][idle];
    let ix0 = 1e9,
      ix1 = -1;
    for (let y = 0; y < p0.h; y++)
      for (let x = 0; x < p0.w; x++)
        if (p0.has(x, y)) {
          if (x < ix0) ix0 = x;
          if (x > ix1) ix1 = x;
        }
    const bw = x1 - x0 + 1,
      bh = y1 - y0 + 1;
    // the 'xl' icon rule (icons.ts): 4× of our pixels (2× of a generated look's), stepping down a whole scale until a
    // tall rider fits
    let s = own ? 2 : 4;
    // (a generated look may lose its feet rather than drop to 1×, as its icon does: specIcon.ts)
    while (s > 1 && bh * s > (H - 4) * (own ? 1.35 : 1)) s--;
    const dw = bw * s,
      dh = bh * s;
    const cells = new Map<number, HTMLCanvasElement>();
    for (const r of rows)
      for (const c of cols) {
        const p = frames[r][c];
        if (!p || cells.has(r * 64 + c)) continue;
        const src = p.toCanvas(team);
        const cell = document.createElement('canvas');
        cell.width = dw;
        cell.height = dh;
        const cx = cell.getContext('2d')!;
        cx.imageSmoothingEnabled = false;
        // through Scale2x/3x (fine.ts) like the icons, so the portrait is finer than the field
        cx.drawImage(upscale(crop(src, x0, y0, bw, bh), s), 0, 0);
        gradeCanvas(cell);
        cells.set(r * 64 + c, cell);
      }
    // stand on the ground strip (a few pixels above the floor), centred
    const mid = (ix0 + ix1) / 2 - x0;
    out = { cells, dx: Math.round(W / 2 - (mid + 0.5) * s), dy: Math.min(H - dh - 6, Math.max(0, H - dh - 6)), idle, walk, attack };
    if (dh > H - 6) out.dy = own ? 2 : H - dh;
  } catch {
    out = null;
  }
  cuts.set(id, out);
  return out;
}
const range = ([a, n]: [number, number]) => Array.from({ length: n }, (_, i) => a + i);

const backdrops = new Map<string, HTMLCanvasElement>();
/** A dim sky, a ground strip and a vignette, in 2×2 art pixels; a faint team glow behind the figure. */
function backdrop(f: Faction, team: number): HTMLCanvasElement {
  const id = f + team;
  let c = backdrops.get(id);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const sky = f === 'crown' ? [26, 30, 38] : f === 'horn' ? [36, 24, 20] : [24, 30, 22];
  const ground = f === 'horn' ? [44, 34, 26] : f === 'wild' ? [34, 40, 26] : [36, 38, 32];
  const tc = TEAM_CSS[team] ?? '#888';
  const tr = parseInt(tc.slice(1, 3), 16),
    tg = parseInt(tc.slice(3, 5), 16),
    tb = parseInt(tc.slice(5, 7), 16);
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      const u = (x + 1) / W - 0.5,
        v = (y + 1) / H - 0.55;
      const bay = (B[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16;
      const vig = Math.min(1, Math.hypot(u * 1.2, v * 1.1) * 1.5);
      // banded light from above, dithered between steps
      const lift = Math.floor((1 - y / H) * 3 + bay) / 3;
      let r = sky[0] + lift * 10,
        g = sky[1] + lift * 10,
        b = sky[2] + lift * 12;
      // the team's colour, faint, as a halo behind the figure
      const glow = Math.max(0, 1 - Math.hypot(u * 1.6, (v + 0.05) * 1.4) * 2.2);
      if (glow > bay * 0.9) {
        r += (tr - r) * 0.14;
        g += (tg - g) * 0.14;
        b += (tb - b) * 0.14;
      }
      // the ground: an earthen strip with a lit rim, dithered into the sky
      const gy = H - 22 + Math.round(Math.abs(u) * 6);
      if (y > gy || (y === gy && bay < 0.5)) {
        const k = y - gy < 4 ? 1.18 : 1 - (y - gy) / 60;
        r = ground[0] * k;
        g = ground[1] * k;
        b = ground[2] * k;
      }
      const dark = vig > 0.55 + bay * 0.35 ? 0.55 : vig > 0.4 + bay * 0.3 ? 0.78 : 1;
      ctx.fillStyle = `rgb(${r * dark | 0},${g * dark | 0},${b * dark | 0})`;
      ctx.fillRect(x, y, 2, 2);
    }
  backdrops.set(id, c);
  return c;
}

/** Building art from the xl icon, decoded once; its roof line found once for the smoke. */
const bImgs = new Map<string, { img: HTMLImageElement; top: number; left: number; right: number }>();
function buildingArt(key: string, f: Faction, team: number) {
  const url = cmdIcon('building', key, f, team as never, 'xl');
  let e = bImgs.get(url);
  if (!e) {
    const img = new Image();
    const rec = { img, top: H / 3, left: W / 3, right: (W * 2) / 3 };
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const cx = c.getContext('2d')!;
      cx.drawImage(img, 0, 0);
      const d = cx.getImageData(0, 0, W, H).data;
      for (let y = 0; y < H; y++) {
        let l = -1,
          r = -1;
        for (let x = 0; x < W; x++)
          if (d[(y * W + x) * 4 + 3]) {
            if (l < 0) l = x;
            r = x;
          }
        if (l >= 0) {
          rec.top = y;
          rec.left = l;
          rec.right = r;
          break;
        }
      }
    };
    img.src = url;
    e = rec;
    bImgs.set(url, e);
  }
  return e;
}

/** A unit's bust (src/pixel/busts.ts) through Scale3x, graded, once per type; null where it has none. */
const busts = new Map<string, HTMLCanvasElement[] | null>();
function bustCells(f: Faction, key: UnitKey, team: number, look = 0) {
  const id = `${f}:${key}:${team}:${look}`;
  let b = busts.get(id);
  if (b === undefined) {
    const frames = unitBust(f, key, team, look);
    b = frames
      ? frames.map((p) => {
          const c = upscale(p.toCanvas(team), 3);
          gradeCanvas(c);
          return c;
        })
      : null;
    busts.set(id, b);
  }
  return b;
}

export class LivePortrait {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private scratch: HTMLCanvasElement;
  private sctx: CanvasRenderingContext2D;
  private e: Entity | null = null;
  private t = 0;
  private hp = 0;
  private flash = 0;
  private lookRow = 0;
  private lookT = 3;
  private drawn = -1;
  private stateKey = 0;
  /** The Company man's look (a string each time it's worked out), refreshed twice a second, not every frame. */
  private variant = '';
  private variantT = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.scratch = document.createElement('canvas');
    this.scratch.width = W;
    this.scratch.height = H;
    this.sctx = this.scratch.getContext('2d')!;
    this.sctx.imageSmoothingEnabled = false;
  }

  /** Show an entity (or keep showing it); cheap to call every refresh. */
  show(e: Entity) {
    if (e === this.e) return;
    this.e = e;
    this.hp = e.hp;
    this.flash = 0;
    this.lookRow = 0;
    this.lookT = 2 + Math.random() * 3;
    this.variantT = 0;
    this.drawn = -1;
  }

  update(dt: number) {
    const e = this.e;
    if (!e || !this.canvas.isConnected) return;
    this.t += dt;
    if (e.hp < this.hp - 0.5) this.flash = 0.2;
    this.hp = e.hp;
    if (this.flash > 0) this.flash -= dt;
    const fl = this.flash > 0 ? 1 : 0;
    if (e instanceof Unit) this.drawUnit(e, dt, fl);
    else if (e instanceof Building) this.drawBuilding(e, fl);
  }

  private drawUnit(u: Unit, dt: number, fl: number) {
    const look = unitLook(u);
    // a Company man is the man the field draws (m0..m4, the gun, the camp's load), standing: not pinned, rising or in cover
    if ((this.variantT -= dt) <= 0) {
      this.variantT = 0.5;
      this.variant = u.faction === 'coin' ? unitVariant(u).replace(/^(m\d+)[pkc]$/, '$1') : look ? String(look) : '';
    }
    const variant = this.variant;
    // a look in generated art is itself, as its icon is (IDENTITY.md §6): the doll's bust was a second, coarser design
    const bust = genUnit(tableOf(u.faction), u.key as UnitKey, variant) ? null : bustCells(tableOf(u.faction), u.key as UnitKey, u.team, look);
    if (bust) return this.drawBust(u, bust, fl);
    const cut = cutUnit(tableOf(u.faction), u.key as UnitKey, u.team, variant);
    if (!cut) return this.drawStatic(u, fl);
    const a = u.anim;
    let row = 0,
      col = cut.idle;
    if (a.attack >= 0 && !u.dead) col = cut.attack[0] + Math.min(cut.attack[1] - 1, Math.floor(a.attack * cut.attack[1]));
    else if (a.moving) col = cut.walk[0] + (Math.floor(this.t * 7) % cut.walk[1]);
    else {
      // an idle soldier glances aside now and then
      this.lookT -= dt;
      if (this.lookT <= 0) {
        this.lookRow = this.lookRow ? 0 : LOOK[1 + ((Math.random() * 2) | 0)];
        this.lookT = this.lookRow ? 0.9 + Math.random() * 0.6 : 3 + Math.random() * 4;
      }
      row = this.lookRow;
    }
    let cell = cut.cells.get(row * 64 + col);
    if (!cell) cell = cut.cells.get(col) ?? cut.cells.get(cut.idle)!;
    const key = row * 4096 + col * 8 + fl * 2;
    if (this.drawn === u.id * 2 && key === this.stateKey) return;
    this.drawn = u.id * 2;
    this.stateKey = key;
    const ctx = this.ctx;
    ctx.drawImage(backdrop(tableOf(u.faction), u.team), 0, 0);
    this.blit(cell, cut.dx, cut.dy, fl);
  }

  /**
   * Head and shoulders, seated on the frame's floor: it breathes slowly at rest and quicker on the
   * march, and jolts a pixel or two with each blow it strikes.
   */
  private drawBust(u: Unit, cells: HTMLCanvasElement[], fl: number) {
    const a = u.anim;
    const fighting = a.attack >= 0 && !u.dead;
    const frame = Math.floor(this.t / (a.moving || fighting ? 0.32 : 1.1)) % cells.length;
    const jolt = fighting ? (a.attack < 0.35 ? 3 : a.attack < 0.6 ? -3 : 0) : 0;
    const key = frame * 64 + (jolt + 8) * 2 + fl;
    if (this.drawn === u.id * 2 && key === this.stateKey) return;
    this.drawn = u.id * 2;
    this.stateKey = key;
    const c = cells[frame];
    this.ctx.drawImage(backdrop(tableOf(u.faction), u.team), 0, 0);
    this.blit(c, ((W - c.width) >> 1) + jolt, H - c.height, fl);
  }

  private drawStatic(e: Entity, fl: number) {
    if (this.drawn === e.id * 2 && this.stateKey === fl) return;
    const u = e as Unit;
    const art = buildingArt(u.key, tableOf(u.faction), u.team);
    if (!art.img.complete) return;
    this.drawn = e.id * 2;
    this.stateKey = fl;
    this.ctx.drawImage(backdrop(tableOf(u.faction), u.team), 0, 0);
    this.blit(art.img, 0, 0, fl);
  }

  private drawBuilding(b: Building, fl: number) {
    const art = buildingArt(b.key, tableOf(b.faction), b.team);
    if (!art.img.complete) return;
    const hurt = b.hp / b.maxHp < 0.5 && b.built;
    const step = Math.floor(this.t * (hurt ? 8 : 4));
    const key = step * 4 + fl * 2 + (b.built ? 1 : 0);
    if (this.drawn === b.id * 2 + 1 && key === this.stateKey) return;
    this.drawn = b.id * 2 + 1;
    this.stateKey = key;
    const ctx = this.ctx;
    ctx.drawImage(backdrop(tableOf(b.faction), b.team), 0, 0);
    this.blit(art.img, 0, 0, fl);
    if (b.key === 'goldmine' || b.key === 'leystone') return;
    // three wisps rising from the roof line in 2×2 art pixels: smoke when whole, embers when burning,
    // builders' dust while it goes up
    const cx = (art.left + art.right) >> 1;
    for (let i = 0; i < 3; i++) {
      const life = 12;
      const ph = (step + i * 4) % life;
      const x = cx + ((i - 1) * 10) + Math.round(Math.sin((step + i * 7) * 0.5) * 2) * 2 + Math.round(ph * 0.6) * 2;
      const y = art.top + 6 - ph * (hurt ? 3 : 2) * 2;
      if (y < 2) continue;
      const fade = ph / life;
      ctx.fillStyle = hurt ? (fade < 0.4 ? '#e8a040' : '#a04020') : !b.built ? '#8a7a60' : fade < 0.5 ? '#8c8880' : '#5e5c58';
      const sz = hurt ? 2 : fade < 0.5 ? 4 : 2;
      ctx.fillRect(x & ~1, y & ~1, sz, sz);
    }
  }

  private blit(src: CanvasImageSource, x: number, y: number, fl: number) {
    if (!fl) {
      this.ctx.drawImage(src, x, y);
      return;
    }
    // struck: the figure flashes blood red for a few frames (tinted off to the side, never the backdrop)
    const s = this.sctx;
    s.globalCompositeOperation = 'source-over';
    s.clearRect(0, 0, W, H);
    s.drawImage(src, x, y);
    s.globalCompositeOperation = 'source-atop';
    s.fillStyle = 'rgba(190,30,20,0.55)';
    s.fillRect(0, 0, W, H);
    s.globalCompositeOperation = 'source-over';
    this.ctx.drawImage(this.scratch, 0, 0);
  }
}
