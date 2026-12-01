/**
 * Bake-off route A (docs/art-audit/bakeoff/): Tripo-generated, auto-rigged GLBs baked through the game's
 * oblique projection (as the HD pilot's bake.ts, in git at 2d20835) into (a) a straight 32 px/unit sprite and (b) a stylised pixel-art sprite
 * (24 or 12 px/unit, the game's palette, its selective outline and rim). A trial, not wired into the game:
 * index.html here loads it, and bake.mjs saves its atlases. Kept out of src/: route A lost the bake-off, so the game carries none of it.
 *
 * Team colour: Tripo paints the tabard (kilt) plain off-white; a mask pass marks off-white texels on the
 * torso and hips (by skin weight, so tusks, steel and the weapon stay out), and the 2D pass swaps them for
 * the side's ramp by brightness, so one bake recolours to any side.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { P, TEAM_RAMPS, rgb } from '../../src/pixel/palette';

const RAW = 96; // px per world unit rendered (3x of 32, 4x of 24, 8x of 12)
const SUN = new THREE.Vector3(-0.5, 0.85, 0.28).normalize();
/** Light scale over bake.ts's rig: the painted texture carries its own shading, so the light is gentler on contrast but brighter. */
export const LIGHT = { gain: 2.3 };
const TORSO = /^(pelvis|spine_0\d|thigh_[lr]|thigh_twist_0\d_[lr])$/;

export interface TripoUnit {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  clips: Record<string, THREE.AnimationClip>;
  color: THREE.Material;
  mask: THREE.Material;
  mesh: THREE.SkinnedMesh;
  /** The hand gripping the weapon, and its rotation in the T-pose the model was made in. */
  hand: THREE.Bone;
  handBind: THREE.Quaternion;
  /** The weapon's long axis in the bind pose (root space), pointing to the blade. */
  weaponAxis: THREE.Vector3;
  /** The gripping fingers in the bind pose: the weapon is skinned to them, so they stay closed on it. */
  grip: [THREE.Object3D, THREE.Quaternion, THREE.Vector3][];
  /** The skeleton's root bone, and where the hips stand in the bind pose: the walk clip travels, the bake stands still. */
  rootBone: THREE.Bone;
  hips: THREE.Bone;
  hipsBind: THREE.Vector3;
}

export async function loadUnit(url: string, height: number, hand: 'hand_l' | 'hand_r'): Promise<TripoUnit> {
  const gltf = await new GLTFLoader().loadAsync(url);
  let mesh: THREE.SkinnedMesh | null = null;
  gltf.scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
  });
  if (!mesh) throw new Error('no skinned mesh in ' + url);
  const m = mesh as THREE.SkinnedMesh;
  const src = m.material as THREE.MeshStandardMaterial;
  const map = src.map!;
  // the bake writes straight to the canvas (as bake.ts): read the painted texture as display values
  map.colorSpace = THREE.NoColorSpace;
  map.needsUpdate = true;
  const color = new THREE.MeshLambertMaterial({ map });
  const mask = new THREE.MeshBasicMaterial({ map });
  mask.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float tm;\nvarying float vTm;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTm = tm;');
    s.fragmentShader =
      'varying float vTm;\n' +
      s.fragmentShader.replace(
        '#include <dithering_fragment>',
        `{ vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
           float sat = (mx - mn) / max(mx, 1e-3), lum = dot(c, vec3(0.3, 0.59, 0.11));
           float w = smoothstep(0.40, 0.52, lum) * (1.0 - smoothstep(0.16, 0.26, sat));
           gl_FragColor = vec4(vec3(clamp(vTm, 0.0, 1.0) * w), 1.0); }`,
      );
  };
  // per vertex: how much of it the torso and hips carry
  const g = m.geometry;
  const ji = g.getAttribute('skinIndex'),
    jw = g.getAttribute('skinWeight');
  const torso = m.skeleton.bones.map((b) => TORSO.test(b.name));
  const tm = new Float32Array(ji.count);
  for (let i = 0; i < ji.count; i++) {
    let s = 0;
    for (let k = 0; k < 4; k++) if (torso[ji.getComponent(i, k)]) s += jw.getComponent(i, k);
    tm[i] = s > 0.5 ? 1 : 0;
  }
  g.setAttribute('tm', new THREE.BufferAttribute(tm, 1));
  m.material = color;
  m.frustumCulled = false;

  const box = new THREE.Box3().setFromObject(gltf.scene);
  const root = new THREE.Group();
  root.add(gltf.scene);
  root.scale.setScalar(height / (box.max.y - box.min.y));
  gltf.scene.position.y = -box.min.y;
  const clips: Record<string, THREE.AnimationClip> = {};
  for (const c of gltf.animations) clips[c.name] = c;
  root.updateMatrixWorld(true);
  const bone = m.skeleton.bones.find((b) => b.name === hand)!;
  const hips = m.skeleton.bones.find((b) => b.name === 'pelvis')!;
  // the weapon: vertices the hand and its fingers carry that lie well away from it; its axis is their principal direction
  const handAt = bone.getWorldPosition(new THREE.Vector3());
  const inHand = new Set<number>();
  bone.traverse((b) => inHand.add(m.skeleton.bones.indexOf(b as THREE.Bone)));
  const pos = g.getAttribute('position');
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (inHand.has(ji.getComponent(i, k))) w += jw.getComponent(i, k);
    if (w < 0.6) continue;
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
    if (v.distanceTo(handAt) > 0.25 * height) pts.push(v.sub(handAt));
  }
  let axis = new THREE.Vector3(0, 1, 0);
  for (let it = 0; it < 20; it++) {
    const n = new THREE.Vector3();
    for (const v of pts) n.addScaledVector(v, v.dot(axis));
    if (n.lengthSq() > 0) axis = n.normalize();
  }
  // the concepts hold the blade up in the T-pose
  if (axis.y < 0) axis.negate();
  console.log(url, 'weapon verts', pts.length, 'axis', axis.toArray().map((x) => x.toFixed(2)).join(','));
  return {
    root,
    mixer: new THREE.AnimationMixer(gltf.scene),
    clips,
    color,
    mask,
    mesh: m,
    hand: bone,
    handBind: bone.getWorldQuaternion(new THREE.Quaternion()),
    rootBone: m.skeleton.bones[0],
    hips,
    hipsBind: hips.getWorldPosition(new THREE.Vector3()),
    weaponAxis: axis,
    grip: bone.children.flatMap((c) => {
      const all: [THREE.Object3D, THREE.Quaternion, THREE.Vector3][] = [];
      c.traverse((b) => all.push([b, b.quaternion.clone(), b.position.clone()]));
      return all;
    }),
  };
}

/**
 * Tripo's presets assume empty hands: a weapon gripped upright in the T-pose swings flat (and into the ground)
 * once the arm drops, and the fingers it is skinned to curl it about. Close the fingers as in the T-pose, turn
 * the wrist so the weapon is carried `tilt` radians forward of upright, and slide it `slide` world units up
 * through the fist (the concept's grip is high on the shaft, so the butt would stand in the ground).
 */
export function carry(u: TripoUnit, tilt: number, slide: number) {
  for (const [b, q, p] of u.grip) {
    b.quaternion.copy(q);
    b.position.copy(p);
  }
  u.root.updateMatrixWorld(true);
  const now = u.hand.getWorldQuaternion(new THREE.Quaternion());
  const dir = u.weaponAxis.clone().applyQuaternion(u.handBind.clone().invert()).applyQuaternion(now);
  // forward of upright, and a little out from the body so it shows when he faces the camera
  const out = u.hand.name.endsWith('_r') ? -0.3 : 0.3;
  const want = new THREE.Vector3(out, Math.cos(tilt), Math.sin(tilt)).normalize();
  const d = new THREE.Quaternion().setFromUnitVectors(dir.normalize(), want);
  const parent = u.hand.parent!.getWorldQuaternion(new THREE.Quaternion());
  u.hand.quaternion.copy(parent.invert().multiply(d).multiply(now));
  u.root.updateMatrixWorld(true);
  const at = u.hand.getWorldPosition(new THREE.Vector3());
  const shift = u.hand.worldToLocal(at.addScaledVector(want, slide));
  for (const c of u.hand.children) c.position.add(shift);
  u.root.updateMatrixWorld(true);
}

/** Pose at `t` seconds into `clip`. */
export function pose(u: TripoUnit, clip: string, t: number) {
  u.mixer.stopAllAction();
  const a = u.mixer.clipAction(u.clips[clip]);
  a.reset().play();
  u.mixer.setTime(t);
  u.root.updateMatrixWorld(true);
  // keep the bob, drop the travel: shift the root bone so the hips stand over their bind spot
  const d = u.hips.getWorldPosition(new THREE.Vector3()).sub(u.hipsBind);
  d.y = 0;
  d.applyMatrix3(new THREE.Matrix3().setFromMatrix4(u.rootBone.parent!.matrixWorld.clone().invert()));
  u.rootBone.position.sub(d);
  u.root.updateMatrixWorld(true);
}

let gl: THREE.WebGLRenderer | null = null;

/** Straight RGBA bytes at RAW px/unit (top row first), `w`×`h` world units with the feet `foot` above the bottom. */
function render(u: TripoUnit, heading: number, w: number, h: number, foot: number, pass: 'color' | 'mask'): Uint8Array {
  const W = Math.round(w * RAW),
    H = Math.round(h * RAW);
  if (!gl) {
    gl = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
    gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    gl.setPixelRatio(1);
  }
  gl.setSize(W, H, false);
  gl.setClearColor(0x000000, 0);
  u.mesh.material = pass === 'color' ? u.color : u.mask;
  // bake.ts's light: a cool sky, a dark ground, a warm low sun from the upper left, a cool rim from behind
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xb8c0c8, 0x2a241c, 1.3 * LIGHT.gain));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4 * LIGHT.gain);
  sun.position.copy(SUN);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xa8b8d0, 1.1 * LIGHT.gain);
  rim.position.set(0.6, 0.7, -0.8);
  scene.add(rim);
  const pivot = new THREE.Group();
  pivot.rotation.y = heading;
  pivot.add(u.root);
  scene.add(pivot);
  // the oblique projection, as bake.ts: screen y = world y - world z
  const cam = new THREE.Camera();
  const yc = h / 2 - foot,
    D = 20;
  cam.projectionMatrix.set(2 / w, 0, 0, 0, 0, 2 / h, -2 / h, -yc * (2 / h), 0, 0, -1 / D, 0, 0, 0, 0, 1);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.matrixWorldInverse.identity();
  scene.updateMatrixWorld(true);
  gl.render(scene, cam);
  pivot.remove(u.root);
  const buf = new Uint8Array(W * H * 4),
    out = new Uint8Array(W * H * 4);
  const ctx = gl.getContext();
  ctx.readPixels(0, 0, W, H, ctx.RGBA, ctx.UNSIGNED_BYTE, buf);
  for (let y = 0; y < H; y++) out.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  return out;
}

/** Alpha-weighted box filter by `k`; RGB 0..255, alpha 0..1. */
function down(src: Uint8Array, W: number, H: number, k: number) {
  const w = W / k,
    h = H / k;
  const out = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let j = 0; j < k; j++)
        for (let i = 0; i < k; i++) {
          const o = ((y * k + j) * W + x * k + i) * 4,
            al = src[o + 3] / 255;
          r += src[o] * al;
          g += src[o + 1] * al;
          b += src[o + 2] * al;
          a += al;
        }
      const o = (y * w + x) * 4;
      if (a) {
        out[o] = r / a;
        out[o + 1] = g / a;
        out[o + 2] = b / a;
      }
      out[o + 3] = a / (k * k);
    }
  return { px: out, w, h };
}

const lum = (r: number, g: number, b: number) => 0.3 * r + 0.59 * g + 0.11 * b;

/**
 * A value lift after the light: Tripo paints grim, dark textures, and the pixel units stand a step above
 * the land before the screen's grade (sprites.ts UNIT_LIFT), so the bakes are lifted to the pixel sprites'
 * median value (measured against today's sprites in the bake-off scene).
 */
export const LIFT = { gamma: 0.7, sat: 1.4 };
function lifted<T extends { px: Float32Array }>(c: T): T {
  const k = LIFT.gamma;
  for (let i = 0; i < c.px.length; i += 4) {
    for (let j = 0; j < 3; j++) c.px[i + j] = 255 * Math.pow(c.px[i + j] / 255, k);
    // and more colour: the palette art is painted to survive the screen's desaturating grade; Tripo's isn't
    const L = lum(c.px[i], c.px[i + 1], c.px[i + 2]);
    for (let j = 0; j < 3; j++) c.px[i + j] = Math.max(0, Math.min(255, L + (c.px[i + j] - L) * LIFT.sat));
  }
  return c;
}

/** The side's ramp at a 0..1 brightness, interpolated (straight) or stepped (pixel). */
function teamAt(team: number, v: number, stepped: boolean): [number, number, number] {
  const r = TEAM_RAMPS[team];
  const f = Math.max(0, Math.min(0.9999, v)) * (stepped ? r.length : r.length - 1);
  const i = Math.floor(f);
  if (stepped) return rgb(r[i]);
  const a = rgb(r[i]),
    b = rgb(r[Math.min(r.length - 1, i + 1)]),
    t = f - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
/** Off-white cloth, lit, to a 0..1 brightness on the team ramp. */
const clothV = (l: number) => (l - 30) / 190;

function toCanvas(px: Uint8ClampedArray<ArrayBuffer>, w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.putImageData(new ImageData(px, w, h), 0, 0);
  return c;
}

/** (a) Straight: 32 px/unit, smooth edges, team cloth recoloured, bake.ts's soft dark ring. */
function straight(col: Uint8Array, msk: Uint8Array, W: number, H: number, team: number) {
  const k = RAW / 32;
  const c = lifted(down(col, W, H, k)),
    m = down(msk, W, H, k);
  const out = new Uint8ClampedArray(c.w * c.h * 4);
  for (let i = 0; i < c.w * c.h; i++) {
    const o = i * 4;
    let r = c.px[o],
      g = c.px[o + 1],
      b = c.px[o + 2];
    const t = m.px[o] / 255;
    if (t > 0) {
      const tc = teamAt(team, clothV(lum(r, g, b)), false);
      r += (tc[0] - r) * t;
      g += (tc[1] - g) * t;
      b += (tc[2] - b) * t;
    }
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = c.px[o + 3] * 255;
  }
  softRing(out, c.w, c.h);
  return toCanvas(out, c.w, c.h);
}

/** bake.ts's outline: a soft dark ring one pixel outside the silhouette. */
function softRing(px: Uint8ClampedArray<ArrayBuffer>, W: number, H: number) {
  const a0 = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) a0[i] = px[i * 4 + 3];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (a0[i] > 200) continue;
      let m = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx,
          yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H) m = Math.max(m, a0[yy * W + xx]);
      }
      if (m < 128) continue;
      const k = (m / 255) * 0.85,
        o = i * 4,
        a = px[o + 3] / 255,
        na = a + k * (1 - a);
      px[o] = (px[o] * a + 0x1c * k * (1 - a)) / na;
      px[o + 1] = (px[o + 1] * a + 0x17 * k * (1 - a)) / na;
      px[o + 2] = (px[o + 2] * a + 0x12 * k * (1 - a)) / na;
      px[o + 3] = na * 255;
    }
}

// the game's material ramps a unit is painted from (no terrain, water, fire or magic)
const PALETTE: [number, number, number][] = (['steel', 'iron', 'leather', 'hide', 'bone', 'cloth', 'skin', 'skinGreen', 'wood', 'woodGrey', 'fur', 'stone', 'stoneWarm', 'slate', 'gold', 'red', 'rock', 'dirt', 'plaster'] as const).flatMap((k) => (P[k] as number[]).map(rgb));
function nearest(r: number, g: number, b: number): [number, number, number] {
  let best = PALETTE[0],
    bd = Infinity;
  for (const p of PALETTE) {
    // "redmean": cheap perceptual weighting
    const rm = (r + p[0]) / 2,
      dr = r - p[0],
      dg = g - p[1],
      db = b - p[2];
    const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/**
 * (b) Pixel art at `ppu`: hard alpha, the game's palette, team cloth stepped on the side's ramp, then the
 * pixel units' selective outline and rim (teamOutline in mwUnits.ts): silhouette pixels darkened to a tone
 * of what they bound, lighter on the lit upper-left, and a rim of light just inside that edge.
 */
function pixel(col: Uint8Array, msk: Uint8Array, W: number, H: number, team: number, ppu: number) {
  const k = RAW / ppu;
  const c = lifted(down(col, W, H, k)),
    m = down(msk, W, H, k);
  const w = c.w,
    h = c.h;
  const q = new Int32Array(w * h).fill(-1); // packed rgb, -1 transparent
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    if (c.px[o + 3] < 0.5) continue;
    // a touch of contrast before quantising, so the painted texture's soft shading holds its forms
    const r = c.px[o],
      g = c.px[o + 1],
      b = c.px[o + 2];
    const L = lum(r, g, b),
      kk = 1.15,
      f = (v: number) => Math.max(0, Math.min(255, L + (v - L) * 1.1 + (L - 110) * (kk - 1)));
    const p = m.px[o] / 255 > 0.5 ? teamAt(team, clothV(L), true) : nearest(f(r), f(g), f(b));
    q[i] = (p[0] << 16) | (p[1] << 8) | p[2];
  }
  // drop specks: a lone opaque pixel reads as noise at play scale
  const has = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && q[y * w + x] >= 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (has(x, y) && !has(x - 1, y) && !has(x + 1, y) && !has(x, y - 1) && !has(x, y + 1)) q[y * w + x] = -1;
  const dim = (v: number, f: number) => (Math.round(((v >> 16) & 255) * f) << 16) | (Math.round(((v >> 8) & 255) * f) << 8) | Math.round((v & 255) * f);
  const src = q.slice();
  const lit = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (src[i] < 0) continue;
      const l = !has(x - 1, y) || !has(x, y - 1);
      if (!(l || !has(x + 1, y) || !has(x, y + 1))) continue;
      if (l) {
        const inner = has(x + 1, y) ? src[i + 1] : has(x, y + 1) ? src[i + w] : 0x2a2018;
        q[i] = dim(inner, 0.42);
        lit[i] = 1;
      } else {
        const inner = has(x - 1, y) ? src[i - 1] : has(x, y - 1) ? src[i - w] : 0x2a2018;
        q[i] = dim(inner, 0.3);
      }
    }
  const up = (v: number) => Math.min(Math.max(v, 0xd0), Math.round(v * 1.36 + 14));
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let v = q[i];
      if (v < 0) continue;
      const edge = q[i] !== src[i];
      if (!edge && ((x > 0 && lit[i - 1]) || (y > 0 && lit[i - w]))) v = (up((v >> 16) & 255) << 16) | (up((v >> 8) & 255) << 8) | up(v & 255);
      out[i * 4] = (v >> 16) & 255;
      out[i * 4 + 1] = (v >> 8) & 255;
      out[i * 4 + 2] = v & 255;
      out[i * 4 + 3] = 255;
    }
  return toCanvas(out, w, h);
}

export type Style = 'a32' | 'b24' | 'b12';
export const STYLE_PPU: Record<Style, number> = { a32: 32, b24: 24, b12: 12 };

/** One frame in every style, for each team given. */
export function bakeFrame(u: TripoUnit, heading: number, w: number, h: number, foot: number, teams: number[]) {
  const W = Math.round(w * RAW),
    H = Math.round(h * RAW);
  const col = render(u, heading, w, h, foot, 'color'),
    msk = render(u, heading, w, h, foot, 'mask');
  return teams.map((team) => ({
    team,
    a32: straight(col, msk, W, H, team),
    b24: pixel(col, msk, W, H, team, 24),
    b12: pixel(col, msk, W, H, team, 12),
  }));
}
