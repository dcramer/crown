/**
 * The balance tools' own logic (docs/BALANCE.md, "The plan after the homages"): map features switched off, the
 * per-people needs a map must meet, usage counters, and the matrix's per-people numbers (the band, a feature's A/B,
 * mixed teams, income).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameMap } from '../src/world/GameMap';
import { stakeChain, STAKE_LINK } from '../src/mapFairness';
import { USAGE, applies, count, defineUsage, usageOf } from '../src/core/usage';
import { judge, NEEDS } from '../tools/fastsim/fairness.mjs';
import { abDelta, band, diff, fieldOf, income, mixedSides, pairsOf, shares } from '../tools/fastsim/peoples.mjs';

test('a map feature switches off by id, leaving the land alone, and an unknown id is refused', () => {
  const on = new GameMap(7, 2, 100, 'waste');
  const off = new GameMap(7, 2, 100, 'waste', ['vents']);
  assert.ok(on.vents.length > 0, 'the Cinderwaste has vents');
  assert.equal(off.vents.length, 0);
  assert.deepEqual([...off.ground], [...on.ground], 'the land is the same either way');
  assert.throws(() => new GameMap(7, 2, 100, 'waste', ['stones']), /has no feature "stones"/);
  assert.throws(() => new GameMap(7, 2, 100, 'vale', ['vents']), /has no feature "vents"/);
});

test('a stake chain holds the sites linked from the hall, each within STAKE_LINK of the last', () => {
  const at = (x: number, reachable = true) => ({ x, z: 0, reachable });
  assert.equal(stakeChain({ x: 0, z: 0 }, [at(STAKE_LINK), at(2 * STAKE_LINK), at(3 * STAKE_LINK), at(5 * STAKE_LINK)]), 3);
  assert.equal(stakeChain({ x: 0, z: 0 }, [at(STAKE_LINK + 1), at(-10)]), 1, 'a gap too wide breaks the chain');
  assert.equal(stakeChain({ x: 0, z: 0 }, [at(10, false), at(20)]), 1, "a site the hall can't walk to holds no stake");
});

test("a seat short of a people's need fails however equal the seats are", () => {
  const need = NEEDS.find((n) => n.key === 'stakeChain')!;
  const reports = (v: number) => [100, 101].map((layout) => ({ map: 'Test', mapId: 'vale', seats: 2, layout, alliances: [0, 1], seat: [{ stakeChain: v }, { stakeChain: v }], between: [], ms: 0 }));
  assert.equal(judge(reports(need.min! - 1)).verdict, 'FAIL');
  assert.deepEqual(judge(reports(need.min! - 1)).fails, ['stakeChain']);
  assert.equal(judge(reports(need.min!)).verdict, 'ok');
  // short on one layout while above the need on average: a warning, not a failure
  const mixed = reports(need.min! + 3);
  mixed[1].seat[0].stakeChain = need.min! - 1;
  mixed[1].seat[1].stakeChain = need.min! - 1;
  assert.equal(judge(mixed).verdict, 'warn');
  // a soft need (room for rime) only ever warns
  const soft = NEEDS.find((n) => n.key === 'rimeRoom16')!;
  const short = [100, 101].map((layout) => ({ map: 'Test', mapId: 'vale', seats: 2, layout, alliances: [0, 1], seat: [{ rimeRoom16: soft.min! - 1 }, { rimeRoom16: soft.min! - 1 }], between: [], ms: 0 }));
  assert.equal(judge(short).verdict, 'warn');
});

test('usage counters count per side, only where they apply', () => {
  const id = defineUsage({ id: 'test.thing', about: 'a test', people: 'wild', maps: ['waste'], feature: 'vents' });
  assert.equal(defineUsage({ id: 'test.thing', about: 'again' }), id, 'registering twice keeps one');
  assert.equal(USAGE.filter((d) => d.id === id).length, 1);
  const game = {};
  count(game, 1, id);
  count(game, 1, id, 2);
  assert.equal(usageOf(game, 1, 'wild', 'waste')[id], 3);
  assert.equal(usageOf(game, 0, 'wild', 'waste')[id], 0, 'another side counts its own');
  assert.equal(usageOf(game, 1, 'crown', 'waste')[id], undefined, "another people doesn't have it");
  assert.equal(usageOf(game, 1, 'wild', 'vale')[id], undefined, "another map doesn't have it");
  assert.equal(usageOf(game, 1, 'wild', 'waste', ['vents'])[id], undefined, 'nor a game with its feature off');
  assert.ok(applies(USAGE.find((d) => d.id === id)!, 'wild', 'waste'));
  USAGE.splice(USAGE.findIndex((d) => d.id === id), 1);
});

/** A two-sided game: `a` against `b` (each a people or a pair), won by alliance `w` (null: undecided). */
const g = (a: string[], b: string[], w: number | null, extra: object = {}) => ({ winAlliance: w, sides: [...a.map((f) => ({ faction: f, alliance: 0, ...extra })), ...b.map((f) => ({ faction: f, alliance: 1, ...extra }))] });
const winOf = (r: { winAlliance: number | null }) => r.winAlliance;

test("each people's share of wins pools every game it played, and skips mirrors and undecided games", () => {
  const games = [g(['crown'], ['horn'], 0), g(['horn'], ['crown'], 0), g(['crown'], ['wild'], 1), g(['crown', 'crown'], ['crown', 'horn'], 0), g(['wild'], ['horn'], null)];
  const s = shares(games, winOf);
  assert.deepEqual(s.get('crown'), { wins: 1, n: 3 }, 'the mirror game says nothing about the crown');
  assert.deepEqual(s.get('horn'), { wins: 1, n: 3 });
  assert.deepEqual(s.get('wild'), { wins: 1, n: 1 });
  // far past 58% with enough games is out of band; an even record with enough games is in it
  const lopsided = Array.from({ length: 40 }, (_, i) => g(['crown'], ['horn'], i < 34 ? 0 : 1));
  const b = band(lopsided, winOf);
  assert.equal(b.find((x) => x.faction === 'crown')!.verdict, 'broken');
  const even = Array.from({ length: 400 }, (_, i) => g(['crown'], ['horn'], i % 2));
  assert.equal(band(even, winOf).find((x) => x.faction === 'crown')!.verdict, 'fine');
});

test("a feature's A/B gives each people's share with it on less off, with an interval round the difference", () => {
  const x = diff(30, 40, 20, 40);
  assert.equal(x.d, 0.25);
  assert.ok(x.lo < 0.25 && x.hi > 0.25 && x.lo > 0, 'a 25-point difference over 40 games a side is real');
  const y = diff(21, 40, 19, 40);
  assert.ok(y.lo < 0 && y.hi > 0, 'a 5-point one is not');
  const on = band(Array.from({ length: 40 }, (_, i) => g(['crown'], ['horn'], i < 30 ? 0 : 1)), winOf);
  const off = band(Array.from({ length: 40 }, (_, i) => g(['crown'], ['horn'], i < 20 ? 0 : 1)), winOf);
  const ab: { faction: string; delta: number | null; moved: boolean }[] = abDelta(on, off);
  const crown = ab.find((p) => p.faction === 'crown')!;
  assert.equal(crown.delta, 0.25);
  assert.ok(crown.moved);
  assert.ok(ab.find((p) => p.faction === 'horn')!.delta! < 0);
});

test('mixed teams: every pair meets the same field in the same order, from both sides, peoples alternating seats', () => {
  const fs = ['crown', 'horn', 'wild', 'well', 'rime', 'coin'];
  assert.equal(pairsOf(fs).length, 15);
  assert.equal(fieldOf(fs).length, 21, 'every pair, mirrors included');
  const field = fieldOf(fs);
  const al = [0, 0, 1, 1];
  const a = mixedSides(al, ['crown', 'horn'], field, 0);
  assert.equal(a.pairSide, 0);
  assert.deepEqual(a.sides, ['crown', 'horn', ...field[0]]);
  const b = mixedSides(al, ['crown', 'horn'], field, 1);
  assert.equal(b.pairSide, 1, 'the next game the pair takes the other side');
  assert.deepEqual(b.sides, [...field[0], 'crown', 'horn']);
  // another pair faces the same field at the same game
  assert.deepEqual(mixedSides(al, ['wild', 'rime'], field, 6).sides.slice(2), field[3]);
  // four a side: each team's seats alternate its two peoples
  assert.deepEqual(mixedSides([0, 0, 0, 0, 1, 1, 1, 1], ['crown', 'horn'], field, 0).sides.slice(0, 4), ['crown', 'horn', 'crown', 'horn']);
});

test('income is averaged per people and window, with the spread across peoples', () => {
  const games = [g(['crown'], ['horn'], 0, {}), g(['crown'], ['horn'], 0, {})];
  games[0].sides[0] = { ...games[0].sides[0], income: [100, 200, null] } as never;
  games[0].sides[1] = { ...games[0].sides[1], income: [80, 220, null] } as never;
  games[1].sides[0] = { ...games[1].sides[0], income: [120, 200, 300] } as never;
  games[1].sides[1] = { ...games[1].sides[1], income: [100, 180, 300] } as never;
  const x = income(games, [5, 10, 20]);
  assert.deepEqual(x.byPeople, { crown: [110, 200, 300], horn: [90, 200, 300] });
  assert.equal(x.spread[0], 0.2);
  assert.equal(x.spread[2], 0);
});
