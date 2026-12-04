/**
 * Mixed bundles (tools/verify-ai/sprt.mjs, pool.mjs): one sim bundle that holds this tree's game and, beside its own
 * AI, the AI (`src/ai/`) of other builds, so two builds' AIs can meet in one game. A spec's `aiFrom` names, per seat,
 * the build whose AI sits there (null: this tree's); `simHooks.swapAI` (src/simCore.ts) seats it before the first step.
 *
 * Each other build's `src/ai/` is taken from git (`git archive <ref> src/ai`) into a scratch tree whose every other
 * `src/` entry is a link to this tree's, so its imports of `../core/…` reach this tree's rules: the very same modules,
 * not a copy. A build whose AI calls a rule this tree no longer has fails to build or to play: the SPRT says so.
 *
 *   const { hash, file, tags } = await mixedBundle(['origin/main'], { log });
 *   const pool = await createPool({ jobs, bundle: { hash, file } });
 *   pool.run({ ...spec, aiFrom: [null, tags[0]] });
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, symlinkSync, writeFileSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildHash, root } from '../fastsim/build.mjs';

const CACHE = join(process.env.CROWN_VERIFY_DIR ?? join(tmpdir(), 'crown-verify'));
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).trim();

/** A ref's commit, short. */
export const commitOf = (ref) => git('rev-parse', '--short=10', `${ref}^{commit}`);

/**
 * Put `ref`'s src/ai beside links to this tree's other src/ entries; returns that tree's root. Kept per tree: one made
 * for another checkout links to that checkout's rules, and an AI importing a second copy of the rules plays a broken game.
 */
function aiTree(ref, sha) {
  const dir = join(CACHE, `ai-${sha}-${createHash('sha1').update(root).digest('hex').slice(0, 8)}`);
  if (existsSync(join(dir, 'src/ai/AI.ts'))) return dir;
  const tmp = `${dir}.tmp-${process.pid}`;
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(join(tmp, 'src'), { recursive: true });
  execFileSync('sh', ['-c', `git archive ${sha} src/ai | tar -x -C ${JSON.stringify(tmp)}`], { cwd: root });
  for (const name of readdirSync(join(root, 'src'))) if (name !== 'ai') symlinkSync(join(root, 'src', name), join(tmp, 'src', name));
  try {
    renameSync(tmp, dir);
  } catch {
    rmSync(tmp, { recursive: true, force: true });
  }
  return dir;
}

/**
 * Build (or find) the bundle of this tree with the AIs of `refs` beside its own. Returns `{ hash, file, tags }`: a tag
 * per ref (its commit), the name a spec's `aiFrom` uses.
 */
export async function mixedBundle(refs, { log = () => {} } = {}) {
  const shas = refs.map(commitOf);
  // ('2': bundles built before the trees were kept per checkout may hold another checkout's rules)
  const hash = createHash('sha1').update('2').update(buildHash()).update(shas.join(',')).digest('hex').slice(0, 12);
  const out = join(CACHE, `mixed-${hash}`);
  const file = join(out, 'sim.mjs');
  if (existsSync(file)) return { hash, file, tags: shas };
  mkdirSync(CACHE, { recursive: true });
  const trees = shas.map((sha, i) => aiTree(refs[i], sha));
  const entry = join(CACHE, `entry-${hash}.ts`);
  writeFileSync(
    entry,
    [
      `export * from ${JSON.stringify(join(root, 'tools/fastsim/entry.ts'))};`,
      `import { simHooks } from ${JSON.stringify(join(root, 'src/simCore.ts'))};`,
      ...trees.map((t, i) => `import { AI as AI${i} } from ${JSON.stringify(join(t, 'src/ai/AI.ts'))};`),
      `const BUILDS: Record<string, any> = { ${shas.map((s, i) => `${JSON.stringify(s)}: AI${i}`).join(', ')} };`,
      `simHooks.swapAI = (game: any, spec: any) => {`,
      `  spec.aiFrom.forEach((tag: string | null, t: number) => {`,
      `    if (!tag) return;`,
      `    if (!BUILDS[tag]) throw new Error('no AI build ' + tag + ' in this bundle');`,
      `    const i = game.ais.findIndex((a: any) => a.player.team === t);`,
      `    if (i >= 0) game.ais[i] = new BUILDS[tag](game, game.players[t], spec.difficulties[t]);`,
      `  });`,
      `};`,
      `export const MIXED = ${JSON.stringify(shas)};`,
    ].join('\n'),
  );
  const t0 = Date.now();
  const tmp = `${out}.tmp-${process.pid}`;
  const { build } = await import('vite');
  await build({
    configFile: false,
    root,
    logLevel: 'warn',
    publicDir: false,
    define: { __BUILD__: JSON.stringify({ version: 'fastsim-mixed', commit: hash, branch: '', time: '', env: 'local' }) },
    resolve: { alias: [{ find: /^three$/, replacement: join(root, 'tools/fastsim/three-headless.ts') }] },
    ssr: { noExternal: true },
    build: { ssr: entry, outDir: tmp, emptyOutDir: true, minify: false, sourcemap: false, rollupOptions: { output: { format: 'esm', entryFileNames: 'sim.mjs' } } },
  });
  try {
    renameSync(tmp, out);
  } catch {
    rmSync(tmp, { recursive: true, force: true });
  }
  log(`mixed bundle ${hash}: this tree with the AI of ${refs.map((r, i) => `${r} (${shas[i]})`).join(', ')} · built in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  return { hash, file, tags: shas };
}
