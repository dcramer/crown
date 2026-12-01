#!/usr/bin/env node
/**
 * Hash every map's generated land for a few layouts, without a browser: a refactor of a generator must leave
 * the hashes alone (old replays replay on the current build), and a new map's hashes show it is seeded.
 *
 *   node tools/maphash.mjs [--layouts 0,1,2,77,4242] [--only winter] [--png <dir>]
 *
 * `--png` also writes a tile-per-pixel overview of each (ground, woods, roads, high ground, sites), and on a map
 * with a freezing mere it prints the walk between the two halls by day and by night.
 */
import { createServer } from 'vite';
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const args = process.argv.slice(2);
const i = args.indexOf('--layouts');
const layouts = (i < 0 ? '0,1,2,77,4242' : args[i + 1]).split(',').map(Number);
const flag = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const only = flag('--only');
const pngDir = flag('--png');

function png(path, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  const crcT = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b) => {
    let c = 0xffffffff;
    for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (t, d) => {
    const b = Buffer.alloc(12 + d.length);
    b.writeUInt32BE(d.length, 0);
    b.write(t, 4);
    d.copy(b, 8);
    b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length);
    return b;
  };
  const hdr = Buffer.alloc(13);
  hdr.writeUInt32BE(w, 0);
  hdr.writeUInt32BE(h, 4);
  hdr[8] = 8;
  hdr[9] = 2;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

/** The walk between the first two halls (octile steps, trees ignored), with the mere open water or frozen. */
function walk(g, N, frozen) {
  const ok = (i) => (iceSet(g).has(i) ? frozen : g.isLandTile(i % N, (i / N) | 0));
  const s = g.starts[0], t = g.starts[g.starts.length >> 1];
  const a = (s.tz + 5) * N + s.tx + 1, b = (t.tz - 2) * N + t.tx + 1;
  const dist = new Float64Array(N * N).fill(Infinity);
  // a bucket queue on tenths of a tile is plenty for a check
  const buckets = [];
  const push = (k, d) => ((buckets[Math.round(d * 10)] ??= []).push(k));
  dist[a] = 0;
  push(a, 0);
  for (let c = 0; c < buckets.length; c++)
    for (const k of buckets[c] ?? []) {
      if (Math.round(dist[k] * 10) !== c) continue;
      if (k === b) return Math.round(dist[k]);
      const x = k % N, z = (k / N) | 0;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, nz = z + dz;
          if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
          const j = nz * N + nx;
          if (!ok(j) || (dx && dz && (!ok(z * N + nx) || !ok(nz * N + x)))) continue;
          const d = dist[k] + (dx && dz ? 1.414 : 1);
          if (d < dist[j]) {
            dist[j] = d;
            push(j, d);
          }
        }
    }
  return -1;
}
/**
 * The worst detour from the first hall to a vein on its own half, trees counted: walking distance over the straight
 * line. A vein walled in by woods (a worker sent the long way round, and the AI's order timing out) shows up here.
 */
function veinDetour(g, N) {
  const ok = (i) => g.landFree(i % N, (i / N) | 0) || g.occupied[i];
  const s = g.starts[0];
  const a = (s.tz + 5) * N + s.tx + 1;
  const dist = new Float64Array(N * N).fill(Infinity);
  const buckets = [];
  const push = (k, d) => ((buckets[Math.round(d * 10)] ??= []).push(k));
  dist[a] = 0;
  push(a, 0);
  for (let c = 0; c < buckets.length; c++)
    for (const k of buckets[c] ?? []) {
      if (Math.round(dist[k] * 10) !== c) continue;
      const x = k % N, z = (k / N) | 0;
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, nz = z + dz;
          if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
          const j = nz * N + nx;
          if (!ok(j) || (dx && dz && (!ok(z * N + nx) || !ok(nz * N + x)))) continue;
          const d = dist[k] + (dx && dz ? 1.414 : 1);
          if (d < dist[j]) (dist[j] = d), push(j, d);
        }
    }
  let worst = { r: 0, at: '' };
  for (const m of g.mines) {
    if (m.tz + 1.5 < m.tx + 1.5) continue; // the north-east half's
    let best = Infinity;
    for (let z = m.tz - 1; z <= m.tz + 3; z++) for (let x = m.tx - 1; x <= m.tx + 3; x++) if (x >= 0 && z >= 0 && x < N && z < N) best = Math.min(best, dist[z * N + x]);
    const straight = Math.hypot(m.tx + 1.5 - (s.tx + 1), m.tz + 1.5 - (s.tz + 5));
    const r = best / Math.max(8, straight);
    if (r > worst.r) worst = { r, at: `${m.tx},${m.tz}` };
  }
  return `${worst.r === Infinity ? 'unreachable' : worst.r.toFixed(2)}@${worst.at}`;
}
/** Tiles whose walkability, level or wood differ from their 180° mirror's (0 on an exactly mirrored map). */
function asym(g, N) {
  let n = 0;
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = z * N + x,
        j = (N - 1 - z) * N + (N - 1 - x);
      if (g.isLandTile(x, z) !== g.isLandTile(N - 1 - x, N - 1 - z) || g.level[i] !== g.level[j] || g.trees[i] !== g.trees[j]) n++;
    }
  return n / 2;
}
const iceSets = new WeakMap();
const iceOf = (g) => g.shifts.flatMap((s) => s.tiles);
const iceSet = (g) => iceSets.get(g) ?? (iceSets.set(g, new Set(iceOf(g))), iceSets.get(g));
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' });
try {
  const { GameMap, TERRAIN_SEED } = await server.ssrLoadModule('/src/world/GameMap.ts');
  const { MAPS } = await server.ssrLoadModule('/src/world/maps.ts');
  const fnv = (h, v) => Math.imul(h ^ (v & 0xffffffff), 16777619) >>> 0;
  const { N } = await server.ssrLoadModule('/src/world/GameMap.ts');
  if (pngDir) mkdirSync(pngDir, { recursive: true });
  for (const m of MAPS.filter((m) => !only || m.id === only))
    for (const sides of [...new Set([m.min, m.max])])
      for (const layout of layouts) {
        const g = new GameMap(TERRAIN_SEED, sides, layout, m.id);
        let h = 2166136261;
        for (const a of [g.ground, g.trees, g.level, g.road]) for (let k = 0; k < a.length; k++) h = fnv(h, a[k]);
        for (const list of [g.starts, g.mines, g.villages, g.leys, g.lairs, g.ruins]) for (const s of list) h = fnv(fnv(fnv(fnv(h, s.tx), s.tz), s.gold ?? 0), s.kind ?? 0);
        for (const c of g.crossings) h = fnv(fnv(h, Math.round(c.x * 1000)), Math.round(c.z * 1000));
        const walks = iceOf(g).length ? ` walk closed=${walk(g, N, false)} open=${walk(g, N, true)} shifting=${iceOf(g).length}` : '';
        console.log(`${m.id} sides=${sides} layout=${layout} ${h.toString(16).padStart(8, '0')} veins=${veinDetour(g, N)} asym=${asym(g, N)} starts=${g.starts.length} mines=${g.mines.length} villages=${g.villages.length} leys=${g.leys.length} lairs=${g.lairs.length} ruins=${g.ruins.length}${walks}`);
        if (pngDir) {
          const S = 3, W = N * S;
          const rgb = Buffer.alloc(W * W * 3);
          const ice = iceSet(g);
          const col = (i) => {
            const gr = g.ground[i];
            if (ice.has(i)) return [150, 190, 220];
            let c = [[96, 140, 70], [150, 115, 70], [90, 130, 170], [40, 70, 120], [110, 100, 95], [60, 50, 45], [120, 160, 190], [140, 100, 50], [80, 100, 60]][gr] ?? [255, 0, 255];
            if (g.trees[i]) c = [30, 70, 35];
            if (g.road[i]) c = [190, 160, 110];
            if (g.level[i] && gr !== 5) c = c.map((v) => Math.min(255, v + 35));
            return c;
          };
          const put = (x, z, c) => {
            for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) rgb.set(c, ((z * S + dy) * W + x * S + dx) * 3);
          };
          for (let k = 0; k < N * N; k++) put(k % N, (k / N) | 0, col(k));
          const box = (list, size, c) => { for (const o of list) for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) put(o.tx + x, o.tz + z, c); };
          box(g.mines, 3, [250, 210, 40]);
          box(g.villages, 3, [230, 230, 230]);
          box(g.leys, 2, [80, 230, 230]);
          box(g.lairs, 3, [220, 40, 40]);
          box(g.ruins, 2, [200, 120, 220]);
          box(g.starts, 4, [255, 255, 255]);
          png(`${pngDir}/${m.id}-${sides}-${layout}.png`, W, W, rgb);
        }
      }
} finally {
  await server.close();
}
