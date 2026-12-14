/**
 * The AI's scenario sims (docs/AI.md, "Measuring it"): AI against AI, and the AI against scripted players
 * (src/core/StyleBot.ts) it must handle without standing idle. One table, read by the Node harness
 * (`tools/ai-report.mjs`), the CI gate (`--quick`) and the watch route (`/?watch=<scenario>`), so what a
 * person watches is the very game the numbers came from.
 *
 * Game i of a scenario cycles the AI through all six peoples; bots play peoples that build plain farms.
 */
import { ALL_FACTIONS, BUILDINGS, buildingDef, unitDef, type BuildingKey, type Faction, type UnitKey } from './core/defs';
import { WONDER } from './core/Wonder';
import type { BotKind } from './core/StyleBot';
import { EXPLOITS, exploitPeople, type ExploitKind } from './core/ExploitBot';
import { counterValue, type Census } from './core/defs';
import type { GameRecord } from './simRecord';
import type { GameSpec, GameResult } from './simCore';
import type { MapId } from './world/maps';
import type { StageKey } from './stages';

export interface Thresholds {
  /** Most idle workers, mean per sample. */
  workers: number;
  /** Largest share of soldier-samples idle over 20 s outside a hold. */
  idleLong: number;
  /** Latest first soldier (minutes). */
  firstSoldier: number;
  /** Most gold banked after minute 8, beyond what's saved for something planned. */
  goldLate: number;
  /** Most aether banked after minute 8, for a people with something to spend it on (sampled while 500 gold beyond the reserve stands beside it, and the Rimeswarm's once its Hivemaw stands: simIdle.ts). */
  aetherLate: number;
  /** Largest share of time at the supply cap. */
  capped: number;
}

/**
 * Aether a side may bank late (mean after minute 8, judged only for peoples with something to spend it on). It sits
 * above goldLate's bar because a castle alone asks 500 and the late roster buys in hundreds; the quick gate's worst
 * side measured about 1200 (docs/factions/free-companies.md, "As built, stage 2").
 */
const AETHER_LATE = 1500;

/** The targets from the brief, with a little room for a single game's noise. */
export const TARGETS: Thresholds = { workers: 1.5, idleLong: 0.05, firstSoldier: 3.5, goldLate: 1200, aetherLate: AETHER_LATE, capped: 0.1 };

export interface Scenario {
  name: string;
  about: string;
  /** Seats: an AI (null) or a bot, and the alliance of each. */
  seats: (BotKind | null)[];
  alliances?: number[];
  map?: MapId;
  /** Seat peoples, game by game: `(i, seat)` gives a seat's people (default: the AI cycles all six, bots the farm peoples). */
  peoples?: (i: number, seat: number) => Faction;
  /** Seats given a finished Wonder at a game minute (GameSpec.wonders). */
  wonders?: { seats: number[]; at: number };
  /**
   * This scenario is where a people's late counters (`after` past the quick gate's 12 minutes) are judged, and only
   * here, in its games that last `after` minutes: a staged start stands in for the minutes, and an unstaged scenario
   * plays enough games that most reach it. No other scenario judges them, so how long a `long` game happens to run
   * can't flip them (docs/AI.md, "Measuring it").
   */
  home?: { people: Faction; after: number };
  /** A situation staged for these seats at a game minute (GameSpec.stage, src/stages.ts): only the setup; the AI's answer is its own. */
  stage?: { key: StageKey; seats: number[]; at: number };
  /** The CI gate's games and length for this scenario (default two of 12 minutes). */
  quick?: { games: number; max: number };
  /** What the AI must do beyond not idling, judged on the result (null: idling only). */
  outcome: ((r: GameResult, ai: number[]) => string | null) | null;
}

// (not the Company of Zeroes: they stake veins rather than raise works, which the bots don't know)
const BOT_PEOPLES: Faction[] = ['crown', 'horn'];
const notBeaten = (r: GameResult, ai: number[]) => (ai.some((t) => r.sides[t].defeated !== null) ? 'an AI was beaten' : null);

const EXPLOIT_ABOUT: Record<ExploitKind, string> = {
  workers: 'a worker rush from the first second',
  towers: 'a tower rush, Briar Wards laid by the hall and its vein',
  snipe: 'riders swing wide round the front for the workers alone',
  exposnipe: 'an army that razes the first expansion, and only that',
  counter: "one unit massed, the hard counter to the AI's main unit (and the adaptation check)",
  harass: 'two squads at once, the home vein and the farthest works',
  race: 'a base race: the army walks at the buildings and never defends',
};

export const SCENARIOS: Scenario[] = [
  {
    name: 'duel',
    about: 'AI against AI on the Vale: its Mending Springs and Fold Doors are judged here (spring.mended, soldiers walking back to mend; doors.through, pushes and raids going by the arches)',
    seats: [null, null],
    // (eight of 22 minutes: over three seed sets spring.mended read 67 to 109 a side-game against its floor of 30 and
    // doors.through 5.5 to 11.4 against 1. At 16 minutes, pushes going by the doors made fewer trips home past the
    // springs, and spring.mended read 27 on one set)
    quick: { games: 8, max: 22 },
    outcome: null,
  },
  {
    name: 'long',
    about: 'every people played 30 minutes against another AI, twice (six duels, each people once on either seat): a bank (gold or aether), a cap or idling that only shows late fails here (late counters are judged in each people\'s home scenario, not here)',
    seats: [null, null],
    peoples: (i, seat) => ALL_FACTIONS[(i + seat * 3) % ALL_FACTIONS.length],
    quick: { games: 6, max: 30 },
    outcome: null,
  },
  {
    name: 'wonder',
    about: 'the Empire gets a Wonder standing at minute 9, its clock running: the AI against it must turn everything on it',
    seats: [null, null],
    wonders: { seats: [0], at: 9 },
    peoples: (i, seat) => (seat === 0 ? 'crown' : ALL_FACTIONS.filter((f) => f !== 'crown')[i % 5]),
    quick: { games: 5, max: 9 + WONDER.hold / 60 + 1 },
    // it gates the response (ai.wonderRaze: the AI turns everything on it); whether an even army breaks a defended
    // Empire within the clock is balance, the Wonder's hold time to tune. tests/wonder-ai proves the razing itself.
    outcome: null,
  },
  {
    name: 'capture',
    about: 'the Gnash press a turtle behind six towers: a Drudge must walk into one the army has broken (drudge.captured; a capture needs a push that breaks a building, about one game in two by minute 18; its games also count toward the Gnash\'s late counters)',
    seats: ['wall', null],
    peoples: (_i, seat) => (seat === 0 ? 'crown' : 'horn'),
    // (sixteen: the late counters are judged only in games that reach minute 20. At eight, runes.laid and boar.struck
    // fell under their floors in about one window in a hundred. At twelve, once soldiers mended at the springs and the
    // Gnash broke the turtle sooner, only four reached it at seed0 100: runes.laid 0.3, against 2.5 and 4.0 at 200 and 300)
    quick: { games: 16, max: 22 },
    home: { people: 'horn', after: 20 },
    outcome: null,
  },
  {
    name: 'commander',
    about: "the Council's Ashlar falls at minute 6 with the Wellhouse Mark III standing: the AI must wake her again once it may, four minutes on (ashlar.rewoken)",
    seats: [null, null],
    stage: { key: 'ashlarFalls', seats: [0], at: 6 },
    peoples: (i, seat) => (seat === 0 ? 'well' : ALL_FACTIONS.filter((f) => f !== 'well')[i % 5]),
    quick: { games: 3, max: 12 },
    outcome: null,
  },
  {
    name: 'hivemaw',
    about: 'the Rimeswarm starts late, its Hivemaw up and a purse in hand at minute 3: its Defrosters, Consume and the Hand come within a 20-minute game (rimelings.consumed, hand.called)',
    seats: [null, null],
    stage: { key: 'late', seats: [0], at: 3 },
    peoples: (i, seat) => (seat === 0 ? 'rime' : ALL_FACTIONS.filter((f) => f !== 'rime')[i % 5]),
    // (each foe twice, 20 minutes: the Hand comes when the favour does, from casts and deaths on the frost, at minute 19
    // in the median game since fights slowed to a front, and the AI calls it that moment (40 games, seed0 100 and 200, to
    // 30 minutes). By 16 minutes 0.2 calls a game, 32 games in 40 none, and a window under the 0.1 floor one time in 25 at
    // ten games, one in 50 at twenty; by 20 minutes 0.8 calls, 15 in 40 none, no window of ten under the floor). Twenty
    // for burrow.dug: Lurchers dig in only once their den stands, so most side-games dig none and a few dig 10-20. With
    // the den third on the list (minute 14 here) a window of ten fell under its floor of 1 one time in ten (0.8 and
    // 0.6 at seed0 100 and 300); with it first, 18 of 27 none and a mean of 9.4, one of twenty one time in 60
    quick: { games: 20, max: 20 },
    home: { people: 'rime', after: 12 },
    outcome: null,
  },
  {
    name: 'council',
    about: 'the Supreme Council starts late, its Wellhouse Mark III up and a purse in hand at minute 3: the Galvanic Colossus and the Fat Golem come within a short game (colossus.laid, claws.crushed, golem.forged)',
    seats: [null, null],
    stage: { key: 'late', seats: [0], at: 3 },
    peoples: (i, seat) => (seat === 0 ? 'well' : ALL_FACTIONS.filter((f) => f !== 'well')[i % 5]),
    quick: { games: 5, max: 16 },
    home: { people: 'well', after: 12 },
    outcome: null,
  },
  {
    name: 'imperious',
    about: 'the Empire starts late, its Town Sentry Imperious and a purse in hand at minute 6: it must lay its Wonder (wonder.laid; in `empire` the Imperious Age comes too late for one in most games)',
    seats: [null, null],
    stage: { key: 'late', seats: [0], at: 6 },
    peoples: (i, seat) => (seat === 0 ? 'crown' : ALL_FACTIONS.filter((f) => f !== 'crown')[i % 5]),
    quick: { games: 4, max: 14 },
    outcome: null,
  },
  {
    name: 'empire',
    about: "the Empire of Ages played 30 minutes against each other people, twice: its late Ages, Longbowmen, relics, hymns, the bell and a Wonder are judged here (a long game where the Council beats it by minute 20 never reaches them)",
    seats: [null, null],
    peoples: (i, seat) => (seat === 0 ? 'crown' : ALL_FACTIONS.filter((f) => f !== 'crown')[i % 5]),
    // (each foe three times: at ten, hymn.turned and bell.rung, none in half the games, fell short in one window in 30)
    quick: { games: 15, max: 30 },
    // (seven of the ten last 25 minutes; few reach 30, which a win a minute early would take from the count)
    home: { people: 'crown', after: 25 },
    outcome: null,
  },
  {
    name: 'company',
    about: 'the Company of Zeroes starts late, its top tier up and a purse in hand at minute 3: its Contract, call-ins, guns, petards, drakes and Nell come within a short game, judged here',
    seats: [null, null],
    stage: { key: 'late', seats: [0], at: 3 },
    peoples: (i, seat) => (seat === 0 ? 'coin' : ALL_FACTIONS.filter((f) => f !== 'coin')[i % 5]),
    // (each foe twice, for 20 minutes: in 16, the men bought back at a Tallyman (1.7 a game) and the petards (1.6)
    // fell under their floors in one window of four in ten; in 20 they come 4.8 and 2.2, and hold in every one). Twenty
    // games for foes.pinned, a pin in two games of five (src/core/Company.ts)
    quick: { games: 20, max: 20 },
    home: { people: 'coin', after: 12 },
    outcome: null,
  },
  {
    name: 'elms',
    about: 'the Night Elms start late, their top tier up and a purse in hand at minute 3: ancients, bears, Detonate, the Priestess and Starfell come within a short game, judged here',
    seats: [null, null],
    stage: { key: 'late', seats: [0], at: 3 },
    peoples: (i, seat) => (seat === 0 ? 'wild' : ALL_FACTIONS.filter((f) => f !== 'wild')[i % 5]),
    // (each foe twice: at four, starfell.warden, none in more than half the games, fell short in one window in eight)
    quick: { games: 10, max: 16 },
    home: { people: 'wild', after: 12 },
    outcome: null,
  },
  {
    name: 'winter',
    about: "AI against AI on the Winterfold: its Watching Stones, Rockfalls, Bright Seams and frozen mere are judged here (stones.held, rocks.broken, seams.mined, mere.crossed), the only scenario that plays the map",
    seats: [null, null],
    map: 'winter',
    // (a Rockfall is broken about once in three side-games: 12 of them left rocks.broken on its floor by chance alone,
    // as six seed sets showed, 0.1 to 0.6; 48 hold it there to within about a tenth)
    quick: { games: 24, max: 22 },
    outcome: null,
  },
  { name: 'turtle', about: 'a turtle behind six towers that never attacks: the AI must keep pressing it', seats: ['turtle', null], outcome: notBeaten },
  { name: 'wall', about: 'a turtle that walls in its base, home vein included', seats: ['wall', null], outcome: notBeaten },
  {
    name: 'besieged',
    about: "a warband the home guard can't match lands behind the Night Elms' hall at minute 8: their ancients uproot to meet it (ancients.uprooted, judged here)",
    seats: [null, null],
    stage: { key: 'besieged', seats: [0], at: 8 },
    peoples: (i, seat) => (seat === 0 ? 'wild' : ALL_FACTIONS.filter((f) => f !== 'wild')[i % 5]),
    quick: { games: 10, max: 12 },
    outcome: null,
  },
  { name: 'rush', about: 'two barracks and every soldier at the AI from minute 2.5, again and again: the AI must hold', seats: ['rush', null], outcome: notBeaten },
  { name: 'expand', about: 'a fast expander with a token army: the AI should punish it', seats: ['expand', null], outcome: notBeaten },
  // the exploiters (src/core/ExploitBot.ts; tools/verify-ai/exploit.mjs judges the AI's win rate against each, Hard and Normal)
  ...EXPLOITS.map(
    (k): Scenario => ({ name: `x-${k}`, about: `exploiter: ${EXPLOIT_ABOUT[k]}`, seats: [k, null], peoples: (i, seat) => (seat === 0 ? exploitPeople(k) : ALL_FACTIONS[i % ALL_FACTIONS.length]), outcome: notBeaten }),
  ),
  { name: '2v2', about: 'two against two, the AI with a human-like (scripted) ally', seats: [null, 'script', null, null], alliances: [0, 0, 1, 1], outcome: null },
  { name: 'ffa', about: 'four AIs, each for itself, on the Crowned Ring', seats: [null, null, null, null], map: 'ring', outcome: null },
  {
    name: 'hollowcrown',
    about: 'AI against AI on Hollowcrown: its Hireling Posts are judged here (posts.hired, a band hired by a soldier passing a post), the only scenario that plays the map',
    seats: [null, null],
    map: 'crown',
    // (eight of 22 minutes: a band every 150 s at most, and 500 gold spare first: posts.hired read 1.5 to 2.3 a
    // side-game over three seed sets against its floor of 1, and 0.8 to 1.3 at 16 minutes)
    quick: { games: 8, max: 22 },
    outcome: null,
  },
  {
    name: 'muster',
    about: 'four AIs against four on the Tithefields: from the harvest (minute 7) an alliance holding fewer Muster Stones bleeds Resolve and is beaten at none, so the AI must take and hold them (muster.held, judged here)',
    seats: [null, null, null, null, null, null, null, null],
    alliances: [0, 0, 0, 0, 1, 1, 1, 1],
    map: 'tithe',
    quick: { games: 10, max: 20 },
    outcome: null,
  },
  {
    name: 'altars',
    about: "four AIs, each for itself, on the Crowned Ring for 20 minutes: a minute stood alone by the Wayside Altars earns a side its Favour, so the AI must hold one and call it (altars.earned, judged here)",
    seats: [null, null, null, null],
    map: 'ring',
    quick: { games: 6, max: 20 },
    outcome: null,
  },
  {
    name: 'moot',
    about: "two AIs against two on the Moot for 20 minutes: a Relic Shrine held while its relic rests there lets its holder's units see farther, and an Empire's Monk lifts the relic for its gold, so the AI must stand by one (shrines.held, judged here; flocks.paid, market.gold and boars.slain too: the army clears a Boar Wallow in reach as it does a guarded vein)",
    seats: [null, null, null, null],
    alliances: [0, 0, 1, 1],
    map: 'moot',
    // (eighteen: the Moot's feature counters are judged on these games alone, and over six fire.through swung from 18
    // to 113 on one build against its floor of 20)
    quick: { games: 18, max: 20 },
    outcome: null,
  },
  { name: '3v3', about: 'three AIs against three on the Mirefields', seats: [null, null, null, null, null, null], alliances: [0, 0, 0, 1, 1, 1], map: 'mire', outcome: null },
];


/**
 * The adaptation check (docs/AI.md, "How to verify"): the counter bot masses the hard counter to the AI's main unit;
 * from when its eighth is out (`t0`, its queue time plus 25 s of training), does the AI shift its production toward
 * an answer (a unit of its own that fares better against that counter than its main unit does) within `within`
 * game minutes? `shift` is the answers' share of the AI's production (by cost) in that window less their share in
 * the as long before it. Null when the bot never massed eight, or the AI has no better answer among what it trained.
 */
export function adaptation(sides: { faction: Faction }[], rec: GameRecord, ai: number, bot: number, within = 3) {
  const botTrain = rec.sides[bot].train;
  const tally = new Map<string, number[]>();
  for (const [m, k] of botTrain) (tally.get(k) ?? tally.set(k, []).get(k)!).push(m);
  const counter = [...tally].sort((a, b) => b[1].length - a[1].length)[0];
  if (!counter || counter[1].length < 8) return null;
  const t0 = counter[1][7] + 25 / 60;
  const cdef = unitDef(sides[bot].faction, counter[0] as UnitKey);
  const census: Census = { armour: { light: 0, mail: 0, plate: 0, fortified: 0 }, damage: { blade: 0, pierce: 0, siege: 0, ley: 0 } };
  census.armour[cdef.armourClass] = 1;
  census.damage[cdef.damageKind] = 1;
  const f = sides[ai].faction;
  const cost = (k: string) => {
    const d = unitDef(f, k as UnitKey);
    return d.cost.gold + d.cost.oil;
  };
  const made = rec.sides[ai].train.filter(([, k]) => k !== 'worker' && unitDef(f, k as UnitKey).basic + unitDef(f, k as UnitKey).piercing > 0);
  const before = made.filter(([m]) => m >= t0 - within && m < t0);
  const by = new Map<string, number>();
  for (const [, k] of before) by.set(k, (by.get(k) ?? 0) + cost(k));
  const main = [...by].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!main) return null;
  const value = (k: string) => counterValue(unitDef(f, k as UnitKey), census);
  const answers = [...new Set(made.map(([, k]) => k))].filter((k) => value(k) > value(main) * 1.05);
  if (!answers.length) return { t0, counter: counter[0], main, answers, before: 0, after: 0, shift: null };
  const share = (xs: [number, string][]) => {
    const all = xs.reduce((n, [, k]) => n + cost(k), 0);
    return all ? xs.filter(([, k]) => answers.includes(k)).reduce((n, [, k]) => n + cost(k), 0) / all : 0;
  };
  const after = made.filter(([m]) => m >= t0 && m < t0 + within);
  const r2 = (x: number) => Math.round(x * 100) / 100;
  return { t0: r2(t0), counter: counter[0], main, answers, before: r2(share(before)), after: r2(share(after)), shift: r2(share(after) - share(before)) };
}

export const scenario = (name: string) => SCENARIOS.find((s) => s.name === name) ?? null;

/** Counters judged in every game long enough; past this many minutes, a people's counter is judged in its home scenario. */
export const LATE = 12;

/** Where a counter is judged, if only in one scenario: its own, or its people's home for a late one (and from what minute). */
export function homeOf(d: { people?: Faction; after?: number; scenario?: string }): { name: string; after: number } | null {
  if (d.scenario) return { name: d.scenario, after: d.after ?? 0 };
  if (!d.people || (d.after ?? 0) <= LATE) return null;
  const h = SCENARIOS.find((s) => s.home?.people === d.people);
  // (from the counter's own minute when that comes first: the Monks' turns land in games ending at minutes 22 to 25,
  // and judged from 25 hymn.turned sat on its floor over a handful of games)
  return h ? { name: h.name, after: Math.min(h.home!.after, d.after!) } : null;
}

/** The seats the AI plays in a scenario. */
export const aiSeats = (s: Scenario) => s.seats.flatMap((b, i) => (b ? [] : [i]));

/** Game i of a scenario. */
export function scenarioSpec(s: Scenario, i: number, seed0: number, maxMin: number, difficulty: GameSpec['difficulties'][number] = 'normal', extra: Partial<GameSpec> = {}): GameSpec {
  let k = 0;
  const sides = s.seats.map((b, seat) => (s.peoples ? s.peoples(i, seat) : b ? BOT_PEOPLES[(i + seat) % BOT_PEOPLES.length] : ALL_FACTIONS[(i + 2 * k++) % ALL_FACTIONS.length]));
  return {
    index: i,
    seed: (seed0 + i) >>> 0,
    sides,
    difficulties: s.seats.map(() => difficulty),
    ...(s.alliances ? { alliances: s.alliances } : {}),
    ...(s.seats.some(Boolean) ? { bots: s.seats } : {}),
    ...(s.map ? { map: s.map } : {}),
    ...(s.wonders ? { wonders: s.wonders } : {}),
    ...(s.stage ? { stage: s.stage } : {}),
    maxMin,
    idle: true,
    ...extra,
  };
}

/** What failed for one AI side of a finished game against the thresholds (empty: it passed). */
export function judge(r: GameResult, seat: number, t: Thresholds = TARGETS): string[] {
  const x = r.sides[seat].idle;
  if (!x) return ['no idle report'];
  const out: string[] = [];
  if (x.workers > t.workers) out.push(`idle workers ${x.workers} > ${t.workers}`);
  if (x.idleLong > t.idleLong) out.push(`soldiers idle over 20 s ${Math.round(x.idleLong * 100)}% > ${Math.round(t.idleLong * 100)}%`);
  if (x.firstSoldier === null || x.firstSoldier > t.firstSoldier) out.push(`first soldier ${x.firstSoldier ?? 'never'} > ${t.firstSoldier} min`);
  // (every people: the Council refines its gold, so none has an excuse to bank)
  if (r.minutes > 9 && x.goldLate > t.goldLate) out.push(`gold banked ${x.goldLate} > ${t.goldLate}`);
  if (r.minutes > 9 && x.aetherLate !== null && x.aetherLate > t.aetherLate) out.push(`aether banked ${x.aetherLate} > ${t.aetherLate}`);
  if (x.capped > t.capped) out.push(`supply-capped ${Math.round(x.capped * 100)}% > ${Math.round(t.capped * 100)}%`);
  return out;
}

/** Every champion and ultimate (a hero) each people can raise: the mechanics the gate expects a usage counter to name. */
export function championsByPeople(): { people: Faction; unit: UnitKey }[] {
  const out: { people: Faction; unit: UnitKey }[] = [];
  for (const f of ALL_FACTIONS)
    for (const k of Object.keys(BUILDINGS) as BuildingKey[])
      for (const u of buildingDef(f, k).trains ?? [])
        if (unitDef(f, u).hero && !out.some((x) => x.people === f && x.unit === u)) out.push({ people: f, unit: u });
  return out;
}
