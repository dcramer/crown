/**
 * The selection mark, as SC2 draws it: a thin ellipse on the ground round a selected unit's feet or a building's
 * base, its near arc lit and its far arc a step darker, rimmed in ink outside so it holds on grass, snow,
 * ash and mud alike. One instance each in one batch, so forty selected cost the same single draw as one; drawn
 * under the sprites, which cover its far arc as they would on the ground. Muted, not neon: the art direction
 * keeps saturation for team colour, blood, fire and magic.
 */
import * as THREE from 'three';
import { PPU } from './Renderer';
import { QuadBatch } from './QuadBatch';
import type { RingKind } from './model';

// lit near arc, shaded far arc: own a pale sage, allies teal, foes rust, the neutral world old gold
// (pale: the screen grade takes any green for foliage and sinks it to the sward's value, render/Renderer.ts)
const TONES: Record<RingKind, [number, number]> = {
  own: [0xdcf0c4, 0xa0c08a],
  ally: [0x9cd0cc, 0x62948e],
  enemy: [0xd88e74, 0x9a5646],
  neutral: [0xd8c888, 0x9a8c58],
};
const KINDS: RingKind[] = ['own', 'ally', 'enemy', 'neutral'];
const v3 = (c: number) => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

const VERT = /* glsl */ `
attribute vec4 aMark; // centre x, y, z; kind (0 own, 1 ally, 2 enemy, 3 neutral)
attribute vec2 aR;    // half width and half height on screen, in world units
varying vec2 vP;
varying vec2 vR;
varying float vKind;
void main() {
  // the quad spans the ellipse and two art pixels of rim round it; x across, y up the screen
  vec2 p = position.xy * 2.0 * (aR + ${(2 / PPU).toFixed(4)});
  vP = p;
  vR = aR;
  vKind = aMark.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(aMark.x + p.x, aMark.y + p.y, aMark.z, 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec3 uLit[4];
uniform vec3 uShade[4];
varying vec2 vP;
varying vec2 vR;
varying float vKind;
float e(vec2 p, vec2 r) { return dot(p / r, p / r); }
void main() {
  // whole art pixels, so the line is one crisp pixel of the sprites' own grid
  vec2 px = floor(vP * ${PPU.toFixed(1)}) + 0.5;
  vec2 R = vR * ${PPU.toFixed(1)};
  bool inLine = e(px, R) <= 1.0 && e(px, R - 1.0) > 1.0;
  bool rim = e(px, R + 1.0) <= 1.0 && e(px, R) > 1.0;
  if (!inLine && !rim) discard;
  int k = int(vKind + 0.5);
  vec3 lit = k == 0 ? uLit[0] : k == 1 ? uLit[1] : k == 2 ? uLit[2] : uLit[3];
  vec3 shade = k == 0 ? uShade[0] : k == 1 ? uShade[1] : k == 2 ? uShade[2] : uShade[3];
  // the near arc (below the centre on screen) lit, the far one shaded: it lies on the ground, not on the glass
  if (inLine) gl_FragColor = vec4(px.y < 0.0 ? lit : shade, 1.0);
  // (an ink rim outside it: a green line alone sank into the sward, a pale one into snow; one inside as well
  // tangled with the team ring and the whole read as a dark hoop)
  else gl_FragColor = vec4(0.06, 0.07, 0.05, 0.7);
}`;

export class SelectMarks {
  private batch: QuadBatch;

  constructor(scene: THREE.Scene) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uLit: { value: KINDS.map((k) => v3(TONES[k][0])) }, uShade: { value: KINDS.map((k) => v3(TONES[k][1])) } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    // flagged as a unit's pixels (alpha 0, render/Renderer.ts): the moonlight took the sage to the snow's own grey
    mat.blending = THREE.CustomBlending;
    mat.blendSrcAlpha = THREE.ZeroFactor;
    mat.blendDstAlpha = THREE.ZeroFactor;
    this.batch = new QuadBatch(scene, mat, [
      ['aMark', 4],
      ['aR', 2],
    ]);
    // over the shadows and the team rings (-2), under every sprite (1)
    this.batch.mesh.renderOrder = -1;
  }

  begin() {
    this.batch.begin();
  }

  /** A mark centred at (x, y, z), `rx` by `ry` world units on screen. */
  put(x: number, y: number, z: number, rx: number, ry: number, kind: RingKind) {
    const b = this.batch;
    const o = b.next() * 6;
    b.d[o] = x;
    b.d[o + 1] = y;
    b.d[o + 2] = z;
    b.d[o + 3] = KINDS.indexOf(kind);
    b.d[o + 4] = rx;
    b.d[o + 5] = ry;
  }

  finish() {
    this.batch.finish();
  }
}
