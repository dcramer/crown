/**
 * The Mirefields' medley (docs/MAP-HOMAGES.md): by each Rush Bridge a Mending Spring on one bank and a Still Pool on the
 * other, half-turned twins, switched off by `mire:-spring` and `mire:-pool`; a stray flock before each hall (`mire:-flocks`).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { NEUTRAL } from '../src/core/defs';
import { SPRING } from '../src/core/Springs';
import { orderCmd } from '../src/core/Commands';

const SIDES = ['crown', 'crown', 'crown', 'horn', 'horn', 'horn'] as const;

test('the Mirefields have a spring and a pool by each Rush Bridge, half-turned twins on open land; the switches take them away', () => {
  for (const seed of [7, 12345])
    for (const layout of [0, 4, 9]) {
      const m = new GameMap(seed, 6, layout, 'mire');
      for (const xs of [m.springs, m.pools]) {
        assert.equal(xs.length, 2);
        assert.deepEqual([xs[1].tx, xs[1].tz], [N - 2 - xs[0].tx, N - 2 - xs[0].tz]);
        for (const b of xs) for (let z = b.tz; z < b.tz + 2; z++) for (let x = b.tx; x < b.tx + 2; x++) assert.ok(m.landFree(x, z) && !m.road[z * N + x], `${seed}/${layout}: ${x},${z}`);
      }
      // a spring on one bank, the pool across the channel (the crease, x = z)
      assert.ok(m.springs[0].tx < m.springs[0].tz && m.pools[0].tx > m.pools[0].tz);
    }
  const m = new GameMap(7, 6, 0, 'mire', ['spring', 'pool']);
  assert.equal(m.springs.length + m.pools.length, 0);
});

test("a Still Pool gives every side's casters aether, and a Mirefields spring mends", () => {
  const s = scenario({ map: 'mire', sides: [...SIDES] });
  const g = s.game;
  const pool = s.buildings(NEUTRAL as never, 'pool')[0];
  const spring = s.buildings(NEUTRAL as never, 'spring')[0];
  const ours = s.spawn('caster', 0, pool.cx + 4, pool.cz),
    theirs = s.spawn('caster', 3, pool.cx - 4, pool.cz),
    far = s.spawn('caster', 0, pool.cx + (SPRING.reach + 6) * 2, pool.cz),
    hurt = s.spawn('melee', 0, spring.cx + 4, spring.cz);
  g.apply(0, orderCmd([ours, far, hurt], { type: 'standGround' }));
  g.apply(3, orderCmd([theirs], { type: 'standGround' }));
  for (const u of [ours, theirs, far]) u.mana = 0;
  hurt.hp = Math.floor(hurt.maxHp / 3);
  const hp = hurt.hp;
  s.step(4);
  // (every caster regains 0.9 a second of its own; the pool's 3 on top)
  assert.ok(ours.mana >= far.mana + SPRING.mana * 3, `ours ${ours.mana} against ${far.mana} out of reach`);
  assert.ok(theirs.mana >= far.mana + SPRING.mana * 3, `the foe's ${theirs.mana}`);
  assert.ok(hurt.hp >= hp + SPRING.hp * 3, `mended ${hurt.hp - hp}`);
  s.dispose();
});

test('the Mirefields has a stray flock in the reeds before each of the six halls; mire:-flocks takes them away', () => {
  const M = N - 1;
  for (const seed of [7, 100, 12345])
    for (const layout of [0, 5]) {
      const m = new GameMap(seed, 6, layout, 'mire');
      assert.equal(m.flocks.length, 6, `seed ${seed} layout ${layout}`);
      const [a, ah, r, rh, c, ch] = m.flocks;
      assert.deepEqual([ah.tx, ah.tz, r.tx, r.tz, rh.tx, rh.tz], [M - a.tx, M - a.tz, M - a.tz, M - a.tx, a.tz, a.tx]);
      assert.equal(c.tx + c.tz, M, "the corner hall's on the line");
      assert.deepEqual([ch.tx, ch.tz], [M - c.tx, M - c.tz]);
      for (const f of m.flocks) for (let z = f.tz - 3; z <= f.tz + 3; z++) for (let x = f.tx - 3; x <= f.tx + 3; x++) assert.ok(m.woodFree(x, z) && !m.trees[z * N + x]);
    }
  assert.equal(new GameMap(7, 6, 0, 'mire', ['flocks']).flocks.length, 0);
});
