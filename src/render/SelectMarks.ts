/**
 * The selection mark, as SC2 draws it: an ellipse on the ground round a selected unit's feet or a building's
 * base, its near arc lit and its far arc a step darker, rimmed in ink outside so it holds on grass, snow,
 * ash and mud alike. The order cues share it: the ring that shrinks where a move or attack was sent, and the
 * blink on a unit or building that was right-clicked. One instance each in one batch, so forty selected cost
 * the same single draw as one; drawn under the sprites, which cover its far arc as they would on the ground.
 * Its line is tagged as team paint for the screen grade (render/Renderer.ts), so the grade keeps its colour:
 * a sage line went the sward's own green and vanished on grass.
 *
 * A selected unit also wears brackets, the top corners of its box, in a second batch drawn over every body: in a
 * packed army the ring lies under the neighbours in front, and most of a 12-man selection showed no mark at all.
 * The ring alone stays for a building and a right-clicked target's blink.
 */
import * as THREE from 'three';
import { PPU } from './Renderer';
import { QuadBatch } from './QuadBatch';
import type { RingKind } from './model';
import type { BatchSheet } from '../pixel/unitBatch';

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

// A selected unit's brackets: the top two corners of its box, drawn over every body, so a unit packed in a crowd
// still shows that it is selected where its ring lies hidden under its neighbours (WC2's box, only its corners).
const TICK_VERT = /* glsl */ `
attribute vec4 aMark; // the box's top centre x, y, z; kind
attribute vec3 aR;    // half width in world units; an arm's length and the line's width, in art pixels
varying vec2 vP;
varying vec3 vR;
varying float vKind;
void main() {
  float rim = ${(2 / PPU).toFixed(4)};
  // x across the box and its rim; y from the rim over the top down past the arms
  vec2 p = vec2(position.x * 2.0 * (aR.x + rim), (position.y - 0.5) * (aR.y / ${PPU.toFixed(1)} + 2.0 * rim) + rim);
  vP = p;
  vR = aR;
  vKind = aMark.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(aMark.x + p.x, aMark.y + p.y, aMark.z, 1.0);
}`;

const TICK_FRAG = /* glsl */ `
uniform vec3 uLit[5];
varying vec2 vP;
varying vec3 vR;
varying float vKind;
// in a corner's L: the arm along the top, or the arm down the side (a = |x| and y, both in art pixels from the top
// corner's centre line)
bool inL(float a, float y, float H, float A, float w) {
  return a <= H && y <= 0.0 && ((a > H - A && y > -w) || (a > H - w && y > -A));
}
void main() {
  vec2 px = floor(vP * ${PPU.toFixed(1)}) + 0.5;
  float a = abs(px.x), y = px.y;
  float H = vR.x * ${PPU.toFixed(1)}, A = vR.y, w = vR.z;
  bool line = inL(a, y, H, A, w);
  bool rim = false;
  for (int i = -1; i <= 1; i++)
    for (int j = -1; j <= 1; j++)
      if (i * j == 0) rim = rim || inL(a + float(i), y + float(j), H, A, w);
  if (!line && !rim) discard;
  int k = int(vKind + 0.5);
  vec3 lit = k == 0 ? uLit[0] : k == 1 ? uLit[1] : k == 2 ? uLit[2] : k == 3 ? uLit[3] : uLit[4];
  gl_FragColor = line ? vec4(lit, 0.95) : vec4(0.05, 0.06, 0.04, 1.0);
}`;

/** A sheet's drawn box per facing (its idle frame's opaque pixels, in the cell's art pixels), read once. */
const boxes = new WeakMap<BatchSheet, { x0: number; x1: number; y0: number }[]>();
export function drawnBox(sh: BatchSheet, row: number) {
  let rows = boxes.get(sh);
  if (!rows) boxes.set(sh, (rows = []));
  let b = rows[row];
  if (b) return b;
  const { fw, fh } = sh;
  const a = sh.canvas.getContext('2d')!.getImageData(0, row * fh, fw, fh).data;
  let x0 = fw,
    x1 = 0,
    y0 = fh;
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++)
      if (a[(y * fw + x) * 4 + 3] >= 128) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
      }
  // (an empty cell: a man's box on the anchor)
  b = x1 > x0 ? { x0, x1, y0 } : { x0: sh.ax - 6, x1: sh.ax + 6, y0: sh.ay - 20 };
  rows[row] = b;
  return b;
}

/** How long an order's ring takes to shrink onto the spot, in seconds. */
const CUE = 0.5;
/** How long a right-clicked target blinks, and how fast. */
const BLINK = 0.6;
const BLINK_STEP = 0.1;

export class SelectMarks {
  private batch: QuadBatch;
  private ticks: QuadBatch;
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
    const tick = new THREE.ShaderMaterial({ vertexShader: TICK_VERT, fragmentShader: TICK_FRAG, uniforms: { uLit: mat.uniforms.uLit }, transparent: true, depthTest: false, depthWrite: false });
    tick.blending = THREE.CustomBlending;
    tick.blendSrcAlpha = THREE.OneMinusSrcAlphaFactor;
    tick.blendDstAlpha = THREE.ZeroFactor;
    this.ticks = new QuadBatch(scene, tick, [
      ['aMark', 4],
      ['aR', 3],
    ]);
    // over every body, a flyer's too (30); under the status marks over heads (31) and the fog (50)
    this.ticks.mesh.renderOrder = 30.5;
  }

  /** Start the frame's marks, the order rings still shrinking first (`dt` real seconds: the game's speed and a pause leave a click's answer alone). */
  begin(dt: number) {
    this.batch.begin();
    this.ticks.begin();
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

  /**
   * A selected unit's brackets: the top corners of a box `hw` world units either side of x, its top edge at y. In a
   * crowd (`short`: past 24 selected) the arms go two pixels, as the bars over them go thin (ui/fieldBars.ts): forty
   * pairs of full corners speckled the army green.
   */
  brackets(x: number, y: number, z: number, hw: number, kind: MarkKind, short = false) {
    const b = this.ticks;
    const o = b.next() * 7;
    b.d[o] = x;
    b.d[o + 1] = y;
    b.d[o + 2] = z;
    b.d[o + 3] = KINDS.indexOf(kind);
    b.d[o + 4] = hw;
    // (a titan's a little longer, or they read as specks on its breadth; at 1× the line is two wide, so three long)
    b.d[o + 5] = (hw * PPU > 14 ? 2 : 0) + (short && !this.wide ? 2 : 3);
    b.d[o + 6] = this.wide ? 2 : 1;
  }

  finish() {
    this.batch.finish();
    this.ticks.finish();
  }
}
