import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, TILE, type Scenario } from './scenario';
import { Game } from '../src/core/Game';
import { SHADEMELD } from '../src/core/Wild';
import type { Faction } from '../src/core/defs';
import type { Unit } from '../src/entities/Unit';
import type { Building } from '../src/entities/Building';

// Only named detectors see what hides (decision 4): the Empire's tower line, the Gnash's Lookout while powered,
// the Rimeswarm's Shrunken Colony while rooted, and the scouts (the Oversneer among them). Not every tower.

type Hider = 'burrow' | 'boar' | 'meld';
const PEOPLE: Record<Hider, Faction> = { burrow: 'rime', boar: 'horn', meld: 'wild' };

/** Side 0 hides one of its own (a burrowed Rimeling, a Stealth Boar, a Night Elm in Shademeld); side 1 is `watcher`. */
function hide(kind: Hider, watcher: Faction): { s: Scenario; u: Unit } {
  const s = scenario({ sides: [PEOPLE[kind], watcher] });
  const h = s.home(0);
  let u: Unit;
  if (kind === 'burrow') {
    s.player(0).researched.add('burrow');
    u = s.spawn('melee', 0, h.x + 40, h.z);
    s.issue(0, { k: 'burrow', u: [u.id], on: 1 });
    s.step(0.2);
    assert.ok(u.burrowed);
  } else if (kind === 'boar') {
    u = s.spawn('cavalry', 0, h.x + 40, h.z);
    s.player(0).researched.add('paladin');
  } else {
    u = s.spawn('ranged', 0, h.x + 40, h.z);
    s.game.time = Game.DAY.day + Game.DAY.dusk + 5;
    s.step(SHADEMELD + 0.5);
  }
  assert.ok(u.concealed, `${kind} hides`);
  return { s, u };
}

/** A finished tower of side 1's beside the hider, out of a footman's reach but well inside the tower's sight. */
function towerBy(s: Scenario, u: Unit): Building {
  const c = s.clearing(2, 2, u.pos.x + 5 * TILE, u.pos.z);
  const b = s.building('tower', 1, c.tx, c.tz);
  s.game.spatial.rebuild(s.game.entities);
  return b;
}

test('an ordinary tower misses a burrowed Rimeling, a Stealth Boar and Shademeld; the Empire’s Watch Tower finds all three', () => {
  for (const kind of ['burrow', 'boar', 'meld'] as const) {
    for (const [watcher, sees] of [['coin', false], ['crown', true]] as const) {
      const { s, u } = hide(kind, watcher);
      const t = towerBy(s, u);
      assert.ok(t.distTo(u.pos.x, u.pos.z) < t.sight * TILE, 'in the tower’s sight');
      assert.equal(s.game.detected(u, 1), sees, `${watcher}'s tower and a ${kind}`);
      s.dispose();
    }
  }
});

test('the Gnash’s Lookout sees only while its side has power; a Shrunken Colony only while rooted', () => {
  const a = hide('burrow', 'horn');
  towerBy(a.s, a.u);
  assert.equal(a.s.game.detected(a.u, 1), true, 'a powered Lookout');
  a.s.game.gnash.power[1].used = a.s.game.gnash.power[1].made + 10;
  assert.equal(a.s.game.detected(a.u, 1), false, 'a Lookout short of power');
  a.s.dispose();
  const b = hide('boar', 'rime');
  const colony = towerBy(b.s, b.u);
  assert.equal(b.s.game.detected(b.u, 1), true, 'a rooted Colony');
  colony.packAt = b.s.game.time;
  assert.equal(b.s.game.detected(b.u, 1), false, 'a Colony pulling up its roots');
  b.s.dispose();
});
