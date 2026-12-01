// One sim worker thread: loads the bundle and the art once, then runs whatever it is sent:
// a game (`spec`, src/simCore.ts) or a map analysis (`fairness`, src/mapFairness.ts).
import { parentPort, workerData } from 'node:worker_threads';
import { installShims } from './shims.mjs';

installShims();
const sim = await import(workerData.file);
await sim.loadMW();
const host = document.createElement('div');
parentPort.on('message', async ({ spec, fairness }) => {
  try {
    const t0 = performance.now();
    const result = fairness ? sim.analyseMap(fairness, host) : await sim.playGame(spec, host);
    parentPort.postMessage({ result, ms: performance.now() - t0 });
  } catch (e) {
    parentPort.postMessage({ error: String(e?.stack ?? e) });
  }
});
parentPort.postMessage({ ready: true });
