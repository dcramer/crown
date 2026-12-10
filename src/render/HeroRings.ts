/**
 * The hero's ground ring: a thin ring of short gold dashes under every hero on the field, own, ally or foe, always on
 * (docs/factions/DISTINCTNESS.md, rule 2). In a crowd a mounted hero read as one more rider, a big one as one more
 * beast; the ring says "champion" where size and a cape could not. It is told from the selection mark
 * (render/SelectMarks.ts) by shape, not colour, since that mark's neutral tone is gold too: dashes, not a solid line,
 * and wider, so a selected hero shows its solid ring inside the dashes with ground between them.
 * One instance each in one batch, drawn under the sprites and under the selection ring.
 */
import * as THREE from 'three';
// (drawn on the units' grid, UPU: a mark's stroke stays the screen width it was before units halved, 2026-12-09)
import { UPU as PPU } from './Renderer';
import { QuadBatch } from './QuadBatch';
import type { UnitSprite } from '../pixel/unitBatch';

// lit near arc, shaded far arc, as the selection mark: a warm crown gold, deeper than the neutral mark's straw
const LIT = 0xf8d460;
const SHADE = 0xb08c30;
const v3 = (c: number) => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

const VERT = /* glsl */ `
attribute vec4 aMark; // centre x, y, z; the dashes round the ring
attribute vec4 aR;    // half width and half height on screen, in world units; the line's width in art pixels; the dash's share
varying vec2 vP;
varying vec4 vR;
varying float vDuty;
void main() {
  vDuty = aR.w;
  vec2 p = position.xy * 2.0 * (aR.xy + ${(2 / PPU).toFixed(4)});
  vP = p;
  vR = vec4(aR.xyz, aMark.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(aMark.x + p.x, aMark.y + p.y, aMark.z, 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec3 uLit;
uniform vec3 uShade;
varying vec2 vP;
varying vec4 vR;
varying float vDuty;
float e(vec2 p, vec2 r) { return dot(p / r, p / r); }
void main() {
  vec2 px = floor(vP * ${PPU.toFixed(1)}) + 0.5;
  vec2 R = vR.xy * ${PPU.toFixed(1)};
  float w = vR.z, n = vR.w;
  bool band = e(px, R) <= 1.0 && e(px, R - w) > 1.0;
  bool rim = e(px, R + 1.0) <= 1.0 && e(px, R) > 1.0;
  bool inn = e(px, R - w) <= 1.0 && e(px, R - w - 1.0) > 1.0;
  if (!band && !rim && !inn) discard;
  // arc length round the ellipse, near enough for a flat one: s = M phi - D/2 sin 2phi, phi from the near point,
  // so the dashes fall evenly and one sits square under the hero's feet
  float M = (R.x + R.y) * 0.5, D = (R.x - R.y) * 0.5;
  float phi = atan(px.y / R.y, px.x / R.x) + 1.5707963;
  float s = M * phi + 0.5 * D * sin(2.0 * phi);
  float per = 6.2831853 * M / n;
  float u = fract(s / per + vDuty * 0.5);
  // the dash's share of each period gold; the ink a pixel round each dash, its ends too
  float cap = 1.0 / per;
  bool dash = u < vDuty;
  bool inked = u < vDuty + cap || u > 1.0 - cap;
  if (band && dash) gl_FragColor = vec4(px.y < 0.0 ? uLit : uShade, 0.95);
  else if (inked) gl_FragColor = vec4(0.05, 0.06, 0.04, 1.0);
  else discard;
}`;

export class HeroRings {
  private batch: QuadBatch;

  constructor(scene: THREE.Scene) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uLit: { value: v3(LIT) }, uShade: { value: v3(SHADE) } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    // tagged as team paint for the screen grade, as the selection mark: the gold holds by moonlight
    mat.blending = THREE.CustomBlending;
    mat.blendSrcAlpha = THREE.OneMinusSrcAlphaFactor;
    mat.blendDstAlpha = THREE.ZeroFactor;
    this.batch = new QuadBatch(scene, mat, [
      ['aMark', 4],
      ['aR', 4],
    ]);
    // over the shadows and team rings (-2), under the selection ring (-1), so where they meet the selection wins
    this.batch.mesh.renderOrder = -1.5;
  }

  begin() {
    this.batch.begin();
  }

  /**
   * The ring under a hero's sprite standing at (x, y, z), the view at `scale` screen pixels an art pixel: the selection
   * ring's ellipse (render/Looks.ts `mark`), grown clear of it. From 4× up a one-pixel line, half of it dashes. At 3×
   * and under a pixel thicker, the dashes longer and the gaps shorter: a hero read as one 60% of the time at 3× against
   * 85% at 4×, the thin ring too few pixels and half under the crowd.
   */
  put(s: UnitSprite, x: number, y: number, z: number, scale: number) {
    const w = scale <= 1 ? 3 : scale < 4 ? 2 : 1;
    // the selection line's outer ink, a pixel of ground, then this ring's inner ink and its line
    const grow = w + 3;
    const rx = (s.baseW + 8) / 2 + grow,
      ry = 6 + grow;
    // dashes of three art pixels and gaps of three from 4× up, five and three under, six and four at 1× (where a
    // pixel is one on the screen); a gap needs three, its two ends inked and a pixel of ground between; an even count
    const per = w === 1 ? 6 : w === 2 ? 8 : 10,
      duty = w === 1 ? 0.5 : w === 2 ? 5 / 8 : 0.6;
    const n = 2 * Math.max(4, Math.round((Math.PI * (rx + ry)) / per / 2));
    const b = this.batch;
    const o = b.next() * 8;
    b.d[o] = x;
    b.d[o + 1] = y;
    b.d[o + 2] = z;
    b.d[o + 3] = n;
    b.d[o + 4] = rx / PPU;
    b.d[o + 5] = ry / PPU;
    b.d[o + 6] = w;
    b.d[o + 7] = duty;
  }

  finish() {
    this.batch.finish();
  }
}
