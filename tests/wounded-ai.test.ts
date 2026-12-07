/**
 * Hard sends its badly wounded home to mend. Those that mend there stay till they're fit; those that don't go out
 * again with the next recruits and aren't sent home again. 32 Tuskborn at 2-24% health once stood at the hall for
 * half an hour, out of the war: no Tuskborn mends at home.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import type { Faction, UnitKey } from '../src/core/defs';
import type { Unit } from '../src/entities/Unit';

type ArmyView = { move(u: Unit, gr: unknown): void; guard: unknown; fresh: unknown; member: Map<Unit, unknown>; mending: Map<Unit, { hp: number; t: number }>; noMend: Set<Unit> };

function sentHome(faction: Faction, key: UnitKey) {
  const s = scenario({ sides: ['crown', faction], ai: [null, 'hard'] });
  const g = s.game;
  s.step(1);
  const home = s.home(1);
  const army = (g.ais[0] as unknown as { army: ArmyView }).army;
  const hurt = Array.from({ length: 4 }, (_, i) => s.spawn(key, 1, home.x + 6 + i * 2, home.z + 8));
  s.step(1);
  // (as pressPush sends them: into the guard, their health noted)
  for (const u of hurt) {
    u.hp = u.maxHp * 0.15;
    army.move(u, army.guard);
    army.mending.set(u, { hp: u.hp, t: g.time });
  }
  return { s, army, hurt };
}

test('Hard sends the wounded who do not mend at home back out with the recruits', () => {
  const { s, army, hurt } = sentHome('horn', 'melee');
  s.step(25);
  for (const u of hurt) {
    assert.equal(army.member.get(u), army.fresh, 'an unmended soldier is a recruit again');
    assert.ok(army.noMend.has(u), 'and is not sent home again');
  }
  s.dispose();
});

test('Hard keeps the wounded who mend at home there while they mend', () => {
  // (the Rimeswarm regenerate anywhere)
  const { s, army, hurt } = sentHome('rime', 'melee');
  s.step(25);
  for (const u of hurt) {
    assert.ok(u.hp > u.maxHp * 0.15, 'it mended');
    if (u.hp < u.maxHp * 0.7) assert.equal(army.member.get(u), army.guard, 'a soldier still mending stays home');
    else assert.equal(army.member.get(u), army.fresh, 'a mended soldier is a recruit again');
  }
  s.dispose();
});
