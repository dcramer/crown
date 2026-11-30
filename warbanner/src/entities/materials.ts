import * as THREE from 'three';
import type { Faction, Team } from '../core/defs';
import { patchFog } from '../world/FogOfWar';
import { makeTerrainDetail } from '../render/textures';

export const TEAM_COLORS = [0x2f62d8, 0xc22424, 0x9a9a9a] as const;
export const TEAM_CSS = ['#3d74f0', '#d83030', '#aaaaaa'] as const;

export interface Mats {
  cloth: THREE.MeshStandardMaterial;
  paint: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  thatch: THREE.MeshStandardMaterial;
  hide: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  fur: THREE.MeshStandardMaterial;
  bone: THREE.MeshStandardMaterial;
  fire: THREE.MeshStandardMaterial;
  magic: THREE.MeshStandardMaterial;
  window: THREE.MeshStandardMaterial;
  canvas: THREE.MeshStandardMaterial;
  hay: THREE.MeshStandardMaterial;
  crop: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
  horse: THREE.MeshStandardMaterial;
  feather: THREE.MeshStandardMaterial;
  scale: THREE.MeshStandardMaterial;
  oil: THREE.MeshStandardMaterial;
  goldOre: THREE.MeshStandardMaterial;
  ember: THREE.MeshStandardMaterial;
  earth: THREE.MeshStandardMaterial;
}

const cache = new Map<string, Mats>();
let woodTex: THREE.Texture | null = null;
let stoneTex: THREE.Texture | null = null;
let roofTex: THREE.Texture | null = null;
let thatchTex: THREE.Texture | null = null;

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeWood() {
  return canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#ddd';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) {
      const y = Math.random() * 128;
      ctx.strokeStyle = `rgba(60,40,20,${0.05 + Math.random() * 0.15})`;
      ctx.lineWidth = 1 + Math.random() * 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(40, y + Math.random() * 6 - 3, 90, y + Math.random() * 6 - 3, 128, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(40,25,10,0.35)';
    for (let i = 0; i < 4; i++) ctx.fillRect(0, i * 32, 128, 2);
  }, false);
}

function makeStone() {
  return canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#bbb';
    ctx.fillRect(0, 0, 128, 128);
    const rows = 6;
    const rh = 128 / rows;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -12 : 0;
      while (x < 128) {
        const w = 18 + Math.random() * 16;
        const v = 175 + Math.random() * 60;
        ctx.fillStyle = `rgb(${v},${v},${v - 6})`;
        ctx.fillRect(x + 1.5, r * rh + 1.5, w - 3, rh - 3);
        x += w;
      }
    }
  }, false);
}

function makeShingles() {
  return canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#999';
    ctx.fillRect(0, 0, 128, 128);
    const rows = 10;
    const rh = 128 / rows;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -6 : 0;
      while (x < 128) {
        const w = 10 + Math.random() * 5;
        const v = 190 + Math.random() * 60;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.beginPath();
        ctx.roundRect(x + 1, r * rh, w - 2, rh + 2, [0, 0, 4, 4]);
        ctx.fill();
        x += w;
      }
    }
  }, false);
}

function makeThatch() {
  return canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#bbb';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 128,
        y = Math.random() * 128;
      const v = 140 + Math.random() * 115;
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 3, y + 6 + Math.random() * 8);
      ctx.stroke();
    }
  }, false);
}

export function mats(faction: Faction, team: Team | 2): Mats {
  const key = faction + team;
  const hit = cache.get(key);
  if (hit) return hit;
  woodTex ??= makeWood();
  stoneTex ??= makeStone();
  roofTex ??= makeShingles();
  thatchTex ??= makeThatch();
  const tc = new THREE.Color(TEAM_COLORS[team]);
  const S = (p: THREE.MeshStandardMaterialParameters, k = 'p') => patchFog(new THREE.MeshStandardMaterial(p), undefined, k);
  const crown = faction === 'crown';
  const m: Mats = {
    cloth: S({ color: tc, roughness: 0.75 }),
    paint: S({ color: tc.clone().multiplyScalar(0.9), roughness: 0.45, metalness: 0.1 }),
    steel: S({ color: crown ? 0xb9c2cc : 0x8a8580, roughness: 0.32, metalness: 0.9 }),
    iron: S({ color: 0x3c3a38, roughness: 0.55, metalness: 0.7 }),
    gold: S({ color: 0xe7b84a, roughness: 0.28, metalness: 1 }),
    leather: S({ color: crown ? 0x6a4526 : 0x4e3220, roughness: 0.75 }),
    wood: S({ color: crown ? 0x8e6238 : 0x6e4a2c, roughness: 0.85, map: woodTex }, 'tex'),
    woodDark: S({ color: crown ? 0x4f3420 : 0x3a2618, roughness: 0.85, map: woodTex }, 'tex'),
    plaster: S({ color: 0xe8dcc2, roughness: 0.95 }),
    stone: S({ color: crown ? 0xb3ada2 : 0x8f857a, roughness: 0.9, map: stoneTex }, 'tex'),
    stoneDark: S({ color: crown ? 0x7d776e : 0x5e554c, roughness: 0.9, map: stoneTex }, 'tex'),
    roof: S({ color: crown ? (team === 0 ? 0x4a5f86 : team === 1 ? 0x8e3b2c : 0x5e6066) : 0x6b4a30, roughness: 0.7, map: roofTex }, 'tex'),
    thatch: S({ color: 0xc49a52, roughness: 0.95, map: thatchTex }, 'tex'),
    hide: S({ color: crown ? 0xa57d52 : 0x8a6440, roughness: 0.85 }),
    skin: S({ color: crown ? 0xe0a982 : 0x5e7444, roughness: 0.7 }),
    fur: S({ color: crown ? 0x6b4b2e : 0x3d2b1e, roughness: 0.95 }),
    bone: S({ color: 0xc9b48c, roughness: 0.65 }),
    fire: S({ color: 0xffb060, emissive: new THREE.Color(1, 0.45, 0.1), emissiveIntensity: 2.2 }),
    magic: S({ color: 0xffffff, emissive: crown ? new THREE.Color(0.3, 0.6, 1) : new THREE.Color(0.35, 1, 0.25), emissiveIntensity: 2.2 }),
    window: S({ color: 0x332211, emissive: new THREE.Color(1, 0.62, 0.28), emissiveIntensity: 0.85 }),
    canvas: S({ color: 0xc9bc9c, roughness: 0.95, side: THREE.DoubleSide }),
    hay: S({ color: 0xd8b75a, roughness: 1, map: thatchTex }, 'tex'),
    crop: S({ color: 0xc9a83a, roughness: 0.9 }),
    white: S({ color: 0xf2f0ea, roughness: 0.9 }),
    black: S({ color: 0x1c1a19, roughness: 0.8 }),
    horse: S({ color: crown ? 0xf0ece4 : 0x5b4535, roughness: 0.75 }),
    feather: S({ color: crown ? 0x8a6a42 : 0x5a1612, roughness: 0.8 }),
    scale: S({ color: 0x7a1a14, roughness: 0.45, metalness: 0.2 }),
    oil: S({ color: 0x14121a, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.82, emissive: new THREE.Color(0.05, 0.02, 0.08), emissiveIntensity: 1 }),
    ember: S({ color: 0x2a0c04, emissive: new THREE.Color(1, 0.32, 0.06), emissiveIntensity: 0.9, roughness: 1 }),
    earth: S({ color: crown ? 0x5c4a36 : 0x4a3a2a, roughness: 1, map: thatchTex }, 'tex'),
    goldOre: S({ color: 0xffc94a, roughness: 0.25, metalness: 1, emissive: new THREE.Color(0.5, 0.32, 0.05), emissiveIntensity: 0.6 }),
  };
  // surface relief: shared tileable detail normal map on the big building surfaces
  reliefTex ??= makeTerrainDetail().normal;
  for (const [mat, k] of [
    [m.stone, 0.9],
    [m.stoneDark, 0.9],
    [m.plaster, 0.6],
    [m.wood, 0.5],
    [m.woodDark, 0.5],
    [m.thatch, 0.8],
    [m.roof, 0.7],
    [m.hide, 0.7],
    [m.earth, 1.0],
  ] as const) {
    mat.normalMap = reliefTex;
    mat.normalScale = new THREE.Vector2(k, k);
  }
  cache.set(key, m);
  return m;
}
let reliefTex: THREE.Texture | null = null;
