#!/usr/bin/env node
/**
 * Time on screen: how many unit-seconds each people's unit kinds are alive in AI-vs-AI games, the proxy for how
 * often a player sees a sprite (which art to paint first). Plays every pairing of the peoples headless in Node
 * (tools/fastsim/, the same games as tools/balance.mjs: fixed seeds, `pairSpec`), counts every side's living units
 * by key every `--every` game seconds, and prints per people and kind: unit-seconds, the share of that people's
 * unit-seconds, and the mean number alive at once (over the game time that people was in play).
 *
 *   node tools/audit/screen-time.mjs [--f crown,horn,wild,well,coin,rime] [--maps vale,winter] [--games 4]
 *                                    [--seed0 100] [--every 5] [--d normal] [--max 84] [--mirrors] [--jobs N] [--json out.json]
 *
 * Prints a markdown table per people; `--json` writes the raw totals (keep it out of the repo).
 */
import '../fastsim/newest-node.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

if (!isMainThread) {
  const { installShims } = await import('../fastsim/shims.mjs');
  installShims();
  const sim = await import(workerData.file);
  const host = document.createElement('div');
  parentPort.on('message', async ({ spec, every }) => {
    try {
      const counts = [];
      const names = {};
      let samples = 0;
      const sample = (game) => {
        samples++;
        game.players.forEach((p, t) => {
          const c = (counts[t] ??= {});
          for (const u of p.units) {
            if (u.dead) continue;
            c[u.key] = (c[u.key] ?? 0) + 1;
            names[`${p.faction}:${u.key}`] ??= u.name;
          }
        });
      };
      // playGame only calls back every 30 s; at the first call, wrap this game's step to sample every `every` s
      const result = await sim.playGame(spec, host, (game) => {
        if (game.__screenTime) return;
        game.__screenTime = true;
        const step = game.step.bind(game);
        const k = Math.max(1, Math.round(every / game.constructor.STEP));
        game.step = () => {
          step();
          if (game.frameNo % k === 0) sample(game);
        };
        // the first 30 s, counted from where the game stands now
        for (let i = 0; i < Math.round(game.time / every); i++) sample(game);
      });
      parentPort.postMessage({ result: { minutes: result.minutes, winner: result.winner, sides: result.sides.map((s) => s.faction), counts, names, samples, every } });
    } catch (e) {
      parentPort.postMessage({ error: String(e?.stack ?? e) });
    }
  });
  parentPort.postMessage({ ready: true });
} else {
  const args = process.argv.slice(2);
  const flag = (n, d) => {
    const i = args.indexOf(n);
    return i < 0 ? d : args[i + 1];
  };
  const peoples = flag('--f', 'crown,horn,wild,well,coin,rime').split(',');
  const maps = flag('--maps', 'vale,winter').split(',');
  const games = Number(flag('--games', 4));
  const seed0 = Number(flag('--seed0', 100));
  const every = Number(flag('--every', 5));
  const diff = flag('--d', 'normal');
    const jsonOut = flag('--json', null);
  const mirrors = args.includes('--mirrors');

  const { loadSim } = await import('../fastsim/pool.mjs');
  const { ensureBundle } = await import('../fastsim/build.mjs');
  const { acquire, TOTAL } = await import('../fastsim/slots.mjs');
  const sim = await loadSim({ log: (s) => process.stderr.write(s + '\n') });
  // the cap in game minutes, as tools/balance.mjs: an hour of real time at Normal
  const maxMin = Number(flag('--max', Math.round(60 * sim.TEMPO)));
  const { file } = await ensureBundle();
  const jobs = Math.max(1, Number(flag('--jobs', Math.min(TOTAL, availableParallelism() - 2))));

  const specs = [];
  for (let a = 0; a < peoples.length; a++)
    for (let b = mirrors ? a : a + 1; b < peoples.length; b++)
      for (const map of maps) for (let i = 0; i < games; i++) specs.push(sim.pairSpec(i, [peoples[a], peoples[b]], diff, null, seed0, maxMin, { map }));

  // per people: key → unit-samples, and the side-samples it was in play (a side present for a sample)
  const tot = {};
  const sideSamples = {};
  const names = {};
  let done = 0;
  const t0 = Date.now();
  const self = fileURLToPath(import.meta.url);
  const queue = [...specs];
  const runOne = (w, spec) =>
    new Promise((resolve, reject) => {
      w.once('message', (m) => (m.error ? reject(new Error(m.error)) : resolve(m.result)));
      w.postMessage({ spec, every });
    });
  await Promise.all(
    Array.from({ length: Math.min(jobs, specs.length) }, async () => {
      const w = new Worker(self, { workerData: { file }, resourceLimits: { maxYoungGenerationSizeMb: 48 } });
      await new Promise((r) => w.once('message', r));
      while (queue.length) {
        const spec = queue.shift();
        const release = await acquire('screen-time');
        let r;
        try {
          r = await runOne(w, spec);
        } finally {
          release();
        }
        Object.assign(names, r.names);
        r.sides.forEach((f, t) => {
          sideSamples[f] = (sideSamples[f] ?? 0) + r.samples;
          const into = (tot[f] ??= {});
          for (const [k, n] of Object.entries(r.counts[t] ?? {})) into[k] = (into[k] ?? 0) + n;
        });
        done++;
        process.stderr.write(`${done}/${specs.length} ${spec.sides.join('-')} ${spec.map} seed ${spec.seed}: ${r.minutes.toFixed(1)} min, ${r.winner ?? 'time'} (${((Date.now() - t0) / 60000).toFixed(1)} min)\n`);
      }
      await w.terminate();
    }),
  );

  const out = {};
  for (const f of peoples) {
    const all = Object.values(tot[f] ?? {}).reduce((s, n) => s + n, 0);
    out[f] = Object.entries(tot[f] ?? {})
      .map(([key, n]) => ({ key, name: names[`${f}:${key}`], unitSeconds: n * every, share: n / all, meanAlive: n / sideSamples[f] }))
      .sort((x, y) => y.meanAlive - x.meanAlive);
  }
  console.log(`${specs.length} games (${peoples.join(', ')}; ${maps.join(', ')}; ${games} per pairing per map; seeds ${seed0}+; ${diff}; cap ${maxMin} game min), sampled every ${every} game s\n`);
  for (const f of peoples) {
    console.log(`## ${f}  (${((sideSamples[f] * every) / 3600).toFixed(1)} side-hours)\n\n| key | name | mean alive | share |\n|---|---|---|---|`);
    for (const r of out[f]) console.log(`| ${r.key} | ${r.name} | ${r.meanAlive.toFixed(2)} | ${(r.share * 100).toFixed(1)}% |`);
    console.log('');
  }
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ specs: specs.length, every, maps, games, seed0, sideSamples, peoples: out }, null, 1));
}
