/**
 * The maps' twists (docs/MAPS.md), each switched off by its feature id (`MapInfo.features`, the balance tools'
 * A/B): off, the twist is gone and the land is as it was; on, it still turns.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, Ground } from '../src/world/GameMap';
import { MAPS, type MapId } from '../src/world/maps';
import { DAY } from '../src/core/Weather';
import { RUN } from '../src/core/Wargs';
import { Unit } from '../src/entities/Unit';

const TWISTS: { map: MapId; id: string; sides: number; gone: (m: GameMap) => boolean }[] = [
  { map: 'winter', id: 'mere', sides: 2, gone: (m) => !m.shifts.some((s) => s.kind === 'mere') },
  { map: 'march', id: 'tide', sides: 2, gone: (m) => !m.shifts.some((s) => s.kind === 'tide') },
  { map: 'crown', id: 'wargs', sides: 2, gone: (m) => m.run.length === 0 },
  { map: 'moot', id: 'fire', sides: 4, gone: (m) => !m.wildfire },
  { map: 'longice', id: 'thin', sides: 4, gone: (m) => !m.shifts.some((s) => s.kind === 'thin') },
  { map: 'mire', id: 'wisps', sides: 6, gone: (m) => m.wisps === 0 },
];

test('every twist has a feature id, and switching it off takes the twist away and leaves the land', () => {
  for (const t of TWISTS) {
    assert.ok(MAPS.find((m) => m.id === t.map)!.features?.some((f) => f.id === t.id), `${t.map} lists ${t.id}`);
    const on = new GameMap(7, t.sides, 100, t.map);
    const off = new GameMap(7, t.sides, 100, t.map, [t.id]);
    assert.ok(!t.gone(on), `${t.map}: the ${t.id} is there when on`);
    assert.ok(t.gone(off), `${t.map}: the ${t.id} is gone when off`);
    assert.deepEqual([...off.ground], [...on.ground], `${t.map}: the land is the same either way`);
    assert.deepEqual([...off.trees], [...on.trees], `${t.map}: the woods are the same either way`);
  }
});

test('the mere freezes at nightfall when on, and stays open water when off', () => {
  for (const [off, frozen] of [[[], true], [['mere'], false]] as const) {
    const s = scenario({ map: 'winter', featuresOff: [...off] });
    const tile = new GameMap(7, 2, 0, 'winter').shifts.find((x) => x.kind === 'mere')!.tiles[0];
    s.game.time = DAY.day + DAY.dusk + 1;
    s.step(3);
    assert.equal(s.game.map.ground[tile] === Ground.Ice, frozen);
    s.dispose();
  }
});

test('the warg packs come out on time when on, and never when off', () => {
  for (const [off, packs] of [[[], true], [['wargs'], false]] as const) {
    const s = scenario({ map: 'crown', featuresOff: [...off] });
    s.game.time = RUN.first - 1;
    s.step(3);
    const wargs = s.game.entities.filter((e) => e instanceof Unit && e.key === 'warg' && !e.dead).length;
    assert.equal(wargs > 0, packs);
    s.dispose();
  }
});

test('the fire and the bog lights stay out of a game that switches them off', () => {
  const fire = scenario({ map: 'moot', sides: ['crown', 'horn', 'wild', 'rime'], alliances: [0, 0, 1, 1], featuresOff: ['fire'] });
  fire.step(2);
  assert.equal(fire.game.sites.fire, null);
  fire.dispose();
  const mire = scenario({ map: 'mire', sides: ['crown', 'horn', 'wild', 'rime', 'well', 'coin'], alliances: [0, 0, 0, 1, 1, 1], featuresOff: ['wisps'] });
  mire.step(2);
  assert.equal(mire.game.sites.wisps, null);
  mire.dispose();
});
