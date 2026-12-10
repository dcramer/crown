/**
 * Hollowcrown's Warcraft III homage (docs/MAP-HOMAGES.md, creep camps by level): its lairs graded Quiet, Restless and
 * Hungry by how far out they lie, the hill's own the Hungriest, each grade's brood and spoils its own; switched off by
 * `crown:-dens`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { GameMap, N } from '../src/world/GameMap';
import { NEUTRAL } from '../src/core/defs';
import { DENS } from '../src/core/Dens';
import { Unit } from '../src/entities/Unit';

test("Hollowcrown grades its lairs in half-turned pairs, one pair of each grade, a hill lair Hungry; crown:-dens takes the grades away", () => {
  for (const seed of [7, 100])
    for (const layout of [0, 1, 5, 96, 1234, 9999]) {
      const m = new GameMap(seed, 2, layout, 'crown');
      const grades = m.lairs.map((l) => l.grade);
      assert.deepEqual([...grades].sort(), [0, 0, 1, 1, 2, 2], `${seed}/${layout}`);
      for (const l of m.lairs) {
        const twin = m.lairs.find((o) => o.tx === N - 3 - l.tx && o.tz === N - 3 - l.tz);
        assert.equal(twin?.grade, l.grade, 'twins alike');
        if (Math.hypot(l.tx + 1.5 - 127.5, l.tz + 1.5 - 127.5) < 36) assert.equal(l.grade, 2, 'the hill lair is Hungry');
      }
    }
  assert.ok(new GameMap(7, 2, 0, 'crown', ['dens']).lairs.every((l) => l.grade === undefined));
});

test("a den's brood is its grade's; a Quiet Den pays a purse and leaves no relic, a Hungry Den an item as well as its relic", () => {
  const s = scenario({ map: 'crown', neutrals: true, featuresOff: ['wargs'] });
  const g = s.game;
  const lairs = s.buildings(NEUTRAL as never, 'lair');
  const of = (grade: number) => lairs.find((b) => g.map.lairs.find((l) => l.tx === b.tx && l.tz === b.tz)?.grade === grade)!;
  // the broods, against the same map's with the grades off (other guards, a ley stone's, stand among them)
  const brood = (game: typeof g, k: string) => game.entities.filter((e) => e instanceof Unit && e.team === NEUTRAL && e.key === k).length;
  const plain = scenario({ map: 'crown', neutrals: true, featuresOff: ['wargs', 'dens'] });
  const want = (k: 'troll' | 'warg') => [0, 1, 2].reduce((n, gr) => n + 2 * (DENS[gr].pack.filter((x) => x === k).length - DENS[1].pack.filter((x) => x === k).length), 0);
  for (const k of ['troll', 'warg'] as const) assert.equal(brood(g, k) - brood(plain.game, k), want(k), `${k}s`);
  plain.dispose();
  const by = s.spawn('melee', 0, 0, 0);
  const gold = s.player(0).gold;
  const quiet = of(0);
  quiet.damage(quiet.hp * 10, by);
  assert.equal(s.player(0).gold, gold + DENS[0].purse);
  assert.ok(!g.sites.pendingSites.some((p) => p.key === 'relic' && p.tx === quiet.tx + 1 && p.tz === quiet.tz + 1), 'no relic');
  const items = g.items.ground.length;
  const hungry = of(2);
  hungry.damage(hungry.hp * 10, by);
  assert.equal(g.items.ground.length, items + 1, 'an item at its mouth');
  assert.ok(g.sites.pendingSites.some((p) => p.key === 'relic' && p.tx === hungry.tx + 1 && p.tz === hungry.tz + 1), 'and its relic');
  s.dispose();
});
