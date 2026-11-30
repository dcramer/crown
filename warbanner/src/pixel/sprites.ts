/**
 * Sprite sheets and the in-world sprite "models" that replace the old 3D meshes.
 * Sheets are painted lazily (first time a unit/building type appears) and cached.
 */
import * as THREE from 'three';
import type { Anim, Model } from '../entities/unitModels';
import type { BuildingKey, Faction, UnitKey } from '../core/defs';
import { UNITS } from '../core/defs';
import { Pix } from './Pix';
import { FRAMES, paintUnitFrame, unitSpec, fallbackSpec, type UnitSpriteSpec } from './unitArt';
import { buildingArt, paintBuilding, BUILDING_STAGES, type Stage } from './buildingArt';
import { PPU } from '../render/Renderer';
import { P } from './palette';

interface Sheet {
  tex: THREE.Texture;
  canvas: HTMLCanvasElement;
  fw: number;
  fh: number;
  cols: number;
  rows: number;
  ax: number;
  ay: number;
}

function makeTexture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.NoColorSpace;
  t.flipY = true;
  return t;
}

function sheetFrom(frames: Pix[][], team: number, ax: number, ay: number): Sheet {
  const rows = frames.length,
    cols = frames[0].length;
  const fw = frames[0][0].w,
    fh = frames[0][0].h;
  const c = document.createElement('canvas');
  c.width = fw * cols;
  c.height = fh * rows;
  const ctx = c.getContext('2d')!;
  const id = ctx.createImageData(c.width, c.height);
  frames.forEach((row, r) => row.forEach((p, i) => p.writeRGBA(id.data, c.width, i * fw, r * fh, team)));
  ctx.putImageData(id, 0, 0);
  return { tex: makeTexture(c), canvas: c, fw, fh, cols, rows, ax, ay };
}

// ---------------------------------------------------------------------------
// units

const unitPix = new Map<string, { frames: Pix[][]; spec: UnitSpriteSpec }>();
const unitSheets = new Map<string, Sheet>();

/** Column offsets of each action within a unit sheet row. */
function layout(spec: UnitSpriteSpec) {
  const fr = spec.frames ?? FRAMES;
  const out: Record<string, { start: number; n: number }> = {};
  let c = 0;
  for (const f of fr) {
    out[f.action + (f.carry ? '_' + f.carry : '')] = { start: c, n: f.n };
    c += f.n;
  }
  return { map: out, total: c };
}

export function unitFrames(f: Faction, k: UnitKey) {
  const key = f + k;
  let e = unitPix.get(key);
  if (!e) {
    const spec = unitSpec(f, k) ?? fallbackSpec(k);
    const fr = spec.frames ?? FRAMES;
    const frames: Pix[][] = [];
    for (let dir = 0; dir < 8; dir++) {
      const row: Pix[] = [];
      for (const a of fr) for (let i = 0; i < a.n; i++) row.push(paintUnitFrame(spec, dir, a.action, a.n === 1 ? 0 : i / a.n, a.carry));
      frames.push(row);
    }
    e = { frames, spec };
    unitPix.set(key, e);
  }
  return e;
}

export function unitSheet(f: Faction, k: UnitKey, team: number): Sheet & { spec: UnitSpriteSpec } {
  const key = `${f}${k}${team}`;
  let s = unitSheets.get(key);
  const e = unitFrames(f, k);
  if (!s) {
    s = sheetFrom(e.frames, team, e.spec.ax, e.spec.ay);
    unitSheets.set(key, s);
  }
  return { ...s, spec: e.spec };
}

// ---------------------------------------------------------------------------
// buildings

const bPix = new Map<string, Pix[]>();
const bSheets = new Map<string, Sheet>();

export function buildingFrames(f: Faction, k: BuildingKey): Pix[] {
  const key = f + k;
  let e = bPix.get(key);
  if (!e) {
    e = BUILDING_STAGES(k).map((st) => paintBuilding(f, k, st));
    bPix.set(key, e);
  }
  return e;
}

function buildingSheet(f: Faction, k: BuildingKey, team: number) {
  const key = `${f}${k}${team}`;
  let s = bSheets.get(key);
  if (!s) {
    const frames = buildingFrames(f, k);
    const art = buildingArt(f, k);
    s = sheetFrom([frames], team, frames[0].w / 2, art.anchorY(frames[0].h));
    bSheets.set(key, s);
  }
  return s;
}

// ---------------------------------------------------------------------------

const quad = new THREE.PlaneGeometry(1, 1);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false, depthTest: false });
const shadowGeo = (() => {
  const g = new THREE.CircleGeometry(0.5, 16);
  g.rotateX(-Math.PI / 2);
  return g;
})();

function spriteMesh(sheet: Sheet) {
  const tex = sheet.tex.clone();
  tex.repeat.set(1 / sheet.cols, 1 / sheet.rows);
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: false });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.scale.set(sheet.fw / PPU, sheet.fh / PPU, 1);
  return mesh;
}

function setCell(mesh: THREE.Mesh, sheet: Sheet, col: number, row: number) {
  const t = (mesh.material as THREE.MeshBasicMaterial).map!;
  t.offset.set(col / sheet.cols, 1 - (row + 1) / sheet.rows);
}

/** Direction index 0..7 (0 = facing south/viewer, clockwise as seen from above). */
export function dirOf(heading: number) {
  const d = Math.round(heading / (Math.PI / 4));
  return ((d % 8) + 8) % 8;
}

export function unitModel(key: UnitKey, faction: Faction, team: number): Model {
  const sheet = unitSheet(faction, key, team);
  const spec = sheet.spec;
  const lay = layout(spec);
  const root = new THREE.Group();
  const body = spriteMesh(sheet);
  const domain = UNITS[key].domain;
  body.position.set((sheet.fw / 2 - sheet.ax) / PPU, (sheet.ay - sheet.fh / 2) / PPU, 0);
  root.add(body);
  let shadow: THREE.Mesh | null = null;
  if (domain === 'air') {
    const m = body.material as THREE.MeshBasicMaterial;
    m.depthTest = false;
    body.renderOrder = 30;
    shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.scale.set(2.2, 1, 1.1);
    shadow.renderOrder = 2;
    root.add(shadow);
  }
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, (spec.ay - 10) / PPU * 0.7, 0);
  root.add(muzzle);
  let heading = 0;
  let walkT = 0;
  const height = Math.max(1, (spec.ay - 6) / PPU);
  return {
    root,
    body,
    height,
    muzzle,
    emitters: [],
    flying: domain === 'air',
    animate(dt: number, a: Anim) {
      heading = root.rotation.y;
      root.rotation.set(0, 0, 0);
      const row = dirOf(heading);
      let action = 'idle',
        f = 0;
      if (a.dead > 0 && lay.map.die) {
        action = 'die';
        f = Math.min(lay.map.die.n - 1, Math.floor(a.dead * lay.map.die.n * 1.4));
      } else if (a.attack >= 0 && lay.map.attack) {
        action = 'attack';
        f = Math.min(lay.map.attack.n - 1, Math.floor(a.attack * lay.map.attack.n));
      } else if (a.work >= 0 && lay.map.attack) {
        action = 'attack';
        f = Math.min(lay.map.attack.n - 1, Math.floor(a.work * lay.map.attack.n));
      } else if ((a.moving || domain === 'air') && lay.map.walk) {
        walkT += dt * (domain === 'air' ? 6 : Math.max(4, a.speed * 3.2));
        action = a.carry && lay.map['walk_' + a.carry] ? 'walk_' + a.carry : 'walk';
        f = Math.floor(walkT) % lay.map[action].n;
      } else if (a.carry && lay.map['idle_' + a.carry]) action = 'idle_' + a.carry;
      const L = lay.map[action] ?? lay.map.idle;
      setCell(body, sheet, L.start + f, row);
      if (shadow) shadow.position.y = -root.position.y + 0.01;
    },
  };
}

export interface SpriteBuildingModel extends Model {
  setStage(st: Stage): void;
  setTint(k: number): void;
}

export function buildingModel(key: BuildingKey, faction: Faction, team: number, links = 0): SpriteBuildingModel {
  const art = buildingArt(faction, key);
  const k2 = key === 'wall' ? (`wall${links}` as BuildingKey) : key;
  const sheet = key === 'wall' ? wallSheet(faction, team, links) : buildingSheet(faction, k2, team);
  const stages = BUILDING_STAGES(key);
  const root = new THREE.Group();
  const body = spriteMesh(sheet);
  const S = art.size; // tiles
  const half = S; // world units from centre to south edge (TILE = 2)
  body.position.set(0, half + (sheet.ay - sheet.fh / 2) / PPU, half);
  root.add(body);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, art.top / PPU * 0.8, 0);
  root.add(muzzle);
  const emitters = art.emitters.map((e) => {
    const o = new THREE.Object3D();
    // pixel coords (x right, y up, z south, origin at footprint centre)
    o.position.set(e.p[0] / PPU, (e.p[1] - e.p[2]) / PPU + half, half + 0.01);
    root.add(o);
    return { obj: o, kind: e.kind };
  });
  const mat = body.material as THREE.MeshBasicMaterial;
  let workT = 0;
  return {
    root,
    body,
    height: art.top / PPU,
    muzzle,
    emitters,
    animate(dt: number, a: Anim) {
      root.rotation.set(0, 0, 0);
      if (a.work >= 0 && art.workFrames) {
        workT += dt * 5;
        void workT;
      }
    },
    setStage(st: Stage) {
      const i = Math.max(0, stages.indexOf(st));
      setCell(body, sheet, i, 0);
    },
    setTint(k: number) {
      mat.color.setScalar(k);
    },
  };
}

const wallSheets = new Map<string, Sheet>();
function wallSheet(f: Faction, team: number, links: number): Sheet {
  const key = `${f}${team}${links}`;
  let s = wallSheets.get(key);
  if (!s) {
    const frames = BUILDING_STAGES('wall').map((st) => paintBuilding(f, 'wall', st, links));
    const art = buildingArt(f, 'wall');
    s = sheetFrom([frames], team, frames[0].w / 2, art.anchorY(frames[0].h));
    wallSheets.set(key, s);
  }
  return s;
}

/** Portrait for the HUD: the unit's south-facing idle frame (or building art), scaled up. */
export function portraitCanvas(kind: 'unit' | 'building', key: string, f: Faction, team: number): HTMLCanvasElement {
  const pix = kind === 'unit' ? unitFrames(f, key as UnitKey).frames[1][0] : buildingFrames(f, key as BuildingKey).slice(-1)[0];
  return pix.toCanvas(team);
}

export const INK = P.ink;
