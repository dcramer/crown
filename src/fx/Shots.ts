/**
 * Shots in flight, drawn (presentation only; reads Combat's projectiles, never writes them): arrows, spears,
 * fireballs, thrown skulls, stones, cannon balls and casters' motes, and the shadows under the heavy ones. Every
 * shot is an instance of one batch and every shadow of another, so a volley is two draw calls, not a mesh and a
 * material an arrow. Their art is cut once into one atlas (the MiniWorld sheets' arrow, spear, fireball and axe;
 * factionFx.ts's stones and motes), held at the units' 2× texel: the shots redrawn there (public/gen/fx/shots.png,
 * tools/gen-art/shots/) are laid over ours once they load, and the trail and the shadow stay ours, doubled.
 */
import type { XYZ } from '../core/vec';
import * as THREE from 'three';
import { Pix } from '../pixel/Pix';
import { crop, sheet } from '../pixel/mw';
import { UPU as PPU } from '../render/Renderer';
// (on the units' grid, UPU: units stand at half the field's scale since 2026-12-09)
import { QuadBatch } from '../render/QuadBatch';
import { MOTE_ORDER, motePix, shotPix } from './factionFx';
import { tableOf, type Faction, type Make, type ProjectileKind } from '../core/defs';
import type { FogOfWar } from '../world/FogOfWar';

/** What the batch needs of a shot (Combat's `Projectile`). */
export interface ShotView {
  kind: ProjectileKind | 'fireball';
  pos: XYZ;
  /** How far along its flight, 0..1 (an animated shot's frame). */
  t: number;
  /** Its heading on screen, for the shots that point along their path. */
  rot: number;
  attacker: { faction: Make; kind?: string; key?: string };
}

/** A cell of the atlas: x, y, w, h in atlas pixels, and how many frames run along it. */
type Cell = [number, number, number, number, number];
const W = 128,
  H = 32;
// row 0: the 16-pixel shots; row 1: the 8-pixel ones, a mote per people, and the shadow
const ARROW: Cell = [0, 0, 16, 16, 1],
  SPEAR: Cell = [16, 0, 16, 16, 1],
  FIREBALL: Cell = [32, 0, 16, 16, 1],
  SKULL: Cell = [48, 0, 16, 16, 4],
  BOULDER: Cell = [0, 16, 8, 8, 1],
  CANNON: Cell = [8, 16, 8, 8, 1],
  MOTES = 16,
  SHADOW: Cell = [64, 16, 8, 4, 1],
  // a Lobber's shell: bronze, ley-water glowing through its seam (in row 1 past the shadow)
  SHELL: Cell = [72, 16, 8, 8, 1],
  BALL: Cell = [112, 0, 16, 16, 1],
  // (in row 1 past the shadow, a whole 16 square)
  FIRE_ARROW: Cell = [80, 16, 16, 16, 1],
  // the stroke behind an arrow or a spear, its head end at the cell's right edge
  TRAIL: Cell = [96, 16, 16, 16, 1];
/** Texels per atlas pixel: the units' generated density. */
const D = 2;
/** The cells public/gen/fx/shots.png redraws (x, y, w, h in atlas pixels, every frame and mote). */
const REDRAWN: [number, number, number, number][] = [ARROW, SPEAR, FIREBALL, BALL, FIRE_ARROW, BOULDER, CANNON, SHELL].map(([x, y, w, h]) => [x, y, w, h]);
REDRAWN.push([SKULL[0], SKULL[1], SKULL[2] * SKULL[4], SKULL[3]], [MOTES, 16, 48, 8]);
/** Where each shaft's tail is, in art pixels behind its middle: the stroke starts there. */
const TAIL = { arrow: 3, spear: 7 } as const;

const GUNS = new Set(['melee', 'ribald', 'cavalry']);
/** A Company handgun's shot (an arrow to the rules): drawn as a lead ball, and it smokes (fx/gunsmoke.ts). */
export function isGunshot(p: { kind: string; attacker: { faction: Make; key?: string } }) {
  return p.kind === 'arrow' && p.attacker.faction === 'coin' && GUNS.has(p.attacker.key ?? '');
}

function atlas(): THREE.Texture {
  const p = new Pix(W, H);
  p.blit(crop(sheet('arrow'), 16, 16, 16, 16), ARROW[0], ARROW[1]);
  p.blit(crop(sheet('spear'), 0, 0, 16, 16), SPEAR[0], SPEAR[1]);
  p.blit(crop(sheet('fireball'), 0, 0, 16, 16), FIREBALL[0], FIREBALL[1]);
  p.blit(crop(sheet('axe'), 0, 0, 64, 16), SKULL[0], SKULL[1]);
  // the Empire's Town Sentry shoots fire arrows from its bell-cote: the shaft, its head a knot of burning tow
  p.blit(crop(sheet('arrow'), 16, 16, 16, 16), FIRE_ARROW[0], FIRE_ARROW[1]);
  // (the flame wraps the head and streams back along the shaft: a block of it round the tip read as a lantern)
  for (const [x, y, c] of [[12, 8, 0xffd060], [11, 8, 0xffe070], [10, 8, 0xff8a20], [9, 8, 0xc04010], [11, 7, 0xff8a20], [12, 7, 0xc04010], [10, 7, 0xc04010], [11, 9, 0xff8a20], [10, 9, 0xc04010]] as const)
    p.set(FIRE_ARROW[0] + x, FIRE_ARROW[1] + y, c);
  p.blit(shotPix(), BOULDER[0], BOULDER[1]);
  p.blit(motePix(), MOTES, 16);
  p.ellipse(SHELL[0] + 3.5, SHELL[1] + 3.5, 3.4, 3.2, 0x3a2a18);
  p.ellipse(SHELL[0] + 3.5, SHELL[1] + 3.5, 2.6, 2.4, 0x86643a);
  p.ellipse(SHELL[0] + 3, SHELL[1] + 3, 1.6, 1.4, 0xae8a52);
  p.set(SHELL[0] + 2, SHELL[1] + 2, 0xcaa86c);
  for (let x = 1; x < 7; x++) p.set(SHELL[0] + x, SHELL[1] + 4, x === 3 || x === 4 ? 0xd4f8e6 : 0x52b088);
  // an arrow's flight as one stroke: a pale line a pixel wide off its tail, dimming and then broken toward the bow.
  // (A pale dot dropped every step and left to hang made a volley a cloud of dots.)
  for (let x = 3; x < 16; x++) if (x >= 6 || x & 1) p.set(TRAIL[0] + x, TRAIL[1] + 8, x >= 11 ? 0xc8c2b0 : x >= 6 ? 0x9a9384 : 0x726c60);
  // a lead ball with a short wake of powder smoke behind it, pointing right like the arrow
  for (let x = 0; x < 8; x++) if (x > 3 || (x + 1) % 2) p.set(BALL[0] + 3 + x, BALL[1] + 8, x < 4 ? 0x8a867e : 0xb0aca2);
  p.rect(BALL[0] + 11, BALL[1] + 7, 2, 2, 0x3a3c40);
  p.set(BALL[0] + 11, BALL[1] + 7, 0x8a9296);
  p.ellipse(SHADOW[0] + 3.5, SHADOW[1] + 1.5, 3.5, 1.6, (x, y, nx, ny) => (nx * nx + ny * ny < 0.55 || (x + y) % 2 ? 0x0a0c0a : null));
  const c = p.toCanvas(0, D);
  const t = new THREE.CanvasTexture(c);
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d')!;
    for (const [x, y, w, h] of REDRAWN) {
      g.clearRect(x * D, y * D, w * D, h * D);
      g.drawImage(img, x * D, y * D, w * D, h * D, x * D, y * D, w * D, h * D);
    }
    t.needsUpdate = true;
  };
  img.src = `${import.meta.env.BASE_URL}gen/fx/shots.png`;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

const VERT = /* glsl */ `
attribute vec4 aPos; // x, y, z; heading on screen
attribute vec4 aCell; // u0, v0, u1, v1
attribute vec2 aSize;
varying vec2 vUv;
void main() {
  float c = cos(aPos.w), s = sin(aPos.w);
  vec2 p = position.xy * aSize;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz + vec3(c * p.x - s * p.y, s * p.x + c * p.y, 0.0), 1.0);
  vUv = mix(aCell.xy, aCell.zw, uv);
}`;
const FRAG = /* glsl */ `
uniform sampler2D map;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5) discard;
  gl_FragColor = vec4(c.rgb, c.a * uOpacity);
}`;

function batch(scene: THREE.Scene, map: THREE.Texture, opacity: number, order: number) {
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: map }, uOpacity: { value: opacity } }, transparent: true, depthTest: false, depthWrite: false });
  const b = new QuadBatch(scene, mat, [
    ['aPos', 4],
    ['aCell', 4],
    ['aSize', 2],
  ]);
  b.mesh.renderOrder = order;
  return b;
}

/** Write one instance: where, which way, which cell (and frame) of the atlas, how big. */
function put(b: QuadBatch, x: number, y: number, z: number, rot: number, cell: Cell, frame: number) {
  const o = b.next() * 10,
    d = b.d;
  const [cx, cy, cw, ch] = cell;
  const u0 = (cx + frame * cw) / W;
  d[o] = x;
  d[o + 1] = y;
  d[o + 2] = z;
  d[o + 3] = rot;
  // the texture is flipped (canvas rows run down, v runs up): v0 is the cell's bottom edge
  d[o + 4] = u0;
  d[o + 5] = 1 - (cy + ch) / H;
  d[o + 6] = u0 + cw / W;
  d[o + 7] = 1 - cy / H;
  d[o + 8] = cw / PPU;
  d[o + 9] = ch / PPU;
}

/** A shot loosed by the Empire's Town Sentry (in any of its tiers). */
const sentry = (p: ShotView) => tableOf(p.attacker.faction) === 'crown' && (p.attacker.key === 'hall' || p.attacker.key === 'keep' || p.attacker.key === 'castle');

const motes = new Map<Faction, Cell>(MOTE_ORDER.map((f, i) => [f, [MOTES + i * 8, 16, 8, 8, 1]]));

export class Shots {
  private shots: QuadBatch;
  private shadows: QuadBatch;

  constructor(scene: THREE.Scene) {
    const map = atlas();
    // over the ground's effects, under the unit sprites (as the meshes they replace)
    this.shots = batch(scene, map, 1, 25);
    // on the ground under the shot, so a stone reads as in the air, not lying in the grass
    this.shadows = batch(scene, map, 0.5, -3);
  }

  /** Every shot this machine's fog shows, drawn where the sim has it this frame. */
  draw(list: readonly ShotView[], fog: FogOfWar) {
    this.shots.begin();
    this.shadows.begin();
    for (const p of list) {
      if (!fog.isVisible(p.pos.x, p.pos.z)) continue;
      const k = p.kind;
      // the Obelisk of Night's bolt is drawn as its beam (gnashFx.ts)
      if (k === 'bolt' && p.attacker.key === 'guardtower' && p.attacker.faction === 'horn' && p.attacker.kind === 'building') continue;
      const cell = isGunshot(p) ? BALL : k === 'arrow' ? (sentry(p) ? FIRE_ARROW : ARROW) : k === 'spear' ? SPEAR : k === 'fireball' ? FIREBALL : k === 'skull' ? SKULL : k === 'boulder' ? (p.attacker.faction === 'well' ? SHELL : BOULDER) : k === 'cannon' ? CANNON : k === 'bolt' ? (motes.get(tableOf(p.attacker.faction)) ?? motes.get('crown')!) : null;
      if (!cell) continue;
      const pointed = k === 'arrow' || k === 'spear';
      put(this.shots, p.pos.x, p.pos.y, p.pos.z, pointed ? p.rot : 0, cell, cell[4] > 1 ? Math.floor(p.t * 14) % cell[4] : 0);
      // the stroke trails a shaft along its heading, once it is clear of the bow (a lead ball draws its own wake)
      if (pointed && cell !== BALL && p.t > 0.08) {
        const back = (TAIL[k as 'arrow' | 'spear'] + 8) / PPU;
        put(this.shots, p.pos.x - Math.cos(p.rot) * back, p.pos.y - Math.sin(p.rot) * back, p.pos.z, p.rot, TRAIL, 0);
      }
      if (k === 'boulder' || k === 'cannon' || k === 'bolt') put(this.shadows, p.pos.x, 0.02, p.pos.z, 0, SHADOW, 0);
    }
    this.shots.finish();
    this.shadows.finish();
  }
}
