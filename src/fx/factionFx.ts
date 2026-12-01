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
  ROWS = 6;
/** Atlas row per people; the newer peoples share a drawn row until they get their own. */
export const FACTION_ROW: Record<Faction, number> = { crown: 0, horn: 1, wild: 2, well: 0, rime: 2, coin: 1 };
type Drawn = 'crown' | 'horn' | 'wild';
export const DEATH_ROW = 3;
export const IMPACT_FRAMES = 5;
export const DEATH_FRAMES = 6;

// palettes: muted at the rim, saturated only at the heart (docs/ART-DIRECTION.md: magic, fire, blood)
const HOLY = { white: 0xfffbe6, hi: 0xfff0b8, mid: 0xecc860, lo: 0xb8902e, rim: 0x7a5c1e };
const FIRE = { white: 0xffeab0, hi: 0xffb84a, mid: 0xe0641e, lo: 0xa82a14, rim: 0x5e1410, blood: 0x6e0e0c, ash: 0x3a302c, ash2: 0x56463e };
// spores glow pale against the grass and carry a dark rim, or green on green vanishes
const WILD = { glint: 0xf2ffb0, hi: 0xc6f05a, mid: 0x8ccc34, lo: 0x5e9a22, rim: 0x1c2812, thorn: 0xe8dab0, thornDk: 0x4a3420 };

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

/** A ring of `n` dots. */
function ring(p: Pix, cx: number, cy: number, r: number, n: number, c: number, skip = -1, phase = 0) {
  for (let i = 0; i < n; i++) {
    if (i === skip) continue;
    const a = (i / n) * Math.PI * 2 + phase;
    p.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.85), c);
  }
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

function blob(p: Pix, cx: number, cy: number, r: number, c: number) {
  p.ellipse(cx, cy, r, r * 0.9, c);
}

/** A spore: a pale ball with a glinting top over a dark drop shadow, so it reads on green ground. */
function spore(p: Pix, cx: number, cy: number, r: number, c: number) {
  p.ellipse(cx, cy + 1, r, r * 0.9, (x, y) => (p.has(x, y) ? null : WILD.rim));
  p.ellipse(cx, cy, r, r * 0.9, c);
  p.set(Math.round(cx - r * 0.4), Math.round(cy - r * 0.4), WILD.glint);
}

/** One pixel with a dark one under it (a mote that stays visible on grass). */
function mote(p: Pix, x: number, y: number, c: number) {
  if (!p.has(x, y + 1)) p.set(x, y + 1, WILD.rim);
  p.set(x, y, c);
}

const impacts: Record<Drawn, ((p: Pix, ox: number, oy: number) => void)[]> = {
  crown: [
    (p, ox, oy) => {
      cross(p, ox + 12, oy + 12, 4, [HOLY.white, HOLY.hi, HOLY.mid]);
      p.rect(ox + 11, oy + 11, 3, 3, HOLY.white);
    },
    (p, ox, oy) => {
      cross(p, ox + 12, oy + 12, 7, [HOLY.white, HOLY.hi, HOLY.hi, HOLY.mid, HOLY.lo], 2);
      ring(p, ox + 12, oy + 12, 4.5, 8, HOLY.mid, -1, Math.PI / 8);
    },
    (p, ox, oy) => {
      cross(p, ox + 12, oy + 12, 8, [HOLY.hi, HOLY.mid, HOLY.mid, HOLY.lo, HOLY.rim], 1);
      for (let i = 0; i < 4; i++) p.clear(ox + 12 + [3, -3, 0, 0][i], oy + 12 + [0, 0, 3, -3][i]);
      ring(p, ox + 12, oy + 12, 6.5, 12, HOLY.lo, 4);
    },
    (p, ox, oy) => {
      ring(p, ox + 12, oy + 12, 8, 10, HOLY.rim, 7, 0.3);
      for (const [dx, dy] of [[-5, -5], [5, -4], [4, 5], [-5, 4]]) glint(p, ox + 12 + dx, oy + 12 + dy, HOLY.lo, HOLY.hi);
    },
    (p, ox, oy) => {
      for (const [dx, dy] of [[-6, -7], [7, -5], [-2, 7]]) p.set(ox + 12 + dx, oy + 12 + dy, HOLY.lo);
      p.set(ox + 5, oy + 6, HOLY.mid);
    },
  ],
  horn: [
    (p, ox, oy) => burst(p, ox + 12, oy + 12, 3.5, 3, (u) => (u < 0.4 ? FIRE.white : u < 0.75 ? FIRE.hi : FIRE.mid)),
    (p, ox, oy) => {
      burst(p, ox + 12, oy + 12, 6, 11, (u) => (u < 0.25 ? FIRE.white : u < 0.5 ? FIRE.hi : u < 0.78 ? FIRE.mid : FIRE.lo));
      for (let i = 0; i < 5; i++) p.set(ox + 12 + Math.round((hash(i + 40) - 0.5) * 18), oy + 12 + Math.round((hash(i + 50) - 0.5) * 14), FIRE.blood);
    },
    (p, ox, oy) => {
      burst(p, ox + 12, oy + 12, 5, 19, (u) => (u < 0.3 ? FIRE.hi : u < 0.6 ? FIRE.mid : u < 0.85 ? FIRE.lo : FIRE.rim));
      for (let i = 0; i < 7; i++) {
        const a = hash(i + 60) * Math.PI * 2,
          d = 6 + hash(i + 70) * 4;
        p.set(ox + 12 + Math.round(Math.cos(a) * d), oy + 12 + Math.round(Math.sin(a) * d), i & 1 ? FIRE.hi : FIRE.mid);
      }
      for (let i = 0; i < 4; i++) p.set(ox + 12 + Math.round((hash(i + 41) - 0.5) * 18), oy + 14 + Math.round(hash(i + 51) * 7), FIRE.blood);
    },
    (p, ox, oy) => {
      blob(p, ox + 12, oy + 11, 3, FIRE.ash);
      p.set(ox + 12, oy + 11, FIRE.lo);
      for (let i = 0; i < 6; i++) {
        const a = hash(i + 80) * Math.PI * 2,
          d = 7 + hash(i + 90) * 3;
        p.set(ox + 12 + Math.round(Math.cos(a) * d), oy + 10 + Math.round(Math.sin(a) * d), i % 3 ? FIRE.mid : FIRE.hi);
      }
    },
    (p, ox, oy) => {
      p.set(ox + 12, oy + 8, FIRE.ash2);
      p.set(ox + 13, oy + 7, FIRE.ash);
      for (let i = 0; i < 3; i++) p.set(ox + 3 + Math.round(hash(i + 100) * 18), oy + 2 + Math.round(hash(i + 110) * 9), FIRE.mid);
    },
  ],
  wild: [
    (p, ox, oy) => {
      thorns(p, ox, oy, 4, 0);
      spore(p, ox + 12, oy + 12, 2, WILD.hi);
      p.set(ox + 12, oy + 11, WILD.glint);
    },
    (p, ox, oy) => {
      thorns(p, ox, oy, 7, 1);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.5;
        spore(p, ox + 12 + Math.cos(a) * 3.4, oy + 12 + Math.sin(a) * 2.8, 1.4, i & 1 ? WILD.mid : WILD.hi);
      }
      p.set(ox + 12, oy + 12, WILD.glint);
    },
    (p, ox, oy) => {
      thorns(p, ox, oy, 9, 4);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.2;
        spore(p, ox + 12 + Math.cos(a) * 5.5, oy + 11 + Math.sin(a) * 4.5, 0.9, i % 3 ? WILD.hi : WILD.glint);
      }
    },
    (p, ox, oy) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.6;
        glint(p, ox + 12 + Math.round(Math.cos(a) * 8), oy + 10 + Math.round(Math.sin(a) * 6.5), i % 3 ? WILD.mid : WILD.hi, WILD.glint);
      }
    },
    (p, ox, oy) => {
      for (const [dx, dy] of [[-8, -6], [6, -8], [9, 2], [-4, 6]]) p.set(ox + 12 + dx, oy + 12 + dy, WILD.hi);
    },
  ],
};

/** Thorn splinters radiating from the heart: bone-pale shafts with dark tips, `from` px out. */
function thorns(p: Pix, ox: number, oy: number, len: number, from: number) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.45 + hash(i + 5) * 0.5;
    const c = Math.cos(a),
      s = Math.sin(a) * 0.85;
    for (let k = from; k <= len; k++) {
      const x = ox + 12 + Math.round(c * k),
        y = oy + 12 + Math.round(s * k);
      if (!p.has(x, y + 1)) p.set(x, y + 1, WILD.rim);
      p.set(x, y, k >= len - 1 ? WILD.thornDk : WILD.thorn);
    }
  }
}

// deaths: the body sits at the cell's lower middle (12, 17); everything rises from there
const deaths: Record<Drawn, ((p: Pix, ox: number, oy: number) => void)[]> = {
  crown: [
    (p, ox, oy) => {
      blob(p, ox + 12, oy + 18, 2.5, HOLY.mid);
      blob(p, ox + 12, oy + 18, 1.2, HOLY.white);
    },
    (p, ox, oy) => {
      p.rect(ox + 11, oy + 9, 2, 10, HOLY.hi);
      p.rect(ox + 11, oy + 13, 2, 6, HOLY.white);
      p.rect(ox + 10, oy + 12, 1, 7, HOLY.lo);
      p.rect(ox + 13, oy + 12, 1, 7, HOLY.lo);
      ring(p, ox + 12, oy + 19, 3.5, 6, HOLY.mid);
    },
    (p, ox, oy) => {
      p.rect(ox + 11, oy + 2, 2, 18, HOLY.hi);
      p.rect(ox + 11, oy + 8, 2, 10, HOLY.white);
      p.rect(ox + 10, oy + 5, 1, 14, HOLY.mid);
      p.rect(ox + 13, oy + 5, 1, 14, HOLY.mid);
      cross(p, ox + 12, oy + 3, 3, [HOLY.white, HOLY.hi, HOLY.mid]);
      glint(p, ox + 7, oy + 12, HOLY.lo, HOLY.hi);
    },
    (p, ox, oy) => {
      p.rect(ox + 12, oy + 1, 1, 15, HOLY.mid);
      p.rect(ox + 12, oy + 4, 1, 8, HOLY.hi);
      glint(p, ox + 8, oy + 7, HOLY.lo, HOLY.hi);
      glint(p, ox + 16, oy + 10, HOLY.lo, HOLY.hi);
    },
    (p, ox, oy) => {
      p.rect(ox + 12, oy + 1, 1, 6, HOLY.lo);
      glint(p, ox + 9, oy + 3, HOLY.rim, HOLY.mid);
      p.set(ox + 16, oy + 6, HOLY.mid);
    },
    (p, ox, oy) => {
      p.set(ox + 10, oy + 1, HOLY.lo);
      p.set(ox + 15, oy + 3, HOLY.rim);
    },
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
    (p, ox, oy) => {
      for (let i = 0; i < 5; i++) spore(p, ox + 12 + Math.cos(i * 1.3) * 3, oy + 18 + Math.sin(i * 1.3) * 1.5, 1.1, i & 1 ? WILD.hi : WILD.glint);
    },
    (p, ox, oy) => seeds(p, ox, oy, 2, 0),
    (p, ox, oy) => seeds(p, ox, oy, 5, 1),
    (p, ox, oy) => seeds(p, ox, oy, 8, 2),
    (p, ox, oy) => seeds(p, ox, oy, 11, 3),
    (p, ox, oy) => seeds(p, ox, oy, 14, 4),
  ],
};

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

/** Seed tufts and leaflets drifting up and out on a sway. */
function seeds(p: Pix, ox: number, oy: number, rise: number, f: number) {
  for (let i = 0; i < 7; i++) {
    const sway = Math.round(Math.sin(f * 1.4 + i) * 1.5);
    const x = ox + 12 + Math.round((hash(i + 300) - 0.5) * (6 + rise * 1.1)) + sway;
    const y = oy + 18 - rise - Math.round(hash(i + 310) * 5);
    if (i % 3 === 0) {
      // a leaflet: two pixels on a slant
      mote(p, x, y, WILD.hi);
      mote(p, x + (f & 1 ? 1 : -1), y - 1, WILD.mid);
    } else if (f < 4 || i & 1) {
      // a seed puff: a pale glint on a dark stalk
      mote(p, x, y, i & 1 ? WILD.glint : WILD.hi);
    }
  }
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

  spawn(row: number, frames: number, x: number, y: number, z: number, life: number, scale: number, vy = 0) {
    const i = this.next;
    this.next = (i + 1) % this.n;
    const m = this.meshes[i];
    if (!m.visible) this.live++;
    m.visible = true;
    // snap to the art grid so the flare's pixels land on screen pixels
    m.position.set(Math.round(x * PPU) / PPU, Math.round(y * PPU) / PPU, z);
    const s = (C / PPU) * scale;
    m.scale.set(Math.random() < 0.5 ? -s : s, s, 1);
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
