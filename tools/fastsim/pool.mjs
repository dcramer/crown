/**
 * The Node sim: AI-vs-AI games on worker threads, no browser. Each worker loads the bundle and the art
 * once and then plays game after game; every game first takes a machine-wide slot (slots.mjs), so
 * several sessions' runs share the CPU instead of piling onto it.
 *
 *   const pool = await createPool({ jobs: 8 });
 *   const result = await pool.run(spec);   // a GameSpec (src/simCore.ts) → a GameResult
 *   await pool.close();
 */
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { ensureBundle } from './build.mjs';
import { acquire, TOTAL } from './slots.mjs';

/** Default jobs: what the slots allow, and never more than the cores less two. */
export const defaultJobs = (cores) => Math.max(1, Math.min(TOTAL, cores - 2));

/** The sim bundle in this thread (shims installed): `pairSpec` and the rest, for building specs. */
export async function loadSim({ log = () => {} } = {}) {
  const { installShims } = await import('./shims.mjs');
  installShims();
  const { hash, file } = await ensureBundle({ log });
  return { hash, ...(await import(file)) };
}

/** `bundle`: play another bundle than this tree's (`{ hash, file }`: a mixed bundle, tools/verify-ai/mixed.mjs). */
export async function createPool({ jobs, lock = true, label = '', log = () => {}, bundle = null } = {}) {
  const { hash, file } = bundle ?? (await ensureBundle({ log }));
  const workerFile = fileURLToPath(new URL('./worker.mjs', import.meta.url));
  const idle = [];
  const waiting = [];
  let closed = false;
  const workers = [];
  const spawn = () =>
    new Promise((ready, fail) => {
      // a larger young generation: the sim allocates freely, and fewer scavenges save ~8% of a game's CPU
      const w = new Worker(workerFile, { workerData: { file }, resourceLimits: { maxYoungGenerationSizeMb: Number(process.env.CROWN_YOUNG_MB ?? 48) } });
      // one game at a time per worker: `w.job` is the one it is playing
      w.on('message', (m) => {
        if (m.ready) return ready(w);
        const job = w.job;
        w.job = null;
        if (m.error) job?.reject(new Error(m.error));
        else job?.resolve({ ...m.result, ms: Math.round(m.ms) });
      });
      w.on('error', (e) => {
        w.dead = true;
        fail(e);
        w.job?.reject(e);
      });
      workers.push(w);
    });
  let active = 0;
  const entering = [];
  const enter = () => (active < jobs ? (active++, Promise.resolve()) : new Promise((r) => entering.push(r)));
  const leave = () => (entering.length ? entering.shift()() : active--);
  // workers start lazily, up to `jobs`, as games come in
  let started = 0;
  const getWorker = async () => {
    if (idle.length) return idle.pop();
    if (started < jobs) {
      started++;
      return spawn();
    }
    return new Promise((r) => waiting.push(r));
  };
  const putWorker = (w) => {
    if (w.dead) {
      // a worker that crashed is replaced by the next game that needs one
      started--;
      if (waiting.length) getWorker().then(waiting.shift());
    } else if (waiting.length) waiting.shift()(w);
    else idle.push(w);
  };

  return {
    hash,
    jobs,
    /** Play one spec; resolves to its GameResult plus `ms` of wall time. */
    run(spec) {
      return this.send({ spec }, true);
    },
    /** Analyse one map (a FairnessSpec, src/mapFairness.ts): seconds of work, so it doesn't queue behind games. */
    fairness(spec) {
      return this.send({ fairness: spec }, false);
    },
    async send(msg, slot) {
      if (closed) throw new Error('pool closed');
      // at most `jobs` at once, then a machine slot, and only then a worker: a run waiting in the queue holds
      // no idle workers (each is ~150 MB)
      await enter();
      const release = lock && slot ? await acquire(label) : () => {};
      const w = await getWorker();
      try {
        return await new Promise((resolve, reject) => {
          w.job = { resolve, reject };
          w.postMessage(msg);
        });
      } finally {
        release();
        putWorker(w);
        leave();
      }
    },
    async close() {
      closed = true;
      await Promise.all(workers.map((w) => w.terminate()));
    },
  };
}
