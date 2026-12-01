import { BUILDING_STAGES, paintMW } from './mwBuildings';
import { unitFrames } from './sprites';
import type { BuildingKey, Faction, UnitKey } from '../core/defs';
import { P } from './palette';
import { crownTownHall } from './hero';
import { figure, FOOTMAN, MARAUDER, SERF, LONGBOWMAN, MAGUS, SAPPER, DRUDGE, SPEARHURLER, HEXER, BLASTKIN, TUSK_RIDER } from './dollUnits';
import { teamed } from './mw';

const ALL_UNITS: UnitKey[] = ['worker', 'melee', 'ranged', 'cavalry', 'siege', 'caster', 'sapper', 'air', 'scout', 'tanker', 'destroyer', 'transport', 'battleship', 'submarine', 'critter'];
const ALL_BUILDINGS: BuildingKey[] = ['hall', 'keep', 'castle', 'farm', 'barracks', 'mill', 'smith', 'stables', 'arcane', 'aviary', 'shipyard', 'oilrig', 'tower', 'guardtower', 'cannontower', 'wall', 'workshop', 'chapel', 'refinery', 'foundry', 'goldmine', 'oilpatch'];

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
  const factions: Faction[] = fq === 'both' ? ['crown', 'horn'] : [fq as Faction];
  const list = <T extends string>(v: string | null, all: T[]): T[] => (!v ? [] : v === 'all' ? all : (v.split(',') as T[]));
  const units = list(q.get('u'), ALL_UNITS);
  const blds = list(q.get('b'), ALL_BUILDINGS);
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
    for (const [name, spec, team] of [['footman', FOOTMAN, 0], ['serf', SERF, 0], ['longbow', LONGBOWMAN, 0], ['magus', MAGUS, 0], ['sapper', SAPPER, 0], ['marauder', MARAUDER, 1], ['drudge', DRUDGE, 1], ['spear', SPEARHURLER, 1], ['hexer', HEXER, 1], ['blastkin', BLASTKIN, 1], ['tusk', TUSK_RIDER, 1]] as const) {
      const r = row(name);
      for (const v of ['down', 'side', 'up'] as const) for (let i = 0; i < 2; i++) r.appendChild(teamed(figure(spec, v, 'walk', i), team).toCanvas(0, scale));
      for (const v of ['down', 'side'] as const) for (let i = 0; i < 3; i++) r.appendChild(teamed(figure(spec, v, 'attack', i), team).toCanvas(0, scale));
    }
    const r = row('pack (16px)');
    for (const n of ['cyan-sword', 'orc']) r.appendChild(unitFrames(n === 'orc' ? 'horn' : 'crown', 'melee', n === 'orc' ? 1 : 0).frames[0][0].toCanvas(0, scale));
    return;
  }
  if (q.has('sheet')) {
    // contact sheet: every facing (rows) × every frame of every action (columns), per unit
    const DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
    for (const f of factions) {
      const team = f === 'crown' ? 0 : 1;
      for (const k of units.length ? units : ALL_UNITS) {
        const e = unitFrames(f, k, team);
        const sets = e.spec.frames ?? [];
        const head = row(`${f} ${k}`);
        head.style.fontWeight = 'bold';
        const lbl = document.createElement('div');
        lbl.textContent = sets.map((s) => `${s.action}${s.carry ? '/' + s.carry : ''}×${s.n}`).join('  ');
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
      const e = unitFrames(f, k, team);
      const r = row(`${f} ${k}`);
      if (q.has('anim')) for (const p of e.frames[q.has('dir') ? Number(q.get('dir')) : 2]) r.appendChild(p.toCanvas(team, scale));
      else for (let dir = 0; dir < 8; dir += q.has('all8') ? 1 : 2) r.appendChild(e.frames[dir][0].toCanvas(team, scale));
    }
    if (blds.length) {
      const r = row(`${f} buildings`);
      for (const k of blds) {
        if (f === 'horn' && (k === 'goldmine' || k === 'oilpatch')) continue;
        for (const st of q.has('stages') ? BUILDING_STAGES(k) : (['built'] as const)) {
          const c = paintMW(f, k, st, team, k === 'wall' ? 10 : 0).pix.toCanvas(team, scale);
          c.title = k;
          r.appendChild(c);
        }
      }
    }
  }
}
