import * as THREE from 'three';
import { Pix } from '../pixel/Pix';
import { PPU } from '../render/Renderer';
import type { Faction } from '../core/defs';

/**
 * Each faction's shape language for hits and deaths, drawn as pixel strips in one atlas:
 * the Lionguard strike with four-pointed holy-gold flares and die in a rising shaft of light;
 * the Tuskborn's blows are ragged blood-fire bursts and they die in embers and ash;
 * the Thornwild's are spore puffs shot through with thorn splinters, and they die in drifting seed.
 *
 * Cells are 24×24, six frames a row. Rows 0–2 are impacts and rows 3–5 deaths, in FACTION_ROW order.
 */
const C = 24,
  COLS = 6,
  ROWS = 8;
/** Atlas row per people; the newer peoples share a drawn row until they get their own. */
export const FACTION_ROW: Record<Faction, number> = { crown: 0, horn: 1, wild: 2, well: 0, rime: 2, coin: 1 };
type Drawn = 'crown' | 'horn' | 'wild';
export const DEATH_ROW = 3;
export const IMPACT_FRAMES = 5;
export const DEATH_FRAMES = 6;
/** Row 6: the ping salute, a hand that comes up to the brow without much conviction and sags. */
export const SALUTE_ROW = 6;
export const SALUTE_FRAMES = 6;
/** Row 7: a Wardstone's dome taking a blow, a patch of hex light that opens out and fades. */
export const HEX_ROW = 7;
export const HEX_FRAMES = 5;

// palettes: muted at the rim, saturated only at the heart (docs/ART-DIRECTION.md: magic, fire, blood)
const HOLY = { white: 0xfffbe6, hi: 0xfff0b8, mid: 0xecc860, lo: 0xb8902e, rim: 0x7a5c1e };
const FIRE = { white: 0xffeab0, hi: 0xffb84a, mid: 0xe0641e, lo: 0xa82a14, rim: 0x5e1410, blood: 0x6e0e0c, ash: 0x3a302c, ash2: 0x56463e };
// pushed past the colours wanted on screen: the world grade keeps only about two thirds of the saturation
const WILD = { glint: 0xeeff96, hi: 0xa4ec2c, mid: 0x5ec01c, lo: 0x2e7a14, rim: 0x14280a, thorn: 0x2c4a16, thornHi: 0x8ac03a };

function hash(n: number) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** A four-pointed flare: rays fading from `cols[0]` at the heart to the last colour at the tip. */
function cross(p: Pix, cx: number, cy: number, len: number, cols: number[], diag = 0) {
  for (let i = 0; i <= len; i++) {
    const c = cols[Math.min(cols.length - 1, Math.floor((i / (len + 1)) * cols.length))];
    p.set(cx + i, cy, c);
    p.set(cx - i, cy, c);
    p.set(cx, cy + i, c);
    p.set(cx, cy - i, c);
  }
  for (let i = 1; i <= diag; i++) {
    const c = cols[Math.min(cols.length - 1, i + 1)];
    p.set(cx + i, cy + i, c);
    p.set(cx - i, cy + i, c);
    p.set(cx + i, cy - i, c);
    p.set(cx - i, cy - i, c);
  }
}

/** A small plus-shaped glint. */
function glint(p: Pix, x: number, y: number, c: number, core = c) {
  p.set(x, y, core);
  p.set(x + 1, y, c);
  p.set(x - 1, y, c);
  p.set(x, y + 1, c);
  p.set(x, y - 1, c);
}

/** A ragged burst: spikes of random length around a hot heart. */
function burst(p: Pix, cx: number, cy: number, r: number, seed: number, tone: (u: number) => number) {
  const spikes = 7;
  for (let y = -r - 4; y <= r + 4; y++)
    for (let x = -r - 4; x <= r + 4; x++) {
      const a = Math.atan2(y, x);
      const k = ((a / (Math.PI * 2)) * spikes + spikes) % spikes;
      const i = Math.floor(k),
        f = k - i;
      const len = r * (0.55 + 0.75 * (hash(seed + i) * (1 - f) + hash(seed + ((i + 1) % spikes)) * f) * (1 - Math.abs(f - 0.5)));
      const d = Math.hypot(x, y * 1.1);
      if (d <= len) p.set(cx + x, cy + y, tone(d / Math.max(1, len)));
    }
}

// Drawn to be shown at 1:1 (never scaled, so every art pixel is a screen pixel): a melee hit is
// about 9–11 art px across, a third of a soldier's height; a death rises at most 18 px.
const impacts: Record<Drawn, ((p: Pix, ox: number, oy: number) => void)[]> = {
  crown: [
    (p, ox, oy) => {
      cross(p, ox + 12, oy + 12, 2, [HOLY.white, HOLY.hi]);
      p.rect(ox + 11, oy + 11, 3, 3, HOLY.white);
    },
    (p, ox, oy) => {
      slash(p, ox, oy, HOLY.hi, HOLY.lo);
      cross(p, ox + 12, oy + 12, 4, [HOLY.white, HOLY.hi, HOLY.mid, HOLY.lo], 1);
    },
    (p, ox, oy) => {
      slash(p, ox, oy, HOLY.mid, HOLY.rim);
      cross(p, ox + 12, oy + 12, 4, [HOLY.hi, HOLY.mid, HOLY.lo, HOLY.rim]);
      p.set(ox + 12, oy + 12, HOLY.white);
      for (const [dx, dy] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) p.set(ox + 12 + dx, oy + 12 + dy, HOLY.lo);
    },
    (p, ox, oy) => {
      for (const [dx, dy, c] of [[-3, 2, HOLY.mid], [2, 3, HOLY.hi], [4, 0, HOLY.lo], [-1, 4, HOLY.lo]]) p.set(ox + 12 + dx, oy + 12 + dy, c);
    },
    (p, ox, oy) => {
      for (const [dx, dy] of [[-3, 4], [2, 5]]) p.set(ox + 12 + dx, oy + 12 + dy, HOLY.lo);
    },
  ],
  horn: [
    (p, ox, oy) => burst(p, ox + 12, oy + 12, 2.2, 3, (u) => (u < 0.5 ? FIRE.white : FIRE.hi)),
    (p, ox, oy) => {
      burst(p, ox + 12, oy + 12, 3.8, 11, (u) => (u < 0.3 ? FIRE.white : u < 0.55 ? FIRE.hi : u < 0.8 ? FIRE.mid : FIRE.lo));
      for (const [dx, dy] of [[-5, 2], [4, 3], [5, -2]]) p.set(ox + 12 + dx, oy + 12 + dy, FIRE.blood);
    },
    (p, ox, oy) => {
      burst(p, ox + 12, oy + 12, 2.8, 19, (u) => (u < 0.4 ? FIRE.hi : u < 0.75 ? FIRE.mid : FIRE.lo));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        p.set(ox + 12 + Math.round(Math.cos(a) * 4.5), oy + 12 + Math.round(Math.sin(a) * 4), i & 1 ? FIRE.hi : FIRE.mid);
      }
      for (const [dx, dy] of [[-5, 4], [4, 5]]) p.set(ox + 12 + dx, oy + 12 + dy, FIRE.blood);
    },
    (p, ox, oy) => {
      // embers falling away, one last fleck of blood: no dark core left behind
      for (const [dx, dy, c] of [[-4, 1, FIRE.mid], [3, 2, FIRE.hi], [-1, 4, FIRE.lo], [5, -1, FIRE.mid]]) p.set(ox + 12 + dx, oy + 12 + dy, c);
      p.set(ox + 13, oy + 18, FIRE.blood);
    },
    (p, ox, oy) => {
      p.set(ox + 8, oy + 15, FIRE.lo);
      p.set(ox + 15, oy + 16, FIRE.rim);
    },
  ],
  wild: [
    (p, ox, oy) => {
      barbs(p, ox, oy, 3, 0);
      sporeDot(p, ox + 11, oy + 11);
    },
    (p, ox, oy) => {
      barbs(p, ox, oy, 5, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.8;
        sporeDot(p, ox + 11 + Math.round(Math.cos(a) * 3.2), oy + 11 + Math.round(Math.sin(a) * 2.6));
      }
    },
    (p, ox, oy) => {
      barbs(p, ox, oy, 6, 4);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        sporeDot(p, ox + 11 + Math.round(Math.cos(a) * 4.6), oy + 10 + Math.round(Math.sin(a) * 3.8));
      }
    },
    (p, ox, oy) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.7;
        const x = ox + 12 + Math.round(Math.cos(a) * 5.5),
          y = oy + 8 + Math.round(Math.sin(a) * 4);
        if (i & 1) sporeDot(p, x, y);
        else p.set(x, y, WILD.hi);
      }
    },
    (p, ox, oy) => {
      for (const [dx, dy] of [[-5, -5], [4, -6], [6, -2]]) p.set(ox + 12 + dx, oy + 12 + dy, WILD.mid);
      p.set(ox + 11, oy + 5, WILD.glint);
    },
  ],
};

/** A short curved sword-trail through the heart of a Lionguard hit. */
function slash(p: Pix, ox: number, oy: number, c: number, tail: number) {
  const pts = [[-5, -2], [-4, -1], [-3, 0], [-2, 1], [-1, 1], [0, 2], [1, 2], [2, 2], [3, 1]];
  pts.forEach(([dx, dy], i) => p.set(ox + 12 + dx, oy + 13 + dy, i < 3 ? tail : c));
}

/** Curved thorn barbs bursting from the heart: dark green shafts with a lit edge, `from` px out. */
function barbs(p: Pix, ox: number, oy: number, len: number, from: number) {
  for (let i = 0; i < 3; i++) {
    const a0 = (i / 3) * Math.PI * 2 - 0.9 + hash(i + 5) * 0.4;
    for (let k = from; k <= len; k++) {
      const a = a0 + k * 0.16; // the barb hooks as it grows
      const x = ox + 12 + Math.round(Math.cos(a) * k),
        y = oy + 12 + Math.round(Math.sin(a) * k * 0.85);
      p.set(x, y, k === len ? WILD.thornHi : WILD.thorn);
      if (k < len - 1) p.set(x, y + 1, WILD.rim);
    }
  }
}

/** A 2×2 spore: lit corner, green body, dark underside. */
function sporeDot(p: Pix, x: number, y: number) {
  p.set(x, y, WILD.glint);
  p.set(x + 1, y, WILD.hi);
  p.set(x, y + 1, WILD.hi);
  p.set(x + 1, y + 1, WILD.mid);
  if (!p.has(x, y + 2)) p.set(x, y + 2, WILD.rim);
  if (!p.has(x + 1, y + 2)) p.set(x + 1, y + 2, WILD.rim);
}

/**
 * A Lionguard soul's beam: a line of light from the ground at y 19 up to `top`, brightest and widest
 * at the foot and thinning to a broken thread at the top, `dim` steps down the holy ramp. Never a
 * solid bar with edges: several at once in a melee read as posts.
 */
const RAMP = [HOLY.white, HOLY.hi, HOLY.mid, HOLY.lo, HOLY.rim, HOLY.rim];
function shaft(p: Pix, ox: number, oy: number, top: number, dim = 0) {
  const c = (i: number) => RAMP[Math.min(RAMP.length - 1, i + dim)];
  for (let y = top; y <= 19; y++) {
    const k = (y - top) / Math.max(1, 19 - top); // 0 at the top, 1 at the foot
    if (k > 0.7) {
      p.set(ox + 11, oy + y, c(0));
      p.set(ox + 12, oy + y, c(1));
      if (y >= 18) {
        p.set(ox + 10, oy + y, c(2));
        p.set(ox + 13, oy + y, c(3));
      }
    } else if (k > 0.35) {
      p.set(ox + 11, oy + y, c(1));
      if (y & 1) p.set(ox + 12, oy + y, c(3));
    } else if (y & 1) p.set(ox + 11 + ((y >> 1) & 1), oy + y, c(k > 0.15 ? 2 : 3));
  }
}
function halo(p: Pix, ox: number, oy: number) {
  p.ellipse(ox + 11.5, oy + 20, 5, 1.5, (x, y) => ((x + y) & 1 ? HOLY.rim : HOLY.lo));
}

// deaths: the body sits at the cell's lower middle (12, 18); everything rises from there
const deaths: Record<Drawn, ((p: Pix, ox: number, oy: number) => void)[]> = {
  crown: [
    (p, ox, oy) => {
      halo(p, ox, oy);
      p.rect(ox + 11, oy + 18, 2, 2, HOLY.white);
    },
    (p, ox, oy) => {
      halo(p, ox, oy);
      shaft(p, ox, oy, 10);
    },
    (p, ox, oy) => {
      halo(p, ox, oy);
      shaft(p, ox, oy, 3);
    },
    (p, ox, oy) => {
      shaft(p, ox, oy, 2, 1);
      p.set(ox + 8, oy + 9, HOLY.lo);
      p.set(ox + 15, oy + 12, HOLY.lo);
    },
    (p, ox, oy) => {
      // thinning out from the top down
      shaft(p, ox, oy, 7, 2);
      p.set(ox + 9, oy + 6, HOLY.rim);
    },
    (p, ox, oy) => shaft(p, ox, oy, 14, 3),
  ],
  horn: [
    (p, ox, oy) => burst(p, ox + 12, oy + 17, 3, 7, (u) => (u < 0.5 ? FIRE.hi : FIRE.mid)),
    (p, ox, oy) => embers(p, ox, oy, 0, 12, 7),
    (p, ox, oy) => embers(p, ox, oy, 4, 11, 6),
    (p, ox, oy) => embers(p, ox, oy, 8, 9, 4),
    (p, ox, oy) => embers(p, ox, oy, 11, 7, 2),
    (p, ox, oy) => embers(p, ox, oy, 14, 4, 1),
  ],
  wild: [
    (p, ox, oy) => groundThorns(p, ox, oy, 2),
    (p, ox, oy) => {
      groundThorns(p, ox, oy, 4);
      sporePuff(p, ox, oy, 15, 3, false);
    },
    (p, ox, oy) => {
      groundThorns(p, ox, oy, 3);
      sporePuff(p, ox, oy, 12, 5, false);
    },
    (p, ox, oy) => sporePuff(p, ox, oy, 9, 6, false),
    (p, ox, oy) => sporePuff(p, ox, oy, 6, 6, true),
    (p, ox, oy) => sporePuff(p, ox, oy, 3, 5, true),
  ],
};

/** A ring of thorns pushing up out of the ground around the fallen, `h` px tall. */
function groundThorns(p: Pix, ox: number, oy: number, h: number) {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const x = ox + 12 + Math.round(Math.cos(a) * 5),
      y = oy + 20 + Math.round(Math.sin(a) * 2);
    const hh = h - (i % 2);
    for (let k = 0; k < hh; k++) p.set(x, y - k, k === hh - 1 ? WILD.thornHi : WILD.thorn);
    p.set(x + 1, y, WILD.rim);
  }
}

/** A puff of spores centred at row `cy`, `r` px across-ish, dithered out when `thin`. */
function sporePuff(p: Pix, ox: number, oy: number, cy: number, r: number, thin: boolean) {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + cy * 0.3;
    const x = ox + 11 + Math.round(Math.cos(a) * r * 0.9),
      y = oy + cy + Math.round(Math.sin(a) * r * 0.45);
    if (thin && i & 1) p.set(x, y, WILD.mid);
    else sporeDot(p, x, y);
  }
  if (!thin) sporeDot(p, ox + 11, oy + cy);
}

/** Rising embers that cool to ash as they climb (`rise` px), `n` per column. */
function embers(p: Pix, ox: number, oy: number, rise: number, n: number, hot: number) {
  for (let i = 0; i < n; i++) {
    const x = ox + 12 + Math.round((hash(i + 200) - 0.5) * (8 + rise));
    const y = oy + 18 - rise - Math.round(hash(i + 210) * 6);
    const c = i < hot ? (i & 1 ? FIRE.hi : FIRE.mid) : i & 1 ? FIRE.ash2 : FIRE.ash;
    if (!p.has(x, y + 1)) p.set(x, y + 1, i < hot ? FIRE.rim : 0x1e1814);
    p.set(x, y, c);
    if (i < 3 && hot > 2) p.set(x + 1, y, FIRE.lo);
  }
}

/** A forearm from (11, 19) at `deg` (0 = level, −90 = straight up) ending in a flat hand; `lift` px higher at the peak. */
function salute(p: Pix, ox: number, oy: number, deg: number, lift: number) {
  const SKIN = 0xc8a07c,
    SKIN_DK = 0x8a6a50,
    SLEEVE = 0x5a5048,
    INK = 0x14110e;
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a),
    s = Math.sin(a);
  const x0 = ox + 10,
    y0 = oy + 21 - lift;
  const q = new Pix(C, C);
  // sleeve then hand, two pixels thick, so the whole limb gets one ink edge
  for (let k = 0; k <= 7; k++) {
    const x = x0 - ox + c * k,
      y = y0 - oy + s * k;
    const col = k < 5 ? SLEEVE : SKIN_DK;
    q.set(Math.round(x), Math.round(y), col);
    q.set(Math.round(x + 1), Math.round(y), col);
  }
  // the flat hand: a 3-wide palm and fingers carried on past the wrist, a thumb tucked under
  const hx = x0 - ox + c * 8,
    hy = y0 - oy + s * 8;
  for (let k = 0; k < 4; k++)
    for (let w = -1; w <= 1; w++) q.set(Math.round(hx + c * k - s * w), Math.round(hy + s * k + c * w), w === -1 ? SKIN_DK : SKIN);
  q.set(Math.round(hx + s * 2), Math.round(hy - c * 2), SKIN_DK);
  q.outline(INK);
  p.blit(q, ox, oy);
}

/** One small hexagon outline (5 wide, 5 tall) centred on (cx, cy). */
function hex(p: Pix, cx: number, cy: number, c: number) {
  for (const [dx, dy] of [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-2, 1], [2, 1], [-1, 2], [0, 2], [1, 2]]) p.set(cx + dx, cy + dy, c);
}
/** Frame `f` of the dome's hex flare: the struck cell, then its six neighbours, then embers of light. */
function hexes(p: Pix, ox: number, oy: number, f: number) {
  const cx = ox + 12,
    cy = oy + 12;
  const ring: [number, number][] = [[4, 0], [-4, 0], [2, -4], [-2, -4], [2, 4], [-2, 4]];
  if (f === 0) {
    hex(p, cx, cy, HOLY.white);
    p.set(cx, cy, HOLY.hi);
  } else if (f === 1) {
    hex(p, cx, cy, HOLY.hi);
    for (const [dx, dy] of ring) hex(p, cx + dx, cy + dy, HOLY.mid);
  } else if (f === 2) {
    hex(p, cx, cy, HOLY.lo);
    for (const [dx, dy] of ring) hex(p, cx + dx, cy + dy, HOLY.hi);
  } else if (f === 3) for (const [dx, dy] of ring) hex(p, cx + dx, cy + dy, HOLY.lo);
  else for (const [dx, dy] of ring) p.set(cx + dx, cy + dy - 2, HOLY.rim);
}

let atlasTex: THREE.Texture | null = null;
function atlas() {
  if (atlasTex) return atlasTex;
  const out = new Pix(C * COLS, C * ROWS);
  for (const f of ['crown', 'horn', 'wild'] as Drawn[]) {
    const r = FACTION_ROW[f];
    impacts[f].forEach((draw, i) => draw(out, i * C, r * C));
    deaths[f].forEach((draw, i) => draw(out, i * C, (DEATH_ROW + r) * C));
  }
  // the ward's hex shimmer
  for (let f = 0; f < HEX_FRAMES; f++) hexes(out, f * C, HEX_ROW * C, f);
  // the salute: forearm and flat hand over the soldier's head, rising to the brow, then sagging
  [-80, -55, -28, -38, -58, -82].forEach((deg, i) => salute(out, i * C, SALUTE_ROW * C, deg, i === 2 ? 2 : i === 3 ? 1 : 0));
  const t = new THREE.CanvasTexture(out.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  atlasTex = t;
  return t;
}

/**
 * A fixed pool of animated atlas quads: a busy melee spawns hundreds of hits a second, so nothing
 * is created per hit. The oldest effect gives up its slot when the pool is full.
 */
export class FactionSprites {
  private meshes: THREE.Mesh[] = [];
  private t: Float32Array;
  private life: Float32Array;
  private row: Uint8Array;
  private frames: Uint8Array;
  private vy: Float32Array;
  private next = 0;
  private live = 0;

  constructor(scene: THREE.Scene, private n = 96) {
    const tex = atlas();
    const geo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < n; i++) {
      const map = tex.clone();
      map.repeat.set(1 / COLS, 1 / ROWS);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, depthTest: false, depthWrite: false }));
      m.renderOrder = 12;
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      this.meshes.push(m);
    }
    this.t = new Float32Array(n);
    this.life = new Float32Array(n);
    this.row = new Uint8Array(n);
    this.frames = new Uint8Array(n);
    this.vy = new Float32Array(n);
  }

  spawn(row: number, frames: number, x: number, y: number, z: number, life: number, vy = 0, mirror = true) {
    const i = this.next;
    this.next = (i + 1) % this.n;
    const m = this.meshes[i];
    if (!m.visible) this.live++;
    m.visible = true;
    // snap to the art grid so the flare's pixels land on screen pixels
    m.position.set(Math.round(x * PPU) / PPU, Math.round(y * PPU) / PPU, z);
    // always 1:1, so each art pixel lands on one screen pixel (times the view scale)
    const s = C / PPU;
    m.scale.set(mirror && Math.random() < 0.5 ? -s : s, s, 1);
    this.t[i] = 0;
    this.life[i] = life;
    this.row[i] = row;
    this.frames[i] = frames;
    this.vy[i] = vy;
    this.setFrame(i, 0);
  }

  private setFrame(i: number, f: number) {
    const map = (this.meshes[i].material as THREE.MeshBasicMaterial).map!;
    map.offset.set(f / COLS, 1 - (this.row[i] + 1) / ROWS);
  }

  update(dt: number) {
    if (!this.live) return;
    for (let i = 0; i < this.n; i++) {
      const m = this.meshes[i];
      if (!m.visible) continue;
      const t = (this.t[i] += dt);
      if (t >= this.life[i]) {
        m.visible = false;
        this.live--;
        continue;
      }
      if (this.vy[i]) m.position.y += this.vy[i] * dt;
      this.setFrame(i, Math.min(this.frames[i] - 1, Math.floor((t / this.life[i]) * this.frames[i])));
    }
  }
}

let shotTex: THREE.Texture | null = null;
/**
 * A thrown stone (column 0, 8×8) and an iron shot (column 1, 6×6): solid, lit from the upper left,
 * ink-outlined, so a siege volley reads as weight in the air, not a hollow ring.
 */
export function shotSprite(kind: 'boulder' | 'cannon'): THREE.Mesh {
  if (!shotTex) {
    const p = new Pix(16, 8);
    // (rimmed in dark stone, not ink: at night a black-ringed grey disc read as a UI glyph over the melee)
    p.ellipse(3.5, 3.5, 3.5, 3.3, 0x3a342c);
    // (the stone a step paler: in mid-grey the night grade took it to a black disc, a hole in the picture)
    p.ellipse(3.5, 3.5, 2.6, 2.4, 0x8a8172);
    p.ellipse(3, 3, 1.8, 1.6, 0xa69d8c);
    p.set(2, 2, 0xcec5b2);
    p.set(3, 2, 0xbcb3a0);
    p.set(5, 4, 0x4a433a);
    p.set(4, 5, 0x4a433a);
    p.set(4, 3, 0x5a5248); // a crack
    p.ellipse(11.5, 3.5, 2.6, 2.6, 0x0c0c0e);
    p.ellipse(11.5, 3.5, 1.8, 1.8, 0x34363c);
    p.set(11, 3, 0x7a7e88);
    p.set(10, 2, 0x9aa0aa);
    const t = new THREE.CanvasTexture(p.toCanvas());
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace;
    shotTex = t;
  }
  const map = shotTex.clone();
  map.repeat.set(0.5, 1);
  map.offset.set(kind === 'boulder' ? 0 : 0.5, 0);
  const m = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, depthTest: false, depthWrite: false }));
  m.scale.set(8 / PPU, 8 / PPU, 1);
  m.renderOrder = 25;
  // its shadow on the ground under it (Combat keeps it there), so a shot reads as in the air and
  // not as a stone lying in the grass
  const sh = new THREE.Mesh(shotGeo, shotShadowMat);
  sh.scale.set(8 / PPU, 4 / PPU, 1);
  sh.renderOrder = -3;
  const g = new THREE.Group();
  g.add(m, sh);
  g.userData.frames = 1;
  g.userData.shadow = sh;
  return g as unknown as THREE.Mesh;
}
// a dithered oval, not the bare quad (a dark rectangle on the grass read as a pixel error)
const shotShadowMat = (() => {
  const p = new Pix(8, 4);
  p.ellipse(3.5, 1.5, 3.5, 1.6, (x, y, nx, ny) => (nx * nx + ny * ny < 0.55 || (x + y) % 2 ? 0x0a0c0a : null));
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.5, alphaTest: 0.5, depthTest: false, depthWrite: false });
})();
const shotGeo = new THREE.PlaneGeometry(1, 1);

/**
 * A caster's missile (and a ley tower's, a councillor's): a 7 px mote, white-hot at the heart and
 * cooling through its people's colour to a dark rim. It replaced a colourless drop whose flat white
 * fill, several in flight at once, stood over a melee as a cream column.
 */
const MOTE: Record<Faction, [number, number, number, number]> = {
  crown: [0xfffbe6, 0xfff0b8, 0xe0b850, 0x6a4c18],
  horn: [0xffeab0, 0xffb84a, 0xd85a1c, 0x5e1410],
  wild: [0xeeff96, 0xa4ec2c, 0x4ea818, 0x163a0c],
  well: [0xe8fffc, 0x8af0e6, 0x2aa8a4, 0x0c3c3e],
  rime: [0xf4f0ff, 0xc4caff, 0x7078d8, 0x26285e],
  coin: [0xfff4d0, 0xffd070, 0xc88020, 0x4e300e],
};
const MOTE_ORDER = Object.keys(MOTE) as Faction[];
let moteTex: THREE.Texture | null = null;
export function boltSprite(faction: Faction): THREE.Mesh {
  if (!moteTex) {
    const p = new Pix(8 * MOTE_ORDER.length, 8);
    MOTE_ORDER.forEach((f, i) => {
      const [core, hi, mid, rim] = MOTE[f];
      const x = i * 8 + 3.5;
      p.ellipse(x, 3.5, 3.2, 3.2, rim);
      p.ellipse(x, 3.5, 2.4, 2.4, mid);
      p.ellipse(x - 0.4, 3.1, 1.5, 1.5, hi);
      p.set(i * 8 + 3, 3, core);
    });
    const t = new THREE.CanvasTexture(p.toCanvas());
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace;
    moteTex = t;
  }
  const map = moteTex.clone();
  map.repeat.set(1 / MOTE_ORDER.length, 1);
  map.offset.set(Math.max(0, MOTE_ORDER.indexOf(faction)) / MOTE_ORDER.length, 0);
  const m = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, depthTest: false, depthWrite: false }));
  m.scale.set(8 / PPU, 8 / PPU, 1);
  m.renderOrder = 25;
  // its shadow on the ground under it (Combat keeps it there), so a shot reads as in the air and
  // not as a stone lying in the grass
  const sh = new THREE.Mesh(shotGeo, shotShadowMat);
  sh.scale.set(8 / PPU, 4 / PPU, 1);
  sh.renderOrder = -3;
  const g = new THREE.Group();
  g.add(m, sh);
  g.userData.frames = 1;
  g.userData.shadow = sh;
  return g as unknown as THREE.Mesh;
}
