import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from './scenario';
import { TILE } from '../src/world/GameMap';
import { BUILDINGS, BUILD_MENU, FACTION_SPELLS, GLOOM, NEUTRAL, RESEARCH, SPELLS, buildingDef, unitDef, unitName } from '../src/core/defs';
import { RELIC, carriesRelic, relicIncome, relicsAt } from '../src/core/Relics';
import { WONDER, wonderHold } from '../src/core/Wonder';
import { knowsSpell } from '../src/core/Autocast';

/** An Empire side with its Dim Age buildings up and gold to spare. */
function empire() {
  const s = scenario({ sides: ['crown', 'horn'] });
  const p = s.player(0);
  p.gold = 50000;
  p.oil = 5000;
  const h = s.home(0);
  const at = (key: Parameters<typeof s.site>[1], dx: number) => {
    const c = s.site(0, key, h.x + dx, h.z + 24);
    return s.building(key, 0, c.tx, c.tz);
  };
  at('barracks', -16);
  at('farm', 16);
  const hall = s.buildings(0).find((b) => b.def.seat)!;
  return { s, p, hall };
}

test('the Feudal Age comes first: the Castle Age and the Archery Range wait on it', () => {
  const { s, p, hall } = empire();
  assert.equal(s.issue(0, { k: 'queue', b: hall.id, kind: 'upgrade', key: 'keep' }), 'Requirements not met');
  assert.ok(!p.meets(['feudal']));
  assert.equal(s.issue(0, { k: 'queue', b: hall.id, kind: 'research', key: 'feudal' }), null);
  s.step(RESEARCH.feudal.time + 1);
  assert.ok(p.researched.has('feudal'));
  assert.equal(unitName('crown', 'melee', p.researched), 'Man-at-Arms');
  assert.equal(s.issue(0, { k: 'queue', b: hall.id, kind: 'upgrade', key: 'keep' }), null);
  s.until(() => s.buildings(0, 'keep').length > 0, 200, 'the Castle Age');
  assert.ok(p.researched.has('castleage'), 'the Castle Age came without its mark');
  assert.equal(unitName('crown', 'melee', p.researched), 'Long Swordsman');
  s.dispose();
});

test('the bell brings Villeins inside the Town Sentry, and the all-clear sends them out', () => {
  const { s, hall } = empire();
  const villeins = s.units(0, 'worker').filter((u) => !u.hidden);
  assert.ok(villeins.length > 0);
  assert.equal(s.issue(0, { k: 'bell', b: hall.id }), null);
  s.until(() => hall.inside >= villeins.length, 20, 'the Villeins inside');
  s.issue(0, { k: 'bell', b: hall.id });
  s.step(0.5);
  assert.equal(hall.inside, 0);
  assert.ok(villeins.every((u) => !u.hidden));
  s.dispose();
});

test('the Town Sentry shoots, and shoots harder with Villeins inside', () => {
  const shots = (bell: boolean) => {
    const { s, hall } = empire();
    if (bell) {
      s.issue(0, { k: 'bell', b: hall.id });
      s.until(() => hall.inside > 2, 20, 'Villeins inside');
    }
    const foe = s.spawn('cavalry', 1, hall.cx + 8, hall.cz);
    foe.hp = foe.maxHp = 5000;
    s.step(10);
    const dealt = foe.maxHp - foe.hp;
    s.dispose();
    return dealt;
  };
  const alone = shots(false),
    rung = shots(true);
  assert.ok(alone > 0, 'the Town Sentry never shot');
  assert.ok(rung > alone * 1.5, `with Villeins ${rung}, alone ${alone}`);
});

test('a Monk sings a foe over to the Empire', () => {
  const { s, hall } = empire();
  const monk = s.spawn('caster', 0, hall.cx + 14, hall.cz);
  monk.mana = 200;
  // (a blow on the Monk breaks the hymn: this foe holds its ground out of reach)
  const foe = s.spawn('melee', 1, monk.pos.x + 8, monk.pos.z);
  s.order(1, [foe], { type: 'standGround' });
  s.order(0, [monk], { type: 'cast', spell: 'convert', target: foe });
  s.until(() => s.units(0, 'melee').length > 0, 15, 'the convert');
  s.dispose();
});

test('a hymned worker joins the Empire’s people and builds from its menu', () => {
  const { s, hall } = empire();
  const monk = s.spawn('caster', 0, hall.cx + 14, hall.cz);
  monk.mana = 200;
  const drudge = s.spawn('worker', 1, monk.pos.x + 8, monk.pos.z);
  s.order(1, [drudge], { type: 'standGround' });
  s.order(0, [monk], { type: 'cast', spell: 'convert', target: drudge });
  s.until(() => drudge.dead, 15, 'the convert');
  const turned = s.units(0, 'worker').find((u) => u.distTo(drudge.pos.x, drudge.pos.z) < 1);
  assert.ok(turned, 'nobody came over');
  assert.equal(turned!.faction, 'crown');
  const c = s.site(0, 'farm', turned!.pos.x + 6, turned!.pos.z);
  s.order(0, [turned!], { type: 'build', key: 'farm', tx: c.tx, tz: c.tz });
  s.until(() => s.buildings(0, 'farm').some((b) => b.tx === c.tx && b.tz === c.tz), 15, 'the House laid out');
  s.dispose();
});

test('a Wonder waits on the Imperious Age; standing its time, it wins the war; razed, the clock stops', () => {
  const play = (raze: boolean) => {
    const { s, p, hall } = empire();
    const c = s.site(0, 'wonder', hall.cx + 30, hall.cz + 10);
    const villein = s.units(0, 'worker').find((u) => !u.hidden)!;
    assert.ok(!p.meets(buildingDef('crown', 'wonder').requires), 'a Wonder before the Imperious Age');
    hall.dead = true; // (scaffolding: the Imperious Town Sentry stands in for the old one)
    s.building('castle', 0, s.site(0, 'castle', hall.cx - 30, hall.cz).tx, s.site(0, 'castle', hall.cx - 30, hall.cz).tz);
    assert.ok(p.meets(buildingDef('crown', 'wonder').requires));
    s.order(0, [villein], { type: 'build', key: 'wonder', tx: c.tx, tz: c.tz });
    s.until(() => s.buildings(0, 'wonder').length > 0, 60, 'the Wonder laid out');
    const w = s.buildings(0, 'wonder')[0];
    w.construct(w.def.time); // (scaffolding: the Villeins' four minutes)
    s.step(1);
    assert.ok(w.built);
    if (raze) {
      s.step(60);
      w.damage(w.hp + 1, null);
      s.step(WONDER.hold);
      assert.equal(s.game.state, 'playing', 'a razed Wonder still won');
    } else {
      s.step(WONDER.hold + 3);
      assert.ok(s.player(1).defeated, 'the Wonder stood its time and the foe stands');
    }
    s.dispose();
  };
  play(false);
  play(true);
});

test('a Monk carries a relic to the Monastery, where it pays for good; one who falls drops it', () => {
  const { s, p, hall } = empire();
  const g = s.game;
  // the Empire's two mirrored relics are on the map from the start
  assert.equal(s.buildings(NEUTRAL, 'relic').length >= 2, true, 'no relics seeded');
  const mc = s.site(0, 'arcane', hall.cx + 20, hall.cz);
  const monastery = s.building('arcane', 0, mc.tx, mc.tz);
  const rc = s.site(0, 'wall', hall.cx + 40, hall.cz + 10);
  const relic = g.spawnBuilding('relic', NEUTRAL, 'neutral', rc.tx, rc.tz, true);
  const monk = s.spawn('caster', 0, relic.cx - 6, relic.cz);
  s.order(0, [monk], { type: 'move', x: relic.cx, z: relic.cz });
  s.until(() => carriesRelic(g, monk), 20, 'the relic taken up');
  assert.ok(relic.dead);
  s.order(0, [monk], { type: 'move', x: monastery.cx, z: monastery.cz + monastery.size * 2 * 0.5 + 1 });
  s.until(() => relicsAt(g, monastery) === 1, 40, 'the relic housed');
  assert.equal(relicIncome(g, 0), RELIC.gold);
  // a second Monk with a relic, struck down: it lies where he fell
  const other = s.spawn('caster', 0, hall.cx + 30, hall.cz + 20);
  const r2 = g.spawnBuilding('relic', NEUTRAL, 'neutral', Math.floor(other.pos.x / 2), Math.floor(other.pos.z / 2), true);
  s.until(() => carriesRelic(g, other), 10, 'the second relic taken up');
  void r2;
  const before = s.buildings(NEUTRAL, 'relic').length;
  other.damage(other.hp + 1, null);
  s.step(2);
  assert.equal(s.buildings(NEUTRAL, 'relic').length, before + 1, 'the fallen Monk kept his relic');
  void p;
  s.dispose();
});

test('the Castle waits on the Castle Age, shoots, and trains Longbowmen who outrange the Archer', () => {
  const { s, p, hall } = empire();
  assert.ok(!p.meets(buildingDef('crown', 'fortress').requires), 'a Castle before the Castle Age');
  s.issue(0, { k: 'queue', b: hall.id, kind: 'research', key: 'feudal' });
  s.step(RESEARCH.feudal.time + 1);
  s.issue(0, { k: 'queue', b: hall.id, kind: 'upgrade', key: 'keep' });
  s.until(() => s.buildings(0, 'keep').length > 0, 200, 'the Castle Age');
  assert.ok(p.meets(buildingDef('crown', 'fortress').requires));
  const h = s.home(0);
  const c = s.site(0, 'fortress', h.x - 30, h.z - 10);
  const castle = s.building('fortress', 0, c.tx, c.tz);
  assert.ok(castle.def.weapon, 'the Castle has no bow');
  assert.equal(s.issue(0, { k: 'queue', b: castle.id, kind: 'unit', key: 'longbow' }), null);
  s.until(() => s.units(0, 'longbow').length > 0, 120, 'a Longbowman');
  const bow = s.units(0, 'longbow')[0];
  assert.ok(p.unitStats(bow.def).range > p.unitStats(unitDef('crown', 'ranged')).range, 'the Longbowman does not outrange the Archer');
  s.dispose();
});

test('the Empire’s lines step up with each Age; no one else’s do', () => {
  const { s, p, hall } = empire();
  const melee = unitDef('crown', 'melee');
  const dim = p.unitStats(melee);
  s.issue(0, { k: 'queue', b: hall.id, kind: 'research', key: 'feudal' });
  s.step(RESEARCH.feudal.time + 1);
  const feudal = p.unitStats(melee);
  assert.equal(feudal.armor, dim.armor + 1);
  assert.equal(feudal.basic, dim.basic + 1);
  const horn = s.player(1);
  horn.researched.add('feudal');
  assert.equal(horn.unitStats(unitDef('horn', 'melee')).armor, unitDef('horn', 'melee').armor, 'a Gnash soldier stepped up with an Age');
  s.dispose();
});

test('the Monastery teaches what its Monks cast: Shepherding, and no research that unlocks nothing', () => {
  const offered = new Set(Object.values(BUILDINGS).flatMap((b) => buildingDef('crown', b.key).researches ?? []));
  const monk = FACTION_SPELLS.crown.map((k) => SPELLS[k].requires).filter((r) => r !== undefined);
  for (const r of monk) assert.ok(offered.has(r), `the Monk's spell needs ${r}, which the Empire can't research`);
  for (const r of buildingDef('crown', 'arcane').researches ?? []) assert.ok(monk.includes(r), `the Monastery sells ${r}, which unlocks nothing for a Monk`);
  assert.deepEqual(buildingDef('crown', 'arcane').researches, ['spell3']);
});

test('where an Empire plays, only a Monk lifts a relic: a foe soldier walks over it and it stays', () => {
  const { s, hall } = empire();
  const g = s.game;
  const rc = s.site(0, 'wall', hall.cx + 40, hall.cz + 10);
  const relic = g.spawnBuilding('relic', NEUTRAL, 'neutral', rc.tx, rc.tz, true);
  const foe = s.spawn('melee', 1, relic.cx - 6, relic.cz);
  s.order(1, [foe], { type: 'move', x: relic.cx, z: relic.cz });
  s.step(10);
  assert.ok(!relic.dead, 'a Gnash soldier spent the relic');
  s.dispose();
});

test('the Empire’s decided roster: no air, Scout Cavalry from Feudal, Monks mend unresearched, Houses feed five, a Wonder of four hands', () => {
  const { s } = empire();
  assert.ok(!BUILD_MENU.crown.advanced.includes('aviary') && !BUILD_MENU.crown.basic.includes('aviary'), 'an Eyrie in the menu');
  for (const b of Object.values(BUILDINGS)) assert.ok(!(buildingDef('crown', b.key).trains ?? []).some((k) => unitDef('crown', k).domain === 'air'), `the ${b.key} trains a flier`);
  assert.deepEqual(unitDef('crown', 'cavalry').requires, ['feudal']);
  assert.equal(buildingDef('crown', 'farm').food, 5);
  const monk = s.spawn('caster', 0, s.home(0).x + 10, s.home(0).z);
  assert.ok(knowsSpell(monk, 'heal'), 'a Monk needs the Paladin Order to mend');
  const paladin = s.spawn('cavalry', 0, s.home(0).x + 12, s.home(0).z);
  assert.ok(!knowsSpell(paladin, 'heal'), 'a rider mends without the Paladin Order');
  assert.equal(wonderHold(s.game), WONDER.hold, 'a duel holds the short clock');
  const wide = scenario({ sides: ['crown', 'horn', 'wild'] });
  assert.equal(wonderHold(wide.game), WONDER.wide, 'three sides hold the long clock');
  wide.dispose();
  s.dispose();
});

test('no more than four Villeins raise a Wonder at once', () => {
  const rate = (n: number) => {
    const { s, p } = empire();
    p.researched.add('castleage');
    const c = s.site(0, 'wonder', s.home(0).x - 30, s.home(0).z - 20);
    const site = s.building('wonder', 0, c.tx, c.tz, false);
    s.order(0, s.units(0, 'worker').filter((u) => !u.hidden).slice(0, n), { type: 'build', key: 'wonder', tx: site.tx, tz: site.tz });
    s.step(20);
    const before = site.progress;
    s.step(10);
    const r = site.progress - before;
    s.dispose();
    return r;
  };
  const four = rate(4),
    six = rate(6);
  assert.ok(four > 0, 'four raised nothing');
  assert.ok(Math.abs(six - four) < four * 0.05, `six raised it faster than four (${six} vs ${four})`);
});

test('a Company man hymned over leaves his squad, and a camp packed on the road will not listen', () => {
  const s = scenario({ sides: ['crown', 'coin'] });
  const hall = s.buildings(0).find((b) => b.def.seat)!;
  const monk = s.spawn('caster', 0, hall.cx + 14, hall.cz);
  monk.mana = 400;
  const co = s.game.companies.company;
  const first = s.spawn('melee', 1, monk.pos.x + 8, monk.pos.z);
  const sq = co.muster(first, null)!;
  const men = [...sq.men];
  // (a shot at the Monk breaks the hymn: the squad stands stunned)
  for (const m of men) m.stun(30);
  s.order(0, [monk], { type: 'cast', spell: 'convert', target: first });
  s.until(() => first.dead, 15, 'the convert');
  assert.ok(!sq.men.includes(first), 'the hymned man still stands in his squad');
  assert.ok(sq.men.every((m) => m.team === 1 && men.includes(m)));
  const wagon = s.game.companies.wagon(1, 'coin', 'barracks', monk.pos.x + 8, monk.pos.z + 4);
  s.order(0, [monk], { type: 'cast', spell: 'convert', target: wagon });
  s.step(10);
  assert.ok(!wagon.dead && wagon.team === 1, 'the wagon came over');
  assert.equal(s.game.companies.cargo(wagon), 'barracks');
  s.dispose();
});

test('Gloom, at the Town Sentry: every Villein, standing or yet to come, gains its health and armour', () => {
  const { s, p, hall } = empire();
  const v = s.units(0, 'worker')[0];
  const hp0 = v.maxHp,
    armor0 = s.game.armorOf(v);
  assert.equal(s.issue(0, { k: 'queue', b: hall.id, kind: 'research', key: 'gloom' }), null);
  s.until(() => p.researched.has('gloom'), RESEARCH.gloom.time + 5, 'Gloom');
  assert.equal(v.maxHp, hp0 + GLOOM.hp);
  assert.equal(s.game.armorOf(v), armor0 + GLOOM.armor);
  const fresh = s.spawn('worker', 0, hall.cx + 6, hall.cz + 6);
  assert.equal(fresh.maxHp, hp0 + GLOOM.hp);
  assert.equal(fresh.hp, fresh.maxHp);
  // only the Empire's Villeins
  const foe = s.spawn('worker', 1, hall.cx + 8, hall.cz + 8);
  assert.equal(foe.maxHp, unitDef('horn', 'worker').hp);
  s.dispose();
});

test('a Trebuchet set up to throw packs up before it rolls; one still packed rolls at once', () => {
  const { s, hall } = empire();
  const c = s.clearing(16, 6, hall.cx + 30, hall.cz);
  const treb = s.spawn('siege', 0, (c.tx + 2) * TILE, (c.tz + 3) * TILE);
  const { x, z } = treb.pos;
  const pack = unitDef('crown', 'siege').pack!;
  s.step(unitDef('crown', 'siege').unlimber! + 1);
  s.order(0, [treb], { type: 'move', x: x + 20, z });
  s.step(pack - 1);
  assert.ok(Math.abs(treb.pos.x - x) < 0.3, `it rolled ${(treb.pos.x - x).toFixed(1)} while packing`);
  s.step(3);
  assert.ok(treb.pos.x - x > 1, 'it never rolled once packed');
  // stopped short of setting up, it goes again at once
  s.order(0, [treb], { type: 'idle' });
  s.step(1);
  const x1 = treb.pos.x;
  s.order(0, [treb], { type: 'move', x: x + 20, z });
  s.step(1);
  assert.ok(treb.pos.x - x1 > 0.3, 'a Trebuchet not yet set up waited to pack');
  s.dispose();
});
