/**
 * The Node sim bundle: src/simCore.ts and everything it imports, built once per source state into
 * node_modules/.cache/crown-fastsim/<hash>/sim.mjs. The hash covers src/, the files here that build and run
 * the bundle, and the lockfile, so it doubles as the build hash the matrix caches results under (tools/matrix.mjs).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(fileURLToPath(import.meta.url), '../../..');
const here = join(root, 'tools/fastsim');
const cacheDir = join(root, 'node_modules/.cache/crown-fastsim');

function walk(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const RUNTIME = ['entry.ts', 'three-headless.ts', 'shims.mjs', 'png.mjs', 'worker.mjs', 'build.mjs'];

/** A short hash of every source the sim is built from and run by (src/, the bundle's own files, the lockfile). */
export function buildHash(dir = root) {
  const h = createHash('sha1');
  // what the bundle is built from and what runs it; the tools around it (pool, cache, report) don't count
  const files = [...walk(join(dir, 'src')), ...RUNTIME.map((f) => join(dir, 'tools/fastsim', f)), join(dir, 'package-lock.json')].filter(existsSync);
  for (const f of files) {
    h.update(relative(dir, f));
    h.update(readFileSync(f));
  }
  return h.digest('hex').slice(0, 12);
}

/** Build (or find) the bundle for the current sources; resolves to `{ hash, file }`. */
export async function ensureBundle({ log = () => {} } = {}) {
  const hash = buildHash();
  const out = join(cacheDir, hash);
  const file = join(out, 'sim.mjs');
  if (existsSync(file)) return { hash, file };
  const t0 = Date.now();
  // build beside the final place and rename into it, so two runs building at once never see half a file
  const tmp = `${out}.tmp-${process.pid}`;
  const { build } = await import('vite');
  await build({
    configFile: false,
    root,
    logLevel: 'warn',
    publicDir: false,
    define: { __BUILD__: JSON.stringify({ version: 'fastsim', commit: hash, branch: '', time: '', env: 'local' }) },
    resolve: { alias: [{ find: /^three$/, replacement: join(here, 'three-headless.ts') }] },
    ssr: { noExternal: true },
    build: { ssr: join(here, 'entry.ts'), outDir: tmp, emptyOutDir: true, minify: false, sourcemap: false, rollupOptions: { output: { format: 'esm', entryFileNames: 'sim.mjs' } } },
  });
  mkdirSync(cacheDir, { recursive: true });
  try {
    renameSync(tmp, out);
  } catch {
    rmSync(tmp, { recursive: true, force: true }); // another run got there first
  }
  log(`fastsim: built ${hash} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  return { hash, file };
}
