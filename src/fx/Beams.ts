/**
 * The Supreme Council's build beams (ART-BIBLE §4): a line of ley light from each working Ingeneer's lens to its work,
 * a pixel wide, a dim thread of ley between the white-hot pulses running down it to the work (lit whole, it cut
 * across the works like a rendering fault). On a work rising (pixel/sprites.ts
 * `setRise`) the head lands on the weld, the line where the finished building meets its plan, and sweeps along it
 * throwing sparks, so the beams are seen to lay it. View only: it reads orders, positions and the work animation.
 * Every beam is one instance of one batch, and so are the Galvanic Colossus's tractor beams (clawLift.ts).
 */
import * as THREE from 'three';
import { PPU } from '../render/Renderer';
import { QuadBatch } from '../render/QuadBatch';
import { TILE } from '../world/GameMap';
import { BUILDINGS, type Team } from '../core/defs';
import { LEY } from '../pixel/councilKit';
import type { Game } from '../core/Game';
import type { Building } from '../entities/Building';
import type { Entity } from '../entities/Entity';
import type { ClawLifts } from './clawLift';

const rgb = (c: number) => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

const VERT = /* glsl */ `
attribute vec3 aFrom;
attribute vec4 aTo; // x, y, z; flicker (0..1)
uniform float uPpu;
varying float vT;
varying float vS;
varying float vK;
varying float vLen;
void main() {
  // the line's direction on screen (PixelCamera: x across, height less depth up), and a pixel and a half either side
  vec2 a = vec2(aFrom.x, aFrom.y - aFrom.z), b = vec2(aTo.x, aTo.y - aTo.z);
  vec2 d = normalize(b - a + vec2(1e-5, 0.0));
  vec2 n = vec2(-d.y, d.x) * (3.0 / uPpu);
  float t = position.x + 0.5;
  vec3 w = mix(aFrom, aTo.xyz, t) + vec3(n.x, n.y, 0.0) * position.y;
  vT = t;
  vS = position.y * 2.0;
  vK = aTo.w;
  vLen = length(b - a);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec3 uCore;
uniform vec3 uHot;
uniform vec3 uRim;
uniform float uTime;
varying float vT;
varying float vS;
varying float vK;
varying float vLen;
void main() {
  // a pulse of ley every world unit and a half, running from the lens to the work
  float pulse = step(fract(vT * vLen / 1.5 - uTime * 2.2 + vK * 0.3), 0.3);
  float s = abs(vS);
  // the core, a pixel wide; its rims only where a pulse passes, so the line throbs toward the work
  if (s > 0.34 && pulse < 0.5) discard;
  vec3 c = s > 0.34 ? uRim : pulse > 0.5 || vT > 0.92 ? uHot : uCore;
  // tagged as paint (alpha ≈12/255, render/Renderer.ts), so the night keeps its light: laid over at 0.85, the line
  // greyed into the moonlit ground and its alpha tagged whatever it crossed as a building
  gl_FragColor = vec4(c, 12.0 / 255.0);
}`;

/** Where a work's weld stands over its root (pixel/sprites.ts setRise), while it rises. */
interface Weld {
  x: number;
  y: number;
  z: number;
  w: number;
}

export class Beams {
  private batch: QuadBatch;
  private time = { value: 0 };
  private last = 0;

  /** `spark` throws a weld's spark at a world point (Effects' glow). */
  constructor(
    scene: THREE.Scene,
    private spark: (x: number, y: number, z: number) => void,
  ) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uPpu: { value: PPU }, uCore: { value: rgb(LEY[1]) }, uHot: { value: rgb(LEY[4]) }, uRim: { value: rgb(LEY[2]) }, uTime: this.time },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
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

  private weldOf(g: Game, e: Entity | null): Weld | undefined {
    return e ? (g.view?.look(e)?.model.root.userData.weld as Weld | undefined) : undefined;
  }

  update(g: Game, lifts: ClawLifts) {
    const b = this.batch;
    b.begin();
    const t = performance.now() / 1000;
    const dt = this.last ? Math.min(0.1, t - this.last) : 0;
    this.last = t;
    this.time.value = t % 1000;
    for (const p of g.players) {
      if (p.faction !== 'well') continue;
      for (const u of p.units) {
        if (u.dead) continue;
        const o = u.order;
        // the first Ingeneer on a site works from inside it, hidden: its beam rises from the site's front edge
        const inside = u.hidden && o.type === 'build';
        if (!inside && (u.hidden || u.anim.work < 0 || !g.isVisible(u))) continue;
        let x: number, z: number, y: number, reach: number;
        let work: Building | null = null;
        if (o.type === 'build') {
          const size = BUILDINGS[o.key].size;
          x = (o.tx + size / 2) * TILE;
          z = (o.tz + size / 2) * TILE;
          y = 0.5;
          reach = size * TILE * 0.35;
          work = g.siteAt(o.tx, o.tz, u.team as Team);
        } else if (o.type === 'repair' || o.type === 'assist' || o.type === 'mend') {
          const e = o.target;
          x = e.pos.x;
          z = e.pos.z;
          y = 0.6;
          reach = e.kind === 'building' ? (e as { size: number }).size * TILE * 0.35 : 0.2;
          if (e.kind === 'building') work = e as Building;
        } else continue;
        if (inside && !g.fog.isVisible(x, z)) continue;
        // the head sweeps over the work, each Ingeneer on its own phase
        const ph = t * 1.3 + u.id * 1.7;
        const weld = this.weldOf(g, work);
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
        if (weld && work) {
          // on the weld, sweeping its width: where the work is being laid
          const hx = work.pos.x + weld.x + Math.sin(ph) * weld.w * 0.85,
            hy = work.pos.y + weld.y,
            hz = work.pos.z + weld.z;
          b.d[i + 3] = hx;
          b.d[i + 4] = hy;
          b.d[i + 5] = hz;
          if (Math.random() < dt * 14) this.spark(hx, hy, hz);
        } else {
          b.d[i + 3] = x + Math.sin(ph) * reach;
          b.d[i + 4] = y + (Math.sin(ph * 1.9) * 0.5 + 0.5) * 0.6;
          b.d[i + 5] = z + Math.cos(ph * 0.7) * reach * 0.5;
        }
        b.d[i + 6] = (u.id % 7) / 7;
      }
    }
    if (lifts.active) lifts.beams(g, t, this.put);
    b.finish();
  }
}
