import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BUILDINGS, FACTIONS, UNITS, unitDef, type BuildingKey, type Faction, type UnitKey } from '../src/core/defs';
import { STATURE, stuffOf } from '../src/core/stature';
import { unitFrames } from '../src/pixel/sprites';
import { MW_TOP } from '../src/pixel/mwBuildings';
import { PPU, UPU } from '../src/render/Renderer';
import { loadMW } from '../src/pixel/mw';

await loadMW();

/** A look drawn from its spec (IDENTITY.md) stands on its own anchor: its people's gen meta `ay`, at 2× (the squad's first man). */
function ownAnchor(f: string, k: UnitKey): number | undefined {
  for (const p of [f, 'neutral']) {
    const file = join(process.cwd(), `public/gen/${p}/meta.json`);
    if (!existsSync(file)) continue;
    const units = JSON.parse(readFileSync(file, 'utf8')).units as Record<string, { key?: string; variant: string; ay?: number }>;
    const u = Object.entries(units).find(([id, u]) => (u.key ?? id) === k && (u.variant === '' || u.variant === 'm0') && u.ay !== undefined)?.[1];
    if (u) return u.ay! / 2;
  }
  return undefined;
}

/** A building drawn from its spec stands as tall as it is drawn: its gen sheet's height at its density (`d`, 2 when left
 *  out; 4 for buildings redrawn to match the units texel for texel), in the first Age it stands in (most of the
 *  Empire's from the Feudal Age on). */
function ownHeight(f: string, k: BuildingKey): number | undefined {
  const file = join(process.cwd(), `public/gen/${f}/meta.json`);
  if (!existsSync(file)) return undefined;
  const all = JSON.parse(readFileSync(file, 'utf8')).buildings as Record<string, { h: number; ay?: number; d?: number }>;
  const b = [0, 1, 2, 3].map((n) => all[`${k}-${n}`]).find((b) => b);
  return b?.ay !== undefined ? b.h / (b.d ?? 2) : undefined;
}

/** What the art says, measured the way the drawn models stand: a unit's anchor and a building's top, in world units. */
function measure() {
  const out = {} as Record<Faction, { units: Partial<Record<UnitKey, number>>; buildings: Partial<Record<BuildingKey, number>> }>;
  for (const f of Object.keys(FACTIONS) as Faction[]) {
    const units: Partial<Record<UnitKey, number>> = {};
    for (const k of Object.keys(UNITS) as UnitKey[]) {
      try {
        units[k] = (ownAnchor(f, k) ?? unitFrames(f, k, 0).spec.ay) / UPU;
      } catch {
        // no art for this key in this people: it never takes the field as theirs
      }
    }
    const buildings: Partial<Record<BuildingKey, number>> = {};
    for (const k of Object.keys(BUILDINGS) as BuildingKey[]) buildings[k] = (ownHeight(f, k) ?? MW_TOP(f, k) + BUILDINGS[k].size * 16) / PPU;
    out[f] = { units, buildings };
  }
  return out;
}

const rows = (o: Record<string, number | undefined>) =>
  Object.entries(o)
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ');

test('the stature table is the art measured (STATURE=write npm test -- stature rewrites it)', () => {
  const m = measure();
  if (process.env.STATURE === 'write') {
    const file = join(process.cwd(), 'src/core/stature.ts');
    const src = readFileSync(file, 'utf8');
    const body = (Object.keys(m) as Faction[]).map((f) => `  ${f}: {\n    units: { ${rows(m[f].units)} },\n    buildings: { ${rows(m[f].buildings)} },\n  },`).join('\n');
    writeFileSync(file, src.replace(/(\/\/ measured:[^\n]*\n)[\s\S]*?(\n\};\n)/, `$1export const STATURE: Stature = {\n${body}$2`));
    return;
  }
  assert.deepEqual(STATURE, m);
});

test('a Council wrought leaks oil, not blood; the Ingeneer bleeds', () => {
  const unit = (faction: 'well' | 'crown', key: UnitKey) => stuffOf({ kind: 'unit', faction, key, def: unitDef(faction, key) });
  for (const k of ['melee', 'ranged', 'cavalry', 'councillor'] as UnitKey[]) assert.equal(unit('well', k), 'wrought', k);
  assert.equal(unit('well', 'worker'), 'flesh');
  assert.notEqual(unit('crown', 'melee'), 'wrought');
});
