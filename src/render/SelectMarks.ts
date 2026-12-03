/**
 * The selection mark, as SC2 draws it: an ellipse on the ground round a selected unit's feet or a building's
 * base, its near arc lit and its far arc a step darker, rimmed in ink outside so it holds on grass, snow,
 * ash and mud alike. The order cues share it: the ring that shrinks where a move or attack was sent, and the
 * blink on a unit or building that was right-clicked. One instance each in one batch, so forty selected cost
 * the same single draw as one; drawn under the sprites, which cover its far arc as they would on the ground.
 * Its line is tagged as team paint for the screen grade (render/Renderer.ts), so the grade keeps its colour:
 * a sage line went the sward's own green and vanished on grass.
 */
import * as THREE from 'three';
import { PPU } from './Renderer';
import { QuadBatch } from './QuadBatch';
import type { RingKind } from './model';

/** A mark's colour: a side as this machine sees it, or a cue's (a spell sent). */
export type MarkKind = RingKind | 'spell';

// lit near arc, shaded far arc: own green, allies teal, foes red, the neutral world gold
const TONES: Record<MarkKind, [number, number]> = {
  own: [0x7ee86a, 0x4fae44],
  ally: [0x6cd4e4, 0x3e94a6],
  enemy: [0xff6a52, 0xc23c2e],
  neutral: [0xf0d070, 0xb0963e],
  spell: [0xc896ff, 0x8a5ec8],
};
const KINDS: MarkKind[] = ['own', 'ally', 'enemy', 'neutral', 'spell'];
const v3 = (c: number) => new THREE.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);

const VERT = /* glsl */ `
attribute vec4 aMark; // centre x, y, z; kind (0 own, 1 ally, 2 enemy, 3 neutral, 4 spell)
attribute vec3 aR;    // half width and half height on screen, in world units; the line's width in art pixels
varying vec2 vP;
varying vec3 vR;
varying float vKind;
void main() {
  // the quad spans the ellipse and two art pixels of rim round it; x across, y up the screen
  vec2 p = position.xy * 2.0 * (aR.xy + ${(2 / PPU).toFixed(4)});
  vP = p;
  vR = aR;
  vKind = aMark.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(aMark.x + p.x, aMark.y + p.y, aMark.z, 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec3 uLit[5];
uniform vec3 uShade[5];
varying vec2 vP;
varying vec3 vR;
varying float vKind;
float e(vec2 p, vec2 r) { return dot(p / r, p / r); }
void main() {
  // whole art pixels, so the line is crisp on the sprites' own grid
  vec2 px = floor(vP * ${PPU.toFixed(1)}) + 0.5;
  vec2 R = vR.xy * ${PPU.toFixed(1)};
  float w = vR.z;
  bool inLine = e(px, R) <= 1.0 && e(px, R - w) > 1.0;
  bool rim = e(px, R + 1.0) <= 1.0 && e(px, R) > 1.0;
  // a cue's wide line is inked inside too (it stands alone; a selection's inner ink tangled with the team ring)
  bool inner = w > 1.5 && e(px, R - w) <= 1.0 && e(px, R - w - 1.0) > 1.0;
  if (!inLine && !rim && !inner) discard;
  int k = int(vKind + 0.5);
  vec3 lit = k == 0 ? uLit[0] : k == 1 ? uLit[1] : k == 2 ? uLit[2] : k == 3 ? uLit[3] : uLit[4];
  vec3 shade = k == 0 ? uShade[0] : k == 1 ? uShade[1] : k == 2 ? uShade[2] : k == 3 ? uShade[3] : uShade[4];
  // the near arc (below the centre on screen) lit, the far one shaded: it lies on the ground, not on the glass;
  // written at 0.95, the frame's alpha comes to a(1 - a) = 12/255, the team paint's tag
  if (inLine) gl_FragColor = vec4(px.y < 0.0 ? lit : shade, 0.95);
  // (ink rims, opaque: a green line alone sank into the sward, a pale one into snow)
  else gl_FragColor = vec4(0.05, 0.06, 0.04, 1.0);
}`;

/** How long an order's ring takes to shrink onto the spot, in seconds. */
const CUE = 0.5;
/** How long a right-clicked target blinks, and how fast. */
const BLINK = 0.6;
const BLINK_STEP = 0.1;

export class SelectMarks {
  private batch: QuadBatch;
  /** Order rings shrinking where they were sent (a fixed ring buffer: a click allocates nothing). */
  private cues = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, kind: 0, t: -1 }));
  private ci = 0;
  /** At 1× the lines go two art pixels wide: one is a single screen pixel there. */
  wide = false;

  constructor(scene: THREE.Scene) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uLit: { value: KINDS.map((k) => v3(TONES[k][0])) }, uShade: { value: KINDS.map((k) => v3(TONES[k][1])) } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    // the frame's alpha is the screen grade's flag, as a living unit's (pixel/unitBatch.ts): 0 for the ink, 12/255
    // for the line, which keeps its colour by day and by moonlight
    mat.blending = THREE.CustomBlending;
    mat.blendSrcAlpha = THREE.OneMinusSrcAlphaFactor;
    mat.blendDstAlpha = THREE.ZeroFactor;
    this.batch = new QuadBatch(scene, mat, [
      ['aMark', 4],
      ['aR', 3],
    ]);
    // over the shadows and the team rings (-2), under every sprite (1)
    this.batch.mesh.renderOrder = -1;
  }

  /** Start the frame's marks, the order rings still shrinking first (`dt` real seconds: the game's speed and a pause leave a click's answer alone). */
  begin(dt: number) {
    this.batch.begin();
    for (const c of this.cues) {
      if (c.t < 0) continue;
      c.t += dt;
      if (c.t > CUE) {
        c.t = -1;
        continue;
      }
      // fast at first, settling on the spot; flattened as the ground lies
      const u = c.t / CUE;
      const r = 2.2 - 1.2 * (1 - (1 - u) * (1 - u));
      this.put(c.x, c.y, c.z, r, r * 0.5, KINDS[c.kind], this.wide ? 3 : 2);
    }
  }

  /** A ring that shrinks onto (x, y, z): an order sent there. */
  cue(x: number, y: number, z: number, kind: MarkKind) {
    const c = this.cues[this.ci++ % this.cues.length];
    c.x = x;
    c.y = y;
    c.z = z;
    c.kind = KINDS.indexOf(kind);
    c.t = 0;
  }

  /** Whether a target right-clicked `t` seconds ago shows its blink this frame (on, off, on …). */
  static blink(t: number) {
    return t < BLINK && Math.floor(t / BLINK_STEP) % 2 === 0;
  }

  /** A mark centred at (x, y, z), `rx` by `ry` world units on screen, its line `w` art pixels wide. */
  put(x: number, y: number, z: number, rx: number, ry: number, kind: MarkKind, w = this.wide ? 2 : 1) {
    const b = this.batch;
    const o = b.next() * 7;
    b.d[o] = x;
    b.d[o + 1] = y;
    b.d[o + 2] = z;
    b.d[o + 3] = KINDS.indexOf(kind);
    b.d[o + 4] = rx;
    b.d[o + 5] = ry;
    b.d[o + 6] = w;
  }

  finish() {
    this.batch.finish();
  }
}
