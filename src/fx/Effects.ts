import type { XYZ } from '../core/vec';
import * as THREE from 'three';
import { explosionSprite, fireGlowSprite, flameSprite, objectFrame, puffSprite } from '../pixel/sprites';
import { Pix } from '../pixel/Pix';
import { woolBurst } from '../pixel/wool';
import { eelRipple, eelStrike } from '../pixel/eel';
import { ParticleSystem } from './Particles';
import { makeFlameSprite, makeGlowSprite, makeRingTexture } from '../render/textures';
import type { PixelCamera } from '../render/Renderer';
import { Ground, TILE, type GameMap } from '../world/GameMap';
import { rand } from '../core/util';
import type { Faction, Make, ProjectileKind, SpellKey } from '../core/defs';

/** A people's light; no one's beasts strike and bleed in the Gnash's colours, as they always have. */
const fxOf = (f: Make): Faction => (f === 'neutral' ? 'horn' : f);
import type { Building } from '../entities/Building';
import { Ambience, wind } from './Ambience';
import { Brood } from './Brood';
import { SwarmFx } from './SwarmFx';
import { rimeRemains } from '../pixel/rimeRemains';
import { wroughtLeak, wroughtRemains } from '../pixel/wroughtRemains';
import { bonesStamp } from '../pixel/bones';
import { rubbleHeap } from '../pixel/rubble';
import { MOON, MOON_HEART as HEART_HEX } from '../pixel/elms/kit';
import { Wards } from './Wards';
import { Beams } from './Beams';
import { Hearths } from './Hearths';
import { CouncilFx, LEY, LEY_WHITE } from './councilFx';
import { ClawLifts } from './clawLift';
import { CrystalOverlay } from '../render/CrystalOverlay';
import type { Game } from '../core/Game';
import { CompanyFx } from './companyFx';
import { BREACH_SCALE, breachBurst } from './empireFx';
import { GnashFx } from './gnashFx';
import { Arcs } from './Arcs';
import { Decals } from './Decals';
import { SpellFx, type Hit, type RampKey } from './spellFx';
import { UltimateFx, type Titan } from './ultimateFx';
import { DEATH_FRAMES, DEATH_ROW, IMPACT_FRAMES, IMPACT_LEN, IMPACT_ROW, SALUTE_FRAMES, SALUTE_ROW, SPRAY, factionSprites } from './factionFx';
import type { AtlasSprites } from './AtlasSprites';
import type { Stuff } from '../core/stature';

interface FloatText {
  el: HTMLDivElement;
  pos: THREE.Vector3;
  life: number;
}

const tmpV = new THREE.Vector3();
const SMOKE_PALE = new THREE.Color(0xb4b4b4);
/** What a hoof, a fall or a blast throws up: dry earth, or on the Winterfold snow off the snow and slush off its roads
 * (one earth brown on every map churned a brown stain over clean snow under a winter fight: director r31). */
const EARTH = { r: 0.6, g: 0.5, b: 0.36 },
  SNOW_SPRAY = { r: 0.8, g: 0.81, b: 0.85 },
  SLUSH = { r: 0.56, g: 0.53, b: 0.5 };
/**
 * The most short-lived effect sprites (puffs, flames, blasts, chunks, strips) alive at once. Each is a mesh and a draw
 * of its own, the one pool not batched, so this is its share of the frame's 400-draw budget (AGENTS.md); past it a new
 * one is skipped, which only a frame already full of them would show.
 */
const SFX_MAX = 200;
/**
 * The scale budget. `din` is the fight in view: blows, arrows landing and falls this last second or so. A minor
 * effect (dust, droplets, sparks, a repeat tick) shows every time while `din` is under MINOR and then one time in
 * din / MINOR, so their count levels off however big the fight grows; a blow's own mark does the same past BLOWS.
 * Deaths, blasts, spells and Ultimates are never thinned. (WC2's fights read because each hit is one small burst.)
 */
const MINOR = 8,
  BLOWS = 24;
/** How far past the edge of the view (world units) a short-lived effect is still worth making. */
const EDGE = 4;
/** What a wrought leaves on the ground, in world units (a bone stamp's footprint). */
const WRECK = 2;
/** One quad for every short-lived effect mesh (a geometry per debris chunk was never freed). */
const QUAD = new THREE.PlaneGeometry(1, 1);
/**
 * The Night Elms' moonlight in the additive glow: silver, its heart lavender (elms/kit.ts MOON). Lavender on every
 * mote was the Rimeswarm's violet in a fight (DISTINCTNESS.md rule 3).
 */
const MOONLIT: [number, number, number] = [2.7, 3.1, 4.1];
const MOON_HEART: [number, number, number] = [4.8, 4.2, 7.4];
// the Rimeswarm's frost: rime-grey motes with a few lit by the Mouth's violet (blue-white read as any people's ice)
const RIME_MOTE: [number, number, number] = [2.5, 2.6, 3.2];
const RIME_VIOLET: [number, number, number] = [3.0, 1.6, 5.4];

/** Each faction's light in the additive glow: [heart, ember]. Holy gold, blood-fire, moonlight silver round a lavender heart. */
const SPARK: Record<Faction, readonly [readonly [number, number, number], readonly [number, number, number]]> = {
  crown: [[6, 4.8, 2], [2.6, 1.9, 0.6]],
  horn: [[6, 2.2, 0.5], [2.8, 0.6, 0.15]],
  wild: [[4, 3.5, 6.2], [1.5, 1.7, 2.3]],
  well: [[1.2, 4.6, 4.4], [0.4, 2, 1.9]],
  rime: [[3.6, 3.6, 6], [1.6, 1.5, 2.8]],
  coin: [[6, 3.6, 1], [2.6, 1.4, 0.3]],
};
/** What a blow throws, where it isn't the people's light: the Empire's edges strike steel, not gold. */
const BLOW_SPARK: Record<Faction, (typeof SPARK)[Faction]> = { ...SPARK, crown: [[4.4, 4.4, 4.2], [1.4, 1.35, 1.25]] };

/**
 * A blood splat on the ground (docs/ART-DIRECTION.md: blood is one of the few things allowed
 * colour): a dark pool with a few satellite drops, three dark-red steps, no outline.
 */
function bloodTexture(seed: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  let s = seed * 2654435761 >>> 0 || 1;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  const blob = (x: number, y: number, r: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  // pool: a dark rim and a fresh red heart. The screen grade crushes darks, so a pool all in
  // (70,14,12) came out near (35,22,18) and read as ink; the heart is pushed red enough to survive it
  // brown-maroon, not team red: a Tuskborn ring standing in a pool of (105,12,10)-ish blood vanished,
  // so blood parts from team red by hue as well as value
  for (let i = 0; i < 5; i++) blob(32 + (rnd() - 0.5) * 14, 32 + (rnd() - 0.5) * 10, 7 + rnd() * 7, 'rgba(62,26,18,0.95)');
  for (let i = 0; i < 3; i++) blob(32 + (rnd() - 0.5) * 8, 32 + (rnd() - 0.5) * 6, 4 + rnd() * 4, 'rgba(92,32,22,0.95)');
  // a wet highlight and spatter
  blob(28 + rnd() * 4, 28 + rnd() * 3, 1.8, 'rgba(132,54,36,0.95)');
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2,
      d = 18 + rnd() * 10;
    blob(32 + Math.cos(a) * d, 32 + Math.sin(a) * d * 0.8, 1 + rnd() * 2, i & 1 ? 'rgba(84,30,20,0.95)' : 'rgba(62,26,18,0.95)');
  }
  return new THREE.CanvasTexture(c);
}

/** A blast's debris chunk, in texels at the units' 32 to the world unit. */
const DEBRIS = 10;

/** Texels per art pixel in the marks on the ground: the units' and the redrawn buildings' density (Renderer.density 4). */
const DEN = 4;

/**
 * A blast's char mark, `n` texels across (4 world units at DEN, or 8 under a fallen building): a ragged black-brown
 * heart, a scorched ring, a rim and blast rays, a lip of thrown earth, a few embers still glowing. Drawn at the units'
 * density, in art pixels (32 across) as the field measures them; the rim breaks in clumps of two texels.
 */
/** The char's steps, heart outward: heart, heart fleck, ring, ring fleck, rim, the lip's two, the embers' glow. */
const CHAR = [0x2e261e, 0x3a2f24, 0x3c3024, 0x2e261e, 0x4c3e2e, 0x7a6850, 0x66563f, 0x6a2a12];
/** In snow: wet earth at the heart, grey slush, and a lip of thrown snow a step brighter than the snow round it, so a
 * blast reads as a crater blown in the snow, not a brown-grey smudge laid on it (director r32). */
const CHAR_SNOW = [0x2c2a28, 0x3a3632, 0x5a5652, 0x46423e, 0x7c7a7a, 0xd2d6dc, 0xb4b8c0, 0x4a3022];

function scorchTexture(n: number, C = CHAR) {
  const p = new Pix(n, n);
  const h = (v: number) => {
    const w = Math.sin(v * 127.1 + 311.7) * 43758.5453;
    return w - Math.floor(w);
  };
  const k = n / 32;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / k - 16,
        dy = ((y + 0.5) / k - 16) * 1.15;
      const a = Math.atan2(dy, dx);
      // the outline wanders at three frequencies, the finest only a texel or two
      const r = 11 + Math.sin(a * 5 + 1.3) * 1.6 + Math.sin(a * 9) * 1 + Math.sin(a * 23 + 0.7) * 0.35;
      const u = Math.hypot(dx, dy) / r;
      const cx = x >> 1,
        cy = y >> 1;
      if (u < 0.45) p.set(x, y, h(cx * 31 + cy * 1.3) < 0.15 ? C[1] : C[0]);
      else if (u < 0.75) p.set(x, y, h(cx + cy * 17) < 0.2 ? C[3] : C[2]);
      // the rim ragged in clumps, not a one-texel checker (screen-door noise under every fight)
      else if (u < 1) {
        if (h(cx * 7 + cy * 13) < 0.7 - (u - 0.75) * 0.8) p.set(x, y, C[4]);
      } else if (u < 1.3 && h(cx * 11 + cy * 5) < 0.55 - (u - 1) * 1.2) p.set(x, y, h(cx * 3 + cy * 29) < 0.5 ? C[5] : C[6]);
    }
  // blast rays thrown out past the rim, an art pixel wide and thinning
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + h(i) * 0.6;
    for (let d = 9 * k; d < 13 * k; d++) {
      if (h(i * 13 + Math.floor(d / k)) >= 0.7) continue;
      const w = Math.max(1, Math.round(k * (1 - (d / k - 9) / 6)));
      const px = Math.round(n / 2 + Math.cos(a) * d - w / 2),
        py = Math.round(n / 2 + Math.sin(a) * d * 0.87 - w / 2);
      for (let j = 0; j < w * w; j++) p.set(px + (j % w), py + Math.floor(j / w), d < 12 * k ? C[2] : C[4]);
    }
  }
  // embers: a hot texel in a duller one
  for (let i = 0; i < 5; i++) {
    const ex = Math.round((12 + h(i + 40) * 8) * k),
      ey = Math.round((12 + h(i + 50) * 8) * k);
    for (let j = 0; j < 4; j++) p.set(ex + (j & 1), ey + (j >> 1), C[7]);
    p.set(ex, ey, i & 1 ? 0xa04a1c : 0x8a3a18);
  }
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  return t;
}

/**
 * Where a star came down (Starfell): a small crater of char, 2 world units at DEN, with a broken rim of thrown earth
 * and a few points of moonlight still in it. Smaller than a blast's mark, so a rain of them speckles the field rather
 * than paving it.
 */
function starBurnTexture() {
  const n = 16 * DEN,
    k = DEN;
  const p = new Pix(n, n);
  const h = (v: number) => {
    const w = Math.sin(v * 91.7 + 17.3) * 43758.5453;
    return w - Math.floor(w);
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / k - 8,
        dy = ((y + 0.5) / k - 8) * 1.3;
      const u = Math.hypot(dx, dy) / (5.2 + Math.sin(Math.atan2(dy, dx) * 5) * 0.8);
      const cx = x >> 1,
        cy = y >> 1;
      if (u < 0.5) p.set(x, y, 0x241e1c);
      else if (u < 0.85) p.set(x, y, h(cx * 7 + cy) < 0.25 ? 0x241e1c : 0x342a24);
      else if (u < 1.25 && h(cx * 5 + cy * 11) < 0.6 - (u - 0.85)) p.set(x, y, h(cx + cy * 3) < 0.5 ? 0x6e5c46 : 0x5a4a38);
    }
  for (const [x, y, c] of [[7, 7, HEART_HEX], [9, 8, MOON[3]], [6, 9, MOON[3]], [8, 6, MOON[2]]] as const)
    for (let j = 0; j < 4; j++) p.set(Math.round((x + 0.25) * k) + (j & 1), Math.round((y + 0.25) * k) + (j >> 1), c);
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  return t;
}

/** A pixel stamp as a decal texture, shown 1:1. */
function stamp(p: Pix): THREE.Texture {
  const t = new THREE.CanvasTexture(p.toCanvas());
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function rubbleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  for (let i = 0; i < 40; i++) {
    const r = 10 + Math.random() * 26;
    const x = 64 + (Math.random() - 0.5) * 70,
      y = 64 + (Math.random() - 0.5) * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(70,52,34,0.32)');
    g.addColorStop(1, 'rgba(70,52,34,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  for (let i = 0; i < 70; i++) {
    const v = 38 + Math.random() * 40;
    ctx.fillStyle = `rgba(${v},${v - 6},${v - 12},0.9)`;
    const x = 64 + (Math.random() - 0.5) * 90,
      y = 64 + (Math.random() - 0.5) * 90;
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + Math.random() * 5, 2 + Math.random() * 4, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

export class Effects {
  readonly glow: ParticleSystem;
  readonly smoke: ParticleSystem;
  /** Dust kicked up off the ground: under every living unit and over the fallen (smoke rides over everything). */
  readonly dirt: ParticleSystem;
  /** Thin smoke the men read through (the `haze` look): the Company's powder, chimney smoke and steam. */
  readonly powder: ParticleSystem;
  readonly flames: ParticleSystem;
  /** The Company of Zeroes' barrage shells on their way down (companyFx.ts). */
  readonly company = new CompanyFx(this);
  private decals: Decals;
  private pings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number }[] = [];
  private texts: FloatText[] = [];
  private pi = 0;
  private scorchTex = scorchTexture(32 * DEN);
  /** Under a fallen building: twice the size, drawn at it rather than doubled. */
  private scorchBig = scorchTexture(64 * DEN);
  /** The same in snow (the Winterfold's snow and ice), made when first needed. */
  private scorchSnow: THREE.Texture[] = [];
  private starBurnTex = starBurnTexture();
  /** The remains on the ground (bones, a wrought's oil and wreck) at the men's own pixel, 16 to the world unit (were 8). */
  private bonesTex = [1, 2, 3, 4].map((s) => stamp(bonesStamp(s)));
  private bloodTex = [1, 2, 3, 4].map(bloodTexture);
  /** A wrought's oil where a blow leaked it (a world unit across), and its wreck when the corpse has crumbled. */
  private leakTex = [1, 2, 3, 4].map((s) => stamp(wroughtLeak(16, s)));
  private wreckTex = [1, 2, 3, 4].map((s) => stamp(wroughtRemains(WRECK * 16, s)));
  private rubbleTex = rubbleTexture();
  private fsprites: AtlasSprites;
  private brood: Brood;
  private swarm: SwarmFx;
  private wards: Wards;
  private beams: Beams;
  private hearths: Hearths;
  private council = new CouncilFx(this);
  /** Every spell's cast, impact and ring, and the shock rings (spellFx.ts). */
  private spells: SpellFx;
  /** The Ultimates' moments: Starfell's stars, the columns of light, the captain's ledger (ultimateFx.ts). */
  private ults: UltimateFx;
  /** The Galvanic Colossus's claws at work (clawLift.ts); Looks hangs the lifted bodies from it. */
  readonly lifts = new ClawLifts({
    crush: (at) => this.clawCrush(at),
    land: (at) => {
      this.dust(at, 1.3);
      this.dust(at, 1);
    },
  });
  private crystal: CrystalOverlay | null = null;
  /** The Gnash's lightning, beams and power sputter (gnashFx.ts). */
  readonly gnash: GnashFx;
  /** Every arc and beam on the field, one draw (Arcs.ts). */
  readonly arcs: Arcs;
  private viewT = 0;
  /** Burning wrecks (destroyed siege engines): x, y, z, seconds left, and the next puff's timer. */
  private wrecks = new Float32Array(8 * 5);
  private wi = 0;
  /** Birds, leaves and critters; made on the first update, once the camera is known. */
  private ambience: Ambience | null = null;
  onShake: (pos: XYZ, amount: number) => void = () => {};
  /** Light cast on the ground (Weather.addLight): blasts, fires, deaths and spells light a night fight. */
  onLight: (x: number, z: number, r: number, k: number, seconds: number) => void = () => {};
  /** Lights left to cast this second: a big fight would otherwise flood the light map. */
  private lightBudget = 8;
  /** 0 by day … 1 at night (Weather.light), refreshed in `view`. */
  private dark = 0;
  light(x: number, z: number, r: number, k: number, seconds: number) {
    if (k <= 0.02 || this.lightBudget < 1) return;
    this.lightBudget--;
    this.onLight(x, z, r, k, seconds);
  }
  textLayer: HTMLElement | null = null;
  camera: PixelCamera | null = null;
  private din = 0;
  /** Is (x, z) on screen, or near enough its edge to drift onto it? */
  private seen(x: number, z: number) {
    const c = this.camera;
    return !c || (Math.abs(x - c.cx) < c.viewW / 2 + EDGE && Math.abs(z - c.cz) < c.viewH / 2 + EDGE);
  }
  /** Show this one? Always while the fight in view is under `q` events a second, then one in din / q. */
  private keep(q: number) {
    return this.din <= q || Math.random() * this.din < q;
  }

  constructor(
    private scene: THREE.Scene,
    private map: GameMap,
  ) {
    // the pixel stamps (scorch, bones) keep raw colours like every sprite; an sRGB decode drew them near black
    for (const t of [this.rubbleTex, ...this.bloodTex]) t.colorSpace = THREE.SRGBColorSpace;
    this.glow = new ParticleSystem(6000, makeGlowSprite(), 'glow');
    this.smoke = new ParticleSystem(5000, null, 'puff');
    this.flames = new ParticleSystem(3000, makeFlameSprite(), 'sprite');
    this.flames.mesh.renderOrder = 9;
    // (in the smoke's pass, a death's dust and a charge's kick hung over the men still fighting in it)
    this.dirt = new ParticleSystem(2000, null, 'puff');
    this.dirt.mesh.renderOrder = 0.6;
    this.powder = new ParticleSystem(3000, null, 'haze');
    scene.add(this.smoke.mesh, this.dirt.mesh, this.powder.mesh, this.glow.mesh, this.flames.mesh);
    this.fsprites = factionSprites(scene);
    this.brood = new Brood(scene);
    this.swarm = new SwarmFx(scene, this.glow, this.smoke);
    this.wards = new Wards(scene);
    // (a weld's sparks: ley-white, thrown off the beam's head and falling back onto the work)
    this.beams = new Beams(scene, (x, y, z) => {
      for (let i = 0; i < 2; i++) this.glow.spawn({ x: x + rand(-0.1, 0.1), y, z, vx: rand(-1.6, 1.6), vy: rand(0.6, 2.2), vz: 0, life: rand(0.25, 0.45), size: rand(0.08, 0.14), r: LEY_WHITE[0] * 0.5, g: LEY_WHITE[1] * 0.5, b: LEY_WHITE[2] * 0.5, gravity: 7, drag: 1 });
    });
    this.hearths = new Hearths(scene);
    this.arcs = new Arcs(scene);
    this.gnash = new GnashFx(this.glow, this.smoke, this.arcs);
    this.decals = new Decals(scene);
    this.spells = new SpellFx(scene);
    this.ults = new UltimateFx(scene, this);
    const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    // (at its widest, 2.6 world units, at the units' 32 texels a unit: drawn at 32 across, it was 12 a unit there)
    const ringTex = this.pixelize(makeRingTexture(), 84);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, alphaTest: 0.5, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
      const mesh = new THREE.Mesh(pg, mat);
      mesh.visible = false;
      mesh.renderOrder = 13;
      scene.add(mesh);
      this.pings.push({ mesh, mat, life: 0 });
    }
  }

  /** Re-draw a soft decal as hard-edged, dithered pixel art, `size` texels across. */
  private pixelized = new WeakMap<THREE.Texture, Map<number, THREE.Texture>>();
  private pixelize(tex: THREE.Texture, size: number) {
    const n = Math.max(4, Math.round(size));
    let bySize = this.pixelized.get(tex);
    if (!bySize) this.pixelized.set(tex, (bySize = new Map()));
    let t = bySize.get(n);
    if (t) return t;
    const src = tex.image as HTMLCanvasElement;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(src, 0, 0, n, n);
    const id = ctx.getImageData(0, 0, n, n);
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let i = 0; i < n * n; i++) {
      const x = i % n,
        y = Math.floor(i / n);
      const a = id.data[i * 4 + 3] / 255;
      const keep = a > (B[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      id.data[i * 4 + 3] = keep ? 255 : 0;
      for (let k = 0; k < 3; k++) id.data[i * 4 + k] = Math.round(id.data[i * 4 + k] / 12) * 12;
    }
    ctx.putImageData(id, 0, 0);
    t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    bySize.set(n, t);
    return t;
  }

  private decal(tex: THREE.Texture, x: number, z: number, size: number, life: number, opacity = 1, turn = Math.floor(Math.random() * 4)) {
    // every decal is shown on the art grid, turned only by quarters (a rotated, non-integer resample shredded the
    // bones into pale shards): soft canvas decals are re-drawn as pixel art at DEN texels per art pixel, the stamps
    // (scorch, bones) are pixel art already, at whatever density they were drawn
    const px = Math.max(4, Math.round(size * 8));
    if (tex !== this.scorchTex && tex !== this.scorchBig && !this.scorchSnow.includes(tex) && !this.bonesTex.includes(tex) && tex !== this.starBurnTex && !this.leakTex.includes(tex) && !this.wreckTex.includes(tex)) tex = this.pixelize(tex, px * DEN);
    const i = this.decals.take();
    const h = this.map.heightAt(x, z);
    if (h < -0.3) return;
    this.decals.show(i, tex.image as HTMLCanvasElement, false, Math.round(x * 8) / 8, h + 0.05, Math.round(z * 8) / 8, px / 8, turn, life, opacity);
  }

  scorch(pos: XYZ, size: number) {
    // a blast mark that stays half a minute and lets the ground through, so a body or a soldier on it still reads
    // 4 world units of char, or 8 under a fallen building
    const big = size > 5;
    let tex: THREE.Texture = big ? this.scorchBig : this.scorchTex;
    if (this.earth(pos.x, pos.z) === SNOW_SPRAY) tex = this.scorchSnow[+big] ??= scorchTexture((big ? 64 : 32) * DEN, CHAR_SNOW);
    this.decal(tex, pos.x, pos.z, big ? 8 : 4, 30, 0.62);
  }

  private ground = (x: number, z: number) => Math.max(-0.05, this.map.heightAt(x, z));

  /** A ring blown out over the ground in a people's light (fire when none), `size` world units across. */
  shock(pos: XYZ, f: Faction | null, size = 3) {
    this.spells.shock(pos, f, size, this.ground);
  }

  /**
   * A spell has taken (Combat.cast): its people's cast on the caster (`from`, its middle), the impact where it lands
   * (`to`) and a ring on the ground as wide as it reaches (spellFx.ts).
   */
  spellCast(spell: SpellKey, from: XYZ, to: XYZ) {
    this.spells.cast(spell, from, to, this.ground);
  }

  /** A ring on the ground in a people's style and a ramp of the spells' light, `r` world units across (ultimateFx.ts). */
  spellRing(x: number, z: number, r: number, f: Faction, ramp: RampKey, life: number) {
    this.spells.ring(x, this.ground(x, z) + 0.05, z, r, f, ramp, life);
  }

  /** One of the spells' impacts (spellFx.ts) in a ramp, its middle at (x, y, z). */
  spellImpact(hit: Hit, ramp: RampKey, x: number, y: number, z: number) {
    this.spells.impact(hit, ramp, x, y, z);
  }

  /** Where a star came down: a small burn that stays a quarter of a minute. */
  starBurn(x: number, z: number) {
    this.decal(this.starBurnTex, x, z, 2, 15, 0.9);
  }

  /** The Priestess calls Starfell (Elms.ts): `id` is hers, `r` the reach, `seconds` the longest it can last. */
  starfellCalled(id: number, at: XYZ, r: number, seconds: number) {
    this.ults.starfellCalled(id, at, r, seconds);
  }

  /** A star onto a foe Starfell strikes. */
  starOn(at: XYZ) {
    this.ults.starOn(at, this.ground(at.x, at.z));
  }

  /** A Wonder stands (Wonder.ts): `size` is its half-width in world units. */
  wonderStands(at: XYZ, size: number) {
    this.ults.wonder(at, size);
  }

  /** The Overmaw's Hand comes through over its spot (Rime.ts). */
  handLands(at: XYZ) {
    this.ults.handLands(at);
  }

  /** The Hand takes a foe (Rime.ts `hit`): whole when it was small enough to swallow. */
  handGrasp(at: XYZ, whole: boolean) {
    this.ults.handGrasp(at, whole);
  }

  /** The Great Tusker's tusk sweep (Tuskborn.ts `sweep`). */
  tuskSweep(from: XYZ, to: XYZ) {
    this.ults.tuskSweep(from, to);
  }

  /** A titan is seen to fall (render/Looks.ts): a burst of its light now, the ground taking it a second later. */
  titanFalls(at: XYZ, key: Titan) {
    this.ults.titanFalls(at, key);
  }

  /** Ashlar calls the storm (Well.ts `callStorm`). */
  stormCalled(at: XYZ) {
    this.ults.callStorm(at);
  }

  /** Captain Nell's Last Contract or Double Pay (Nell.ts, Companies.ts): her reach marked for `seconds` while she lives. */
  captainCalls(kind: 'last' | 'doublepay', id: number, at: XYZ, seconds: number) {
    this.ults.captain(kind, id, at, seconds);
  }

  /**
   * A unit mended: a thread of light winding up round it, once. No ring of its own: the spell that mended it rings its
   * reach once, and a ring on every one it touched stacked into gold confetti over a fight. A dozen bright motes a
   * mend read at 4× as a second ring, so it is eight, dimmer and quicker. `tick` for a mend that repeats (a Moonwell's
   * every second): a few motes, a minor effect.
   */
  healSwirl(pos: XYZ, tick = false) {
    if (tick && !this.keep(MINOR)) return;
    const n = tick ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = 0.6 - i * 0.03;
      this.glow.spawn({ x: pos.x + Math.cos(a) * r, y: pos.y - 0.8 + i * 0.2, z: pos.z + Math.sin(a) * r, vx: -Math.sin(a) * 1.1, vy: 1.4, vz: Math.cos(a) * 1.1, life: 0.7, size: 0.24, sizeEnd: 0.04, r: 4.5, g: 3.8, b: 1.6 });
    }
  }

  runeFlare(pos: XYZ) {
    for (let i = 0; i < 12; i++) this.glow.spawn({ x: pos.x, y: pos.y + 0.1, z: pos.z, vx: Math.cos(i) * 2, vy: 3, vz: Math.sin(i) * 2, life: 0.5, size: 0.35, r: 6, g: 1, b: 0.5 });
  }
  /** What a fall leaves once its corpse crumbles: bones in the blood that soaked the ground, or a wrought's wreck in its oil. */
  bones(pos: XYZ, wrought = false) {
    // (unturned: the plate is lit from the upper left, as every sprite is)
    if (wrought) return this.decal(this.wreckTex[(Math.random() * 4) | 0], pos.x, pos.z, WRECK, 50, 0.85, 0);
    // the pool a little north of the bones, never south: the marks draw north to south, and a pool laid south of
    // them covered them half the time
    this.decal(this.bloodTex[(Math.random() * this.bloodTex.length) | 0], pos.x + rand(-0.2, 0.2), pos.z - rand(0.13, 0.3), 2.2, 50, 0.85);
    this.decal(this.bonesTex[(Math.random() * 4) | 0], pos.x, pos.z, 2, 40, 0.95);
  }

  /** A blood stain on the ground: from a fall (big, lasting) or a wound (small, brief). */
  blood(pos: XYZ, size: number, life: number) {
    this.decal(this.bloodTex[(Math.random() * this.bloodTex.length) | 0], pos.x + rand(-0.2, 0.2), pos.z + rand(-0.2, 0.2), size, life, 0.85);
  }
  rubble(pos: XYZ, size: number, make?: Make) {
    // a heap of the fallen building's own stuff (pixel/rubble.ts); the swarm leaves a husk. Drawn at two texels an art
    // pixel: at one, its chunks were 6 screen px at the opening zoom beside 4× buildings
    const px = Math.round(size * 16);
    const seed = (Math.floor(pos.x * 13 + pos.z * 7) >>> 0) || 1;
    const p = make === 'rime' ? rimeRemains(px, seed % 997) : rubbleHeap(px, seed, make && make !== 'neutral' ? make : 'crown');
    this.decals.show(this.decals.take(), p.toCanvas(), true, pos.x, 0.02, pos.z, px / 16, 0, 120, 1);
  }

  ping(pos: XYZ, color: THREE.ColorRepresentation) {
    const p = this.pings[this.pi++ % this.pings.length];
    p.mesh.position.set(pos.x, Math.max(-0.05, this.map.heightAt(pos.x, pos.z)) + 0.15, pos.z);
    p.mat.color.set(color).multiplyScalar(2.2);
    p.life = 0.6;
    p.mesh.visible = true;
  }

  // --- combat ------------------------------------------------------------

  /**
   * A blow lands. The flare is the striker's (`faction`, factionFx.ts): a nick of steel, a blood-fire burst, thorns
   * and spores, a square of ley, a star of ice, a powder flash; under it the spray of what it lands on (`stuff`):
   * blood, sparks, ichor, splinters or chips. Two to four frames, about half a man across at its widest.
   */
  hit(pos: XYZ, building: boolean, make?: Make, stuff: Stuff = building ? 'wood' : 'flesh') {
    const flesh = !building && (stuff === 'flesh' || stuff === 'mail');
    // stains build up where a melee has been: a fought-over patch of ground keeps the story for half a minute
    if ((flesh || stuff === 'wrought') && Math.random() < 0.5 && this.keep(MINOR * 2)) {
      const x = pos.x + rand(-0.4, 0.4),
        z = pos.z + rand(-0.4, 0.4);
      if (flesh) this.blood(tmpV.set(x, pos.y, z), rand(0.7, 1.1), 32);
      else this.decal(this.leakTex[(Math.random() * 4) | 0], x, z, 1, 32, 0.9);
    }
    if (!this.seen(pos.x, pos.z)) return;
    this.din++;
    const f = make ? fxOf(make) : 'horn';
    const [heart, ember] = BLOW_SPARK[f];
    // the blow's one mark: the striker's flare over the spray of what it lands on, drawn as one burst. Long enough
    // that a melee always has some on screen (a 0.3 s flare was gone between captures)
    if (this.keep(BLOWS)) {
      const m = Math.random() < 0.5;
      for (const row of SPRAY[stuff]) this.fsprites.spawn(row, IMPACT_FRAMES, pos.x, pos.y - 0.1, pos.z + 0.04, 0.4, 0, m);
      this.fsprites.spawn(IMPACT_ROW[f], IMPACT_LEN[f], pos.x, pos.y, pos.z + 0.05, 0.1 * IMPACT_LEN[f]);
    }
    // and what flies off it, while the fight in view is small enough to see it: an additive pop under the flare, a
    // spark, the feet's dust, a few drops of dark blood falling (a step darker: through the grade it read coral)
    if (!this.keep(MINOR)) return;
    this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, life: 0.09, size: building ? 0.7 : 0.5, sizeEnd: 0.15, r: heart[0] * 0.35, g: heart[1] * 0.35, b: heart[2] * 0.35 });
    this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-4, 4), vy: rand(1, 5), vz: rand(-4, 4), life: rand(0.2, 0.4), size: rand(0.07, 0.14), r: heart[0] * 0.4, g: heart[1] * 0.4, b: heart[2] * 0.4, r2: ember[0], g2: ember[1], b2: ember[2], gravity: f === 'wild' ? -1 : 14, drag: f === 'wild' ? 3 : 0 });
    if (building) this.dust(pos, 0.8);
    else if (flesh) {
      if (Math.random() < 0.5) this.dust(tmpV.set(pos.x + rand(-0.3, 0.3), Math.max(0, pos.y - 0.9), pos.z), 0.45);
      for (let i = 0; i < 3; i++)
        this.smoke.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-2.6, 2.6), vy: rand(1.5, 4), vz: rand(-2.6, 2.6), life: rand(0.3, 0.55), size: rand(0.1, 0.18), sizeEnd: 0.08, r: rand(0.3, 0.38), g: 0.08, b: 0.06, a: 1, gravity: 16 });
    } else if (stuff === 'wrought') {
      // a wrought leaks: drops of black oil, and a mote of its ley going out
      for (let i = 0; i < 2; i++)
        this.smoke.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-2.2, 2.2), vy: rand(1.5, 3.5), vz: rand(-2.2, 2.2), life: rand(0.3, 0.5), size: rand(0.1, 0.16), sizeEnd: 0.08, r: 0.06, g: 0.08, b: 0.07, a: 1, gravity: 16 });
      this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-0.6, 0.6), vy: rand(0.4, 1), vz: rand(-0.3, 0.3), life: rand(0.4, 0.6), size: 0.1, sizeEnd: 0.03, r: LEY[0] * 0.3, g: LEY[1] * 0.3, b: LEY[2] * 0.3, drag: 1 });
    }
  }

  /**
   * An arrow or a spear comes down (Combat.impact). In a body or a wall: one small burst of what it struck, no flare
   * (the striker's flare on every arrow summed to a field of gold crosses over a volley). In the ground (`stuff` null):
   * a pinch of dust, a minor effect.
   */
  arrowHit(pos: XYZ, stuff: Stuff | null) {
    if (!this.seen(pos.x, pos.z)) return;
    this.din++;
    if (stuff) {
      if (!this.keep(BLOWS)) return;
      const m = Math.random() < 0.5;
      for (const row of SPRAY[stuff]) this.fsprites.spawn(row, IMPACT_FRAMES, pos.x, pos.y - 0.1, pos.z + 0.04, 0.35, 0, m);
    } else if (this.keep(MINOR)) {
      const y = this.ground(pos.x, pos.z);
      this.dirt.spawn({ x: pos.x, y: y + 0.1, z: pos.z, vx: rand(-0.3, 0.3), vy: rand(0.2, 0.4), vz: rand(-0.2, 0.2), life: rand(0.35, 0.5), size: 0.3, sizeEnd: 0.6, ...this.earth(pos.x, pos.z), a: 1.1, drag: 2 });
    }
  }

  /** A siege engine's wreck burns on for a while: tongues of flame, embers and a column of smoke. */
  wreck(pos: XYZ) {
    const o = (this.wi++ % 8) * 5;
    this.wrecks[o] = pos.x;
    this.wrecks[o + 1] = Math.max(0, pos.y - 0.4);
    this.wrecks[o + 2] = pos.z;
    this.wrecks[o + 3] = 14;
    this.wrecks[o + 4] = 0;
  }

  private updateWrecks(dt: number) {
    const w = this.wrecks;
    for (let o = 0; o < w.length; o += 5) {
      if (w[o + 3] <= 0) continue;
      w[o + 3] -= dt;
      const k = Math.min(1, w[o + 3] / 6); // the fire dies down over its last six seconds
      const x = w[o],
        y = w[o + 1],
        z = w[o + 2];
      // a small fire at the bed's left end (about 4×6 art px), so the snapped arm, the fallen wheel and the
      // pennant in the mud still read; a bonfire centred on the wreck hid all of it
      if (Math.random() < dt * 3 * k) this.spriteFx('flame', x - 0.3 + rand(-0.08, 0.08), y, z + 0.05, rand(0.8, 1.2), 0.25);
      if (Math.random() < dt * 10) this.glow.spawn({ x: x - 0.3 + rand(-0.15, 0.15), y: y + 0.3, z, vx: rand(-0.4, 0.4), vy: rand(1.5, 3), vz: 0, life: rand(0.6, 1.1), size: 0.1, r: 3, g: 1.3, b: 0.3, gravity: -0.4 });
      if ((w[o + 4] -= dt) <= 0) {
        w[o + 4] = 0.45;
        // the smoke climbs past the snapped arm at the right end
        this.puff(x + 0.4 + rand(-0.1, 0.1), y + 1, z, true, rand(2.8, 3.6), 0.75);
        // the wreck's firelight, flickering as it dies down: a pool round the wreck by day, the field round it by night
        // (by day at full reach it washed a fight 24 units across orange, pulsing twice a second for 14 s: director r33)
        this.light(x, z, 6 + 6 * this.dark, (0.4 + 0.4 * k * rand(0.85, 1)) * (0.45 + 0.55 * this.dark), 0.6);
      }
    }
  }

  /** Once a drawn frame, with the game to read: larvae and cocoons (Brood.ts), Wardstone domes (Wards.ts). */
  view(g: Game) {
    const now = performance.now() / 1000;
    const dt = this.viewT ? Math.min(0.1, now - this.viewT) : 0;
    this.viewT = now;
    this.dark = 1 - g.weather.light;
    this.brood.update(g);
    this.swarm.update(g, dt);
    this.wards.update(g, dt);
    // the Gnash's Bitterium fields (Gnash.ts), built the first time a side has one
    if (g.gnash.active) (this.crystal ??= new CrystalOverlay(this.scene)).refresh(g.gnash.crystal, g.gnash.version, g.time);
    this.beams.update(g, this.lifts);
    this.council.view(g, dt);
    this.gnash.view(g);
    this.hearths.frame(dt);
    // after everything that marks the ground or flashes this frame (corpses settle into bones after update)
    this.decals.draw();
    this.fsprites.draw();
    this.ults.view(g);
    this.spells.draw();
    this.ults.draw();
  }

  /**   * A blow softened by a Wardstone's dome (Ward.ts `wardstoned`): a patch of hex light flares on the
   * dome's surface over the spot, and the ring on the ground brightens.
   */
  wardFlare(stone: Building, at: XYZ) {
    this.wards.struck(stone, at);
  }

  /** One leap of the Tusla Coil's lightning (Tuskborn.ts `stormStrike`), drawn by gnashFx.ts. */
  chainBolt(from: XYZ, to: XYZ) {
    this.gnash.bolt(from, to);
  }

  /** The Obelisk of Night begins a charge (Gnash.ts `charged`). */
  obeliskCharge(b: Building) {
    this.gnash.charge(b);
  }

  /** A Drudge has walked into a foe building and it is the Brotherhood's (Gnash.ts `capture`; a tile is 2 units, so `size` is half its width). */
  seized(b: Building, team: number) {
    const y = this.map.heightAt(b.cx, b.cz);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.dust({ x: b.cx + Math.cos(a) * b.size * 1.1, y, z: b.cz + Math.sin(a) * b.size * 1.1 }, 1.3);
    }
    this.gnash.seized(b, team);
  }

  /** A soldier near a ping salutes it, with a hand over its head (Pings.add; presentation only). */
  salute(pos: XYZ, height: number) {
    this.fsprites.spawn(SALUTE_ROW, SALUTE_FRAMES, pos.x, pos.y + height, pos.z + 0.05, 1.3, 0, false);
  }

  /** A caster's missile strikes: the faction flare, larger, with a burst of its light. */
  boltHit(pos: XYZ, make: Make) {
    const faction = fxOf(make);
    // the flare sprite is the hot heart; the burst only its people's colour, cooler (heart-hot motes
    // all on one point summed to a flat cream disc for a frame)
    this.fsprites.spawn(IMPACT_ROW[faction], IMPACT_LEN[faction], pos.x, pos.y, pos.z + 0.05, 0.09 * IMPACT_LEN[faction]);
    this.magicBurst(pos, SPARK[faction][1] as [number, number, number], 8);
  }

  /**
   * A soldier falls: the Lionguard's soul goes up in a shaft of light, the Tuskborn's in embers and
   * ash, the Thornwild's back to seed. Brief and narrow, so a pile of dead never hides the fight.
   */
  death(pos: XYZ, make: Make) {
    const faction = fxOf(make);
    const [heart, ember] = SPARK[faction];
    const holy = faction === 'crown';
    // a wrought breaks open and a Rimeswarm body gives up its cold: neither goes up in the Lionguard's shaft of light
    // or the Thornwild's spores, which they borrowed until now
    if (faction === 'well' || faction === 'rime') return this.fall(pos, faction);
    this.fsprites.spawn(DEATH_ROW[faction], DEATH_FRAMES, pos.x, pos.y + 0.6, pos.z + 0.05, holy ? 0.9 : 1.5);
    // a fall lights a night fight; by day the sun outshines it (the day grade's firelight multiplies
    // pale pixels, and a light over bone and steel clipped to a flat cream patch)
    this.light(pos.x, pos.z, holy ? 7 : 5, (holy ? 0.7 : 0.45) * this.dark, 1.2);
    // the light under the pixels: one dim bloom at the foot. (A stacked column of them added up to a
    // flat cream pillar, the brightest thing in a melee; the sprite's beam carries the rise.)
    this.glow.spawn({ x: pos.x, y: pos.y + 0.3, z: pos.z, vy: 0.3, life: 0.5, size: holy ? 0.8 : 0.6, sizeEnd: 0.2, r: heart[0] * 0.07, g: heart[1] * 0.07, b: heart[2] * 0.07 });
    if (this.seen(pos.x, pos.z)) this.din += 2;
    if (this.keep(MINOR)) this.dust(pos, 0.9);
    for (let i = 0; i < 9; i++)
      this.glow.spawn({ x: pos.x + rand(-0.35, 0.35), y: pos.y + rand(0, 0.5), z: pos.z, vx: rand(-0.4, 0.4), vy: rand(0.8, 2), vz: 0, life: rand(0.7, 1.2), size: rand(0.08, 0.14), sizeEnd: 0.04, r: heart[0] * 0.5, g: heart[1] * 0.5, b: heart[2] * 0.5, r2: ember[0] * 0.5, g2: ember[1] * 0.5, b2: ember[2] * 0.5, drag: 1 });
  }

  /** The Council's and the Rimeswarm's falls, in particles: a wrought's ley and steam and bronze, a body's frost. */
  private fall(pos: XYZ, f: 'well' | 'rime') {
    const at = { x: pos.x, y: pos.y + 0.5, z: pos.z };
    this.light(pos.x, pos.z, 5, 0.45 * this.dark, 1.2);
    if (this.seen(pos.x, pos.z)) this.din += 2;
    if (this.keep(MINOR)) this.dust(pos, 0.9);
    if (f === 'well') {
      // its slot cracks: ley spills out of it in a spit of sparks, a breath of steam, the bronze casing shed
      this.magicBurst(at, LEY_WHITE, 4);
      this.magicBurst(at, LEY, 8);
      this.steam(at);
      this.chips(at);
    } else {
      // the Mouth's light leaves it in a few violet motes over a puff of cold vapour
      this.rimeMotes(at, 9);
      this.steam(at);
    }
  }

  /**
   * A Company gun fires (fx/gunsmoke.ts): an amber flash at the muzzle, then powder smoke rolling off it toward
   * (dx, dz), the line of fire. `big` for the guns on carriages. Man by man, so a volley ripples along a squad.
   */
  gunsmoke(pos: XYZ, dx: number, dz: number, big = false) {
    const k = big ? 1.7 : 1;
    this.glow.spawn({ x: pos.x + dx * 0.15, y: pos.y, z: pos.z + dz * 0.15, life: 0.09, size: 0.32 * k, sizeEnd: 0.12, r: 6, g: 4, b: 1.4 });
    // a pop of smoke at the muzzle, then a low bank rolling a little way down the line of fire and off with the
    // wind, spreading flat and breaking into rags. (Opaque billows that swelled and rose laid grey discs over
    // the whole squad behind the guns.)
    const w = 0.25 + wind() * 0.35;
    this.powder.spawn({ x: pos.x + dx * 0.3, y: pos.y, z: pos.z + dz * 0.3, vx: dx * 0.8, vz: dz * 0.8, life: 0.4, size: 0.4 * k, sizeEnd: 0.8 * k, r: 0.86, g: 0.84, b: 0.8, a: 1, drag: 3 });
    for (let i = 0; i < (big ? 2 : 1); i++)
      this.powder.spawn({ x: pos.x + dx * 0.4, y: pos.y - 0.15, z: pos.z + dz * 0.4, vx: dx * rand(0.5, 1.1) + w + rand(-0.15, 0.15), vy: rand(0.02, 0.12), vz: dz * rand(0.5, 1.1) + rand(-0.15, 0.15), life: rand(1.6, 2.2) * k, size: 0.6 * k, sizeEnd: 2.2 * k, r: 0.8, g: 0.78, b: 0.74, a: 1, drag: 1.4 });
    this.light(pos.x, pos.z, 2.5 * k, 0.45 * this.dark, 0.12);
  }

  sparks(pos: XYZ, n = 4) {
    for (let i = 0; i < n; i++) this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-3, 3), vy: rand(2, 5), vz: rand(-3, 3), life: rand(0.2, 0.45), size: rand(0.1, 0.2), r: 6, g: 3.5, b: 1, gravity: 14 });
  }

  chips(pos: XYZ) {
    for (let i = 0; i < 4; i++) this.smoke.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-2, 2), vy: rand(1.5, 3.5), vz: rand(-2, 2), life: rand(0.4, 0.7), size: 0.18, r: 0.7, g: 0.5, b: 0.28, a: 0.95, gravity: 9 });
  }

  explosion(pos: XYZ, scale: number, make?: Make, mark = true) {
    // a Company barrage shell (Company.shell) falls on the slant first (companyFx.ts)
    if (make === 'coin' && scale === 1.2 && this.company.incoming(pos)) return;
    // the Empire's Breaching Charge goes up in powder smoke and ribbon (empireFx.ts)
    if (make === 'crown' && scale === BREACH_SCALE) breachBurst(this, pos);
    const faction = make && fxOf(make);
    // fewer, shorter fireballs: a stack of big opaque ones hid the melee they landed in
    const nb = Math.max(1, Math.round(scale * 1.3));
    for (let i = 0; i < nb; i++) this.spriteFx('boom', pos.x + (i ? rand(-0.6, 0.6) * scale : 0), pos.y + 0.5 + (i ? rand(-0.2, 0.4) * scale : 0), pos.z + 0.05, 0.4 + i * 0.05);
    if (scale >= 0.7) for (let i = 0; i < Math.round(5 * scale); i++) this.debrisChunk(pos.x, pos.y + 0.6, pos.z, scale);
    for (let i = 0; i < 6 * scale; i++) this.glow.spawn({ x: pos.x, y: pos.y + 0.3, z: pos.z, vx: rand(-5, 5) * scale, vy: rand(3, 8) * scale, vz: rand(-5, 5) * scale, life: rand(0.6, 1.1), size: rand(0.08, 0.15), r: 2.2, g: 1.0, b: 0.25, gravity: 9, drag: 0.6 });

    // the thrower's sparks: gilt shards from a Lionguard engine, red cinders from a Tuskborn one, spores from the Thornwild's
    const sp = faction ? SPARK[faction][0] : null;
    for (let i = 0; i < 10 * scale; i++) this.glow.spawn({ x: pos.x, y: pos.y + 0.3, z: pos.z, vx: rand(-9, 9) * scale, vy: rand(4, 11) * scale, vz: rand(-9, 9) * scale, life: rand(0.4, 0.9), size: rand(0.1, 0.25), r: sp ? sp[0] : 7, g: sp ? sp[1] : 3.5, b: sp ? sp[2] : 1, gravity: 20, drag: 0.8 });
    if (faction) this.fsprites.spawn(IMPACT_ROW[faction], IMPACT_LEN[faction], pos.x, pos.y + 0.5, pos.z + 0.06, 0.1 * IMPACT_LEN[faction]);
    // smoke rises from above the blast so the fighters underneath stay readable
    // one billow at most: a column of them stood over the fight like a wall
    const np = scale < 0.5 ? (Math.random() < 0.5 ? 1 : 0) : 1;
    for (let i = 0; i < np; i++) this.puff(pos.x + rand(-0.6, 0.6) * scale, pos.y + 1 + rand(0.3, 0.9) * scale, pos.z, true, rand(1.4, 2));
    // the white-hot instant: a big additive bloom for a frame or two before the fireball
    this.glow.spawn({ x: pos.x, y: pos.y + 0.5, z: pos.z + 0.1, life: 0.09, size: 1.6 + scale * 1.2, sizeEnd: 0.6, r: 3.2, g: 2.6, b: 1.6 });
    // (smaller by day: a cannon's blast washed the field round it orange for a second, the sun notwithstanding)
    // (and gone sooner by day: a blast's glow lay on the field over a second after the fireball had burst, director r33)
    this.light(pos.x, pos.z, 6 + scale * 3 + this.dark * (2 + scale * 2), Math.min(1, 0.5 + scale * 0.3) * (0.5 + 0.5 * this.dark), 0.6 + 0.6 * this.dark);
    // a thin ground ring in the thrower's colour, no wider than the blast's reach
    if (scale >= 1) this.shock(pos, faction ?? null, 0.8 + scale * 0.9);
    if (pos.y <= -0.3) this.splash(pos, scale);
    else if (mark) this.scorch(pos, 1.6 * scale + 0.8);
    this.onShake(pos, 0.15 * scale);
  }

  /**
   * A raging ley storm strikes the ground (render/Sky.ts): a bolt from high over the spot down to it, a second fork
   * beside it, a violet burst and a scorch where it lands. (The flash and the burst came with no bolt.)
   */
  stormBolt(at: XYZ) {
    const top = { x: at.x + rand(-3, 3), y: at.y + 40, z: at.z };
    this.arcs.add('storm', top, at, 0.22);
    this.arcs.add('storm', { x: (top.x + at.x) / 2, y: at.y + 20, z: at.z }, { x: at.x + rand(-2.5, 2.5), y: at.y + rand(3, 6), z: at.z }, 0.14);
    this.magicBurst({ x: at.x, y: at.y + 0.7, z: at.z }, [1.2, 0.9, 2.2], 18);
    this.light(at.x, at.z, 10, 0.9, 0.5);
    this.scorch(at, 1.2);
  }

  /**
   * A heavy shot lands (Combat.impact). A thrown stone shatters in dust and chips: the Empire's trebuchet stone and
   * the Mountain Gaunt's boulder went up in the same gunpowder fireball as a Hogtillery shell. A Lobber's shell of
   * scalding ley-water bursts in steam. Shells, skulls and cannon still explode.
   */
  shellHit(pos: XYZ, kind: ProjectileKind, make: Make) {
    if (kind === 'boulder' && (make === 'crown' || make === 'wild')) this.crash(pos, make);
    else if (kind === 'boulder' && make === 'well') this.scald(pos);
    else this.explosion(pos, kind === 'cannon' ? 0.7 : 1.0, make);
  }

  private crash(pos: XYZ, f: Faction) {
    const y = pos.y;
    this.fsprites.spawn(IMPACT_ROW[f], IMPACT_LEN[f], pos.x, y + 0.4, pos.z + 0.06, 0.1 * IMPACT_LEN[f]);
    for (let i = 0; i < 5; i++) this.debrisChunk(pos.x, y + 0.3, pos.z, 0.9);
    // stone chips and clods thrown out of the hit, falling back
    for (let i = 0; i < 12; i++) {
      const stone = i % 3 !== 0;
      this.smoke.spawn({ x: pos.x + rand(-0.2, 0.2), y: y + 0.2, z: pos.z, vx: rand(-3.5, 3.5), vy: rand(2.5, 6), vz: rand(-2.5, 2.5), life: rand(0.4, 0.75), size: rand(0.14, 0.24), r: stone ? 0.55 : 0.42, g: stone ? 0.52 : 0.33, b: stone ? 0.48 : 0.22, a: 1, gravity: 16 });
    }
    // a burst of dry earth, low and wide, and a dent in the ground
    for (let i = 0; i < 6; i++) this.dirt.spawn({ x: pos.x + rand(-0.3, 0.3), y: y + 0.15, z: pos.z + rand(-0.3, 0.3), vx: rand(-2.2, 2.2), vy: rand(0.6, 1.8), vz: rand(-1.4, 1.4), life: rand(0.7, 1.2), size: 0.6, sizeEnd: 1.8, ...this.earth(pos.x, pos.z), a: 1.1, drag: 2.4 });
    this.shock(pos, f, 1.6);
    if (pos.y > -0.3) this.scorch(pos, 1.4);
    else this.splash(pos, 1);
    this.onShake(pos, 0.12);
  }

  private scald(pos: XYZ) {
    const at = { x: pos.x, y: pos.y + 0.3, z: pos.z };
    // the shell bursts: hot ley-water thrown up and falling back, a white flash of it, and steam rolling off
    for (let i = 0; i < 14; i++) this.smoke.spawn({ x: at.x, y: at.y, z: at.z, vx: rand(-2.5, 2.5), vy: rand(2.5, 5.5), vz: rand(-1.8, 1.8), life: rand(0.4, 0.7), size: rand(0.16, 0.3), r: 0.62, g: 0.9, b: 0.8, a: 1, gravity: 14 });
    this.magicBurst(at, LEY_WHITE, 3);
    this.magicBurst(at, LEY, 8);
    this.steam(at);
    this.shock(pos, 'well', 1.6);
    this.light(pos.x, pos.z, 4, 0.5 * this.dark, 0.6);
    this.onShake(pos, 0.08);
  }

  collapse(pos: XYZ, scale: number, make?: Make) {
    if (make === 'rime') {
      this.swarm.collapse(this.map, pos, scale);
      for (let i = 0; i < 3; i++) this.dust(pos, scale);
      return;
    }
    // each people's own stuff comes apart: the Thornwild's ancient splinters and sheds its leaves, a Council work
    // spills its ley and steam, the rest go up in fire and powder. (Every one blew up in the same fireball.)
    const at = { x: pos.x, y: pos.y, z: pos.z };
    if (make === 'wild') {
      for (let i = 0; i < 14; i++) this.smoke.spawn({ x: at.x, y: at.y, z: at.z, vx: rand(-3, 3), vy: rand(2, 5), vz: rand(-1, 1.5), life: rand(0.5, 0.9), size: rand(0.2, 0.34), r: 0.42, g: 0.33, b: 0.22, a: 1, gravity: 10 });
      for (let i = 0; i < 10; i++) this.smoke.spawn({ x: at.x + rand(-0.8, 0.8), y: at.y + 0.4, z: at.z, vx: rand(-1.4, 1.4), vy: rand(1.2, 3), vz: rand(-0.4, 0.4), life: rand(1.4, 2.2), size: rand(0.16, 0.24), r: 0.36, g: 0.42, b: 0.24, a: 1, gravity: 2.2, drag: 1.6 });
      this.magicBurst(at, SPARK.wild[1] as [number, number, number], 6);
      this.puff(at.x, at.y + 0.6, at.z, false, rand(1, 1.4));
    } else if (make === 'well') {
      this.magicBurst(at, LEY_WHITE, 3);
      this.magicBurst(at, LEY, 8);
      if (Math.random() < 0.5) this.steam(at);
      this.chips(at);
      this.chips(at);
      this.light(at.x, at.z, 5, 0.5 * this.dark, 0.8);
    } else this.explosion(pos, scale * 0.8, undefined, false);
    // dust rolls out low over the ground (at the blast's height it hung in the air where the roof had been)
    const ground = { x: pos.x, y: this.map.heightAt(pos.x, pos.z), z: pos.z };
    for (let i = 0; i < 4; i++) this.dust(ground, 0.9 * scale);
  }

  splash(pos: XYZ, scale: number) {
    for (let i = 0; i < 14 * scale; i++) this.smoke.spawn({ x: pos.x, y: -0.1, z: pos.z, vx: rand(-2, 2) * scale, vy: rand(3, 7) * scale, vz: rand(-2, 2) * scale, life: rand(0.5, 0.9), size: rand(0.3, 0.6) * scale, sizeEnd: 1.2 * scale, r: 0.85, g: 0.92, b: 0.95, a: 0.8, gravity: 14 });
  }

  // --- ambient ------------------------------------------------------------

  /** The colour of what the ground at (x, z) throws up. */
  private earth(x: number, z: number) {
    if (this.map.theme !== 'winter') return EARTH;
    const g = this.map.groundAt(Math.floor(x / TILE), Math.floor(z / TILE));
    return g === Ground.Grass || g === Ground.Ice ? SNOW_SPRAY : g === Ground.Dirt || g === Ground.Marsh ? SLUSH : EARTH;
  }

  dust(pos: XYZ, amount = 1) {
    // dry earth that rolls out low and wide. At a third of full strength the smoke dither kept one
    // pixel in four, so hooves and charges kicked up nothing a still could see
    this.dirt.spawn({ x: pos.x + rand(-0.4, 0.4), y: pos.y + 0.1, z: pos.z + rand(-0.4, 0.4), vx: rand(-0.8, 0.8), vy: rand(0.15, 0.5), vz: rand(-0.6, 0.6), life: rand(0.6, 1.1), size: 0.55 * amount, sizeEnd: 1.5 * amount, ...this.earth(pos.x, pos.z), a: 1.1, drag: 2 });
  }

  /** Hooves, wheels or a charge's feet throwing dirt back from a runner: two low puffs behind it. */
  kick(pos: XYZ, heading: number, amount = 1) {
    if (!this.seen(pos.x, pos.z) || !this.keep(MINOR)) return;
    const bx = -Math.sin(heading),
      bz = -Math.cos(heading);
    for (let i = 0; i < 2; i++)
      this.dirt.spawn({ x: pos.x + bx * 0.85 + rand(-0.25, 0.25), y: pos.y + 0.05, z: pos.z + bz * 0.85 + rand(-0.2, 0.2), vx: bx * 0.6 + rand(-0.4, 0.4), vy: rand(0.2, 0.5), vz: bz * 0.6 + rand(-0.3, 0.3), life: rand(0.5, 0.8), size: 0.5 * amount, sizeEnd: 1.4 * amount, ...this.earth(pos.x, pos.z), a: 1.1, drag: 2.5 });
  }

  steam(pos: XYZ) {
    this.smoke.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rand(0.2, 0.6), vy: rand(1.4, 2.2), vz: rand(-0.3, 0.3), life: rand(2, 3), size: 0.7, sizeEnd: 2.6, r: 0.92, g: 0.92, b: 0.92, a: 0.3, drag: 0.5 });
  }

  /**
   * A building's chimney smoke, or with `steam` the steam off a cook-pot or vat: thin rags of the powder haze that
   * climb, lean with the wind and come apart. (Solid puffs and a near-white column read as white blobs stood on
   * every camp, over its flag.)
   */
  chimney(pos: XYZ, steam = false) {
    if (Math.random() > (steam ? 0.85 : 0.5)) return;
    const c = steam ? 0.86 : 0.62;
    this.powder.spawn({ x: pos.x + rand(-0.08, 0.08), y: pos.y + 0.1, z: pos.z, vx: 0.2 + wind() * 0.45 + rand(-0.1, 0.1), vy: rand(1.3, 1.7), vz: rand(-0.05, 0.05), life: rand(2.6, 3.2), size: 0.3, sizeEnd: steam ? 1.4 : 1.6, r: c, g: c, b: c - 0.03, a: steam ? 1.4 : 1.1, drag: 0.25 });
  }

  /** A standing fire (Hearths.ts) burning at `pos`, its foot, this frame. */
  hearth(pos: XYZ, s: number, phase: number) {
    this.hearths.put(pos, s, phase);
  }

  /** What a standing fire gives off, a few times a second: a thin dark smoke off its tips, and the odd ember. */
  hearthSmoke(pos: XYZ, s: number) {
    const tip = pos.y + 2 * s;
    if (Math.random() < 0.7)
      this.powder.spawn({ x: pos.x + rand(-0.1, 0.1), y: tip, z: pos.z, vx: 0.15 + wind() * 0.5 + rand(-0.1, 0.1), vy: rand(1.1, 1.5), vz: 0, life: rand(2.4, 3.2), size: 0.35 * s, sizeEnd: 1.7 * s, r: 0.4, g: 0.38, b: 0.36, a: 1.15, drag: 0.25 });
    if (Math.random() < 0.45)
      this.glow.spawn({ x: pos.x + rand(-0.3, 0.3) * s, y: pos.y + rand(0.8, 1.6) * s, z: pos.z, vx: rand(-0.3, 0.3) + wind() * 0.4, vy: rand(1.2, 2.2), vz: 0, life: rand(0.5, 0.9), size: 0.1, r: 3, g: 1.4, b: 0.3, gravity: -0.3, drag: 0.6 });
  }

  flame(pos: XYZ, s = 1) {
    if (Math.random() < 0.5) this.spriteFx('flame', pos.x, pos.y - 0.2 * s, pos.z, 0.3);
  }

  private fireLightT = 0;
  /** A flickering pool of firelight on the ground under a burning building. */
  private glowFx(x: number, z: number, scale: number) {
    if (this.sfx.length >= SFX_MAX) return;
    const m = fireGlowSprite();
    m.userData.sharedMap = true;
    m.scale.multiplyScalar(scale);
    m.position.set(Math.round(x * 8) / 8, Math.round(0.6 * 8) / 8, z + 0.02);
    (m.material as THREE.MeshBasicMaterial).opacity = rand(0.7, 1);
    this.scene.add(m);
    this.sfx.push({ m, t: 0, life: rand(0.5, 0.8), fps: 0, vy: 0, loop: false, glow: true } as never);
  }

  burn(pos: XYZ, intensity: number, stamps = true) {
    if (Math.random() < 0.05) this.glowFx(pos.x + rand(-0.2, 0.2), pos.z, Math.min(0.9, 0.5 + intensity * 0.2));
    // warm light flicker on the ground around fires
    if (performance.now() - this.fireLightT > 120) {
      this.fireLightT = performance.now();
      // (smaller and fainter by day, as the wreck's: director r33)
      if (Math.random() < 0.3) this.light(pos.x, pos.z, (9 + intensity * 4) * (0.55 + 0.45 * this.dark), Math.min(0.85, 0.4 + intensity * 0.25) * (0.45 + 0.55 * this.dark), 0.5);
    }
    this.glow.spawn({ x: pos.x + rand(-0.15, 0.15), y: pos.y + 0.15, z: pos.z + rand(-0.15, 0.15), vy: rand(0.6, 1.2), life: 0.25, size: rand(0.2, 0.3) * intensity, sizeEnd: 0.05, r: 1.3, g: 0.8, b: 0.25 });
    // a few distinct tongues of flame, not a solid wall: the burning facade stays legible
    // flames sized to the fire (small buildings never wear a pillar of flame); big tongues only on large, badly hurt buildings
    // few, long-lived tongues (each loops its own phase) instead of a stack of short stamps
    // (a building's flames are standing fires instead, Hearths.ts, put by render/Looks.ts at its fire points: `stamps` false)
    if (stamps && Math.random() < 0.05)
      this.spriteFx(intensity > 1.75 && Math.random() < 0.5 ? 'bigflame' : 'flame', pos.x + rand(-0.6, 0.6) * intensity, pos.y + rand(0, 0.4), pos.z + 0.05, rand(0.9, 1.5), Math.min(0.62, Math.max(0.4, intensity * 0.42)) * rand(0.75, 1.15));
    if (Math.random() < 0.08) this.puff(pos.x + rand(-0.25, 0.25), pos.y + 1.4 * intensity, pos.z, true, rand(1.6, 2.2));
    if (Math.random() < 0.35) this.glow.spawn({ x: pos.x + rand(-0.4, 0.4), y: pos.y + 0.6, z: pos.z, vx: rand(-0.5, 0.5), vy: rand(2, 3.5), vz: 0, life: rand(0.6, 1.1), size: 0.12, r: 3, g: 1.4, b: 0.3, gravity: -0.3 });
  }

  magicMote(pos: XYZ, make: Make) {
    const faction = fxOf(make);
    // (the Rimebound's ice, not the Gnash's fel green they fell through to: a Frozen unit gave off green motes)
    const c = faction === 'crown' ? [1, 2.5, 6] : faction === 'wild' ? [2.2, 1.9, 4] : faction === 'well' ? [0.9, 4, 4.4] : faction === 'rime' ? [2.6, 4, 5.4] : [1.5, 5, 1];
    this.glow.spawn({ x: pos.x + rand(-0.5, 0.5), y: pos.y + rand(-0.4, 0.4), z: pos.z + rand(-0.5, 0.5), vx: rand(-0.3, 0.3), vy: rand(0.4, 1.2), vz: rand(-0.3, 0.3), life: rand(0.6, 1.1), size: rand(0.15, 0.3), r: c[0], g: c[1], b: c[2] });
  }

  rageMote(pos: XYZ) {
    this.glow.spawn({ x: pos.x + rand(-0.4, 0.4), y: pos.y + rand(-0.4, 0.4), z: pos.z + rand(-0.4, 0.4), vy: rand(0.6, 1.4), life: 0.5, size: 0.25, r: 6, g: 0.6, b: 0.3 });
  }

  // --- spells -------------------------------------------------------------

  /** A short smoke streak behind cannonballs and boulders: small, half see-through wisps (full-size opaque puffs laid a dark band across the ground). */
  shotTrail(pos: XYZ) {
    if (Math.random() < 0.3 && this.seen(pos.x, pos.z) && this.keep(MINOR)) this.puff(pos.x, pos.y, pos.z, true, 0.35, 0.4, 0.5);
  }

  trail(pos: XYZ, kind: 'fire' | 'bolt' | 'skull', make?: Make) {
    const faction = make && fxOf(make);
    if (kind === 'fire' || kind === 'skull') {
      // the Lionguard's fireball burns holy gold; everyone else's (and the Tuskborn's flaming axe) burns red
      const c = faction === 'crown' ? SPARK.crown[0] : [5, 2, 0.4];
      this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, life: 0.25, size: kind === 'fire' ? 0.8 : 0.5, sizeEnd: 0.1, r: c[0], g: c[1], b: c[2] });
      if (this.keep(MINOR)) this.smoke.spawn({ x: pos.x, y: pos.y, z: pos.z, vy: 0.5, life: 0.8, size: 0.3, sizeEnd: 1.0, r: 0.2, g: 0.18, b: 0.16, a: 0.4 });
      return;
    }
    // caster missiles in their faction's light: a gilt mote with a white heart, a cinder that smokes, a drifting spore
    const f = faction ?? 'crown';
    const ember = SPARK[f][1];
    // only sparse sparks of its people's colour: the missile sprite carries the light. (A glow laid
    // every frame summed, over a short slow flight, to a flat cream column over the melee.)
    if (Math.random() < 0.5 && this.keep(MINOR))
      this.glow.spawn({ x: pos.x + rand(-0.1, 0.1), y: pos.y, z: pos.z, vx: rand(-0.5, 0.5), vy: f === 'horn' ? 0.6 : f === 'wild' ? rand(-0.3, 0.6) : -0.4, vz: 0, life: rand(0.3, 0.5), size: 0.09, r: ember[0], g: ember[1], b: ember[2], drag: 1.5 });
    if (f === 'horn' && Math.random() < 0.3) this.smoke.spawn({ x: pos.x, y: pos.y, z: pos.z, vy: 0.6, life: 0.6, size: 0.18, sizeEnd: 0.5, r: 0.16, g: 0.12, b: 0.1, a: 0.5 });
  }

  breath(from: XYZ, to: XYZ) {
    for (let i = 0; i < 18; i++) {
      const t = Math.random();
      this.glow.spawn({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t, vx: rand(-1, 1), vy: rand(0, 1.5), vz: rand(-1, 1), life: rand(0.25, 0.5), size: 0.5 + t * 0.9, sizeEnd: 0.2, r: 5, g: 2, b: 0.5, r2: 2, g2: 0.3, b2: 0.05 });
    }
  }

  magicBurst(pos: XYZ, color: [number, number, number], n = 16) {
    const k = 0.4;
    // started a little apart: n additive motes on one point blow out to a flat disc on their first frame
    for (let i = 0; i < n; i++) this.glow.spawn({ x: pos.x + rand(-0.2, 0.2), y: pos.y + rand(-0.15, 0.15), z: pos.z, vx: rand(-4, 4), vy: rand(0, 5), vz: rand(-4, 4), life: rand(0.25, 0.5), size: rand(0.12, 0.28), r: color[0] * k, g: color[1] * k, b: color[2] * k, gravity: 4, drag: 1.5 });
  }

  iceShard(x: number, z: number) {
    this.swarm.shard(x, z);
    const y = this.map.heightAt(x, z);
    for (let i = 0; i < 3; i++) this.glow.spawn({ x: x + rand(-0.3, 0.3), y: y + 7, z: z + rand(-0.3, 0.3), vy: -22, life: 0.32, size: 0.4, r: 2, g: 4, b: 7 });
    this.smoke.spawn({ x, y: y + 0.2, z, vx: rand(-1, 1), vy: 0.5, vz: rand(-1, 1), life: 1, size: 0.6, sizeEnd: 1.6, r: 0.62, g: 0.68, b: 0.76, a: 0.6 });
  }

  /**
   * A wave of Starfell (Elms.ts): stars streak down on the slant onto open ground within `r` through the next second
   * and a half, each landing in a flash and a burn (ultimateFx.ts); the reach's ring pulses with the wave.
   */
  starfall(x: number, z: number, r: number) {
    this.ults.starWave(x, z, r, this.ground);
  }

  /** The Rimeswarm's ice motes: frost where it works, along a Lurcher's spines, off a Mutelisk's glaive. */
  rimeMotes(pos: XYZ, n = 8) {
    const v = Math.max(1, Math.round(n / 3));
    this.magicBurst(pos, RIME_VIOLET, v);
    if (n > v) this.magicBurst(pos, RIME_MOTE, n - v);
  }

  // ---- the Night Elms (their magic is moonlight: silver, round a lavender heart) -----------------------------------

  /** A burst of moonlight: a drained caster, a Moonwell's mend, a druid's change. */
  moonBurst(pos: XYZ, n = 8) {
    this.magicBurst(pos, MOONLIT, n);
  }

  /** The Galvanic Colossus's claws take a foe (Well.ts `colossusTick`): its body is hauled up, crushed and dropped (clawLift.ts). */
  clawLift(foe: number, claw: number, at: XYZ) {
    this.lifts.add(foe, claw, at);
    this.ults.clawGrab(at);
  }

  /**
   * The claws close: a ley-white core blown out of the body, a ring of crackle round it in the picture's plane (a
   * ring on the ground was lost under the Colossus), sparks and chips thrown off, a green flash on the ground, a jolt.
   */
  private clawCrush(at: XYZ) {
    for (let i = 0; i < 6; i++) this.glow.spawn({ x: at.x + rand(-0.15, 0.15), y: at.y + rand(-0.12, 0.12), z: at.z, life: rand(0.22, 0.32), size: rand(1.1, 1.5), sizeEnd: 0.3, r: 7, g: 9, b: 8 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2,
        v = rand(7, 9.5);
      this.glow.spawn({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.42), size: rand(0.32, 0.45), sizeEnd: 0.08, r: LEY[0] * 1.4, g: LEY[1] * 1.4, b: LEY[2] * 1.4, drag: 2.5 });
    }
    this.magicBurst(at, LEY_WHITE, 20);
    this.sparks(at, 8);
    this.chips(at);
    this.light(at.x, at.z, 4, 1, 0.4);
    this.ults.clawCrush(at, this.ground(at.x, at.z));
    this.onShake(at, 0.25);
  }

  /** A Whisp bursting: a lavender-white heart blown out through a ring of silver, a pale shock on the ground. */
  detonate(pos: XYZ) {
    for (let i = 0; i < 12; i++) this.glow.spawn({ x: pos.x + rand(-0.15, 0.15), y: pos.y + rand(-0.1, 0.2), z: pos.z, vx: rand(-1.2, 1.2), vy: rand(0, 1.6), vz: rand(-1.2, 1.2), life: rand(0.25, 0.4), size: rand(0.4, 0.6), sizeEnd: 0.1, r: MOON_HEART[0], g: MOON_HEART[1], b: MOON_HEART[2] });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      this.glow.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * rand(5, 7), vy: rand(0.5, 2), vz: Math.sin(a) * rand(5, 7), life: rand(0.3, 0.5), size: rand(0.18, 0.3), sizeEnd: 0.05, r: 1.7, g: 1.9, b: 2.6, drag: 2.5 });
    }
    this.shock(pos, 'wild', 2.6);
  }

  /** The Hauntress's moon glaive leaping from one foe to the next: a silver arc between them and a lavender-hearted spark where it bites. */
  glaiveLeap(from: XYZ, to: XYZ) {
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.glow.spawn({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * 0.9, z: from.z + (to.z - from.z) * t, life: 0.14 + 0.24 * t, size: 0.2 + 0.12 * t, sizeEnd: 0.05, r: 1.2 + 0.7 * t, g: 1.4 + 0.8 * t, b: 1.9 + 1 * t });
    }
    this.magicBurst(to, MOON_HEART, 5);
  }

  /** A Druid of the Clause in the middle of his change: moonlight wound round him, rising. */
  shiftMote(pos: XYZ, t: number) {
    const a = t * 9 + rand(-0.3, 0.3);
    const r = 0.8 - (t % 1) * 0.3;
    this.glow.spawn({ x: pos.x + Math.cos(a) * r, y: pos.y - 0.6 + rand(0, 1.4), z: pos.z + Math.sin(a) * r, vx: -Math.sin(a) * 1.4, vy: rand(0.6, 1.4), vz: Math.cos(a) * 1.4, life: rand(0.5, 0.8), size: rand(0.22, 0.36), sizeEnd: 0.06, r: MOONLIT[0], g: MOONLIT[1], b: MOONLIT[2] });
  }

  /** An ancient pulling up or setting down its roots: earth thrown up round its foot. */
  rootEarth(x: number, z: number, r: number) {
    // (the front arc only: particles draw over the sprite, and earth thrown up behind the trunk lay on the crown)
    const a = Math.random() * Math.PI,
      px = x + Math.cos(a) * r * rand(0.5, 1),
      pz = z + Math.sin(a) * r * rand(0.5, 1),
      y = this.map.heightAt(px, pz);
    // dark clods flung up and falling back over a puff of dry earth (at under full alpha the smoke's dither kept a
    // pixel in four, and a tearing ancient threw up nothing a still could see)
    for (let i = 0; i < 3; i++) this.smoke.spawn({ x: px, y: y + 0.1, z: pz, vx: rand(-1.8, 1.8), vy: rand(2.5, 4.5), vz: rand(-1.8, 1.8), life: rand(0.5, 0.8), size: rand(0.3, 0.45), sizeEnd: 0.25, r: 0.2, g: 0.14, b: 0.09, a: 1.2, gravity: 10 });
    tmpV.set(px, y, pz);
    this.dust(tmpV, 1.1);
  }

  plague(x: number, z: number, r: number) {
    const y = this.map.heightAt(x, z);
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2,
        d = Math.random() * r;
      this.smoke.spawn({ x: x + Math.cos(a) * d, y: y + rand(0.3, 1.8), z: z + Math.sin(a) * d, vx: rand(-1, 1), vy: rand(-0.2, 0.4), vz: rand(-1, 1), life: rand(0.8, 1.4), size: 0.9, sizeEnd: 2.2, r: 0.25, g: 0.38, b: 0.12, a: 0.35, drag: 1 });
      this.glow.spawn({ x: x + Math.cos(a) * d, y: y + rand(0.5, 1.5), z: z + Math.sin(a) * d, vx: rand(-3, 3), vy: rand(-1, 1), vz: rand(-3, 3), life: 0.5, size: 0.08, r: 0.5, g: 1.2, b: 0.2 });
      // Kesk's Flies themselves: black specks darting about in the cloud
      for (let k = 0; k < 3; k++) this.smoke.spawn({ x: x + Math.cos(a) * d, y: y + rand(0.4, 1.8), z: z + Math.sin(a) * d, vx: rand(-4, 4), vy: rand(-1.5, 1.5), vz: rand(-4, 4), life: rand(0.25, 0.5), size: 0.09, r: 0.04, g: 0.05, b: 0.03, a: 1 });
    }
  }

  poof(pos: XYZ) {
    for (let i = 0; i < 18; i++) this.smoke.spawn({ x: pos.x, y: pos.y + 0.6, z: pos.z, vx: rand(-2, 2), vy: rand(0.5, 2.5), vz: rand(-2, 2), life: rand(0.6, 1.1), size: 0.6, sizeEnd: 1.8, r: 0.85, g: 0.6, b: 1, a: 0.6, drag: 2 });
    this.magicBurst(new THREE.Vector3(pos.x, pos.y + 0.6, pos.z), [4, 2, 6], 12);
  }

  floatText(pos: XYZ, text: string, color: string) {
    if (!this.textLayer) return;
    const el = document.createElement('div');
    el.className = 'float-text';
    el.textContent = text;
    el.style.color = color;
    this.textLayer.appendChild(el);
    this.texts.push({ el, pos: new THREE.Vector3().copy(pos), life: 1.2 });
  }

  // ---- pixel sprite effects (flames, blasts) -------------------------------
  private sfx: { m: THREE.Mesh; t: number; life: number; fps: number; vy: number; vx?: number; loop: boolean; g?: number; debris?: boolean }[] = [];
  private puff(x: number, y: number, z: number, dark: boolean, life = 1.6, size = 1, op = 1) {
    if (this.sfx.length >= SFX_MAX) return;
    const m = puffSprite(dark);
    // chimney smoke: small see-through wisps that climb fast (a solid grey blob read as a rock);
    // fire smoke: full-size billows, still slightly see-through so a burning building shows
    m.scale.multiplyScalar((dark ? 1 : 0.62) * size);
    m.userData.op = op; // hard-edged pixel puffs; they fray through their frames and fade only at the very end
    m.userData.wisp = !dark; // chimney wisps are gone by about half their rise
    (m.material as THREE.MeshBasicMaterial).opacity = m.userData.op;
    m.position.set(x, y, z);
    this.scene.add(m);
    // smoke leans with the wind (Ambience.wind), so every chimney and fire on screen sways together
    this.sfx.push({ m, t: 0, life, fps: 0, vy: dark ? rand(0.9, 1.5) : rand(1.4, 2.1), vx: 0.35 + wind() * 0.55 + rand(-0.1, 0.1), loop: false });
  }
  private debrisTex: THREE.Texture | null = null;
  /**
   * A chunk flung from a blast, at the units' grain (DEBRIS texels, 32 to the world unit): a stone, a split timber, a
   * clod, lit from the upper left with a dark underside and no closed frame (a framed box read as a hollow UI square
   * over the fight). (At 1×, 4 px over half a world unit, they were the coarsest thing in a fight: director r33.)
   */
  private debrisChunk(x: number, y: number, z: number, scale: number) {
    if (this.sfx.length >= SFX_MAX) return;
    if (!this.debrisTex) {
      const C = DEBRIS,
        p = new Pix(C * 3, C);
      const h = (v: number) => {
        const w = Math.sin(v * 91.7 + 17.3) * 43758.5453;
        return w - Math.floor(w);
      };
      for (let y = 0; y < C; y++)
        for (let x = 0; x < C; x++) {
          const lit = x + y - C; // < 0 toward the upper left
          // a stone: a rough lump, three values and a darker rim on its shaded side
          const ds = Math.hypot((x + 0.5 - 5) / 4.3, (y + 0.5 - 5.5) / 3.4) + (h(x * 7 + y * 13) - 0.5) * 0.3;
          if (ds < 1) p.set(x, y, ds > 0.78 && lit > -2 ? 0x3a332c : lit < -3 ? 0xa39a8a : lit > 2 ? 0x524a40 : 0x766d60);
          // a split timber on the diagonal, its upper edge lit and pale end grain where it broke
          const u = (x + 0.5 - 1.5) / 7,
            v = Math.abs(y + 0.5 - (8.5 - u * 6.5));
          if (u >= 0 && u <= 1 && v < 1.4) p.set(C + x, y, u > 0.86 ? 0xb89a6c : v < 0.5 && y + 0.5 < 8.5 - u * 6.5 ? 0x9a7c56 : y + 0.5 > 8.5 - u * 6.5 + 0.6 ? 0x3e3020 : 0x6e5638);
          // a clod of earth, a tuft of grass still on it
          const dc = Math.hypot((x + 0.5 - 5) / 3.8, (y + 0.5 - 6) / 2.9) + (h(x * 11 + y * 5 + 40) - 0.5) * 0.3;
          if (dc < 1) p.set(2 * C + x, y, dc > 0.8 && lit > -2 ? 0x34281c : lit < -3 ? 0x7c6448 : lit > 1 ? 0x46362a : 0x5e4a36);
        }
      for (const [gx, gy] of [[4, 3], [5, 3], [6, 3], [5, 2]]) p.set(2 * C + gx, gy, gy === 2 ? 0x6a7a40 : 0x4e5a30);
      const t = new THREE.CanvasTexture(p.toCanvas());
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.colorSpace = THREE.NoColorSpace;
      this.debrisTex = t;
    }
    // a clone per chunk (sharing the image) picks its shape; disposing the clone leaves the shared upload alone
    const map = this.debrisTex.clone();
    map.repeat.set(1 / 3, 1);
    map.offset.set(Math.floor(Math.random() * 3) / 3, 0);
    const m = new THREE.Mesh(QUAD, new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, depthTest: false, depthWrite: false }));
    m.scale.set((Math.random() < 0.5 ? -DEBRIS : DEBRIS) / 32, DEBRIS / 32, 1);
    m.position.set(x, y, z + 0.06);
    m.renderOrder = 13;
    this.scene.add(m);
    this.sfx.push({ m, t: 0, life: rand(0.9, 1.4), fps: 0, vy: rand(3, 6) * Math.sqrt(scale), vx: rand(-2.5, 2.5) * scale, loop: false, g: 14, debris: true });
  }

  /** A one-shot strip the rules name: a sheep's wool flying, the Sunder eel's strike and its ripples. */
  strip(kind: 'wool' | 'eelStrike' | 'eelRipple', x: number, z: number) {
    if (kind === 'wool') this.play(woolBurst(), x, 0.8, z, 0.7);
    else if (kind === 'eelStrike') this.play(eelStrike(), x, 0.9, z, 1.1);
    else this.play(eelRipple(), x, 0.05, z, 1.2);
  }

  /** Play an animated pixel strip made elsewhere (`userData.frames` across its texture) once, over `life` seconds. */
  play(m: THREE.Mesh, x: number, y: number, z: number, life: number) {
    if (this.sfx.length >= SFX_MAX) return;
    m.position.set(Math.round(x * 8) / 8, Math.round(y * 8) / 8, z);
    this.scene.add(m);
    this.sfx.push({ m, t: 0, life, fps: 0, vy: 0, loop: false });
  }

  private spriteFx(kind: 'flame' | 'boom' | 'bigflame', x: number, y: number, z: number, life: number, scale = 1) {
    if (this.sfx.length >= SFX_MAX) return;
    const m = kind === 'boom' ? explosionSprite() : flameSprite(kind === 'bigflame');
    // shown 1:1 on the units' grid (the strip draws the blast about 20 px across, a man and a half), and a little
    // see-through so the fighters it lands on still show
    if (kind === 'boom') (m.material as THREE.MeshBasicMaterial).opacity = 0.85;
    else m.scale.multiplyScalar(scale);
    // flames stand on their point (the quad is centred, so lift it by half its height); blasts stay centred
    const lift = kind === 'boom' ? 0 : m.scale.y / 2;
    m.position.set(Math.round(x * 8) / 8, Math.round((y + lift) * 8) / 8, z);
    m.renderOrder = 12;
    if (kind !== 'boom') {
      if (Math.random() < 0.5) m.scale.x *= -1;
      // each tongue its own warmth, so a fire is not a grid of identical stamps
      (m.material as THREE.MeshBasicMaterial).color.setRGB(1, rand(0.82, 1), rand(0.7, 1));
    }
    this.scene.add(m);
    // flames start mid-cycle at their own phase and barely drift
    this.sfx.push({ m, t: kind === 'boom' ? 0 : rand(0, 0.4), life: kind === 'boom' ? life : life + 0.4, fps: kind === 'boom' ? 12 : rand(8, 12), vy: kind === 'boom' ? 0 : 0.12, loop: kind !== 'boom' });
  }

  update(dt: number) {
    this.arcs.update(dt);
    this.lifts.update(dt);
    this.company.update(dt);
    this.lightBudget = Math.min(8, this.lightBudget + dt * 8);
    this.din *= Math.exp(-dt);
    if (dt > 0) this.updateWrecks(dt);
    if (!this.ambience && this.camera) this.ambience = new Ambience(this.scene, this.map, this.camera);
    this.ambience?.update(dt);
    this.fsprites.update(dt);
    this.spells.update(dt);
    this.ults.update(dt);
    for (let i = this.sfx.length - 1; i >= 0; i--) {
      const f = this.sfx[i];
      f.t += dt;
      if (f.t >= f.life) {
        this.scene.remove(f.m);
        // a sprite drawn straight on a shared texture (firelight, wake) must not free it: that forced a
        // re-upload each time one expired
        if (!f.m.userData.sharedMap) (f.m.material as THREE.MeshBasicMaterial).map?.dispose();
        (f.m.material as THREE.Material).dispose();
        this.sfx.splice(i, 1);
        continue;
      }
      if (f.debris) {
        // tumbling chunks: ballistic arc, then lie where they land
        f.vy -= (f.g ?? 0) * dt;
        f.m.position.y = Math.max(0.15, f.m.position.y + f.vy * dt);
        f.m.position.x += (f.vx ?? 0) * dt;
        if (f.m.position.y <= 0.15) f.vx = 0;
        (f.m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (f.life - f.t) * 3);
        continue;
      }
      f.m.position.y += f.vy * dt;
      if (f.vx) {
        f.m.position.x += f.vx * dt;
        const mm = f.m.material as THREE.MeshBasicMaterial;
        const k = f.t / f.life;
        // pixel smoke grows through its frames, lightens as it rises and thins with height: never a
        // solid grey lid over the fighters below it
        const end = f.m.userData.wisp ? 1 - Math.max(0, (k - 0.4) / 0.6) : 1 - Math.max(0, (k - 0.8) / 0.2);
        mm.opacity = (f.m.userData.op ?? 1) * 0.72 * (1 - k * 0.55) * end;
        mm.color.lerp(SMOKE_PALE, dt * 0.8);
      }
      const n = f.m.userData.frames as number;
      if (!n) {
        // single-image effects (firelight): fade out over their life
        (f.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - f.t / f.life) * 0.9;
        continue;
      }
      objectFrame(f.m, f.loop ? f.t * f.fps : Math.min(n - 1, (f.t / f.life) * n));
    }
    this.decals.update(dt);
    for (const p of this.pings) {
      if (!p.mesh.visible) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const t = 1 - p.life / 0.6;
      const s = 2.6 - t * 1.8;
      p.mesh.scale.set(s, 1, s);
      p.mat.opacity = 1 - t;
    }
    if (this.texts.length && this.camera) {
      for (const t of this.texts) {
        t.life -= dt;
        t.pos.y += dt * 1.5;
        tmpV.copy(t.pos).project(this.camera);
        t.el.style.transform = `translate(${(tmpV.x * 0.5 + 0.5) * window.innerWidth}px, ${(-tmpV.y * 0.5 + 0.5) * window.innerHeight}px) translate(-50%, -50%)`;
        t.el.style.opacity = String(Math.min(1, t.life * 2));
        if (t.life <= 0) t.el.remove();
      }
      this.texts = this.texts.filter((t) => t.life > 0);
    }
    this.glow.update(dt);
    this.smoke.update(dt);
    this.dirt.update(dt);
    this.powder.update(dt);
    this.flames.update(dt);
  }
}

