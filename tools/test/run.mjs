/**
 * `npm test`: the rules tests (tests/*.test.ts) in Node, from source, in seconds. Vite bundles the test files
 * the way tools/fastsim/ bundles the sim (`three` swapped for a headless stub, everything else from src/),
 * then Node's own test runner runs them, a process per file, with the browser shims installed first.
 *
 *   npm test                      every test file
 *   npm test -- combat fog        only the files whose names contain one of these words
 *   npm test -- --watch           (or any other `node --test` flag: passed through)
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildHash, root } from '../fastsim/build.mjs';

const testDir = join(root, 'tests');
const args = process.argv.slice(2);
const words = args.filter((a) => !a.startsWith('-'));
const flags = args.filter((a) => a.startsWith('-'));

const files = readdirSync(testDir)
  .filter((f) => f.endsWith('.test.ts'))
  .filter((f) => !words.length || words.some((w) => f.includes(w)))
  .sort();
if (!files.length) {
  console.error(`no test files${words.length ? ` matching ${words.join(', ')}` : ''} in tests/`);
  process.exit(1);
}

// one bundle per source state: src/ (the sim's own hash), tests/ and this file (it says how they're built)
const h = createHash('sha1').update(buildHash()).update(readFileSync(new URL(import.meta.url)));
for (const f of readdirSync(testDir).sort()) {
  const p = join(testDir, f);
  if (statSync(p).isFile()) h.update(f).update(readFileSync(p));
}
const out = join(root, 'node_modules/.cache/crown-tests', h.digest('hex').slice(0, 12));
const all = readdirSync(testDir).filter((f) => f.endsWith('.test.ts'));
if (!all.every((f) => existsSync(join(out, f.replace(/\.ts$/, '.mjs'))))) {
  const t0 = Date.now();
  rmSync(out, { recursive: true, force: true });
  const { build } = await import('vite');
  await build({
    configFile: false,
    root,
    logLevel: 'warn',
    publicDir: false,
    define: { __BUILD__: JSON.stringify({ version: 'test', commit: '', branch: '', time: '', env: 'local' }) },
    resolve: { alias: [{ find: /^three$/, replacement: join(root, 'tools/fastsim/three-headless.ts') }] },
    ssr: { noExternal: true },
    build: {
      ssr: true,
      outDir: out,
      emptyOutDir: true,
      minify: false,
      sourcemap: 'inline',
      rollupOptions: {
        input: Object.fromEntries(all.map((f) => [f.replace(/\.ts$/, ''), join(testDir, f)])),
        output: { format: 'esm', entryFileNames: '[name].mjs', chunkFileNames: 'chunks/[name]-[hash].mjs' },
      },
    },
  });
  console.log(`tests: built in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

const r = spawnSync(
  process.execPath,
  ['--enable-source-maps', '--import', join(root, 'tools/test/setup.mjs'), '--test', ...flags, ...files.map((f) => join(out, f.replace(/\.ts$/, '.mjs')))],
  { stdio: 'inherit' },
);
process.exit(r.status ?? 1);
