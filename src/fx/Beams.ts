/**
 * The Supreme Council's build beams (ART-BIBLE §4): a thin straight line of ley light from each working Ingeneer's lens
 * to its work, brighter at the head, the head sweeping over the site. View only: it reads orders, positions and the
 * work animation. Every beam is one instance of one batch, and so are the Galvanic Colossus's tractor beams (clawLift.ts).
 */
import * as THREE from 'three';
import { PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import { TILE } from '../world/GameMap';
import { BUILDINGS } from '../core/defs';
import { LEY } from '../pixel/councilKit';
import type { Game } from '../core/Game';
import type { ClawLifts } from './clawLift';

const rgb = (c: number) => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

const VERT = /* glsl */ `
attribute vec3 aFrom;
attribute vec4 aTo; // x, y, z; flicker (0..1)
uniform float uPpu;
varying float vT;
varying float vK;
void main() {
  // the line's direction on screen (PixelCamera: x across, height less depth up), and a pixel either side of it
  vec2 a = vec2(aFrom.x, aFrom.y - aFrom.z), b = vec2(aTo.x, aTo.y - aTo.z);
  vec2 d = normalize(b - a + vec2(1e-5, 0.0));
  vec2 n = vec2(-d.y, d.x) * (1.6 / uPpu);
  float t = position.x + 0.5;
  vec3 w = mix(aFrom, aTo.xyz, t) + vec3(n.x, n.y, 0.0) * position.y;
  vT = t;
  vK = aTo.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec3 uLine;
uniform vec3 uHot;
varying float vT;
varying float vK;
void main() {
  // dim at the lens, brightening to a hot head at the work
  vec3 c = vT > 0.9 ? uHot : uLine * (0.45 + 0.55 * vT);
  // (laid over, premultiplied, not added: added, the beam vanished on snow)
  gl_FragColor = vec4(c * (0.7 + 0.3 * vK), 0.85);
}`;

export class Beams {
  private batch: QuadBatch;

  constructor(scene: THREE.Scene) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uPpu: { value: PPU }, uLine: { value: rgb(LEY[3]) }, uHot: { value: rgb(LEY[4]) } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.batch = new QuadBatch(scene, mat, [
      ['aFrom', 3],
      ['aTo', 4],
    ]);
    this.batch.mesh.renderOrder = 12;
  }

  /** One beam from (fx, fy, fz) to (tx, ty, tz), flickering by k (made once: the frame allocates nothing). */
  private put = (fx: number, fy: number, fz: number, tx: number, ty: number, tz: number, k: number) => {
    const b = this.batch,
      i = b.next() * 7;
    b.d[i] = fx;
    b.d[i + 1] = fy;
    b.d[i + 2] = fz;
    b.d[i + 3] = tx;
    b.d[i + 4] = ty;
    b.d[i + 5] = tz;
    b.d[i + 6] = k;
  };

  update(g: Game, lifts: ClawLifts) {
    const b = this.batch;
    b.begin();
    const t = performance.now() / 1000;
    for (const p of g.players) {
      if (p.faction !== 'well') continue;
      for (const u of p.units) {
        if (u.dead) continue;
        const o = u.order;
        // the first Ingeneer on a site works from inside it, hidden: its beam rises from the site's front edge
        const inside = u.hidden && o.type === 'build';
        if (!inside && (u.hidden || u.anim.work < 0 || !g.isVisible(u))) continue;
        let x: number, z: number, y: number, reach: number;
        if (o.type === 'build') {
          const size = BUILDINGS[o.key].size;
          x = (o.tx + size / 2) * TILE;
          z = (o.tz + size / 2) * TILE;
          y = 0.5;
          reach = size * TILE * 0.35;
        } else if (o.type === 'repair' || o.type === 'assist' || o.type === 'mend') {
          const e = o.target;
          x = e.pos.x;
          z = e.pos.z;
          y = 0.6;
          reach = e.kind === 'building' ? (e as { size: number }).size * TILE * 0.35 : 0.2;
        } else continue;
        if (inside && !g.fog.isVisible(x, z)) continue;
        // the head sweeps over the work, each Ingeneer on its own phase
        const ph = t * 1.3 + u.id * 1.7;
        const i = b.next() * 7;
        if (inside) {
          // (on the front edge, off to one side, so it reads as a crew at work and not a lamp in the middle)
          b.d[i] = x - reach * 0.85;
          b.d[i + 1] = 0.3;
          b.d[i + 2] = z + reach * 1.43;
        } else {
          b.d[i] = u.pos.x;
          b.d[i + 1] = u.pos.y + 0.95;
          b.d[i + 2] = u.pos.z;
        }
        b.d[i + 3] = x + Math.sin(ph) * reach;
        b.d[i + 4] = y + (Math.sin(ph * 1.9) * 0.5 + 0.5) * 0.6;
        b.d[i + 5] = z + Math.cos(ph * 0.7) * reach * 0.5;
        b.d[i + 6] = Math.sin(t * 23 + u.id) * 0.5 + 0.5;
      }
    }
    if (lifts.active) lifts.beams(g, t, this.put);
    b.finish();
  }
}
