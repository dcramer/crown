import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
  HueSaturationEffect,
  BrightnessContrastEffect,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export type Quality = 'high' | 'medium' | 'low';

export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly sun: THREE.DirectionalLight;
  readonly sunDir = new THREE.Vector3(-0.55, 0.62, 0.5).normalize();
  readonly hemi: THREE.HemisphereLight;
  private composer: EffectComposer;
  private ao: N8AOPostPass;
  private bloom: BloomEffect;
  private effectPass: EffectPass;
  quality: Quality = 'high';
  private shadowTarget = new THREE.Vector3();

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      stencil: false,
      depth: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 1, 900);

    // Atmosphere
    const fogColor = new THREE.Color(0.62, 0.6, 0.58);
    this.scene.fog = new THREE.FogExp2(fogColor, 0.0032);
    this.scene.background = new THREE.Color(0.04, 0.045, 0.05);

    // Controlled gradient sky for image-based lighting (the physical Sky shader is far too hot).
    const envScene = new THREE.Scene();
    const envMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uSun: { value: this.sunDir } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uSun; varying vec3 vDir;
        void main(){
          float y = vDir.y;
          vec3 zenith = vec3(0.16, 0.28, 0.55);
          vec3 horizon = vec3(0.75, 0.62, 0.48);
          vec3 ground = vec3(0.16, 0.13, 0.1);
          vec3 c = y > 0.0 ? mix(horizon, zenith, pow(y, 0.6)) : mix(horizon * 0.6, ground, pow(-y, 0.5));
          float s = max(dot(normalize(vDir), normalize(uSun)), 0.0);
          c += vec3(1.0, 0.8, 0.55) * (pow(s, 64.0) * 6.0 + pow(s, 6.0) * 0.35);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), envMat));
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(envScene, 0.03).texture;
    this.scene.environmentIntensity = 0.9;
    pmrem.dispose();

    // Key light: warm late-afternoon sun.
    this.sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.85, 0.66), 4.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera;
    sc.left = -95;
    sc.right = 95;
    sc.top = 95;
    sc.bottom = -95;
    sc.near = 1;
    sc.far = 400;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.sun, this.sun.target);

    this.hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.68, 0.9), new THREE.Color(0.32, 0.27, 0.2), 0.35);
    this.scene.add(this.hemi);

    // Post-processing chain.
    this.composer = new EffectComposer(this.renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.ao = new N8AOPostPass(this.scene, this.camera, window.innerWidth, window.innerHeight);
    this.ao.configuration.aoRadius = 2.5;
    this.ao.configuration.distanceFalloff = 1.0;
    this.ao.configuration.intensity = 2.6;
    this.ao.configuration.color = new THREE.Color(0.05, 0.04, 0.06);
    this.ao.configuration.gammaCorrection = false;
    this.ao.setQualityMode('Medium');
    this.composer.addPass(this.ao);

    this.bloom = new BloomEffect({
      intensity: 1.15,
      luminanceThreshold: 0.92,
      luminanceSmoothing: 0.25,
      mipmapBlur: true,
      radius: 0.72,
    });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    const hue = new HueSaturationEffect({ saturation: 0.08 });
    const bc = new BrightnessContrastEffect({ brightness: 0.0, contrast: 0.08 });
    const vignette = new VignetteEffect({ darkness: 0.5, offset: 0.32 });
    const smaa = new SMAAEffect({ preset: SMAAPreset.HIGH });
    this.effectPass = new EffectPass(this.camera, this.bloom, tone, hue, bc, vignette);
    this.composer.addPass(this.effectPass);
    this.composer.addPass(new EffectPass(this.camera, smaa));

    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = window.innerWidth,
      h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  setQuality(q: Quality) {
    this.quality = q;
    const pr = Math.min(window.devicePixelRatio, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1);
    this.renderer.setPixelRatio(pr);
    this.ao.enabled = q !== 'low';
    this.ao.setQualityMode(q === 'high' ? 'Medium' : 'Performance');
    const size = q === 'high' ? 4096 : q === 'medium' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.resize();
  }

  /** Keep the shadow frustum centred on what the camera looks at, snapped to texels. */
  updateShadow(focus: THREE.Vector3, zoom: number) {
    const sc = this.sun.shadow.camera;
    const ext = THREE.MathUtils.clamp(zoom * 0.9, 45, 120);
    if (sc.right !== ext) {
      sc.left = -ext;
      sc.right = ext;
      sc.top = ext;
      sc.bottom = -ext;
      sc.updateProjectionMatrix();
    }
    const texel = (ext * 2) / this.sun.shadow.mapSize.x;
    // Snap in light space to avoid shimmering.
    const lightRot = new THREE.Matrix4().lookAt(this.sunDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const inv = lightRot.clone().invert();
    const p = focus.clone().applyMatrix4(inv);
    p.x = Math.round(p.x / texel) * texel;
    p.y = Math.round(p.y / texel) * texel;
    p.applyMatrix4(lightRot);
    this.shadowTarget.copy(p);
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).addScaledVector(this.sunDir, 200);
    this.sun.target.updateMatrixWorld();
  }

  render(dt: number) {
    this.composer.render(dt);
  }
}
