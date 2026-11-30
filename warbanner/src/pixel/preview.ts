import { paintUnitFrame, unitSpec, fallbackSpec, FRAMES } from './unitArt';
import { paintBuilding, BUILDING_STAGES } from './buildingArt';
import type { BuildingKey, Faction, UnitKey } from '../core/defs';
import { P } from './palette';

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
  for (const f of factions) {
    const team = f === 'crown' ? 0 : 1;
    for (const k of units) {
      const spec = unitSpec(f, k) ?? fallbackSpec(k);
      const r = row(`${f} ${k}${unitSpec(f, k) ? '' : ' (stand-in)'}`);
      if (q.has('anim')) {
        for (const fr of spec.frames ?? FRAMES) for (let i = 0; i < fr.n; i++) r.appendChild(paintUnitFrame(spec, 1, fr.action, fr.n === 1 ? 0 : i / fr.n).toCanvas(team, scale));
      } else for (let dir = 0; dir < 8; dir++) r.appendChild(paintUnitFrame(spec, dir, 'idle', 0).toCanvas(team, scale));
    }
    if (blds.length) {
      const r = row(`${f} buildings`);
      for (const k of blds) {
        if (f === 'horn' && (k === 'goldmine' || k === 'oilpatch')) continue;
        for (const st of q.has('stages') ? BUILDING_STAGES(k) : (['built'] as const)) {
          const c = paintBuilding(f, k, st, k === 'wall' ? 10 : 0).toCanvas(team, scale);
          c.title = k;
          r.appendChild(c);
        }
      }
    }
  }
}
