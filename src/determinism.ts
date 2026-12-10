/**
 * Determinism check: `/?determinism=<minutes>` (default 5) plays the same game twice and compares
 * state hashes every second of game time. `tools/determinism.mjs` runs it in headless Chromium.
 *
 * 1. **Command log.** Two scripted players (src/core/ScriptBot.ts; the Lionguard against the Thornwild,
 *    so concealment is in play) play a lockstep-mode game through commands only, and every command is
 *    recorded with its frame. A second game on the same seed is then driven by the log alone, as the
 *    *other* player (localTeam 1), the way the other machine in a networked match is. Any difference
 *    means the sim is not a function of (seed, commands).
 *    The same again with four sides on the ring map (src/world/realm.ts), replayed as side 2, and two
 *    against two there (alliances), replayed as side 3.
 *    And a staged fight where hiding matters (Thornwild in a wood, soldiers marching in), played once as
 *    each side: detection asked about by render code must never change what the sim decides.
 *    And the Wellwrought grid: a barracks powered only through a conduit, training, while soldiers cut
 *    the conduit and a Tender raises it again (with Ashlar calling the storm and a wrought being mended);
 *    then Ashlar falls, shatters and puts the whole grid out for 90 s. Played once as each side.
 *    And a Company of Zeroes skirmish (squads, a stake planted, bounty and chevrons, Retreat, a camp packed up
 *    and set up again, a Siege Contract's barrage, a Ribald Gun pinning, a priced foe, a Powder Cart's barrage, a
 *    petard, a drake's strafe, reinforcements held), played once as each side.
 *    And veins running dry (src/determinismVeins.ts), played once as each side.
 *    And the Rimebound at home (rime spread, chill and Frozen, a whiteout, Long Winter), likewise as each side.
 * 2. **AI vs AI.** The single-player AI on both sides, twice on one seed and for twice as long: the AI
 *    and everything it reaches draw from the seeded stream too.
 * 2b. **Single-player replay.** A scripted player against the AI, recorded, then replayed from its log as
 *    a replay (src/replay/) watched through the AI's sight, drawn, a frame every few steps: the sim keeps
 *    the player's own fog (it picks their soldiers' targets) whatever the viewer draws, and drawing a frame
 *    (which snaps sprites to the pixel grid) must not move a shot's start.
 * 3. **Headless vs drawn.** The same AI game with `headless: false`, drawing a frame every few steps:
 *    skipping effects, terrain painting and animation (`GameOptions.headless`) must not move the sim.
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
import { ALL_FACTIONS, isSeat, type Faction } from './core/defs';
import { dhypot } from './core/dmath';
import { driveHomages, stageHomages } from './determinismHomages';
import { altarStage, fireStage, leanStage, shiftStage, thinStage, ventStage, wargStage, wispStage } from './determinismMaps';
import { largeCases } from './determinismLarge';
import { veinStage } from './determinismVeins';
import { gnashStage } from './determinismGnash';
import { recordGame } from './simRecord';
import { traceGame } from './simTrace';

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
/**
 * Drawing must hand the sim back exactly what it found: every entity where it was (a shot once left from a
 * model's muzzle, so a root left snapped to the pixel grid made machines that draw at different rates drift,
 * rarely and late; 9addae8). Every drawn frame below checks it, which catches that whole class of bug cheaply,
 * where comparing hashes would need many minutes of drawing to see the drift.
 */
const drawLeaks = { frames: 0, first: null as number | null, what: '' };
function drawChecked(g: Game) {
  const before = g.entities.map((e) => [e, e.pos.x, e.pos.y, e.pos.z] as const);
  g.frame(Game.STEP);
  drawLeaks.frames++;
  if (drawLeaks.first !== null) return;
  for (const [e, x, y, z] of before) {
    const p = e.pos;
    if (p.x !== x || p.y !== y || p.z !== z) {
      drawLeaks.first = g.frameNo;
      drawLeaks.what = `${e.kind} ${e.id} moved from ${x},${y},${z} to ${p.x},${p.y},${p.z}`;
      console.error(`[determinism] drawing moved an entity at frame ${g.frameNo}: ${drawLeaks.what}`);
      return;
    }
  }
}
/** A drawn run draws a frame every `n` steps, as the frame loop does between them (sparingly: drawing is slow in CI). */
const drawEvery = (n: number) => (g: Game) => g.frameNo % n === 3 && drawChecked(g);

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
  // 1b': two against two on the ring: allies share sight, leave each other alone and take villages together
  const twos: GameOptions = { ...online, sides: ['crown', 'wild', 'horn', 'wild'], alliances: [0, 1, 0, 1] };
  const botsT = [0, 1, 2, 3].map((t) => new ScriptBot(t as Team, seed + 1));
  const recT = await play(host, twos, frames, (g) => botsT.forEach((b) => b.update(g, (c) => g.apply(b.team, c))), true, say('two against two: recording'));
  const byFrameT = new Map<number, Stamped[]>();
  for (const s of recT.log) byFrameT.get(s.f)?.push(s) ?? byFrameT.set(s.f, [s]);
  const repT = await play(host, { ...twos, localTeam: 3 }, frames, (g) => byFrameT.get(g.frameNo)?.forEach((s) => g.apply(s.t, s.c)), false, say('two against two: replaying'));
  // 1b'': the same log with every side pinging through it: a ping is presentation only (src/ui/Pings.ts)
  const pingT = await play(host, { ...twos, localTeam: 0 }, frames, (g) => {
    byFrameT.get(g.frameNo)?.forEach((s) => g.apply(s.t, s.c));
    if (g.frameNo % 240 === 7) for (const t of [0, 1, 2, 3] as Team[]) g.apply(t, { k: 'ping', x: 60 + t * 40, z: 128 });
  }, false, say('two against two: with pings'));
  // 1c: a staged fight at night where hiding matters: Night Elm sentinels and druids wait in a wood and in
  // Shademeld on open ground, Lionguard soldiers march in. A Moonwell mends them, a Whisp rests in the trees and
  // another detonates among a magus's escort, the Ancient of Woes uproots and roots again, the Priestess calls
  // Starfell, a hurt Gaunt eats a tree and two Hauntresses' glaives leap through the marchers. Two druids take bear
  // shape (a Tree of Aches stands) and one shifts back; a Hippogriff meets a Skyhawk overhead. Both runs stage it
  // alike; one watches as side 0, the other as side 1.
  const ambush = (g: Game) => {
    g.time = Game.DAY.day + Game.DAY.dusk + 2;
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
    // in Shademeld on the open ground to the wood's south, a Moonwell behind them, a Whisp in the trees
    for (let i = 0; i < 4; i++) g.spawnUnit('ranged', 1, 'wild', tc(tx - 4 + i), tc(tz + 6)).hp = 30;
    const place = (k: 'farm' | 'barracks' | 'keep', x: number, z: number) => {
      for (let r = 0; r < 10; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (g.canPlace(1, k, x + dx, z + dz)) return void g.spawnBuilding(k, 1, 'wild', x + dx, z + dz, true);
    };
    place('farm', tx, tz + 9);
    g.spawnUnit('worker', 1, 'wild', tc(tx + 1), tc(tz + 1));
    // a magus with the marchers, and a Whisp that walks out to meet him
    g.spawnUnit('caster', 0, 'crown', tc(tx - 9), tc(tz)).mana = 200;
    g.spawnUnit('worker', 1, 'wild', tc(tx - 3), tc(tz - 3));
    // the Priestess behind the wood, an Ancient of Woes to uproot, and a hurt Gaunt at the wood's edge
    g.spawnUnit('priestess', 1, 'wild', tc(tx + 4), tc(tz)).mana = 200;
    place('barracks', tx + 10, tz - 6);
    // two Hauntresses at the wood's north edge: their glaives leap from foe to foe
    for (let i = 0; i < 2; i++) g.spawnUnit('cavalry', 1, 'wild', tc(tx - 3 + i * 2), tc(tz - 4));
    const st = g.spawnUnit('siege', 1, 'wild', tc(tx + 3), tc(tz + 3));
    st.mana = 100;
    st.hp = st.maxHp * 0.4;
    place('keep', tx + 14, tz + 4);
    g.spawnUnit('air', 1, 'wild', tc(tx + 2), tc(tz - 6));
    g.spawnUnit('air', 0, 'crown', tc(tx - 6), tc(tz - 6));
  };
  const charge = (g: Game) => {
    const elms = g.players[1];
    const priestess = elms.units.find((u) => !u.dead && u.key === 'priestess'),
      stone = elms.units.find((u) => !u.dead && u.key === 'siege'),
      magus = g.players[0].units.find((u) => !u.dead && u.key === 'caster'),
      whisp = elms.units.filter((u) => !u.dead && u.isWorker)[1],
      lodge = elms.buildings.find((b) => !b.dead && b.key === 'barracks'),
      ancient = elms.units.find((u) => !u.dead && u.key === 'ancient');
    if (g.frameNo === 20 && whisp && magus) g.apply(1, moveCmd([whisp], magus.pos.x, magus.pos.z, 'move'));
    if (g.frameNo === 150 && whisp) g.apply(1, orderCmd([whisp], { type: 'cast', spell: 'detonate', x: whisp.pos.x, z: whisp.pos.z }));
    if (g.frameNo === 40 && lodge) g.apply(1, { k: 'pack', b: lodge.id });
    if (g.frameNo === 400 && ancient) g.apply(1, { k: 'unpack', u: [ancient.id], tx: Math.floor(ancient.pos.x / 2) - 1, tz: Math.floor(ancient.pos.z / 2) + 2 });
    if (g.frameNo === 240 && priestess) g.apply(1, orderCmd([priestess], { type: 'cast', spell: 'starfell', x: priestess.pos.x, z: priestess.pos.z }));
    if (g.frameNo === 60 && stone) g.apply(1, orderCmd([stone], { type: 'cast', spell: 'eattree', x: stone.pos.x - 2, z: stone.pos.z - 2 }));
    if (g.frameNo === 90) g.apply(1, { k: 'morph', u: elms.units.filter((u) => !u.dead && u.key === 'melee').slice(0, 2).map((u) => u.id) });
    if (g.frameNo === 300) g.apply(1, { k: 'morph', u: elms.units.filter((u) => !u.dead && u.key === 'bear').slice(0, 1).map((u) => u.id) });
    if (g.frameNo !== 30) return;
    const mine = g.players[0].units.filter((u) => !u.dead && !u.isWorker && u.def.basic + u.def.piercing > 0);
    const foe = g.players[1].units.find((u) => !u.dead && u.faction === 'wild' && !u.isWorker);
    if (foe) g.apply(0, moveCmd(mine, foe.pos.x + 6, foe.pos.z, 'attackMove'));
  };
  const fight = Math.min(frames, 2 * 3600);
  const amb0 = await play(host, online, fight, charge, false, say('ambush: as side 0'), ambush);
  const amb1 = await play(host, { ...online, localTeam: 1 }, fight, charge, false, say('ambush: as side 1'), ambush);
  // 1d: the map's neutral homages (the Pedlar's Wagon), staged, watched from either side
  const hom0 = await play(host, online, fight, driveHomages, false, say('map homages: as side 0'), stageHomages);
  const hom1 = await play(host, { ...online, localTeam: 1 }, fight, driveHomages, false, say('map homages: as side 1'), stageHomages);
  // 1d: the Free Companies: a company fights Lionguard soldiers for bounty and shares, while the camp's
  // hall packs into a wagon and sets up again further off, a squad stakes a vein and another retreats, a tallyman
  // prices a foe, Captain Nell levels and picks skills, a Siege Contract's barrage is called in, a Powder Cart lays
  // its own barrage, a Petardier sets a petard, a drake strafes and reinforcements are held and let go
  const company: GameOptions = { ...online, faction: 'coin', enemyFaction: 'crown' };
  const muster = (g: Game) => {
    const h = g.players[0].buildings[0];
    // (squads: each man brings his mates, Company.ts)
    for (let i = 0; i < 4; i++) g.companies.company.muster(g.spawnUnit((['melee', 'ranged', 'ribald', 'melee'] as const)[i], 0, 'coin', h.cx + 12 + i * 2, h.cz), null);
    g.companies.company.renown[0] = 1000;
    g.spawnUnit('caster', 0, 'coin', h.cx + 10, h.cz + 4).mana = 200;
    for (let i = 0; i < 8; i++) g.spawnUnit(i % 2 ? 'melee' : 'ranged', 1, 'crown', h.cx + 26 + (i % 4) * 1.5, h.cz + Math.floor(i / 4) * 1.5);
    // Captain Nell rides with them, carrying Old Colours; a Counting House stands to call in the Second Bridge Company
    const nell = g.spawnUnit('captain', 0, 'coin', h.cx + 11, h.cz + 2);
    g.companies.trained(nell, h);
    g.items.give(nell, 'colours');
    g.spawnBuilding('castle', 0, 'coin', h.tx + 10, h.tz + 10, true);
    g.players[0].gold += 3000;
    // (stage 2: a Powder Cart to lay a barrage, a Petardier to set a petard, a drake to strafe; Munitions for all three)
    g.spawnUnit('siege', 0, 'coin', h.cx + 14, h.cz - 3);
    g.spawnUnit('sapper', 0, 'coin', h.cx + 16, h.cz - 2);
    g.spawnUnit('air', 0, 'coin', h.cx + 12, h.cz - 4);
    g.players[0].oil += 400;
  };
  const contract = (g: Game) => {
    const p = g.players[0];
    const soldiers = p.units.filter((u) => !u.dead && !u.isWorker && u.key !== 'caster' && u.key !== 'camp');
    const foe = g.players[1].units.find((u) => !u.dead && !u.isWorker);
    const hall = p.buildings.find((b) => b.key === 'hall');
    const worker = p.units.find((u) => !u.dead && u.isWorker);
    const tally = p.units.find((u) => !u.dead && u.key === 'caster');
    if (g.frameNo === 30 && foe) g.apply(0, moveCmd(soldiers, foe.pos.x, foe.pos.z, 'attackMove'));
    if (g.frameNo === 40 && tally && foe) g.apply(0, orderCmd([tally], { type: 'cast', spell: 'appraise', target: foe }));
    if (g.frameNo === 20) g.apply(0, { k: 'contract', c: 'siege' });
    if (g.frameNo === 50 && soldiers[0]) g.apply(0, { k: 'retreat', u: [soldiers[0].id] });
    const vein = g.entities.find((e) => e instanceof Building && e.key === 'goldmine' && !e.dead && e.gold > 0 && !g.companies.company.stakeOn(e));
    if (g.frameNo === 55 && worker && vein) g.apply(0, orderCmd([worker], { type: 'move', x: vein.pos.x + 4, z: vein.pos.z }));
    if (g.frameNo === 60 && hall) g.apply(0, { k: 'pack', b: hall.id });
    if (g.frameNo === 70 && foe) g.apply(0, { k: 'callin', x: foe.pos.x, z: foe.pos.z });
    const cart = p.units.find((u) => !u.dead && u.key === 'siege'),
      sapper = p.units.find((u) => !u.dead && u.key === 'sapper'),
      drake = p.units.find((u) => !u.dead && u.key === 'air');
    if (g.frameNo === 80 && cart && foe) g.apply(0, { k: 'barrage', u: [cart.id], x: foe.pos.x, z: foe.pos.z });
    if (g.frameNo === 85 && foe) g.apply(0, orderCmd([sapper, drake].filter((u) => !!u), { type: 'attack', target: foe }));
    if (g.frameNo === 90) g.apply(0, { k: 'hold', on: 1 });
    if (g.frameNo === 300) g.apply(0, { k: 'hold', on: 0 });
    const offer = g.companies.nell.offer(0);
    if (offer && g.frameNo % 120 === 0) g.apply(0, { k: 'skill', s: offer[g.frameNo % 240 ? 0 : 1] });
    if (g.frameNo === 600) {
      const w = p.units.find((u) => !u.dead && u.key === 'camp');
      if (!w) return;
      const cx = Math.floor(w.pos.x / 2),
        cz = Math.floor(w.pos.z / 2);
      for (let r = 6; r < 20; r++) for (let dz = -r; dz <= r; dz += 2) for (const dx of [-r, r]) if (g.canPlace(0, 'hall', cx + dx, cz + dz, w)) return void g.apply(0, { k: 'unpack', u: [w.id], tx: cx + dx, tz: cz + dz });
    }
  };
  const co0 = await play(host, company, fight, contract, false, say('companies: as side 0'), muster);
  const co1 = await play(host, { ...company, localTeam: 1 }, fight, contract, false, say('companies: as side 1'), muster);
  // 1e: the Rimebound at home: Lionguard soldiers march onto the rime (slowed, chilled, frozen), a Whitesinger
  // drops a whiteout over the fight, Hild calls the Long Winter, the Speaker calls the Mouth's Hand and slaps. Watched as either side: who sees into the
  // whiteout is per-side vision in the sim, never this machine's fog.
  const rimeGame: GameOptions = { ...online, faction: 'rime', enemyFaction: 'crown' };
  const frost = (g: Game) => {
    const hall = g.players[0].buildings.find((b) => b.key === 'hall')!;
    // toward the middle of the map, where the ground between them is open
    const d0 = dhypot(256 - hall.cx, 256 - hall.cz),
      ux = (256 - hall.cx) / d0,
      uz = (256 - hall.cz) / d0;
    const x = hall.cx + ux * 14,
      z = hall.cz + uz * 14;
    g.players[0].researched.add('spell2');
    for (let i = 0; i < 8; i++) g.spawnUnit(i % 2 ? 'ranged' : 'melee', 0, 'rime', x + ((i % 4) - 1.5) * 2, z + Math.floor(i / 4) * 2);
    const singer = g.spawnUnit('caster', 0, 'rime', x, z - 3);
    singer.mana = 255;
    g.spawnUnit('wearer', 0, 'rime', x + 6, z);
    const hild = g.spawnUnit('hild', 0, 'rime', x - 6, z);
    hild.mana = 200;
    // a spire to call the Mouth's Hand down over, with the favour already full
    g.spawnBuilding('tower', 0, 'rime', hall.tx + 6, hall.tz + 10, true);
    g.rime.favour[0] = 100;
    // and a Shrunken Colony to crawl
    g.spawnBuilding('tower', 0, 'rime', hall.tx - 8, hall.tz + 10, true);
    // the swarm (Swarm.ts): the dens its morphs ask for, and Burrow known
    g.spawnBuilding('barracks', 0, 'rime', hall.tx - 5, hall.tz + 6, true);
    g.spawnBuilding('stables', 0, 'rime', hall.tx + 6, hall.tz - 5, true);
    g.players[0].researched.add('burrow');
    g.players[0].gold += 5000;
    // a Mutelisk, whose blow leaps from foe to foe
    g.spawnUnit('air', 0, 'rime', x - 4, z - 4);
    for (let i = 0; i < 14; i++) g.spawnUnit(i % 3 ? 'melee' : 'ranged', 1, 'crown', x + ux * 26 + ((i % 5) - 2) * 2, z + uz * 26 + Math.floor(i / 5) * 2);
  };
  const thaw = (g: Game) => {
    const own = g.players[0].units.filter((u) => !u.dead && !u.isWorker);
    if (g.frameNo === 30) g.apply(1, moveCmd(g.players[1].units.filter((u) => !u.dead && !u.isWorker), own[0].pos.x, own[0].pos.z, 'attackMove'));
    const singer = own.find((u) => u.key === 'caster'),
      hild = own.find((u) => u.key === 'hild'),
      wearer = own.find((u) => u.key === 'wearer');
    if (g.frameNo === 60 && wearer) g.apply(0, moveCmd([wearer], wearer.pos.x + 12, wearer.pos.z + 8, 'move'));
    if (g.frameNo === 420 && singer) g.apply(0, orderCmd([singer], { type: 'cast', spell: 'whiteout', x: singer.pos.x, z: singer.pos.z + 6 }));
    const spire = g.players[0].buildings.find((b) => b.key === 'tower');
    if (g.frameNo === 90 && spire) g.apply(0, { k: 'callHand', b: spire.id });
    if (g.frameNo === 150) g.apply(0, { k: 'slap', u: own.filter((u) => u.key === 'melee').map((u) => u.id) });
    if (g.frameNo === 540 && hild) g.apply(0, orderCmd([hild], { type: 'cast', spell: 'longwinter', x: hild.pos.x, z: hild.pos.z }));
    // the swarm: cocoons hatching side by side from larvae, a Drain spent on a building, morphs, burrowing, more larvae
    const maw = g.players[0].buildings.find((b) => !b.dead && isSeat(b.key));
    if (maw && g.frameNo === 20) for (const k of ['melee', 'scout', 'worker', 'melee'] as const) g.apply(0, { k: 'queue', b: maw.id, kind: 'unit', key: k });
    if (g.frameNo === 45) {
      g.apply(0, { k: 'morph', u: own.filter((u) => u.key === 'ranged').slice(0, 2).map((u) => u.id) });
      g.apply(0, { k: 'morph', u: own.filter((u) => u.key === 'melee').slice(0, 1).map((u) => u.id) });
    }
    // a Shrunken Colony pulls itself up, crawls and roots again (Companies.ts movers)
    const colony = g.players[0].buildings.filter((b) => !b.dead && b.key === 'tower')[1];
    if (g.frameNo === 110 && colony) g.apply(0, { k: 'pack', b: colony.id });
    const crawler = g.players[0].units.find((u) => !u.dead && u.key === 'camp');
    if (maw && g.frameNo === 240 && crawler) g.apply(0, { k: 'unpack', u: [crawler.id], tx: maw.tx - 6, tz: maw.tz + 2 });
    if (maw && g.frameNo === 70 && hild) g.apply(0, orderCmd([hild], { type: 'cast', spell: 'spawnlarvae', x: maw.cx, z: maw.cz }));
    const drain = g.players[0].units.find((u) => !u.dead && u.isWorker);
    if (maw && drain && g.frameNo === 100) g.apply(0, orderCmd([drain], { type: 'build', key: 'mill', tx: maw.tx - 5, tz: maw.tz - 5 }));
    if (g.frameNo === 200) g.apply(0, { k: 'burrow', u: own.filter((u) => u.key === 'melee').map((u) => u.id), on: 1 });
    if (g.frameNo === 330) g.apply(0, moveCmd(own.filter((u) => u.key === 'melee'), own[0].pos.x + 3, own[0].pos.z, 'move'));
    // Hild lays a tumour on the Maw's rime; the Defroster eats a Rimeling; the Mutelisk goes in
    if (maw && g.frameNo === 260 && hild) g.apply(0, orderCmd([hild], { type: 'cast', spell: 'tumour', x: maw.cx + 9, z: maw.cz + 3 }));
    const ling = own.find((u) => u.key === 'melee');
    if (g.frameNo === 380 && singer && ling) g.apply(0, orderCmd([singer], { type: 'cast', spell: 'consume', target: ling }));
    if (g.frameNo === 400) g.apply(0, moveCmd(own.filter((u) => u.key === 'air'), g.players[1].units[0]?.pos.x ?? own[0].pos.x, g.players[1].units[0]?.pos.z ?? own[0].pos.z, 'attackMove'));
  };
  const rime0 = await play(host, rimeGame, fight, thaw, false, say('rime: as side 0'), frost);
  const rime1 = await play(host, { ...rimeGame, localTeam: 1 }, fight, thaw, false, say('rime: as side 1'), frost);
  // 1f: a night fight: Gnash wait by a Tusla Coil in the dark, Lionguard march in under a Wardstone's dome into its
  // lightning; the Lion Knight breaches the coil and the Prophet beats her drum. Per-side sight decides who can strike whom, so each side watching must agree.
  const night = (g: Game) => {
    g.time = 410; // just after nightfall (Weather.DAY)
    const m = g.map;
    let best: [number, number] | null = null;
    for (let r = 0; r < 100 && !best; r++)
      for (let k = 0; k < 8 * Math.max(1, r) && !best; k++) {
        const a = (k / (8 * Math.max(1, r))) * Math.PI * 2;
        const tx = Math.round(128 + Math.cos(a) * r),
          tz = Math.round(128 + Math.sin(a) * r);
        let open = 0;
        for (let dz = -2; dz <= 2; dz++) for (let dx = -12; dx <= 2; dx++) if (m.landFree(tx + dx, tz + dz)) open++;
        if (open >= 70) best = [tx, tz];
      }
    if (!best) return;
    const [tx, tz] = best;
    for (let i = 0; i < 10; i++) g.spawnUnit(i % 2 ? 'ranged' : 'melee', 1, 'horn', tc(tx + (i % 5) - 2), tc(tz + Math.floor(i / 5) - 1));
    for (let i = 0; i < 12; i++) g.spawnUnit(i % 3 ? 'melee' : 'ranged', 0, 'crown', tc(tx - 10 + (i % 4)), tc(tz + Math.floor(i / 4) - 1));
    // stage 2: a Wardstone over the Lionguard's line, a Storm Totem behind the Tuskborn
    g.spawnBuilding('wardstone', 0, 'crown', tx - 12, tz - 3, true);
    g.spawnBuilding('cannontower', 1, 'horn', tx + 2, tz + 2, true);
    // stage 3: the champions, the Lion Knight riding in with the line and the Old Tusk among her warband
    g.spawnUnit('lionknight', 0, 'crown', tc(tx - 11), tc(tz + 2)).mana = 200;
    g.spawnUnit('oldtusk', 1, 'horn', tc(tx), tc(tz)).mana = 200;
    // stage 3b: a Great Tusker with the warband, and a magus to set it on fire
    g.spawnUnit('tusker', 1, 'horn', tc(tx + 3), tc(tz - 3));
    g.spawnUnit('caster', 0, 'crown', tc(tx - 13), tc(tz)).mana = 255;
    // and the Colossus's site behind the Lionguard line, with four Serfs to raise it together
    g.spawnBuilding('colossus', 0, 'crown', tx - 20, tz - 2, false);
    for (let i = 0; i < 4; i++) g.spawnUnit('worker', 0, 'crown', tc(tx - 16), tc(tz - 3 + i));
    // stage 4: a hexer to borrow the fallen
    g.spawnUnit('caster', 1, 'horn', tc(tx + 4), tc(tz + 1)).mana = 255;
    // homages: a Monk to sing a marauder over (the Rout happens in the melee by itself)
    g.spawnUnit('caster', 0, 'crown', tc(tx - 8), tc(tz - 2)).mana = 200;
  };
  const nightCharge = (g: Game) => {
    if (g.frameNo !== 30) return;
    const mine = g.players[0].units.filter((u) => !u.dead && !u.isWorker && u.def.basic + u.def.piercing > 0);
    const foe = g.players[1].units.find((u) => !u.dead && u.faction === 'horn' && !u.isWorker);
    if (foe) g.apply(0, moveCmd(mine, foe.pos.x + 6, foe.pos.z, 'attackMove'));
  };
  const nightOrders = (g: Game) => {
    nightCharge(g);
    const knight = g.players[0].units.find((u) => !u.dead && u.key === 'lionknight'),
      tusk = g.players[1].units.find((u) => !u.dead && u.key === 'oldtusk'),
      totem = g.players[1].buildings.find((b) => !b.dead && b.key === 'cannontower');
    if (g.frameNo === 20) {
      const site = g.players[0].buildings.find((b) => !b.dead && b.key === 'colossus');
      const serfs = g.players[0].units.filter((u) => !u.dead && u.isWorker);
      if (site) g.apply(0, orderCmd(serfs, { type: 'build', key: 'colossus', tx: site.tx, tz: site.tz }));
    }
    const hexer = g.players[1].units.find((u) => !u.dead && u.key === 'caster');
    const monk = g.players[0].units.filter((u) => !u.dead && u.key === 'caster').at(-1),
      marauder = g.players[1].units.find((u) => !u.dead && u.key === 'melee');
    if (g.frameNo === 150 && monk && marauder) g.apply(0, orderCmd([monk], { type: 'cast', spell: 'convert', target: marauder }));
    if (g.frameNo === 2400 && hexer) {
      const fallen = g.players[0].units.find((u) => !u.dead && !u.isWorker) ?? hexer;
      g.apply(1, orderCmd([hexer], { type: 'cast', spell: 'kesksloan', x: fallen.pos.x, z: fallen.pos.z }));
    }
    if (g.frameNo === 90 && knight && totem) g.apply(0, orderCmd([knight], { type: 'cast', spell: 'breach', x: totem.cx, z: totem.cz }));
    if (g.frameNo === 600 && tusk) g.apply(1, orderCmd([tusk], { type: 'cast', spell: 'blooddrum', x: tusk.pos.x, z: tusk.pos.z }));
    const tusker = g.players[1].units.find((u) => !u.dead && u.key === 'tusker'),
      magus = g.players[0].units.find((u) => !u.dead && u.key === 'caster');
    if (g.frameNo === 60 && tusker) g.apply(1, moveCmd([tusker], tusker.pos.x - 24, tusker.pos.z + 3, 'attackMove'));
    if (g.frameNo === 420 && tusker && magus) g.apply(0, orderCmd([magus], { type: 'cast', spell: 'fireball', x: tusker.pos.x, z: tusker.pos.z }));
  };
  const nf0 = await play(host, online, fight, nightOrders, false, say('night fight: as side 0'), night);
  const nf1 = await play(host, { ...online, localTeam: 1 }, fight, nightOrders, false, say('night fight: as side 1'), night);
  // 1d: the Winterfold's mere freezes, both sides fight on the ice, and it thaws under them
  const winter: GameOptions = { ...online, enemyFaction: 'horn', map: 'winter' };
  const mere = shiftStage('mere');
  const mere0 = await play(host, winter, Math.min(frames, 40 * 60), mere.drive, false, say('frozen mere: as side 0'), mere.setup);
  const mere1 = await play(host, { ...winter, localTeam: 1 }, Math.min(frames, 40 * 60), mere.drive, false, say('frozen mere: as side 1'), mere.setup);
  // 1d: the Winterfold's homage: Rockfalls broken, Watching Stones held and fought over
  const lean0 = await play(host, winter, Math.min(frames, 40 * 60), leanStage.drive, false, say('Winterfold stones and rocks: as side 0'), leanStage.setup);
  const lean1 = await play(host, { ...winter, localTeam: 1 }, Math.min(frames, 40 * 60), leanStage.drive, false, say('Winterfold stones and rocks: as side 1'), leanStage.setup);
  // 1d: the Drowned March's tide drowns a ford under a fight
  const march: GameOptions = { ...online, enemyFaction: 'rime', map: 'march' };
  const tide = shiftStage('tide');
  const tide0 = await play(host, march, Math.min(frames, 40 * 60), tide.drive, false, say('tide: as side 0'), tide.setup);
  const tide1 = await play(host, { ...march, localTeam: 1 }, Math.min(frames, 40 * 60), tide.drive, false, say('tide: as side 1'), tide.setup);
  // 1d: the Cinderwaste's vents burst among two bands, and its tech buildings are taken
  const waste: GameOptions = { ...online, enemyFaction: 'coin', map: 'waste' };
  const vent0 = await play(host, waste, fight, ventStage.drive, false, say('vents: as side 0'), ventStage.setup);
  const vent1 = await play(host, { ...waste, localTeam: 1 }, fight, ventStage.drive, false, say('vents: as side 1'), ventStage.setup);
  // 1d: Hollowcrown's warg packs come out and run into a band of each side
  const hill: GameOptions = { ...online, enemyFaction: 'well', map: 'crown' };
  const warg0 = await play(host, hill, fight, wargStage.drive, false, say('wargs: as side 0'), wargStage.setup);
  const warg1 = await play(host, { ...hill, localTeam: 1 }, fight, wargStage.drive, false, say('wargs: as side 1'), wargStage.setup);
  // 1d: the Moot's woods burn round a fight (two sides of the four play; the others stand by)
  const moot: GameOptions = { ...online, sides: ['crown', 'wild', 'horn', 'well'], alliances: [0, 1, 0, 1], map: 'moot' };
  const fire0 = await play(host, moot, fight, fireStage.drive, false, say('wildfire: as side 0'), fireStage.setup);
  const fire1 = await play(host, { ...moot, localTeam: 1 }, fight, fireStage.drive, false, say('wildfire: as side 1'), fireStage.setup);
  // 1d: the Long Ice breaks under a fight on it
  const ice: GameOptions = { ...online, sides: ['crown', 'rime', 'horn', 'wild'], alliances: [0, 1, 0, 1], map: 'longice' };
  const thin0 = await play(host, ice, fight, thinStage.drive, false, say('thin ice: as side 0'), thinStage.setup);
  const thin1 = await play(host, { ...ice, localTeam: 1 }, fight, thinStage.drive, false, say('thin ice: as side 1'), thinStage.setup);
  // 1d: the Mirefields' bog lights lure a band of each side
  const mire: GameOptions = { ...online, sides: ['crown', 'wild', 'horn', 'well', 'rime', 'coin'], alliances: [0, 1, 0, 1, 0, 1], map: 'mire' };
  const wisp0 = await play(host, mire, fight, wispStage.drive, false, say('bog lights: as side 0'), wispStage.setup);
  const wisp1 = await play(host, { ...mire, localTeam: 1 }, fight, wispStage.drive, false, say('bog lights: as side 1'), wispStage.setup);
  // the Crowned Ring's Wayside Altars held, fought over and their Favours called
  const ring4: GameOptions = { ...online, sides: ['crown', 'horn', 'wild', 'well'], map: 'ring' };
  const altar0 = await play(host, ring4, fight, altarStage.drive, false, say('wayside altars: as side 0'), altarStage.setup);
  const altar3 = await play(host, { ...ring4, localTeam: 3 }, fight, altarStage.drive, false, say('wayside altars: as side 3'), altarStage.setup);
  // 1e: each map for many players, its twist staged under a fight, watched as the first side and the last
  const large: ReturnType<typeof compare>[] = [];
  for (const c of largeCases(seed)) {
    const a = await play(host, c.opts, Math.min(frames, 40 * 60), c.drive, false, say(`${c.name}: as side 0`), c.stage);
    const b = await play(host, { ...c.opts, localTeam: c.last }, Math.min(frames, 40 * 60), c.drive, false, say(`${c.name}: as side ${c.last}`), c.stage);
    large.push(compare(`${c.name}, either side watching`, a, b));
  }
  // 1d: the Wellwrought grid cut mid-production. Both runs stage it alike; one watches as side 0, the other as side 1.
  const wellOpts: GameOptions = { ...online, faction: 'well', enemyFaction: 'crown' };
  const grid = gridStage();
  // (three minutes: long enough to see the grid come back after Ashlar's blackout)
  const gridLen = Math.min(frames, 3 * 3600);
  const grid0 = await play(host, wellOpts, gridLen, grid.drive, false, say('grid: as side 0'), grid.setup);
  const grid1 = await play(host, { ...wellOpts, localTeam: 1 }, gridLen, grid.drive, false, say('grid: as side 1'), grid.setup);
  // 1d: veins running dry under a works, a crew walking on, a works razed mid-draw
  const veinOpts: GameOptions = { ...online, faction: 'crown', enemyFaction: 'wild' };
  const vein0 = await play(host, veinOpts, fight, veinStage.drive, false, say('veins: as side 0'), veinStage.setup);
  const vein1 = await play(host, { ...veinOpts, localTeam: 1 }, fight, veinStage.drive, false, say('veins: as side 1'), veinStage.setup);
  // the Brotherhood of the Gnash: the field's burn and a wild field, the sidebar, power, the Obelisk's charge, capture, the Stealth Boar, the Prophet's return at the Temple
  const gnashOpts: GameOptions = { ...online, faction: 'horn', enemyFaction: 'crown' };
  const gn0 = await play(host, gnashOpts, Math.max(fight, 7200), gnashStage.drive, false, say('gnash: as side 0'), gnashStage.setup);
  const gn1 = await play(host, { ...gnashOpts, localTeam: 1 }, Math.max(fight, 7200), gnashStage.drive, false, say('gnash: as side 1'), gnashStage.setup);
  // 2: the AI on both sides, twice
  // `f`/`e` pick the AI-vs-AI peoples (default Tuskborn vs Lionguard), e.g. `&f=wild&e=crown`
  const pickF = (k: string, d: Faction) => (ALL_FACTIONS.includes(params.get(k) as Faction) ? (params.get(k) as Faction) : d);
  const ai: GameOptions = { faction: pickF('f', 'horn'), enemyFaction: pickF('e', 'crown'), difficulty: 'hard', spectate: true, seed };
  // the AIs take longer to come to blows, so they get twice as long
  const ai1 = await play(host, ai, frames * 2, () => {}, false, say('AI vs AI: first'));
  const ai2 = await play(host, ai, frames * 2, () => {}, false, say('AI vs AI: second'));
  // the AI verification's watchers (src/simRecord.ts) wrap the AI's update, its orders and the deaths: they must change nothing
  const watcher: { rec: ReturnType<typeof recordGame> | null; trace: ReturnType<typeof traceGame> | null } = { rec: null, trace: null };
  const aiRec = await play(host, ai, frames * 2, () => watcher.rec?.tick(), false, say('AI vs AI: recorded and traced'), (g) => ((watcher.rec = recordGame(g)), (watcher.trace = traceGame(g))));
  watcher.rec?.finish();
  const traced = watcher.trace?.finish().length ?? 0;
  // 2b: single player against the AI, replayed as a replay watched from the AI's side
  const solo: GameOptions = { faction: 'crown', enemyFaction: 'wild', difficulty: 'normal', spectate: false, seed };
  const soloBot = new ScriptBot(0, seed);
  // with the ambush staged, so the player's soldiers pick targets by their own sight
  const soloRec = await play(host, solo, frames, (g) => (soloBot.update(g, (c) => g.issue(c)), charge(g)), true, say('single player: recording'), ambush);
  const soloLog = new Map<number, Stamped[]>();
  for (const s of soloRec.log) soloLog.get(s.f)?.push(s) ?? soloLog.set(s.f, [s]);
  const soloRep = await play(host, { ...solo, replay: true, headless: false }, frames, (g) => (soloLog.get(g.frameNo)?.forEach((s) => g.apply(s.t, s.c)), drawEvery(120)(g)), false, say('single player: replaying'), (g) => (ambush(g), g.setView(1)));
  // 3: headless (no effects, terrain painting or animation) must not change the sim
  const drawn = await play(host, { ...ai, headless: false }, frames * 2, drawEvery(240), false, say('AI vs AI: drawn'));
  host.remove();

  const checks = [compare('command log replay', recorded, replayed), compare('command log replay, four sides', rec4, rep4), compare('two against two on the ring', recT, repT), compare('two against two, every side pinging', recT, pingT), compare('Night Elms ambush at night, either side watching', amb0, amb1), compare('map homages, either side watching', hom0, hom1), compare("Wellwrought grid cut mid-production and Ashlar's blackout, either side watching", grid0, grid1), compare('Company of Zeroes: squads, a stake, Retreat, pack-up, Nell, a Contract and its barrage', co0, co1), compare('veins running dry, a works razed mid-draw, either side watching', vein0, vein1), compare('the Gnash: the field and a wild one, two Yurts building side by side, the sidebar short of power, the Obelisk charging, a capture, the Stealth Boar, the Prophet back at the Temple, either side watching', gn0, gn1), compare('Rimeswarm frost, larvae, morphs and burrow, either side watching', rime0, rime1), compare('night fight, either side watching', nf0, nf1), compare('Winterfold mere freezing and thawing under a fight, either side watching', mere0, mere1), compare('Winterfold Rockfalls broken and Watching Stones fought over, either side watching', lean0, lean1), compare('Drowned March tide drowning a ford under a fight, either side watching', tide0, tide1), compare('Cinderwaste vents bursting among two bands, a Tar Derrick and a Field Infirmary taken, either side watching', vent0, vent1), compare('Hollowcrown warg packs running into two bands, either side watching', warg0, warg1), compare('the Moot woods burning through a fight, its Relic Shrines held and fought over, its boars hunted, either side watching', fire0, fire1), compare('the Long Ice breaking under a fight, either side watching', thin0, thin1), compare('the Mirefields bog lights luring two bands, and the Rush Bridges\' springs and pools drunk at, either side watching', wisp0, wisp1), compare('the Crowned Ring\'s Wayside Altars held and fought over, and Thunder, Mending and Far Sight called, as side 0 and side 3', altar0, altar3), ...large, compare('AI vs AI', ai1, ai2), compare(`AI vs AI with the game record and the decision trace on (${traced} trace lines)`, ai1, aiRec), compare('single-player replay, watched from the other side', soloRec, soloRep), compare('headless vs drawn', ai1, drawn), {
      name: `drawing leaves every entity where the sim put it (${drawLeaks.frames} frames drawn)`,
      ok: drawLeaks.frames > 0 && drawLeaks.first === null,
      frames: drawn.hashes.length * HASH_EVERY,
      firstMismatch: drawLeaks.first,
      a: strip(drawn),
      b: strip(drawn),
    }];
  const result: DeterminismResult = { ok: checks.every((c) => c.ok), seed, minutes, checks };
  Object.assign(window, { determinismHashes: sequences });
  (window as unknown as { determinismResult: DeterminismResult }).determinismResult = result;
  progress.textContent = result.ok ? 'PASS' : 'FAIL';
  report.textContent = JSON.stringify(result, null, 2);
  console.log('determinismResult', JSON.stringify(result));
}

/**
 * The staged grid fight (check 1d): a conduit out from the Wellhouse powers a barracks the hall can't
 * reach, and a second conduit beyond it another; both train while Lionguard knights cut the first
 * conduit (both pause: the cut floods downstream), then a Tender raises it again (both resume). Ashlar calls the storm early, and a hurt Pier Guard is mended.
 */
function gridStage() {
  let conduit: Building | null = null;
  let spot: [number, number] = [0, 0];
  let barracks: Building | null = null;
  /** A barracks further out, powered only through a second conduit that links through the first. */
  let downstream: Building | null = null;
  let knights: Unit[] = [];
  const free = (g: Game, key: 'conduit' | 'barracks', tx: number, tz: number) => g.canPlace(0, key, tx, tz);
  const setup = (g: Game) => {
    conduit = barracks = downstream = null;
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
    // the cut must flood past a node: a second conduit live only through the first, and a barracks only it reaches
    const c1 = conduit as Building;
    for (let r = 6; r <= 8 && !downstream; r++) {
      const tx = c1.tx + dx * r,
        tz = c1.tz + dz * r;
      if (!free(g, 'conduit', tx, tz) || !chained(g, 0, tx, tz) || gap2(hall, tx, tz, 1) <= 64) continue;
      const c2 = g.spawnBuilding('conduit', 0, 'well', tx, tz, true);
      for (let j = -7; j <= 7 && !downstream; j++)
        for (let i = -7; i <= 7 && !downstream; i++) {
          const bx = tx + i,
            bz = tz + j;
          if (gap2(hall, bx, bz, 3) > 49 && gap2(c1, bx, bz, 3) > 36 && g.canPlace(0, 'barracks', bx, bz)) downstream = g.spawnBuilding('barracks', 0, 'well', bx, bz, true);
        }
      if (!downstream) c2.damage(c2.hp + 1, null);
    }
    knights = [0, 1, 2, 3, 4].map((i) => g.spawnUnit('cavalry', 1, 'crown', conduit!.cx + 8 + i, conduit!.cz + 6));
    const guard = g.spawnUnit('melee', 0, 'well', hall.cx + 6, hall.cz + 10);
    guard.hp = 40;
    // a Ward Generator over the guard, and two archers shooting into its dome
    for (let r = 4; r < 12; r++)
      if (g.canPlace(0, 'wardstone', hall.tx + r, hall.tz + 6)) {
        g.spawnBuilding('wardstone', 0, 'well', hall.tx + r, hall.tz + 6, true);
        break;
      }
    for (let i = 0; i < 2; i++) g.spawnUnit('ranged', 1, 'crown', hall.cx + 18 + i, hall.cz + 12);
    // a Fat Golem to build Mech Masons on the move (Foundry.ts)
    g.spawnUnit('golem', 0, 'well', hall.cx - 6, hall.cz + 10);
    // a Cistern of its own (on open ground: the check needs one to refine, not its ley stone)
    for (let r = 6; r < 14; r++)
      if (g.canPlace(0, 'barracks', hall.tx - r, hall.tz)) {
        g.spawnBuilding('leywell', 0, 'well', hall.tx - r, hall.tz, true);
        break;
      }
  };
  const drive = (g: Game) => {
    if (!conduit || !barracks) return;
    const p = g.players[0];
    const f = g.frameNo;
    if (f === 10) for (const b of [barracks, downstream]) for (let i = 0; i < 4 && b; i++) g.apply(0, { k: 'queue', b: b.id, kind: 'unit', key: 'melee' });
    const ashlar = p.units.find((u) => u.key === 'councillor');
    if (f === 20 && ashlar) g.apply(0, orderCmd([ashlar], { type: 'cast', spell: 'callstorm', x: ashlar.pos.x, z: ashlar.pos.z }));
    const tender = p.units.find((u) => u.key === 'worker' && !u.dead && !u.hidden);
    const hurt = p.units.find((u) => u.key === 'melee' && u.hp < u.maxHp);
    if (f === 40 && tender && hurt) g.apply(0, orderCmd([tender], { type: 'mend', target: hurt }));
    const golem = p.units.find((u) => u.key === 'golem' && !u.dead);
    if (f === 30 && golem) {
      for (let i = 0; i < 3; i++) g.apply(0, { k: 'foundry', u: golem.id, key: 'melee' });
      g.apply(0, orderCmd([golem], { type: 'move', x: golem.pos.x, z: golem.pos.z + 30 }));
    }
    if (f === 90 && golem) g.apply(0, { k: 'foundry', u: golem.id });
    // an Ingeneer stands by the busy barracks and speeds its queue; another copies him (Assist.ts)
    const hands = p.units.filter((u) => u.key === 'worker' && !u.dead && !u.hidden && u !== tender);
    if (f === 30 && hands[0]) g.apply(0, orderCmd([hands[0]], { type: 'assist', target: barracks }));
    if (f === 32 && hands[1] && hands[0]) g.apply(0, orderCmd([hands[1]], { type: 'assist', target: hands[0] }));
    // a Cistern refines gold into aether for a while, then stops
    const cistern = p.buildings.find((b) => b.key === 'leywell' && b.built && !b.dead);
    if (cistern && (f === 60 || f === 1800)) g.apply(0, { k: 'refine', b: cistern.id, on: f === 60 ? 1 : 0 });
    // the knights ride in and cut the conduit while the barracks is training
    if (f === 600) g.apply(1, orderCmd(knights.filter((k) => !k.dead), { type: 'attack', target: conduit }));
    // and once they have moved on, a Tender raises it again
    if (f === 2400) {
      g.apply(1, moveCmd(knights.filter((k) => !k.dead), conduit.cx + 60, conduit.cz, 'move'));
      const t = p.units.find((u) => u.key === 'worker' && !u.dead && !u.hidden && u.order.type === 'idle') ?? tender;
      if (t) g.apply(0, orderCmd([t], { type: 'build', key: 'conduit', tx: spot[0], tz: spot[1] }));
    }
    // with the grid whole again and the barracks busy, Ashlar falls: she shatters and the grid goes dark for 90 s
    if (f === 3500) for (let i = 0; i < 3; i++) g.apply(0, { k: 'queue', b: barracks.id, kind: 'unit', key: 'melee' });
    if (f === 3600 && ashlar) ashlar.damage(ashlar.hp + 1, knights.find((k) => !k.dead) ?? null);
  };
  return { setup, drive };
}
