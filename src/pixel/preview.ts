import { BUILDING_STAGES, paintMW } from './mwBuildings';
import { unitFrames } from './sprites';
import type { BuildingKey, Faction, UnitKey } from '../core/defs';
import { P } from './palette';
import { crownTownHall } from './hero';
import { figure, MARAUDER, SAPPER, DRUDGE, SPEARHURLER, HEXER, BLASTKIN, TUSK_RIDER } from './dollUnits';
import { empireDoll } from './empireUnits';
import { teamed } from './mw';
import { boulderStamps, bushStamps, stumpStamps } from './props';
import { treeStamps, woodStamps } from './trees';
import { GROUND, gradeStamp } from './terrainPalette';
import { Pix as PixC } from './Pix';
import type { Pix } from './Pix';
import { styleFrames } from './frames/sheet';
import { empireSheet } from './empireSheet';

const ALL_UNITS: UnitKey[] = ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'sapper', 'air', 'scout', 'critter', 'wagon', 'pedlar', 'troll', 'warg', 'boar'];
const ALL_BUILDINGS: BuildingKey[] = ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'tower', 'guardtower', 'cannontower', 'wall', 'workshop', 'chapel', 'goldmine', 'mineworks', 'leywell', 'leystone', 'village', 'crate', 'relic', 'lair', 'thicket', 'pumphouse', 'watchfire', 'mendinghouse', 'derrick', 'infirmary', 'watchstone', 'rocks', 'shrine', 'spring', 'pool', 'wallow', 'wreck', 'door', 'post', 'muster', 'altar'];

/**
 * Debug sheet of painted sprites on grass.
 *   ?gallery=pixel&f=crown|horn|both&u=all|melee,worker&b=all|farm,hall&stages&anim&scale=3
 * `anim` shows every frame (walk/attack/die) for one facing; otherwise all 8 idle facings.
 */
export function pixelPreview(container: HTMLElement) {
  document.body.style.background = '#' + P.grass[3].toString(16).padStart(6, '0');
  container.style.cssText = 'padding:10px;display:flex;flex-direction:column;gap:10px;image-rendering:pixelated;color:#fff;font:12px monospace';
  const q = new URLSearchParams(location.search);
  const scale = Number(q.get('scale') ?? 3);
  const fq = q.get('f') ?? 'both';
  const factions: Faction[] = fq === 'both' ? ['crown', 'horn'] : (fq.split(',') as Faction[]);
  const list = <T extends string>(v: string | null, all: T[]): T[] => (!v ? [] : v === 'all' ? all : (v.split(',') as T[]));
  // bare ?gallery=pixel shows everything (with neither list asked for, it drew a blank green page)
  const bare = !q.has('u') && !q.has('b');
  const units = list(bare ? 'all' : q.get('u'), ALL_UNITS);
  const blds = list(bare ? 'all' : q.get('b'), ALL_BUILDINGS);
  // &v= a look within a key (an uprooted ancient's building)
  const variant = q.get('v') ?? '';
  const row = (label: string) => {
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;align-items:flex-end';
    const l = document.createElement('div');
    l.textContent = label;
    l.style.cssText = 'width:90px;align-self:center';
    r.appendChild(l);
    container.appendChild(r);
    return r;
  };
  if (q.has('doll')) {
    for (const [name, spec, team] of [['militia', empireDoll('melee', 0)!, 0], ['villein', empireDoll('worker', 0)!, 0], ['longbow', empireDoll('longbow', 0)!, 0], ['monk', empireDoll('caster', 0)!, 0], ['sapper', SAPPER, 0], ['marauder', MARAUDER, 1], ['drudge', DRUDGE, 1], ['spear', SPEARHURLER, 1], ['hexer', HEXER, 1], ['blastkin', BLASTKIN, 1], ['tusk', TUSK_RIDER, 1]] as const) {
      const r = row(name);
      for (const v of ['down', 'side', 'up'] as const) for (let i = 0; i < 2; i++) r.appendChild(teamed(figure(spec, v, 'walk', i), team).toCanvas(0, scale));
      for (const v of ['down', 'side'] as const) for (let i = 0; i < 3; i++) r.appendChild(teamed(figure(spec, v, 'attack', i), team).toCanvas(0, scale));
    }
    const r = row('pack (16px)');
    for (const n of ['cyan-sword', 'orc']) r.appendChild(unitFrames(n === 'orc' ? 'horn' : 'crown', 'melee', n === 'orc' ? 1 : 0).frames[0][0].toCanvas(0, scale));
    return;
  }
  if (q.has('frames')) {
    // the six peoples' style frames (docs/factions/ART-BIBLE.md)
    styleFrames(row);
    return;
  }
  if (q.has('ages')) {
    // the Empire of Ages in every Age's look (empireSheet.ts)
    empireSheet(row, q);
    return;
  }
  if (q.has('proportions')) {
    proportions(container, row);
    return;
  }
  if (q.has('sheet')) {
    // contact sheet: every facing (rows) × every frame of every action (columns), per unit
    const DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
    for (const f of factions) {
      const team = f === 'crown' ? 0 : 1;
      for (const k of units.length ? units : ALL_UNITS) {
        const e = unitFrames(f, k, team, variant);
        const sets = e.spec.frames ?? [];
        const head = row(`${f} ${k}`);
        head.style.fontWeight = 'bold';
        const lbl = document.createElement('div');
        lbl.textContent = sets.map((s) => `${s.action}×${s.n}`).join('  ');
        head.appendChild(lbl);
        for (let dir = 0; dir < 8; dir += q.has('all8') ? 1 : 2) {
          const r = row(DIRS[dir]);
          let col = 0;
          for (const s of sets) {
            const g = document.createElement('div');
            g.style.cssText = 'display:flex;gap:1px;padding:2px;background:rgba(0,0,0,.12);margin-right:6px';
            for (let i = 0; i < s.n; i++) g.appendChild(e.frames[dir][col + i].toCanvas(team, scale));
            col += s.n;
            r.appendChild(g);
          }
        }
      }
    }
    return;
  }
  if (q.has('hero')) {
    const r = row('hero vs compound');
    r.appendChild(crownTownHall().toCanvas(0, scale));
    r.appendChild(paintMW('crown', 'hall', 'built', 1).pix.toCanvas(0, scale));
    return;
  }
  for (const f of factions) {
    const team = f === 'crown' ? 0 : 1;
    for (const k of units) {
      const e = unitFrames(f, k, team, variant);
      const r = row(`${f} ${k}`);
      if (q.has('anim')) for (const p of e.frames[q.has('dir') ? Number(q.get('dir')) : 2]) r.appendChild(p.toCanvas(team, scale));
      else for (let dir = 0; dir < 8; dir += q.has('all8') ? 1 : 2) r.appendChild(e.frames[dir][0].toCanvas(team, scale));
    }
    if (blds.length) {
      const r = row(`${f} buildings`);
      for (const k of blds) {
        if (f === 'horn' && k === 'goldmine') continue;
        // the Thornwild never raise the stone tower upgrades: no borrowed art in their row
        if (f === 'wild' && (k === 'guardtower' || k === 'cannontower')) continue;
        for (const st of q.has('stages') ? BUILDING_STAGES(k, f) : (['built'] as const)) {
          const c = paintMW(f, k, st, team, k === 'wall' ? 10 : 0).pix.toCanvas(team, scale);
          c.title = k;
          r.appendChild(c);
        }
      }
    }
  }
}

/**
 * Proportions check (?gallery=pixel&proportions): units, trees, props and buildings standing on one
 * ground line over grass with a 16px tile grid, drawn at 1×, 2× and 3×, so their sizes can be
 * compared the way they meet in game.
 */
function proportions(container: HTMLElement, row: (label: string) => HTMLDivElement) {
  type Item = { c: HTMLCanvasElement; ay: number; ax?: number };
  const unit = (f: Faction, k: UnitKey, dir = 2, v = ''): Item => {
    const team = f === 'crown' ? 0 : 1;
    const e = unitFrames(f, k, team, v);
    return { c: e.frames[dir][0].toCanvas(team), ay: e.spec.ay };
  };
  const bld = (f: Faction, k: BuildingKey): Item => {
    const p = paintMW(f, k, 'built', f === 'crown' ? 0 : 1).pix;
    return { c: p.toCanvas(f === 'crown' ? 0 : 1), ay: p.h - 1 };
  };
  const stamp = (p: Pix, ay: number, ax?: number): Item => ({ c: p.toCanvas(), ay, ax });
  // a 5×3-tile wood: one crown per tile, stamped north→south so they overlap into a canopy
  const wood = (): Item => {
    const cs = woodStamps().broad;
    const ts = treeStamps();
    const p = new PixC(5 * 16 + 12, 3 * 16 + 24);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 5; c++) {
        // the south row shows trunks; inside the wood only crowns
        const st = r === 2 ? ts[(c * 7) % 3] : cs[(r * 5 + c * 3) % cs.length];
        p.blit(st.pix, 6 + c * 16 + 8 - st.ax, 24 + r * 16 + 8 - st.ay);
      }
    return { c: p.toCanvas(), ay: p.h - 9 };
  };
  const items: (Item | number)[] = [
    unit('crown', 'melee', 0),
    unit('crown', 'ranged', 0),
    unit('crown', 'worker', 0),
    unit('crown', 'cavalry'),
    unit('crown', 'siege'),
    unit('rime', 'melee', 0),
    unit('rime', 'worker', 0),
    unit('rime', 'sapper', 0),
    unit('rime', 'ranged', 0),
    unit('rime', 'caster', 0),
    unit('rime', 'cavalry'),
    unit('rime', 'siege'),
    unit('rime', 'wearer'),
    unit('rime', 'hild', 0),
    unit('rime', 'hand', 0),
    unit('rime', 'air'),
    unit('rime', 'scout'),
    // the Night Elms
    unit('wild', 'worker', 0),
    unit('wild', 'ranged', 0),
    unit('wild', 'melee', 0),
    unit('wild', 'bear'),
    unit('wild', 'cavalry'),
    unit('wild', 'warden', 0),
    unit('wild', 'priestess'),
    unit('wild', 'siege'),
    unit('wild', 'ancient'),
    // the Supreme Council: the wrought, Ashlar's suit and the Colossus (councilUnits.ts)
    ...(['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'golem', 'councillor', 'colossus'] as UnitKey[]).map((k) => unit('well', k, 0)),
    // the Brotherhood of the Gnash (gnash/units.ts)
    ...(['worker', 'melee', 'ranged', 'sapper', 'caster', 'oldtusk', 'cavalry', 'siege', 'tusker', 'air', 'scout'] as UnitKey[]).map((k) => unit('horn', k, ['cavalry', 'siege', 'tusker', 'air', 'scout'].includes(k) ? 2 : 0)),
    // the Company of Zeroes: a squad of Triflemen man by man, Pikeneers, the Arbalest Team, the crewed guns
    4,
    ...[0, 1, 2, 3, 4].map((i) => unit('coin', 'melee', i % 2 ? 1 : 0, 'm' + i)),
    ...[0, 1, 2].map((i) => unit('coin', 'worker', 0, 'm' + i)),
    ...[0, 1, 2].map((i) => unit('coin', 'ranged', 0, 'm' + i)),
    unit('coin', 'ribald', 1, 'gun'),
    unit('coin', 'siege', 1, 'gun1'),
    unit('coin', 'cavalry', 1, 'm0'),
    unit('coin', 'captain'),
    unit('coin', 'melee', 1, 'm2p'),
    6,
    ...treeStamps().map((t) => stamp(t.pix, t.ay, t.ax)),
    wood(),
    4,
    // props as they would be painted, through the terrain grade
    ...bushStamps().slice(0, 2).map((p) => stamp(gradeStamp(p), 15)),
    ...boulderStamps().slice(0, 1).map((p) => stamp(gradeStamp(p), 15)),
    ...stumpStamps().slice(0, 1).map((p) => stamp(gradeStamp(p), 15)),
    6,
    bld('crown', 'farm'),
    bld('crown', 'hall'),
    bld('horn', 'farm'),
    bld('horn', 'barracks'),
    bld('horn', 'hall'),
    bld('horn', 'cannontower'),
    bld('crown', 'barracks'),
    bld('rime', 'barracks'),
    bld('rime', 'hall'),
    bld('rime', 'tower'),
    bld('wild', 'farm'),
    bld('wild', 'barracks'),
    bld('wild', 'hall'),
    bld('wild', 'tower'),
    bld('coin', 'hall'),
    bld('coin', 'farm'),
    bld('well', 'hall'),
    bld('well', 'wardstone'),
  ];
  const ground = 120;
  let W = 8;
  for (const it of items) W += typeof it === 'number' ? it : it.c.width + 2;
  const H = ground + 12;
  const scene = document.createElement('canvas');
  scene.width = W;
  scene.height = H;
  const ctx = scene.getContext('2d')!;
  // muted meadow from the terrain palette, lightly dithered
  const m = GROUND.meadow.map((c) => '#' + c.toString(16).padStart(6, '0'));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      ctx.fillStyle = m[h - Math.floor(h) < 0.12 ? 1 : h - Math.floor(h) > 0.94 ? 3 : 2];
      ctx.fillRect(x, y, 1, 1);
    }
  // tile grid
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 1, H);
  for (let y = ground + 1 - 16 * 7; y < H; y += 16) ctx.fillRect(0, y, W, 1);
  let x = 8;
  for (const it of items) {
    if (typeof it === 'number') {
      x += it;
      continue;
    }
    ctx.drawImage(it.c, x, ground - it.ay);
    x += it.c.width + 2;
  }
  for (const s of [1, 2, 3]) {
    const r = row(`${s}×`);
    const c = document.createElement('canvas');
    c.width = W * s;
    c.height = H * s;
    const cx = c.getContext('2d')!;
    cx.imageSmoothingEnabled = false;
    cx.drawImage(scene, 0, 0, W * s, H * s);
    r.appendChild(c);
  }
  void container;
}
