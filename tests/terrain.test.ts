import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, tc, toTile, N, type Scenario } from './scenario';
import { Building } from '../src/entities/Building';
import { NEUTRAL } from '../src/core/defs';
import { dhypot } from '../src/core/dmath';

/** Every tile's land component agrees with its ground: what `landReachable` answers follows the land as it is. */
function linked(s: Scenario) {
  const m = s.game.map;
  for (let i = 0; i < N * N; i++) {
    const land = m.isLandTile(i % N, Math.floor(i / N));
    if (land !== m.landComp[i] >= 0) return `tile ${i % N},${Math.floor(i / N)} is ${land ? '' : 'not '}land but its component is ${m.landComp[i]}`;
  }
  return null;
}

/** The Vale's first bridge: its marker, its crossing, and a land tile on each bank straight across it. */
function bridge(s: Scenario) {
  const g = s.game;
  const c = g.map.crossings.find((c) => c.kind === 'bridge')!;
  const b = g.entities.find((e): e is Building => e instanceof Building && e.key === 'bridge' && e.tx === Math.floor(c.x) && e.tz === Math.floor(c.z))!;
  assert.ok(c && b, 'the Vale has a bridge');
  const bank = (sign: number) => s.land(tc(Math.round(c.x + c.ux * (c.len + 3) * sign)), tc(Math.round(c.z + c.uz * (c.len + 3) * sign)));
  return { c, b, a: bank(-1), z: bank(1) };
}

test('a bridge burns: the deck is water, nobody walks it, and the land comes apart there', () => {
  const s = scenario();
  const g = s.game;
  const { c, b, a, z } = bridge(s);
  b.damage(b.hp + 10, null);
  assert.equal(b.broken, true);
  assert.ok(c.tiles!.length > 0);
  assert.equal(linked(s), null);
  for (const i of c.tiles!) assert.equal(g.map.landComp[i], -1, 'a burnt deck still counts as land');
  // ordered straight across, a soldier goes round by another crossing and never sets foot on the old deck
  const u = s.spawn('melee', 0, a.x, a.z);
  const deck = new Set(c.tiles);
  s.order(0, [u], { type: 'move', x: z.x, z: z.z });
  for (let t = 0; t < 60 * 60 && u.moving; t++) {
    s.step(1 / 60);
    assert.equal(deck.has(toTile(u.pos.z) * N + toTile(u.pos.x)), false, 'walked over the burnt bridge');
  }
  s.dispose();
});

test('a bridge rebuilt: the deck is land again, joined up, and the short way across', () => {
  const s = scenario();
  const g = s.game;
  const { c, b, a, z } = bridge(s);
  b.damage(b.hp + 10, null);
  // workers mend it (Sites.mendBridges, once a second, at half health)
  b.hp = b.maxHp;
  s.step(1.1);
  assert.equal(b.broken, false);
  assert.equal(linked(s), null);
  assert.ok(c.tiles!.every((i) => g.map.landComp[i] >= 0));
  const u = s.spawn('melee', 0, a.x, a.z);
  const deck = new Set(c.tiles);
  let over = false;
  s.order(0, [u], { type: 'move', x: z.x, z: z.z });
  s.until(() => {
    if (deck.has(toTile(u.pos.z) * N + toTile(u.pos.x))) over = true;
    return !u.moving && dhypot(u.pos.x - z.x, u.pos.z - z.z) < 3;
  }, 60, 'the crossing');
  assert.ok(over, 'went round instead of over the mended bridge');
  s.dispose();
});

test('the Sherds: a stair shut by rockfall parts the land, and opens again', () => {
  const s = scenario({ map: 'sherds', sides: ['crown', 'horn', 'wild', 'well', 'rime', 'coin'] });
  const g = s.game;
  const m = g.map;
  const stair = m.shifts.find((x) => x.kind === 'slide' && x.phase === 0)!;
  assert.ok(stair && stair.tiles.length, 'the Sherds have stairs');
  const open = () => stair.tiles.every((i) => m.isLandTile(i % N, Math.floor(i / N)));
  assert.equal(open(), true);
  // to the first rockfall (Shifts SLIDE: phase 0 shuts first, at 300 s, for 240 s)
  g.time = 300;
  s.step(1.1);
  assert.equal(open(), false, 'the stair should be shut');
  assert.equal(linked(s), null);
  for (const i of stair.tiles) assert.equal(m.landComp[i], -1);
  g.time = 300 + 240;
  s.step(1.1);
  assert.equal(open(), true, 'the stair should be open again');
  assert.equal(linked(s), null);
  void NEUTRAL;
  s.dispose();
});

test('the Drowned March: high water drowns the fords, and what is reachable on foot follows', () => {
  const s = scenario({ map: 'march' });
  const g = s.game;
  const m = g.map;
  const fords = m.shifts.filter((x) => x.kind === 'tide');
  assert.ok(fords.length, 'the March has tide fords');
  // high water (Shifts TIDE: the last 50 s of each 240)
  g.time = 240 - 50;
  s.step(1.1);
  assert.ok(fords.every((f) => f.tiles.every((i) => !m.isLandTile(i % N, Math.floor(i / N)))), 'the fords should be drowned');
  assert.equal(linked(s), null);
  g.time = 240;
  s.step(1.1);
  assert.equal(linked(s), null);
  s.dispose();
});
