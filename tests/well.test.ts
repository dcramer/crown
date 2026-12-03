import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { BUILD_MENU, buildingDef } from '../src/core/defs';

test('a Mass Exactor yields by itself: no crew to staff it', () => {
  const s = scenario({ sides: ['well', 'crown'] });
  const d = buildingDef('well', 'mineworks');
  assert.equal(d.crew, 0);
  assert.ok((d.yields?.gold ?? 0) >= 20, 'an Exactor yields what a full crew would');
  s.dispose();
});

test('Ingeneers assist a site: two raise it faster than one', () => {
  const time = (helpers: number) => {
    const s = scenario({ sides: ['well', 'crown'] });
    const p = s.player(0);
    p.gold = 20000;
    p.oil = 5000;
    const h = s.home(0);
    const c = s.site(0, 'conduit', h.x + 10, h.z + 10);
    const tenders = s.units(0, 'worker').filter((u) => !u.hidden).slice(0, helpers);
    assert.equal(tenders.length, helpers, 'not enough Ingeneers');
    s.order(0, tenders, { type: 'build', key: 'conduit', tx: c.tx, tz: c.tz });
    const t = s.until(() => s.buildings(0, 'conduit').some((b) => b.built), 120, 'the conduit');
    s.dispose();
    return t;
  };
  const one = time(1),
    three = time(3);
  assert.ok(three < one * 0.8, `three Ingeneers took ${three}s, one ${one}s`);
});

test('the Galvanic Colossus and the Ward Generator are the Council’s now, not the Lionguard’s', () => {
  assert.ok(BUILD_MENU.well.advanced.includes('colossus'));
  assert.ok(BUILD_MENU.well.advanced.includes('wardstone'));
  assert.ok(![...BUILD_MENU.crown.basic, ...BUILD_MENU.crown.advanced].includes('colossus'));
  assert.ok(![...BUILD_MENU.crown.basic, ...BUILD_MENU.crown.advanced].includes('wardstone'));
  assert.deepEqual(buildingDef('well', 'colossus').requires, ['castle']);
});

test('the Wellhouse trains no Drawers', () => {
  for (const k of ['hall', 'keep', 'castle'] as const) assert.ok(!buildingDef('well', k).trains?.includes('drawer'), k);
});
