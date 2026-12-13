/**
 * Sprite sheets and the in-world sprite "models" that replace the old 3D meshes.
 * Sheets are painted lazily (first time a unit/building type appears) and cached.
 */
import * as THREE from 'three';
import type { Model } from '../render/model';
import type { Anim } from '../entities/Entity';
import type { BuildingKey, Faction, UnitKey } from '../core/defs';
import { NEUTRAL, UNITS, unitDef } from '../core/defs';
import { stuffOf } from '../core/stature';
import { Pix, hash2, isTeam } from './Pix';
import { explosionStrip } from './props';
import { BUILDING_STAGES, fineStage, motionOf, type Stage } from './mwBuildings';
import { isStrike } from './hero/strike';
import { PPU, UPU } from '../render/Renderer';
import { FOW_FOOT, FOW_VEIL, fogMasked, fowUniforms } from '../render/FogView';
import { TILE } from '../world/GameMap';
import { mwUnitFrames, FRAMES, type FrameSet } from './mwUnits';

interface UnitSpriteSpec {
  w: number;
  h: number;
  ax: number;
  ay: number;
  frames?: FrameSet[];
}
import { sealed, toTeamHue } from './mw';
import { paintMW, MW_TOP, mwEmitters } from './mwBuildings';
import { BUILDINGS } from '../core/defs';
import { P } from './palette';
import { buildingGlow, castShadow } from './lighting';
import { UnitSprite } from './unitBatch';
import { rimeWounds } from './rimeWounds';
import { breathe } from './idle';
import { HAUL, haulFrames, haulFrames2x } from './haul';
import { withHalf } from './halfLevel';
import { double, down, genAnchor, genBuilding, genDensity, genPaint, genSite, genSiteDrawn, genUnit, genWork, halve } from './genArt';
export { setCanopyTexture, setUnitLight } from './unitBatch';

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

/**
 * `paint(r, i)`, where given, names frame (r, i)'s team paint: those texels are written at alpha 254, which the
 * unit shader passes on to the screen grade so it keeps their colour whatever their hue (render/Renderer.ts).
 */
function sheetFrom(frames: Pix[][], team: number, ax: number, ay: number, paint?: (r: number, i: number) => Uint8Array | null, half = true): Sheet {
  const rows = frames.length,
    cols = frames[0].length;
  const fw = frames[0][0].w,
    fh = frames[0][0].h;
  const c = document.createElement('canvas');
  c.width = fw * cols;
  c.height = fh * rows;
  // (kept on the CPU: a hurt building's soot is cut from it, sootTexture, and a GPU canvas read back slowly)
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const id = ctx.createImageData(c.width, c.height);
  frames.forEach((row, r) =>
    row.forEach((p, i) => {
      p.writeRGBA(id.data, c.width, i * fw, r * fh, team);
      const m = paint?.(r, i);
      if (m) for (let j = 0; j < m.length; j++) if (m[j]) id.data[((r * fh + ((j / fw) | 0)) * c.width + i * fw + (j % fw)) * 4 + 3] = 254;
    }),
  );
  ctx.putImageData(id, 0, 0);
  const tex = makeTexture(c);
  if (half) withHalf(tex, c, id.data);
  return { tex, canvas: c, fw, fh, cols, rows, ax, ay };
}

/** A gen sheet (genArt.ts): our geometry, read from the frames at 1× (`d` texels a pixel), wearing the fine texture. */
function genSheet(hi: Pix[][], team: number, ax: number, ay: number, d = 2): Sheet {
  // (the 1× read's texture is dropped for the fine one: no half level for it)
  const lo = sheetFrom(hi.map((r) => r.map((p) => down(p, d))), team, ax, ay, undefined, false);
  return { ...lo, tex: sheetFrom(hi, team, ax * d, ay * d, team < NEUTRAL ? (r, i) => genPaint(hi[r][i]) : undefined).tex };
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
    out[f.action] = { start: c, n: f.n };
    c += f.n;
  }
  return { map: out, total: c };
}

/** Side 0 and sides 2–7 wear side 0's art laid onto their own ramp (mw.ts toTeamHue); side 1 is drawn red. */
const extraSide = (team: number) => team !== 1 && team < NEUTRAL;

/** `variant` picks a look within one key (an uprooted ancient walks as the tree it was). */
export function unitFrames(f: Faction, k: UnitKey, team = 0, variant = ''): ReturnType<typeof unitFrames0> {
  if (!extraSide(team)) return unitFrames0(f, k, team, variant);
  const key = 'hue' + f + k + team + variant;
  let e = unitPix.get(key);
  if (!e) {
    const base = unitFrames0(f, k, 0, variant);
    e = { frames: base.frames.map((row) => row.map((p) => toTeamHue(p, team))), spec: base.spec };
    unitPix.set(key, e);
  }
  return e;
}

const STILL: UnitKey[] = ['siege', 'wagon', 'camp'];
/** Seconds a soldier takes from struck to lying (a titan has its own slower fall). */
export const DEATH_FALL = 0.8;
/** The Ultimates that walk: drawn two to three times a cavalryman, and they fall like it. */
export const TITANS: ReadonlySet<UnitKey> = new Set<UnitKey>(['tusker', 'colossus', 'hand']);

function unitFrames0(f: Faction, k: UnitKey, team = 0, variant = '') {
  const key = f + k + team + variant;
  let e = unitPix.get(key);
  if (!e) {
    // (a worker hauling home from the works carries its load: pixel/haul.ts; the Whisp hangs its under it)
    const raw = variant === HAUL ? haulFrames(f, mwUnitFrames(f, k, team, variant)!) : mwUnitFrames(f, k, team, variant);
    const mw = raw && sealed(raw);
    if (mw) {
      // (an engine or a cart doesn't breathe, and a flyer is always on the wing)
      const b = UNITS[k].domain === 'air' || STILL.includes(k) ? { frames: mw.frames, sets: mw.sets } : breathe(mw.frames, mw.sets);
      e = { frames: b.frames, spec: { w: mw.w, h: mw.h, ax: mw.ax, ay: mw.ay, frames: b.sets } };
      unitPix.set(key, e);
      return e;
    }
    throw new Error(`no art for ${f} ${k}`);
  }
  return e;
}

/**
 * Which of a unit's pixels are team paint: the placeholder, and whatever side 0's and side 1's art paint
 * differently (the art pack's team colour is drawn in, not keyed; sides 2–7 are side 0's art recoloured).
 */
function teamPaint(f: Faction, k: UnitKey, variant: string, frames: Pix[][]) {
  let a: Pix[][], b: Pix[][];
  try {
    a = unitFrames0(f, k, 0, variant).frames;
    b = unitFrames0(f, k, 1, variant).frames;
  } catch {
    return undefined;
  }
  return (r: number, i: number) => {
    const p = frames[r][i],
      p0 = a[r]?.[i],
      p1 = b[r]?.[i];
    const m = new Uint8Array(p.px.length);
    const diff = p0 && p1 && p0.px.length === p.px.length && p1.px.length === p.px.length;
    for (let j = 0; j < m.length; j++) {
      const v = p.px[j];
      if (v && (isTeam(v & 0xffffff) || (diff && p0.px[j] !== p1.px[j]))) m[j] = 1;
    }
    return m;
  };
}

const strides = new Map<string, number>();
/**
 * Bodies that skitter at up to three cycles a second, not two and a half: the Rimeling and the Brineling run fast on
 * legs drawn short (low is the swarm's mark, faction-homages), so they slide; a faster scuttle takes some of it out.
 */
const SCUTTLE = new Set(['rimemelee', 'rimesapper']);
/**
 * Bodies whose load hides their stride from the foot rows (the Gnash worker's pack, the Hogvester's sledge, the
 * Company's gun teams behind their guns): the ground a planted foot covers in one cycle, read off their frames. Paced by
 * the foot rows' width, they over-stepped; the gun teams, paced at the cadence cap, paddled (0.68-0.8).
 */
const GROUND: Record<string, number> = { hornworker: 12, hornhogvester: 10.5, coinribald: 12, coinsiege: 12 };

/**
 * The ground one walk cycle covers at 1× (px): the view steps a walker's frames by the distance it is drawn moving
 * over this, so its feet stay planted at any pace (stepped by time, every walker covered 10 px a cycle whatever its
 * legs drew: robes skated, the Council's long strides paddled, infantry took six steps a second). Measured from the
 * side-on walk: twice the swing of its feet (the bottom three rows' width), a fifth over so the step reads as
 * planted rather than shuffling. A body with no feet to plant (a robe, a slither, a hover) takes a stride by its
 * height. Either way held to one to two and a half cycles a second at full pace (ten frames a second), so nothing
 * crawls and a gallop doesn't strobe: a body whose drawn legs are short for its speed (the Gnash, the swarm's small
 * bugs) steps at the cap and slides a little rather than buzz.
 */
export function walkStride(f: Faction, k: UnitKey, variant = ''): number {
  const key = f + k + variant;
  let s = strides.get(key);
  if (s !== undefined) return s;
  const e = unitFrames(f, k, 0, variant);
  // (a look drawn from its spec walks on its own legs, read off its 2× frames halved)
  const own = genUnit(f, k, variant);
  const side = own?.ay !== undefined ? own.frames[2].map(halve) : e.frames[2];
  // (the people's own pace: a Rimeswarm skitterer runs half again the base key's)
  const L = layout(own?.ay !== undefined ? { ...e.spec, frames: own.sets } : e.spec).map.walk,
    full = unitDef(f, k).speed * TILE * UPU;
  s = 1;
  if (L && full > 0) {
    const ws: number[] = [];
    let top = 1e9,
      foot = 0;
    for (let i = 0; i < L.n; i++) {
      const q = side[L.start + i];
      let y1 = -1;
      for (let y = 0; y < q.h; y++)
        for (let x = 0; x < q.w; x++)
          if (q.px[y * q.w + x]) {
            if (y1 < 0) top = Math.min(top, y);
            y1 = y;
          }
      let x0 = 1e9,
        x1 = -1;
      for (let y = Math.max(0, y1 - 2); y <= y1; y++) for (let x = 0; x < q.w; x++) if (q.px[y * q.w + x]) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x));
      const w = x1 < 0 ? 0 : x1 - x0 + 1;
      ws.push(w);
      foot = Math.max(foot, y1);
    }
    // the narrowest stance the cycle comes back to, not a lone passing frame with a leg lifted out of the foot rows
    ws.sort((a, b) => a - b);
    const swing = 2 * (ws[ws.length - 1] - ws[Math.min(1, ws.length - 1)]);
    const g = GROUND[f + k] ? GROUND[f + k] * 1.2 : swing >= 6 ? swing * 1.2 : (foot - top + 1) * 0.75;
    s = Math.min(full, Math.max(full / (SCUTTLE.has(f + k) ? 3 : 2.5), g));
  }
  strides.set(key, s);
  return s;
}

export function unitSheet(f: Faction, k: UnitKey, team: number, variant = ''): Sheet & { spec: UnitSpriteSpec; ley: boolean; oil: boolean } {
  const key = `${f}${k}${team}${variant}`;
  let s = unitSheets.get(key);
  const e = unitFrames(f, k, team, variant);
  // (a look drawn from its spec, IDENTITY.md, brings its own anchor and frame layout; the rest wear ours)
  const own = variant === HAUL ? null : genUnit(f, k, variant);
  const spec = own?.ay !== undefined ? { ...e.spec, w: own.frames[0][0].w >> 1, h: own.frames[0][0].h >> 1, ax: own.ax! / 2, ay: own.ay / 2, frames: own.sets } : e.spec;
  if (!s) {
    // (the generated look at 2×; a hauling worker drawn hauling where its people's is (the Drain's ore), else the
    // worker heaping the load in its own sack: haul.ts)
    const g = variant === HAUL ? (genUnit(f, k, HAUL)?.frames ?? (genUnit(f, k, '') ? haulFrames2x(f, genUnit(f, k, '')!.frames) : null)) : own?.frames;
    s = g?.length ? genSheet(g, team, spec.ax, spec.ay) : sheetFrom(e.frames, team, e.spec.ax, e.spec.ay, team < NEUTRAL ? teamPaint(f, k, variant, e.frames) : undefined);
    unitSheets.set(key, s);
  }
  // (the Council's wrought, and its Golem and Colossus whoever holds them, are drawn with ley slots: unitBatch.ts)
  return { ...s, spec, ley: f === 'well' || k === 'golem' || k === 'colossus', oil: stuffOf({ kind: 'unit', faction: f, key: k }) === 'wrought' };
}

// ---------------------------------------------------------------------------
// buildings

const bPix = new Map<string, Pix[]>();
const bSheets = new Map<string, Sheet>();

/** Footprint size, height above the footprint and smoke/fire emitters. */
function artOf(f: Faction, k: BuildingKey) {
  const size = BUILDINGS[k].size;
  const S = size * 16;
  return {
    size,
    top: MW_TOP(f, k) + S,
    emitters: mwEmitters(f, k).map((e) => ({ p: [e.x - S / 2, S / 2 - e.y, 0] as [number, number, number], kind: e.kind })),
    anchorY: (h: number) => h - S / 2,
  };
}

export function buildingFrames(f: Faction, k: BuildingKey, team = 0, links = 0): Pix[] {
  const key = `${f}${k}${team}${links}`;
  let e = bPix.get(key);
  if (!e) {
    e = extraSide(team) ? buildingFrames0(f, k, links).map((p) => toTeamHue(p, team)) : BUILDING_STAGES(k, f).map((st) => paintMW(f, k, st, team, links).pix);
    bPix.set(key, e);
  }
  return e;
}

/** Side 0's building as drawn, before its paint is laid onto its ramp. */
function buildingFrames0(f: Faction, k: BuildingKey, links: number): Pix[] {
  const key = `raw${f}${k}${links}`;
  let e = bPix.get(key);
  if (!e) {
    e = BUILDING_STAGES(k, f).map((st) => paintMW(f, k, st, 0, links).pix);
    bPix.set(key, e);
  }
  return e;
}

/** A building's team paint, as teamPaint finds a unit's: the placeholder, and what side 0 and side 1 paint differently. */
function buildingPaint(f: Faction, k: BuildingKey, links: number, frames: Pix[]) {
  const a = buildingFrames(f, k, 0, links),
    b = buildingFrames(f, k, 1, links);
  return (_r: number, i: number) => {
    const p = frames[i],
      p0 = a[i],
      p1 = b[i];
    const m = new Uint8Array(p.px.length);
    const diff = p0 && p1 && p0.px.length === p.px.length && p1.px.length === p.px.length;
    for (let j = 0; j < m.length; j++) {
      const v = p.px[j];
      if (v && (isTeam(v & 0xffffff) || (diff && p0.px[j] !== p1.px[j]))) m[j] = 1;
    }
    return m;
  };
}

function buildingSheet(f: Faction, k: BuildingKey, team: number, links = 0) {
  const key = `${f}${k}${team}${links}`;
  let s = bSheets.get(key);
  if (!s) {
    const frames = buildingFrames(f, k, team, links);
    const ax = frames[0].w / 2,
      ay = artOf(f, k).anchorY(frames[0].h);
    // (a gen building draws its finished look at 2×; its site and frame are ours, doubled. Its work frames lay our
    // work's changes over it, but the Empire's stand still: its owner took them so)
    const g = genBuilding(f, k, links);
    const stages = BUILDING_STAGES(k, f),
      built = stages.indexOf('built');
    const work = (i: number) => (f === 'crown' ? g! : genWork(g!, frames[built], frames[i]));
    // (a world site's state, a held stone, a heap's cracks, a Bright Seam, is its own look where one is drawn, else
    // ours laid over its stage's look)
    const plain = g && links && genSite(k) ? buildingFrames(f, k, team, 0) : null;
    const at = (st: string, i: number) => {
      const w = genBuilding(f, k, links, st);
      return w && plain && !genSiteDrawn(k, links, st) ? genWork(w, plain[i], frames[i], k === 'rocks') : w;
    };
    const own = g ? genAnchor(f, k, links) : undefined;
    // (a mine works on a thinning or worked-out vein keeps its drawing rather than turn back into ours)
    const kept = (st: string) => k === 'mineworks' && (st === 'thin' || st === 'spent');
    // (one drawn at 4× wears our site and frame at 4× too: a sheet keeps one density)
    const d = g ? genDensity(f, k, links) : 2,
      fine = (p: Pix) => (d > 2 ? double(double(p)) : double(p));
    s = !g
      ? sheetFrom([frames], team, ax, ay, team < NEUTRAL ? buildingPaint(f, k, links, frames) : undefined)
      : own === undefined
        ? genSheet([stages.map((st, i) => (st.startsWith('work') ? work(i) : kept(st) ? g : (at(st, i) ?? fine(frames[i]))))], team, ax, ay, d)
        : ownSheet(
            stages.map((st, i) => {
              if (st === 'built' || st.startsWith('work') || kept(st)) return { p: g, ax: g.w / 2, ay: own };
              // (a site and a half-built stage drawn at the finished look's grain, where they can be)
              const at = d > 2 && (st === 'site' || st === 'frame') ? fineStage(f, k, st, g, d, own, frames[i].h - BUILDINGS[k].size * 16, links) : null;
              return at ? { p: at.p, ax: at.p.w / 2, ay: at.ay } : { p: fine(frames[i]), ax: (frames[i].w * d) / 2, ay: ay * d };
            }),
            team,
            d,
          );
    bSheets.set(key, s);
  }
  return s;
}

/**
 * A building drawn from its spec (IDENTITY.md) at its own size, with our site and frame doubled beside it: every stage
 * on one canvas, placed so their anchors (the footprint's middle) meet. Its work frames stand still: our work's changes
 * are laid out for our look, not this one.
 */
function ownSheet(stages: { p: Pix; ax: number; ay: number }[], team: number, d: number): Sheet {
  // (on a grid of `d` texels at 4×, so the frame and its anchor land whole on our 1× grid)
  const up = (v: number, m: number) => Math.ceil(v / m) * m,
    g = d > 2 ? d : 1;
  const L = up(Math.max(...stages.map((s) => s.ax)), g),
    R = Math.max(...stages.map((s) => s.p.w - s.ax)),
    T = up(Math.max(...stages.map((s) => s.ay)), g),
    B = Math.max(...stages.map((s) => s.p.h - s.ay));
  const w = up(L + R, Math.max(2, d)),
    h = up(T + B, Math.max(2, d));
  const frames = stages.map((s) => {
    const q = new Pix(w, h);
    for (let y = 0; y < s.p.h; y++) q.px.set(s.p.px.subarray(y * s.p.w, (y + 1) * s.p.w), (T - s.ay + y) * w + L - s.ax);
    return q;
  });
  return genSheet([frames], team, L / d, T / d, d);
}

// ---------------------------------------------------------------------------

const quad = new THREE.PlaneGeometry(1, 1);
// effect sprites (flames, smoke, blasts, projectiles) are alpha-tested but marked transparent so they
// share the transparent pass with shadows: renderOrder only orders within a pass, and an opaque
// flame would otherwise always be dimmed by a 50% building shadow drawn after it.
// a flyer's shadow: a soft darkening of the ground, no team ring (a ring with nothing over it read as the
// marker of a unit that had vanished; a black disc read as a pit)
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x14180e, transparent: true, opacity: 0.26, depthWrite: false, depthTest: false });
const shadowGeo = (() => {
  const g = new THREE.CircleGeometry(0.5, 16);
  g.rotateX(-Math.PI / 2);
  return g;
})();

const sootCache = new WeakMap<Sheet, Map<string, THREE.Texture>>();
/**
 * The whole building sheet with soot and scorch dithered over it (stage 1 light, 2 heavy), on the texture the building
 * wears: a generated building's is 2× or 4× (genSheet), and a hurt one cut from our 1× canvas fell to 1× art, its char
 * a mosaic of 6 px blocks at the opening zoom. The burns are sized by the frame, so they are drawn at the texture's
 * own density; the broken roof, beams and fallen stone (breakUp) and the Rimeswarm's wounds are drawn on our grid and
 * carried up over the art they change.
 */
function sootTexture(sheet: Sheet, stage: number, wounds?: typeof rimeWounds): THREE.Texture {
  const hi = sheet.tex.image as HTMLCanvasElement;
  const d = Math.max(1, Math.round(hi.width / sheet.canvas.width));
  const key = stage + (wounds ? ':w' : '');
  let cache = sootCache.get(sheet);
  if (!cache) sootCache.set(sheet, (cache = new Map()));
  let t = cache.get(key);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = hi.width;
    c.height = hi.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(hi, 0, 0);
    const id = ctx.getImageData(0, 0, c.width, c.height);
    // (the Rimeswarm's buildings are flesh: they crack and bleed rather than char, rimeWounds.ts)
    if (wounds) {
      onOurGrid(sheet, id.data, d, (lo) => wounds(lo, sheet.fw, sheet.fh, stage));
      ctx.putImageData(id, 0, 0);
      t = makeTexture(c);
      withHalf(t, c, id.data);
      cache.set(key, t);
      return t.clone();
    }
    const a = id.data;
    // scorch decals: a few irregular burns per frame that char the art (darken, keep its
    // detail) with a dithered fringe; heavy damage adds broken holes glowing with embers
    const hash = (n: number) => {
      const v = Math.sin(n * 91.7 + 13.3) * 43758.5453;
      return v - Math.floor(v);
    };
    // the burns' field on our grid (sized by the frame), read up to the texture smoothly: computing it per texel of a
    // 4× sheet took a quarter of a second the first time a hall burned
    const fw = sheet.fw,
      fh = sheet.fh,
      LW = sheet.canvas.width,
      LH = sheet.canvas.height;
    const n = stage === 1 ? 4 : 7;
    const char = new Float32Array(LW * LH);
    const hole = new Float32Array(LW * LH);
    for (let fy = 0; fy < LH; fy += fh)
      for (let fx = 0; fx < LW; fx += fw)
        for (let i = 0; i < n; i++) {
          const k = i * 7.1 + stage * 3.3;
          const cx = fx + fw * (0.22 + hash(k) * 0.56),
            cy = fy + fh * (0.3 + hash(k + 1) * 0.55);
          const r = fw * (stage === 1 ? 0.1 : 0.13) * (0.8 + hash(k + 2) * 0.5);
          for (let y = Math.max(fy, Math.floor(cy - r * 1.4)); y < Math.min(fy + fh, cy + r * 1.4); y++)
            for (let x = Math.max(fx, Math.floor(cx - r * 1.6)); x < Math.min(fx + fw, cx + r * 1.6); x++) {
              // lumpy outline: radius wobbles with angle (measured from the pixel's middle)
              const ang = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
              const rr = r * (1 + 0.28 * Math.sin(ang * 3 + k) + 0.15 * Math.sin(ang * 5 + k * 2));
              const dd = Math.hypot((x + 0.5 - cx) / 1.25, y + 0.5 - cy) / rr;
              const j = y * LW + x;
              if (dd < 1) char[j] = Math.max(char[j], 1 - dd);
              if (stage === 2 && i < 2 && dd < 0.32) hole[j] = 1;
            }
        }
    const at = (m: Float32Array, u: number, v: number) => {
      const x0 = Math.max(0, Math.min(LW - 1, Math.floor(u))),
        y0 = Math.max(0, Math.min(LH - 1, Math.floor(v))),
        x1 = Math.min(LW - 1, x0 + 1),
        y1 = Math.min(LH - 1, y0 + 1),
        tx = Math.max(0, Math.min(1, u - x0)),
        ty = Math.max(0, Math.min(1, v - y0));
      const top = m[y0 * LW + x0] + (m[y0 * LW + x1] - m[y0 * LW + x0]) * tx,
        bot = m[y1 * LW + x0] + (m[y1 * LW + x1] - m[y1 * LW + x0]) * tx;
      return top + (bot - top) * ty;
    };
    // (the grain in clumps of half our pixel: a texel-fine dither read as static on a 4× building)
    const g = Math.max(1, d >> 1);
    // by our pixels, each a d×d block of texels, so the unburnt bulk of the sheet costs one read a pixel
    const near = (lx: number, ly: number) => {
      for (let v = Math.max(0, ly - 1); v <= Math.min(LH - 1, ly + 1); v++)
        for (let u = Math.max(0, lx - 1); u <= Math.min(LW - 1, lx + 1); u++) if (char[v * LW + u]) return true;
      return false;
    };
    for (let ly = 0; ly < LH; ly++)
      for (let lx = 0; lx < LW; lx++) {
        if (!near(lx, ly)) continue;
        for (let y = ly * d; y < ly * d + d; y++)
          for (let x = lx * d; x < lx * d + d; x++) {
            const o = (y * c.width + x) * 4;
            if (!a[o + 3]) continue;
            const u = (x + 0.5) / d - 0.5,
              v = (y + 0.5) / d - 0.5;
            const f = at(char, u, v);
            if (f <= 0) continue;
            const grain = hash(Math.floor(x / g) * 13 + Math.floor(y / g) * 157);
            if (stage === 2 && at(hole, u, v) > 0.5) {
              // a burnt-through hole: black, with ember pixels
              const ember = grain < 0.18;
              a[o] = ember ? 232 : 26;
              a[o + 1] = ember ? 120 : 20;
              a[o + 2] = ember ? 40 : 18;
              continue;
            }
            // fringe dithers out so the burn has a ragged, painted edge
            if (f < 0.35 && grain > f / 0.35) continue;
            const k = f > 0.5 ? 0.38 : 0.6;
            a[o] = Math.round(a[o] * k * 0.95);
            a[o + 1] = Math.round(a[o + 1] * k * 0.88);
            a[o + 2] = Math.round(a[o + 2] * k * 0.85);
          }
      }
    if (stage === 2)
      onOurGrid(sheet, a, d, (lo) => {
        const ld = lo.getContext('2d')!.getImageData(0, 0, lo.width, lo.height);
        const lh = new Uint8Array(LW * LH);
        for (let j = 0; j < lh.length; j++) lh[j] = hole[j] > 0.5 ? 1 : 0;
        breakUp(ld.data, LW, LH, fw, fh, hash, lh);
        lo.getContext('2d')!.putImageData(ld, 0, 0);
      });
    ctx.putImageData(id, 0, 0);
    t = makeTexture(c);
    withHalf(t, c, id.data);
    cache.set(key, t);
  }
  const clone = t.clone();
  return clone;
}

/**
 * Draw on a copy of our 1× sheet and carry what changed up onto `a`, the texture's RGBA at `d` texels a pixel: a
 * pixel cut away clears its texels, a pixel painted over paints them.
 */
function onOurGrid(sheet: Sheet, a: Uint8ClampedArray, d: number, draw: (lo: HTMLCanvasElement) => void) {
  const W = sheet.canvas.width,
    H = sheet.canvas.height;
  const lo = document.createElement('canvas');
  lo.width = W;
  lo.height = H;
  const lc = lo.getContext('2d', { willReadFrequently: true })!;
  lc.drawImage(sheet.canvas, 0, 0);
  const before = lc.getImageData(0, 0, W, H).data;
  draw(lo);
  const after = lc.getImageData(0, 0, W, H).data;
  const HW = W * d;
  for (let j = 0; j < W * H; j++) {
    const o = j * 4;
    if (before[o] === after[o] && before[o + 1] === after[o + 1] && before[o + 2] === after[o + 2] && before[o + 3] === after[o + 3]) continue;
    const x0 = (j % W) * d,
      y0 = Math.floor(j / W) * d;
    for (let v = 0; v < d; v++)
      for (let u = 0; u < d; u++) {
        const q = ((y0 + v) * HW + x0 + u) * 4;
        if (!after[o + 3]) a[q + 3] = 0;
        else (a[q] = after[o]), (a[q + 1] = after[o + 1]), (a[q + 2] = after[o + 2]), (a[q + 3] = 255);
      }
  }
}

/**
 * Heavy damage breaks the building, not just its paint: a bite out of its roofline (the new edge
 * charred), a charred beam across each burnt hole, and fallen stone and timber at its foot (a
 * building at a fifth of its health had read as a clean one on fire).
 */
function breakUp(a: Uint8ClampedArray, W: number, H: number, fw: number, fh: number, hash: (n: number) => number, hole: Uint8Array) {
  const op = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 0;
  const put = (x: number, y: number, r: number, g: number, b: number) => {
    const o = (y * W + x) * 4;
    a[o] = r;
    a[o + 1] = g;
    a[o + 2] = b;
    a[o + 3] = 255;
  };
  for (let fy = 0; fy < H; fy += fh)
    for (let fx = 0; fx < W; fx += fw) {
      // the roofline: each column's top in this frame
      const topOf = (x: number) => {
        for (let y = fy; y < fy + fh; y++) if (op(x, y)) return y;
        return -1;
      };
      // a bite out of the roof, a quarter of the width, jagged, 6–11px deep
      const bw = Math.max(4, Math.round(fw * 0.24)),
        bx = fx + Math.round(fw * (0.25 + hash(fx * 0.37 + 5) * 0.4));
      for (let x = bx; x < bx + bw && x < fx + fw; x++) {
        const t0 = topOf(x);
        if (t0 < 0) continue;
        const u = (x - bx) / bw;
        const depth = Math.round((6 + hash(x * 1.7) * 5) * Math.sin(u * Math.PI));
        for (let y = t0; y < t0 + depth; y++) a[(y * W + x) * 4 + 3] = 0;
        // the broken edge charred, the odd ember
        const e = t0 + depth;
        if (op(x, e)) put(x, e, hash(x * 3.1) < 0.2 ? 210 : 34, hash(x * 3.1) < 0.2 ? 100 : 26, hash(x * 3.1) < 0.2 ? 36 : 22);
        if (op(x, e + 1) && hash(x * 2.3) < 0.5) put(x, e + 1, 52, 40, 30);
      }
      // a charred beam across each burnt hole, corner to corner
      for (let y = fy + 1; y < fy + fh - 1; y++)
        for (let x = fx + 1; x < fx + fw - 1; x++) {
          const j = y * W + x;
          if (!hole[j] || hole[j - W - 1] || !op(x, y)) continue;
          for (let k = 0; k < 7; k++) {
            const xx = x + k - 1,
              yy = y + Math.round(k * 0.6);
            if (op(xx, yy)) put(xx, yy, k & 1 ? 58 : 44, k & 1 ? 42 : 32, 26);
          }
        }
      // fallen stone and timber along the foot
      let foot = -1;
      for (let y = fy + fh - 1; y >= fy && foot < 0; y--) for (let x = fx; x < fx + fw; x++) if (op(x, y)) { foot = y; break; }
      if (foot < 0) continue;
      for (let i = 0; i < Math.round(fw / 5); i++) {
        const x = fx + 2 + Math.floor(hash(i * 5.3 + fx) * (fw - 6)),
          y = foot - Math.floor(hash(i * 2.9 + fx) * 3);
        const stone = hash(i * 7.7) < 0.6;
        put(x, y, stone ? 92 : 70, stone ? 88 : 52, stone ? 80 : 36);
        put(x + 1, y, stone ? 64 : 50, stone ? 60 : 38, stone ? 56 : 26);
        if (y > fy) put(x, y - 1, stone ? 118 : 88, stone ? 112 : 66, stone ? 100 : 44);
      }
    }
}

function spriteMesh(sheet: Sheet) {
  const tex = sheet.tex.clone();
  tex.repeat.set(1 / sheet.cols, 1 / sheet.rows);
  // Alpha-tested (hard pixel edges, depth still written), but in the transparent pass: three.js
  // draws every opaque object before any transparent one, so an opaque body was being drawn
  // *under* its own 50% cast shadow, muddying every building and unit. In the transparent pass
  // renderOrder applies, and bodies (>= 0) land on top of shadows (-3/-2).
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: true });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.scale.set(sheet.fw / PPU, sheet.fh / PPU, 1);
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * A building's team paint (texel alpha 254, sheetFrom) is tagged in the frame as a unit's is (pixel/unitBatch.ts:
 * frame alpha ≈12/255), so the screen grade keeps its colour: untagged, an emerald banner went to sward through the
 * foliage pull and every seat's went grey at night. Colour blends by the material's opacity as a constant (the
 * placement ghost is drawn at 0.7), so the fragment's alpha is free to carry the tag; the rest writes 0.875, which the
 * grade reads as a building (lifted out of the night a step, as the living are), not as land.
 */
/** The Supreme Council's plan over a work rising (setRise): its ink lines, its outline, and the weld's two rows. */
const PLAN = [0x2e7a5c, 0x52b088, 0x96e0bc, 0xd4f8e6].map((c) => `vec3(${(((c >> 16) & 255) / 255).toFixed(3)}, ${(((c >> 8) & 255) / 255).toFixed(3)}, ${((c & 255) / 255).toFixed(3)})`);

function tagPaint(mesh: THREE.Mesh, mat: THREE.MeshBasicMaterial, rise: { value: THREE.Vector4 }, texel: { value: THREE.Vector2 }) {
  mat.blending = THREE.CustomBlending;
  mat.blendSrc = THREE.ConstantAlphaFactor;
  mat.blendDst = THREE.OneMinusConstantAlphaFactor;
  mat.blendSrcAlpha = THREE.OneFactor;
  mat.blendDstAlpha = THREE.ZeroFactor;
  mat.blendAlpha = mat.opacity;
  mesh.onBeforeRender = () => {
    mat.blendAlpha = mat.opacity;
  };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRise = rise;
    sh.uniforms.uRiseTexel = texel;
    sh.uniforms.uFowTex = fowUniforms.uFowTex;
    // (its veil read at its foot, the middle of its south row: the quad's origin is the footprint's south edge)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vQuad;\nvarying float vFow;\n' + FOW_FOOT)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n  vQuad = uv;\n  vFow = fowFoot((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz - vec2(0.0, 1.0));');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uRise;\nuniform vec2 uRiseTexel;\nvarying vec2 vQuad;\nvarying float vFow;\n' + FOW_VEIL)
      // a Council work rising (setRise): finished up to the weld, a ley-white line where the beams lay it, and above
      // it the plan: the finished art's outline and ink lines, in ley (tagged as paint, so the night keeps its light)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
  // a building coming down (setSink): what has sunk below its foot row is under the ground
  if (floor(vQuad.y * uRise.y) < uRise.w || vFow < 0.25) discard;
  float plan = 0.0;
  if (uRise.x < 1.0) {
    float row = floor(vQuad.y * uRise.y), cut = floor(uRise.x * uRise.y);
    float a = step(0.5, sampledDiffuseColor.a);
    if (row > cut) {
      vec2 t = uRiseTexel;
      vec4 r = texture2D(map, vMapUv + vec2(t.x, 0.0)), l = texture2D(map, vMapUv - vec2(t.x, 0.0));
      vec4 u = texture2D(map, vMapUv + vec2(0.0, t.y)), d = texture2D(map, vMapUv - vec2(0.0, t.y));
      float inner = step(0.5, min(min(r.a, l.a), min(u.a, d.a)));
      float edge = a * (1.0 - inner);
      // where the art steps sharply darker (its ink and its courses), so the plan is the building drawn in light,
      // not a net over it
      const vec3 Y = vec3(0.299, 0.587, 0.114);
      float y0 = dot(sampledDiffuseColor.rgb, Y);
      float ink = a * inner * step(0.16, max(dot(r.rgb, Y), dot(u.rgb, Y)) - y0);
      if (edge + ink < 0.5) discard;
      diffuseColor = vec4(edge > 0.5 ? ${PLAN[1]} : ${PLAN[0]}, 1.0);
      plan = 1.0;
    } else if (row > cut - 2.0 && a > 0.5) {
      diffuseColor.rgb = row > cut - 1.0 ? ${PLAN[3]} : ${PLAN[2]};
      plan = 1.0;
    }
  }`,
      )
      // (veiled as the overlay veiled it: half the fog's colour, and its alpha as the overlay's blend left it)
      .replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\n  gl_FragColor.a = plan > 0.5 || (sampledDiffuseColor.a > 0.5 && sampledDiffuseColor.a < 0.999) ? 0.047 : 0.875;\n  if (vFow < 0.75) { gl_FragColor.rgb = fowVeil(gl_FragColor.rgb, vFow); gl_FragColor.a = 0.5 + 0.5 * gl_FragColor.a; }',
      );
  };
  Object.assign(mat, fogMasked);
  mat.customProgramCacheKey = () => 'tagPaint';
}

function setCell(mesh: THREE.Mesh, sheet: Sheet, col: number, row: number) {
  const t = (mesh.material as THREE.MeshBasicMaterial).map!;
  t.offset.set(col / sheet.cols, 1 - (row + 1) / sheet.rows);
}

/** Direction index 0..7 (0 = facing south/viewer, clockwise as seen from above). */
function dirOf(heading: number) {
  const d = Math.round(heading / (Math.PI / 4));
  return ((d % 8) + 8) % 8;
}

/** How far past a facing's edge the heading must go before the drawn facing turns (radians). */
const FACE_HOLD = 0.2;
/**
 * The drawn facing, held until the heading is well into the next one: a unit walking a line near a facing's edge, or
 * nudged by its neighbours as it slows into a crowd or squares up to a foe, flipped between the two every few frames.
 */
function holdDir(row: number, heading: number) {
  if (row < 0) return dirOf(heading);
  let d = heading - (row * Math.PI) / 4;
  d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
  return Math.abs(d) > Math.PI / 8 + FACE_HOLD ? dirOf(heading) : row;
}

export function unitModel(key: UnitKey, faction: Faction, team: number, variant = ''): Model & { sprite: UnitSprite } {
  const sheet = unitSheet(faction, key, team, variant);
  const spec = sheet.spec;
  const lay = layout(spec);
  const root = new THREE.Group();
  const domain = UNITS[key].domain;
  // drawn batched with every other unit (pixel/unitBatch.ts): the sprite is numbers, not a mesh
  const sprite = new UnitSprite(sheet, team, domain, root);
  let shadow: THREE.Mesh | null = null;
  let flashLeft = 0,
    flashAt = -1e9;
  if (domain === 'air') {
    shadow = new THREE.Mesh(shadowGeo, shadowMat);
    // (smaller and fainter: a full-size dark oval far below its flyer read as a pit)
    shadow.scale.set(0.8, 1, 0.4);
    shadow.renderOrder = 2;
    root.add(shadow);
  }
  let turned = false,
    face = -1;
  // the walk is stepped by the ground the sprite is drawn covering (walkStride), from where it was last drawn. Its
  // drift (the drawn velocity, smoothed: a jostle back and forth cancels out) under a share of its full pace (shoved
  // in a crowd, pushing into a wall) holds the step it was on a moment, then stands it at rest
  const stride = domain === 'air' ? 0 : walkStride(faction, key, variant),
    full = unitDef(faction, key).speed * TILE;
  let walkT = 0,
    lastX = NaN,
    lastZ = NaN,
    vx = 0,
    vz = 0,
    striding = false,
    held = 1;
  let deadT = 0;
  // parody, all view-side: a worker idle for a minute sits down (idle time counted here from the
  // frames it is drawn, never from the sim), and a selected unit at rest stands a pixel straighter
  let idleT = 0,
    straight = false;
  // (each breathes at its own moment: in step, a rank rose and fell as one)
  const breath = Math.random() * 4;
  // a swarm unit's form beyond its Anim (render/Looks.ts setForm): dug in (it sinks, then lies as a mound and strikes
  // from it), coming up (the sinking played back), or the Oversneer's eye over the Overlorn's hover
  let form = '',
    formT = 0;
  return {
    root,
    body: root,
    sprite,
    emitters: [],
    setSelected(on: boolean) {
      straight = on;
    },
    setForm(next: string) {
      if (next === form) return;
      formT = form === 'burrow' ? -0.5 : 0;
      form = next;
    },
    // presentation only: one frame of bone-white on a hit, at most every 150 ms so massed fire can't strobe
    flash() {
      const now = performance.now();
      if (now - flashAt < 150) return;
      flashAt = now;
      flashLeft = 1;
    },
    animate(dt: number, a: Anim) {
      sprite.flash = flashLeft > 0 ? 1 : 0;
      if (flashLeft > 0) flashLeft--;
      const heading = a.heading;
      // a unit that has never turned stands three-quarter on, not head-on (view only: the sim's heading
      // is untouched): head-on, a rider was a tall figure on a stool and every role showed its flattest side
      if (heading !== 0) turned = true;
      const row = (face = holdDir(face, turned ? heading : Math.PI / 4));
      const px = root.position.x,
        pz = root.position.z;
      let mx = px - lastX,
        mz = pz - lastZ;
      // (the first frame, or a jump: a unit put down elsewhere hasn't walked there)
      if (!(Math.abs(mx) + Math.abs(mz) < 3)) mx = mz = 0;
      lastX = px;
      lastZ = pz;
      if (dt > 0) {
        const k = Math.min(1, dt * 6);
        vx += (mx / dt - vx) * k;
        vz += (mz / dt - vz) * k;
      }
      const v2 = vx * vx + vz * vz,
        lim = (striding ? 0.15 : 0.3) * full;
      striding = a.moving && v2 > lim * lim;
      held = striding ? 0 : held + dt;
      let action = 'idle',
        f = 0;
      if (a.dead > 0 && lay.map.die) {
        action = 'die';
        // (killed facing S or N, half lie the other way, by where they fell: every corpse toward the camera lay along
        // the same line. The beasts lie 30° off the heading, elms/rig.ts)
        if (deadT === 0 && (row === 0 || row === 4)) sprite.mirror = hash2(Math.floor(px * 4), Math.floor(pz * 4), 29) < 0.5;
        // the fallen lose their team base (a ring under a corpse read as a living man), take the land's
        // full night grade again (they leave the unit mask), and sink toward the ground's value over a few
        // seconds so the dead drop out of a fight at a glance
        deadT += dt;
        // (a titan goes down slowly, a frame every half second, and lies a moment before it sinks: at a soldier's
        // pace the Colossus dropped like a man)
        // (a soldier is down in DEATH_FALL, on the view's own clock: in the sim's 0.4 s, standing to flat, a loss in a
        // crowd was missed)
        const slow = TITANS.has(key);
        sprite.dead = Math.max(0.001, Math.min(1, Math.max(0, deadT - (slow ? 2.2 : DEATH_FALL + 0.2)) / 2.5));
        const n = lay.map.die.n;
        f = Math.min(n - 1, slow ? Math.floor((deadT / 1.5) * n) : Math.floor((deadT * (n - 1)) / DEATH_FALL));
      } else if (a.attack >= 0 && lay.map.attack) {
        action = 'attack';
        f = Math.min(lay.map.attack.n - 1, Math.floor(a.attack * lay.map.attack.n));
      } else if (a.work >= 0 && lay.map.attack) {
        action = 'attack';
        f = Math.min(lay.map.attack.n - 1, Math.floor(a.work * lay.map.attack.n));
      } else if (domain === 'air' && lay.map.walk) {
        // (a flyer keeps its own beat: its wings, not its feet)
        walkT += dt * 6;
        action = 'walk';
        f = Math.floor(walkT) % lay.map.walk.n;
      } else if (held < 0.35 && lay.map.walk) {
        // (by its drift, held to twelve frames a second: hasted, or on the swarm's creep, a unit slides a little rather
        // than strobe)
        if (striding) walkT += dt * Math.min((Math.sqrt(v2) * UPU) / stride, 3);
        action = 'walk';
        f = Math.floor(walkT * lay.map.walk.n) % lay.map.walk.n;
      }
      idleT = action === 'idle' ? idleT + dt : 0;
      if (action === 'idle') f = Math.floor(breath + idleT * 2.2) % lay.map.idle.n;
      if (idleT > 60 && lay.map.sit) (action = 'sit'), (f = 0);
      if (!(a.dead > 0) && lay.map.burrow && (form === 'burrow' || formT < 0)) {
        formT += dt;
        f = form !== 'burrow' ? (formT < -0.25 ? 1 : 0) : formT < 0.45 ? 0 : formT < 0.9 ? 1 : action === 'attack' ? 3 : 2;
        action = 'burrow';
      } else if (form === 'seer' && lay.map.seer && (action === 'idle' || action === 'walk')) {
        action = 'seer';
        f %= lay.map.seer.n;
      }
      // a living flyer drawn higher than the sim's flying height, its shadow and ring left on the ground: at
      // the sim's height it sat on the melee under it and the two read as one pile (a view-only lift; the
      // hit box follows `dy`, and the fallen lie where they fell)
      sprite.dy = (straight && action === 'idle' ? 1 / UPU : 0) + (domain === 'air' && !(a.dead > 0) ? FLY_LIFT : 0);
      const L = lay.map[action] ?? lay.map.idle;
      sprite.col = L.start + f;
      sprite.row = row;
      if (shadow) shadow.position.y = -root.position.y + 0.01;
    },
  };
}

export interface SpriteBuildingModel extends Model {
  setStage(st: Stage): void;
  setTint(k: number): void;
  setRise(k: number): void;
  setSink(k: number, shake: number): void;
}

const spans = new WeakMap<Sheet, { top: number; foot: number; mid: number; w: number }>();
/** The built frame's opaque rows and columns (its art, not the cell's headroom), found once a sheet. */
function artSpan(sheet: Sheet, col: number) {
  let s = spans.get(sheet);
  if (s) return s;
  const d = sheet.canvas.getContext('2d')!.getImageData(col * sheet.fw, 0, sheet.fw, sheet.fh).data;
  let top = sheet.fh,
    foot = 0,
    x0 = sheet.fw,
    x1 = 0;
  for (let y = 0; y < sheet.fh; y++)
    for (let x = 0; x < sheet.fw; x++)
      if (d[(y * sheet.fw + x) * 4 + 3] > 127) {
        top = Math.min(top, y);
        foot = Math.max(foot, y);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  spans.set(sheet, (s = { top, foot, mid: (x0 + x1 + 1) / 2, w: x1 - x0 + 1 }));
  return s;
}

/** Map features drawn by their state (pixel/hero/neutral.ts `featureHero`). */
const FEATURE_LOOKS: BuildingKey[] = ['watchstone', 'rocks', 'goldmine', 'leystone', 'village', 'lair'];

export function buildingModel(key: BuildingKey, faction: Faction, team: number, links = 0): SpriteBuildingModel {
  const art = artOf(faction, key);
  const lk = key === 'wall' || key === 'farm' || faction === 'crown' || (key === 'mineworks' && faction === 'well') || FEATURE_LOOKS.includes(key) ? links : 0;
  const sheet = buildingSheet(faction, key, team, lk);
  // (a building drawn from its spec has its own chimneys and windows: ours, placed for our look, would float off it)
  const own = genBuilding(faction, key, lk) && genAnchor(faction, key, lk) !== undefined;
  const stages = BUILDING_STAGES(key, faction);
  const root = new THREE.Group();
  const body = spriteMesh(sheet);
  const S = art.size; // tiles
  const half = S; // world units from centre to south edge (TILE = 2)
  const y0 = half + (sheet.ay - sheet.fh / 2) / PPU;
  body.position.set(0, y0, half);
  root.add(body);
  const emitters = (own ? [] : art.emitters).map((e) => {
    const o = new THREE.Object3D();
    // pixel coords (x right, y up, z south, origin at footprint centre)
    o.position.set(e.p[0] / PPU, (e.p[1] - e.p[2]) / PPU + half, half + 0.01);
    root.add(o);
    return { obj: o, kind: e.kind };
  });
  // a soft cast shadow and a contact shadow (pixel/lighting.ts); windows and forges glow at night
  // (worked out on the full-detail art when there is one: on the 1× copy a generated building's shadow was blocky)
  const hi = sheet.tex.image as HTMLCanvasElement,
    sd = Math.max(1, Math.round(hi.width / sheet.canvas.width));
  const shadow = castShadow(hi, stages.indexOf('built'), sheet.fw * sd, sheet.fh * sd, body, sd);
  if (shadow) root.add(shadow);
  // the built art's own box in world units (render/Looks.ts fits the selection mark and the bar to it, not the cell)
  const span = artSpan(sheet, stages.indexOf('built'));
  root.userData.span = { x: (span.mid - sheet.fw / 2) / PPU, w: span.w / PPU, top: span.top / PPU };
  const glow = own ? null : buildingGlow(faction, key, links, body, sheet.fw, sheet.fh);
  if (glow) root.add(glow.mesh);
  // a standing fire lights the night round it: where it burns as the screen sees it (the ground behind a beacon's
  // height), and the yard below
  const fires = art.emitters.filter((e) => e.kind === 'fire');
  root.userData.lights = fires.length
    ? [...(glow?.lights ?? []), ...fires.flatMap((e) => [{ x: e.p[0] / PPU, z: -e.p[1] / PPU, k: 1 }, { x: e.p[0] / PPU, z: half + 0.8, k: 0.5 }])]
    : glow?.lights;
  // (render/Looks.ts puts it out on a Gnash defence gone silent)
  root.userData.glow = glow?.mesh;
  const mat = body.material as THREE.MeshBasicMaterial;
  const rise = { value: new THREE.Vector4(1, sheet.fh, sheet.fw, 0) };
  tagPaint(body, mat, rise, { value: new THREE.Vector2(1 / sheet.canvas.width, 1 / sheet.canvas.height) });
  const baseMap = mat.map!;
  // a working building's motion (mwBuildings.ts motionOf): its built frame and its work frames in turn, while it
  // works; each from its own moment, so a row of mills doesn't turn as one
  const work = motionOf(faction, key);
  const built = stages.indexOf('built'),
    work1 = stages.indexOf('work1');
  let workT = Math.random() * 10,
    shown = -1,
    stage: Stage = 'site';
  return {
    root,
    body,
    emitters,
    animate(dt: number, a: Anim) {
      // (a sprite faces the camera: the building's sim facing is not for its quad)
      root.rotation.set(0, 0, 0);
      if (!work || stage !== 'built') return;
      let i = built;
      if (work.always || a.work >= 0) {
        workT += dt;
        const k = Math.floor(workT * 6) % (work.n + 1);
        if (k) i = work1 + k - 1;
      }
      if (i !== shown) setCell(body, sheet, (shown = i), 0);
    },
    setStage(st: Stage) {
      stage = st;
      const i = (shown = Math.max(0, stages.indexOf(st)));
      setCell(body, sheet, i, 0);
      const up = st !== 'site' && st !== 'frame';
      // (a camp striking has put out its lamps; its roofs are down, so the shadow goes with them)
      const strike = isStrike(st);
      if (glow) glow.mesh.visible = up && st !== 'spent' && !strike;
      // (the shadow is the finished building's: a building site cast it over empty ground)
      if (shadow) shadow.visible = up && (!strike || st === 'strike1');
    },
    setRise(k: number) {
      const up = k >= 1;
      // (once whole, setStage owns the shadow and the lamps again)
      if (up && rise.value.x >= 1) return;
      if (shadow) shadow.visible = up;
      if (glow) glow.mesh.visible = up;
      if (up) {
        rise.value.x = 1;
        root.userData.weld = undefined;
        return;
      }
      const span = artSpan(sheet, built);
      // (rows from the cell's bottom: the art's foot, then a share of its height)
      const row = sheet.fh - 1 - span.foot + Math.floor(k * (span.foot - span.top + 1)) - 1;
      rise.value.x = (row + 0.5) / sheet.fh;
      // where the weld stands, for the beams that lay it (fx/Beams.ts): its height over the root, and its reach
      root.userData.weld = { y: body.position.y - sheet.fh / 2 / PPU + (row + 1) / PPU, x: (span.mid - sheet.fw / 2) / PPU, w: span.w / 2 / PPU, z: half + 0.02 };
    },
    setSink(k: number, shake: number) {
      // it slumps into its own footprint, shaking, the art under the foot row clipped as it goes; no lamps, no shadow
      const span = artSpan(sheet, built);
      const rows = Math.round(k * (span.foot - span.top + 1));
      body.position.set(Math.round(shake) / PPU, y0 - rows / PPU, half);
      rise.value.w = rows > 0 ? sheet.fh - 1 - span.foot + rows : 0;
      if (shadow) shadow.visible = false;
      if (glow) glow.mesh.visible = false;
    },
    setTint(k: number) {
      // damage shows as opaque soot dithered over the art, not a muddy tint
      const stage = k >= 1 ? 0 : k > 0.85 ? 1 : 2;
      mat.map = stage ? sootTexture(sheet, stage, faction === 'rime' ? rimeWounds : undefined) : baseMap;
      mat.map.offset.copy(baseMap.offset);
      mat.map.repeat.copy(baseMap.repeat);
      mat.needsUpdate = true;
    },
  };
}

/** A building's generated look for the HUD: the first Age it stands in (the Empire's), or null where it has none. */
export const genPortrait = (f: Faction, k: BuildingKey) => [0, 1, 2, 3].map((a) => genBuilding(f, k, a << 4)).find((p) => p) ?? null;

/**
 * Portrait for the HUD: the unit's south-facing idle frame (or building art), scaled up. A building with generated art
 * shows it (the Empire's in the first Age it stands in), at 2× where it fits `room` (w, h) and halved to our grid where it
 * doesn't, rather than shrunk smooth.
 */
export function portraitCanvas(kind: 'unit' | 'building', key: string, f: Faction, team: number, room = [Infinity, Infinity]): HTMLCanvasElement {
  const gen = kind === 'building' ? genPortrait(f, key as BuildingKey) : null;
  let p = gen;
  // (halved toward our grid until it fits, never shrunk smooth: a 4× building may take two steps)
  while (p && (p.w > room[0] || p.h > room[1]) && p.w > 32) p = halve(p);
  if (p) return p.toCanvas(team);
  const pix = kind === 'unit' ? unitFrames(f, key as UnitKey, team).frames[0][0] : buildingFrames(f, key as BuildingKey, team)[BUILDING_STAGES(key as BuildingKey, f).indexOf('built')];
  return pix.toCanvas(team);
}

export const INK = P.ink;

/** World units a living flyer's sprite is drawn over its sim height (view only). At 1.6 a flyer still sat inside
 * the melee under it, and two flyers over a packed fight were one pile in every night battle review. */
const FLY_LIFT = 1.5;

/** Show frame i of an objectSprite strip. */
export function objectFrame(m: THREE.Mesh, i: number) {
  const n = m.userData.frames as number;
  ((m.material as THREE.MeshBasicMaterial).map as THREE.Texture).offset.x = (Math.floor(i) % n) / n;
}

let puffTex: THREE.Texture | null = null;
const PUFF_N = 6,
  PUFF_S = 24,
  /** Texels to a billow's art pixel: drawn at the units' grain (at 2× its fringe and fraying tufts were 6 px blocks at
   *  the opening zoom, over every blast, fire and chimney: director r33). */
  PUFF_K = 2;
/**
 * Six frames of a rising smoke billow (24×24 at 2×, drawn at PUFF_K): a cauliflower of five lobes that grows
 * frame to frame, lit from the upper left (white crown, grey body, dark underside),
 * then frays from its rim inward in random 2×2 tufts as it thins.
 */
let fireGlowTex: THREE.Texture | null = null;
/**
 * Firelight on the ground: a 48×24 ellipse of warm light in three Bayer-dithered rings, drawn
 * with additive blending so the grass, dirt and walls under a fire actually brighten.
 */
export function fireGlowSprite(): THREE.Mesh {
  if (!fireGlowTex) {
    const W = 48,
      H = 24;
    const p = new Pix(W, H);
    const bay = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const d = Math.hypot((x + 0.5 - W / 2) / (W / 2), (y + 0.5 - H / 2) / (H / 2));
        if (d >= 1) continue;
        const b = (bay[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        const k = 1 - d;
        // inner core solid, mid ring dithered, rim sparse
        if (k > 0.55 || (k > 0.28 && b < 0.6) || b < k * 1.6) p.set(x, y, k > 0.6 ? 0x341006 : k > 0.32 ? 0x220a04 : 0x140602);
      }
    fireGlowTex = makeTexture(p.toCanvas());
  }
  const mat = new THREE.MeshBasicMaterial({ map: fireGlowTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const m = new THREE.Mesh(quad, mat);
  m.scale.set(48 / PPU, 24 / PPU, 1);
  m.renderOrder = 0;
  return m;
}

export function puffSprite(dark = false): THREE.Mesh {
  if (!puffTex) {
    const K = PUFF_K,
      S = PUFF_S * K,
      strip = new Pix(S * PUFF_N, S);
    const hash = (n: number) => {
      const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const thin = [0, 0, 0.2, 0.42, 0.68, 0.95];
    for (let f = 0; f < PUFF_N; f++) {
      const ox = f * S,
        cx = ox + 12 * K,
        cy = 13 * K;
      const r = (3 + f * 1.45) * K;
      const lobes: [number, number, number][] = [[0, 0, r * 0.62]];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + hash(i + 3) * 0.9;
        const d = r * (0.42 + hash(i + 11) * 0.18);
        // lobes sit a little higher than they hang: billows roll upward
        lobes.push([Math.cos(a) * d, Math.sin(a) * d * 0.8 - r * 0.1, r * (0.4 + hash(i + 7) * 0.22)]);
      }
      const layer = (dx: number, dy: number, k: number, c: number | ((x: number, y: number) => number | null)) => {
        for (const [lx, ly, lr] of lobes) strip.ellipse(cx + lx + dx * K, cy + ly + dy * K, lr * k + 0.3, lr * k * 0.9 + 0.3, c);
      };
      // no dark outline (that read as rubble): a dithered warm-grey fringe softens the edge,
      // a mid-grey underside gives volume, and the lit side climbs to near-white
      layer(0, 0, 1, (x, y) => ((x + y) & 1 ? 0xa29d94 : null)); // soft fringe
      layer(0.4, 0.5, 0.88, 0x8e8a82); // shaded underside
      layer(-0.5, -0.6, 0.8, 0xb0aba2); // body
      layer(-1.1, -1.3, 0.56, 0xccc8c0); // lit side
      layer(-1.5, -1.8, 0.28, 0xe6e3dc); // crown highlights
      const t = thin[f];
      if (t > 0)
        for (let y = 0; y < S; y++)
          for (let x = ox; x < ox + S; x++) {
            const d = Math.hypot(x - cx, (y - cy) * 1.1) / (r + K);
            // random 2×2 tufts, eroding only from the rim inward: no ordered pattern
            const b = hash(((y >> 1) * 31 + ((x - ox) >> 1)) * 7 + f * 101);
            if (b < t * d * d * 2.2) strip.clear(x, y);
          }
    }
    puffTex = makeTexture(strip.toCanvas());
  }
  const tex = puffTex.clone();
  tex.repeat.set(1 / PUFF_N, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.05, transparent: true, depthTest: false, depthWrite: false, color: dark ? 0x74706c : 0xc4c4c4 });
  const m = new THREE.Mesh(quad, mat);
  // (a shot's smoke and blast at the units' scale, UPU)
  m.scale.set(PUFF_S / UPU, PUFF_S / UPU, 1);
  m.renderOrder = 11;
  m.userData.frames = PUFF_N;
  return m;
}

let boomTex: THREE.Texture | null = null;
/** Five 32×32 frames of a blast (flash → fireball → smoke ring → drifting smoke). */
export function explosionSprite(): THREE.Mesh {
  if (!boomTex) boomTex = makeTexture(explosionStrip().toCanvas());
  const tex = boomTex.clone();
  tex.repeat.set(1 / 5, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: true, depthTest: false, depthWrite: false });
  const m = new THREE.Mesh(quad, mat);
  m.scale.set(32 / UPU, 32 / UPU, 1);
  m.renderOrder = 25;
  m.userData.frames = 5;
  return m;
}

let flameTex: THREE.Texture | null = null;
/** Four frames of a licking flame (16×24): red rim, orange body, yellow-white core; the tip sways. */
export function flameSprite(big = false): THREE.Mesh {
  if (!flameTex) {
    const W = 16,
      H = 24;
    const strip = new Pix(W * 4, H);
    const sway = [0, -2, 1, 2];
    const tall = [20, 18, 21, 19];
    const layers: [number, number][] = [
      [1, 0x7a2424],
      [0.8, 0xc04a2a],
      [0.6, 0xe08a3a],
      [0.4, 0xe8c560],
      [0.2, 0xf4e4a0],
      [0.1, 0xfffbe8], // white-hot core
    ];
    // each frame is a main tongue plus two smaller side tongues of changing height and lean,
    // drawn layer by layer across all three so they merge into one fire, not a single stamp
    const side: [number, number, number, number][][] = [
      [[4, 0.55, -1, 0.55], [12, 0.45, 1, 0.5]],
      [[4, 0.42, -2, 0.5], [11, 0.62, 2, 0.55]],
      [[5, 0.6, 0, 0.55], [12, 0.4, 1, 0.45]],
      [[4, 0.5, -1, 0.5], [12, 0.58, 2, 0.55]],
    ];
    for (let f = 0; f < 4; f++) {
      const ox = f * W;
      const base = H - 1;
      const tongues: [number, number, number, number][] = [[8, 1, sway[f], 1], ...side[f]];
      layers.forEach(([k, col], li) => {
        for (const [tx, hf, sw, wf] of tongues) {
          if (wf < 1 && li >= 4) continue; // side tongues have no white-hot core
          const w = (6.5 * k + 0.5) * wf,
            h = tall[f] * hf * (0.35 + 0.65 * k);
          const cx = ox + tx;
          // teardrop: round belly at the bottom, tip leaning with the sway
          strip.poly(
            [
              [cx - w, base - h * 0.28],
              [cx - w * 0.6, base - h * 0.62],
              [cx + sw * k, base - h],
              [cx + w * 0.6, base - h * 0.6],
              [cx + w, base - h * 0.28],
            ],
            col,
          );
          strip.ellipse(cx, base - h * 0.25, w, h * 0.26, col);
        }
      });
      // loose sparks and embers above the tips
      strip.set(ox + 8 + sway[f] * 2, H - tall[f] - 3, 0xe8c560);
      strip.set(ox + 6 - sway[f], H - tall[f] - 1, 0xe08a3a);
      strip.set(ox + 3 + (f % 2), H - Math.round(tall[f] * 0.6) - 2, 0xe08a3a);
      strip.set(ox + 12 - (f % 2), H - Math.round(tall[f] * 0.7) - 3, 0xe8c560);
    }
    flameTex = makeTexture(strip.toCanvas());
  }
  const tex = flameTex.clone();
  tex.repeat.set(1 / 4, 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, transparent: true, depthTest: false, depthWrite: false });
  const m = new THREE.Mesh(quad, mat);
  const k = big ? 1.3 : 1;
  m.scale.set((16 / PPU) * k, (24 / PPU) * k, 1);
  m.renderOrder = 12;
  m.userData.frames = 4;
  return m;
}
