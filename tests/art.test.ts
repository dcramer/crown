import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILD_MENU, UNITS, type BuildingKey, type Faction, type UnitKey } from '../src/core/defs';
import { buildingFrames, unitFrames } from '../src/pixel/sprites';
import { BUILDING_STAGES } from '../src/pixel/mwBuildings';
import { BAR, HERO, PASSED_BY_EYE, ROLE, ROSTER, buildingDistance, compared, drawnRoster, motion, roleDistance, screenRead, strips } from '../src/pixel/artcheck';
import { loadMW } from '../src/pixel/mw';

await loadMW();

// The bar tools/audit/rolecheck.mjs reports against, held here (docs/ART-AUDIT.md §20, rounds 7 and 8): every
// people's units read apart from every side and in every look, and move, and its buildings read apart. A miss
// names the pair or the unit; the tool's sheets show it.
const peoples = Object.keys(ROSTER) as Faction[];
for (const f of peoples) {
  test(`${f}: its units read apart and their actions move`, () => {
    const d = drawnRoster(f, (f, k, v) => unitFrames(f as Faction, k as UnitKey, 0, v));
    const ks = Object.keys(d);
    const miss: string[] = [];
    for (let i = 0; i < ks.length; i++)
      for (let j = i + 1; j < ks.length; j++) {
        if (!compared(f, ks[i], ks[j])) continue;
        const r = roleDistance(d[ks[i]], d[ks[j]]);
        if ((r.sil < BAR.sil || r.read < BAR.read) && !PASSED_BY_EYE.has(`${f} ${ks[i]} ~ ${ks[j]}`)) miss.push(`${ks[i]} ~ ${ks[j]} sil ${r.sil.toFixed(2)} read ${r.read.toFixed(2)}`);
      }
    for (const k of ks) {
      const u = d[k],
        st = strips(u);
      const worst = (action: string, key: 'poses' | 'reach' | 'first') => Math.min(...u.frames.map((_, r) => motion(u, r, action)?.[key] ?? Infinity));
      if (st.idle && UNITS[k.split(':')[0] as UnitKey].domain !== 'air' && worst('idle', 'reach') < BAR.idle) miss.push(`${k} idle still`);
      if (st.attack && worst('attack', 'poses') < Math.min(BAR.poses, st.attack.n)) miss.push(`${k} attack poses`);
      if (st.attack && worst('attack', 'reach') < BAR.reach) miss.push(`${k} attack reach`);
      if (st.die && worst('die', 'first') < BAR.first) miss.push(`${k} death starts at rest`);
      if (st.die && worst('die', 'poses') < Math.min(2, st.die.n)) miss.push(`${k} death poses`);
    }
    assert.deepEqual(miss, []);
  });

  test(`${f}: its buildings read apart`, () => {
    const m = BUILD_MENU[f];
    const own = [...new Set([...m.basic, ...m.advanced, ...(m.basic.includes('hall') ? (['keep', 'castle'] as BuildingKey[]) : [])])].filter((k) => k !== 'wall' && k !== 'wonder');
    const built: Partial<Record<BuildingKey, ReturnType<typeof buildingFrames>[number]>> = {};
    for (const k of own) built[k] = buildingFrames(f, k, 0)[BUILDING_STAGES(k, f).indexOf('built')];
    const bs = Object.keys(built) as BuildingKey[];
    const miss: string[] = [];
    for (let i = 0; i < bs.length; i++)
      for (let j = i + 1; j < bs.length; j++) {
        const d = buildingDistance(built[bs[i]]!, built[bs[j]]!);
        if ((d.sil < BAR.bsil || d.read < BAR.bread || d.shape < BAR.bshape) && !PASSED_BY_EYE.has(`${f} building ${bs[i]} ~ ${bs[j]}`))
          miss.push(`${bs[i]} ~ ${bs[j]} sil ${d.sil.toFixed(2)} read ${d.read.toFixed(2)} shape ${d.shape.toFixed(2)}`);
      }
    assert.deepEqual(miss, []);
  });
}

// The crowd measure (tools/audit/recog-crops.mjs, rolecheck --crowd): every roster kind has a role, and the screen
// read is 0 for a unit against itself, mirrored or not, and 1 for a figure against bare ground of another colour.
test('recognition: roles named, and the screen read', () => {
  for (const f of peoples) {
    for (const k of ROSTER[f]) assert.ok(ROLE[k], `${f} ${k} has no role`);
    assert.ok(ROSTER[f].includes(HERO[f]), `${f}'s hero is on its roster`);
  }
  const w = 9,
    h = 4;
  const seen = (fig: number[], col: number[]) => {
    const rgb = new Uint8Array(w * h * 3).fill(60),
      mask = new Uint8Array(w * h);
    for (const i of fig) (mask[i] = 1), rgb.set(col, i * 3);
    return { rgb, mask, w, ax: 4 };
  };
  const man = seen([4, 13, 22, 21, 31], [220, 200, 160]);
  assert.equal(screenRead(man, man), 0);
  assert.equal(screenRead(man, seen([4, 13, 22, 23, 31], [220, 200, 160])), 0, 'mirrored');
  assert.equal(screenRead(man, seen([], [0, 0, 0])), 1);
});
