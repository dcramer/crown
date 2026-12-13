/**
 * The woods (`?trees=baked` for the old way): the woods' trees and the boulders drawn as sprites standing in
 * the scene instead of baked into the ground, so they can carry 2× or 4× art (public/gen/trees/, PixelLab;
 * world/PixelTerrain.ts SPRITE_ART, toned by the map's theme as its painter tones ours) and sort
 * with units by their foot. The painter (world/PixelTerrain.ts `spriteAt`) still lays their cast shadows and the
 * wood's floor and records where each stands; this draws them in one instanced batch, two draws a frame.
 *
 * A unit behind a crown is not hidden by it but seen through it: the trees draw after the living and blend by the
 * frame's alpha, which is 0 under a living unit and ≈12/255 under its team paint (render/Renderer.ts reads it as the
 * unit mask). The crown pass draws the crown over everything but those pixels. A second pass then marks the unit
 * pixels a crown stands in front of, once each (the stencil): their alpha goes to `XRAY` (paint a little above), and
 * the screen grade draws them a step darker with their team colour whole, and rims them in light.
 */
import * as THREE from 'three';
import { QuadBatch } from './QuadBatch';
import { FOW_FOOT, FOW_VEIL, fogMasked, fowUniforms } from './FogView';
import { PPU } from './Renderer';
import { SHADOW } from '../pixel/trees';
import { halfLevel } from '../pixel/halfLevel';
import type { PixelTerrain } from '../world/PixelTerrain';

const ATLAS_W = 1024;
/** Atlas texels an art pixel: the units' and buildings' density, so 4× trees keep theirs (2× art and ours are doubled). */
const D = 4;
/** The frame alpha a unit's pixel takes behind a crown (render/Renderer.ts reads it back: 24/255 its body, ≈35/255 its paint). */
const XRAY = 24 / 255;

/** An atlas texel's alpha: 0 clear, else 255 leafy, 254 ink, 253 anything else (bark, snow, stone), told from its
 * painted colour as the painter's softenCanopy tells them (so a theme whose tone takes ink off grey keeps black seams,
 * as it bakes). */
function texel([r, g, b]: [number, number, number]) {
  const ink = r === g && g === b && r <= 0x17;
  return ink ? 254 : g > r && g > b && g > 60 ? 255 : 253;
}

const VERT = /* glsl */ `
attribute vec4 aA; // foot x, y (art px), flip, shade
attribute vec4 aB; // atlas x, y (texels), stamp w, h (art px)
attribute vec4 aC; // anchor x, y (art px), wooded sides (N 1, S 2, W 4, E 8)
uniform vec2 uAtlas;
varying vec2 vUv;
varying float vShade;
varying float vSides;
varying float vFow;
${FOW_FOOT}
void main() {
  float lx = uv.x * aB.z, r = (1.0 - uv.y) * aB.w;
  vFow = fowFoot(vec2(aA.x, aA.y + 1.0) / ${PPU.toFixed(1)});
  // the painter's geometry: a stamp's pixel (x, y) lands at (foot − anchor + (x, y)), its row y standing (ay + 1 − y)
  // art px over a foot one row deep, so on screen it covers what the baked one did
  vec3 wp = vec3((aA.x - aC.x + lx) / ${PPU.toFixed(1)}, (aC.y + 1.0 - r) / ${PPU.toFixed(1)}, (aA.y + 1.0) / ${PPU.toFixed(1)});
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vUv = (aB.xy + vec2(aA.z > 0.5 ? aB.z - lx : lx, r) * ${D.toFixed(1)}) / uAtlas;
  vShade = aA.w;
  vSides = aC.z;
}`;

const FRAG = (mark: boolean) => /* glsl */ `
uniform sampler2D map;
uniform vec2 uAtlas;
uniform vec3 uSeam;
varying vec2 vUv;
varying float vShade;
varying float vSides;
varying float vFow;
${FOW_VEIL}
// ink and leaf as the painter's softenCanopy tells them, read from the atlas alpha (texel() below)
bool ink(vec4 c) { return abs(c.a * 255.0 - 254.0) < 0.5; }
// (past the stamp's edge, the crown or sward beside it)
float leafy(vec4 c) { return c.a < 0.5 || c.a > 254.5 / 255.0 ? 1.0 : 0.0; }
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.5 || vFow < 0.25) discard;
  ${
    mark
      ? `gl_FragColor = vec4(0.0, 0.0, 0.0, ${XRAY.toFixed(6)});`
      : `
  // ink between crowns in a wood is a deep-green seam, so a stand reads as one mass outlined only at its rim
  if (vSides > 0.5 && ink(c)) {
    vec2 t = ${D.toFixed(1)} / uAtlas;
    vec4 l = texture2D(map, vUv - vec2(t.x, 0.0)), rr = texture2D(map, vUv + vec2(t.x, 0.0));
    float n = (leafy(l) > 0.5 || ink(l) ? 1.0 : 0.0) + (leafy(rr) > 0.5 || ink(rr) ? 1.0 : 0.0)
      + leafy(texture2D(map, vUv - vec2(0.0, t.y))) + leafy(texture2D(map, vUv + vec2(0.0, t.y)));
    if (n >= 3.0 || (vSides > 14.5 && n >= 2.0)) c.rgb = uSeam;
  }
  gl_FragColor = vec4(fowVeil(min(c.rgb * vec3(vShade, vShade, min(1.0, vShade * 1.05)), 1.0), vFow), 1.0);`
  }
}`;

export class TreeSprites {
  private batch: QuadBatch;
  private mark: THREE.Mesh;
  private atlas: THREE.DataTexture;
  /** Each kind's atlas cell (texel x, y), stamp size and anchor (art px). */
  private cells: { x: number; y: number; w: number; h: number; ax: number; ay: number }[] = [];
  private seen = -1;
  private stopped = false;
  private built = 0;
  /** The painter's colour for a stamp colour (graded and toned by the map's theme), by colour and whether raw. */
  private colours = new Map<number, [number, number, number]>();
  private colour(c: number, raw: boolean) {
    const k = c * 2 + (raw ? 1 : 0);
    let v = this.colours.get(k);
    if (!v) this.colours.set(k, (v = this.terrain.spriteColour(c, raw, raw)));
    return v;
  }

  constructor(
    scene: THREE.Scene,
    private terrain: PixelTerrain,
  ) {
    // a shelf of cells, each the stamp at D with a clear texel round it
    let x = 0,
      y = 0,
      row = 0;
    for (const { st } of terrain.spriteKinds) {
      const w = st.pix.w * D + 2,
        h = st.pix.h * D + 2;
      if (x + w > ATLAS_W) (x = 0), (y += row), (row = 0);
      this.cells.push({ x: x + 1, y: y + 1, w: st.pix.w, h: st.pix.h, ax: st.ax, ay: st.ay });
      x += w;
      row = Math.max(row, h);
    }
    const H = THREE.MathUtils.ceilPowerOfTwo(y + row);
    const data = new Uint8Array(ATLAS_W * H * 4);
    terrain.spriteKinds.forEach(({ st, raw }, k) => {
      const cell = this.cells[k],
        { w, h } = st.pix;
      const at = (x: number, y: number) => {
        const v = x < 0 || y < 0 || x >= w || y >= h ? 0 : st.pix.px[y * w + x];
        return !v || (v & 0xffffff) === SHADOW ? 0 : v & 0xffffff;
      };
      for (let py = 0; py < h; py++)
        for (let px = 0; px < w; px++) {
          // doubled by Scale2x (EPX), as the ground's shader doubles the baked woods at density 2 (PixelTerrain.ts): a
          // stepped edge becomes a 2px diagonal, not a 4px stair; then each of those texels is D/2 across
          const P = at(px, py),
            A = at(px, py - 1),
            B = at(px + 1, py),
            C = at(px - 1, py),
            E = at(px, py + 1);
          const q = [C === A && C !== E && A !== B ? A : P, A === B && A !== C && B !== E ? B : P, E === C && E !== B && C !== A ? C : P, B === E && B !== A && E !== C ? E : P];
          for (let j = 0; j < 4; j++) {
            if (!q[j]) continue;
            const v = this.colour(q[j], raw),
              [r, g, b] = v,
              n = D / 2;
            for (let dy = 0; dy < n; dy++)
              for (let dx = 0; dx < n; dx++) {
                const o = ((cell.y + (py * 2 + (j >> 1)) * n + dy) * ATLAS_W + cell.x + (px * 2 + (j & 1)) * n + dx) * 4;
                data[o] = r;
                data[o + 1] = g;
                data[o + 2] = b;
                data[o + 3] = texel(v);
              }
          }
        }
    });
    this.atlas = new THREE.DataTexture(data, ATLAS_W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.atlas.magFilter = THREE.NearestFilter;
    // (the half level for the wide zooms, drawn 2:1, as the units' sheets have: pixel/halfLevel.ts)
    this.atlas.minFilter = THREE.NearestMipmapNearestFilter;
    this.atlas.mipmaps = [{ data, width: ATLAS_W, height: H }, { data: new Uint8Array(halfLevel(data, ATLAS_W, H).buffer), width: ATLAS_W >> 1, height: H >> 1 }];
    this.atlas.generateMipmaps = false;
    this.atlas.flipY = false;
    this.atlas.colorSpace = THREE.NoColorSpace;
    this.atlas.needsUpdate = true;
    // (the painter's seam is graded, then toned as a crown)
    const seam = terrain.spriteColour(0x1c361b, false, true).map((v) => v / 255);
    const uniforms = { map: { value: this.atlas }, uAtlas: { value: new THREE.Vector2(ATLAS_W, H) }, uSeam: { value: new THREE.Vector3(...seam) }, uFowTex: fowUniforms.uFowTex };
    const mat = (mark: boolean) =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: VERT,
        fragmentShader: FRAG(mark),
        transparent: true,
        depthWrite: !mark,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        // the crown lands where no living unit is (frame alpha 0, its paint ≈0.05), leaving the frame's alpha alone;
        // the mark leaves the colour and lifts a unit's alpha to XRAY (alpha a + XRAY·(1 − a): the land's 1 and a
        // building's 0.875 barely move), once a pixel however many crowns overlap it
        blendSrc: mark ? THREE.ZeroFactor : THREE.DstAlphaFactor,
        blendDst: mark ? THREE.OneFactor : THREE.OneMinusDstAlphaFactor,
        blendSrcAlpha: mark ? THREE.OneMinusDstAlphaFactor : THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
        ...(mark ? { stencilWrite: true, stencilRef: 1, stencilWriteMask: 1, stencilFuncMask: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp } : fogMasked),
      });
    this.batch = new QuadBatch(scene, mat(false), [
      ['aA', 4],
      ['aB', 4],
      ['aC', 4],
    ]);
    // after the living (1) and buildings (1), before effects (9+) and flyers (30); the mark after the crowns, whose
    // depth tells it which crowns stand in front of a unit
    this.batch.mesh.renderOrder = 1.3;
    this.mark = new THREE.Mesh(this.batch.mesh.geometry, mat(true));
    this.mark.frustumCulled = false;
    this.mark.position.copy(this.batch.mesh.position);
    this.mark.matrixAutoUpdate = false;
    this.mark.updateMatrix();
    this.mark.renderOrder = 1.31;
    scene.add(this.mark);
    void this.loadGen();
    void this.loadHi();
  }

  /** Our stamps drawn at this density (pixel/trees.ts `hi`) replace their doubled selves, built and folded in a couple
   * of milliseconds a frame and uploaded once, off the first frame's path: built in one go they cost the startup a
   * few hundred milliseconds under load. */
  private async loadHi() {
    const data = this.atlas.image.data as Uint8Array;
    const W = this.atlas.image.width;
    let slice = performance.now(),
      any = false;
    for (const [k, { st, raw }] of this.terrain.spriteKinds.entries()) {
      if (!st.hi) continue;
      if (performance.now() - slice > 2) {
        await new Promise((r) => setTimeout(r));
        if (this.stopped) return;
        slice = performance.now();
      }
      const hi = st.hi(),
        cell = this.cells[k];
      if (hi.w !== cell.w * D || hi.h !== cell.h * D) continue;
      for (let y = 0; y < hi.h; y++)
        for (let x = 0; x < hi.w; x++) {
          const c = hi.px[y * hi.w + x] & 0xffffff,
            o = ((cell.y + y) * W + cell.x + x) * 4;
          if (!hi.px[y * hi.w + x] || c === SHADOW) {
            data[o + 3] = 0;
            continue;
          }
          const v = this.colour(c, raw);
          data[o] = v[0];
          data[o + 1] = v[1];
          data[o + 2] = v[2];
          data[o + 3] = texel(v);
        }
      any = true;
    }
    if (any) this.changed();
  }

  /** The PixelLab stamps that exist replace ours in the atlas (the rest stay ours, doubled, or drawn at this density). The images decode off the
   * main thread, and are folded in a couple of milliseconds a frame and uploaded once: done in one go, the first second
   * of a battle (and the title behind it) dropped a frame. */
  private async loadGen() {
    if (!this.terrain.spriteArt) return;
    const base = `${import.meta.env.BASE_URL}gen/trees/${this.terrain.spriteArt}/`;
    let meta: { stamps: Record<string, { w: number; h: number }> };
    try {
      const res = await fetch(base + 'meta.json');
      if (!res.ok) return;
      meta = await res.json();
    } catch {
      return;
    }
    const jobs = this.terrain.spriteKinds.flatMap(({ id, st, raw }, k) => {
      // (our crowns drawn at this density outdo the 2× generated ones)
      if (st.hi) return [];
      // a stone lying in grass is its boulder lifted toward the sward, as the painter tints ours (PixelTerrain.ts)
      const stone = id.startsWith('fieldStone-') && !meta.stamps[id];
      const src = stone ? id.replace('fieldStone', 'boulder') : id;
      const m = meta.stamps[src],
        cell = this.cells[k];
      // (4× art fills its cell texel for texel; 2× art is doubled)
      const s = m ? (cell.w * D) / m.w : 0;
      if (!m || (s !== 1 && s !== 2) || m.h * s !== cell.h * D) return [];
      const bitmap = fetch(`${base}${src}.png`)
        .then((r) => r.blob())
        .then((b) => createImageBitmap(b))
        .catch(() => null);
      return [{ raw, stone, m, s, cell, bitmap }];
    });
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d', { willReadFrequently: true })!;
    const data = this.atlas.image.data as Uint8Array;
    const W = this.atlas.image.width;
    let slice = performance.now();
    for (const { raw, stone, m, s, cell, bitmap } of jobs) {
      const im = await bitmap;
      if (this.stopped) return;
      if (!im) continue;
      if (performance.now() - slice > 2) {
        await new Promise((r) => setTimeout(r));
        if (this.stopped) return;
        slice = performance.now();
      }
      cv.width = m.w;
      cv.height = m.h;
      ctx.drawImage(im, 0, 0);
      im.close();
      const d = ctx.getImageData(0, 0, m.w, m.h).data;
      const lift = (v: number) => (stone ? Math.min(255, Math.floor(v * 0.8 + 40)) : v);
      for (let y = 0; y < m.h * s; y++)
        for (let x = 0; x < m.w * s; x++) {
          const i = (((y / s) | 0) * m.w + ((x / s) | 0)) * 4,
            o = ((cell.y + y) * W + cell.x + x) * 4;
          const on = d[i + 3] > 127;
          const v = this.colour((lift(d[i]) << 16) | (lift(d[i + 1]) << 8) | lift(d[i + 2]), raw);
          const [r, g, b] = on ? v : [0, 0, 0];
          data[o] = r;
          data[o + 1] = g;
          data[o + 2] = b;
          data[o + 3] = on ? texel(v) : 0;
        }
    }
    this.changed();
  }

  /** Art folded into the atlas: its half level again, and both uploaded. */
  private changed() {
    const img = this.atlas.image as { data: Uint8Array; width: number; height: number };
    (this.atlas.mipmaps[1] as { data: Uint8Array }).data.set(halfLevel(img.data, img.width, img.height));
    this.atlas.needsUpdate = true;
  }

  /** Stop folding stamps in (the game is gone). */
  dispose() {
    this.stopped = true;
  }

  /** Rebuild the instances when the painter has placed or dropped any (at most a few times a second while it paints). */
  frame(now: number) {
    const v = this.terrain.spriteVersion;
    if (v === this.seen || now - this.built < 0.25) return;
    this.seen = v;
    this.built = now;
    const b = this.batch;
    b.begin();
    for (const at of this.terrain.spriteAt.values())
      for (let j = 0; j < at.length; j += 6) {
        const c = this.cells[at[j]];
        const o = b.next() * 12,
          d = b.d;
        d[o] = at[j + 1];
        d[o + 1] = at[j + 2];
        d[o + 2] = at[j + 3];
        d[o + 3] = at[j + 4];
        d[o + 4] = c.x;
        d[o + 5] = c.y;
        d[o + 6] = c.w;
        d[o + 7] = c.h;
        d[o + 8] = c.ax;
        d[o + 9] = c.ay;
        d[o + 10] = at[j + 5];
        d[o + 11] = 0;
      }
    b.finish();
    this.mark.geometry = b.mesh.geometry;
    this.mark.visible = b.mesh.visible;
  }
}
