import type { XYZ } from '../core/vec';
import * as THREE from 'three';
import { N, WORLD } from '../world/GameMap';

// Pixel art wants exact palette values: no colour-space conversion anywhere.
THREE.ColorManagement.enabled = false;

export type Quality = 'high' | 'medium' | 'low';

/** One world unit = 8 art pixels: a 2-unit tile is 16px, the art's native grid. */
export const PPU = 8;
/** A unit's art pixels per world unit: units stand at half the field's scale (small men, big buildings: the
 *  user's call of 2026-12-09, toward SupCom and AoE2), their 2× generated texels one frame texel at density 4. */
export const UPU = PPU * 2;
/** The night light map's side: one texel per world unit, so a window's pool is a few texels wide. */
export const LIGHT_N = N * 2;

/**
 * The map's oblique projection: ground maps 1:1 to the screen, height lifts things
 * straight up, and depth sorts by how far south something stands (painter's order).
 */
export class PixelCamera extends THREE.OrthographicCamera {
  cx = 96;
  cz = 96;
  viewW = 40;
  viewH = 22;
  constructor() {
    super(-1, 1, 1, -1, -1, 1);
  }
  setView(cx: number, cz: number, w: number, h: number) {
    this.cx = cx;
    this.cz = cz;
    this.viewW = w;
    this.viewH = h;
    this.updateProjectionMatrix();
  }
  override updateProjectionMatrix() {
    if (this.cx === undefined) return super.updateProjectionMatrix();
    const D = WORLD + 20;
    const sx = 2 / this.viewW,
      sy = 2 / this.viewH;
    // x' = (x-cx)·sx ; y' = (y - (z-cz))·sy ; z' = -(z-cz)/D
    this.projectionMatrix.set(sx, 0, 0, -this.cx * sx, 0, sy, -sy, this.cz * sy, 0, 0, -1 / D, this.cz / D, 0, 0, 0, 1);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }
}

/** The grim stage of the screen grade: how much saturation the world keeps, the midtone power, the vignette. */
const GRIM = { keep: 0.68, mid: 1.04, vignette: 0.22 };

export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new PixelCamera();
  readonly sunDir = new THREE.Vector3(-0.5, 0.85, 0.28).normalize();
  quality: Quality = 'high';
  /** Screen pixels per art pixel: ~180 art rows and at least ~320 art columns on screen (6x at 1080p), a base and
   *  its approaches in one view. May be fractional while the wheel glides (CameraRig); it rests on a whole one. */
  // (6x at 1080p, after the user played the 10x opening of 2026-12-09, "hella far in": a man ~53 px tall, a
  // building at its new size, the base and its approaches at once, as SupCom and AoE2 open. The width bound keeps
  // phones and narrow windows from zooming in past a usable field; the wheel zooms out to icons at 1x and the war
  // table past it)
  scale = Math.max(4, Math.round(Math.min(window.innerHeight / 180, window.innerWidth / 320)));
  /** The closest the wheel zooms: ~68 art rows on screen (16x at 1080p), or the opening zoom where that is closer. */
  readonly maxScale = Math.max(this.scale, Math.round(window.innerHeight / 67.5));
  /** The wheel's rungs: every whole scale, so a notch is a small step (odd ones set a unit's art pixels 2 and 3
   *  screen pixels wide by turns; the glide passes through fractional ones anyway). */
  readonly ladder = Array.from({ length: this.maxScale }, (_, i) => i + 1);
  private rt: THREE.WebGLRenderTarget;
  private blitScene = new THREE.Scene();
  private blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private blitMat: THREE.ShaderMaterial;
  rtW = 1;
  rtH = 1;
  /**
   * Low-res frame texels per art pixel: the largest power of two at or under the scale, up to 4. A unit stands at
   * half the field's scale (UPU) in its 2× generated texels (pixel/genArt.ts), so at 4 one of them is one frame
   * texel; our 1× art covers 4×4. Toward 1× units fade to blips (pixel/strategic.ts, GameView).
   */
  get density() {
    return this.scale >= 4 ? 4 : this.scale >= 2 ? 2 : 1;
  }
  /**
   * Light on the ground, four bytes per texel (LIGHT_N², interleaved): night light as a colour (rgb, its
   * brightest channel the strength: amber torchlight, sea-green ley, lavender moonlight …), seen only in the
   * dark, and firelight (a), which warms the ground by day too. Painted by render/Sky.ts.
   */
  readonly lightMap = new Uint8Array(LIGHT_N * LIGHT_N * 4);
  /** The light map as a texture (rgb night light, seen only in the dark; a firelight), sampled at xz / WORLD. */
  readonly lightTex = new THREE.DataTexture(this.lightMap, LIGHT_N, LIGHT_N, THREE.RGBAFormat, THREE.UnsignedByteType);

  constructor(container: HTMLElement, signal?: AbortSignal) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, depth: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.domElement.style.imageRendering = 'pixelated';
    container.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x05070a);
    // world matrices are brought up to date in render(), skipping what is hidden
    this.scene.matrixWorldAutoUpdate = false;
    // fallback lighting for the few plain meshes left (projectile bodies, markers)
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const sun = new THREE.DirectionalLight(0xfff0dd, 2.2);
    sun.position.copy(this.sunDir);
    this.scene.add(sun);

    this.lightTex.magFilter = this.lightTex.minFilter = THREE.LinearFilter;
    // (a stencil, so render/TreeSprites.ts marks a unit seen through the crowns once a pixel)
    this.rt = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: true, generateMipmaps: false });
    // final grade (docs/ART-DIRECTION.md): the pack's candy hues pulled earthy, then the grim
    // stage: desaturation that spares team colours, fire and magic, a lower midtone curve, cold
    // shadows and warm light, a soft vignette. grade() in pixel/palette.ts is its CPU twin.
    this.blitMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        map: { value: this.rt.texture },
        uGreenHue: { value: 0.3 },
        uGreenSat: { value: 0.95 },
        uGreenVal: { value: 0.7 },
        uBlueShift: { value: 0.07 },
        uBlueVal: { value: 0.86 },
        uTanSat: { value: 0.95 },
        uTanVal: { value: 0.95 },
        uContrast: { value: 1.12 },
        uSat: { value: 1.0 },
        uGamma: { value: 1.12 },
        uKeep: { value: GRIM.keep },
        uMid: { value: GRIM.mid },
        uVig: { value: GRIM.vignette },
        uNight: { value: 0 },
        uStorm: { value: 0 },
        uTime: { value: 0 },
        uLight: { value: this.lightTex },
        // the painted ground and where the tree crowns stand (world UV), when a game has them: setGround()
        uGround: { value: null },
        uCanopy: { value: null },
        uGroundOn: { value: 0 },
        // the ground's view rectangle (centre x, z, width, height in world units) and art-pixel size
        uView: { value: new THREE.Vector4() },
        uPx: { value: 1 },
        uDen: { value: 1 },
        // one frame texel in UV
        uTexel: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv;
        uniform float uGreenHue, uGreenSat, uGreenVal, uBlueShift, uBlueVal, uTanSat, uTanVal, uContrast, uSat, uGamma, uKeep, uMid, uVig, uNight, uStorm, uPx, uDen, uTime;
        uniform sampler2D uLight, uGround, uCanopy; uniform vec4 uView; uniform float uGroundOn; uniform vec2 uTexel;
        // a unit seen through a tree crown (render/TreeSprites.ts): its body's alpha 24/255, its paint's ≈35/255
        float xray(float a){ return step(19.5 / 255.0, a) * (1.0 - step(40.5 / 255.0, a)); }
        // 4x4 ordered dither, per art pixel: light falls off in pixel steps, not a smooth airbrush
        float bayer(vec2 p){
          vec2 q = mod(floor(p), 4.0);
          int i = int(q.x) + int(q.y) * 4;
          float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
          for (int k = 0; k < 16; k++) if (k == i) return (m[k] + 0.5) / 16.0;
          return 0.5;
        }
        vec3 rgb2hsv(vec3 c){
          vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
          vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
          vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
          float d = q.x - min(q.w, q.y);
          return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
        }
        vec3 hsv2rgb(vec3 c){
          vec3 p = abs(fract(c.xxx + vec3(0.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0);
          return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
        }
        // weight of a hue inside a soft band [a,b]
        float band(float h, float a, float b){ return smoothstep(a - 0.03, a + 0.02, h) * (1.0 - smoothstep(b - 0.02, b + 0.03, h)); }
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // one layer of the storm's rain at art pixel p: slanted streaks in a cell grid, falling at speed art px a second
        // (sheared so a streak steps one pixel aside every three down, as a pixel artist draws it)
        float rain(vec2 p, vec2 cell, float len, float speed, float k){
          vec2 q = vec2(p.x + 0.34 * p.y, p.y - uTime * speed);
          vec2 id = floor(q / cell);
          vec2 f = q - id * cell;
          // (three draws from one arithmetic hash: three sin() hashes a layer cost half a millisecond of GPU a frame)
          vec3 h = fract(vec3(id.xyx) * vec3(0.1031, 0.103, 0.0973));
          h += dot(h, h.yxz + 33.33);
          h = fract((h.xxy + h.yzz) * h.zyx);
          if (h.z >= k) return 0.0;
          float ox = floor(h.x * cell.x), oy = floor(h.y * (cell.y - len));
          return step(ox, f.x) * step(f.x, ox + 1.0) * step(oy, f.y) * step(f.y, oy + len) * (0.6 + 0.4 * step(oy + len * 0.5, f.y));
        }
        // how pale the painted ground is at world point w: light and grey (snow, pale stone), not light and green
        // (the Vale's sward is as light as snow before the grade pulls it down); under a tree crown it counts as dark
        float paleAt(vec2 w){
          vec2 uv = w / ${WORLD.toFixed(1)};
          vec3 t = texture2D(uGround, uv).rgb;
          float chroma = max(t.r, max(t.g, t.b)) - min(t.r, min(t.g, t.b));
          return (dot(t, vec3(0.299, 0.587, 0.114)) - chroma) * (1.0 - step(0.5 / 255.0, texture2D(uCanopy, uv).r));
        }
        void main(){
          vec4 src = texture2D(map, vUv);
          // behind a crown: graded as the unit (or its paint) it is, then drawn a step darker below; the crown's texels
          // round it take a light rim, so the figure reads at a glance and doesn't sink into the wood as a blot
          float seen = xray(src.a);
          float rim = (1.0 - seen) * step(0.5, src.a) * max(max(xray(texture2D(map, vUv + vec2(uTexel.x, 0.0)).a), xray(texture2D(map, vUv - vec2(uTexel.x, 0.0)).a)),
            max(xray(texture2D(map, vUv + vec2(0.0, uTexel.y)).a), xray(texture2D(map, vUv - vec2(0.0, uTexel.y)).a)));
          if (seen > 0.5) src.a = step(30.5 / 255.0, src.a) * 12.0 / 255.0;
          vec3 c = src.rgb;
          // unit sprites write alpha 0 (pixel/sprites.ts): they take the night and dusk grades lighter
          // than the land, or every army went the ground's grey-brown and only rings told them apart
          // a building's body writes 0.875 (pixel/sprites.ts tagPaint): at night it keeps a step more of its own light
          // than the land, or every hall sank to a black block on the moonlit field
          float bld = step(0.8, src.a) * (1.0 - step(0.95, src.a));
          float unit = (1.0 - src.a) * (1.0 - bld);
          // a unit's team paint is tagged ≈12/255 (pixel/unitBatch.ts): it keeps its colour, whatever the hue (a
          // yellow side went through the earth pull to tan, a green one through the foliage pull to sward)
          float paint = step(9.5 / 255.0, src.a) * (1.0 - step(15.5 / 255.0, src.a));
          vec3 hsv = rgb2hsv(c);
          float sat = step(0.12, hsv.y);
          // a bright, saturated green is light, not leaf (Bitterium, spell glow): it skips the foliage pulls
          float glowing = smoothstep(0.82, 0.95, hsv.z) * smoothstep(0.45, 0.6, hsv.y);
          // lime/yellow-greens → deeper true greens (grass, trees, orc skin)
          float g = band(hsv.x, 0.195, 0.36) * sat * (1.0 - glowing) * (1.0 - paint);
          hsv.x = mix(hsv.x, mix(hsv.x, uGreenHue, 0.6), g);
          hsv.y *= mix(1.0, uGreenSat, g);
          hsv.z *= mix(1.0, uGreenVal, g);
          // teal/cyan → Warcraft blue (water, Crown team colour)
          // (land only: side 0's paint is baked onto its steel blue now (pixel/mw.ts toTeamHue), and on a unit the
          // shift took the Council's sea-green ley to the teal side's own colour)
          float b = band(hsv.x, 0.42, 0.56) * sat * (1.0 - unit);
          hsv.x += uBlueShift * b;
          hsv.z *= mix(1.0, uBlueVal, b);
          // sand, wheat, wood: earthier
          float t = band(hsv.x, 0.06, 0.16) * sat * (1.0 - paint);
          hsv.y *= mix(1.0, uTanSat, t);
          hsv.z *= mix(1.0, uTanVal, t);
          hsv.y = clamp(hsv.y * uSat, 0.0, 1.0);
          c = hsv2rgb(hsv);
          // deeper shadows, brighter lights: an S-ish curve around mid-grey
          c = pow(c, vec3(uGamma));
          c = (c - 0.5) * uContrast + 0.5;
          c = clamp(c, 0.0, 1.0);
          // ---- grim stage ----
          vec3 g2 = rgb2hsv(c);
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          // what keeps its colour: team blue and red, fire, magic glows
          // (team hues count from a lower saturation: the steel-blue ramp fell under the vivid cut and
          // sank into the moonlight at night)
          float team = max((band(g2.x, 0.56, 0.7) + step(0.955, g2.x) + 1.0 - step(0.02, g2.x)) * smoothstep(0.24, 0.46, g2.y), paint);
          // bright, saturated pixels that aren't foliage: fire, sparks, spells (leaves never glow)
          float leafy = band(g2.x, 0.15, 0.45) * (1.0 - glowing) * (1.0 - paint);
          float glow = smoothstep(0.72, 0.92, g2.z) * smoothstep(0.4, 0.65, g2.y) * (1.0 - leafy);
          // (tagged paint keeps all of it: at 0.85 a lemon seat greyed toward the Council's brass)
          float keep = clamp(max(max(team * 0.85, paint), glow), 0.0, 1.0);
          // foliage and grass lose a little more colour (the meadow outshone the armies), not value
          c = mix(vec3(lum), c, mix(uKeep, 1.0, keep) * (1.0 - 0.24 * leafy * sat));
          // foliage and grass sit lower still, and a touch cooler (sage, not spring green): the land is
          // darker and duller than what stands on it
          c *= 1.0 - 0.05 * leafy * sat;
          c *= mix(vec3(1.0), vec3(0.98, 0.99, 1.05), leafy * sat);
          // a lower midtone curve: the world lives in the bottom half of the range
          c = pow(c, vec3(uMid));
          // cold shadows, dull-amber light
          c *= mix(vec3(0.9, 0.96, 1.04), vec3(1.06, 1.02, 0.92), smoothstep(0.12, 0.7, lum));
          // night: the land goes dark and cold; fire, spells and team colours still burn
          // (a touch above black: the grim grade already sits low, and armies must still read)
          // moonlight drains colour (eyes lose it in the dark) and lays a cold blue over what's left,
          // deepening shadows rather than lifting them into a flat teal wash
          // moonlight as a gradient map on value, not a flat blue multiply: shadows sink to indigo but
          // never to black (dark hide and leather crushed there), mids go slate, highlights a cool silver;
          // a third of each material's own colour rides on top so meadow, road and stone stay apart
          vec3 grad = lum < 0.5 ? mix(vec3(0.055, 0.05, 0.1), vec3(0.2, 0.235, 0.33), lum * 2.0) : mix(vec3(0.2, 0.235, 0.33), vec3(0.5, 0.52, 0.58), lum * 2.0 - 1.0);
          vec3 moon = grad * mix(vec3(1.0), c / max(lum, 0.04), 0.35);
          // the land (not the living, nor their paint, which keep the map above): its value through a steeper curve
          // in the mids, so the ground's grain and the meadow's swards survive, and more of each material's own hue
          // under a cool moon (moonlit greens, grey roads and stone), where the map above took every field to one navy
          // (night is carried by a cool cast and drained colour, not by darkness: at 0.3 to 0.6 of the day's value
          // the field sat at 35 to 48 of 255 and read as a black screen. At seven tenths, meadow, road and forest still
          // went to one slate murk ("AoE2 never hides the board", 2026-12-10): now about 0.85 of it, with a floor, so
          // night is a mood and the board stays plain)
          float fv = lum < 0.45 ? 0.05 + 0.82 * lum : 0.419 + 0.62 * (lum - 0.45);
          // (timber, thatch and stone are darker than grass: a building's darks get a floor)
          fv += bld * 0.05 * (1.0 - smoothstep(0.2, 0.45, lum));
          // pale warm ground (straw, sand, dust) a step darker under the moon: taken to slate as the sward is, the
          // Tithefields and the Cinderwaste sat brighter by night than moonlit snow and read as snowed over (snow, sunlit
          // cream by day, is paler still and keeps its light)
          float warmPale = smoothstep(0.02, 0.1, c.r - c.b) * smoothstep(0.3, 0.5, lum) * (1.0 - smoothstep(0.6, 0.7, lum)) * (1.0 - bld);
          fv *= 1.0 - 0.3 * warmPale;
          // (two thirds of each material's hue, under a gentler blue: at under half, grass and dirt were one slate)
          vec3 moonLand = fv * mix(vec3(1.0), c / max(lum, 0.04), 0.68 + 0.05 * warmPale) * mix(vec3(0.86, 0.97, 1.17), vec3(0.9, 0.97, 1.12), warmPale) * 1.06;
          moon = mix(moonLand, moon, step(0.5, unit));
          // warm mid-tones (skin, leather, timber) keep a step more of their light
          float warmMid = band(g2.x, 0.02, 0.14) * smoothstep(0.15, 0.35, g2.y) * smoothstep(0.06, 0.18, lum) * (1.0 - smoothstep(0.45, 0.7, lum));
          moon += c * 0.2 * warmMid;
          // torchlight around buildings: warm, and colour comes back; stepped so it reads as pixel art
          vec2 world = uView.xy + (vUv - 0.5) * vec2(uView.z, -uView.w);
          // (read at the frame texel's centre: read per screen pixel, a pool's steps and a flame's edge fell between art
          // pixels; per art pixel at density 2, its steps and dither were 4px blocks beside the 2× sprites)
          vec4 L4 = texture2D(uLight, (floor(world * ${PPU.toFixed(1)} * uDen) + 0.5) / (${PPU.toFixed(1)} * uDen) / ${WORLD.toFixed(1)});
          float lamp = max(L4.r, max(L4.g, L4.b));
          float lit = max(lamp, L4.a);
          // the light's own colour, normalised (amber torchlight is (1, 0.8, 0.55)); where fire outshines it, fire's
          vec3 tint = lamp >= L4.a && lamp > 0.004 ? L4.rgb / lamp : vec3(1.0, 0.8, 0.55);
          // (twelve steps, so the dither between them is fine: fewer left a visible screen-door of warm and cold dots)
          lit = clamp(floor(lit * 12.0 + bayer(gl_FragCoord.xy / uPx)) / 12.0, 0.0, 1.0);
          // (half the ground's own colour drains first: torchlight multiplied straight onto grass went olive)
          // (hotter and more orange toward a pool's core: one flat ochre read as a stain, not a fire)
          // (for amber, tint·1.2 is (1.2, 0.95, 0.66) and its core (1.5, 1.02, 0.56): the torchlight as it was)
          // (a cool light, the Elms' silver, the Council's ley, the Mouth's violet, drains more of it: half a brown yard's
          // red kept under a silver pool read as a pale lilac sheet over every such base)
          float own = mix(0.2, 0.5, smoothstep(0.0, 0.3, tint.r - tint.b));
          vec3 lampC = mix(vec3(lum), c, own) * mix(tint * 1.2, pow(tint, vec3(1.7)) * 1.5, smoothstep(0.45, 0.95, lit));
          // (and a little light of its own in a pool's core: multiplied alone, a lamp on dark timber stayed dark timber)
          // (more on a building's face, so a lit wall reads as lit, not as the yard's glow seen through it)
          // (moonlight, near white, is a softer light than a flame: at full a silver pool lit a brown yard lighter by night
          // than by day, a pale lilac sheet under every Elms work)
          float pale = smoothstep(0.85, 0.95, min(tint.r, min(tint.g, tint.b)));
          lampC += tint * (0.15 + 0.12 * bld) * smoothstep(0.2, 0.8, lit) * (1.0 - 0.6 * pale);
          vec3 nightC = mix(moon, lampC, lit * (0.9 - 0.35 * pale));
          // team colour holds through the night (at 0.35 a mixed melee by the hall went one dark mass)
          // (all of it now, a touch lifted: Lionguard steel-blue still sank into the moonlight at 0.8)
          // blue team pixels also lift a value step: the moonlit ground is blue too, and steel-blue
          // sank into it while oxblood stood out
          // highlights (steel edges, bone, weapon tips, a lit rim) keep most of their day value, so unit
          // types still read apart at night; foliage never counts as a highlight
          // (blues are exempt: a pale-blue team ring drained to a beige checker round the units' feet)
          float hiLite = smoothstep(0.5, 0.7, lum) * (1.0 - leafy * sat) * (1.0 - band(g2.x, 0.5, 0.72) * step(0.08, g2.y));
          nightC = mix(nightC, mix(vec3(lum), c, 0.6) * 0.75, hiLite * 0.75);
          float blueTeam = band(g2.x, 0.56, 0.7) * smoothstep(0.24, 0.46, g2.y);
          // ...and red team pixels more (oxblood is dark: it fell below the moonlit ground and read black)
          float redTeam = (step(0.955, g2.x) + 1.0 - step(0.02, g2.x)) * smoothstep(0.4, 0.6, g2.y);
          // (scaled down to fit rather than clipped: a clipped red kept its green and blue and went salmon;
          // and less on units, which keep more of their own light through the grade below)
          vec3 teamC = c * vec3(1.06, 1.0, 0.96) * (1.0 + 0.45 * blueTeam + mix(0.8, 0.15, unit) * redTeam);
          teamC *= min(1.0, 0.94 / max(max(teamC.r, teamC.g), max(teamC.b, 0.01)));
          nightC = mix(nightC, teamC, clamp(glow * 0.9 + team, 0.0, 1.0));
          // a lightning flash lights the field for an instant: at night it shows the land as by day, not a brighter dark
          float flash = max(uStorm - 1.0, 0.0);
          c = mix(c, nightC, uNight * (1.0 - 0.6 * flash) * (1.0 - 0.5 * unit - 0.2 * bld));
          // the living are lifted at night (here and in pixel/unitBatch.ts) to stand above the moonlit sward, but
          // moonlit snow sits right at that value: on it every army parted from the ground by hue alone. On pale ground
          // they sink a step instead and stand dark on the snow, as they do by day.
          // - The ground is the painted terrain behind this pixel, not the frame, so a packed army doesn't hide it
          //   from its own middle.
          // - Team colour and glows don't sink; highlights keep half their light (a moonlit rim on a dark figure).
          //   The team's darker steps lift a little, or they sank into the darkened body (teamcheck on snow).
          // - Not in a lamp's pool or a lightning flash: the ground isn't moonlit snow there.
          if (unit > 0.5 && uGroundOn > 0.5 && uNight > 0.0) {
            float pv = paleAt(world) + paleAt(world + vec2(1.5, 0.0)) + paleAt(world - vec2(1.5, 0.0)) + paleAt(world + vec2(0.0, 1.5)) + paleAt(world - vec2(0.0, 1.5));
            float onPale = smoothstep(0.45, 0.62, pv / 5.0) * uNight * (1.0 - lit) * (1.0 - 0.6 * flash);
            float held = clamp(glow + team, 0.0, 1.0);
            c *= 1.0 - 0.4 * onPale * (1.0 - held) * (1.0 - 0.5 * hiLite);
            // (scaled up to fit, never past: a pale-blue step lifted whole went white)
            float teamLift = 0.3 * onPale * clamp(team, 0.0, 1.0) * (1.0 - smoothstep(0.35, 0.6, dot(c, vec3(0.299, 0.587, 0.114))));
            c *= clamp(0.94 / max(max(c.r, c.g), max(c.b, 0.01)), 1.0, 1.0 + teamLift);
          }
          // a lamp's flame: a light texel at full strength is a lamp alone (pools stop below it, render/Sky.ts POOL_MAX),
          // and its eight art pixels square hold a small flame drawn here, in the light's own colour with a white heart,
          // ringed by a dithered halo (not over the living who pass before it)
          vec2 cell = floor(world);
          vec4 Lc = uNight > 0.1 ? texture2D(uLight, (cell + 0.5) / ${WORLD.toFixed(1)}) : vec4(0.0);
          float lampOn = step(0.99, max(Lc.r, max(Lc.g, Lc.b))) * (1.0 - step(0.5, unit)) * smoothstep(0.1, 0.5, uNight);
          if (lampOn > 0.0) {
            vec2 lp = floor(world * ${PPU.toFixed(1)}) - cell * ${PPU.toFixed(1)};
            float fx = abs(lp.x - 4.0);
            // (its tip flickers, at its own pace)
            float tip = step(0.25, fract(uTime * 6.0 + hash(cell) * 7.0)) * step(fx, 0.0) * step(abs(lp.y - 2.0), 0.0);
            float body = max(step(fx, 1.0) * step(3.0, lp.y) * step(lp.y, 4.0), max(tip, step(fx, 0.0) * step(abs(lp.y - 5.0), 0.0)));
            float heart = step(fx, 0.0) * step(3.0, lp.y) * step(lp.y, 4.0);
            float halo = (1.0 - body) * step(length(lp + 0.5 - vec2(4.5, 4.0)), 3.3) * step(0.45, bayer(lp + cell * 3.0));
            vec3 lt = Lc.rgb / max(Lc.r, max(Lc.g, Lc.b));
            c = mix(c, mix(c, lt * 0.95, 0.4), halo * lampOn);
            c = mix(c, mix(lt, vec3(1.0, 0.97, 0.86), heart), body * lampOn);
          }
          // firelight by day: a burning building warms the ground and walls round it, in steps
          // (sixteen: at eight, each step on bright snow or sand was a hard warm checker round every burning roof)
          float fireLit = clamp(floor(L4.a * 16.0 + bayer(gl_FragCoord.xy / uPx)) / 16.0, 0.0, 1.0);
          // (eased on bright ground: added in full, snow and sand blew out to an orange-white disc round a burning man)
          float fireK = 1.0 - 0.7 * smoothstep(0.35, 0.9, dot(c, vec3(0.299, 0.587, 0.114)));
          c += c * vec3(0.9, 0.42, 0.08) * fireLit * fireK * (1.0 - uNight);
          // dusk and dawn: halfway, green land blended with cold blue passed through teal; a drained,
          // rose-grey cast peaks there instead and is gone by full day and full night
          float dusk = 4.0 * uNight * (1.0 - uNight);
          // (a low, warm sun: lit sides go amber, the darks stay cool, instead of everything to ash grey)
          float dl = dot(c, vec3(0.299, 0.587, 0.114));
          vec3 duskC = mix(vec3(dl), c, 0.75) * mix(vec3(0.94, 0.84, 1.08), vec3(1.16, 0.96, 0.76), smoothstep(0.08, 0.45, dl));
          // (tagged paint holds whole through dusk, as through the night and the storm)
          c = mix(c, duskC, dusk * 0.55 * (1.0 - 0.4 * unit) * (1.0 - clamp(glow + max(team * 0.5, paint), 0.0, 1.0)));
          // a ley storm: a bruised violet cast, and the flash of its lightning
          // (half the colour drains, the rest goes to a dark bruise; team colours and glows hold whole)
          // The living keep their own value and colour under only a breath of the cast, so the land darkens and
          // bruises round fighters who stand out of it: graded at half, every man went the land's grey-violet and
          // an open-field fight read as one flat mass.
          float sl = dot(c, vec3(0.299, 0.587, 0.114));
          // (a violet shift more than a darkening, at night above all: at 0.66 of its value a night storm went black)
          // (a cold, dark cast with only a breath of violet, which belongs to the sky, the rain and the flash: tinted
          // red over blue, roads went pink and the whole land one mauve, a colour filter rather than weather)
          // (an overcast, not a filter: drained by 0.38 and dimmed to 0.7, the Vale went one dark grey with road, grass and
          // wood a step apart, and snow went lavender; it keeps the land's hues and most of its light, a little cooler)
          vec3 stormC = mix(vec3(sl), c, 0.75) * mix(vec3(0.86, 0.86, 0.91), vec3(0.92, 0.92, 1.04), uNight);
          stormC = mix(stormC, c, clamp(glow + team, 0.0, 1.0));
          stormC = mix(stormC, c * vec3(0.96, 0.94, 1.02), unit);
          c = mix(c, stormC, min(uStorm, 1.0) * 0.9);
          // the flash lifts what is lit and leaves the darks: a flat violet added over the screen washed every
          // outline and team colour to the same lavender (and the living are lit in their own colour)
          // (eased on bright ground, as firelight is, and capped: snow under a full flash went white across the screen,
          // a glare to look at and nothing to read)
          // (the land lit in its own colours, a breath cold: a violet lift, red and blue up and green down, turned roads
          // pink, grass grey-blue and snow lilac for the instant, a colour filter rather than light: director r31)
          float fl0 = dot(c, vec3(0.299, 0.587, 0.114));
          c += mix(c * vec3(0.8, 0.82, 0.9) + vec3(0.05, 0.055, 0.07), c * 0.7, unit) * flash * (1.0 - 0.75 * smoothstep(0.3, 0.8, fl0));
          float fl1 = dot(c, vec3(0.299, 0.587, 0.114));
          c *= min(1.0, max(0.8, fl0) / max(fl1, 0.001));
          // the storm's rain, anchored to the ground so it doesn't slide with the camera: two layers, near and far,
          // a drizzle while it gathers and a downpour once it breaks; pale violet, so it reads on grass, road and snow
          float rk = min(uStorm, 1.0);
          if (rk > 0.0) {
            // (at the frame's own texel, as fine as the men: at the art pixel a streak was a 6 px bar at the opening zoom)
            vec2 ap = floor(world * ${PPU.toFixed(1)} * uDen) + 0.5;
            float d = uDen;
            float r = max(rain(ap, vec2(13.0, 37.0) * d, 6.0 * d, 230.0 * d, 0.8 * rk), 0.7 * rain(ap + vec2(5.0, 11.0) * d, vec2(19.0, 53.0) * d, 9.0 * d, 320.0 * d, 0.6 * rk));
            float rl = dot(c, vec3(0.299, 0.587, 0.114));
            // (lighter than what it falls over on dark ground, darker on snow: a streak reads either way)
            vec3 rc = rl > 0.55 ? c * vec3(0.72, 0.7, 0.86) : mix(c, vec3(0.62, 0.62, 0.8), 0.55) + vec3(0.06, 0.05, 0.1);
            c = mix(c, rc, r * mix(1.0, 0.6, unit));
          }
          // (the body at two thirds of its value, cooled toward the wood's shade; its paint whole)
          c = mix(c, c * vec3(0.62, 0.66, 0.68), seen * (1.0 - paint));
          c = mix(c, mix(vec3(0.74, 0.78, 0.7), vec3(0.5, 0.56, 0.66), uNight), rim * 0.7);
          // vignette
          vec2 dv = (vUv - 0.5) * vec2(1.0, 1.2);
          c *= 1.0 - uVig * smoothstep(0.32, 0.8, length(dv));
          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
        }`,
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blitMat);
    this.blitScene.add(q);
    window.addEventListener('resize', () => this.resize(), { signal });
    this.resize();
  }

  outlineAdd(_o: THREE.Object3D) {}
  outlineRemove(_o: THREE.Object3D) {}

  resize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.frameSize();
  }

  /** The low-res frame for the scale (and the window), not the canvas: a zoom's glide sets it each step. */
  private frameSize() {
    const w = window.innerWidth,
      h = window.innerHeight;
    const k = this.scale / this.density;
    this.rtW = Math.ceil(w / k);
    this.rtH = Math.ceil(h / k);
    this.rt.setSize(this.rtW, this.rtH);
    (this.blitMat.uniforms.uTexel.value as THREE.Vector2).set(1 / this.rtW, 1 / this.rtH);
    // the low-res frame may be a few pixels larger than the window: crop on blit
    const fx = (this.rtW * k) / w,
      fy = (this.rtH * k) / h;
    const q = this.blitScene.children[0] as THREE.Mesh;
    q.scale.set(fx, fy, 1);
    q.position.set(fx - 1, 1 - fy, 0);
  }

  /** World units visible across and down the screen. */
  get viewSize() {
    return { w: this.rtW / PPU / this.density, h: this.rtH / PPU / this.density };
  }

  setScale(s: number) {
    this.scale = s;
    this.frameSize();
  }

  onQuality: (q: Quality) => void = () => {};
  setQuality(q: Quality) {
    this.quality = q;
    this.onQuality(q);
  }

  /** Centre the view on (x, z), snapped so art pixels land on screen pixels. */
  lookAt(x: number, z: number) {
    const { w, h } = this.viewSize;
    const left = Math.round((x - w / 2) * PPU) / PPU;
    const top = Math.round((z - h / 2) * PPU) / PPU;
    this.camera.setView(left + w / 2, top + h / 2, w, h);
  }

  updateShadow(_f: XYZ, _z: number) {}

  /** 0 day … 1 deep night (the grade darkens and cools the world). */
  setNight(v: number) {
    (this.blitMat.uniforms.uNight as { value: number }).value = v;
  }
  /** The painted ground and the canopy map (world UV), for the night grade to see what the living stand against. */
  setGround(ground: THREE.Texture, canopy: THREE.Texture) {
    const u = this.blitMat.uniforms;
    u.uGround.value = ground;
    u.uCanopy.value = canopy;
    u.uGroundOn.value = 1;
  }
  /** The light map changed: upload it. */
  lightsChanged() {
    this.lightTex.needsUpdate = true;
  }
  /** 0 calm, 1 storm cast, above 1 a lightning flash. */
  setStorm(v: number) {
    (this.blitMat.uniforms.uStorm as { value: number }).value = v;
  }

  /** The view as a plain 2D canvas: drawn again and copied at once, while the frame is still in the buffer. */
  still(): HTMLCanvasElement {
    const src = this.renderer.domElement;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    this.render(0);
    c.getContext('2d')!.drawImage(src, 0, 0);
    return c;
  }

  render(dt: number) {
    const r = this.renderer;
    (this.blitMat.uniforms.uTime as { value: number }).value = (this.blitMat.uniforms.uTime.value + dt) % 1000;
    r.info.autoReset = false;
    r.info.reset();
    const cam = this.camera;
    (this.blitMat.uniforms.uView.value as THREE.Vector4).set(cam.cx, cam.cz, cam.viewW, cam.viewH);
    // (screen pixels a frame texel: the light's steps dither on the frame's own grid, 2px blocks at density 2)
    (this.blitMat.uniforms.uPx as { value: number }).value = this.scale / this.density;
    (this.blitMat.uniforms.uDen as { value: number }).value = this.density;
    // only what will be drawn: most of the scene at any moment is hidden pools (effects, selection marks), and
    // three.js would recompose every one of their matrices each frame (anything reading a hidden object's
    // place asks for it: getWorldPosition updates its own chain)
    const kids = this.scene.children;
    for (let i = 0; i < kids.length; i++) if (kids[i].visible) kids[i].updateMatrixWorld();
    r.setRenderTarget(this.rt);
    r.render(this.scene, cam);
    r.setRenderTarget(null);
    r.render(this.blitScene, this.blitCam);
  }
}
