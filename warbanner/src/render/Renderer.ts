import * as THREE from 'three';
import { WORLD } from '../world/GameMap';

// Pixel art wants exact palette values: no colour-space conversion anywhere.
THREE.ColorManagement.enabled = false;

export type Quality = 'high' | 'medium' | 'low';

/** One world unit = 8 art pixels: a 2-unit tile is 16px, the art's native grid. */
export const PPU = 8;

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

export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new PixelCamera();
  readonly sunDir = new THREE.Vector3(-0.5, 0.85, 0.28).normalize();
  quality: Quality = 'high';
  /** Screen pixels per art pixel. */
  scale = 5;
  private rt: THREE.WebGLRenderTarget;
  private blitScene = new THREE.Scene();
  private blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private blitMat: THREE.ShaderMaterial;
  rtW = 1;
  rtH = 1;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, stencil: false, depth: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.domElement.style.imageRendering = 'pixelated';
    container.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x05070a);
    // fallback lighting for the few plain meshes left (projectile bodies, markers)
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const sun = new THREE.DirectionalLight(0xfff0dd, 2.2);
    sun.position.copy(this.sunDir);
    this.scene.add(sun);

    this.rt = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
    // final grade: pull the pack's candy greens toward an earthier, Warcraft-like tone
    this.blitMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { map: { value: this.rt.texture } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(map, vUv).rgb;
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(vec3(l), c, 0.8);
          c *= vec3(1.02, 0.97, 0.88);
          c = (c - 0.5) * 1.08 + 0.47;
          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
        }`,
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blitMat);
    this.blitScene.add(q);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  outlineAdd(_o: THREE.Object3D) {}
  outlineRemove(_o: THREE.Object3D) {}

  resize() {
    const w = window.innerWidth,
      h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.rtW = Math.ceil(w / this.scale);
    this.rtH = Math.ceil(h / this.scale);
    this.rt.setSize(this.rtW, this.rtH);
    // the low-res frame may be a few pixels larger than the window: crop on blit
    const fx = (this.rtW * this.scale) / w,
      fy = (this.rtH * this.scale) / h;
    const q = this.blitScene.children[0] as THREE.Mesh;
    q.scale.set(fx, fy, 1);
    q.position.set(fx - 1, 1 - fy, 0);
  }

  /** World units visible across and down the screen. */
  get viewSize() {
    return { w: this.rtW / PPU, h: this.rtH / PPU };
  }

  setScale(s: number) {
    this.scale = s;
    this.resize();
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

  updateShadow(_f: THREE.Vector3, _z: number) {}

  render(_dt: number) {
    const r = this.renderer;
    r.info.autoReset = false;
    r.info.reset();
    r.setRenderTarget(this.rt);
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    r.render(this.blitScene, this.blitCam);
  }
}
