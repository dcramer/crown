import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario, tc, TILE } from './scenario';
import { ARMOUR_CLASSES, COUNTER, DAMAGE_KINDS, NEUTRAL, rollDamage, unitDef, ALL_FACTIONS, UNITS, type UnitKey } from '../src/core/defs';
import { seedSim } from '../src/core/rng';

test('the counter web is whole: every kind of damage against every armour, all positive', () => {
  for (const k of DAMAGE_KINDS)
    for (const c of ARMOUR_CLASSES) {
      const m = COUNTER[k][c];
      assert.ok(Number.isFinite(m) && m > 0, `${k} vs ${c}`);
    }
  // every unit of every people sits in the web
  for (const f of ALL_FACTIONS)
    for (const k of Object.keys(UNITS) as UnitKey[]) {
      const d = unitDef(f, k);
      assert.ok(ARMOUR_CLASSES.includes(d.armourClass), `${f} ${k} armour`);
      assert.ok(DAMAGE_KINDS.includes(d.damageKind), `${f} ${k} damage`);
    }
});

test('rollDamage: armour soaks the basic blow, never the piercing; at least 1; half to full', () => {
  seedSim(5);
  for (let i = 0; i < 2000; i++) {
    const basic = (i * 7) % 40,
      piercing = (i * 3) % 12,
      armor = (i * 5) % 20,
      mul = [0.7, 1, 1.4][i % 3];
    const full = (Math.max(basic - armor, 0) + piercing) * mul;
    const d = rollDamage(basic, piercing, armor, mul);
    assert.ok(d >= 1, 'at least one');
    assert.ok(d >= Math.round(full * 0.5) && d <= Math.max(1, Math.round(full)), `${d} outside half..full of ${full}`);
  }
});

test('a blow is scaled by the web: same numbers, the multiplier for the target’s armour class', () => {
  const s = scenario();
  const h = s.home(0);
  const archer = s.spawn('ranged', 0, h.x + 30, h.z);
  const light = s.spawn('worker', 1, h.x + 34, h.z);
  const plate = s.spawn('cavalry', 1, h.x + 36, h.z);
  const mean = (t: typeof light) => {
    let sum = 0;
    for (let i = 0; i < 4000; i++) sum += s.game.combat.roll(archer, t, 10, 0, 0) - 0;
    return sum / 4000;
  };
  // armour off, so only the class multiplier differs
  const la = light.def.armor,
    pa = plate.def.armor;
  (light.def as { armor: number }).armor = 0;
  (plate.def as { armor: number }).armor = 0;
  try {
    const ratio = mean(plate) / mean(light);
    const want = COUNTER[archer.def.damageKind][plate.def.armourClass] / COUNTER[archer.def.damageKind][light.def.armourClass];
    assert.ok(Math.abs(ratio - want) < 0.05, `ratio ${ratio.toFixed(3)} want ${want.toFixed(3)}`);
  } finally {
    (light.def as { armor: number }).armor = la;
    (plate.def as { armor: number }).armor = pa;
  }
  s.dispose();
});

test('ordered to attack, a soldier walks up and kills; the kill and the loss are counted', () => {
  const s = scenario();
  const h = s.home(0);
  const a = s.spawn('melee', 0, h.x + 30, h.z);
  const b = s.spawn('worker', 1, h.x + 40, h.z);
  b.command({ type: 'standGround' });
  s.order(0, [a], { type: 'attack', target: b });
  s.until(() => b.dead, 40, 'the worker falling');
  assert.equal(s.player(0).stats.kills, 1);
  assert.equal(s.player(1).stats.unitsLost, 1);
  assert.ok(!a.dead);
  s.dispose();
});

test('an idle soldier takes on a foe who walks into its sight', () => {
  const s = scenario();
  const h = s.home(0);
  const a = s.spawn('melee', 0, h.x + 30, h.z);
  const b = s.spawn('melee', 1, h.x + 30 + 30 * TILE, h.z);
  s.step(1);
  assert.equal(a.target, null);
  s.order(1, [b], { type: 'move', x: a.pos.x + 3 * TILE, z: a.pos.z });
  s.until(() => a.target === b || b.dead, 40, 'the guard taking on the foe');
  s.dispose();
});

test('allies never fight: soldiers of allied sides stand side by side unharmed', () => {
  const s = scenario({ sides: ['crown', 'horn', 'wild'], alliances: [0, 0, 1] });
  const h = s.home(0);
  const a = s.spawn('melee', 0, h.x + 30, h.z);
  const b = s.spawn('melee', 1, h.x + 31, h.z);
  s.step(8);
  assert.equal(a.hp, a.maxHp);
  assert.equal(b.hp, b.maxHp);
  assert.equal(a.target, null);
  s.dispose();
});

test('the neutral world fights with its own numbers: a troll hits as its def says', () => {
  const s = scenario();
  const h = s.home(0);
  const troll = s.spawn('troll', NEUTRAL, h.x + 30, h.z);
  assert.equal(troll.stats.basic, unitDef('horn', 'troll').basic);
  assert.equal(troll.armor, unitDef('horn', 'troll').armor);
  const knight = s.spawn('cavalry', 0, h.x + 32, h.z);
  knight.command({ type: 'standGround' });
  s.until(() => knight.hp < knight.maxHp, 20, 'the troll striking');
  // one blow of a 15+3 troll against a knight's armour: well above the floor of 1
  assert.ok(knight.maxHp - knight.hp > 3, `a troll hit for ${knight.maxHp - knight.hp}`);
  s.dispose();
});

test('a dead unit stays dead and leaves the game', () => {
  const s = scenario();
  const b = s.spawn('worker', 1, s.home(0).x + 30, s.home(0).z);
  b.damage(b.hp + 5, null);
  assert.equal(b.dead, true);
  assert.equal(b.hp, 0);
  s.step(10);
  assert.equal(s.game.entities.includes(b), false, 'its corpse should be gone');
  assert.equal(s.game.entityById(b.id), undefined);
  b.damage(10, null);
  assert.equal(s.player(1).stats.unitsLost, 1, 'counted once');
  void tc;
  s.dispose();
});

test('the Pedlar’s wagon is nobody’s to hurt, by blow, blast or spell', () => {
  const s = scenario();
  const h = s.home(0);
  const wagon = s.spawn('pedlar', NEUTRAL, h.x + 30, h.z);
  wagon.damage(10000, null);
  s.game.polymorph(wagon);
  assert.equal(wagon.dead, false);
  assert.equal(wagon.hp, wagon.maxHp);
  s.dispose();
});

test('runes wait for a foe: an ally walking over them sets nothing off', () => {
  const s = scenario({ sides: ['horn', 'crown', 'wild'], alliances: [0, 0, 1] });
  const h = s.home(0);
  // open ground for the walks, so nothing bends them off the runes
  const c = s.clearing(12, 8, h.x + 30, h.z);
  const at = s.tile(c.tx + 7, c.tz + 3);
  const ally = s.spawn('melee', 1, at.x - 6, at.z);
  const caster = s.spawn('cavalry', 0, at.x - 8, at.z + 6);
  // side 0's runes, right where its ally walks
  s.game.combat.cast(caster, 'runes', caster.pos.clone(), null, at.x, at.z);
  s.order(1, [ally], { type: 'move', x: at.x + 6, z: at.z });
  s.step(6);
  assert.equal(ally.hp, ally.maxHp);
  // the runes are still there for the foe who comes next (nobody else about to hurt it)
  ally.dispose();
  caster.dispose();
  s.step(0.1);
  const foe = s.spawn('worker', 2, at.x - 6, at.z);
  foe.command({ type: 'move', x: at.x + 6, z: at.z });
  s.until(() => foe.hp < foe.maxHp, 8, 'the rune going off under the foe (an ally set it off first?)');
  s.dispose();
});

test('a soldier chasing a foe that walks away lands every blow it swings: a wagon, a Hogvester, a rider after a wagon', () => {
  // the blow was checked at the bare reach after the windup: a wagon walking on was out of it by then, every swing
  // missed and still cost the cooldown, and a footman could follow one across the map without a scratch on it
  for (const [att, attSide, prey, preySide] of [
    ['melee', 'crown', 'wagon', 'crown'],
    ['cavalry', 'crown', 'wagon', 'crown'],
    // (a rider: a Hogvester on the road is near a footman's pace, so foot gets two swings in the window, not three)
    ['cavalry', 'crown', 'hogvester', 'horn'],
  ] as const) {
    const s = scenario({ map: 'waste', sides: [attSide, preySide] });
    const c = s.clearing(60, 8, (256 * TILE) / 2, (256 * TILE) / 2);
    const p = s.spawn(prey, 1, tc(c.tx + 6), tc(c.tz + 4));
    const a = s.spawn(att, 0, tc(c.tx + 4), tc(c.tz + 4));
    s.order(1, [p], { type: 'move', x: tc(c.tx + 58), z: tc(c.tz + 4) });
    s.order(0, [a], { type: 'attack', target: p });
    let swings = 0,
      blows = 0,
      last = -1,
      hp = p.hp;
    // 15 s, then however long a swing already begun takes to fall
    for (let i = 0; (i < 15 * 60 || a.anim.attack >= 0) && i < 17 * 60 && !p.dead; i++) {
      s.step(1 / 60);
      if (a.anim.attack >= 0 && last < 0) swings++;
      last = a.anim.attack;
      if (p.hp < hp) blows++;
      hp = p.hp;
    }
    assert.ok(swings >= 3, `${att} after a ${prey}: only ${swings} swings in 15 s`);
    assert.equal(blows, swings, `${att} after a ${prey}: ${swings} swings, ${blows} blows landed`);
    s.dispose();
  }
});

test('a soldier chasing a far foe on attack-move turns on one already in its reach; an attack order holds its target', () => {
  // acquire() kept the target while it lived, so an archer walked on after a far foe past one it could already shoot
  for (const ordered of [false, true]) {
    const s = scenario({ map: 'waste', sides: ['crown', 'horn'] });
    const c = s.clearing(30, 16, (256 * TILE) / 2, (256 * TILE) / 2);
    const a = s.spawn('ranged', 0, tc(c.tx + 4), tc(c.tz + 8));
    const far = s.spawn('melee', 1, tc(c.tx + 16), tc(c.tz + 8));
    const near = s.spawn('melee', 1, tc(c.tx + 5), tc(c.tz + 11));
    far.command({ type: 'standGround' });
    near.command({ type: 'standGround' });
    if (ordered) s.order(0, [a], { type: 'attack', target: far });
    else {
      s.order(0, [a], { type: 'attackMove', x: tc(c.tx + 26), z: tc(c.tz + 8) });
      // already after the far one (a friend's foe, or the nearest when it took it up) with the near one in reach
      a.target = far;
    }
    s.until(() => far.hp < far.maxHp || near.hp < near.maxHp, 20, 'the archer loosing');
    if (ordered) assert.equal(near.hp, near.maxHp, 'an attack order keeps to its own target');
    else assert.equal(far.hp, far.maxHp, 'the archer shot the far foe before the one in its reach');
    s.dispose();
  }
});
