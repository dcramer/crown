/**
 * Run this tool on the newest Node installed, when it is newer than the one running it: the sim is all
 * JavaScript, and a newer V8 plays a game about 10% faster (Node 26 against 24, same games, same hashes).
 * Import it first in a tool's entry; it re-runs the tool under that Node and exits with its code.
 * CROWN_NODE names a binary outright; CROWN_NODE=same keeps the current one.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const major = (v) => Number(String(v).replace(/^v/, '').split('.')[0]);

function newest() {
  if (process.env.CROWN_NODE) return process.env.CROWN_NODE === 'same' ? null : process.env.CROWN_NODE;
  const dir = join(process.env.NVM_DIR ?? join(homedir(), '.nvm'), 'versions/node');
  if (!existsSync(dir)) return null;
  const best = readdirSync(dir)
    .filter((v) => /^v\d+\./.test(v) && existsSync(join(dir, v, 'bin/node')))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
  return best && major(best) > major(process.version) ? join(dir, best, 'bin/node') : null;
}

const bin = process.env.CROWN_NODE_CHILD ? null : newest();
if (bin) {
  const r = spawnSync(bin, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, CROWN_NODE_CHILD: '1' } });
  process.exit(r.status ?? 1);
}
