import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { validCommand, moveCmd, orderCmd, type Command } from '../src/core/Commands';
import { mulberry32 } from '../src/core/util';

test('validCommand takes every well-formed command', () => {
  const ok: Command[] = [
    { k: 'order', u: [1, 2], o: { type: 'move', x: 10, z: 12 } },
    { k: 'order', u: [1], o: { type: 'patrol', ax: 1, az: 2, bx: 3, bz: 4, leg: 0 }, q: 1 },
    { k: 'order', u: [1], o: { type: 'attack', target: 7 } },
    { k: 'order', u: [1], o: { type: 'build', key: 'farm', tx: 10, tz: 10 } },
    { k: 'order', u: [1], o: { type: 'cast', spell: 'heal', target: 3 } },
    { k: 'order', u: [1], o: { type: 'cast', spell: 'fireball', x: 3, z: 4 } },
    { k: 'order', u: [1], o: { type: 'idle' } },
    { k: 'move', u: [1], x: 1, z: 2, m: 'attackMove' },
    { k: 'stop', u: [] },
    { k: 'rally', b: 4, x: 1, z: 1 },
    { k: 'queue', b: 4, kind: 'unit', key: 'melee', alt: [5, 6] },
    { k: 'queue', b: 4, kind: 'research', key: 'melee1' },
    { k: 'queue', b: 4, kind: 'upgrade', key: 'keep' },
    { k: 'autocast', u: [1], s: 'heal', on: 1 },
    { k: 'unqueue', b: 4, i: 0 },
    { k: 'cancelBuild', b: 4 },
    { k: 'release', b: 4 },
    { k: 'release', b: 4, n: 1 },
    { k: 'refine', b: 4, on: 0 },
    { k: 'unpack', u: [1], tx: 3, tz: 4 },
    { k: 'surrender' },
    { k: 'buy', p: 9, w: 'stride' },
    { k: 'ping', x: 1, z: 1 },
  ];
  for (const c of ok) assert.ok(validCommand(c), JSON.stringify(c));
  assert.ok(validCommand(JSON.parse(JSON.stringify(ok[0]))), 'survives the wire');
});

test('validCommand refuses what would throw or mislead the sim', () => {
  const bad: unknown[] = [
    null,
    42,
    { k: 'nope' },
    { k: 'stop' }, // no units
    { k: 'slap' },
    { k: 'order', o: { type: 'idle' } },
    { k: 'move', u: [1], x: 1, z: 2, m: 'attack' }, // not a move kind: issueMove would build an attack with no target
    { k: 'move', u: [1], x: NaN, z: 2, m: 'move' },
    { k: 'move', u: [1], x: Infinity, z: 2, m: 'move' },
    { k: 'order', u: [1], o: { type: 'move' } }, // no destination
    { k: 'order', u: [1], o: { type: 'patrol', ax: 1, az: 2 } },
    { k: 'order', u: [1], o: { type: 'attack' } },
    { k: 'order', u: [1], o: { type: 'build', key: 'farm' } },
    { k: 'order', u: [1], o: { type: 'build', key: 'nothing', tx: 1, tz: 1 } },
    { k: 'order', u: [1], o: { type: 'cast', spell: 'heal' } }, // neither someone nor somewhere
    { k: 'order', u: [1], o: { type: 'cast', spell: 'nope', x: 1, z: 1 } },
    { k: 'order', u: [1], o: { type: 'fly' } },
    { k: 'order', u: [1.5], o: { type: 'idle' } },
    { k: 'order', u: 'all', o: { type: 'idle' } },
    { k: 'queue', b: 4, kind: 'unit', key: 'keep' },
    { k: 'queue', b: 4, kind: 'spell', key: 'heal' },
    { k: 'queue', b: 4, kind: 'unit', key: 'toString' }, // not an own key
    { k: 'rally', b: 4 },
    { k: 'refine', b: 4, on: true },
    { k: 'release', b: 4, n: 0 },
    { k: 'release', b: 4, n: 1.5 },
    { k: 'buy', p: 9, w: 'stride', x: 1 },
    { k: 'stop', u: new Array(1001).fill(1) },
    { k: 'order', u: [1], o: { type: 'gather', res: 'gold' } }, // retired: workers staff works
    { k: 'order', u: [1], o: { type: 'return' } },
  ];
  for (const c of bad) assert.equal(validCommand(c), false, JSON.stringify(c));
});

test('release with a count calls that many of a works crew out, idle beside it; without one, all of them', () => {
  // (a people that crews its works: the Empire carries instead)
  const s = scenario({ sides: ['wild', 'horn'] });
  const works = s.buildings(0, 'mineworks')[0];
  for (const w of s.units(0, 'worker')) if (w.order.type === 'idle') s.order(0, [w], { type: 'staff', target: works });
  s.until(() => works.inside === 4, 30, 'the crew going in');
  const outside = () => s.units(0, 'worker').filter((u) => !u.hidden);
  assert.equal(outside().length, 0, 'every worker is inside');
  s.issue(0, { k: 'release', b: works.id, n: 1 });
  assert.equal(works.inside, 3);
  assert.equal(outside().length, 1);
  assert.equal(outside()[0].order.type, 'idle');
  // a foe can't call our crew out
  s.issue(1, { k: 'release', b: works.id, n: 1 });
  assert.equal(works.inside, 3);
  s.issue(0, { k: 'release', b: works.id });
  assert.equal(works.inside, 0);
  assert.equal(outside().length, 4);
  s.dispose();
});

test('a side can only move its own: commands naming a foe’s units do nothing', () => {
  const s = scenario();
  const foe = s.units(1, 'worker')[0];
  const at = foe.pos.clone();
  s.issue(0, moveCmd([foe], at.x + 20, at.z, 'move'));
  s.issue(0, orderCmd([foe], { type: 'move', x: at.x + 20, z: at.z }));
  s.step(2);
  assert.equal(foe.order.type === 'move', false);
  s.dispose();
});

test('anything validCommand passes applies without throwing (fuzzed)', () => {
  const s = scenario({ seed: 3 });
  const r = mulberry32(99);
  const ids = s.game.entities.map((e) => e.id);
  const pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const val = () => pick<unknown>([pick(ids), pick(ids), 0, -1, 99999, r() * 500, 'x', undefined, null, NaN]);
  const kinds = ['order', 'move', 'stop', 'explode', 'rally', 'queue', 'autocast', 'unqueue', 'cancelBuild', 'release', 'refine', 'pack', 'skill', 'callin', 'unpack', 'callHand', 'slap', 'surrender', 'buy', 'pester', 'ping', 'retreat', 'contract', 'barrage', 'hold'];
  const orders = ['idle', 'move', 'attackMove', 'patrol', 'standGround', 'attack', 'attackGround', 'gather', 'return', 'build', 'repair', 'cast', 'staff', 'mend', 'follow'];
  let applied = 0;
  for (let i = 0; i < 4000; i++) {
    const c: Record<string, unknown> = { k: pick(kinds), u: [pick(ids), pick(ids)], b: pick(ids), x: r() * 500, z: r() * 500, tx: Math.floor(r() * 256), tz: Math.floor(r() * 256) };
    if (r() < 0.5) c.m = pick(['move', 'attackMove', 'patrol']);
    c.kind = pick(['unit', 'research', 'upgrade']);
    c.key = pick(['melee', 'worker', 'keep', 'melee1', 'farm', 'castle']);
    c.s = pick(['heal', 'fireball', 'tactics', 3]);
    c.on = pick([0, 1]);
    c.c = pick(['siege', 'riders', 'lairbreaker', 'x']);
    c.i = pick([0, 1, 7]);
    c.p = pick(ids);
    c.w = pick(['stride', 'farsight']);
    c.o = { type: pick(orders), x: val(), z: val(), target: val(), key: pick(['farm', 'barracks', 'castle']), tx: Math.floor(r() * 256), tz: Math.floor(r() * 256), spell: pick(['heal', 'fireball']), transport: val(), ax: r(), az: r(), bx: r(), bz: r(), leg: 0, res: 'gold' };
    if (c.k === 'surrender') continue; // ends the test's game
    if (!validCommand(c)) continue;
    s.issue(r() < 0.5 ? 0 : 1, c as Command);
    applied++;
    if (i % 50 === 0) s.step(0.5);
  }
  s.step(2);
  assert.ok(applied > 500, `only ${applied} commands were well-formed`);
  s.dispose();
});

test('a cast is taken only by a unit that has the spell, and only once its side has learned it', () => {
  const s = scenario({ sides: ['crown', 'horn'] });
  const h = s.home(0);
  const monk = s.spawn('caster', 0, h.x + 6, h.z + 8);
  const soldier = s.spawn('melee', 0, h.x + 8, h.z + 8);
  const foe = s.spawn('melee', 1, h.x + 12, h.z + 8);
  monk.mana = soldier.mana = 200;
  // forged: a soldier has no spells, a Monk has no fireball, and Shepherding waits on its research
  s.order(0, [soldier], { type: 'cast', spell: 'convert', target: foe });
  s.order(0, [monk], { type: 'cast', spell: 'fireball', x: foe.pos.x, z: foe.pos.z });
  s.order(0, [monk], { type: 'cast', spell: 'polymorph', target: foe });
  assert.notEqual(soldier.order.type, 'cast');
  assert.notEqual(monk.order.type, 'cast');
  s.step(3);
  assert.ok(monk.mana >= 200 && !foe.removed, 'nothing was cast');
  // learned, the same order is taken
  s.player(0).researched.add('spell3');
  s.order(0, [monk], { type: 'cast', spell: 'polymorph', target: foe });
  assert.equal(monk.order.type, 'cast');
  s.dispose();
});
