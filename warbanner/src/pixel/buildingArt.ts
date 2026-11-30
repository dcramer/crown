/**
 * Building sprites. Each faction file supplies a painter per building; this module
 * adds the shared construction stages and packs everything for the renderer.
 */
import { BUILDINGS, type BuildingKey, type Faction } from '../core/defs';
import { Solid, paint, obliqueView, type V3 } from './Raster';
import type { Pix } from './Pix';
import { M, block, crate, mat, stones, woodpile } from './kit';
import { P } from './palette';
import { CROWN_BUILDINGS } from './buildings/crown';
import { HORN_BUILDINGS } from './buildings/horn';
import { NEUTRAL_BUILDINGS } from './buildings/neutral';

export type Stage = 'site' | 'frame' | 'built';

export interface BuildCtx {
  stage: Stage;
  /** Wall connections N=1 E=2 S=4 W=8. */
  links: number;
  /** Footprint half-size in pixels (16 per tile). */
  half: number;
  faction: Faction;
}

export interface BDef {
  /** Pixels the art may rise above the footprint's north edge. */
  top: number;
  build: (s: Solid, ctx: BuildCtx) => void;
  /** Chimney smoke / forge fire etc., in building pixel space. */
  emitters?: { p: V3; kind: 'smoke' | 'fire' | 'magic' | 'steam' }[];
  /** Painted without construction stages (mines, seeps). */
  noStages?: boolean;
}

/** Margin around the footprint for overhangs. */
const MARGIN = 6;

export function BUILDING_STAGES(k: BuildingKey): Stage[] {
  return k === 'goldmine' || k === 'oilpatch' ? ['built'] : ['site', 'frame', 'built'];
}

function defFor(f: Faction, k: BuildingKey): BDef {
  return (NEUTRAL_BUILDINGS[k] ?? (f === 'crown' ? CROWN_BUILDINGS[k] : HORN_BUILDINGS[k]) ?? placeholder(f)) as BDef;
}

export function buildingArt(f: Faction, k: BuildingKey) {
  const d = defFor(f, k);
  const size = BUILDINGS[k].size;
  return {
    size,
    top: d.top + size * 32,
    emitters: d.emitters ?? [],
    workFrames: false,
    /** Row of the footprint centre in a sprite of height h. */
    anchorY: (h: number) => h - MARGIN - size * 16,
  };
}

export function paintBuilding(f: Faction, k: BuildingKey, stage: Stage, links = 0): Pix {
  const d = defFor(f, k);
  const size = BUILDINGS[k].size;
  const half = size * 16;
  const W = size * 32 + MARGIN * 2;
  const H = size * 32 + d.top + MARGIN;
  const ay = H - MARGIN - half;
  const s = new Solid();
  const ctx: BuildCtx = { stage, links, half, faction: f };
  if (stage === 'site') {
    site(s, half);
  } else {
    d.build(s, ctx);
    if (stage === 'frame') {
      s.clipAbove(Math.max(8, d.top * 0.35 + half * 0.25));
      scaffold(s, half);
    }
  }
  return paint(s, obliqueView(), W, H, W / 2, ay, { contour: 2.5, shadow: d.noStages ? undefined : [0.55, -0.1] }).pix;
}

/** Staked-out foundation with materials piled up. */
function site(s: Solid, half: number) {
  const h = half - 3;
  s.box([0, 0.5, 0], [h, 0.5, h], M.dirt);
  for (const [x, z] of [
    [-h, -h],
    [h, -h],
    [-h, h],
    [h, h],
  ])
    s.cyl([x, 0, z], [x, 6, z], 0.8, M.greyWood);
  woodpile(s, -h * 0.35, h * 0.45, 3);
  crate(s, h * 0.5, h * 0.55);
  stones(s, h * 0.3, -h * 0.3, 5, 3, half);
}

/** Poles and planks around a half-raised building. */
function scaffold(s: Solid, half: number) {
  const h = half - 2;
  const top = 18;
  const pole = mat(P.woodGrey, { bias: 1 });
  const n = Math.max(2, Math.round(half / 12));
  for (let i = 0; i <= n; i++) {
    const t = -h + (2 * h * i) / n;
    s.cyl([t, 0, h], [t, top, h], 0.7, pole);
    s.cyl([-h, 0, t], [-h, top, t], 0.7, pole);
    s.cyl([h, 0, t], [h, top, t], 0.7, pole);
  }
  s.box([0, top * 0.55, h + 0.5], [h, 0.7, 1.4], M.planks);
  s.box([0, top - 0.5, h + 0.5], [h, 0.7, 1.4], M.planks);
  s.cap([-h, 2, h + 1], [h * 0.2, top - 1, h + 1], 0.5, 0.5, pole);
}

/** Simple faction-coloured block for any building not painted yet. */
function placeholder(f: Faction): BDef {
  return {
    top: 14,
    build: (s, c) => {
      const h = c.half - 4;
      block(s, [0, 0], h, h, 16, f === 'crown' ? M.stone : M.hide);
      s.hip([0, 16, 0], h + 2, h + 2, 14, f === 'crown' ? M.slate : M.thatch);
    },
  };
}

export type { V3 };
void mat;
