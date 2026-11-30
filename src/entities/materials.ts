import * as THREE from 'three';
import { TEAM_INFO, type Team } from '../core/defs';
import { patchFog } from '../world/FogOfWar';
import { makeGrimeTexture } from '../render/textures';

let grime: THREE.Texture | null = null;
const getGrime = () => (grime ??= makeGrimeTexture());

export interface TeamMaterials {
  hull: THREE.MeshStandardMaterial;
  hullDark: THREE.MeshStandardMaterial;
  paint: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  lightWarm: THREE.MeshStandardMaterial;
  lightTeam: THREE.MeshStandardMaterial;
  lightRed: THREE.MeshStandardMaterial;
  crystal: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  cloth: THREE.MeshStandardMaterial;
  hazard: THREE.MeshStandardMaterial;
}

const cache = new Map<Team, TeamMaterials>();

function std(params: THREE.MeshStandardMaterialParameters, key: string) {
  return patchFog(new THREE.MeshStandardMaterial(params), undefined, key);
}

function hazardTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#d9a514';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#1a1a1a';
  for (let i = -64; i < 128; i += 22) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 11, 0);
    ctx.lineTo(i + 11 + 64, 64);
    ctx.lineTo(i + 64, 64);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let hazardTex: THREE.Texture | null = null;

export function teamMaterials(team: Team): TeamMaterials {
  const hit = cache.get(team);
  if (hit) return hit;
  const info = TEAM_INFO[team];
  const g = getGrime();
  const teamColor = new THREE.Color(info.color);
  const hullColor = team === 0 ? new THREE.Color(0xb9b4a4) : new THREE.Color(0x45474d);
  const hullDarkColor = team === 0 ? new THREE.Color(0x6f6c62) : new THREE.Color(0x26272b);
  const emissiveTeam = new THREE.Color(info.accent).multiplyScalar(4);
  const m: TeamMaterials = {
    hull: std({ color: hullColor, roughness: 0.5, metalness: 0.55, map: g }, 'hull'),
    hullDark: std({ color: hullDarkColor, roughness: 0.6, metalness: 0.5, map: g }, 'hull'),
    paint: std({ color: teamColor, roughness: 0.38, metalness: 0.35, map: g }, 'hull'),
    metal: std({ color: 0x55585e, roughness: 0.32, metalness: 0.9 }, 'plain'),
    rubber: std({ color: 0x1b1b1d, roughness: 0.9, metalness: 0.1 }, 'plain'),
    concrete: std({ color: 0x8c8a84, roughness: 0.92, metalness: 0.02, map: g }, 'hull'),
    glass: std({ color: 0x0c1418, roughness: 0.08, metalness: 0.9, emissive: new THREE.Color(0.25, 0.55, 0.75), emissiveIntensity: 0.6 }, 'plain'),
    lightWarm: std({ color: 0xffffff, emissive: new THREE.Color(1, 0.85, 0.6), emissiveIntensity: 5 }, 'plain'),
    lightTeam: std({ color: 0xffffff, emissive: emissiveTeam, emissiveIntensity: 1.4 }, 'plain'),
    lightRed: std({ color: 0xff2222, emissive: new THREE.Color(1, 0.1, 0.05), emissiveIntensity: 6 }, 'plain'),
    crystal: std({ color: 0x7fffe6, emissive: new THREE.Color(0.1, 1, 0.85), emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.2, flatShading: true }, 'plain'),
    skin: std({ color: 0xc48c6a, roughness: 0.7 }, 'plain'),
    cloth: std({ color: team === 0 ? 0x5d6b4a : 0x3a3034, roughness: 0.85 }, 'plain'),
    hazard: std({ map: (hazardTex ??= hazardTexture()), roughness: 0.6, metalness: 0.2 }, 'hazard'),
  };
  for (const mat of [m.hull, m.hullDark, m.paint, m.concrete]) {
    const map = mat.map!.clone();
    map.repeat.set(0.5, 0.5);
    map.needsUpdate = true;
    mat.map = map;
  }
  cache.set(team, m);
  return m;
}

/** Translucent hologram material for building placement previews. */
export function ghostMaterial(color: THREE.ColorRepresentation) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
