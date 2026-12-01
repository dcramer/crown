/**
 * Determinism check: `/?determinism=<minutes>` (default 5) plays the same game twice and compares
 * state hashes every second of game time. `tools/determinism.mjs` runs it in headless Chromium.
 *
 * 1. **Command log.** Two scripted players (src/core/ScriptBot.ts; the Lionguard against the Thornwild,
 *    so concealment is in play) play a lockstep-mode game through commands only, and every command is
 *    recorded with its frame. A second game on the same seed is then driven by the log alone, as the
 *    *other* player (localTeam 1), the way the other machine in a networked match is. Any difference
 *    means the sim is not a function of (seed, commands).
 *    The same again with four sides on the ring map (src/world/realm.ts), replayed as side 2.
 *    And a staged fight where hiding matters (Thornwild in a wood, soldiers marching in), played once as
 *    each side: detection asked about by render code must never change what the sim decides.
 *    And the Wellwrought grid: a barracks powered only through a conduit, training, while soldiers cut
 *    the conduit and a Tender raises it again (with Ashlar calling the storm and a wrought being mended),
 *    played once as each side.
 * 2. **AI vs AI.** The single-player AI on both sides, twice on one seed and for twice as long: the AI
 *    and everything it reaches draw from the seeded stream too.
 * 3. **Headless vs drawn.** The same AI game with `headless: false`: skipping effects, terrain painting
 *    and animation (`GameOptions.headless`) must not move the sim.
 *
 * `seed=<n>` picks the seed. The result is left on `window.determinismResult`, and each check's full hash
 * sequence on `window.determinismHashes`, so runs in different browser engines can be compared.
 */
import { Game, type GameOptions } from './core/Game';
import { ScriptBot } from './core/ScriptBot';
import { moveCmd, orderCmd, type Stamped } from './core/Commands';
import { Building } from './entities/Building';
import { chained } from './core/Well';
import type { Unit } from './entities/Unit';
import { tc } from './world/GameMap';
import type { Team } from './core/defs';
import { ALL_FACTIONS, type Faction } from './core/defs';

interface Run {
  hashes: number[];
  units: number;
  dead: number;
  commands: number;
  ms: number;
}

export interface DeterminismResult {
  ok: boolean;
  seed: number;
  minutes: number;
  checks: { name: string; ok: boolean; frames: number; firstMismatch: number | null; a: Run; b: Run }[];
}

const HASH_EVERY = 60;

async function play(host: HTMLElement, opts: GameOptions, frames: number, drive: (g: Game) => void, record: boolean, status: (s: string) => void, setup?: (g: Game) => void): Promise<Run & { log: Stamped[] }> {
  const t0 = performance.now();
  const g = new Game(host, { headless: true, ...opts });
  setup?.(g);
  if (record) g.commandLog = [];
  const hashes: number[] = [];
  let dead = 0;
  const count = g.onDeath.bind(g);
  g.onDeath = (e, k) => {
    dead++;
    count(e, k);
  };
  while (g.frameNo < frames) {
    drive(g);
    g.step();
    if (g.frameNo % HASH_EVERY === 0) hashes.push(g.stateHash());
    if (g.frameNo % 1800 === 0) {
      status(`${Math.floor(g.frameNo / 3600)}:${String(Math.floor((g.frameNo / 60) % 60)).padStart(2, '0')}`);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  const units = g.entities.filter((e) => e.kind === 'unit' && !e.dead).length;
  const log = (g.commandLog ?? []).map((c) => ({ f: c.f, t: c.t, c: c.c }));
  g.dispose();
  return { hashes, units, dead, commands: log.length, ms: Math.round(performance.now() - t0), log };
}

/** Every check's full hash sequence, for comparing engines (tools/determinism.mjs --engines). */
const sequences: Record<string, number[]> = {};
const compare = (name: string, a: Run, b: Run) => {
  sequences[name] = a.hashes;
  let first: number | null = null;
  const n = Math.max(a.hashes.length, b.hashes.length);
  for (let i = 0; i < n; i++)
    if (a.hashes[i] !== b.hashes[i]) {
      first = (i + 1) * HASH_EVERY;
      break;
    }
  return { name, ok: first === null && a.hashes.length > 0, frames: a.hashes.length * HASH_EVERY, firstMismatch: first, a: strip(a), b: strip(b) };
};
const strip = (r: Run): Run => ({ hashes: r.hashes.slice(-3), units: r.units, dead: r.dead, commands: r.commands, ms: r.ms });

export async function runDeterminism(app: HTMLElement, params: URLSearchParams) {
  const minutes = Math.max(0.5, Number(params.get('determinism')) || 5);
  const seed = Number(params.get('seed')) || 12345;
  const frames = Math.round(minutes * 60 * 60);
  app.innerHTML = `<div class="sim"><h1>Determinism check</h1><p class="sim-sub">seed ${seed} · ${minutes} min of game time per run</p><div class="sim-progress"></div><pre class="sim-report"></pre></div>`;
  const progress = app.querySelector<HTMLElement>('.sim-progress')!;
  const report = app.querySelector<HTMLElement>('.sim-report')!;
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;width:320px;height:200px;left:-10000px;top:0;overflow:hidden';
  document.body.appendChild(host);
  const say = (what: string) => (s: string) => (progress.textContent = `${what} · ${s}`);

  // the Thornwild on one side, so concealment and detection are in play
  const online: GameOptions = { faction: 'crown', enemyFaction: 'wild', difficulty: 'normal', spectate: false, online: true, seed };
  // 1: scripted players through commands, then the log alone
  const bots = [new ScriptBot(0, seed), new ScriptBot(1, seed)];
  const recorded = await play(host, online, frames, (g) => bots.forEach((b) => b.update(g, (c) => g.apply(b.team, c))), true, say('command log: recording'));
  const byFrame = new Map<number, Stamped[]>();
  for (const s of recorded.log) byFrame.get(s.f)?.push(s) ?? byFrame.set(s.f, [s]);
  // replayed as the other player sees it: anything the sim decides from this machine's own view (fog, FX
  // gating, a cache filled by a render-side query) shows up as a mismatch
  const replayed = await play(host, { ...online, localTeam: 1 }, frames, (g) => byFrame.get(g.frameNo)?.forEach((s) => g.apply(s.t, s.c)), false, say('command log: replaying'));
  // 1b: the same with four sides on the ring map
  const four: GameOptions = { ...online, sides: ['crown', 'horn', 'wild', 'wild'] };
  const bots4 = [0, 1, 2, 3].map((t) => new ScriptBot(t as Team, seed));
  const rec4 = await play(host, four, frames, (g) => bots4.forEach((b) => b.update(g, (c) => g.apply(b.team, c))), true, say('four sides: recording'));
  const byFrame4 = new Map<number, Stamped[]>();
  for (const s of rec4.log) byFrame4.get(s.f)?.push(s) ?? byFrame4.set(s.f, [s]);
  const rep4 = await play(host, { ...four, localTeam: 2 }, frames, (g) => byFrame4.get(g.frameNo)?.forEach((s) => g.apply(s.t, s.c)), false, say('four sides: replaying'));
  // 1c: a staged fight where hiding matters: Thornwild archers and Briarkin wait in a wood, Lionguard soldiers
  // march in. Both runs stage it alike; one watches as side 0, the other as side 1.
  const ambush = (g: Game) => {
    const m = g.map;
    // the wooded tile nearest the middle with open ground to its west
    let best: [number, number] | null = null;
    for (let r = 0; r < 100 && !best; r++)
      for (let k = 0; k < 8 * Math.max(1, r) && !best; k++) {
        const a = (k / (8 * Math.max(1, r))) * Math.PI * 2;
        const tx = Math.round(128 + Math.cos(a) * r),
          tz = Math.round(128 + Math.sin(a) * r);
        let woods = 0;
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (m.hasTree(tx + dx, tz + dz)) woods++;
        if (woods >= 18 && m.landFree(tx - 8, tz)) best = [tx, tz];
      }
    if (!best) return;
    const [tx, tz] = best;
    for (let i = 0; i < 10; i++) g.spawnUnit(i % 2 ? 'ranged' : 'melee', 1, 'wild', tc(tx + (i % 5) - 2), tc(tz + Math.floor(i / 5) - 1));
    for (let i = 0; i < 12; i++) g.spawnUnit(i % 3 ? 'melee' : 'ranged', 0, 'crown', tc(tx - 10 + (i % 4)), tc(tz + Math.floor(i / 4) - 1));
  };
  const charge = (g: Game) => {
    if (g.frameNo !== 30) return;
    const mine = g.players[0].units.filter((u) => !u.dead && !u.isWorker && u.def.basic + u.def.piercing > 0);
    const foe = g.players[1].units.find((u) => !u.dead && u.faction === 'wild' && !u.isWorker);
    if (foe) g.apply(0, moveCmd(mine, foe.pos.x + 6, foe.pos.z, 'attackMove'));
  };
  const fight = Math.min(frames, 2 * 3600);
  const amb0 = await play(host, online, fight, charge, false, say('ambush: as side 0'), ambush);
  const amb1 = await play(host, { ...online, localTeam: 1 }, fight, charge, false, say('ambush: as side 1'), ambush);
  // 1d: the Wellwrought grid cut mid-production. Both runs stage it alike; one watches as side 0, the other as side 1.
  const wellOpts: GameOptions = { ...online, faction: 'well', enemyFaction: 'crown' };
  const grid = gridStage();
  const grid0 = await play(host, wellOpts, fight, grid.drive, false, say('grid: as side 0'), grid.setup);
  const grid1 = await play(host, { ...wellOpts, localTeam: 1 }, fight, grid.drive, false, say('grid: as side 1'), grid.setup);
  // 2: the AI on both sides, twice
  // `f`/`e` pick the AI-vs-AI peoples (default Tuskborn vs Lionguard), e.g. `&f=wild&e=crown`
  const pickF = (k: string, d: Faction) => (ALL_FACTIONS.includes(params.get(k) as Faction) ? (params.get(k) as Faction) : d);
  const ai: GameOptions = { faction: pickF('f', 'horn'), enemyFaction: pickF('e', 'crown'), difficulty: 'hard', spectate: true, seed };
  // the AIs take longer to come to blows, so they get twice as long
  const ai1 = await play(host, ai, frames * 2, () => {}, false, say('AI vs AI: first'));
  const ai2 = await play(host, ai, frames * 2, () => {}, false, say('AI vs AI: second'));
  // 3: headless (no effects, terrain painting or animation) must not change the sim
  const drawn = await play(host, { ...ai, headless: false }, frames * 2, () => {}, false, say('AI vs AI: drawn'));
  host.remove();

  const checks = [compare('command log replay', recorded, replayed), compare('command log replay, four sides', rec4, rep4), compare('Thornwild ambush, either side watching', amb0, amb1), compare('Wellwrought grid cut mid-production, either side watching', grid0, grid1), compare('AI vs AI', ai1, ai2), compare('headless vs drawn', ai1, drawn)];
  const result: DeterminismResult = { ok: checks.every((c) => c.ok), seed, minutes, checks };
  Object.assign(window, { determinismHashes: sequences });
  (window as unknown as { determinismResult: DeterminismResult }).determinismResult = result;
  progress.textContent = result.ok ? 'PASS' : 'FAIL';
  report.textContent = JSON.stringify(result, null, 2);
  console.log('determinismResult', JSON.stringify(result));
}

/**
 * The staged grid fight (check 1d): a conduit out from the Wellhouse powers a barracks the hall can't
 * reach; it trains while Lionguard knights cut the conduit (production pauses), then a Tender raises
 * the conduit again (it resumes). Ashlar calls the storm early, and a hurt Pier Guard is mended.
 */
function gridStage() {
  let conduit: Building | null = null;
  let spot: [number, number] = [0, 0];
  let barracks: Building | null = null;
  let knights: Unit[] = [];
  const free = (g: Game, key: 'conduit' | 'barracks', tx: number, tz: number) => g.canPlace(0, key, tx, tz);
  const setup = (g: Game) => {
    conduit = barracks = null;
    knights = [];
    const p = g.players[0];
    p.gold = p.oil = 20000;
    const hall = p.buildings.find((b) => b.key === 'hall')!;
    // a live conduit toward the middle, and a barracks in its reach that the hall can't reach
    const gap2 = (a: Building, bx: number, bz: number, bs: number) => {
      const gx = Math.max(bx - (a.tx + a.size), a.tx - (bx + bs), 0),
        gz = Math.max(bz - (a.tz + a.size), a.tz - (bz + bs), 0);
      return gx * gx + gz * gz;
    };
    const dx = Math.sign(128 - hall.tx),
      dz = Math.sign(128 - hall.tz);
    for (let r = 5; r < 12 && !barracks; r++) {
      const tx = hall.tx + 2 + dx * r,
        tz = hall.tz + 2 + dz * r;
      if (!free(g, 'conduit', tx, tz) || !chained(g, 0, tx, tz)) continue;
      conduit = g.spawnBuilding('conduit', 0, 'well', tx, tz, true);
      spot = [tx, tz];
      for (let j = -7; j <= 7 && !barracks; j++)
        for (let i = -7; i <= 7 && !barracks; i++) {
          const bx = tx + i,
            bz = tz + j;
          if (gap2(hall, bx, bz, 3) > 49 && g.canPlace(0, 'barracks', bx, bz)) barracks = g.spawnBuilding('barracks', 0, 'well', bx, bz, true);
        }
      if (!barracks) {
        conduit.damage(conduit.hp + 1, null);
        conduit = null;
      }
    }
    if (!conduit || !barracks) return;
    knights = [0, 1, 2, 3, 4].map((i) => g.spawnUnit('cavalry', 1, 'crown', conduit!.cx + 8 + i, conduit!.cz + 6));
    const guard = g.spawnUnit('melee', 0, 'well', hall.cx + 6, hall.cz + 10);
    guard.hp = 40;
  };
  const drive = (g: Game) => {
    if (!conduit || !barracks) return;
    const p = g.players[0];
    const f = g.frameNo;
    if (f === 10) for (let i = 0; i < 4; i++) g.apply(0, { k: 'queue', b: barracks.id, kind: 'unit', key: 'melee' });
    const ashlar = p.units.find((u) => u.key === 'councillor');
    if (f === 20 && ashlar) g.apply(0, orderCmd([ashlar], { type: 'cast', spell: 'callstorm', x: ashlar.pos.x, z: ashlar.pos.z }));
    const tender = p.units.find((u) => u.key === 'worker' && !u.dead && !u.hidden);
    const hurt = p.units.find((u) => u.key === 'melee' && u.hp < u.maxHp);
    if (f === 40 && tender && hurt) g.apply(0, orderCmd([tender], { type: 'mend', target: hurt }));
    // the knights ride in and cut the conduit while the barracks is training
    if (f === 600) g.apply(1, orderCmd(knights.filter((k) => !k.dead), { type: 'attack', target: conduit }));
    // and once they have moved on, a Tender raises it again
    if (f === 2400) {
      g.apply(1, moveCmd(knights.filter((k) => !k.dead), conduit.cx + 60, conduit.cz, 'move'));
      const t = p.units.find((u) => u.key === 'worker' && !u.dead && !u.hidden && u.order.type === 'idle') ?? tender;
      if (t) g.apply(0, orderCmd([t], { type: 'build', key: 'conduit', tx: spot[0], tz: spot[1] }));
    }
  };
  return { setup, drive };
}
